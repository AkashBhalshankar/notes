import { useState } from 'react';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { Chip } from '../../components/ui';
import { useUI } from '../../app/store';
import { haptic } from '../../lib/haptics';
import { copyText } from '../../lib/share';
import { createFromTemplate } from '../templates/create';
import { getTemplate } from '../templates/store';
import { NoteList, StartButtons } from '../templates/NoteList';
import { challengeState, markChallenge, skillWeek, todaysJournal, yearStats } from './growth';

type Tab = 'journal' | 'goals' | 'library' | 'learn' | 'ideas' | 'reviews';
const TABS: [Tab, string][] = [['journal', '📔 Journal'], ['goals', '🎯 Goals'], ['library', '🎬 Library'], ['learn', '🌱 Learn'], ['ideas', '💡 Ideas'], ['reviews', '🗓️ Reviews']];
const ticks = (n: Note, id: string) => (Array.isArray(n.fields?.[id]) ? (n.fields![id] as { done: boolean }[]) : []);

function Journal() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const openEditor = useUI((s) => s.openEditor);
  const today = todaysJournal(notes ?? []);
  const go = async () => openEditor(today?.id ?? (await createFromTemplate(getTemplate('journal')!)).id);
  return (
    <div className="space-y-3">
      <button className="w-full rounded-2xl bg-accent py-4 text-lg font-semibold text-onaccent" onClick={() => void go()}>{today ? 'Open today’s journal' : 'Write today’s journal'}</button>
      <NoteList ids={['journal']} empty="No journal entries yet" sort={(a, b) => b.createdAt - a.createdAt} line={(n) => [n.fields?.mood, n.fields?.gratitude && `Grateful: ${String(n.fields.gratitude)}`].filter(Boolean).join(' · ') || undefined} />
    </div>
  );
}

function Learn() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const showToast = useUI((s) => s.showToast);
  const openEditor = useUI((s) => s.openEditor);
  const challenges = (notes ?? []).filter((n) => n.templateId === 'challenge' && n.deletedAt === undefined && !n.archived && !n.locked);
  return (
    <div className="space-y-3">
      <StartButtons ids={['learn', 'skill', 'challenge']} />
      {challenges.length > 0 && (
        <section aria-label="Challenges" className="space-y-2">
          {challenges.map((n) => {
            const s = challengeState(n);
            return (
              <div key={n.id} className="rounded-xl border border-line bg-card p-3">
                <button className="block w-full text-left" onClick={() => openEditor(n.id)}><span className="block font-medium">💯 {n.title || 'Challenge'}</span><span className="text-sm text-muted">Day {s.count} of {s.target}{s.complete ? ' · complete 🎉' : ''}</span></button>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-label={`${n.title || 'Challenge'} progress`} aria-valuenow={Math.round((s.count / s.target) * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-accent" style={{ width: `${Math.min(100, (s.count / s.target) * 100)}%` }} /></div>
                <button className="mt-2 rounded-lg border border-line px-3 py-1 text-sm disabled:opacity-50" disabled={s.doneToday || s.complete}
                  onClick={() => { haptic(); void db.notes.update(n.id, { fields: markChallenge(n), updatedAt: Date.now() }).then(() => showToast(`Day ${s.count + 1} done`)); }}>{s.doneToday ? 'Done today ✓' : 'I did it today'}</button>
              </div>
            );
          })}
        </section>
      )}
      <NoteList ids={['learn', 'skill']} empty="Log what you learn or practise" line={(n) => {
        if (n.templateId === 'skill') { const w = skillWeek(n); return `${w.hours} h this week${w.goal ? ` of ${w.goal} h` : ''}`; }
        const c = Array.isArray(n.fields?.log) ? n.fields!.log.length : 0;
        return `${c} thing${c === 1 ? '' : 's'} learned`;
      }} />
    </div>
  );
}

function Reviews() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const showToast = useUI((s) => s.showToast);
  const openEditor = useUI((s) => s.openEditor);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const stats = yearStats((notes ?? []).filter((n) => !n.locked && !getTemplate(n.templateId)?.private), year);
  const text = `${year} look-back\n${stats.map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`;
  const startYearly = async () => {
    const n = await createFromTemplate(getTemplate('yearly')!, { title: `${year} review`, fields: { year } });
    openEditor(n.id);
  };
  return (
    <div className="space-y-3">
      <StartButtons ids={['weekly', 'yearly']} />
      <section className={`rounded-2xl border p-3 ${now.getMonth() === 11 ? 'border-accent bg-accent/10' : 'border-line bg-card'}`} aria-label="Year look-back">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">{year} look-back</h3>
          <div className="flex gap-1"><button aria-label="Previous year" className="tap" onClick={() => setYear(year - 1)}>‹</button><button aria-label="Next year" className="tap" disabled={year >= now.getFullYear()} onClick={() => setYear(year + 1)}>›</button></div>
        </div>
        {now.getMonth() === 11 && year === now.getFullYear() && <p className="text-xs text-muted">It’s December. A good time for your yearly review.</p>}
        {stats.length === 0 ? <p className="mt-1 text-sm text-muted">Nothing logged for {year} yet.</p> : <ul className="mt-1 space-y-0.5 text-sm">{stats.map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><b>{v}</b></li>)}</ul>}
        <div className="mt-2 flex gap-2">
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={() => void startYearly()}>Start {year} review</button>
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" disabled={!stats.length} onClick={async () => showToast((await copyText(text)) ? 'Copied' : 'Could not copy')}>Copy look-back</button>
        </div>
        <p className="mt-1 text-xs text-muted">Private notes, such as health, are not counted.</p>
      </section>
      <NoteList ids={['weekly', 'yearly']} empty="No reviews yet" sort={(a, b) => b.createdAt - a.createdAt} line={(n) => format(n.createdAt, 'd MMM yyyy')} />
    </div>
  );
}

