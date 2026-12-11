import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { nanoid } from 'nanoid';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { Chip, EmptyState, Modal } from '../../components/ui';
import { useUI } from '../../app/store';
import { haptic } from '../../lib/haptics';
import { createFromTemplate, startTemplate } from '../templates/create';
import { getTemplate, useTemplates } from '../templates/store';
import { exportCardsPdf } from '../notes/export';
import { buildCards, reviewOrder, subjects, type Card, type Known } from './cards';
import { SYLLABI } from './syllabi';
import { badges, paceHint, percent, streak, todayMinutes, weekSummary } from './stats';
import { useTimer } from './timer';

type Tab = 'cards' | 'exams' | 'timer';
const bar = (pct: number) => <div className="h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-accent" style={{ width: `${pct}%` }} /></div>;
const box = 'rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';

function Revise({ cards, known, onClose }: { cards: Card[]; known: Known; onClose: () => void }) {
  const [deck] = useState(() => reviewOrder(cards, known));
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);
  const [local, setLocal] = useState<Known>({});
  const card = deck[i];
  const mark = async (v: 'known' | 'unknown') => {
    haptic();
    const next = { ...known, ...local, [card.key]: v };
    setLocal(next);
    await db.settings.put({ key: 'cardKnown', value: next });
    setShow(false); setI(i + 1);
  };
  const knownCount = Object.values(local).filter((v) => v === 'known').length;
  return (
    <Modal title={card ? `Revise · ${i + 1} of ${deck.length}` : 'All done'} onClose={onClose}>
      {card ? (
        <div className="space-y-4">
          <button onClick={() => setShow(true)} aria-label={show ? 'Answer' : 'Show answer'} className="min-h-40 w-full rounded-2xl border border-line p-5 text-left" style={{ background: 'var(--c2)' }}>
            <p className="text-xs text-muted">{card.subject}</p>
            <p className="mt-1 text-lg font-semibold">{card.front}</p>
            {show ? <p className="mt-3 whitespace-pre-line border-t border-line pt-3 text-sm">{card.back}</p> : <p className="mt-6 text-xs text-muted">Tap to reveal</p>}
          </button>
          {show && (
            <div className="flex gap-2">
              <button className="flex-1 rounded-lg border border-line py-2.5" onClick={() => void mark('unknown')}>Still learning</button>
              <button className="flex-1 rounded-lg bg-accent py-2.5 text-onaccent" onClick={() => void mark('known')}>I know it</button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3 text-center">
          <p className="text-4xl">🎉</p>
          <p>{knownCount} of {deck.length} marked as known this round.</p>
          <button className="w-full rounded-lg bg-accent py-2.5 text-onaccent" onClick={onClose}>Finish</button>
        </div>
      )}
    </Modal>
  );
}

function Cards() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const user = useTemplates((s) => s.user);
  const known = (useLiveQuery(() => db.settings.get('cardKnown'), [])?.value as Known | undefined) ?? {};
  const openEditor = useUI((s) => s.openEditor);
  const showToast = useUI((s) => s.showToast);
  const [subject, setSubject] = useState<string>();
  const [revise, setRevise] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = useMemo(() => buildCards(notes ?? [], getTemplate), [notes, user]);
  const shown = subject ? all.filter((c) => c.subject === subject) : all;
  const kc = shown.filter((c) => known[c.key] === 'known').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[['formula', '🧮 Formula'], ['definition', '📘 Definition'], ['facts', '📅 Facts'], ['mistake', '⚠️ Mistake']].map(([id, l]) => (
          <button key={id} className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={() => void startTemplate(id)}>+ {l}</button>
        ))}
      </div>
      {all.length === 0 ? <EmptyState emoji="🗂️" title="No cards yet" hint="Make formula, definition, facts or mistake cards. Key points in a study note become flashcards too." /> : (
        <>
          <div className="flex gap-2 overflow-x-auto" aria-label="Subjects">
            <Chip active={!subject} onClick={() => setSubject(undefined)}>All</Chip>
            {subjects(all).map((s) => <Chip key={s} active={subject === s} onClick={() => setSubject(subject === s ? undefined : s)}>{s}</Chip>)}
          </div>
          <div className="flex items-center gap-3">
            <button disabled={!shown.length} className="rounded-lg bg-accent px-4 py-2 text-sm text-onaccent disabled:opacity-40" onClick={() => setRevise(true)}>Revise {shown.length} cards</button>
            <button disabled={!shown.length} className="rounded-lg border border-line px-4 py-2 text-sm disabled:opacity-40" onClick={async () => { showToast('Preparing PDF…'); try { await exportCardsPdf(subject ?? 'All subjects', shown); } catch { showToast('PDF export failed'); } }}>Export PDF</button>
            <span className="ml-auto text-xs text-muted">{kc} known</span>
          </div>
          <ul className="space-y-2">
            {shown.map((c) => (
              <li key={c.key}>
                <button onClick={() => openEditor(c.noteId)} className="w-full rounded-xl border border-line bg-card px-4 py-3 text-left text-sm">
                  <span className="flex items-center justify-between gap-2"><span className="font-medium">{c.front}</span><span className="text-xs text-muted">{known[c.key] === 'known' ? '✓ ' : ''}{c.subject}</span></span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{c.back}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {revise && <Revise cards={shown} known={known} onClose={() => setRevise(false)} />}
    </div>
  );
}

function Exams() {
  const notes = useLiveQuery(() => db.notes.where('kind').equals('exam').toArray(), []) ?? [];
  const openEditor = useUI((s) => s.openEditor);
  const exams = notes.filter((n) => n.deletedAt === undefined && !n.archived && n.templateId === 'exam');
  const today = new Date();
  const fromSyllabus = async (key: string) => {
    const s = SYLLABI[key];
    const topics = s.topics.map((text) => ({ id: nanoid(6), text, done: false }));
    const n = await createFromTemplate(getTemplate('exam')!, { title: s.title, fields: { topics } });
    openEditor(n.id);
  };
  return (
    <div className="space-y-5">
      <section>
        <h2 className="mb-1.5 text-xs font-semibold text-muted">Your exams</h2>
        {exams.length === 0 && <p className="text-sm text-muted">No exam yet. Start from a syllabus below, or make a blank exam countdown.</p>}
        <ul className="space-y-2">
          {exams.map((n) => {
            const items = (Array.isArray(n.fields?.topics) ? n.fields!.topics : []) as { done: boolean }[];
            const done = items.filter((i) => i.done).length;
            const date = typeof n.fields?.date === 'string' && n.fields.date ? parseISO(n.fields.date) : undefined;
            const days = date ? differenceInCalendarDays(date, today) : undefined;
            return (
              <li key={n.id}>
                <button onClick={() => openEditor(n.id)} className="w-full space-y-1.5 rounded-xl border border-line bg-card px-4 py-3 text-left text-sm">
                  <span className="flex items-baseline justify-between"><span className="font-medium">{n.title || 'Exam'}</span>
                    <span className="text-xs text-muted">{date ? `${days! < 0 ? 'passed' : days === 0 ? 'today' : `${days} days left`} · ${format(date, 'd MMM')}` : 'no date'}</span></span>
                  {bar(percent(done, items.length))}
                  <span className="block text-xs text-muted">{done} of {items.length} topics{days !== undefined ? ` · ${paceHint(items.length - done, days)}` : ''}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button className="mt-2 rounded-lg border border-line px-4 py-2 text-sm" onClick={() => void startTemplate('exam')}>+ Blank exam countdown</button>
      </section>
      <section>
        <h2 className="mb-1.5 text-xs font-semibold text-muted">Start from a syllabus</h2>
        <div className="flex flex-wrap gap-2">{Object.keys(SYLLABI).map((k) => <Chip key={k} onClick={() => void fromSyllabus(k)}>{k}</Chip>)}</div>
        <p className="mt-1.5 text-xs text-muted">These are short starting lists. Edit them to match the current official syllabus.</p>
      </section>
      <section>
        <h2 className="mb-1.5 text-xs font-semibold text-muted">Practice and planning</h2>
        <div className="flex flex-wrap gap-2">
          {[['mocklog', '📝 Mock-test log'], ['pyq', '🗂️ Previous-year questions'], ['currentaffairs', '📰 Current affairs'], ['timetable', '🗓️ Weekly timetable'], ['doubts', '❓ Doubts list'], ['study', '📖 Study note']].map(([id, l]) => (
            <button key={id} className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={() => void startTemplate(id)}>{l}</button>
          ))}
        </div>
      </section>
    </div>
  );
}

const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

function Timer() {
  const t = useTimer();
  const live = useLiveQuery(() => db.studySessions.toArray(), []);
  const sessions = useMemo(() => live ?? [], [live]);
  const now = new Date();
  const week = weekSummary(sessions, now);
  const st = streak(new Set(sessions.map((s) => s.day)), now);
  const total = sessions.reduce((a, s) => a + s.minutes, 0);
  const today = todayMinutes(sessions, now);
  const earned = badges(st, total);
  const known = useMemo(() => [...new Set(sessions.map((s) => s.subject).filter(Boolean))], [sessions]);
  const maxDay = Math.max(30, ...week.days.map((d) => d.minutes));
  const num = (v: string, d: number) => Math.min(180, Math.max(1, Number(v) || d));
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-card p-5 text-center">
        <p className="text-xs text-muted">{t.mode === 'focus' ? 'Focus' : 'Break'}</p>
        <p className="my-2 font-mono text-6xl tabular-nums" role="timer" aria-live="off">{mmss(t.left)}</p>
        <div className="flex justify-center gap-2">
          {t.running ? <button className="rounded-lg bg-accent px-6 py-2.5 text-onaccent" onClick={t.pause}>Pause</button> : <button className="rounded-lg bg-accent px-6 py-2.5 text-onaccent" onClick={t.start}>Start</button>}
          <button className="rounded-lg border border-line px-4 py-2.5" onClick={t.reset}>Reset</button>
          <button className="rounded-lg border border-line px-4 py-2.5" onClick={t.skip}>{t.mode === 'focus' ? 'Skip to break' : 'Skip break'}</button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-left text-xs text-muted">
          <label>Subject<input list="subjects" value={t.subject} onChange={(e) => t.set({ subject: e.target.value })} className={`${box} mt-0.5 w-full text-ink`} /></label>
          <label>Focus (min)<input type="number" min={1} max={180} value={t.focusMin} onChange={(e) => t.set({ focusMin: num(e.target.value, 25) })} className={`${box} mt-0.5 w-full text-ink`} /></label>
          <label>Break (min)<input type="number" min={1} max={60} value={t.breakMin} onChange={(e) => t.set({ breakMin: num(e.target.value, 5) })} className={`${box} mt-0.5 w-full text-ink`} /></label>
        </div>
        <datalist id="subjects">{known.map((s) => <option key={s} value={s} />)}</datalist>
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between text-sm"><span>Today: {today} of {t.goal} min</span>
          <label className="text-xs text-muted">Daily goal <input type="number" min={10} step={10} value={t.goal} onChange={(e) => t.set({ goal: Math.max(10, Number(e.target.value) || 120) })} className={`${box} w-20 text-ink`} /></label></div>
        {bar(Math.min(100, percent(today, t.goal)))}
        <p className="text-sm">Streak: {st} {st === 1 ? 'day' : 'days'}</p>
      </section>

      <section aria-label="This week">
        <h2 className="mb-1.5 text-xs font-semibold text-muted">This week · {week.total} min</h2>
        <div className="flex h-28 items-end gap-1.5 rounded-xl border border-line bg-card p-3">
          {week.days.map((d) => (
            <div key={d.day} className="flex flex-1 flex-col items-center justify-end gap-1">
              <div className="w-full rounded-t bg-accent" style={{ height: `${Math.max(2, (d.minutes / maxDay) * 100)}%` }} title={`${d.minutes} min`} />
              <span className="text-[10px] text-muted">{format(parseISO(d.day), 'EEEEE')}</span>
            </div>
          ))}
        </div>
        {week.bySubject.length > 0 && <ul className="mt-2 space-y-0.5 text-sm">{week.bySubject.map((s) => <li key={s.subject} className="flex justify-between"><span>{s.subject}</span><span className="text-muted">{s.minutes} min</span></li>)}</ul>}
      </section>

      <section>
        <h2 className="mb-1.5 text-xs font-semibold text-muted">Badges</h2>
        {earned.length ? <div className="flex flex-wrap gap-2">{earned.map((b) => <span key={b} className="rounded-full bg-accent/20 px-3 py-1 text-sm">🏅 {b}</span>)}</div> : <p className="text-sm text-muted">Study 3 days in a row or 10 hours in total to earn your first badge.</p>}
      </section>
    </div>
  );
}

export function StudyScreen() {
  const [tab, setTab] = useState<Tab>('cards');
  useEffect(() => { document.title = 'Study · A1Notes'; return () => { document.title = 'A1Notes'; }; }, []);
  return (
    <div className="px-3 pb-32 pt-3">
      <div className="mb-3 flex items-center gap-1">
        <Link to="/areas" aria-label="Back to areas" className="tap">←</Link>
        <h1 className="text-xl font-semibold">Study</h1>
      </div>
      <div className="mb-4 flex gap-2" role="tablist">
        {([['cards', 'Cards'], ['exams', 'Exams'], ['timer', 'Timer']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full border px-4 py-1.5 text-sm ${tab === k ? 'border-accent bg-accent text-onaccent' : 'border-line'}`}>{l}</button>
        ))}
      </div>
      {tab === 'cards' && <Cards />}
      {tab === 'exams' && <Exams />}
      {tab === 'timer' && <Timer />}
    </div>
  );
}
