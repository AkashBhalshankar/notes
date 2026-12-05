import { db } from './db';
import { createNote, moveToTrash, purgeTrash, saveOrder, TRASH_DAYS } from './queries';

beforeEach(async () => {
  await db.notes.clear();
});

describe('queries', () => {
  it('purges notes trashed over 30 days ago only', async () => {
    const old = await createNote({ title: 'old' });
    const fresh = await createNote({ title: 'fresh' });
    await moveToTrash([old.id, fresh.id]);
    const day = 86_400_000;
    await db.notes.update(old.id, { deletedAt: Date.now() - (TRASH_DAYS + 1) * day });
    expect(await purgeTrash()).toBe(1);
    expect(await db.notes.get(old.id)).toBeUndefined();
    expect(await db.notes.get(fresh.id)).toBeDefined();
  });
  it('saves manual order', async () => {
    const a = await createNote();
    const b = await createNote();
    await saveOrder([b.id, a.id]);
    expect((await db.notes.get(b.id))!.order).toBe(0);
    expect((await db.notes.get(a.id))!.order).toBe(1);
  });
});
