import { differenceInCalendarDays, endOfDay, format, parseISO, startOfDay } from 'date-fns';
import type { Feed, Note, Person, Template } from '../../db/types';

export interface FeedItem { note: Note; label: string; days: number; detail?: string }
export interface TodayData {
  reminders: { note: Note; state: 'overdue' | 'today' | 'done' }[];
  bills: FeedItem[]; birthdays: FeedItem[]; exams: FeedItem[]; followups: FeedItem[]; revise: FeedItem[]; due: FeedItem[];
  peopleFollowups: { person: Person; days: number }[];
  onThisDay: { note: Note; years: number }[];
  card?: Note;
}

const DONE = new Set(['paid', 'done', 'settled', 'bought', 'rejected', 'offer', 'followed up']);
const WINDOW: Record<Feed, (days: number) => boolean> = {
  bill: (d) => d <= 7, followup: (d) => d <= 3, revise: (d) => d <= 0, due: (d) => d <= 7,
  exam: (d) => d >= 0, birthday: (d) => d >= 0 && d <= 7,
};

/** Stable pick for a calendar day, so the card does not change on every render. */
export function dayPick(len: number, now: Date): number {
  let h = 0;
  for (const c of format(now, 'yyyy-MM-dd')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % len;
}

export function buildToday(notes: Note[], tpl: (id?: string) => Template | undefined, now = new Date(), people: Person[] = []): TodayData {
  const out: TodayData = { reminders: [], bills: [], birthdays: [], exams: [], followups: [], revise: [], due: [], peopleFollowups: [], onThisDay: [] };
  const today = startOfDay(now), endToday = endOfDay(now).getTime();
  const cards: Note[] = [];

  for (const n of notes) {
    if (n.deletedAt !== undefined) continue;
    const t = tpl(n.templateId);

    if (n.remindAt !== undefined) {
      if (n.remindAt <= endToday && !n.remindFired) out.reminders.push({ note: n, state: n.remindAt < now.getTime() ? 'overdue' : 'today' });
      else if (n.remindFired && n.remindAt >= today.getTime() && n.remindAt <= endToday) out.reminders.push({ note: n, state: 'done' });
    }

    if (!n.archived && t) {
      const status = String(n.fields?.status ?? '').toLowerCase();
      if (!DONE.has(status)) {
        for (const f of t.schema) {
          if (f.type === 'rows') {
            // Dated rows (action items) feed Today unless the row is ticked done.
            const col = f.columns?.find((c) => c.type === 'date' && c.feed);
            const list = n.fields?.[f.id];
            if (!col?.feed || !Array.isArray(list)) continue;
            for (const row of list as Record<string, unknown>[]) {
              const v = row[col.id];
              if (row.done === true || typeof v !== 'string' || !v) continue;
              const days = differenceInCalendarDays(parseISO(v), today);
              if (Number.isNaN(days) || !WINDOW[col.feed](days)) continue;
              const owner = String(row.owner ?? '').trim();
              const label = String(row.text ?? '').trim() || n.title || t.name;
              (col.feed === 'bill' ? out.bills : col.feed === 'followup' ? out.followups : out.due).push({ note: n, label, days, detail: [n.title || t.name, owner].filter(Boolean).join(' · ') });
            }
            continue;
          }
          const v = n.fields?.[f.id];
          if (f.type !== 'date' || !f.feed || typeof v !== 'string' || !v) continue;
          let date = parseISO(v);
          if (Number.isNaN(date.getTime())) continue;
          if (f.feed === 'birthday') {
            date = new Date(today.getFullYear(), date.getMonth(), date.getDate());
            if (date < today) date = new Date(today.getFullYear() + 1, date.getMonth(), date.getDate());
          }
          const days = differenceInCalendarDays(date, today);
          if (!WINDOW[f.feed](days)) continue;
          const item: FeedItem = { note: n, label: n.title || t.name, days, detail: f.label };
          ({ bill: out.bills, birthday: out.birthdays, exam: out.exams, followup: out.followups, revise: out.revise, due: out.due })[f.feed].push(item);
        }
      }
    }

    if (t?.cardOfDay && !n.archived && !n.locked) cards.push(n);

    if (!n.locked && !t?.private) {
      const c = new Date(n.createdAt);
      const years = now.getFullYear() - c.getFullYear();
      if (years > 0 && c.getMonth() === now.getMonth() && c.getDate() === now.getDate()) out.onThisDay.push({ note: n, years });
    }
  }

  for (const p of people) {
    if (p.followUpAt === undefined || p.followedUp) continue;
    const days = differenceInCalendarDays(new Date(p.followUpAt), today);
    if (days <= 3) out.peopleFollowups.push({ person: p, days });
  }
  out.peopleFollowups.sort((a, b) => a.days - b.days);

  for (const k of ['bills', 'birthdays', 'exams', 'followups', 'revise', 'due'] as const) out[k].sort((a, b) => a.days - b.days);
  out.reminders.sort((a, b) => a.note.remindAt! - b.note.remindAt!);
  out.onThisDay.sort((a, b) => b.years - a.years);
  out.onThisDay = out.onThisDay.slice(0, 5);
  if (cards.length) {
    cards.sort((a, b) => a.createdAt - b.createdAt);
    out.card = cards[dayPick(cards.length, now)];
  }
  return out;
}

export const countdown = (days: number) =>
  days < 0 ? `${-days}d overdue` : days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
