import { moodByDay } from './MoodCalendar';
import { autoPos } from '../board/WhiteboardScreen';

describe('mood calendar and whiteboard', () => {
  it('prefers the Today vibe check over a note mood, and the last note of the day', () => {
    const d1 = new Date(2026, 5, 1, 9).getTime(), d1b = new Date(2026, 5, 1, 20).getTime();
    const m = moodByDay([{ key: 'mood:2026-06-02', value: 4 }], [{ createdAt: d1, mood: 1 }, { createdAt: d1b, mood: 3 }, { createdAt: new Date(2026, 5, 2, 8).getTime(), mood: 0 }, { createdAt: 5 }]);
    expect(m['2026-06-01']).toBe(3);
    expect(m['2026-06-02']).toBe(4);
    expect(Object.keys(m)).toHaveLength(2);
  });
  it('lays unplaced notes out in rows of four', () => {
    expect(autoPos(0)).toEqual({ x: 24, y: 24 });
    expect(autoPos(4).x).toBe(24);
    expect(autoPos(4).y).toBeGreaterThan(autoPos(0).y);
    expect(autoPos(1).x).toBeGreaterThan(autoPos(0).x);
  });
});
