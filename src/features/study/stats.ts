import { addDays, format, subDays } from 'date-fns';
import type { StudySession } from '../../db/types';

export const dayKey = (d: Date | number) => format(d, 'yyyy-MM-dd');

/** Days in a row with at least one session. Today may still be empty without breaking the streak. */
export function streak(days: Set<string>, today: Date): number {
  let d = days.has(dayKey(today)) ? today : subDays(today, 1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d = subDays(d, 1); }
  return n;
}

export function weekSummary(sessions: StudySession[], today: Date) {
  const start = subDays(today, 6);
  const days = Array.from({ length: 7 }, (_, i) => ({ day: dayKey(addDays(start, i)), minutes: 0 }));
  const bySubject = new Map<string, number>();
  for (const s of sessions) {
    const d = days.find((x) => x.day === s.day);
    if (!d) continue;
    d.minutes += s.minutes;
    bySubject.set(s.subject || 'General', (bySubject.get(s.subject || 'General') ?? 0) + s.minutes);
  }
  return {
    days, total: days.reduce((a, b) => a + b.minutes, 0),
    bySubject: [...bySubject].map(([subject, minutes]) => ({ subject, minutes })).sort((a, b) => b.minutes - a.minutes),
  };
}

export const todayMinutes = (sessions: StudySession[], today: Date) =>
  sessions.filter((s) => s.day === dayKey(today)).reduce((a, s) => a + s.minutes, 0);

export function badges(streakDays: number, totalMinutes: number): string[] {
  const out: string[] = [];
  for (const [n, name] of [[3, '3-day streak'], [7, '7-day streak'], [30, '30-day streak']] as const) if (streakDays >= n) out.push(name);
  for (const [h, name] of [[10, '10 hours studied'], [50, '50 hours studied'], [100, '100 hours studied']] as const) if (totalMinutes >= h * 60) out.push(name);
  return out;
}

/** "8 topics left, 3 per day for 12 days" */
export function paceHint(left: number, daysLeft: number): string {
  if (left <= 0) return 'All topics covered. Keep revising.';
  const t = `${left} topic${left === 1 ? '' : 's'} left`;
  if (daysLeft < 0) return `${t}. The exam date has passed.`;
  if (daysLeft === 0) return `${t}. The exam is today.`;
  const per = Math.ceil(left / daysLeft);
  return `${t}, ${per} per day for ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
}

export const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);

export interface TrendPoint { label: string; pct: number }
/** Mock-test scores as percentages, oldest first. A row needs a score; "out of" defaults to 100. */
export function trendPoints(rows: Record<string, unknown>[]): TrendPoint[] {
  return rows
    .filter((r) => typeof r.score === 'number' && !Number.isNaN(r.score))
    .map((r) => {
      const out = typeof r.outOf === 'number' && r.outOf > 0 ? r.outOf : 100;
      return { date: String(r.date ?? ''), label: String(r.test || r.date || ''), pct: Math.round(((r.score as number) / out) * 1000) / 10 };
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ label, pct }) => ({ label, pct }));
}

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Group timetable rows by day, each day sorted by time text. */
export function groupTimetable(rows: Record<string, unknown>[]) {
  return DAY_ORDER.map((day) => ({
    day,
    slots: rows.filter((r) => r.day === day && (r.subject || r.time)).sort((a, b) => String(a.time ?? '').localeCompare(String(b.time ?? ''), undefined, { numeric: true })),
  }));
}
