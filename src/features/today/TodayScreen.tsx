import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { AnimatedNumber, EmptyState } from '../../components/ui';
import { Typed } from '../../components/Anim';
import { FunBlock } from './Fun';
import { useUI } from '../../app/store';
import { completeReminder, snoozeReminder } from '../reminders/reminders';
import { getTemplate, useTemplates } from '../templates/store';
import { QuickAdd } from './QuickAdd';
import { BirthdayWidget } from '../calendar/BirthdayWidget';
import { HabitsToday } from '../health/HabitsToday';
import { buildToday, countdown, type FeedItem } from './feed';
import { StickyWidgets } from './StickyWidgets';
import { FestivalCard } from '../festivals/FestivalCard';
import { DateSheet } from '../calendar/DateSheet';
import { countdownText, datesByDay, dayKey, turning, upcoming } from '../calendar/dates';
import { addDays } from 'date-fns';
import type { DateItem } from '../../db/types';

const name = (n: Note) => n.title || n.text.slice(0, 50) || 'Untitled';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-5" aria-label={title}>
      <h2 className="mb-1.5 text-xs font-semibold text-muted">{title}</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">{children}</ul>
    </section>
  );
}
const Row = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <li><button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm">{children}</button></li>
);

function CardOfDay({ note }: { note: Note }) {
  const [show, setShow] = useState(false);
  return (
    <section className="mb-5" aria-label="Card of the day">
      <h2 className="mb-1.5 text-xs font-semibold text-muted">Card of the day</h2>
      <button onClick={() => setShow(!show)} aria-expanded={show} className="w-full rounded-2xl border border-line p-4 text-left" style={{ background: 'var(--c2)' }}>
        <p className="font-semibold">{name(note)}</p>
        {show ? <p className="mt-2 whitespace-pre-line text-sm">{note.text || 'No details on this card yet.'}</p> : <p className="mt-2 text-xs text-muted">Tap to reveal</p>}
      </button>
    </section>
  );
}

