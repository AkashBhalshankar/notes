import { addDays, startOfDay } from 'date-fns';
import { db } from '../../db/db';
import type { DateItem, Note } from '../../db/types';
import { daysUntil } from '../calendar/dates';
import { notify } from '../reminders/reminders';
import { useUI } from '../../app/store';

const dayStr = (d: Date) => d.toDateString();
const list = (xs: string[]) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, 2).join(', ')} and ${xs.length - 2} more`);

/** One short line for the morning: reminders, open tasks, birthdays and plans. Null when there is nothing to say. */
export function buildBrief(notes: Note[], dates: DateItem[], now = new Date()): { title: string; body: string } | null {
  const live = notes.filter((n) => !n.deletedAt && !n.archived && !n.locked);
  const start = startOfDay(now).getTime(); const end = addDays(startOfDay(now), 1).getTime();
  const reminders = live.filter((n) => n.remindAt !== undefined && !n.remindFired && n.remindAt >= start && n.remindAt < end).length;
  const tasks = live.filter((n) => n.kind === 'checklist').reduce((s, n) => s + (n.items ?? []).filter((i) => !i.done).length, 0);
  const parts: string[] = [];
  if (reminders) parts.push(`${reminders} ${reminders === 1 ? 'reminder' : 'reminders'} today`);
  if (tasks) parts.push(`${tasks} open ${tasks === 1 ? 'task' : 'tasks'}`);
  const today = dates.filter((d) => daysUntil(d, now) === 0);
  const tomorrow = dates.filter((d) => daysUntil(d, now) === 1);
  const bToday = today.filter((d) => d.type === 'birthday').map((d) => d.title);
  const bTomorrow = tomorrow.filter((d) => d.type === 'birthday').map((d) => d.title);
  const plans = today.filter((d) => d.type === 'plan').map((d) => d.title);
  if (bToday.length) parts.push(`${list(bToday)}'s birthday today 🎂`);
  if (plans.length) parts.push(list(plans));
  if (bTomorrow.length) parts.push(`${list(bTomorrow)}'s birthday tomorrow`);
  if (!parts.length) return null;
  const h = now.getHours();
  const hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const name = useUI.getState().userName.trim();
  return { title: name ? `${hello}, ${name}` : hello, body: parts.join(' · ') };
}

/** Show the brief once a day when the app is opened, if the user turned it on and allowed notifications. */
export async function runDailyBrief(now = new Date()) {
  const ui = useUI.getState();
  if (!ui.dailyBrief || ui.lastBriefDay === dayStr(now) || now.getHours() < 6) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const brief = buildBrief(await db.notes.toArray(), await db.dates.toArray(), now);
  ui.setPref('lastBriefDay', dayStr(now));
  if (brief) await notify(brief.title, brief.body);
}
