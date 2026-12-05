import type { Note } from '../../db/types';
import { challengeState, markChallenge, skillWeek, todaysJournal, yearStats } from './growth';

const NOW = new Date(2026, 11, 6, 12); // Sunday
const note = (templateId: string, fields: Record<string, unknown> = {}, o: Partial<Note> = {}): Note => ({
  id: Math.random().toString(36), kind: 'custom', title: '', html: '', text: '', color: 0, font: 'sans', paper: 'plain', tags: [], pinned: false, home: false, order: 0,
  archived: false, locked: false, attachmentIds: [], createdAt: new Date(2026, 5, 1).getTime(), updatedAt: 0, templateId, fields, ...o,
});

describe('journal', () => {
  it('finds today’s journal by its title', () => {
    const j = note('journal', {}, { title: '6 December 2026' });
    expect(todaysJournal([note('journal', {}, { title: '5 December 2026' }), j], NOW)).toBe(j);
    expect(todaysJournal([note('journal', {}, { title: '6 December 2026', deletedAt: 1 })], NOW)).toBeUndefined();
  });
});

describe('challenge', () => {
  it('counts once a day and stops at the target', () => {
    const n = note('challenge', { target: 3, count: 1, last: '2026-12-05' });
    const after = markChallenge(n, NOW);
    expect(after).toMatchObject({ count: 2, last: '2026-12-06' });
    const again = markChallenge({ ...n, fields: after }, NOW);
    expect(again.count).toBe(2);
    expect(challengeState({ ...n, fields: { target: 3, count: 3 } }, NOW).complete).toBe(true);
    expect(markChallenge({ ...n, fields: { target: 3, count: 3 } }, NOW).count).toBe(3);
  });
  it('defaults to 100 days and sets a start date', () => {
    const n = note('challenge', {});
    expect(challengeState(n, NOW)).toMatchObject({ target: 100, count: 0, doneToday: false });
    expect(markChallenge(n, NOW)).toMatchObject({ count: 1, start: '2026-12-06' });
  });
});

describe('skillWeek', () => {
  it('adds only this week’s hours', () => {
    const n = note('skill', { goal: 5, practice: [{ date: '2026-12-01', hours: 1.5 }, { date: '2026-12-05', hours: 2 }, { date: '2026-11-20', hours: 9 }, { date: '2026-12-02', hours: 'x' }] });
    expect(skillWeek(n, NOW)).toEqual({ hours: 3.5, goal: 5 });
  });
});

describe('yearStats', () => {
  it('counts the year and leaves out zeros', () => {
    const notes = [
      note('journal'), note('journal'), note('journal', {}, { createdAt: new Date(2025, 1, 1).getTime() }),
      note('goal', { milestones: [{ done: true }, { done: false }, { done: true }] }),
      note('book', { status: 'Done' }), note('book', { status: 'In progress' }),
      note('learn', { log: [{ date: '2026-03-01' }, { date: '2025-03-01' }] }),
      note('brag', { date: '2026-04-01' }), note('brag', { date: '2025-04-01' }),
      note('journal', {}, { deletedAt: 1 }),
    ];
    expect(Object.fromEntries(yearStats(notes, 2026))).toEqual({
      'Journal entries': 2, 'Goals set': 1, 'Goal milestones reached': 2, 'Books and movies finished': 1, 'Things learned': 1, 'Wins in the brag doc': 1,
    });
    expect(yearStats([], 2026)).toEqual([]);
  });
});
