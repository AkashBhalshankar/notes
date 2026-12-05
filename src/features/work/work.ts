import { addDays, endOfWeek, format, getISOWeek, getISOWeekYear, parseISO, startOfWeek, subWeeks } from 'date-fns';
import type { Note } from '../../db/types';

const live = (n: Note) => n.deletedAt === undefined;
type Row = { id?: string } & Record<string, unknown>;
const rowsOf = (n: Note, id: string): Row[] => (Array.isArray(n.fields?.[id]) ? (n.fields![id] as Row[]) : []);

/** Split stand-up HTML into its headed sections (Yesterday, Today, Blockers). Empty lines are dropped. */
export function standupSections(html: string): Record<string, string[]> {
  const root = new DOMParser().parseFromString(html, 'text/html').body;
  const out: Record<string, string[]> = {};
  let current = '';
  const visit = (el: Element) => {
    if (/^H[1-6]$/.test(el.tagName)) { current = (el.textContent ?? '').trim(); out[current] ??= []; return; }
    if (el.tagName === 'UL' || el.tagName === 'OL') { [...el.children].forEach(visit); return; }
    const t = (el.textContent ?? '').trim();
    if (current && t) out[current].push(t);
  };
  [...root.children].forEach(visit);
  return out;
}

const week = (now: Date) => ({ start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) });
const dateOf = (n: Note) => {
  const d = parseISO(String(n.fields?.date ?? ''));
  return Number.isNaN(d.getTime()) ? new Date(n.createdAt) : d;
};

/** Editable weekly status text from this week's stand-ups and meeting action items. */
export function buildReport(notes: Note[], now = new Date()): string {
  const { start, end } = week(now);
  const inWeek = (d: Date) => d >= start && d <= end;
  const standups = notes.filter((n) => n.templateId === 'standup' && live(n) && inWeek(new Date(n.createdAt))).sort((a, b) => a.createdAt - b.createdAt);
  const meetings = notes.filter((n) => n.templateId === 'meeting' && live(n));

  const done = new Set<string>(), blockers = new Set<string>(), next: string[] = [];
  for (const s of standups) {
    const sec = standupSections(s.html);
    (sec['Yesterday'] ?? []).forEach((l) => done.add(l));
    (sec['Blockers'] ?? []).filter((l) => !/^(none|no|nil|-|n\/a)\.?$/i.test(l)).forEach((l) => blockers.add(l));
  }
  const latest = standups[standups.length - 1];
  if (latest) next.push(...(standupSections(latest.html)['Today'] ?? []));
  for (const m of meetings) {
    for (const r of rowsOf(m, 'actions')) {
      const text = String(r.text ?? '').trim();
      if (!text) continue;
      const owner = String(r.owner ?? '').trim();
      const label = `${text}${owner ? ` (${owner})` : ''}`;
      if (r.done === true && inWeek(dateOf(m))) done.add(label);
      else if (r.done !== true) next.push(`${label}${r.due ? `, due ${format(parseISO(String(r.due)), 'd MMM')}` : ''}`);
    }
  }
  const list = (items: Iterable<string>) => [...items].map((i) => `- ${i}`).join('\n') || '- Nothing logged';
  return [
    `Weekly status: ${format(start, 'd MMM')} to ${format(end, 'd MMM yyyy')}`, '',
    'Done', list(done), '',
    'Blockers', list(blockers), '',
    'Next', list(next),
  ].join('\n') + '\n';
}

export interface BragYear { year: number; items: { note: Note; day: Date }[] }
/** Brag-doc notes grouped by year, newest first. */
export function groupByYear(notes: Note[]): BragYear[] {
  const m = new Map<number, BragYear['items']>();
  for (const n of notes) {
    if (n.templateId !== 'brag' || !live(n) || n.archived) continue;
    const day = dateOf(n);
    m.set(day.getFullYear(), [...(m.get(day.getFullYear()) ?? []), { note: n, day }]);
  }
  return [...m].map(([year, items]) => ({ year, items: items.sort((a, b) => b.day.getTime() - a.day.getTime()) })).sort((a, b) => b.year - a.year);
}

/** "HH:mm" to minutes after midnight. */
export const minutes = (t: string) => { const [h, m] = t.split(':').map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : NaN; };

export interface LateEntry { day: string; time: string }
/** This week's late-hours summary against the usual log-off time. */
export function lateSummary(log: LateEntry[], logoff: string, now: Date) {
  const { start, end } = week(now);
  const limit = minutes(logoff);
  const mine = log.filter((e) => { const d = parseISO(e.day); return d >= start && d <= end && Number.isFinite(minutes(e.time)); });
  const late = Number.isFinite(limit) ? mine.filter((e) => minutes(e.time) > limit) : [];
  return {
    entries: mine.length, lateDays: late.length,
    lateMinutes: late.reduce((a, e) => a + minutes(e.time) - limit, 0),
    latest: mine.reduce<string | undefined>((a, e) => (!a || minutes(e.time) > minutes(a) ? e.time : a), undefined),
  };
}

export interface CheckIn { week: string; energy: number; stress: number }
export const weekKey = (d: Date) => `${getISOWeekYear(d)}-W${String(getISOWeek(d)).padStart(2, '0')}`;
const isLow = (c: CheckIn) => c.energy <= 2 || c.stress >= 4;

/** True when the two newest check-ins are in consecutive weeks, both low, and the newest is recent. */
export function needsRest(checkins: CheckIn[], now: Date): boolean {
  const sorted = [...checkins].sort((a, b) => b.week.localeCompare(a.week));
  if (sorted.length < 2) return false;
  const [a, b] = sorted;
  const recent = new Set([weekKey(now), weekKey(subWeeks(now, 1))]);
  return recent.has(a.week) && weekKey(subWeeks(parseISOWeek(a.week), 1)) === b.week && isLow(a) && isLow(b);
}
/** Monday of an ISO week key such as "2026-W49". */
function parseISOWeek(key: string): Date {
  const [y, w] = key.split('-W').map(Number);
  const jan4 = new Date(y, 0, 4);
  return addDays(startOfWeek(jan4, { weekStartsOn: 1 }), (w - 1) * 7);
}

/** Next time "HH:mm" occurs after `now`. */
export function nextAt(hhmm: string, now = new Date()): number {
  const t = new Date(now);
  t.setHours(Math.floor(minutes(hhmm) / 60), minutes(hhmm) % 60, 0, 0);
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
  return t.getTime();
}
