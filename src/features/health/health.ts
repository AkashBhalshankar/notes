import { subDays } from 'date-fns';
import { dayKey, streak } from '../study/stats';

export interface Habit { id: string; name: string }
export interface HabitData { items: Habit[]; logs: Record<string, string[]> }
export const DEFAULT_HABITS: Habit[] = [
  { id: 'water', name: 'Drink 8 glasses of water' }, { id: 'walk', name: '10-minute walk' }, { id: 'stretch', name: 'Stretch' },
  { id: 'sleep', name: 'Sleep by 11 pm' }, { id: 'yoga', name: 'Yoga' },
];
export const DEFAULT_HABIT_DATA: HabitData = { items: DEFAULT_HABITS, logs: {} };

export function toggleHabit(logs: HabitData['logs'], day: string, id: string): HabitData['logs'] {
  const cur = logs[day] ?? [];
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  const out = { ...logs, [day]: next };
  if (!next.length) delete out[day];
  return out;
}

/** Days in a row a habit was done. Today may still be open without breaking the streak. */
export function habitStreak(logs: HabitData['logs'], id: string, today: Date): number {
  return streak(new Set(Object.entries(logs).filter(([, ids]) => ids.includes(id)).map(([d]) => d)), today);
}

/** Last 7 days (including today): days done per habit and an overall percentage. */
export function habitWeek(data: HabitData, today: Date) {
  const days = Array.from({ length: 7 }, (_, i) => dayKey(subDays(today, i)));
  const rows = data.items.map((h) => ({ habit: h, done: days.filter((d) => data.logs[d]?.includes(h.id)).length }));
  const total = rows.reduce((a, r) => a + r.done, 0);
  const possible = data.items.length * 7;
  return { rows, percent: possible ? Math.round((total / possible) * 100) : 0 };
}

export interface WorkoutEntry { id: string; day: string; exercise: string; sets: number; reps: number; weight: number; note?: string }
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const better = (a: { weight: number; reps: number }, b: { weight: number; reps: number }) => a.weight > b.weight || (a.weight === b.weight && a.reps > b.reps);

/** Best lift per exercise: heaviest weight, then most reps at that weight. */
export function personalRecords(entries: WorkoutEntry[]): WorkoutEntry[] {
  const best = new Map<string, WorkoutEntry>();
  for (const e of entries) {
    const k = e.exercise.trim().toLowerCase();
    const cur = best.get(k);
    if (!cur || better(e, cur)) best.set(k, e);
  }
  return [...best.values()].sort((a, b) => a.exercise.localeCompare(b.exercise));
}

/** 'pr' beats every earlier entry for this exercise. 'first' means there was nothing to beat. */
export function checkPR(before: WorkoutEntry[], e: Pick<WorkoutEntry, 'exercise' | 'weight' | 'reps'>): 'pr' | 'first' | 'none' {
  const prior = before.filter((x) => same(x.exercise, e.exercise));
  if (!prior.length) return 'first';
  if (e.weight <= 0 && e.reps <= 0) return 'none';
  return prior.every((x) => better(e, x)) ? 'pr' : 'none';
}

export interface Food { name: string; kcal: number }
export const DEFAULT_FOODS: Food[] = [
  { name: 'Roti', kcal: 100 }, { name: 'Dal (1 bowl)', kcal: 150 }, { name: 'Rice (1 cup)', kcal: 200 }, { name: 'Idli', kcal: 60 },
  { name: 'Dosa', kcal: 130 }, { name: 'Sabzi (1 bowl)', kcal: 120 }, { name: 'Paratha', kcal: 200 }, { name: 'Curd (1 bowl)', kcal: 60 },
  { name: 'Egg', kcal: 70 }, { name: 'Chai', kcal: 60 },
];
export interface MealEntry { id: string; name: string; kcal: number; qty: number }
export const mealKcal = (entries: MealEntry[]) => Math.round(entries.reduce((a, e) => a + e.kcal * e.qty, 0));

export interface HealthDay { water?: number; steps?: number; km?: number; sleep?: number; surya?: number; mood?: string; energy?: number; win?: string }

/** Doses as clean "HH:mm" strings, sorted, skipping bad input. */
export function doseTimes(rows: unknown): string[] {
  if (!Array.isArray(rows)) return [];
  const out = new Set<string>();
  for (const r of rows) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String((r as { time?: unknown })?.time ?? '').trim());
    if (m && +m[1] < 24 && +m[2] < 60) out.add(`${m[1].padStart(2, '0')}:${m[2]}`);
  }
  return [...out].sort();
}
