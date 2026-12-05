import type { StudySession } from '../../db/types';
import { badges, dayKey, paceHint, percent, streak, todayMinutes, weekSummary } from './stats';

const today = new Date(2026, 0, 10, 15);
const ses = (day: string, minutes: number, subject = 'Polity'): StudySession => ({ id: day + subject + minutes, subject, minutes, at: 0, day });

describe('streak', () => {
  it('counts consecutive days ending today', () => {
    expect(streak(new Set(['2026-01-10', '2026-01-09', '2026-01-08', '2026-01-05']), today)).toBe(3);
  });
  it('stays alive if today is still empty, resets after a missed day', () => {
    expect(streak(new Set(['2026-01-09', '2026-01-08']), today)).toBe(2);
    expect(streak(new Set(['2026-01-08']), today)).toBe(0);
    expect(streak(new Set(), today)).toBe(0);
  });
});

describe('weekSummary', () => {
  it('totals the last 7 days by day and subject, ignoring older sessions', () => {
    const w = weekSummary([ses('2026-01-10', 25), ses('2026-01-10', 25, 'Maths'), ses('2026-01-06', 50), ses('2026-01-03', 99)], today);
    expect(w.days).toHaveLength(7);
    expect(w.days[0].day).toBe('2026-01-04');
    expect(w.days[6]).toEqual({ day: '2026-01-10', minutes: 50 });
    expect(w.total).toBe(100);
    expect(w.bySubject[0]).toEqual({ subject: 'Polity', minutes: 75 });
  });
  it('today minutes', () => expect(todayMinutes([ses(dayKey(today), 30), ses('2026-01-09', 60)], today)).toBe(30));
});

describe('badges, pace, percent', () => {
  it('badges', () => {
    expect(badges(7, 700)).toEqual(['3-day streak', '7-day streak', '10 hours studied']);
    expect(badges(0, 0)).toEqual([]);
  });
  it('pace hint', () => {
    expect(paceHint(8, 12)).toBe('8 topics left, 1 per day for 12 days');
    expect(paceHint(36, 12)).toBe('36 topics left, 3 per day for 12 days');
    expect(paceHint(1, 1)).toBe('1 topic left, 1 per day for 1 day');
    expect(paceHint(0, 5)).toMatch(/All topics/);
    expect(paceHint(4, 0)).toMatch(/today/);
    expect(paceHint(4, -2)).toMatch(/passed/);
  });
  it('percent', () => { expect(percent(1, 3)).toBe(33); expect(percent(0, 0)).toBe(0); });
});

import { groupTimetable, trendPoints } from './stats';
describe('trendPoints / groupTimetable', () => {
  it('turns scores into percentages ordered by date, skipping rows without a score', () => {
    const pts = trendPoints([
      { date: '2026-01-05', test: 'T2', score: 60, outOf: 80 },
      { date: '2026-01-01', test: 'T1', score: 50, outOf: 100 },
      { date: '2026-01-09', test: 'T3' },
      { date: '2026-01-10', test: 'T4', score: 33 },
    ]);
    expect(pts).toEqual([{ label: 'T1', pct: 50 }, { label: 'T2', pct: 75 }, { label: 'T4', pct: 33 }]);
  });
  it('groups slots by day in week order, sorted by time', () => {
    const g = groupTimetable([{ day: 'Tue', time: '10:00', subject: 'B' }, { day: 'Mon', time: '9:00', subject: 'A' }, { day: 'Mon', time: '11:00', subject: 'C' }]);
    expect(g.map((d) => d.day)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(g[0].slots.map((s) => s.subject)).toEqual(['A', 'C']);
    expect(g[1].slots).toHaveLength(1);
  });
});
