export type PaperStyle = 'plain' | 'ruled' | 'grid' | 'dotted' | 'crumple' | 'torn';
export type FontKey = 'sans' | 'serif' | 'hand' | 'mono' | 'round' | 'neat' | 'messy' | 'marker' | 'display';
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
  frame?: 'dashed' | 'frame' | 'squiggle' | 'corners'; // doodle border on the card
  stamp?: 'done' | 'urgent' | 'idea'; // ink stamp pressed on the card
  mood?: number; // 0 tired .. 4 unreal
  cover?: string; // 'g0'..'g4' gradient, or 'photo' for the first photo
  grad?: number; // index into GRADS: a soft two-tone background for the whole card
  titleFx?: 'neon' | 'outline' | 'shadow' | 'gradient'; // effect on the title text
  size?: 1 | 2; // larger text on the card: 1 large, 2 extra large
  emoji?: string; // sits before the title
  back?: string; // text on the back of the note (tap the curl on the card to flip)
  pos?: { x: number; y: number }; // place on the whiteboard
  place?: string; // typed place, shown in exports
  geo?: { lat: number; lon: number }; // coordinates, only when the user allowed it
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

/** A birthday (repeats every year, doubles as a person profile) or a one-off plan. */
export interface DateItem {
  id: string;
  type: 'birthday' | 'plan';
  title: string; // person's name, or the plan
  date: string; // yyyy-MM-dd. A birthday with no year keeps 2000 here and noYear true.
  noYear?: boolean;
  time?: string; // HH:mm, plans only
  relation?: string; // friend, family, work... birthdays only
  place?: string;
  notes?: string;
  gifts?: { id: string; text: string; done: boolean; year?: number }[]; // year = when it was given
  /** Days before to remind (0 = on the day), at 9 am. */
  remind?: number[];
  /** Occurrence (yyyy-MM-dd) and lead days already announced, so each is shown once. */
  notified?: string[];
  pinned?: boolean; // countdown sticky on the wall
  repeat?: 'none' | 'weekly' | 'monthly' | 'yearly'; // plans only; birthdays always repeat yearly
  checklist?: { id: string; text: string; done: boolean }[]; // plans: packing list, to-dos
  noteId?: string; // linked note
  createdAt: number;
}

