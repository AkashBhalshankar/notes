import { checkPR, doseTimes, habitStreak, habitWeek, mealKcal, personalRecords, toggleHabit, type WorkoutEntry } from './health';

const TODAY = new Date(2026, 11, 6);
const w = (exercise: string, weight: number, reps: number, day = '2026-12-01'): WorkoutEntry => ({ id: exercise + weight + reps + day, day, exercise, sets: 3, reps, weight });

describe('habits', () => {
  it('toggles on and off and drops empty days', () => {
    const a = toggleHabit({}, '2026-12-06', 'water');
    expect(a).toEqual({ '2026-12-06': ['water'] });
    expect(toggleHabit(a, '2026-12-06', 'water')).toEqual({});
  });
  it('counts streaks and lets today be open', () => {
    const logs = { '2026-12-05': ['walk'], '2026-12-04': ['walk'], '2026-12-02': ['walk'] };
    expect(habitStreak(logs, 'walk', TODAY)).toBe(2);
    expect(habitStreak({ ...logs, '2026-12-06': ['walk'] }, 'walk', TODAY)).toBe(3);
    expect(habitStreak(logs, 'yoga', TODAY)).toBe(0);
  });
  it('summarises the last 7 days', () => {
    const data = { items: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], logs: { '2026-12-06': ['a', 'b'], '2026-12-05': ['a'], '2026-11-01': ['a'] } };
    const r = habitWeek(data, TODAY);
    expect(r.rows.map((x) => x.done)).toEqual([2, 1]);
    expect(r.percent).toBe(Math.round((3 / 14) * 100));
    expect(habitWeek({ items: [], logs: {} }, TODAY).percent).toBe(0);
  });
});

describe('personal records', () => {
  it('keeps heaviest then most reps, per exercise ignoring case', () => {
    const r = personalRecords([w('Squat', 60, 8), w('squat', 70, 5), w('Squat', 70, 6), w('Bench', 40, 10)]);
    expect(r.map((x) => [x.exercise, x.weight, x.reps])).toEqual([['Bench', 40, 10], ['Squat', 70, 6]]);
  });
  it('detects a new PR, a first lift and a normal one', () => {
    const before = [w('Squat', 60, 8), w('Squat', 70, 5)];
    expect(checkPR(before, { exercise: 'squat', weight: 72.5, reps: 3 })).toBe('pr');
    expect(checkPR(before, { exercise: 'Squat', weight: 70, reps: 6 })).toBe('pr');
    expect(checkPR(before, { exercise: 'Squat', weight: 70, reps: 5 })).toBe('none');
    expect(checkPR(before, { exercise: 'Squat', weight: 50, reps: 12 })).toBe('none');
    expect(checkPR(before, { exercise: 'Deadlift', weight: 80, reps: 5 })).toBe('first');
  });
});

describe('meals and medicines', () => {
  it('adds calories with quantity', () => {
    expect(mealKcal([{ id: '1', name: 'Roti', kcal: 100, qty: 3 }, { id: '2', name: 'Dal', kcal: 150, qty: 0.5 }])).toBe(375);
  });
  it('cleans dose times', () => {
    expect(doseTimes([{ time: '8:00' }, { time: '20:30' }, { time: '25:00' }, { time: 'noon' }, { time: '08:00' }, {}])).toEqual(['08:00', '20:30']);
    expect(doseTimes(undefined)).toEqual([]);
  });
});
