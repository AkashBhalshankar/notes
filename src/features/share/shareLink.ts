import { SHARE_API } from '../../config';
import { db } from '../../db/db';
import type { ChecklistItem } from '../../db/types';

export const sharingEnabled = () => SHARE_API.length > 0;

export interface ShareRecord { kind: 'note' | 'list'; id: string; secret: string; url: string; createdAt: number; expiresAt?: number; rev?: number }
const rkey = (noteId: string) => `share:${noteId}`;

export async function getShare(noteId: string): Promise<ShareRecord | undefined> {
  return (await db.settings.get(rkey(noteId)))?.value as ShareRecord | undefined;
}
const saveShare = (noteId: string, r: ShareRecord) => db.settings.put({ key: rkey(noteId), value: r });

export const hasConsent = async () => (await db.settings.get('shareConsent'))?.value === true;
export const giveConsent = () => db.settings.put({ key: 'shareConsent', value: true });

export class ShareError extends Error { constructor(public status: number, public data?: unknown) { super(`share ${status}`); } }

async function api<T>(path: string, init: RequestInit & { secret?: string } = {}): Promise<T> {
  const { secret, ...rest } = init;
  const res = await fetch(`${SHARE_API}${path}`, {
    ...rest, headers: { 'Content-Type': 'application/json', ...(secret ? { Authorization: `Bearer ${secret}` } : {}) },
  });
  const data = await res.json().catch(() => undefined);
  if (!res.ok) throw new ShareError(res.status, data);
  return data as T;
}

const toItems = (items: ChecklistItem[]) => items.map((i) => ({ id: i.id, text: i.text, done: i.done }));

/** A read-only copy of the note on the share server. Only the title, plain text, emoji and colour are sent. */
export async function shareNoteLink(note: { id: string; title: string; text: string; emoji?: string; color: number }, ttlDays = 30): Promise<ShareRecord> {
  const r = await api<{ id: string; token: string; url: string; expiresAt: number }>('/api/share', { method: 'POST', body: JSON.stringify({ title: note.title, text: note.text, emoji: note.emoji, color: note.color, ttlDays }) });
  const rec: ShareRecord = { kind: 'note', id: r.id, secret: r.token, url: r.url, createdAt: Date.now(), expiresAt: r.expiresAt };
  await saveShare(note.id, rec);
  return rec;
}

/** A live checklist: anyone with the link can tick items and add to it. */
export async function shareListLink(note: { id: string; title: string; items: ChecklistItem[] }): Promise<ShareRecord> {
  const r = await api<{ id: string; key: string; url: string }>('/api/list', { method: 'POST', body: JSON.stringify({ title: note.title, items: toItems(note.items) }) });
  const rec: ShareRecord = { kind: 'list', id: r.id, secret: r.key, url: r.url, createdAt: Date.now(), rev: 1 };
  await saveShare(note.id, rec);
  return rec;
}

export interface RemoteList { title: string; items: ChecklistItem[]; rev: number }

export async function pullList(noteId: string): Promise<RemoteList> {
  const rec = await getShare(noteId);
  if (!rec || rec.kind !== 'list') throw new ShareError(404);
  const r = await api<RemoteList>(`/api/list/${rec.id}`, { secret: rec.secret });
  await saveShare(noteId, { ...rec, rev: r.rev });
  return r;
}

/** Send this phone's checklist. If someone changed the list meanwhile, nothing is overwritten and their version is returned. */
export async function pushList(noteId: string, title: string, items: ChecklistItem[]): Promise<{ ok: true } | { ok: false; remote: RemoteList }> {
  const rec = await getShare(noteId);
  if (!rec || rec.kind !== 'list') throw new ShareError(404);
  try {
    const r = await api<RemoteList>(`/api/list/${rec.id}`, { method: 'PUT', secret: rec.secret, body: JSON.stringify({ rev: rec.rev ?? 1, title, items: toItems(items) }) });
    await saveShare(noteId, { ...rec, rev: r.rev });
    return { ok: true };
  } catch (e) {
    if (e instanceof ShareError && e.status === 409) return { ok: false, remote: e.data as RemoteList };
    throw e;
  }
}

export async function stopSharing(noteId: string): Promise<void> {
  const rec = await getShare(noteId);
  if (!rec) return;
  try {
    await api(rec.kind === 'note' ? `/api/share/${rec.id}` : `/api/list/${rec.id}`, { method: 'DELETE', secret: rec.secret });
  } catch (e) {
    if (!(e instanceof ShareError && e.status === 404)) throw e; // already gone is fine
  }
  await db.settings.delete(rkey(noteId));
}
