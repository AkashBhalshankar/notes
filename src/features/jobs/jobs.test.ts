import type { Note } from '../../db/types';
import { appliedCounts, compareOffers, DEFAULT_MESSAGES, fillPlaceholders, goalStreak, placeholdersIn, stageOf } from './jobs';

const note = (o: Partial<Note>): Note => ({ id: Math.random().toString(36), kind: 'custom', title: '', html: '', text: '', color: 0, font: 'sans', paper: 'plain', tags: [], pinned: false, home: false, order: 0, archived: false, locked: false, attachmentIds: [], createdAt: 0, updatedAt: 0, ...o });
const app = (applied: string, status = 'Applied') => note({ templateId: 'jobapp', fields: { applied, status } });

describe('job board', () => {
  it('treats a missing or unknown status as Applied', () => {
    expect(stageOf(note({ fields: {} }))).toBe('Applied');
    expect(stageOf(note({ fields: { status: 'Interview' } }))).toBe('Interview');
    expect(stageOf(note({ fields: { status: 'Ghosted' } }))).toBe('Applied');
  });
});

describe('daily applications goal', () => {
  const counts = appliedCounts([app('2026-12-06'), app('2026-12-06'), app('2026-12-05'), app('2026-12-05'), app('2026-12-04'), app('bad'), note({ templateId: 'jobapp', fields: { applied: '2026-12-06' }, deletedAt: 1 })]);
  it('counts applications per day, skipping trash and bad dates', () => {
    expect(counts.get('2026-12-06')).toBe(2);
    expect(counts.get('2026-12-05')).toBe(2);
    expect(counts.has('bad')).toBe(false);
  });
  it('counts the streak of days that met the goal', () => {
    const today = new Date(2026, 11, 6);
    expect(goalStreak(counts, 2, today)).toBe(2);
    expect(goalStreak(counts, 1, today)).toBe(3);
    expect(goalStreak(counts, 3, today)).toBe(0);
    expect(goalStreak(counts, 0, today)).toBe(0);
  });
  it('keeps yesterday’s streak while today is still short', () => {
    expect(goalStreak(new Map([['2026-12-05', 3], ['2026-12-04', 3]]), 3, new Date(2026, 11, 6))).toBe(2);
  });
});

describe('message templates', () => {
  it('lists placeholders once, in order', () => {
    expect(placeholdersIn('Hi {name}, {role} at {company}. {name}!')).toEqual(['name', 'role', 'company']);
    expect(DEFAULT_MESSAGES.length).toBeGreaterThanOrEqual(3);
  });
  it('fills known values and leaves the rest visible', () => {
    expect(fillPlaceholders('Hi {name} at {company} {x}', { name: 'Asha', company: ' ', x: '' })).toBe('Hi Asha at {company} {x}');
  });
});

describe('offer comparison', () => {
  it('adds CTC parts and ranks highest first', () => {
    const o = (company: string, f: Record<string, unknown>) => note({ templateId: 'joboffer', fields: { company, ...f } });
    const r = compareOffers([o('A', { fixed: 1000000, variable: 100000 }), o('B', { fixed: 1200000, bonus: 50000, variable: '' }), note({ templateId: 'other' })]);
    expect(r.map((x) => [x.company, x.ctc])).toEqual([['B', 1250000], ['A', 1100000]]);
  });
});
