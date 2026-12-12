/** Passphrase encryption for backup files: PBKDF2 (SHA-256) into AES-GCM. Nothing leaves the device. */
const ITER = 250_000;
interface Envelope { app: 'notes-encrypted'; v: 1; iter: number; salt: string; iv: string; data: string }

const b64 = (u: Uint8Array) => { let s = ''; u.forEach((x) => (s += String.fromCharCode(x))); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFor(pass: string, salt: Uint8Array, iter: number) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptText(plain: string, pass: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(pass, salt, ITER);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)));
  const env: Envelope = { app: 'notes-encrypted', v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(ct) };
  return JSON.stringify(env);
}

/** True when the file text is an encrypted backup envelope. */
export function isEncrypted(text: string): boolean {
  try { return (JSON.parse(text) as Partial<Envelope>).app === 'notes-encrypted'; } catch { return false; }
}

export async function decryptText(text: string, pass: string): Promise<string> {
  const env = JSON.parse(text) as Envelope;
  try {
    const key = await keyFor(pass, unb64(env.salt), env.iter);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) as BufferSource }, key, unb64(env.data) as BufferSource);
    return new TextDecoder().decode(pt);
  } catch { throw new Error('Wrong passphrase, or the file is damaged.'); }
}