export function GrowthScreen() {
  const [tab, setTab] = useState<Tab>('journal');
  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Growth</h1>
      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Growth sections">
        {TABS.map(([id, label]) => <span key={id} role="tab" aria-selected={tab === id}><Chip active={tab === id} onClick={() => setTab(id)}>{label}</Chip></span>)}
      </div>
      {tab === 'journal' && <Journal />}
      {tab === 'goals' && (
        <div className="space-y-3"><StartButtons ids={['goal']} />
          <NoteList ids={['goal']} empty="No goals yet" line={(n) => { const m = ticks(n, 'milestones'); return `${m.filter((x) => x.done).length} of ${m.length} milestones${n.fields?.target ? ` · by ${String(n.fields.target)}` : ''}`; }} /></div>
      )}
      {tab === 'library' && (
        <div className="space-y-3"><StartButtons ids={['book']} />
          <NoteList ids={['book']} empty="Your list is empty" line={(n) => [n.fields?.type, n.fields?.status, n.fields?.rating ? '★'.repeat(Number(n.fields.rating)) : ''].filter(Boolean).join(' · ')} /></div>
      )}
      {tab === 'learn' && <Learn />}
      {tab === 'ideas' && (
        <div className="space-y-3"><StartButtons ids={['idea', 'braindump', 'proscons', 'someday']} />
          <NoteList ids={['idea', 'braindump', 'proscons', 'someday']} empty="Capture an idea, a quote or a decision" line={(n) => {
            if (n.templateId === 'braindump' || n.templateId === 'someday') return `${ticks(n, 'items').filter((x) => !x.done).length} open`;
            if (n.templateId === 'proscons') return `${ticks(n, 'pros').length} pros · ${ticks(n, 'cons').length} cons${n.fields?.decision ? ` · ${String(n.fields.decision)}` : ''}`;
            return String(n.fields?.source ?? '') || undefined;
          }} /></div>
      )}
      {tab === 'reviews' && <Reviews />}    </div>
  );
}
