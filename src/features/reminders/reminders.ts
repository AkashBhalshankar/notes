import { addDays, addMonths, addWeeks, addYears, setHours, startOfDay } from 'date-fns';
import { db } from '../../db/db';
import type { DateItem, Note, Person } from '../../db/types';
import { dueReminders } from '../calendar/dates';

type Repeat = NonNullable<Note['repeat']>;

/** Next time a repeating reminder fires after `now`. Monthly/yearly clamp to month end (31st -> 30th). */
export function nextOccurrence(ts: number, repeat: Repeat, now = Date.now()): number | undefined {
  if (repeat === 'none') return undefined;
  const step = { daily: addDays, weekly: addWeeks, monthly: addMonths, yearly: addYears }[repeat];
  let t = ts, i = 1;
  // Step from the original time so a 31st-of-month reminder does not drift to the 28th forever.
  while (t <= now) t = step(new Date(ts), i++).getTime();
  return t;
}

export const isDue = (n: Note, now = Date.now()) =>
  n.remindAt !== undefined && !n.remindFired && n.remindAt <= now && n.deletedAt === undefined;

export async function notify(title: string, body: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const opts: NotificationOptions = { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: title + body };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, opts);
    else new Notification(title, opts);
  } catch { /* notifications are best effort */ }
}

/** Fire everything that is due. Repeating reminders are rescheduled; one-offs are marked fired. */
export async function fireDue(onFire: (n: Note) => void, now = Date.now()): Promise<number> {
  const due = (await db.notes.where('remindAt').belowOrEqual(now).toArray()).filter((n) => isDue(n, now));
  for (const n of due) {
    let next = nextOccurrence(n.remindAt!, n.repeat ?? 'none', now);
    let spaced = n.spaced;
    if (!next && spaced?.length) { next = spaced[0]; spaced = spaced.slice(1); } // spaced revision: queue the next gap
    await db.notes.update(n.id, next ? { remindAt: next, remindFired: false, spaced } : { remindFired: true });
    const label = n.title || n.text.slice(0, 60) || 'Reminder';
    void notify('Reminder', label);
    onFire(n);
  }
  return due.length;
}

/** Mark a reminder handled from the Today screen. Repeating ones move to their next time. */
export async function completeReminder(n: Note) {
  const next = nextOccurrence(n.remindAt!, n.repeat ?? 'none');
  await db.notes.update(n.id, next ? { remindAt: next, remindFired: false } : { remindFired: true });
}
export const snoozeReminder = (n: Note, ms = 3_600_000) =>
  db.notes.update(n.id, { remindAt: Date.now() + ms, remindFired: false });

/** Snooze choices shown on the reminder toast. */
export const SNOOZES: { label: string; ms: () => number }[] = [
  { label: '10 min', ms: () => 10 * 60_000 },
  { label: '1 hr', ms: () => 3_600_000 },
  { label: 'Tomorrow', ms: () => setHours(startOfDay(addDays(new Date(), 1)), 9).getTime() - Date.now() },
];

/** Revision reminders 1, 3 and 7 days from `from`, at 9 am. */
export const spacedTimes = (from = new Date()) => [1, 3, 7].map((d) => setHours(startOfDay(addDays(from, d)), 9).getTime());

export async function scheduleRevision(noteId: string, from = new Date()) {
  const [first, ...rest] = spacedTimes(from);
  await db.notes.update(noteId, { remindAt: first, repeat: 'none', remindFired: false, spaced: rest });
}

/** Follow-up reminders for people met. Each person is announced once. */
export async function fireDuePeople(onFire: (p: Person) => void, now = Date.now()): Promise<number> {
  const due = (await db.people.where('followUpAt').belowOrEqual(now).toArray()).filter((p) => !p.followedUp && !p.notified);
  for (const p of due) {
    await db.people.update(p.id, { notified: true });
    void notify('Follow up', `Follow up with ${p.name}`);
    onFire(p);
  }
  return due.length;
}

/** Birthday and plan reminders. Each lead time is announced once per occurrence. */
export async function fireDueDates(onFire: (d: DateItem, lead: number) => void, now = new Date()): Promise<number> {
  const due = dueReminders(await db.dates.toArray(), now);
  for (const { item, lead, key } of due) {
    await db.dates.update(item.id, { notified: [...(item.notified ?? []).slice(-20), key] });
    const when = lead === 0 ? 'today' : lead === 1 ? 'tomorrow' : `in ${lead} days`;
    void notify(item.type === 'birthday' ? 'Birthday' : 'Plan', item.type === 'birthday' ? `${item.title}'s birthday is ${when}` : `${item.title} is ${when}`);
    onFire(item, lead);
  }
  return due.length;
}
