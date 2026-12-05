import { useState, type ReactNode } from 'react';
import { format, parseISO } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { createNote } from '../../db/queries';
import { useUI } from '../../app/store';
import { useSetting } from '../../lib/settings';
import { dayKey, percent } from '../study/stats';
import { DEFAULT_WORK, withDefaults, type WorkData } from './data';
import { lateSummary, minutes, needsRest, nextAt, weekKey } from './work';

const box = 'rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';
const Card = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className="space-y-2 rounded-2xl border border-line bg-card p-3">
    <h3 className="font-semibold">{title}</h3>
    {hint && <p className="text-xs text-muted">{hint}</p>}
    {children}
  </section>
);
const progress = (pct: number, label: string) => (
  <div className="h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-label={label} aria-valuenow={Math.min(100, pct)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-accent" style={{ width: `${Math.min(100, pct)}%` }} /></div>
);
const hm = (mins: number) => `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
const DESK = [['Neck', 'Tilt your head to each side and hold for 15 seconds. Slow half circles, never full rolls.'], ['Shoulders', 'Roll your shoulders back 10 times, then squeeze the shoulder blades together for 5 seconds.'], ['Back', 'Sit tall, hands behind your head, and lean back over the chair top for 10 seconds. Stand and touch your toes gently.']];

export function Balance() {
  const [stored, save] = useSetting<Partial<WorkData>>('work', DEFAULT_WORK);
  const d = withDefaults(stored);
  const set = (p: Partial<WorkData>) => void save({ ...d, ...p });
  const showToast = useUI((s) => s.showToast);
  const now = new Date();
  const today = dayKey(now);
  const wk = weekKey(now);
  const shutdown = useLiveQuery(() => db.notes.filter((n) => n.templateId === 'shutdown' && n.deletedAt === undefined).first(), []);
  const [lateTime, setLateTime] = useState('');
  const [leaveDate, setLeaveDate] = useState('');
  const [hours, setHours] = useState('');
  const [energy, setEnergy] = useState(3);
  const [stress, setStress] = useState(3);
  const day = d.daily[today] ?? {};
  const setDay = (p: Partial<typeof day>) => {
    const keep = Object.entries({ ...d.daily, [today]: { ...day, ...p } }).sort(([a], [b]) => b.localeCompare(a)).slice(0, 60);
    set({ daily: Object.fromEntries(keep) });
  };

  const setShutdown = async () => {
    if (!Number.isFinite(minutes(d.logoff))) return showToast('Pick a log-off time first');
    const patch = { remindAt: nextAt(d.logoff), repeat: 'daily' as const, remindFired: false };
    if (shutdown) await db.notes.update(shutdown.id, { ...patch, updatedAt: Date.now() });
    else await createNote({ ...patch, templateId: 'shutdown', title: 'Time to log off. Done for today?', tags: ['work'], color: 2 });
    showToast(`Shutdown reminder set for ${d.logoff} every day`);
  };
  const doneForToday = async () => {
    const time = format(new Date(), 'HH:mm');
    set({ late: [...d.late.filter((e) => e.day !== today), { day: today, time }].slice(-120) });
    const title = `Done for today · ${format(new Date(), 'd MMM yyyy')}`;
    const html = `<p>Logged off at ${time}.</p>`;
    const existing = await db.notes.filter((n) => n.title === title && n.deletedAt === undefined).first();
    if (existing) await db.notes.update(existing.id, { html, text: `Logged off at ${time}.`, updatedAt: Date.now() });
    else await createNote({ title, html, text: `Logged off at ${time}.`, tags: ['work'], color: 2 });
    showToast('Done for today. Enjoy your evening.');
  };

  const late = lateSummary(d.late, d.logoff, now);
  const weekLog = d.late.filter((e) => lateSummary([e], d.logoff, now).entries).sort((a, b) => a.day.localeCompare(b.day));
  const planned = [...d.leave.planned].sort();
  const leaveLeft = d.leave.balance - planned.length;
  const famHours = d.family.logs.filter((l) => l.week === wk).reduce((a, l) => a + l.hours, 0);
  const checked = d.checkins.find((c) => c.week === wk);
  const rest = needsRest(d.checkins, now);
  const history = [...d.checkins].sort((a, b) => b.week.localeCompare(a.week)).slice(0, 4);

  return (
    <div className="space-y-3">
      <Card title="Log-off and shutdown" hint="A daily reminder to stop work. It fires while the app is open, and as a notification if you allowed them.">
        <div className="flex flex-wrap items-end gap-2">
          <label className="block text-sm"><span className="block text-xs text-muted">Usual log-off time</span>
            <input aria-label="Log-off time" type="time" value={d.logoff} onChange={(e) => set({ logoff: e.target.value })} className={box} /></label>
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={() => void setShutdown()}>{shutdown ? 'Update reminder' : 'Set daily reminder'}</button>
          {shutdown && <button className="px-2 py-1.5 text-sm text-muted underline" onClick={() => void db.notes.update(shutdown.id, { deletedAt: Date.now() }).then(() => showToast('Reminder removed'))}>Remove</button>}
        </div>
        <button className="w-full rounded-lg bg-accent py-2.5 text-onaccent" onClick={() => void doneForToday()}>Done for today</button>
      </Card>

      <Card title="Late hours" hint="“Done for today” logs the time you stopped. You can also add a time by hand.">
        <p className="text-sm">{late.entries === 0 ? 'Nothing logged this week.' : `This week: ${late.lateDays} late day${late.lateDays === 1 ? '' : 's'}${late.lateMinutes ? `, ${hm(late.lateMinutes)} after ${d.logoff}` : ''}. Latest stop ${late.latest}.`}</p>
        {weekLog.length > 0 && <ul className="text-sm">{weekLog.map((e) => <li key={e.day} className="flex justify-between"><span>{format(parseISO(e.day), 'EEE d MMM')} · {e.time}</span><button aria-label={`Remove ${e.day}`} className="px-1 text-muted" onClick={() => set({ late: d.late.filter((x) => x.day !== e.day) })}>✕</button></li>)}</ul>}
        <div className="flex gap-2"><input aria-label="Time you stopped today" type="time" value={lateTime} onChange={(e) => setLateTime(e.target.value)} className={box} />
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" disabled={!lateTime} onClick={() => { set({ late: [...d.late.filter((e) => e.day !== today), { day: today, time: lateTime }] }); setLateTime(''); }}>Log today</button></div>
      </Card>

      <Card title="Leave planner">
        <div className="flex flex-wrap items-end gap-2">
          <label className="block text-sm"><span className="block text-xs text-muted">Leave balance (days)</span>
            <input aria-label="Leave balance" type="number" min="0" step="0.5" value={d.leave.balance || ''} onChange={(e) => set({ leave: { ...d.leave, balance: Math.max(0, Number(e.target.value) || 0) } })} className={`${box} w-24`} /></label>
          <p className="pb-1.5 text-sm"><b>{leaveLeft}</b> left after {planned.length} planned</p>
        </div>
        {planned.length > 0 && <div className="flex flex-wrap gap-1.5">{planned.map((p) => <button key={p} aria-label={`Remove leave ${p}`} className="rounded-full bg-black/10 px-2 py-0.5 text-xs" onClick={() => set({ leave: { ...d.leave, planned: d.leave.planned.filter((x) => x !== p) } })}>{format(parseISO(p), 'd MMM')} ✕</button>)}</div>}
        <div className="flex gap-2"><input aria-label="Leave date" type="date" value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)} className={box} />
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" disabled={!leaveDate || planned.includes(leaveDate)} onClick={() => { set({ leave: { ...d.leave, planned: [...d.leave.planned, leaveDate] } }); setLeaveDate(''); }}>Plan day</button></div>
      </Card>

      <Card title="Family and me time" hint="A weekly goal for time that is not work.">
        <div className="flex items-end gap-2"><label className="block text-sm"><span className="block text-xs text-muted">Hours per week</span>
          <input aria-label="Family and me-time goal" type="number" min="1" max="100" value={d.family.goal} onChange={(e) => set({ family: { ...d.family, goal: Math.max(1, Number(e.target.value) || 1) } })} className={`${box} w-24`} /></label></div>
        {progress(percent(famHours, d.family.goal), 'Family and me time this week')}
        <p className="text-sm">{famHours} of {d.family.goal} hours this week</p>
        <div className="flex gap-2"><input aria-label="Hours to add" type="number" min="0" step="0.5" placeholder="Hours" value={hours} onChange={(e) => setHours(e.target.value)} className={`${box} w-24`} />
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" disabled={!(Number(hours) > 0)} onClick={() => { set({ family: { ...d.family, logs: [...d.family.logs, { week: wk, hours: Number(hours) }].slice(-60) } }); setHours(''); }}>Add</button></div>
      </Card>

      <Card title="Weekly check-in" hint="How was this week? Only for you. This is a gentle mirror, not medical advice.">
        {(['Energy', 'Stress'] as const).map((label) => {
          const v = label === 'Energy' ? energy : stress;
          return (
            <div key={label} role="radiogroup" aria-label={label} className="flex items-center gap-2 text-sm">
              <span className="w-14">{label}</span>
              {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={v === n} className={`h-9 w-9 rounded-full border ${v === n ? 'border-accent bg-accent text-onaccent' : 'border-line'}`} onClick={() => (label === 'Energy' ? setEnergy(n) : setStress(n))}>{n}</button>)}
              <span className="text-xs text-muted">{label === 'Energy' ? '1 drained, 5 great' : '1 calm, 5 heavy'}</span>
            </div>
          );
        })}
        <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={() => { set({ checkins: [...d.checkins.filter((c) => c.week !== wk), { week: wk, energy, stress }].slice(-52) }); showToast('Check-in saved'); }}>{checked ? 'Update this week' : 'Save this week'}</button>
        {history.length > 0 && <p className="text-xs text-muted">Recent: {history.map((c) => `${c.week.slice(-3)} energy ${c.energy}, stress ${c.stress}`).join(' · ')}</p>}
        {rest && <p role="status" className="rounded-xl bg-accent/15 px-3 py-2 text-sm">Two heavy weeks in a row. Consider some rest: an early night, a slow walk, or a day off if you can. If it keeps up, talking to someone you trust can help.</p>}
      </Card>

      <Card title="Health nudges" hint="Reminders show as in-app messages while the app is open.">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={d.nudges.eye} onChange={(e) => set({ nudges: { ...d.nudges, eye: e.target.checked } })} /> Eye rest every 20 minutes (20-20-20)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={d.nudges.stretch} onChange={(e) => set({ nudges: { ...d.nudges, stretch: e.target.checked } })} /> Stretch and posture every hour</label>
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <label className="block"><span className="block text-xs text-muted">Steps today</span><input aria-label="Steps today" type="number" min="0" value={day.steps ?? ''} onChange={(e) => setDay({ steps: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0) })} className={`${box} w-28`} /></label>
          <label className="block"><span className="block text-xs text-muted">Steps goal</span><input aria-label="Steps goal" type="number" min="1" value={d.stepsGoal} onChange={(e) => set({ stepsGoal: Math.max(1, Number(e.target.value) || 1) })} className={`${box} w-28`} /></label>
        </div>
        {progress(percent(day.steps ?? 0, d.stepsGoal), 'Steps today')}
        <div className="flex items-center gap-3 text-sm">
          <span>Water: {day.water ?? 0} of 8 glasses</span>
          <button aria-label="One less glass" className="tap rounded-lg border border-line" onClick={() => setDay({ water: Math.max(0, (day.water ?? 0) - 1) })}>−</button>
          <button aria-label="One more glass" className="tap rounded-lg border border-line" onClick={() => setDay({ water: Math.min(20, (day.water ?? 0) + 1) })}>+</button>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={day.lunchWalk === true} onChange={(e) => setDay({ lunchWalk: e.target.checked })} /> Lunch walk done</label>
        <details><summary className="cursor-pointer text-sm font-semibold">Desk exercises</summary>
          <ul className="mt-1 space-y-1 text-sm">{DESK.map(([n, t]) => <li key={n}><b>{n}:</b> {t}</li>)}</ul></details>
      </Card>
    </div>
  );
}
