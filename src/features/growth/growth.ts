import { endOfWeek, format, parseISO, startOfWeek } from 'date-fns';
import type { Note } from '../../db/types';

const live = (n: Note) => n.deletedAt === undefined && !n.archived;
type Row = Record<string, unknown>;
const rows = (n: Note, id: string): Row[] => (Array.isArray(n.fields?.[id]) ? (n.fields![id] as Row[]) : []);
const yearOf = (v: unknown): number | undefined => { const d = parseISO(String(v ?? '')); return Number.isNaN(d.getTime()) ? undefined : d.getFullYear(); };

/** Today's journal note, if one exists (journal notes are titled with the date). */
export const todaysJournal = (notes: Note[], now = new Date()) =>
  notes.find((n) => n.templateId === 'journal' && n.deletedAt === undefined && n.title === format(now, 'd MMMM yyyy'));

export function challengeState(n: Note, now = new Date()) {
  const target = Number(n.fields?.target) > 0 ? Number(n.fields?.target) : 100;
  const count = Math.max(0, Number(n.fields?.count) || 0);
  return { target, count, doneToday: n.fields?.last === format(now, 'yyyy-MM-dd'), complete: count >= target };
}

/** Fields after marking today done. Once a day only, and never past the target. */
export function markChallenge(n: Note, now = new Date()): Record<string, unknown> {
  const s = challengeState(n, now);
  if (s.doneToday || s.complete) return { ...n.fields };
  return { ...n.fields, count: s.count + 1, last: format(now, 'yyyy-MM-dd'), start: n.fields?.start || format(now, 'yyyy-MM-dd') };
}

/** Practice hours logged this week (Monday to Sunday) against the weekly goal. */
export function skillWeek(n: Note, now = new Date()) {
  const start = startOfWeek(now, { weekStartsOn: 1 }), end = endOfWeek(now, { weekStartsOn: 1 });
  const hours = rows(n, 'practice').reduce((a, r) => {
    const d = parseISO(String(r.date ?? ''));
    return !Number.isNaN(d.getTime()) && d >= start && d <= end && Number(r.hours) > 0 ? a + Number(r.hours) : a;
  }, 0);
  return { hours: Math.round(hours * 10) / 10, goal: Number(n.fields?.goal) > 0 ? Number(n.fields?.goal) : 0 };
}

/** December look-back: what a year held. Zero counts are left out. */
export function yearStats(notes: Note[], year: number): [string, number][] {
  const mine = notes.filter(live);
  const inYear = (n: Note) => new Date(n.createdAt).getFullYear() === year;
  const count = (id: string, by: (n: Note) => boolean = inYear) => mine.filter((n) => n.templateId === id && by(n)).length;
  const milestones = mine.filter((n) => n.templateId === 'goal' && inYear(n)).flatMap((n) => (Array.isArray(n.fields?.milestones) ? (n.fields!.milestones as { done: boolean }[]) : []));
  const learned = mine.filter((n) => n.templateId === 'learn').flatMap((n) => rows(n, 'log')).filter((r) => yearOf(r.date) === year).length;
  const out: [string, number][] = [
    ['Journal entries', count('journal')],
    ['Goals set', count('goal')],
    ['Goal milestones reached', milestones.filter((m) => m.done).length],
    ['Books and movies finished', count('book', (n) => inYear(n) && n.fields?.status === 'Done')],
    ['Things learned', learned],
    ['Wins in the brag doc', count('brag', (n) => (yearOf(n.fields?.date) ?? new Date(n.createdAt).getFullYear()) === year)],
    ['Trips', count('trip', (n) => (yearOf(n.fields?.start) ?? new Date(n.createdAt).getFullYear()) === year)],
    ['Weekly reviews', count('weekly')],
  ];
  return out.filter(([, v]) => v > 0);
}