export function TodayScreen() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const people = useLiveQuery(() => db.people.toArray(), []);
  const dates = useLiveQuery(() => db.dates.toArray(), []);
  const [dateSheet, setDateSheet] = useState<DateItem>();
  const user = useTemplates((s) => s.user);
  const open = useUI((s) => s.openEditor);
  const look = useUI((s) => s.look);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    const refresh = () => setNow(new Date());
    window.addEventListener('app-refresh', refresh);
    return () => { clearInterval(t); window.removeEventListener('app-refresh', refresh); };
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = useMemo(() => buildToday(notes ?? [], getTemplate, now, people ?? []), [notes, now, user, people]);
  const feedRows = (items: FeedItem[]) =>
    items.map((i) => (
      <Row key={i.note.id + i.detail} onClick={() => open(i.note.id)}>
        <span className="flex-1 truncate">{i.label}{i.detail && <span className="ml-2 text-xs text-muted">{i.detail}</span>}</span>
        <span className={`text-xs ${i.days < 0 ? 'text-red-600' : 'text-muted'}`}>{countdown(i.days)}</span>
      </Row>
    ));

  const soon = useMemo(() => upcoming(dates ?? [], now, 14).filter(({ item, days }) => item.type === 'plan' || days <= 7), [dates, now]);
  const week = useMemo(() => {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()), to = addDays(from, 6);
    const dated = datesByDay(dates ?? [], from, to);
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(from, i), k = dayKey(day);
      const rem = (notes ?? []).filter((n) => n.remindAt !== undefined && !n.deletedAt && !n.remindFired && dayKey(new Date(n.remindAt)) === k).length;
      return { day, k, n: (dated[k]?.length ?? 0) + rem, bday: (dated[k] ?? []).some((x) => x.type === 'birthday') };
    });
  }, [dates, notes, now]);
  const planned = data.reminders.length;
  const doneCount = data.reminders.filter((r) => r.state === 'done').length;
  const empty = notes && !data.reminders.length && !data.bills.length && !data.birthdays.length && !data.exams.length
    && !data.followups.length && !data.peopleFollowups.length && !data.revise.length && !data.due.length && !data.onThisDay.length && !data.card && !soon.length;

  return (
    <div className="px-3 pb-32 pt-3">
      <FestivalCard />
      <div className="hero mb-4 flex items-center justify-between gap-4 p-5">
        <div className="min-w-0">
          <p className="text-sm text-muted"><Typed text={now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'} /></p>
          <h1 className="text-3xl font-semibold leading-tight">{format(now, 'EEEE')}</h1>
          <p className="text-sm text-muted">{format(now, 'd MMMM yyyy')} · <Link to="/calendar" className="text-accent underline">Calendar</Link></p>
          <p className="mt-2 text-xs text-muted">{planned === 0 ? 'Nothing scheduled' : <><AnimatedNumber value={doneCount} /> of {planned} reminders done</>}</p>
        </div>
        <svg viewBox="0 0 44 44" className="h-20 w-20 shrink-0 -rotate-90" role="img" aria-label={`${doneCount} of ${planned} reminders done`}>
          <circle cx="22" cy="22" r="18" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="4.5" />
          <circle cx="22" cy="22" r="18" fill="none" stroke="var(--accent)" strokeWidth="4.5" strokeLinecap="round" strokeDasharray={113.1}
            strokeDashoffset={113.1 * (1 - (planned ? doneCount / planned : 0))} style={{ transition: 'stroke-dashoffset 0.5s var(--out)' }} />
        </svg>
      </div>
      <BirthdayWidget />
      <FunBlock notes={notes ?? []} left={planned - doneCount} now={now} />
      {look === 'sticky' && <StickyWidgets left={planned - doneCount} notes={notes ?? []} now={now} />}
      <Link to="/calendar" aria-label="Next 7 days" className="mb-4 flex justify-between gap-1 rounded-2xl border border-line bg-card px-2 py-2">
        {week.map(({ day, k, n, bday }, i) => (
          <span key={k} className={`flex flex-1 flex-col items-center rounded-xl py-1 text-xs ${i === 0 ? 'bg-accent/15 font-semibold' : ''}`}>
            <span className="text-muted">{format(day, 'EEE')}</span>
            <span className="text-base">{format(day, 'd')}</span>
            <span className="mt-0.5 flex h-2 items-center gap-0.5" aria-label={`${n} items`}>{bday && <i className="h-1.5 w-1.5 rounded-full bg-pink-500" />}{n - (bday ? 1 : 0) > 0 && <i className="h-1.5 w-1.5 rounded-full bg-accent" />}</span>
          </span>
        ))}
      </Link>
      <div className="mb-6"><QuickAdd /></div>

      {data.reminders.length > 0 && (
        <Section title="Reminders">
          {data.reminders.map(({ note, state }) => (
            <li key={note.id} className="flex items-center gap-2 pr-2">
              <button onClick={() => open(note.id)} className={`flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left text-sm ${state === 'done' ? 'text-muted line-through' : ''}`}>
                <span className="flex-1 truncate">{name(note)}</span>
                <span className={`text-xs ${state === 'overdue' ? 'text-red-600' : 'text-muted'}`}>{state === 'overdue' ? `${formatDistanceToNowStrict(note.remindAt!)} ago` : format(note.remindAt!, 'h:mm a')}</span>
              </button>
              {state !== 'done' && (
                <>
                  <button className="rounded-lg px-2 py-1 text-xs text-accent" onClick={() => void snoozeReminder(note)}>Snooze 1h</button>
                  <button className="rounded-lg px-2 py-1 text-xs text-accent" onClick={() => void completeReminder(note)}>Done</button>
                </>
              )}
            </li>
          ))}
        </Section>
      )}
      {soon.length > 0 && (
        <Section title="Birthdays and plans">
          {soon.map(({ item, days }) => (
            <Row key={item.id} onClick={() => setDateSheet(item)}>
              <span className="flex-1 truncate">{item.type === 'birthday' ? `${item.title}'s birthday` : item.title}{item.time && <span className="ml-2 text-xs text-muted">{item.time}</span>}{turning(item, now) ? <span className="ml-2 text-xs text-muted">turns {turning(item, now)}</span> : null}</span>
              <span className="text-xs text-muted">{countdownText(days)}</span>
            </Row>
          ))}
        </Section>
      )}
      {data.bills.length > 0 && <Section title="Bills due this week">{feedRows(data.bills)}</Section>}
      {data.birthdays.length > 0 && <Section title="Birthdays and anniversaries">{feedRows(data.birthdays)}</Section>}
      {(data.followups.length > 0 || data.peopleFollowups.length > 0) && (
        <Section title="Follow-ups">
          {feedRows(data.followups)}
          {data.peopleFollowups.map(({ person, days }) => (
            <Row key={person.id} onClick={() => person.eventNoteId && open(person.eventNoteId)}>
              <span className="flex-1 truncate">Follow up with {person.name}{person.company && <span className="ml-2 text-xs text-muted">{person.company}</span>}</span>
              <span className={`text-xs ${days < 0 ? 'text-red-600' : 'text-muted'}`}>{countdown(days)}</span>
            </Row>
          ))}
        </Section>
      )}
      <HabitsToday />
      {data.revise.length > 0 && <Section title="Time to revise">{feedRows(data.revise)}</Section>}
      {data.exams.length > 0 && <Section title="Exam countdown">{feedRows(data.exams)}</Section>}
      {data.due.length > 0 && <Section title="Coming up">{feedRows(data.due)}</Section>}
      {data.card && <CardOfDay note={data.card} />}
      {data.onThisDay.length > 0 && (
        <Section title="On this day">
          {data.onThisDay.map(({ note, years }) => (
            <Row key={note.id} onClick={() => open(note.id)}>
              <span className="flex-1 truncate">{name(note)}</span>
              <span className="text-xs text-muted">{years} {years === 1 ? 'year' : 'years'} ago</span>
            </Row>
          ))}
        </Section>
      )}
      {dateSheet && <DateSheet item={dateSheet} onClose={() => setDateSheet(undefined)} />}
      {empty && <EmptyState emoji="☀️" title="Clear day, enjoy it" hint="Reminders, bills, birthdays and exam dates will show up here." />}
    </div>
  );
}
