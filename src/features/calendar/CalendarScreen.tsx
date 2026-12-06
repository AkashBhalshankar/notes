import { useMemo, useState } from 'react';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { useUI } from '../../app/store';
import { getTemplate, useTemplates } from '../templates/store';
import { KIND_LABEL, dayKey, eventsByDay, type CalKind } from './calendar';

const DOT: Record<CalKind, string> = {
  reminder: 'bg-accent', bill: 'bg-amber-500', birthday: 'bg-pink-500', exam: 'bg-red-500', followup: 'bg-sky-500', revise: 'bg-emerald-500', due: 'bg-violet-500',
};
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Month view of everything dated: reminders, bills, birthdays, exams, follow-ups and due dates. */
export function CalendarScreen() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const user = useTemplates((s) => s.user);
  const open = useUI((s) => s.openEditor);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [sel, setSel] = useState(() => dayKey(new Date()));

  const days = useMemo(() => eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) }), [month]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const events = useMemo(() => eventsByDay(notes ?? [], getTemplate, days[0], days[days.length - 1]), [notes, days, user]);
  const list = events[sel] ?? [];
  const go = (m: Date) => { setMonth(m); setSel(dayKey(isSameMonth(m, new Date()) ? new Date() : m)); };

  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Calendar</h1>
      <div className="mb-2 flex items-center justify-between">
        <button aria-label="Previous month" className="tap" onClick={() => go(addMonths(month, -1))}><ChevronLeft size={20} strokeWidth={1.5} aria-hidden /></button>
        <button className="font-semibold" onClick={() => go(startOfMonth(new Date()))} aria-label="Jump to this month">{format(month, 'MMMM yyyy')}</button>
        <button aria-label="Next month" className="tap" onClick={() => go(addMonths(month, 1))}><ChevronRight size={20} strokeWidth={1.5} aria-hidden /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted" aria-hidden>{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1" role="grid" aria-label={format(month, 'MMMM yyyy')}>
        {days.map((d) => {
          const k = dayKey(d), ev = events[k] ?? [], kinds = [...new Set(ev.filter((e) => !e.done).map((e) => e.kind))].slice(0, 4);
          return (
            <button key={k} role="gridcell" aria-selected={sel === k} aria-label={`${format(d, 'EEEE d MMMM')}, ${ev.length} items`} onClick={() => setSel(k)}
              className={`flex h-12 flex-col items-center justify-center rounded-xl border text-sm ${sel === k ? 'border-accent bg-accent/15 font-semibold' : 'border-transparent'} ${isSameMonth(d, month) ? '' : 'opacity-40'} ${isToday(d) ? 'ring-1 ring-accent' : ''}`}>
              {format(d, 'd')}
              <span className="mt-0.5 flex h-1.5 gap-0.5">{kinds.map((kd) => <i key={kd} className={`h-1.5 w-1.5 rounded-full ${DOT[kd]}`} />)}</span>
            </button>
          );
        })}
      </div>
      <h2 className="mb-1.5 mt-5 text-xs font-semibold text-muted">{format(new Date(sel + 'T00:00'), 'EEEE, d MMMM')}</h2>
      {list.length === 0 ? <p className="text-sm text-muted">Nothing dated on this day.</p> : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {list.map((e, i) => (
            <li key={e.note.id + i}>
              <button onClick={() => open(e.note.id)} className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm ${e.done ? 'text-muted line-through' : ''}`}>
                <i className={`h-2 w-2 shrink-0 rounded-full ${DOT[e.kind]}`} aria-hidden />
                <span className="flex-1 truncate">{e.label}</span>
                <span className="text-xs text-muted">{KIND_LABEL[e.kind]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
