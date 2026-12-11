import { blankNote } from '../../db/queries';
import { levelOf, progress, quoteFor, xpFor } from './xp';

const NOW = new Date(2026, 5, 10, 12);
const note = (p = {}) => blankNote({ createdAt: NOW.getTime(), updatedAt: NOW.getTime(), ...p });

describe('levels', () => {
  it('starts at level 1 and climbs by growing steps', () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(49)).toBe(1);
    expect(levelOf(50)).toBe(2);
    expect(levelOf(149)).toBe(2);
    expect(levelOf(150)).toBe(3);
    expect(xpFor(3)).toBe(150);
  });
});

describe('progress', () => {
  it('counts notes, ticks and streak into xp', () => {
    const p = progress([note({ items: [{ id: 'a', text: 'x', done: true }, { id: 'b', text: 'y', done: false }] }), note({ pinned: true })], NOW);
    expect(p.stats.notes).toBe(2);
    expect(p.stats.ticked).toBe(1);
    expect(p.xp).toBe(2 * 10 + 1 * 3 + 1 * 8 + 1 * 2);
  });
  it('ignores deleted notes and awards badges', () => {
    const p = progress([note(), note({ deletedAt: 1 })], NOW);
    expect(p.stats.notes).toBe(1);
    expect(p.badges.find((b) => b.id === 'first')?.got).toBe(true);
    expect(p.badges.find((b) => b.id === 'ten')?.got).toBe(false);
  });
  it('gives the night owl badge for a note started after midnight', () => {
    const t = new Date(2026, 5, 10, 2).getTime();
    expect(progress([note({ createdAt: t })], NOW).badges.find((b) => b.id === 'owl')?.got).toBe(true);
  });
});

describe('quote', () => {
  it('is stable within a day and always a string', () => {
    expect(quoteFor(NOW)).toBe(quoteFor(new Date(2026, 5, 10, 22)));
    expect(typeof quoteFor(NOW)).toBe('string');
  });
});
