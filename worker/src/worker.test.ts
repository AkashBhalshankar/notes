// @vitest-environment node
import worker from './index';
import { cleanItems, cleanNote, escapeHtml, randomId, safeEqual } from './lib';

const store = new Map<string, string>();
const env = { SHARES: { get: async (k: string) => store.get(k) ?? null, put: async (k: string, v: string) => { store.set(k, v); }, delete: async (k: string) => { store.delete(k); } }, ALLOWED_ORIGINS: 'https://app.test', APP_URL: 'https://app.test' };
const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  worker.fetch(new Request(`https://share.test${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { Origin: 'https://app.test', ...headers } }), env);
beforeEach(() => store.clear());

describe('lib', () => {
  it('escapes html and compares safely', () => {
    expect(escapeHtml('<img src=x onerror="a()">&\'')).toBe('&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;');
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
  it('makes ids from a clean alphabet', () => {
    expect(randomId(40)).toMatch(/^[a-km-zA-HJ-NP-Z2-9]{40}$/);
  });
  it('validates notes and items', () => {
    expect(cleanNote({})).toBeNull();
    expect(cleanNote({ title: 'Hi', color: 99 })?.color).toBe(0);
    expect(cleanItems('x')).toBeNull();
    expect(cleanItems([{ text: ' a ', done: true }, { text: '   ' }])?.map((i) => [i.text, i.done])).toEqual([['a', true]]);
    expect(cleanItems(Array.from({ length: 201 }, () => ({ text: 'x' })))).toBeNull();
  });
});

describe('shared notes', () => {
  it('creates a link, shows an escaped page, and can be revoked only with the token', async () => {
    const r = await call('POST', '/api/share', { title: '<script>alert(1)</script>', text: 'a & b', color: 2, emoji: '🛒' });
    expect(r.status).toBe(201);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('https://app.test');
    const { id, token, url } = (await r.json()) as { id: string; token: string; url: string };
    expect(url).toBe(`https://share.test/s/${id}`);
    const page = await call('GET', `/s/${id}`);
    const html = await page.text();
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('a &amp; b');
    expect(page.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect((await call('DELETE', `/api/share/${id}`, undefined, { Authorization: 'Bearer wrong' })).status).toBe(403);
    expect((await call('DELETE', `/api/share/${id}`, undefined, { Authorization: `Bearer ${token}` })).status).toBe(200);
    expect(await (await call('GET', `/s/${id}`)).text()).toContain('removed or has expired');
  });
  it('rejects empty notes and unknown origins get no CORS header', async () => {
    expect((await call('POST', '/api/share', { title: '', text: '' })).status).toBe(400);
    const r = await worker.fetch(new Request('https://share.test/api/share', { method: 'POST', body: '{}', headers: { Origin: 'https://evil.test' } }), env);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
});

describe('shared lists', () => {
  it('needs the key, ticks items, adds items and reports a changed revision', async () => {
    const r = await call('POST', '/api/list', { title: 'Groceries', items: [{ id: 'a', text: 'Milk', done: false }, { id: 'b', text: 'Eggs', done: true }] });
    const { id, key } = (await r.json()) as { id: string; key: string };
    const auth = { Authorization: `Bearer ${key}` };
    expect((await call('GET', `/api/list/${id}`)).status).toBe(403);
    expect((await call('GET', `/api/list/${id}`, undefined, { Authorization: 'Bearer nope' })).status).toBe(403);
    const t = await (await call('POST', `/api/list/${id}/toggle`, { itemId: 'a', done: true }, auth)).json() as { rev: number; items: { done: boolean }[] };
    expect(t.items[0].done).toBe(true);
    const a = await (await call('POST', `/api/list/${id}/add`, { text: 'Rice' }, auth)).json() as { items: { text: string }[] };
    expect(a.items.map((i) => i.text)).toEqual(['Milk', 'Eggs', 'Rice']);
    const stale = await call('PUT', `/api/list/${id}`, { rev: 1, items: [{ text: 'X' }] }, auth);
    expect(stale.status).toBe(409);
    const cur = (await stale.json()) as { rev: number };
    const ok = await call('PUT', `/api/list/${id}`, { rev: cur.rev, title: 'Shop', items: [{ text: 'X' }] }, auth);
    expect(ok.status).toBe(200);
    expect(await (await call('GET', `/l/${id}`)).text()).toContain('Shared list');
    expect((await call('DELETE', `/api/list/${id}`, undefined, auth)).status).toBe(200);
    expect((await call('GET', `/api/list/${id}`, undefined, auth)).status).toBe(404);
  });
});
