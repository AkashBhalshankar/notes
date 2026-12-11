import Dexie, { type Table } from 'dexie';
import type { Attachment, Note, NoteVersion, Notebook, DateItem, Person, Setting, StudySession, Template } from './types';

export class NotesDB extends Dexie {
  notes!: Table<Note, string>;
  attachments!: Table<Attachment, string>;
  notebooks!: Table<Notebook, string>;
  settings!: Table<Setting, string>;
  templates!: Table<Template, string>;
  people!: Table<Person, string>;
  studySessions!: Table<StudySession, string>;
  versions!: Table<NoteVersion, string>;
  dates!: Table<DateItem, string>;

  constructor(name = 'notes-app') {
    super(name);
    this.version(1).stores({
      notes: 'id, kind, order, pinned, home, archived, deletedAt, notebookId, updatedAt, createdAt',
      attachments: 'id, noteId',
      notebooks: 'id, order',
      settings: 'key',
    });
    // v2: index remindAt so the reminder check is a range query instead of a full scan.
    this.version(2).stores({
      notes: 'id, kind, order, pinned, home, archived, deletedAt, notebookId, updatedAt, createdAt, remindAt',
    });
    // v3: user templates (built-in templates live in code).
    this.version(3).stores({ templates: 'id, order' });
    // v4: people met at events, and study timer sessions.
    this.version(4).stores({ people: 'id, eventNoteId, followUpAt', studySessions: 'id, day, subject' });
    // v5: edit history for notes (last few states per note).
    this.version(5).stores({ versions: 'id, noteId, at' });
    // v6: birthdays and plans.
    this.version(6).stores({ dates: 'id, type, date' });
  }
}

export const db = new NotesDB();

/** Seed default notebooks once on first run. */
export async function seedDefaults() {
  if ((await db.notebooks.count()) === 0) {
    await db.notebooks.bulkAdd([
      { id: 'work', name: 'Work', emoji: '💼', order: 0 },
      { id: 'personal', name: 'Personal', emoji: '🏡', order: 1 },
    ]);
  }
}
