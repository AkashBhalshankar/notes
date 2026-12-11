import { groupByAge } from './filter';
import type { Note } from '../../db/types';

const at = (updatedAt: number) => ({ id: String(updatedAt), updatedAt, createdAt: updatedAt }) as Note;
describe('groupByAge', () => {
  it('buckets by calendar day', () => {
    const now = new Date(2026, 11, 11, 15, 0);
    const d = (days: number, h = 10) => new Date(2026, 11, 11 - days, h).getTime();
    const g = groupByAge([at(d(0)), at(d(1)), at(d(3)), at(d(20))], 'updatedAt', now);
    expect(g.map(([l, n]) => `${l}:${n.length}`)).toEqual(['Today:1', 'Yesterday:1', 'This week:1', 'Earlier:1']);
  });
  it('drops empty buckets', () => {
    expect(groupByAge([], 'updatedAt')).toEqual([]);
  });
});
