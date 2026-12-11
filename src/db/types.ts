export type PaperStyle = 'plain' | 'ruled' | 'grid' | 'dotted';
export type FontKey = 'sans' | 'serif' | 'hand' | 'mono' | 'round';
export type NoteKind =
  | 'text' | 'checklist' | 'event' | 'study' | 'formula' | 'exam' | 'jobapp'
  | 'meeting' | 'standup' | 'expense' | 'bill' | 'habit' | 'workout'
  | 'trip' | 'journal' | 'goal' | 'wish' | 'custom';

export interface ChecklistItem {
  id: string; text: string; done: boolean;
  qty?: string; price?: number; category?: string; due?: number;
}

export interface Note {
  id: string;
  kind: NoteKind;
  title: string;
  html: string; // sanitized TipTap HTML
  text: string; // plain text for search and previews
  items?: ChecklistItem[];
  fields?: Record<string, unknown>;
  color: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  customColor?: string; // any #rrggbb the user picked; wins over `color`
  stickers?: string[]; // up to 3 emoji stickers shown on the card
  tape?: number; // washi tape colour index; 0 or missing is clear tape
  font: FontKey;
  paper: PaperStyle;
  tags: string[];
  notebookId?: string;
  pinned: boolean;
  home: boolean;
  order: number;
  archived: boolean;
  deletedAt?: number;
  locked: boolean;
  remindAt?: number;
  repeat?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  remindFired?: boolean;
  attachmentIds: string[];
  templateId?: string;
  /** Remaining spaced-revision times; each reminder that fires schedules the next one. */
  spaced?: number[];
  createdAt: number;
  updatedAt: number;
}

export interface Attachment {
  id: string; noteId: string; kind: 'image' | 'sketch' | 'audio';
  blob: Blob; w?: number; h?: number; createdAt: number;
}
export interface Notebook { id: string; name: string; emoji?: string; order: number }
export interface Setting { key: string; value: unknown }

export type FieldType = 'text' | 'number' | 'date' | 'checklist' | 'dropdown' | 'tags' | 'rating' | 'link' | 'checkbox' | 'rows';
/** Date fields with a feed show up on the Today screen. */
export type Feed = 'bill' | 'birthday' | 'exam' | 'followup' | 'revise' | 'due';
export interface ColumnSchema {
  id: string; label: string; type: FieldType;
  options?: string[]; optionsFrom?: 'categories'; unit?: string; feed?: Feed;
}
export interface FieldSchema extends ColumnSchema {
  /** Columns of a `rows` field; each row is { id, [columnId]: value }. Not nested further. */
  columns?: ColumnSchema[];
  /** Extra display: score trend, weekly grid, or progress bar with pace hint. */
  widget?: 'trend' | 'timetable' | 'progress' | 'totals' | 'fund' | 'settle' | 'ring';
}
export interface Template {
  id: string; name: string; emoji: string; group: string; builtIn: boolean; kind: NoteKind;
  schema: FieldSchema[]; body?: string; order: number;
  color?: Note['color']; font?: FontKey; paper?: PaperStyle; tags?: string[];
  titleToday?: boolean; cardOfDay?: boolean; private?: boolean;
  widgets?: ('people' | 'album' | 'post')[];
}
/** An earlier saved state of a note, kept so a bad edit can be undone. Not part of backups. */
export interface NoteVersion { id: string; noteId: string; at: number; title: string; html: string; text: string; items?: ChecklistItem[]; fields?: Record<string, unknown> }
export interface Category { id: string; name: string; icon: string; keywords: string[] }

export interface Person {
  id: string; name: string; linkedin?: string; phone?: string; email?: string; company?: string; note?: string;
  eventNoteId?: string; followUpAt?: number; followedUp?: boolean; notified?: boolean; createdAt: number;
}
export interface StudySession { id: string; subject: string; minutes: number; at: number; day: string }
