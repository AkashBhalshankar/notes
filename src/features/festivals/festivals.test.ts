import { activeFestival, festivalOnDay } from './festivals';

describe('festival skins', () => {
  it('shows Diwali around the main day, with a day or two of lead and one after', () => {
    expect(activeFestival(new Date(2026, 10, 6))?.id).toBe('diwali');
    expect(activeFestival(new Date(2026, 10, 8))?.id).toBe('diwali');
    expect(activeFestival(new Date(2026, 10, 9))?.id).toBe('diwali');
    expect(activeFestival(new Date(2026, 10, 10))).toBeUndefined();
  });
  it('covers New Year across the year change and fixed days', () => {
    expect(activeFestival(new Date(2026, 11, 31))?.id).toBe('newyear');
    expect(activeFestival(new Date(2027, 0, 2))?.id).toBe('newyear');
    expect(activeFestival(new Date(2026, 11, 25))?.id).toBe('christmas');
    expect(activeFestival(new Date(2027, 0, 26))?.id).toBe('republic');
  });
  it('has no skin on an ordinary day', () => {
    expect(activeFestival(new Date(2026, 5, 10))).toBeUndefined();
  });
  it('names the festival on its main day only', () => {
    expect(festivalOnDay(new Date(2026, 11, 25))?.greeting).toBe('Merry Christmas 🎄');
    expect(festivalOnDay(new Date(2026, 11, 24))).toBeUndefined();
  });
});
