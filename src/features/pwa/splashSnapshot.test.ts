import { db } from '../../db/db';
import { createNote } from '../../db/queries';
import { buildSplashData } from './splashSnapshot';
import { useUI } from '../../app/store';

beforeEach(async () => { await db.notes.clear(); await db.dates.clear(); useUI.setState({ userName: '', festivals: false, festivalSkins: false }); });

describe('splash data', () => {
  it('is empty with no notes', async () => {
    expect(await buildSplashData()).toEqual({ quotes: expect.any(Object) });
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

  it('adds the name, the streak, three days of quotes, and holidays only when festivals are on', async () => {
    const jan1 = new Date(2027, 0, 1, 9, 0);
    for (const day of [31, 30]) await createNote({ title: 'x', updatedAt: new Date(2026, 11, day).getTime() });
    await createNote({ title: 'y', updatedAt: jan1.getTime() });
    useUI.setState({ userName: 'Akash', festivals: false, festivalSkins: false });
    let d = await buildSplashData(jan1);
    expect(d.name).toBe('Akash');
    expect(d.streak).toEqual({ n: 3, at: '2027-01-01' });
    expect(Object.keys(d.quotes!)).toEqual(['2027-01-01', '2027-01-02', '2027-01-03']);
    expect(d.holidays).toBeUndefined();
    useUI.setState({ festivals: true });
    d = await buildSplashData(jan1);
    expect(d.holidays).toEqual({ '2027-01-01': "New Year's Day" });
    useUI.setState({ festivals: false, festivalSkins: true });
    d = await buildSplashData(jan1);
    expect(d.holidays).toEqual({ '2027-01-01': 'Happy New Year 🎉' });
  });
});
