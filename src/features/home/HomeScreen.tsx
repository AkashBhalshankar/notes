import { useState } from 'react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { Chip, EmptyState } from '../../components/ui';
import { useUI } from '../../app/store';
import { formatINR } from '../../lib/format';
import { countdown } from '../today/feed';
import { markDone, remindDue } from '../money/actions';
import { NoteList, StartButtons } from '../templates/NoteList';

type Tab = 'renewals' | 'family' | 'household';
const TABS: [Tab, string][] = [['renewals', '🔁 Renewals'], ['family', '👨‍👩‍👧 Family'], ['household', '🏠 Household']];
const ringLine = (n: Note, id = 'items') => { const l = Array.isArray(n.fields?.[id]) ? (n.fields![id] as { done: boolean }[]) : []; return l.length ? `${l.filter((x) => x.done).length} of ${l.length} done` : 'Empty'; };

function Renewals() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const openEditor = useUI((s) => s.openEditor);
  const showToast = useUI((s) => s.showToast);
  const all = (notes ?? []).filter((n) => n.templateId === 'renewal' && n.deletedAt === undefined && !n.archived && !n.locked);
  const pending = all.filter((n) => n.fields?.status !== 'Done').sort((a, b) => String(a.fields?.due || '9999').localeCompare(String(b.fields?.due || '9999')));
  const done = all.filter((n) => n.fields?.status === 'Done');
  const row = (n: Note, isDone: boolean) => {
    const due = String(n.fields?.due ?? '');
    const days = due ? differenceInCalendarDays(parseISO(due), new Date()) : undefined;
    const amount = Number(n.fields?.amount);
    return (
      <li key={n.id} className="rounded-xl border border-line bg-card px-3 py-2">
        <button className="flex w-full items-center justify-between text-left" onClick={() => openEditor(n.id)}>
          <span className="min-w-0"><span className="block truncate font-medium">{n.title || String(n.fields?.kind ?? '') || 'Renewal'}</span>
            <span className={`block text-xs ${days !== undefined && days < 0 && !isDone ? 'text-red-500' : 'text-muted'}`}>
              {[n.fields?.kind, due ? `${format(parseISO(due), 'd MMM yyyy')}${isDone ? '' : ` · ${countdown(days!)}`}` : 'No due date', n.fields?.repeat && n.fields.repeat !== 'None' ? String(n.fields.repeat).toLowerCase() : ''].filter(Boolean).join(' · ')}</span></span>
          <b className="shrink-0">{Number.isFinite(amount) && amount > 0 ? formatINR(amount) : ''}</b>
        </button>
        {!isDone && <div className="mt-1 flex gap-2">
          <button className="rounded-lg border border-line px-3 py-1 text-xs" onClick={() => void markDone(n, 'Done', showToast)}>Mark done</button>
          <button className="rounded-lg border border-line px-3 py-1 text-xs" onClick={() => void remindDue(n, showToast)}>Remind me</button>
        </div>}
      </li>
    );
  };
  return (
    <div className="space-y-3">
      <StartButtons ids={['renewal', 'warranty']} />
      <p className="text-xs text-muted">LPG, RO water can, vehicle service, insurance, PUC, LIC premiums, property tax. Set “Repeats” and Mark done moves the date forward. Items due within a week show on Today. Electricity, water, rent and recharge bills are in <Link className="underline" to="/money">Money</Link>.</p>
      {pending.length ? <ul className="space-y-2">{pending.map((n) => row(n, false))}</ul> : <EmptyState emoji="🔁" title="No renewals yet" />}
      {done.length > 0 && <details><summary className="cursor-pointer text-sm text-muted">Done ({done.length})</summary><ul className="mt-2 space-y-2">{done.map((n) => row(n, true))}</ul></details>}
    </div>
  );
}

export function HomeScreen() {
  const [tab, setTab] = useState<Tab>('renewals');
  const HOUSE = ['chores', 'shifting', 'festivalprep', 'warranty', 'docs'];
  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Home</h1>
      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Home sections">
        {TABS.map(([id, label]) => <span key={id} role="tab" aria-selected={tab === id}><Chip active={tab === id} onClick={() => setTab(id)}>{label}</Chip></span>)}
      </div>
      {tab === 'renewals' && <Renewals />}
      {tab === 'family' && (
        <div className="space-y-3">
          <StartButtons ids={['birthday', 'school', 'pet', 'medicine']} />
          <p className="text-xs text-muted">Birthdays and school dates show on Today. Parents’ medicines and checkups: use Medicine in <Link className="underline" to="/health">Health</Link> and put their name in “For”.</p>
          <NoteList ids={['birthday', 'school', 'pet']} empty="No family notes yet" line={(n) => {
            const f = n.fields ?? {};
            return [f.type, f.date, f.child, f.fee ? `fee ${f.fee}` : '', f.exam ? `exam ${f.exam}` : '', f.pet, f.gifts ? `gifts: ${String(f.gifts)}` : ''].filter(Boolean).join(' · ');
          }} />
        </div>
      )}
      {tab === 'household' && (
        <div className="space-y-3">
          <StartButtons ids={HOUSE} />
          <p className="text-xs text-muted">Monthly kirana lists are in <Link className="underline" to="/shop">Shopping</Link>. Rent, milk and maid records are in <Link className="underline" to="/money">Money</Link>. Important documents are for references only, not copies. Lock them with the 🔒 menu.</p>
          <NoteList ids={HOUSE} empty="Nothing here yet" line={(n) => (n.templateId === 'docs' ? `${Array.isArray(n.fields?.docs) ? n.fields!.docs.length : 0} documents` : n.templateId === 'warranty' ? [n.fields?.item, n.fields?.expiry ? `ends ${String(n.fields.expiry)}` : ''].filter(Boolean).join(' · ') : ringLine(n))} />
        </div>
      )}
    </div>
  );
}
