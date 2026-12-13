import { db } from '../../db/db';
import { createNote } from '../../db/queries';
import { buildSplashData } from './splashSnapshot';

beforeEach(async () => { await db.notes.clear(); await db.dates.clear(); });

describe('splash data', () => {
  it('is empty with no notes', async () => {
    expect(await buildSplashData()).toEqual({});
  });

  it('picks a checklist, an urgent note and a text note, and never a locked or trashed one', async () => {
    await createNote({ kind: 'checklist', title: 'Groceries', items: [{ id: '1', text: 'Milk', done: true }, { id: '2', text: 'Rice', done: false }] });
    await createNote({ title: 'Call bank', stamp: 'urgent', emoji: '📞' });
    await createNote({ title: 'Secret plan', locked: true });
    await createNote({ title: 'Gone', deletedAt: Date.now() });
    await createNote({ title: 'A fresh idea', text: 'some words here' });
    const d = await buildSplashData();
    expect(d.list).toEqual({ e: '✅', t: 'Groceries', rows: [{ t: 'Milk', d: true }, { t: 'Rice', d: false }] });
    expect(d.urgent).toEqual({ e: '📞', t: 'Call bank' });
    expect(d.note?.t).toBe('A fresh idea');
    expect(JSON.stringify(d)).not.toContain('Secret');
    expect(JSON.stringify(d)).not.toContain('Gone');
  });

  it('shows the next birthday within 30 days', async () => {
    const soon = new Date(); soon.setDate(soon.getDate() + 1);
    const ymd = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(soon.getDate()).padStart(2, '0')}`;
    await db.dates.add({ id: 'b1', type: 'birthday', title: 'Riya', date: ymd, createdAt: Date.now() });
    expect((await buildSplashData()).bday).toEqual({ t: 'Riya', when: 'Tomorrow' });
  });
});
