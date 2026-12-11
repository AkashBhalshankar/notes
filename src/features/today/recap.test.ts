import { describe, expect, it } from 'vitest';
import type { Note } from '../../db/types';
import { dailyPrompt, PROMPTS, weeklyRecap } from './recap';

const NOW = new Date(2026, 11, 13, 10);
const note = (o: Partial<Note>): Note => ({ id: Math.random().toString(36), kind: 'text', title: '', html: '', text: '', color: 0, font: 'sans', paper: 'ruled', tags: [], pinned: false, home: false, order: 0, archived: false, locked: false, attachmentIds: [], createdAt: 0, updatedAt: 0, ...o });
const DAY = 864e5;

describe('weeklyRecap', () => {
  it('counts notes made and items ticked in the last 7 days', () => {
    const r = weeklyRecap([
      note({ createdAt: NOW.getTime() - DAY, updatedAt: NOW.getTime() - DAY, items: [{ id: 'a', text: 'x', done: true }, { id: 'b', text: 'y', done: false }] }),
      note({ createdAt: NOW.getTime() - 10 * DAY, updatedAt: NOW.getTime() - 10 * DAY, items: [{ id: 'c', text: 'z', done: true }] }),
      note({ createdAt: NOW.getTime() - DAY, deletedAt: 1 }),
    ], NOW);
    expect(r).toEqual({ written: 1, ticked: 1 });
  });
});

describe('dailyPrompt', () => {
  it('is stable through a day and changes the next day', () => {
    expect(dailyPrompt(new Date(2026, 11, 13, 1))).toBe(dailyPrompt(new Date(2026, 11, 13, 23)));
    expect(dailyPrompt(new Date(2026, 11, 14))).not.toBe(dailyPrompt(new Date(2026, 11, 13)));
    expect(PROMPTS).toContain(dailyPrompt(NOW));
  });
});
