import { nanoid } from 'nanoid';
import { db } from './db';
import type { ChecklistItem, Note } from './types';

const DAY = 86_400_000;
export const TRASH_DAYS = 30;

export function blankNote(partial: Partial<Note> = {}): Note {
  const now = Date.now();
  return {
    id: nanoid(), kind: 'text', title: '', html: '', text: '', color: 0, font: 'sans',
    paper: 'ruled', tags: [], pinned: false, home: false, order: -now, archived: false,
    locked: false, attachmentIds: [], createdAt: now, updatedAt: now, ...partial,
  };
}

export async function createNote(partial: Partial<Note> = {}): Promise<Note> {
  const n = blankNote(partial);
  await db.notes.add(n);
  return n;
}

/** Copy a note with its own copies of any attachments, so deleting one never breaks the other. */
export async function duplicateNote(src: Note): Promise<Note> {
  const ids: string[] = [];
  const copies = [];
  for (const aid of src.attachmentIds) {
    const a = await db.attachments.get(aid);
    if (!a) continue;
    const id = nanoid(); ids.push(id); copies.push({ ...a, id });
  }
  if (copies.length) await db.attachments.bulkAdd(copies);
  const rest: Partial<Note> = { ...src };
  for (const k of ['id', 'createdAt', 'updatedAt', 'order'] as const) delete rest[k];
  return createNote({ ...rest, title: src.title ? `${src.title} (copy)` : '', attachmentIds: ids, pinned: false, home: false, deletedAt: undefined });
}

export async function updateNote(id: string, patch: Partial<Note>) {
  await db.notes.update(id, { ...patch, updatedAt: Date.now() });
}

export async function bulkUpdate(ids: string[], patch: Partial<Note>) {
  const now = Date.now();
  await db.transaction('rw', db.notes, () =>
    Promise.all(ids.map((id) => db.notes.update(id, { ...patch, updatedAt: now }))),
  );
}

export const setArchived = (ids: string[], archived: boolean) =>
  bulkUpdate(ids, { archived, pinned: false });
export const moveToTrash = (ids: string[]) => bulkUpdate(ids, { deletedAt: Date.now() });
export const restoreFromTrash = (ids: string[]) => bulkUpdate(ids, { deletedAt: undefined });

export async function deleteForever(ids: string[]) {
  await db.transaction('rw', db.notes, db.attachments, db.versions, async () => {
    await db.attachments.where('noteId').anyOf(ids).delete();
    await db.versions.where('noteId').anyOf(ids).delete();
    await db.notes.bulkDelete(ids);
  });
}

export async function emptyTrash() {
  const ids = (await db.notes.filter((n) => n.deletedAt !== undefined).toArray()).map((n) => n.id);
  await deleteForever(ids);
}

/** Runs on app start: removes notes trashed more than 30 days ago. */
export async function purgeTrash(now = Date.now()) {
  const old = await db.notes
    .filter((n) => n.deletedAt !== undefined && now - n.deletedAt > TRASH_DAYS * DAY)
    .primaryKeys();
  if (old.length) await deleteForever(old);
  return old.length;
}

/** Persist a new manual order for the given ids (top first). */
export async function saveOrder(ids: string[]) {
  await db.transaction('rw', db.notes, () =>
    Promise.all(ids.map((id, i) => db.notes.update(id, { order: i }))),
  );
}

export function newItem(text = ''): ChecklistItem {
  return { id: nanoid(), text, done: false };
}

export async function addNotebook(name: string, emoji?: string) {
  const order = await db.notebooks.count();
  await db.notebooks.add({ id: nanoid(), name, emoji, order });
}
export const renameNotebook = (id: string, name: string) => db.notebooks.update(id, { name });
export async function deleteNotebook(id: string) {
  await db.transaction('rw', db.notebooks, db.notes, async () => {
    await db.notes.where('notebookId').equals(id).modify({ notebookId: undefined });
    await db.notebooks.delete(id);
  });
}
export async function moveNotebook(id: string, dir: -1 | 1) {
  const list = await db.notebooks.orderBy('order').toArray();
  const i = list.findIndex((n) => n.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.transaction('rw', db.notebooks, () =>
    Promise.all(list.map((n, k) => db.notebooks.update(n.id, { order: k }))),
  );
}
