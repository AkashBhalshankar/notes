import { cleanItems, cleanNote, listHtml, noteHtml, randomId, safeEqual, sha256, type ListItem, type SharedList, type SharedNote } from './lib';

interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}
interface Env { SHARES: KV; ALLOWED_ORIGINS?: string; APP_URL?: string }

const DAY = 86_400;
const json = (data: unknown, status = 200, extra: HeadersInit = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });

function cors(req: Request, env: Env): HeadersInit {
  const origin = req.headers.get('Origin') ?? '';
  const ok = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean).includes(origin);
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', Vary: 'Origin' } : { Vary: 'Origin' };
}

const bearer = (req: Request) => (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
async function body(req: Request, max = 150_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > max) throw new Error('too big');
  return JSON.parse(text);
}

function page(html: string, nonce: string): Response {
  return new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'`,
  } });
}

async function loadList(env: Env, id: string): Promise<SharedList | null> {
  const raw = await env.SHARES.get(`l:${id}`);
  return raw ? (JSON.parse(raw) as SharedList) : null;
}
const saveList = (env: Env, id: string, l: SharedList) => env.SHARES.put(`l:${id}`, JSON.stringify(l), { expirationTtl: 90 * DAY });

async function authed(req: Request, hash: string): Promise<boolean> {
  const k = bearer(req);
  return k.length > 0 && safeEqual(await sha256(k), hash);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const c = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    const appUrl = env.APP_URL || url.origin;
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12))));
    const parts = url.pathname.split('/').filter(Boolean);
    try {
      // Pages
      if (req.method === 'GET' && parts[0] === 's' && parts[1]) {
        const raw = await env.SHARES.get(`n:${parts[1]}`);
        if (!raw) return page(noteHtml({ title: 'Not found', text: 'This note was removed or has expired.', color: 0 }, appUrl, nonce), nonce);
        return page(noteHtml(JSON.parse(raw) as SharedNote, appUrl, nonce), nonce);
      }
      if (req.method === 'GET' && parts[0] === 'l' && parts[1]) return page(listHtml(parts[1], appUrl, nonce), nonce);

      // Shared notes (read only)
      if (parts[0] === 'api' && parts[1] === 'share') {
        if (req.method === 'POST' && parts.length === 2) {
          const b = (await body(req)) as { ttlDays?: number };
          const n = cleanNote(b);
          if (!n) return json({ error: 'empty note' }, 400, c);
          const id = randomId(10); const token = randomId(32);
          const ttl = Math.min(90, Math.max(1, Math.floor(Number(b.ttlDays) || 30)));
          const rec: SharedNote = { ...n, createdAt: Date.now(), tokenHash: await sha256(token) };
          await env.SHARES.put(`n:${id}`, JSON.stringify(rec), { expirationTtl: ttl * DAY });
          return json({ id, token, url: `${url.origin}/s/${id}`, expiresAt: Date.now() + ttl * DAY * 1000 }, 201, c);
        }
        if (req.method === 'DELETE' && parts[2]) {
          const raw = await env.SHARES.get(`n:${parts[2]}`);
          if (!raw) return json({ ok: true }, 200, c);
          if (!(await authed(req, (JSON.parse(raw) as SharedNote).tokenHash))) return json({ error: 'forbidden' }, 403, c);
          await env.SHARES.delete(`n:${parts[2]}`);
          return json({ ok: true }, 200, c);
        }
      }

      // Shared checklists (live copy anyone with the key can edit)
      if (parts[0] === 'api' && parts[1] === 'list') {
        if (req.method === 'POST' && parts.length === 2) {
          const b = (await body(req)) as { title?: string; items?: unknown };
          const items = cleanItems(b.items);
          if (!items) return json({ error: 'bad items' }, 400, c);
          const id = randomId(10); const key = randomId(32);
          await saveList(env, id, { title: String(b.title ?? '').slice(0, 200), items, rev: 1, keyHash: await sha256(key), updatedAt: Date.now() });
          return json({ id, key, url: `${url.origin}/l/${id}#k=${key}` }, 201, c);
        }
        const id = parts[2];
        const list = id ? await loadList(env, id) : null;
        if (!list) return json({ error: 'not found' }, 404, c);
        if (!(await authed(req, list.keyHash))) return json({ error: 'forbidden' }, 403, c);
        const view = { title: list.title, items: list.items, rev: list.rev };
        if (req.method === 'GET' && parts.length === 3) return json(view, 200, c);
        if (req.method === 'DELETE' && parts.length === 3) { await env.SHARES.delete(`l:${id}`); return json({ ok: true }, 200, c); }
        if (req.method === 'PUT' && parts.length === 3) {
          const b = (await body(req)) as { rev?: number; title?: string; items?: unknown };
          const items = cleanItems(b.items);
          if (!items) return json({ error: 'bad items' }, 400, c);
          if (b.rev !== list.rev) return json({ error: 'changed', ...view }, 409, c);
          const next = { ...list, title: typeof b.title === 'string' ? b.title.slice(0, 200) : list.title, items, rev: list.rev + 1, updatedAt: Date.now() };
          await saveList(env, id, next);
          return json({ title: next.title, items: next.items, rev: next.rev }, 200, c);
        }
        if (req.method === 'POST' && parts.length === 4) {
          const b = (await body(req, 4000)) as { itemId?: string; done?: boolean; text?: string };
          let items: ListItem[] = list.items;
          if (parts[3] === 'toggle') items = items.map((i) => (i.id === b.itemId ? { ...i, done: b.done === true } : i));
          else if (parts[3] === 'add' && items.length < 200) items = [...items, ...(cleanItems([{ text: b.text }]) ?? [])];
          else if (parts[3] === 'remove') items = items.filter((i) => i.id !== b.itemId);
          else return json({ error: 'bad action' }, 400, c);
          const next = { ...list, items, rev: list.rev + 1, updatedAt: Date.now() };
          await saveList(env, id, next);
          return json({ title: next.title, items: next.items, rev: next.rev }, 200, c);
        }
      }
      return json({ error: 'not found' }, 404, c);
    } catch {
      return json({ error: 'bad request' }, 400, c);
    }
  },
};
