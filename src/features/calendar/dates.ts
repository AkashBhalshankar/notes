import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, format, parseISO, setHours, startOfDay } from 'date-fns';
import type { DateItem } from '../../db/types';

export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');

const STEP = { weekly: addWeeks, monthly: addMonths, yearly: addYears };
/** Occurrences of a repeating plan from its first date up to `to` (stepped from the first date so the 31st does not drift). */
function occurrences(base: Date, repeat: 'weekly' | 'monthly' | 'yearly', to: Date): Date[] {
  const out: Date[] = [];
  for (let i = 0; i < 2000; i++) { const d = STEP[repeat](base, i); if (d > to) break; out.push(d); }
  return out;
}

/** A birthday's next occurrence on or after `from`; a repeating plan's next one; a one-off plan's own date. */
export function nextDate(d: DateItem, from = new Date()): Date {
  const base = parseISO(d.date);
  const today = startOfDay(from);
  if (d.type === 'plan') {
    if (!d.repeat || d.repeat === 'none' || base >= today) return base;
    for (let i = 1; i < 5000; i++) { const x = STEP[d.repeat](base, i); if (x >= today) return x; }
    return base;
  }
  let next = new Date(today.getFullYear(), base.getMonth(), base.getDate());
  if (next < today) next = new Date(today.getFullYear() + 1, base.getMonth(), base.getDate());
  return next;
}

export const daysUntil = (d: DateItem, from = new Date()) => differenceInCalendarDays(nextDate(d, from), startOfDay(from));

/** The age a person turns on their next birthday, if the year is known. */
export function turning(d: DateItem, from = new Date()): number | undefined {
  if (d.type !== 'birthday' || d.noYear) return undefined;
  return nextDate(d, from).getFullYear() - parseISO(d.date).getFullYear();
}

export function countdownText(days: number): string {
  if (days < 0) return `${-days}d ago`;
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

/** Dated items by day for the days from `from` to `to`. Birthdays repeat every year; past plans stay on their day. */
export function datesByDay(items: DateItem[], from: Date, to: Date): Record<string, DateItem[]> {
  const out: Record<string, DateItem[]> = {};
  const lo = dayKey(from), hi = dayKey(to);
  const add = (k: string, d: DateItem) => { if (k >= lo && k <= hi) (out[k] ??= []).push(d); };
  for (const d of items) {
    if (d.type === 'plan') {
      const base = parseISO(d.date);
      if (d.repeat && d.repeat !== 'none') occurrences(base, d.repeat, to).forEach((o) => add(dayKey(o), d));
      else add(d.date, d);
      continue;
    }
    const base = parseISO(d.date);
    for (let y = from.getFullYear(); y <= to.getFullYear(); y++) add(dayKey(new Date(y, base.getMonth(), base.getDate())), d);
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title));
  return out;
}

/** Items coming up within `within` days (plans that already passed are left out), nearest first. */
export function upcoming(items: DateItem[], now = new Date(), within = 30): { item: DateItem; days: number }[] {
  return items
    .map((item) => ({ item, days: daysUntil(item, now) }))
    .filter(({ days }) => days >= 0 && days <= within)
    .sort((a, b) => a.days - b.days || a.item.title.localeCompare(b.item.title));
}

export const REMIND_OPTIONS: [string, number[]][] = [['None', []], ['On the day', [0]], ['A day before', [1]], ['Day before and on the day', [1, 0]], ['A week before', [7]]];

/** Reminders due now: each lead time fires at 9 am on its day, once per occurrence. */
export function dueReminders(items: DateItem[], now = new Date()): { item: DateItem; lead: number; key: string }[] {
  const out: { item: DateItem; lead: number; key: string }[] = [];
  for (const item of items) {
    const when = nextDate(item, addDays(startOfDay(now), -1)); // include today's occurrence even after 9 am
    for (const lead of item.remind ?? []) {
      const at = setHours(addDays(startOfDay(when), -lead), 9).getTime();
      const key = `${dayKey(when)}:${lead}`;
      if (now.getTime() >= at && differenceInCalendarDays(when, now) >= 0 && !(item.notified ?? []).includes(key)) out.push({ item, lead, key });
    }
  }
  return out;
}
