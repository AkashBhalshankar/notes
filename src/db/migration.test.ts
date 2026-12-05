import Dexie from 'dexie';
import { NotesDB } from './db';

describe('dexie migrations', () => {
  it('opens a v2 database as v3 and adds the templates table', async () => {
    const old = new Dexie('mig-test-2');
    old.version(1).stores({
      notes: 'id, kind, order, pinned, home, archived, deletedAt, notebookId, updatedAt, createdAt',
      attachments: 'id, noteId', notebooks: 'id, order', settings: 'key',
    });
    old.version(2).stores({ notes: 'id, kind, order, pinned, home, archived, deletedAt, notebookId, updatedAt, createdAt, remindAt' });
    await old.table('notes').add({ id: 'b', title: 'still here' });
    old.close();
    const fresh = new NotesDB('mig-test-2');
    await fresh.open();
    expect((await fresh.notes.get('b'))?.title).toBe('still here');
    await fresh.templates.put({ id: 't', name: 'T', emoji: '', group: '', builtIn: false, kind: 'custom', schema: [], order: 1 });
    expect(await fresh.templates.count()).toBe(1);
    fresh.close();
  });

  it('opens a v1 database as v2 and keeps data, adding the remindAt index', async () => {
    const old = new Dexie('mig-test');
    old.version(1).stores({
      notes: 'id, kind, order, pinned, home, archived, deletedAt, notebookId, updatedAt, createdAt',
      attachments: 'id, noteId', notebooks: 'id, order', settings: 'key',
    });
    await old.table('notes').add({ id: 'a', title: 'kept', remindAt: 50 });
    old.close();

    const fresh = new NotesDB('mig-test');
    await fresh.open();
    expect((await fresh.notes.get('a'))?.title).toBe('kept');
    expect((await fresh.notes.where('remindAt').belowOrEqual(100).toArray()).length).toBe(1);
    fresh.close();
  });
});
