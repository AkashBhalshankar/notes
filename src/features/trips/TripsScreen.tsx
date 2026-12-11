import { useState } from 'react';
import { askConfirm } from '../../components/Alert';
import { format, parseISO, setHours, startOfDay, subDays } from 'date-fns';
import { nanoid } from 'nanoid';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { EmptyState } from '../../components/ui';
import { useUI } from '../../app/store';
import { formatINR } from '../../lib/format';
import { shareNote } from '../../lib/share';
import { useSetting } from '../../lib/settings';
import { download } from '../backup/backup';
import { exportTextPdf } from '../notes/export';
import { createFromTemplate, startTemplate } from '../templates/create';
import { getTemplate } from '../templates/store';
import { itineraryText, phaseText, recapLines, recapOf, tripPhase, tripStats, type PackList, type Recap } from './trips';

const box = 'rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';
const order = { ongoing: 0, upcoming: 1, undated: 2, done: 3 } as const;

/** Draw the memories card on a canvas and download it as a PNG. */
async function downloadRecap(r: Recap) {
  const W = 1080, H = 1080;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas unavailable');
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#4f46e5'); grad.addColorStop(1, '#0ea5e9');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffffff'; g.textAlign = 'center';
  g.font = '700 84px system-ui, sans-serif';
  g.fillText(r.title.slice(0, 22), W / 2, 280, W - 120);
  g.font = '500 30px system-ui, sans-serif';
  g.globalAlpha = 0.8; g.fillText('MEMORIES', W / 2, 200); g.globalAlpha = 1;
  g.font = '500 52px system-ui, sans-serif';
  const lines = recapLines(r);
  lines.forEach((l, i) => g.fillText(l.length > 40 ? l.slice(0, 39) + '…' : l, W / 2, 460 + i * 110, W - 120));
  if (!lines.length) g.fillText('Add dates, places and expenses to fill this card', W / 2, 520, W - 120);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
  if (!blob) throw new Error('could not make image');
  download(`${r.title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 40) || 'trip'}-recap.png`, blob, 'image/png');
}

