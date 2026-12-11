import { useEffect, useRef, useState } from 'react';
import { askConfirm } from '../../components/Alert';
import { AnimatePresence, m } from 'framer-motion';
import { addDays, format, parseISO, setHours, startOfDay, subDays } from 'date-fns';
import { nanoid } from 'nanoid';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { createNote } from '../../db/queries';
import type { Note } from '../../db/types';
import { Chip, EmptyState } from '../../components/ui';
import { useUI } from '../../app/store';
import { haptic } from '../../lib/haptics';
import { useSetting } from '../../lib/settings';
import { dayKey, percent } from '../study/stats';
import { nextAt } from '../work/work';
import { NoteList, StartButtons } from '../templates/NoteList';
import {
  DEFAULT_FOODS, checkPR, doseTimes, habitStreak, habitWeek, mealKcal, personalRecords, toggleHabit, DEFAULT_HABITS,
  type Food, type HabitData, type HealthDay, type MealEntry, type WorkoutEntry,
} from './health';

type Tab = 'habits' | 'workout' | 'meals' | 'daily' | 'medicine' | 'records';
const TABS: [Tab, string][] = [['habits', '✅ Habits'], ['workout', '🏋️ Workout'], ['meals', '🍛 Meals'], ['daily', '🚶 Daily log'], ['medicine', '💊 Medicine'], ['records', '🩺 Records']];
const box = 'rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';
const num = (v: string) => (v === '' ? undefined : Math.max(0, Number(v) || 0));
const bar = (pct: number, label: string) => <div className="h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-label={label} aria-valuenow={Math.min(100, pct)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-accent" style={{ width: `${Math.min(100, pct)}%` }} /></div>;

