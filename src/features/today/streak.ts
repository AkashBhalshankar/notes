import { format, subDays } from 'date-fns';

const day = (t: number | Date) => format(t, 'yyyy-MM-dd');

/** Consecutive days with any activity, counted back from today. A day without activity yet today does not break the streak. */
export function streakDays(stamps: number[], now: Date): number {
  const days = new Set(stamps.map(day));
  let d = days.has(day(now)) ? now : subDays(now, 1);
  let n = 0;
  while (days.has(day(d))) { n++; d = subDays(d, 1); }
  return n;
}
