// Pure helpers for the share Worker. No Cloudflare APIs here, so they can be tested with vitest.

export const MAX_TITLE = 200;
export const MAX_TEXT = 60_000;
export const MAX_ITEMS = 200;
export const MAX_ITEM_TEXT = 300;

export interface SharedNote { title: string; text: string; emoji?: string; color: number; createdAt: number; tokenHash: string }
export interface ListItem { id: string; text: string; done: boolean }
export interface SharedList { title: string; items: ListItem[]; rev: number; keyHash: string; updatedAt: number }

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** A random id from an alphabet with no look-alike characters. */
export function randomId(len: number, rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let out = '';
  for (const b of rand(len)) out += ALPHABET[b % ALPHABET.length];
  return out;
}

export async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compare two hex strings without stopping at the first difference. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

export function cleanNote(body: unknown): { title: string; text: string; emoji?: string; color: number } | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const title = clip(b.title, MAX_TITLE).trim();
  const text = clip(b.text, MAX_TEXT).trim();
  if (!title && !text) return null;
  const emoji = typeof b.emoji === 'string' && [...b.emoji].length <= 2 ? b.emoji : undefined;
  const color = typeof b.color === 'number' && b.color >= 0 && b.color <= 6 ? Math.floor(b.color) : 0;
  return { title, text, emoji, color };
}

export function cleanItems(raw: unknown): ListItem[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_ITEMS) return null;
  const out: ListItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') return null;
    const o = r as Record<string, unknown>;
    const text = clip(o.text, MAX_ITEM_TEXT).trim();
    if (!text) continue;
    out.push({ id: clip(o.id, 24) || randomId(8), text, done: o.done === true });
  }
  return out;
}

export const NOTE_COLORS = ['#ffffff', '#ffe6f3', '#fff7d1', '#e3f8ea', '#e2f1ff', '#eee9ff', '#ffeddf'];

const PAGE_CSS = `*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:start center;padding:28px 14px;font:16px/1.55 system-ui,sans-serif;color:#16335a;background:#fffbea radial-gradient(rgba(150,110,10,.2) 1.2px,transparent 1.3px) 0 0/18px 18px}
main{width:100%;max-width:560px}.card{border-radius:6px 6px 22px 6px;padding:26px 22px 22px;box-shadow:0 14px 26px rgba(120,90,10,.3),inset 0 2px 0 rgba(255,255,255,.7);position:relative}
.card:before{content:"";position:absolute;left:50%;top:-10px;width:84px;height:24px;margin-left:-42px;background:#ff8ccd;opacity:.85;rotate:-2deg}
h1{margin:0 0 10px;font-size:1.5rem;line-height:1.25}p.body{white-space:pre-wrap;margin:0;overflow-wrap:anywhere}
footer{margin-top:18px;text-align:center;font-size:.8rem;opacity:.7}ul{list-style:none;margin:0;padding:0}li{display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid rgba(22,51,90,.12)}
li.done span{text-decoration:line-through;opacity:.55}input[type=checkbox]{width:20px;height:20px;accent-color:#16335a}form{display:flex;gap:8px;margin-top:14px}form input{flex:1;padding:9px 12px;border:1px solid rgba(22,51,90,.25);border-radius:99px;font:inherit;background:#fffffff0}
button{font:inherit;padding:9px 16px;border:0;border-radius:99px;background:#16335a;color:#fff;cursor:pointer}.msg{font-size:.85rem;opacity:.75;margin-top:8px}`;

function shell(title: string, bodyHtml: string, nonce?: string, script?: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${escapeHtml(title || 'Shared note')}</title><style nonce="${nonce ?? ''}">${PAGE_CSS}</style></head><body><main>${bodyHtml}</main>${script ? `<script nonce="${nonce}">${script}</script>` : ''}</body></html>`;
}

export function noteHtml(n: Pick<SharedNote, 'title' | 'text' | 'emoji' | 'color'>, appUrl: string, nonce: string): string {
  const bg = NOTE_COLORS[n.color] ?? NOTE_COLORS[0];
  const heading = n.title ? `<h1>${n.emoji ? `${escapeHtml(n.emoji)} ` : ''}${escapeHtml(n.title)}</h1>` : '';
  return shell(n.title, `<div class="card" style="background:${bg}">${heading}<p class="body">${escapeHtml(n.text)}</p></div><footer>Shared from <a href="${escapeHtml(appUrl)}" rel="noopener">A1Notes</a></footer>`, nonce);
}

/** The page behind a shared checklist link. The key lives in the URL fragment, so it is never sent to the server in the page request. */
export function listHtml(id: string, appUrl: string, nonce: string): string {
  const script = `
const id=${JSON.stringify(id)};const key=new URLSearchParams(location.hash.slice(1)).get('k')||'';
const H={'Authorization':'Bearer '+key,'Content-Type':'application/json'};
const box=document.getElementById('items'),title=document.getElementById('t'),msg=document.getElementById('m');let rev=0;
async function load(){try{const r=await fetch('/api/list/'+id,{headers:H});if(!r.ok){msg.textContent=r.status===404?'This list was removed or has expired.':'This link is missing its key.';return}
const d=await r.json();rev=d.rev;title.textContent=d.title||'Shared list';box.replaceChildren(...d.items.map(i=>{const li=document.createElement('li');if(i.done)li.className='done';const c=document.createElement('input');c.type='checkbox';c.checked=i.done;c.onchange=()=>act('toggle',{itemId:i.id,done:c.checked});const s=document.createElement('span');s.textContent=i.text;li.append(c,s);return li}));msg.textContent=''}catch{msg.textContent='Offline. Retrying…'}}
async function act(a,b){await fetch('/api/list/'+id+'/'+a,{method:'POST',headers:H,body:JSON.stringify(b)});load()}
document.getElementById('f').onsubmit=e=>{e.preventDefault();const i=document.getElementById('n');if(i.value.trim()){act('add',{text:i.value});i.value=''}};
load();setInterval(load,5000);`;
  return shell('Shared list', `<div class="card" style="background:#fff7d1"><h1 id="t">Shared list</h1><ul id="items"></ul><form id="f"><input id="n" placeholder="Add an item" maxlength="300" autocomplete="off"><button>Add</button></form><p class="msg" id="m">Loading…</p></div><footer>Anyone with this link can tick items and add to the list.<br>Shared from <a href="${escapeHtml(appUrl)}" rel="noopener">A1Notes</a></footer>`, nonce, script);
}
