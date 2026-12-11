import { addDays, format, parseISO } from 'date-fns';
import type { DateItem } from '../../db/types';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const dateOnly = (d: Date) => format(d, 'yyyyMMdd');
const RULE = { weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' } as const;

/** Trigger for a 9 am alert `lead` days before an all-day event (an all-day event starts at 00:00). */
const trigger = (lead: number) => (lead === 0 ? 'PT9H' : `-PT${lead * 24 - 9}H`);

/** One VEVENT. Birthdays and all-day plans are all-day events; a plan with a time lasts one hour. */
export function icsEvent(d: DateItem, now = new Date()): string[] {
  const day = parseISO(d.date);
  const L = ['BEGIN:VEVENT', `UID:${d.id}@a1notes`, `DTSTAMP:${format(now, "yyyyMMdd'T'HHmmss")}`];
  const timed = d.type === 'plan' && d.time && /^\d\d:\d\d$/.test(d.time);
  if (timed) {
    const [h, m] = d.time!.split(':').map(Number);
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
    L.push(`DTSTART:${format(start, "yyyyMMdd'T'HHmmss")}`, `DTEND:${format(new Date(start.getTime() + 3_600_000), "yyyyMMdd'T'HHmmss")}`);
  } else L.push(`DTSTART;VALUE=DATE:${dateOnly(day)}`, `DTEND;VALUE=DATE:${dateOnly(addDays(day, 1))}`);
  L.push(`SUMMARY:${esc(d.type === 'birthday' ? `${d.title}'s birthday` : d.title)}`);
  if (d.place) L.push(`LOCATION:${esc(d.place)}`);
  if (d.notes) L.push(`DESCRIPTION:${esc(d.notes)}`);
  const freq = d.type === 'birthday' ? 'YEARLY' : d.repeat && d.repeat !== 'none' ? RULE[d.repeat] : undefined;
  if (freq) L.push(`RRULE:FREQ=${freq}`);
  if (!timed) for (const lead of d.remind ?? []) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(d.title)}`, `TRIGGER;RELATED=START:${trigger(lead)}`, 'END:VALARM');
  L.push('END:VEVENT');
  return L;
}

/** An .ics file (CRLF lines) for phone calendars. */
export function buildIcs(items: DateItem[], now = new Date()): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A1Notes//EN', 'CALSCALE:GREGORIAN', ...items.flatMap((d) => icsEvent(d, now)), 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