function TripCard({ n, onSavePack }: { n: Note; onSavePack: (n: Note) => void }) {
  const openEditor = useUI((s) => s.openEditor);
  const showToast = useUI((s) => s.showToast);
  const ph = tripPhase(n);
  const s = tripStats(n);
  const name = n.title || String(n.fields?.place ?? '') || 'Trip';
  const act = (fn: () => Promise<unknown> | unknown, fail: string) => () => { Promise.resolve().then(fn).catch(() => showToast(fail)); };
  const remind = async () => {
    const start = parseISO(String(n.fields?.start ?? ''));
    if (Number.isNaN(start.getTime())) return showToast('Set a departure date first');
    let at = setHours(startOfDay(subDays(start, 1)), 18).getTime();
    if (at <= Date.now()) at = setHours(startOfDay(start), 5).getTime();
    if (at <= Date.now()) return showToast('Departure is too close or has passed');
    await db.notes.update(n.id, { remindAt: at, repeat: 'none', remindFired: false, updatedAt: Date.now() });
    showToast(`Reminder set for ${format(at, 'd MMM, h:mm a')}`);
  };
  const btn = 'rounded-lg border border-line px-2.5 py-1 text-xs';
  return (
    <section className="rounded-2xl border border-line bg-card p-3" aria-label={name}>
      <button className="block w-full text-left" onClick={() => openEditor(n.id)}>
        <span className="block text-lg font-semibold">🧳 {name}</span>
        <span className="block text-sm text-muted">{phaseText(ph)}{s.days ? ` · ${s.days} day${s.days === 1 ? '' : 's'}` : ''}</span>
      </button>
      <p className="mt-1 text-sm text-muted">
        {s.packingTotal ? `Packed ${s.packed}/${s.packingTotal}` : 'No packing list'} · {s.spent ? `${formatINR(s.spent)}${s.budget ? ` of ${formatINR(s.budget)}` : ''} spent` : s.budget ? `Budget ${formatINR(s.budget)}` : 'No spending yet'}
      </p>
      {s.settle.transfers.length > 0 && <p className="text-xs text-muted">Settle: {s.settle.transfers.map((t) => `${t.from} pays ${t.to} ${formatINR(t.amount)}`).join(', ')}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button className={btn} onClick={act(async () => { const r = await shareNote(name, itineraryText(n)); showToast(r === 'copied' ? 'Itinerary copied' : r === 'failed' ? 'Could not share' : 'Shared'); }, 'Could not share')}>Share itinerary</button>
        <button className={btn} onClick={act(async () => { await exportTextPdf(name, itineraryText(n), `${name}-itinerary.pdf`); }, 'Could not make the PDF')}>PDF</button>
        <button className={btn} onClick={() => void remind()}>Departure reminder</button>
        <button className={btn} onClick={() => onSavePack(n)}>Save packing list</button>
        <button className={btn} onClick={act(() => downloadRecap(recapOf(n)), 'Could not make the image')}>Memories card</button>
      </div>
    </section>
  );
}

export function TripsScreen() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const [lists, saveLists] = useSetting<PackList[]>('packLists', []);
  const showToast = useUI((s) => s.showToast);
  const openEditor = useUI((s) => s.openEditor);
  const [useList, setUseList] = useState('');
  const trips = (notes ?? []).filter((n) => n.templateId === 'trip' && n.deletedAt === undefined && !n.archived && !n.locked)
    .sort((a, b) => order[tripPhase(a).phase] - order[tripPhase(b).phase] || String(a.fields?.start ?? '').localeCompare(String(b.fields?.start ?? '')));

  const savePack = (n: Note) => {
    const items = ((n.fields?.packing as { text: string }[]) ?? []).map((i) => i.text).filter(Boolean);
    if (!items.length) return showToast('This trip has no packing list yet');
    const name = prompt('Name this packing list', n.title || String(n.fields?.place ?? '') || 'Packing list')?.trim();
    if (!name) return;
    void saveLists([...lists.filter((l) => l.name !== name), { id: nanoid(6), name, items }]);
    showToast(`Saved “${name}” with ${items.length} items`);
  };
  const newTrip = async () => {
    const list = lists.find((l) => l.id === useList);
    const t = getTemplate('trip')!;
    const n = await createFromTemplate(t, list ? { fields: { packing: list.items.map((text) => ({ id: nanoid(6), text, done: false })) } } : {});
    openEditor(n.id);
  };
  const emergency = (notes ?? []).filter((n) => n.templateId === 'emergency' && n.deletedAt === undefined);

  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Trips</h1>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <button className="rounded-lg bg-accent px-4 py-2 text-sm text-onaccent" onClick={() => void newTrip()}>+ Trip</button>
        {lists.length > 0 && (
          <select aria-label="Start with packing list" value={useList} onChange={(e) => setUseList(e.target.value)} className={box}>
            <option value="">Empty packing list</option>{lists.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.items.length})</option>)}
          </select>
        )}
        <button className="rounded-lg border border-line px-4 py-2 text-sm" onClick={() => void startTemplate('emergency')}>{emergency.length ? '+ Another emergency card' : '+ Emergency card'}</button>
      </div>
      {emergency.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {emergency.map((n) => <button key={n.id} className="rounded-full border border-red-400 px-3 py-1.5 text-sm" onClick={() => openEditor(n.id)}>🆘 {String(n.fields?.name ?? '') || n.title || 'Emergency card'}{n.locked ? ' 🔒' : ''}</button>)}
        </div>
      )}
      {trips.length === 0 ? <EmptyState emoji="🧳" title="No trips yet" hint="Plan a trip: dates, packing, bookings, budget and a shareable itinerary." /> : (
        <div className="space-y-3">{trips.map((n) => <TripCard key={n.id} n={n} onSavePack={savePack} />)}</div>
      )}
      {lists.length > 0 && (
        <details className="mt-4 rounded-xl border border-line bg-card px-3 py-2">
          <summary className="cursor-pointer text-sm font-semibold">Saved packing lists ({lists.length})</summary>
          <ul className="mt-2 space-y-1 text-sm">{lists.map((l) => (
            <li key={l.id} className="flex items-center justify-between"><span>{l.name} · {l.items.length} items</span>
              <button className="px-1 text-muted underline" onClick={() => void askConfirm(`Delete “${l.name}”?`, { ok: 'Delete' }).then((ok) => { if (ok) void saveLists(lists.filter((x) => x.id !== l.id)); })}>Delete</button></li>
          ))}</ul>
        </details>
      )}
      <p className="mt-4 text-xs text-muted">Lock an emergency card with the 🔒 menu if you prefer. Everything here works offline. Add photos inside a trip for its album.</p>    </div>
  );
}
