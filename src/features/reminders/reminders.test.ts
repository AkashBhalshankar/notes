import { db } from '../../db/db';
import { blankNote } from '../../db/queries';
import { fireDue, fireDuePeople, nextOccurrence, scheduleRevision, spacedTimes } from './reminders';

const at = (y: number, m: number, d: number, h = 9) => new Date(y, m - 1, d, h).getTime();

describe('nextOccurrence', () => {
  it('has no next for one-offs', () => expect(nextOccurrence(1, 'none')).toBeUndefined());
  it('daily and weekly skip past missed days', () => {
    expect(nextOccurrence(at(2026, 1, 1), 'daily', at(2026, 1, 3, 10))).toBe(at(2026, 1, 4));
    expect(nextOccurrence(at(2026, 1, 1), 'weekly', at(2026, 1, 9))).toBe(at(2026, 1, 15));
  });
  it('monthly clamps to month end without drifting', () => {
    expect(nextOccurrence(at(2026, 1, 31), 'monthly', at(2026, 1, 31, 12))).toBe(at(2026, 2, 28));
    expect(nextOccurrence(at(2026, 1, 31), 'monthly', at(2026, 3, 1))).toBe(at(2026, 3, 31));
  });
  it('yearly', () => expect(nextOccurrence(at(2026, 5, 5), 'yearly', at(2026, 6, 1))).toBe(at(2027, 5, 5)));
});

describe('fireDue', () => {
  beforeEach(() => db.notes.clear());
  it('fires once, reschedules repeats, skips trashed and future', async () => {
    const now = at(2026, 1, 10, 12);
    await db.notes.bulkAdd([
      blankNote({ id: 'once', title: 'once', remindAt: now - 1000 }),
      blankNote({ id: 'daily', title: 'daily', remindAt: now - 1000, repeat: 'daily' }),
      blankNote({ id: 'future', remindAt: now + 5000 }),
      blankNote({ id: 'trashed', remindAt: now - 1000, deletedAt: 1 }),
    ]);
    const fired: string[] = [];
    expect(await fireDue((n) => fired.push(n.id), now)).toBe(2);
    expect(fired.sort()).toEqual(['daily', 'once']);
    expect((await db.notes.get('once'))?.remindFired).toBe(true);
    expect((await db.notes.get('daily'))?.remindAt).toBeGreaterThan(now);
    expect(await fireDue(() => {}, now)).toBe(0);
  });
});

describe('spaced revision', () => {
  beforeEach(() => Promise.all([db.notes.clear(), db.people.clear()]));
  it('queues +1, +3, +7 days at 9 am', () => {
    const [a, b, c] = spacedTimes(new Date(2026, 0, 10, 20));
    expect(a).toBe(at(2026, 1, 11));
    expect(b).toBe(at(2026, 1, 13));
    expect(c).toBe(at(2026, 1, 17));
  });
  it('each fired reminder schedules the next gap, then stops', async () => {
    await db.notes.add(blankNote({ id: 's', title: 'Study' }));
    await scheduleRevision('s', new Date(2026, 0, 10, 20));
    const n1 = (await db.notes.get('s'))!;
    expect([n1.remindAt, n1.spaced?.length]).toEqual([at(2026, 1, 11), 2]);
    await fireDue(() => {}, at(2026, 1, 11, 10));
    expect((await db.notes.get('s'))).toMatchObject({ remindAt: at(2026, 1, 13), remindFired: false });
    await fireDue(() => {}, at(2026, 1, 13, 10));
    await fireDue(() => {}, at(2026, 1, 17, 10));
    expect((await db.notes.get('s'))?.remindFired).toBe(true);
    expect(await fireDue(() => {}, at(2026, 2, 1))).toBe(0);
  });
  it('people follow-ups fire once, skip followed up', async () => {
    await db.people.bulkAdd([
      { id: 'a', name: 'A', followUpAt: 100, createdAt: 1 },
      { id: 'b', name: 'B', followUpAt: 100, followedUp: true, createdAt: 1 },
      { id: 'c', name: 'C', followUpAt: 9999, createdAt: 1 },
    ]);
    const names: string[] = [];
    expect(await fireDuePeople((p) => names.push(p.name), 500)).toBe(1);
    expect(names).toEqual(['A']);
    expect(await fireDuePeople(() => {}, 500)).toBe(0);
  });
});

import { SNOOZES } from './reminders';
describe('SNOOZES', () => {
  it('offers 10 min, 1 hr and tomorrow 9 am', () => {
    expect(SNOOZES.map((s) => s.label)).toEqual(['10 min', '1 hr', 'Tomorrow']);
    expect(SNOOZES[0].ms()).toBe(600_000);
    const ms = SNOOZES[2].ms(); // read first, so the clock can only move forward between the two reads
    const t = new Date(Date.now() + ms);
    expect(t.getHours()).toBe(9);
    expect(SNOOZES[2].ms()).toBeGreaterThan(0);
  });
});
