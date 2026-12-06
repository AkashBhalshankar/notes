import { nanoid } from 'nanoid';
import { db } from '../../db/db';
import type { Note, NoteVersion } from '../../db/types';

export const KEEP = 10;
export const GAP_MS = 5 * 60_000;

const same = (a: Pick<Note, 'title' | 'html'>, b: Pick<Note, 'title' | 'html'>) => a.title === b.title && a.html === b.html;

/** Save the note's previous state, at most once per 5 minutes, keeping the last 10. Locked notes are skipped. */
export async function recordVersion(old: Note | undefined, now = Date.now()): Promise<boolean> {
  if (!old || old.locked || (!old.html && !old.title && !old.items?.length && !old.fields)) return false;
  const last = await db.versions.where('noteId').equals(old.id).sortBy('at').then((l) => l[l.length - 1]);
  if (last && (now - last.at < GAP_MS || same(last, old))) return false;
  await db.versions.add({ id: nanoid(), noteId: old.id, at: now, title: old.title, html: old.html, text: old.text, items: old.items, fields: old.fields });
  const all = await db.versions.where('noteId').equals(old.id).sortBy('at');
  if (all.length > KEEP) await db.versions.bulkDelete(all.slice(0, all.length - KEEP).map((v) => v.id));
  return true;
}

export const listVersions = (noteId: string) => db.versions.where('noteId').equals(noteId).reverse().sortBy('at');

/** Put a saved state back. The current state is saved first, so a restore can be undone too. */
export async function restoreVersion(v: NoteVersion, now = Date.now()) {
  const cur = await db.notes.get(v.noteId);
  if (!cur) return;
  await recordVersion(cur, now + GAP_MS); // force: always newer than the gap
  await db.notes.update(v.noteId, { title: v.title, html: v.html, text: v.text, items: v.items, fields: v.fields, updatedAt: now });
}