function Habits() {
  const [data, save] = useSetting<HabitData>('habits', { items: [], logs: {} });
  const [text, setText] = useState('');
  const now = new Date();
  const day = dayKey(now);
  const week = habitWeek(data, now);
  const add = () => { const name = text.trim(); if (name) { void save({ ...data, items: [...data.items, { id: nanoid(6), name }] }); setText(''); } };
  return (
    <div className="space-y-3">
      {data.items.length === 0 && <button className="rounded-lg bg-accent px-4 py-2 text-sm text-onaccent" onClick={() => void save({ ...data, items: DEFAULT_HABITS })}>Start with suggested habits</button>}
      <ul className="space-y-2">
        {data.items.map((h) => {
          const on = data.logs[day]?.includes(h.id);
          const s = habitStreak(data.logs, h.id, now);
          const w = week.rows.find((r) => r.habit.id === h.id)?.done ?? 0;
          return (
            <li key={h.id} className="flex items-center gap-3 rounded-xl border border-line bg-card px-3 py-2">
              <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" aria-label={`${h.name} today`} checked={!!on} onChange={() => { haptic(); void save({ ...data, logs: toggleHabit(data.logs, day, h.id) }); }} />
              <span className="min-w-0 flex-1"><span className="block truncate">{h.name}</span><span className="text-xs text-muted">{s > 0 ? `🔥 ${s}-day streak · ` : ''}{w} of 7 days</span></span>
              <button aria-label={`Remove ${h.name}`} className="px-1 text-muted" onClick={() => void askConfirm(`Remove “${h.name}” and its history?`, { ok: 'Remove' }).then((ok) => { if (ok) void save({ items: data.items.filter((x) => x.id !== h.id), logs: Object.fromEntries(Object.entries(data.logs).map(([d, ids]) => [d, ids.filter((i) => i !== h.id)]).filter(([, ids]) => (ids as string[]).length)) }); })}>✕</button>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-2"><input aria-label="New habit" placeholder="New habit, e.g. read 10 pages" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} className={`${box} flex-1`} />
        <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={add}>Add</button></div>
      {data.items.length > 0 && (
        <section className="rounded-2xl border border-line bg-card p-3" aria-label="This week">
          <h3 className="text-sm font-semibold">Last 7 days: {week.percent}% done</h3>
          <div className="mt-1">{bar(week.percent, 'Habits done in the last 7 days')}</div>
        </section>
      )}
      <p className="text-xs text-muted">Habits also show on Today.</p>
    </div>
  );
}

function RestTimer() {
  const [left, setLeft] = useState(0);
  const end = useRef(0);
  const showToast = useUI((s) => s.showToast);
  useEffect(() => {
    if (!left) return;
    const t = setInterval(() => {
      const l = Math.max(0, Math.ceil((end.current - Date.now()) / 1000));
      setLeft(l);
      if (!l) { haptic(200); showToast('Rest over. Next set.'); }
    }, 250);
    return () => clearInterval(t);
  }, [left > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = (s: number) => { end.current = Date.now() + s * 1000; setLeft(s); };
  return (
    <section className="rounded-2xl border border-line bg-card p-3" aria-label="Rest timer">
      <h3 className="text-sm font-semibold">Rest timer</h3>
      <p className="my-1 text-3xl font-semibold tabular-nums" role="timer" aria-live="off">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
      <div className="flex flex-wrap gap-2">
        {[30, 60, 90, 120].map((s) => <button key={s} className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={() => start(s)}>{({ 30: '30s', 60: '1 min', 90: '1:30', 120: '2 min' } as Record<number, string>)[s]}</button>)}
        {left > 0 && <button className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={() => setLeft(0)}>Stop</button>}
      </div>
    </section>
  );
}

function Workout() {
  const [log, save] = useSetting<WorkoutEntry[]>('workouts', []);
  const showToast = useUI((s) => s.showToast);
  const [f, setF] = useState({ exercise: '', sets: '3', reps: '', weight: '', note: '' });
  const [pr, setPr] = useState<string>();
  const [restDay, setRestDay] = useState('0');
  const prs = personalRecords(log);
  const names = [...new Set(log.map((e) => e.exercise))];
  const submit = () => {
    const exercise = f.exercise.trim();
    const reps = num(f.reps) ?? 0, weight = num(f.weight) ?? 0, sets = num(f.sets) ?? 1;
    if (!exercise || (!reps && !weight)) return showToast('Add an exercise and reps or weight');
    const result = checkPR(log, { exercise, reps, weight });
    void save([...log, { id: nanoid(8), day: dayKey(new Date()), exercise, sets, reps, weight, note: f.note.trim() || undefined }].slice(-500));
    setF({ ...f, reps: '', note: '' });
    if (result === 'pr') { haptic(150); setPr(exercise); setTimeout(() => setPr(undefined), 2200); }
    else showToast(result === 'first' ? `First ${exercise} logged. This is your starting point.` : 'Saved');
  };
  const restReminder = async () => {
    const d = Number(restDay);
    let at = setHours(startOfDay(new Date()), 8);
    while (at.getDay() !== d || at.getTime() <= Date.now()) at = addDays(at, 1);
    await createNote({ title: 'Rest day today. Let your body recover.', templateId: 'restday', tags: ['health'], remindAt: at.getTime(), repeat: 'weekly', remindFired: false, archived: true });
    showToast(`Rest-day reminder every ${format(at, 'EEEE')} at 8:00`);
  };
  return (
    <div className="space-y-3">
      <AnimatePresence>
        {pr && <m.div role="status" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-x-6 top-1/3 z-[90] rounded-3xl bg-accent px-6 py-8 text-center text-onaccent shadow-md">
          <p className="text-5xl">🏆</p><p className="mt-2 text-2xl font-semibold">New PR!</p><p>{pr}</p></m.div>}
      </AnimatePresence>
      <section className="space-y-2 rounded-2xl border border-line bg-card p-3" aria-label="Log a set">
        <input aria-label="Exercise" list="ex-names" placeholder="Exercise" value={f.exercise} onChange={(e) => setF({ ...f, exercise: e.target.value })} className={`${box} w-full`} />
        <datalist id="ex-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
        <div className="grid grid-cols-3 gap-2">
          {([['sets', 'Sets'], ['reps', 'Reps'], ['weight', 'Weight (kg)']] as const).map(([k, l]) => (
            <label key={k} className="block text-xs text-muted">{l}<input aria-label={l} type="number" inputMode="decimal" min="0" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={`${box} mt-0.5 w-full`} /></label>
          ))}
        </div>
        <input aria-label="Note" placeholder="Note (optional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className={`${box} w-full`} />
        <button className="w-full rounded-lg bg-accent py-2.5 text-onaccent" onClick={submit}>Log</button>
      </section>
      <RestTimer />
      <section aria-label="Personal records">
        <h3 className="mb-1 text-sm font-semibold">Personal records</h3>
        {prs.length ? <ul className="space-y-1 text-sm">{prs.map((p) => <li key={p.id} className="flex justify-between rounded-lg border border-line bg-card px-3 py-1.5"><span>{p.exercise}</span><b>{p.weight} kg × {p.reps}</b></li>)}</ul> : <p className="text-sm text-muted">Log a few sessions and your best lifts appear here.</p>}
      </section>
      <section aria-label="Recent sets">
        <h3 className="mb-1 text-sm font-semibold">Recent</h3>
        <ul className="space-y-1 text-sm">
          {[...log].reverse().slice(0, 15).map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 py-1.5">
              <span className="min-w-0 truncate">{format(parseISO(e.day), 'd MMM')} · {e.exercise} {e.sets}×{e.reps}{e.weight ? ` @ ${e.weight} kg` : ''}{e.note ? ` · ${e.note}` : ''}</span>
              <button aria-label={`Delete ${e.exercise} ${e.day}`} className="px-1 text-muted" onClick={() => void save(log.filter((x) => x.id !== e.id))}>✕</button>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-wrap items-end gap-2 text-sm" aria-label="Rest-day reminder">
        <label className="block"><span className="block text-xs text-muted">Rest day</span>
          <select aria-label="Rest day" value={restDay} onChange={(e) => setRestDay(e.target.value)} className={box}>{['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
        <button className="rounded-lg border border-line px-3 py-1.5" onClick={() => void restReminder()}>Remind me weekly</button>
      </section>
      <StartButtons ids={['progresspic']} />
    </div>
  );
}

function Meals() {
  const [data, save] = useSetting<{ foods: Food[]; log: Record<string, MealEntry[]> }>('meals', { foods: DEFAULT_FOODS, log: {} });
  const [nf, setNf] = useState({ name: '', kcal: '' });
  const day = dayKey(new Date());
  const today = data.log[day] ?? [];
  const put = (entries: MealEntry[]) => {
    const keep = Object.entries({ ...data.log, [day]: entries }).filter(([, e]) => e.length).sort(([a], [b]) => b.localeCompare(a)).slice(0, 30);
    void save({ ...data, log: Object.fromEntries(keep) });
  };
  const eat = (fd: Food) => {
    const hit = today.find((e) => e.name === fd.name);
    put(hit ? today.map((e) => (e === hit ? { ...e, qty: e.qty + 1 } : e)) : [...today, { id: nanoid(6), name: fd.name, kcal: fd.kcal, qty: 1 }]);
  };
  return (
    <div className="space-y-3">
      <section aria-label="Quick picks"><h3 className="mb-1 text-sm font-semibold">Tap to add</h3>
        <div className="flex flex-wrap gap-2">{data.foods.map((fd) => <button key={fd.name} className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={() => eat(fd)}>{fd.name} · {fd.kcal}</button>)}</div></section>
      <section className="rounded-2xl border border-line bg-card p-3" aria-label="Today’s meals">
        <h3 className="text-sm font-semibold">Today: about {mealKcal(today)} kcal</h3>
        {today.length === 0 ? <p className="text-sm text-muted">Nothing logged yet.</p> : (
          <ul className="mt-1 space-y-1 text-sm">{today.map((e) => (
            <li key={e.id} className="flex items-center gap-2"><span className="flex-1">{e.name} × {e.qty} <span className="text-muted">({Math.round(e.kcal * e.qty)} kcal)</span></span>
              <button aria-label={`One less ${e.name}`} className="tap rounded border border-line" onClick={() => put(e.qty > 1 ? today.map((x) => (x === e ? { ...x, qty: x.qty - 1 } : x)) : today.filter((x) => x !== e))}>−</button>
              <button aria-label={`Remove ${e.name}`} className="px-1 text-muted" onClick={() => put(today.filter((x) => x !== e))}>✕</button></li>
          ))}</ul>)}
        <p className="mt-2 text-xs text-muted">Calories are rough guesses you can edit below.</p>
      </section>
      <details className="rounded-xl border border-line bg-card px-3 py-2"><summary className="cursor-pointer text-sm font-semibold">Edit foods and calories</summary>
        <ul className="mt-2 space-y-1.5">{data.foods.map((fd) => (
          <li key={fd.name} className="flex items-center gap-2 text-sm"><span className="flex-1">{fd.name}</span>
            <input aria-label={`${fd.name} kcal`} type="number" min="0" value={fd.kcal} onChange={(e) => void save({ ...data, foods: data.foods.map((x) => (x === fd ? { ...x, kcal: Math.max(0, Number(e.target.value) || 0) } : x)) })} className={`${box} w-20`} />
            <button aria-label={`Remove ${fd.name}`} className="px-1 text-muted" onClick={() => void save({ ...data, foods: data.foods.filter((x) => x !== fd) })}>✕</button></li>
        ))}</ul>
        <div className="mt-2 flex gap-2"><input aria-label="New food" placeholder="Food" value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} className={`${box} flex-1`} />
          <input aria-label="New food kcal" type="number" min="0" placeholder="kcal" value={nf.kcal} onChange={(e) => setNf({ ...nf, kcal: e.target.value })} className={`${box} w-20`} />
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" disabled={!nf.name.trim() || data.foods.some((x) => x.name === nf.name.trim())} onClick={() => { void save({ ...data, foods: [...data.foods, { name: nf.name.trim(), kcal: Number(nf.kcal) || 0 }] }); setNf({ name: '', kcal: '' }); }}>Add</button></div>
        <button className="mt-2 text-xs underline" onClick={() => void askConfirm('Restore the default food list?', { ok: 'Restore', destructive: false }).then((ok) => { if (ok) void save({ ...data, foods: DEFAULT_FOODS }); })}>Restore defaults</button>
      </details>
      <StartButtons ids={['mealplan', 'vrat']} />
    </div>
  );
}

function Daily() {
  const [all, save] = useSetting<Record<string, HealthDay>>('healthDaily', {});
  const now = new Date();
  const day = dayKey(now);
  const d = all[day] ?? {};
  const set = (p: Partial<HealthDay>) => {
    const keep = Object.entries({ ...all, [day]: { ...d, ...p } }).sort(([a], [b]) => b.localeCompare(a)).slice(0, 60);
    void save(Object.fromEntries(keep));
  };
  const days = Array.from({ length: 7 }, (_, i) => dayKey(subDays(now, 6 - i)));
  const maxSteps = Math.max(1, ...days.map((x) => all[x]?.steps ?? 0));
  const Num = ({ k, label, step }: { k: 'steps' | 'km' | 'sleep'; label: string; step?: string }) => (
    <label className="block text-xs text-muted">{label}<input aria-label={label} type="number" inputMode="decimal" min="0" step={step} value={d[k] ?? ''} onChange={(e) => set({ [k]: num(e.target.value) })} className={`${box} mt-0.5 w-full`} /></label>
  );
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2"><Num k="steps" label="Steps" /><Num k="km" label="Walk (km)" step="0.1" /><Num k="sleep" label="Sleep (hours)" step="0.5" /></div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <span>Water: {d.water ?? 0} glasses
          <button aria-label="One less glass" className="tap ml-2 rounded border border-line" onClick={() => set({ water: Math.max(0, (d.water ?? 0) - 1) })}>−</button>
          <button aria-label="One more glass" className="tap ml-1 rounded border border-line" onClick={() => set({ water: Math.min(30, (d.water ?? 0) + 1) })}>+</button></span>
        <span>Surya Namaskar: {d.surya ?? 0}
          <button aria-label="Add one round" className="tap ml-2 rounded border border-line" onClick={() => { haptic(); set({ surya: (d.surya ?? 0) + 1 }); }}>+1</button>
          <button aria-label="Add twelve rounds" className="ml-1 rounded border border-line px-2 py-1" onClick={() => set({ surya: (d.surya ?? 0) + 12 })}>+12</button>
          <button aria-label="Reset Surya Namaskar count" className="ml-1 px-1 text-muted" onClick={() => set({ surya: 0 })}>reset</button></span>
      </div>
      <div role="radiogroup" aria-label="Mood" className="flex items-center gap-1 text-2xl">
        <span className="mr-2 text-sm">Mood</span>{['😀', '🙂', '😐', '😔'].map((m) => <button key={m} role="radio" aria-checked={d.mood === m} className={`tap rounded-full ${d.mood === m ? 'bg-accent/25' : ''}`} onClick={() => set({ mood: d.mood === m ? undefined : m })}>{m}</button>)}
      </div>
      <div role="radiogroup" aria-label="Energy" className="flex items-center gap-1 text-sm"><span className="mr-2">Energy</span>
        {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={d.energy === n} className={`h-9 w-9 rounded-full border ${d.energy === n ? 'border-accent bg-accent text-onaccent' : 'border-line'}`} onClick={() => set({ energy: d.energy === n ? undefined : n })}>{n}</button>)}</div>
      <label className="block text-sm"><span className="block text-xs text-muted">Today’s healthy win</span>
        <input aria-label="Healthy win" value={d.win ?? ''} onChange={(e) => set({ win: e.target.value })} className={`${box} w-full`} placeholder="Took the stairs, skipped the sugar…" /></label>
      <section aria-label="Steps this week"><h3 className="mb-1 text-sm font-semibold">Steps, last 7 days</h3>
        <div className="flex h-20 items-end gap-2">{days.map((x) => <div key={x} className="flex flex-1 flex-col items-center justify-end gap-1"><div className="w-full rounded-t bg-accent/60" style={{ height: `${Math.max(2, ((all[x]?.steps ?? 0) / maxSteps) * 56)}px` }} aria-label={`${x}: ${all[x]?.steps ?? 0} steps`} /><span className="text-[10px] text-muted">{format(parseISO(x), 'EEEEE')}</span></div>)}</div></section>
      <p className="text-xs text-muted">{percent(d.steps ?? 0, 6000)}% of a 6,000 step day. Body measurements are in Records.</p>
    </div>
  );
}

const medTimes = (n: Note) => doseTimes(n.fields?.doses);

function Medicine() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const showToast = useUI((s) => s.showToast);
  const openEditor = useUI((s) => s.openEditor);
  const meds = (notes ?? []).filter((n) => n.templateId === 'medicine' && n.deletedAt === undefined && !n.archived && !n.locked);
  const remindersOf = (id: string) => (notes ?? []).filter((n) => n.templateId === 'medrem' && n.fields?.medId === id);
  const clear = (id: string) => db.notes.bulkDelete(remindersOf(id).map((n) => n.id));
  const setReminders = async (m: Note) => {
    const times = medTimes(m);
    if (!times.length) return showToast('Add dose times like 08:00 first');
    await clear(m.id);
    const name = String(m.fields?.name ?? '') || m.title || 'medicine';
    const dose = String(m.fields?.dose ?? '');
    for (const t of times) {
      await createNote({ title: `Take ${name}${dose ? ` (${dose})` : ''}`, templateId: 'medrem', fields: { medId: m.id }, tags: ['health'], remindAt: nextAt(t), repeat: 'daily', remindFired: false, archived: true });
    }
    showToast(`${times.length} daily reminder${times.length === 1 ? '' : 's'} set`);
  };
  return (
    <div className="space-y-3">
      <StartButtons ids={['medicine']} />
      <p className="text-xs text-muted">Add dose times in 24-hour form, then set reminders. Works for parents’ medicines too: put their name in “For”. Reminders appear on Today and as notifications if allowed. They fire while the app is open or in the background where your browser allows.</p>
      {meds.length === 0 ? <EmptyState emoji="💊" title="No medicines yet" /> : meds.map((m) => {
        const active = m.fields?.status !== 'Done';
        const count = remindersOf(m.id).length;
        return (
          <section key={m.id} className="rounded-xl border border-line bg-card p-3">
            <button className="block w-full text-left" onClick={() => openEditor(m.id)}><span className="block font-medium">{String(m.fields?.name ?? '') || m.title || 'Medicine'}{m.fields?.person ? ` · ${String(m.fields.person)}` : ''}</span>
              <span className="text-xs text-muted">{[m.fields?.dose, medTimes(m).join(', ')].filter(Boolean).join(' · ') || 'No dose times yet'}{!active ? ' · finished' : ''}</span></button>
            <div className="mt-1.5 flex gap-2">
              {active && <button className="rounded-lg border border-line px-3 py-1 text-xs" onClick={() => void setReminders(m)}>{count ? 'Update reminders' : 'Set daily reminders'}</button>}
              {count > 0 && <button className="rounded-lg border border-line px-3 py-1 text-xs" onClick={() => void clear(m.id).then(() => showToast('Reminders removed'))}>Clear reminders ({count})</button>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function HealthScreen() {
  const [tab, setTab] = useState<Tab>('habits');
  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Health</h1>
      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Health sections">
        {TABS.map(([id, label]) => <span key={id} role="tab" aria-selected={tab === id}><Chip active={tab === id} onClick={() => setTab(id)}>{label}</Chip></span>)}
      </div>
      {tab === 'habits' && <Habits />}
      {tab === 'workout' && <Workout />}
      {tab === 'meals' && <Meals />}
      {tab === 'daily' && <Daily />}
      {tab === 'medicine' && <Medicine />}
      {tab === 'records' && (
        <div className="space-y-3">
          <StartButtons ids={['doctor', 'familyhealth', 'vaccine', 'body', 'progresspic']} />
          <p className="text-xs text-muted">Health notes stay out of “On this day”. Lock any of them with the 🔒 menu to hide it behind your PIN.</p>
          <NoteList ids={['doctor', 'familyhealth', 'vaccine', 'body', 'progresspic']} empty="No health records yet" line={(n) => {
            const f = n.fields ?? {};
            return [f.person, f.doctor, f.date, f.next ? `next ${f.next}` : ''].filter(Boolean).join(' · ');
          }} />
        </div>
      )}
      <p className="mt-8 text-center text-xs text-muted">Everything here is entered by you and stays on your device. It is not medical advice. See a doctor for health concerns.</p>
    </div>
  );
}
