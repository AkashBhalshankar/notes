import { describe, expect, it } from 'vitest';
import { streakDays } from './streak';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
const NOW = new Date(2026, 11, 11, 20);

describe('streakDays', () => {
  it('is 0 with no activity', () => expect(streakDays([], NOW)).toBe(0));
  it('counts consecutive days including today', () => expect(streakDays([at(2026, 12, 11), at(2026, 12, 10), at(2026, 12, 9)], NOW)).toBe(3));
  it('keeps the streak when today has no activity yet', () => expect(streakDays([at(2026, 12, 10), at(2026, 12, 9)], NOW)).toBe(2));
  it('stops at a gap', () => expect(streakDays([at(2026, 12, 11), at(2026, 12, 9)], NOW)).toBe(1));
  it('is 0 when the last activity was two days ago', () => expect(streakDays([at(2026, 12, 9)], NOW)).toBe(0));
});
