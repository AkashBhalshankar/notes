import { useMemo, useState } from 'react';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { Cake, CalendarClock, CalendarPlus, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { useUI } from '../../app/store';
import { getTemplate, useTemplates } from '../templates/store';
import { KIND_LABEL, dayKey, eventsByDay, type CalKind } from './calendar';
import { countdownText, datesByDay, daysUntil, turning } from './dates';
import { DateSheet } from './DateSheet';
import { MoodCalendar } from './MoodCalendar';
import { buildIcs } from './ics';
import { holidaysByDay } from './holidays';
import { download } from '../backup/backup';
import { Chip, DropPill } from '../../components/ui';
import type { DateItem } from '../../db/types';

const DOT: Record<CalKind | 'plan' | 'holiday', string> = {
  holiday: 'bg-slate-400', plan: 'bg-teal-500', reminder: 'bg-accent', bill: 'bg-amber-500', birthday: 'bg-pink-500', exam: 'bg-red-500', followup: 'bg-sky-500', revise: 'bg-emerald-500', due: 'bg-violet-500',
};
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type Filter = 'all' | 'birthdays' | 'plans' | 'notes';
const FILTERS: [Filter, string][] = [['all', 'All'], ['birthdays', 'Birthdays'], ['plans', 'Plans'], ['notes', 'Notes']];

/** Month view of everything dated: reminders, bills, birthdays, plans, exams, follow-ups and due dates. A People tab lists every birthday. */
export function CalendarScreen() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const user = useTemplates((s) => s.user);
  const open = useUI((s) => s.openEditor);
  const festivals = useUI((s) => s.festivals);
  const showToast = useUI((s) => s.showToast);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [sel, setSel] = useState(() => dayKey(new Date()));

  const days = useMemo(() => eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) }), [month]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const events = useMemo(() => eventsByDay(notes ?? [], getTemplate, days[0], days[days.length - 1]), [notes, days, user]);
  const dates = useLiveQuery(() => db.dates.toArray(), []);
  const [filter, setFilter] = useState<Filter>('all');
  const [tab, setTab] = useState<'month' | 'people' | 'moods'>('month');
  const [sheet, setSheet] = useState<{ item?: DateItem; type?: DateItem['type'] } | null>(null);
  const shown = useMemo(() => (dates ?? []).filter((d) => filter === 'all' || (filter === 'birthdays' ? d.type === 'birthday' : filter === 'plans' ? d.type === 'plan' : false)), [dates, filter]);
  const dated = useMemo(() => datesByDay(shown, days[0], days[days.length - 1]), [shown, days]);
  const noteEvents = filter === 'all' || filter === 'notes' ? events : filter === 'birthdays' ? Object.fromEntries(Object.entries(events).map(([k, v]) => [k, v.filter((e) => e.kind === 'birthday')])) : {};
  const holidays = useMemo(() => (festivals && (filter === 'all') ? holidaysByDay(days[0], days[days.length - 1]) : {}), [festivals, filter, days]);
  const list = noteEvents[sel] ?? [];
  const dlist = dated[sel] ?? [];
  const summary = useMemo(() => {
    const inMonth = (k: string) => k.startsWith(format(month, 'yyyy-MM'));
    const count = (t: DateItem['type']) => Object.entries(datesByDay((dates ?? []).filter((x) => x.type === t), startOfMonth(month), endOfMonth(month))).filter(([k]) => inMonth(k)).reduce((n, [, v]) => n + v.length, 0);
    const b = count('birthday'), p = count('plan');
    return b + p === 0 ? 'Nothing planned this month' : [b ? `${b} ${b === 1 ? 'birthday' : 'birthdays'}` : '', p ? `${p} ${p === 1 ? 'plan' : 'plans'}` : ''].filter(Boolean).join(', ') + ' this month';
  }, [dates, month]);
  const people = useMemo(() => (dates ?? []).filter((d) => d.type === 'birthday').map((d) => ({ d, days: daysUntil(d) })).sort((a, b) => a.days - b.days || a.d.title.localeCompare(b.d.title)), [dates]);
  const go = (m: Date) => { setMonth(m); setSel(dayKey(isSameMonth(m, new Date()) ? new Date() : m)); };

  return (
    <div className="px-3 pb-32 pt-3">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Calendar</h1>
        <button className="tap flex items-center gap-1 rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-onaccent" onClick={() => setSheet({ type: tab === 'people' ? 'birthday' : undefined })}><Plus size={16} aria-hidden /> Add</button>
      </div>
      <div className="mb-3 flex gap-2 overflow-x-auto" role="tablist" aria-label="Calendar view">
        <Chip active={tab === 'month'} onClick={() => setTab('month')}>Month</Chip>
        <Chip active={tab === 'people'} onClick={() => setTab('people')}>People</Chip>
        <Chip active={tab === 'moods'} onClick={() => setTab('moods')}>Moods</Chip>
        {tab === 'month' && <DropPill label="Show" value={filter} onChange={(k) => setFilter(k as Filter)} options={FILTERS.map(([k, l]) => ({ key: k, label: l }))} />}
      </div>
      {tab === 'moods' ? (
        <>
          <div className="mb-2 flex items-center justify-between">
            <button aria-label="Previous month" className="tap" onClick={() => go(addMonths(month, -1))}><ChevronLeft size={20} strokeWidth={1.5} aria-hidden /></button>
            <span className="font-semibold">{format(month, 'MMMM yyyy')}</span>
            <button aria-label="Next month" className="tap" onClick={() => go(addMonths(month, 1))}><ChevronRight size={20} strokeWidth={1.5} aria-hidden /></button>
          </div>
          <MoodCalendar month={month} />
        </>
      ) : tab === 'people' ? (
        people.length === 0 ? <p className="text-sm text-muted">No birthdays yet. Add one and it will show on Today a week before.</p> : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
            {people.map(({ d, days: n }) => (
              <li key={d.id}>
                <button onClick={() => setSheet({ item: d })} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm">
                  <Cake size={16} className="shrink-0 text-pink-500" aria-hidden />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{d.title}</span>
                    <span className="block text-xs text-muted">{format(parseISO(d.date), d.noYear ? 'd MMMM' : 'd MMMM yyyy')}{d.relation ? ` · ${d.relation}` : ''}{(d.gifts ?? []).some((g) => !g.done) ? ' · gift ideas' : ''}</span></span>
                  <span className="text-right text-xs text-muted">{countdownText(n)}{turning(d) ? <span className="block">turns {turning(d)}</span> : null}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : <>
      <div className="mb-2 flex items-center justify-between">
        <button aria-label="Previous month" className="tap" onClick={() => go(addMonths(month, -1))}><ChevronLeft size={20} strokeWidth={1.5} aria-hidden /></button>
        <button className="font-semibold" onClick={() => go(startOfMonth(new Date()))} aria-label="Jump to this month">{format(month, 'MMMM yyyy')}</button>
        <button aria-label="Next month" className="tap" onClick={() => go(addMonths(month, 1))}><ChevronRight size={20} strokeWidth={1.5} aria-hidden /></button>
      </div>
      <p className="mb-2 text-center text-xs text-muted">{summary}</p>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted" aria-hidden>{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
      <div key={format(month, 'yyyy-MM')} className="month-flip mt-1 grid grid-cols-7 gap-1" role="grid" aria-label={format(month, 'MMMM yyyy')}>
        {days.map((d) => {
          const k = dayKey(d), ev = noteEvents[k] ?? [], dv = dated[k] ?? [], hv = holidays[k] ?? [], busy = ev.length + dv.length >= 4;
          const kinds = [...new Set([...ev.filter((e) => !e.done).map((e) => e.kind as CalKind | 'plan' | 'holiday'), ...dv.map((x) => (x.type === 'plan' ? 'plan' : 'birthday') as CalKind | 'plan'), ...(hv.length ? ['holiday' as const] : [])])].slice(0, 4);
          return (
            <button key={k} role="gridcell" aria-selected={sel === k} aria-label={`${format(d, 'EEEE d MMMM')}, ${ev.length + dv.length + hv.length} items${busy ? ', busy' : ''}`} onClick={() => setSel(k)}
              className={`flex h-12 flex-col items-center justify-center rounded-xl border text-sm ${busy ? 'font-bold underline decoration-accent decoration-2 underline-offset-4' : ''} ${sel === k ? 'border-accent bg-accent/15 font-semibold' : 'border-transparent'} ${isSameMonth(d, month) ? '' : 'opacity-40'} ${isToday(d) ? 'ring-1 ring-accent' : ''}`}>
              {format(d, 'd')}
              <span className="mt-0.5 flex h-1.5 gap-0.5">{kinds.map((kd) => <i key={kd} className={`h-1.5 w-1.5 rounded-full ${DOT[kd]}`} />)}</span>
            </button>
          );
        })}
      </div>
      <h2 className="mt-5 mb-2 text-xs font-semibold text-muted">{format(new Date(sel + 'T00:00'), 'EEEE, d MMMM')}</h2>
      <div className="mb-3 flex gap-2" aria-label={`Add on ${sel}`}>
        <button onClick={() => setSheet({ type: 'birthday' })} className="tint press flex flex-1 items-center justify-center gap-1.5 py-2 text-sm font-medium text-accent"><Cake size={15} aria-hidden />Add birthday</button>
        <button onClick={() => setSheet({ type: 'plan' })} className="tint press flex flex-1 items-center justify-center gap-1.5 py-2 text-sm font-medium text-accent"><CalendarPlus size={15} aria-hidden />Add plan</button>
      </div>
      {list.length + dlist.length + (holidays[sel]?.length ?? 0) === 0 ? <p className="text-sm text-muted">Nothing dated on this day.</p> : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {(holidays[sel] ?? []).map((h) => (
            <li key={h} className="flex items-center gap-3 px-4 py-3 text-sm"><i className={`h-2 w-2 shrink-0 rounded-full ${DOT.holiday}`} aria-hidden /><span className="flex-1 truncate">{h}</span><span className="text-xs text-muted">Holiday</span></li>
          ))}
          {dlist.map((d) => (
            <li key={d.id}>
              <button onClick={() => setSheet({ item: d })} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm">
                {d.type === 'birthday' ? <Cake size={16} className="shrink-0 text-pink-500" aria-hidden /> : <CalendarClock size={16} className="shrink-0 text-teal-500" aria-hidden />}
                <span className="flex-1 truncate">{d.type === 'birthday' ? `${d.title}'s birthday` : d.title}{d.time && <span className="ml-2 text-xs text-muted">{d.time}</span>}</span>
                <span className="text-xs text-muted">{d.type === 'birthday' ? (turning(d, parseISO(sel)) ? `turns ${turning(d, parseISO(sel))}` : 'Birthday') : 'Plan'}</span>
              </button>
            </li>
          ))}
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
      </>}
      {(dates?.length ?? 0) > 0 && (
        <button className="mx-auto mt-6 flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm" onClick={() => { download('a1notes-dates.ics', buildIcs(dates ?? []), 'text/calendar;charset=utf-8'); showToast('Calendar file saved'); }}><CalendarPlus size={16} aria-hidden />Export all to phone calendar</button>
      )}
      {sheet && <DateSheet item={sheet.item} type={sheet.type} day={sel} onClose={() => setSheet(null)} />}
    </div>
  );
}
