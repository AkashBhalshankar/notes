import { useState } from 'react';
import { askConfirm } from '../../components/Alert';
import { format } from 'date-fns';
import { nanoid } from 'nanoid';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { Chip, EmptyState } from '../../components/ui';
import { useUI } from '../../app/store';
import { formatINR } from '../../lib/format';
import { copyText } from '../../lib/share';
import { useSetting } from '../../lib/settings';
import { createFromTemplate } from '../templates/create';
import { getTemplate } from '../templates/store';
import { NoteList, StartButtons } from '../templates/NoteList';
import { SECTIONS, carryOver, emi, groceryText, groceryTotals, groupGrocery, guessSection, monthWants, waitLeft, whatsappLink, wishText, type GItem } from './shop';

type Tab = 'wish' | 'grocery' | 'emi' | 'more';
const TABS: [Tab, string][] = [['wish', '🛒 Wishlist'], ['grocery', '🥕 Grocery'], ['emi', '🧮 EMI'], ['more', '🗂️ More']];
const box = 'rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';
const num = (v: string) => (v === '' ? undefined : Math.max(0, Number(v) || 0));
interface ShopPrefs { cap?: number; bigAt?: number }

function Wishlist() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const [prefs, save] = useSetting<ShopPrefs>('shop', {});
  const openEditor = useUI((s) => s.openEditor);
  const showToast = useUI((s) => s.showToast);
  const all = (notes ?? []).filter((n) => !n.locked);
  const wishes = all.filter((n) => n.templateId === 'wish' && n.deletedAt === undefined && !n.archived);
  const open = wishes.filter((n) => n.fields?.status !== 'Bought');
  const bought = wishes.filter((n) => n.fields?.status === 'Bought');
  const now = new Date();
  const wants = monthWants(all, now);
  const pct = prefs.cap ? Math.round((wants / prefs.cap) * 100) : 0;
  const bigAt = prefs.bigAt ?? 5000;
  const buy = (n: Note) => {
    const mark = () => void db.notes.update(n.id, { fields: { ...n.fields, status: 'Bought' }, updatedAt: Date.now() });
    const w = waitLeft(n, now, bigAt);
    if (!w) { mark(); return; }
    void askConfirm(`You planned to wait ${w} more day${w === 1 ? '' : 's'} on this one. Mark it bought anyway?`, { ok: 'Mark bought', destructive: false }).then((ok) => { if (ok) mark(); });
  };
  return (
    <div className="space-y-3">
      <StartButtons ids={['wish']} />
      <section className="rounded-2xl border border-line bg-card p-3" aria-label="Monthly wants">
        <p className="text-sm text-muted">Wants added in {format(now, 'MMMM')}</p>
        <p className="text-2xl font-semibold">{formatINR(wants)}{prefs.cap ? <span className="text-sm font-normal text-muted"> of {formatINR(prefs.cap)} cap</span> : null}</p>
        {prefs.cap ? <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-label="Wants against cap" aria-valuenow={Math.min(100, pct)} aria-valuemin={0} aria-valuemax={100}><div className={`h-full ${pct > 100 ? 'bg-red-500' : 'bg-accent'}`} style={{ width: `${Math.min(100, pct)}%` }} /></div> : null}
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          <label><span className="block text-xs text-muted">Monthly wants cap (₹)</span><input aria-label="Monthly wants cap" type="number" min="0" value={prefs.cap ?? ''} onChange={(e) => void save({ ...prefs, cap: num(e.target.value) })} className={`${box} w-28`} /></label>
          <label><span className="block text-xs text-muted">Wait 7 days above (₹)</span><input aria-label="Big purchase amount" type="number" min="0" value={bigAt} onChange={(e) => void save({ ...prefs, bigAt: num(e.target.value) ?? 5000 })} className={`${box} w-28`} /></label>
        </div>
      </section>
      {open.length === 0 ? <EmptyState emoji="🛒" title="Nothing on the wishlist" /> : (
        <ul className="space-y-2" aria-label="Wishlist">
          {open.map((n) => {
            const w = waitLeft(n, now, bigAt);
            const price = Number(n.fields?.price);
            return (
              <li key={n.id} className="rounded-xl border border-line bg-card px-3 py-2">
                <button className="flex w-full items-center justify-between text-left" onClick={() => openEditor(n.id)}>
                  <span className="min-w-0"><span className="block truncate font-medium">{n.title || 'Item'}</span>
                    <span className="block text-xs text-muted">{[n.fields?.need, n.fields?.store].filter(Boolean).join(' · ')}</span></span>
                  <b className="shrink-0">{price > 0 ? formatINR(price) : ''}</b>
                </button>
                {w > 0 && <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">Big purchase: wait {w} more day{w === 1 ? '' : 's'} before buying.</p>}
                <button className="mt-1 rounded-lg border border-line px-3 py-1 text-xs" onClick={() => buy(n)}>Mark bought</button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex gap-2">
        <button className="rounded-lg border border-line px-3 py-1.5 text-sm" disabled={!open.length} onClick={async () => showToast((await copyText(wishText(open))) ? 'Wishlist copied' : 'Could not copy')}>Copy as text</button>
        {open.length > 0 && <a className="rounded-lg border border-line px-3 py-1.5 text-sm" href={whatsappLink(wishText(open))} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>}
      </div>
      {bought.length > 0 && <details><summary className="cursor-pointer text-sm text-muted">Bought ({bought.length})</summary>
        <ul className="mt-2 space-y-1 text-sm">{bought.map((n) => <li key={n.id}><button className="text-left underline-offset-2 hover:underline" onClick={() => openEditor(n.id)}>{n.title || 'Item'} {Number(n.fields?.price) > 0 ? formatINR(Number(n.fields?.price)) : ''}</button></li>)}</ul></details>}
    </div>
  );
}

function Grocery() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const showToast = useUI((s) => s.showToast);
  const openEditor = useUI((s) => s.openEditor);
  const [pick, setPick] = useState('');
  const [f, setF] = useState({ name: '', qty: '', cat: '' });
  const lists = (notes ?? []).filter((n) => n.templateId === 'grocery' && n.deletedAt === undefined && !n.archived && !n.locked).sort((a, b) => b.createdAt - a.createdAt);
  const cur = lists.find((n) => n.id === pick) ?? lists[0];
  const items = (Array.isArray(cur?.fields?.items) ? cur!.fields!.items : []) as (GItem & { name: string })[];
  const write = (next: GItem[]) => cur && void db.notes.update(cur.id, { fields: { ...cur.fields, items: next }, text: next.map((i) => i.name).join(', '), updatedAt: Date.now() });
  const patch = (id: string, p: Partial<GItem>) => write(items.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const add = () => {
    const name = f.name.trim();
    if (!name) return;
    write([...items, { id: nanoid(6), name, qty: f.qty.trim() || undefined, cat: f.cat || guessSection(name), done: false }]);
    setF({ ...f, name: '', qty: '' });
  };
  const create = async (fromLast: boolean) => {
    const prev = fromLast && cur ? carryOver(items) : [];
    const n = await createFromTemplate(getTemplate('grocery')!, { fields: { items: prev } });
    setPick(n.id);
    showToast(prev.length ? `Started with ${prev.length} items from the last list` : 'New list');
  };
  const t = groceryTotals(items);
  const title = cur?.title || 'Grocery list';
  const text = groceryText(items, title);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button className="rounded-lg bg-accent px-4 py-2 text-sm text-onaccent" onClick={() => void create(false)}>+ New list</button>
        {cur && items.length > 0 && <button className="rounded-lg border border-line px-3 py-2 text-sm" onClick={() => void create(true)}>New list from this one</button>}
        {lists.length > 1 && <select aria-label="Choose list" value={cur?.id ?? ''} onChange={(e) => setPick(e.target.value)} className={box}>{lists.map((n) => <option key={n.id} value={n.id}>{n.title || 'Grocery list'}</option>)}</select>}
      </div>
      {!cur ? <EmptyState emoji="🥕" title="No grocery list yet" hint="Make one, tick items off in the shop, and reuse it next month." /> : (
        <>
          <div className="flex gap-2">
            <input aria-label="Item" placeholder="Add item" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} className={`${box} min-w-0 flex-1`} />
            <input aria-label="Quantity" placeholder="Qty" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} className={`${box} w-20`} />
            <select aria-label="Section" value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })} className={`${box} w-28`}><option value="">Auto</option>{SECTIONS.map((s) => <option key={s}>{s}</option>)}</select>
            <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={add}>Add</button>
          </div>
          {items.length === 0 && <p className="text-sm text-muted">Empty list. Add items above.</p>}
          {groupGrocery(items).map((g) => (
            <section key={g.section} aria-label={g.section}>
              <h3 className="mb-1 text-xs font-semibold text-muted">{g.section}</h3>
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-card">
                {g.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                    <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" aria-label={`Got ${i.name}`} checked={!!i.done} onChange={() => patch(i.id, { done: !i.done })} />
                    <span className={`min-w-0 flex-1 truncate ${i.done ? 'text-muted line-through' : ''}`}>{i.name}{i.qty ? <span className="ml-2 text-xs text-muted">{i.qty}</span> : null}</span>
                    <input aria-label={`Price of ${i.name}`} type="number" inputMode="decimal" min="0" placeholder="₹" value={i.price ?? ''} onChange={(e) => patch(i.id, { price: num(e.target.value) })} className={`${box} w-20`} />
                    <button aria-label={`Remove ${i.name}`} className="px-1 text-muted" onClick={() => write(items.filter((x) => x.id !== i.id))}>✕</button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {items.length > 0 && (
            <>
              <p className="text-sm">{t.remaining} left to buy · total {formatINR(t.all)}{t.all !== t.left ? ` · still to pay ${formatINR(t.left)}` : ''}</p>
              <div className="flex flex-wrap gap-2">
                <button className="rounded-lg border border-line px-3 py-1.5 text-sm" disabled={!items.some((i) => i.done)} onClick={() => write(items.filter((i) => !i.done))}>Clear done</button>
                <button className="rounded-lg border border-line px-3 py-1.5 text-sm" disabled={!text} onClick={async () => showToast((await copyText(text)) ? 'List copied' : 'Could not copy')}>Copy</button>
                {text && <a className="rounded-lg bg-[#25D366] px-3 py-1.5 text-sm text-black" href={whatsappLink(text)} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>}
                <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={() => openEditor(cur.id)}>Open note</button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Emi() {
  const [p, setP] = useState(''), [r, setR] = useState(''), [m, setM] = useState('');
  const res = emi(Number(p), Number(r || 0), Number(m));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {([['Price (₹)', p, setP], ['Interest (% a year)', r, setR], ['Months', m, setM]] as const).map(([l, v, set]) => (
          <label key={l} className="block text-xs text-muted">{l}<input aria-label={l} type="number" inputMode="decimal" min="0" value={v} onChange={(e) => set(e.target.value)} className={`${box} mt-0.5 w-full`} /></label>
        ))}
      </div>
      {res ? (
        <div className="grid gap-2 sm:grid-cols-2" aria-live="polite">
          <div className="rounded-2xl border border-line bg-card p-3"><p className="text-xs text-muted">Pay in full</p><p className="text-xl font-semibold">{formatINR(Number(p))}</p><p className="text-xs text-muted">Nothing extra</p></div>
          <div className="rounded-2xl border border-line bg-card p-3"><p className="text-xs text-muted">EMI for {m} months</p><p className="text-xl font-semibold">{formatINR(res.monthly)} a month</p><p className="text-xs text-muted">Total {formatINR(res.total)} · {res.extra > 0 ? `${formatINR(res.extra)} extra` : 'no extra cost'}</p></div>
        </div>
      ) : <p className="text-sm text-muted">Enter the price, the yearly interest (0 for no-cost EMI) and the number of months.</p>}
      <p className="text-xs text-muted">A plain estimate. Banks may add processing fees and GST on interest, so check the offer letter.</p>
    </div>
  );
}

export function ShopScreen() {
  const [tab, setTab] = useState<Tab>('wish');
  const MORE = ['pricecompare', 'return', 'sale', 'giftfor', 'warranty'];
  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Shopping</h1>
      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Shopping sections">
        {TABS.map(([id, label]) => <span key={id} role="tab" aria-selected={tab === id}><Chip active={tab === id} onClick={() => setTab(id)}>{label}</Chip></span>)}
      </div>
      {tab === 'wish' && <Wishlist />}
      {tab === 'grocery' && <Grocery />}
      {tab === 'emi' && <Emi />}
      {tab === 'more' && (
        <div className="space-y-3">
          <StartButtons ids={MORE} />
          <p className="text-xs text-muted">Return-by, sale and warranty dates show on Today. Attach a photo of the bill inside the note.</p>
          <NoteList ids={MORE} empty="Nothing here yet" line={(n) => {
            const f = n.fields ?? {};
            return [getTemplate(n.templateId)?.name, f.by ? `return by ${f.by}` : '', f.date ? String(f.date) : '', f.expiry ? `warranty ${f.expiry}` : ''].filter(Boolean).join(' · ');
          }} />
        </div>
      )}
    </div>
  );
}
