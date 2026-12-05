import { db } from '../../db/db';
import { blankNote } from '../../db/queries';
import { base64ToBlob, blobToBase64, buildBackup, parseBackup, restoreBackup } from './backup';

beforeEach(async () => {
  await Promise.all([db.notes.clear(), db.attachments.clear(), db.notebooks.clear(), db.settings.clear(), db.templates.clear(), db.people.clear(), db.studySessions.clear()]);
});

describe('backup', () => {
  it('round trips notes, notebooks, settings and attachments', async () => {
    const n = blankNote({ title: 'Hello', text: 'world', attachmentIds: ['a1'] });
    await db.notes.add(n);
    await db.notebooks.add({ id: 'work', name: 'Work', order: 0 });
    await db.settings.put({ key: 'theme', value: 'dark' });
    await db.settings.put({ key: 'lastBackupAt', value: 5 });
    const json = JSON.stringify({ ...(await buildBackup()), attachments: [{ id: 'a1', noteId: n.id, kind: 'image', createdAt: 1, mime: 'image/jpeg', data: await blobToBase64(new Blob(['abc'], { type: 'image/jpeg' })) }] });
    await Promise.all([db.notes.clear(), db.attachments.clear(), db.notebooks.clear(), db.settings.clear()]);

    const res = await restoreBackup(parseBackup(json));
    expect(res).toMatchObject({ added: 1, attachments: 1 });
    expect((await db.notes.get(n.id))?.title).toBe('Hello');
    expect((await db.settings.get('theme'))?.value).toBe('dark');
    expect(await db.settings.get('lastBackupAt')).toBeUndefined();
    const att = await db.attachments.get('a1');
    // fake-indexeddb does not preserve Blob internals, so only check the record came back.
    expect(att?.noteId).toBe(n.id);
  });

  it('round trips people and study sessions', async () => {
    await db.people.add({ id: 'p1', name: 'Asha', createdAt: 1 });
    await db.studySessions.add({ id: 's1', subject: 'Polity', minutes: 25, at: 1, day: '2026-01-01' });
    const json = JSON.stringify(await buildBackup());
    await Promise.all([db.people.clear(), db.studySessions.clear()]);
    await restoreBackup(parseBackup(json));
    expect((await db.people.get('p1'))?.name).toBe('Asha');
    expect((await db.studySessions.get('s1'))?.minutes).toBe(25);
  });

  it('converts blobs to base64 and back', async () => {
    const b = base64ToBlob(await blobToBase64(new Blob(['hello'], { type: 'text/plain' })), 'text/plain');
    expect(b.size).toBe(5);
    expect(b.type).toBe('text/plain');
  });

  it('merges without duplicating and keeps the newer copy', async () => {
    const n = blankNote({ title: 'old', updatedAt: 100 });
    await db.notes.add(n);
    const backup = await buildBackup();
    await db.notes.update(n.id, { title: 'newer', updatedAt: 200 });
    expect(await restoreBackup(backup)).toMatchObject({ added: 0, updated: 0, skipped: 1 });
    expect((await db.notes.get(n.id))?.title).toBe('newer');
    backup.notes[0].updatedAt = 300; backup.notes[0].title = 'from backup';
    expect(await restoreBackup(backup)).toMatchObject({ updated: 1 });
    expect(await db.notes.count()).toBe(1);
  });

  it('rejects bad files', () => {
    expect(() => parseBackup('nope')).toThrow(/valid/);
    expect(() => parseBackup('{"app":"other"}')).toThrow(/Notes backup/);
    expect(() => parseBackup('{"app":"notes","notes":[],"version":99}')).toThrow(/newer/);
  });
});
