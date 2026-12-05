/** PIN hashing and note encryption. Everything uses Web Crypto; the raw PIN is never stored. */
const ITER = 150_000;
const enc = new TextEncoder();

const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export const validPin = (pin: string) => /^\d{4,6}$/.test(pin);

async function baseKey(pin: string) {
  return crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: ITER }, await baseKey(pin), 256);
  return b64(bits);
}

export async function deriveKey(pin: string, salt: string): Promise<CryptoKey> {
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: ITER }, await baseKey(pin),
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export interface LockMeta { salt: string; hash: string; encSalt: string; iv: string; data: string }

/** Create lock metadata (salts and PIN hash) plus the session key. Ciphertext is added by encryptHtml. */
export async function createLock(pin: string) {
  const salt = b64(rand(16)), encSalt = b64(rand(16));
  const [hash, key] = await Promise.all([hashPin(pin, salt), deriveKey(pin, encSalt)]);
  return { meta: { salt, hash, encSalt, iv: '', data: '' } as LockMeta, key };
}

export async function encryptHtml(key: CryptoKey, meta: LockMeta, html: string): Promise<LockMeta> {
  const iv = rand(12);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(html));
  return { ...meta, iv: b64(iv), data: b64(data) };
}

/** What a locked note keeps encrypted: body and template fields. */
export const packLock = (html: string, fields: Record<string, unknown>) => JSON.stringify({ h: html, f: fields });
/** Reads a payload. Notes locked before fields were encrypted hold bare HTML. */
export function unpackLock(plain: string): { html: string; fields: Record<string, unknown> } {
  if (plain.startsWith('{')) {
    try { const o = JSON.parse(plain) as { h?: string; f?: Record<string, unknown> }; return { html: o.h ?? '', fields: o.f ?? {} }; } catch { /* fall through */ }
  }
  return { html: plain, fields: {} };
}

/** Returns the decrypted body, fields and session key, or null if the PIN is wrong. */
export async function unlock(pin: string, meta: LockMeta): Promise<{ html: string; fields: Record<string, unknown>; key: CryptoKey } | null> {
  if ((await hashPin(pin, meta.salt)) !== meta.hash) return null;
  const key = await deriveKey(pin, meta.encSalt);
  if (!meta.data) return { html: '', fields: {}, key };
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(meta.iv) }, key, unb64(meta.data));
    return { ...unpackLock(new TextDecoder().decode(plain)), key };
  } catch { return null; }
}
