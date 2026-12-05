import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { Chip, EmptyState } from '../../components/ui';
import { useUI } from '../../app/store';
import { copyText } from '../../lib/share';
import { NoteList, StartButtons } from '../templates/NoteList';
import { Balance } from './Balance';
import { buildReport, groupByYear } from './work';

type Tab = 'notes' | 'decisions' | 'report' | 'brag' | 'balance';
const TABS: [Tab, string][] = [['notes', '🗣️ Notes'], ['decisions', '⚖️ Decisions'], ['report', '📊 Weekly report'], ['brag', '🏆 Brag doc'], ['balance', '🌿 Balance']];
const box = 'rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';

function Report() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const showToast = useUI((s) => s.showToast);
  const [edited, setEdited] = useState<string | null>(null);
  const built = useMemo(() => buildReport((notes ?? []).filter((n) => !n.locked)), [notes]);
  const text = edited ?? built;
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">Built from this week’s stand-ups and meeting action items (Monday to Sunday). Edit it, then copy.</p>
      <textarea aria-label="Weekly status report" value={text} rows={16} onChange={(e) => setEdited(e.target.value)} className={`${box} w-full font-mono`} />
      <div className="flex gap-2">
        <button className="flex-1 rounded-lg bg-accent py-2.5 text-onaccent" onClick={async () => showToast((await copyText(text)) ? 'Copied' : 'Could not copy')}>Copy</button>
        <button className="rounded-lg border border-line px-4 py-2.5" disabled={edited === null} onClick={() => setEdited(null)}>Rebuild</button>
      </div>
    </div>
  );
}

function Brag() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const openEditor = useUI((s) => s.openEditor);
  const showToast = useUI((s) => s.showToast);
  const [pick, setPick] = useState<number>();
  const years = groupByYear((notes ?? []).filter((n) => !n.locked));
  const cur = years.find((y) => y.year === pick) ?? years[0];
  const asText = () => cur ? `Achievements ${cur.year}\n\n${[...cur.items].reverse().map(({ note, day }) => `${format(day, 'd MMM')}: ${note.title || 'Untitled'}${note.fields?.impact ? ` (${note.fields.impact})` : ''}`).join('\n')}\n` : '';
  return (
    <div className="space-y-3">
      <StartButtons ids={['brag']} />
      <p className="text-xs text-muted">Write wins down when they happen. At appraisal time, copy the whole year.</p>
      {!cur ? <EmptyState emoji="🏆" title="No entries yet" hint="Add what you shipped, fixed or learned." /> : (
        <>
          <div className="flex gap-2 overflow-x-auto" aria-label="Years">{years.map((y) => <Chip key={y.year} active={y.year === cur.year} onClick={() => setPick(y.year)}>{y.year} ({y.items.length})</Chip>)}</div>
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={async () => showToast((await copyText(asText())) ? `Copied ${cur.items.length} entries` : 'Could not copy')}>Copy {cur.year} as text</button>
          <ul className="space-y-2">
            {cur.items.map(({ note, day }) => (
              <li key={note.id}>
                <button onClick={() => openEditor(note.id)} className="w-full rounded-xl border border-line bg-card px-3 py-2 text-left">
                  <span className="block text-xs text-muted">{format(day, 'd MMM yyyy')}</span>
                  <span className="block font-medium">{note.title || 'Untitled'}</span>
                  {note.fields?.impact ? <span className="block text-sm text-muted">{String(note.fields.impact)}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function WorkScreen() {
  const [tab, setTab] = useState<Tab>('notes');
  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Work</h1>
      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Work sections">
        {TABS.map(([id, label]) => <span key={id} role="tab" aria-selected={tab === id}><Chip active={tab === id} onClick={() => setTab(id)}>{label}</Chip></span>)}
      </div>
      {tab === 'notes' && (
        <div className="space-y-3">
          <StartButtons ids={['standup', 'meeting', 'oneonone']} />
          <p className="text-xs text-muted">Action items with a due date show on Today until you tick them done.</p>
          <NoteList ids={['standup', 'meeting', 'oneonone']} empty="No work notes yet" sort={(a, b) => b.createdAt - a.createdAt}
            line={(n) => {
              const open = ((n.fields?.actions as { done?: boolean }[]) ?? []).filter((r) => !r.done).length;
              return [format(n.createdAt, 'd MMM'), open ? `${open} open action${open === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
            }} />
        </div>
      )}
      {tab === 'decisions' && (
        <div className="space-y-3">
          <StartButtons ids={['decision']} />
          <NoteList ids={['decision']} empty="No decisions logged" sort={(a, b) => String(b.fields?.date ?? '').localeCompare(String(a.fields?.date ?? '')) || b.createdAt - a.createdAt}
            line={(n) => [n.fields?.date ? format(parseISO(String(n.fields.date)), 'd MMM yyyy') : '', n.fields?.who, n.fields?.why].filter(Boolean).join(' · ')} />
        </div>
      )}
      {tab === 'report' && <Report />}
      {tab === 'brag' && <Brag />}
      {tab === 'balance' && <Balance />}
    </div>
  );
}
