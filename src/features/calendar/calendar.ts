import { format, parseISO } from 'date-fns';
import type { Feed, Note, Template } from '../../db/types';

export type CalKind = 'reminder' | Feed;
export interface CalEvent { note: Note; label: string; kind: CalKind; done: boolean }

const DONE = new Set(['paid', 'done', 'settled', 'bought', 'rejected', 'offer', 'followed up']);
export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');

/**
 * Everything dated, grouped by day (yyyy-MM-dd) for the days from `from` to `to` (inclusive).
 * Reminders, template date fields with a feed (bills, birthdays, exams, follow-ups, due dates) and dated rows.
 * Birthdays repeat every year. Archived notes and notes already paid or done are left out of feeds.
 */
export function eventsByDay(notes: Note[], tpl: (id?: string) => Template | undefined, from: Date, to: Date): Record<string, CalEvent[]> {
  const out: Record<string, CalEvent[]> = {};
  const lo = dayKey(from), hi = dayKey(to);
  const add = (key: string, e: CalEvent) => { if (key >= lo && key <= hi) (out[key] ??= []).push(e); };
  const labelOf = (n: Note, t?: Template) => n.title || n.text.slice(0, 40) || t?.name || 'Untitled';

  for (const n of notes) {
    if (n.deletedAt !== undefined) continue;
    const t = tpl(n.templateId);
    if (n.remindAt !== undefined) add(dayKey(new Date(n.remindAt)), { note: n, label: labelOf(n, t), kind: 'reminder', done: !!n.remindFired });
    if (n.archived || n.locked || !t) continue;
    const finished = DONE.has(String(n.fields?.status ?? '').toLowerCase());
    for (const f of t.schema) {
      if (f.type === 'rows') {
        const col = f.columns?.find((c) => c.type === 'date' && c.feed);
        const list = n.fields?.[f.id];
        if (!col?.feed || !Array.isArray(list)) continue;
        for (const row of list as Record<string, unknown>[]) {
          const v = row[col.id];
          if (typeof v !== 'string' || !v) continue;
          add(v.slice(0, 10), { note: n, label: String(row.text ?? '').trim() || labelOf(n, t), kind: col.feed, done: row.done === true || finished });
        }
        continue;
      }
      const v = n.fields?.[f.id];
      if (f.type !== 'date' || !f.feed || typeof v !== 'string' || !v) continue;
      const d = parseISO(v);
      if (Number.isNaN(d.getTime())) continue;
      if (f.feed === 'birthday') {
        for (let y = from.getFullYear(); y <= to.getFullYear(); y++) {
          add(dayKey(new Date(y, d.getMonth(), d.getDate())), { note: n, label: labelOf(n, t), kind: 'birthday', done: false });
        }
      } else add(v.slice(0, 10), { note: n, label: labelOf(n, t), kind: f.feed, done: finished });
    }
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => Number(a.done) - Number(b.done) || a.label.localeCompare(b.label));
  return out;
}

export const KIND_LABEL: Record<CalKind, string> = {
  reminder: 'Reminder', bill: 'Bill', birthday: 'Birthday', exam: 'Exam', followup: 'Follow-up', revise: 'Revision', due: 'Due',
};
