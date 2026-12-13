import { weekVibes } from './StickyWidgets';

const now = new Date(2026, 5, 10);
describe('weekVibes', () => {
  it('lists the last 7 days, oldest first, and finds the most common mood', () => {
    const w = weekVibes({ '2026-06-10': 2, '2026-06-09': 2, '2026-06-07': 4, '2026-06-01': 0 }, now);
    expect(w.days.map((d) => d.key)).toEqual(['2026-06-04', '2026-06-05', '2026-06-06', '2026-06-07', '2026-06-08', '2026-06-09', '2026-06-10']);
    expect(w.days.map((d) => d.mood)).toEqual([undefined, undefined, undefined, 4, undefined, 2, 2]);
    expect(w.top).toBe(2);
  });
  it('shows no summary until two days are logged', () => {
    expect(weekVibes({}, now).top).toBeUndefined();
    expect(weekVibes({ '2026-06-10': 3 }, now).top).toBeUndefined();
  });
});
