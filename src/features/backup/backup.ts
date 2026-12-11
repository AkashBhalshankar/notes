import { db } from '../../db/db';
import type { Attachment, DateItem, Note, Notebook, Person, Setting, StudySession, Template } from '../../db/types';

export const BACKUP_VERSION = 1;
/** Settings that describe this device's backup state, not user content. */
const SKIP_SETTINGS = new Set(['lastBackupAt', 'lastNudgeAt', 'firstRunAt']);

interface PackedAttachment extends Omit<Attachment, 'blob'> { mime: string; data: string }
export interface BackupFile {
  app: 'notes'; version: number; exportedAt: number;
  notes: Note[]; notebooks: Notebook[]; settings: Setting[]; attachments: PackedAttachment[];
  templates: Template[]; people: Person[]; studySessions: StudySession[]; dates: DateItem[];
}
export interface RestoreResult { added: number; updated: number; skipped: number; attachments: number }

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export function base64ToBlob(data: string, mime: string): Blob {
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function buildBackup(): Promise<BackupFile> {
  const [notes, notebooks, settings, atts, templates, people, studySessions, dates] = await Promise.all([
    db.notes.toArray(), db.notebooks.toArray(), db.settings.toArray(), db.attachments.toArray(), db.templates.toArray(),
    db.people.toArray(), db.studySessions.toArray(), db.dates.toArray(),
  ]);
  const attachments = await Promise.all(
    atts.map(async ({ blob, ...rest }) => ({ ...rest, mime: blob.type || 'application/octet-stream', data: await blobToBase64(blob) })),
  );
  return {
    app: 'notes', version: BACKUP_VERSION, exportedAt: Date.now(), notes, notebooks,
    settings: settings.filter((s) => !SKIP_SETTINGS.has(s.key)), attachments, templates, people, studySessions, dates,
  };
}

export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error('This file is not a valid backup.'); }
  const b = data as Partial<BackupFile>;
  if (b.app !== 'notes' || !Array.isArray(b.notes)) throw new Error('This file is not a Notes backup.');
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) throw new Error('This backup is from a newer version of the app.');
  return { notebooks: [], settings: [], attachments: [], templates: [], people: [], studySessions: [], dates: [], exportedAt: 0, ...b } as BackupFile;
}

/** Merge by id: a note is replaced only when the backup copy is newer; nothing is duplicated. */
export async function restoreBackup(b: BackupFile): Promise<RestoreResult> {
  const res: RestoreResult = { added: 0, updated: 0, skipped: 0, attachments: 0 };
  await db.transaction('rw', [db.notes, db.notebooks, db.settings, db.attachments, db.templates, db.people, db.studySessions, db.dates], async () => {
    for (const n of b.notes) {
      const cur = await db.notes.get(n.id);
      if (!cur) { await db.notes.put(n); res.added++; }
      else if (n.updatedAt > cur.updatedAt) { await db.notes.put(n); res.updated++; }
      else res.skipped++;
    }
    for (const t of b.templates) if (!(await db.templates.get(t.id))) await db.templates.put(t);
    for (const p of b.people) if (!(await db.people.get(p.id))) await db.people.put(p);
    for (const d of b.dates) if (!(await db.dates.get(d.id))) await db.dates.put(d);
    for (const s of b.studySessions) if (!(await db.studySessions.get(s.id))) await db.studySessions.put(s);
    for (const nb of b.notebooks) if (!(await db.notebooks.get(nb.id))) await db.notebooks.put(nb);
    for (const s of b.settings) if (!SKIP_SETTINGS.has(s.key)) await db.settings.put(s);
    for (const { mime, data, ...rest } of b.attachments) {
      if (await db.attachments.get(rest.id)) continue;
      await db.attachments.put({ ...rest, blob: base64ToBlob(data, mime) });
      res.attachments++;
    }
  });
  return res;
}

export function download(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const stamp = () => new Date().toISOString().slice(0, 10);
