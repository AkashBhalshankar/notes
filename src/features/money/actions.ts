import { format, parseISO, setHours, startOfDay } from 'date-fns';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { nextOccurrence } from '../reminders/reminders';
import { nextDue } from './calc';

/** Reminder on the due date at 9 am. A repeating item repeats the reminder. */
export async function remindDue(n: Note, showToast: (m: string) => void) {
  const due = parseISO(String(n.fields?.due ?? ''));
  if (Number.isNaN(due.getTime())) return showToast('Set a due date first');
  const rep = String(n.fields?.repeat ?? '');
  const repeat = rep === 'Monthly' ? 'monthly' : rep === 'Yearly' ? 'yearly' : 'none';
  let at = setHours(startOfDay(due), 9).getTime();
  if (at <= Date.now()) { const next = nextOccurrence(at, repeat); if (!next) return showToast('That due date has passed'); at = next; }
  await db.notes.update(n.id, { remindAt: at, repeat, remindFired: false, updatedAt: Date.now() });
  showToast(`Reminder set for ${format(at, 'd MMM, h:mm a')}`);
}

/** Mark a bill or renewal done. A repeating one moves to its next due date; a one-off gets `doneStatus`. */
export async function markDone(n: Note, doneStatus: string, showToast: (m: string) => void) {
  const due = String(n.fields?.due ?? '');
  const next = nextDue(due, String(n.fields?.repeat ?? ''));
  await db.notes.update(n.id, { fields: { ...n.fields, ...(next ? { due: next, status: 'Pending', lastDone: due } : { status: doneStatus }) }, updatedAt: Date.now() });
  showToast(next ? `Done. Next due ${format(parseISO(next), 'd MMM yyyy')}` : 'Marked done');
}
