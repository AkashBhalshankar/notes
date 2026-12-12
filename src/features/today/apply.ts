import { htmlToText } from '../../lib/text';
import { nanoid } from 'nanoid';
import { db } from '../../db/db';
import { createNote } from '../../db/queries';
import type { Note } from '../../db/types';
import { createFromTemplate } from '../templates/create';
import { getTemplate } from '../templates/store';
import { checklistHtml, type QuickResult } from './parse';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Save a birthday from quick-add. It reminds the day before and on the day. */
export async function applyBirthday(r: QuickResult): Promise<void> {
  if (!r.birthday) return;
  await db.dates.put({ id: nanoid(), type: 'birthday', title: r.birthday.name, date: r.birthday.date, noYear: r.birthday.noYear, remind: [1, 0], gifts: [], createdAt: Date.now() });
}

/** Create the note a quick-add result describes. */
export async function applyQuick(r: QuickResult): Promise<Note> {
  const tpl = getTemplate(r.templateId);
  if (tpl) return createFromTemplate(tpl, { title: r.title, fields: r.fields });
  if (r.kind === 'list' && r.items) {
    const html = checklistHtml(r.items);
    return createNote({
      kind: 'checklist', title: r.title, html, text: htmlToText(html), color: 3, tags: ['shopping'],
      items: r.items.map((text, i) => ({ id: `q${i}`, text, done: false })),
    });
  }
  if (r.kind === 'reminder') return createNote({ title: r.title, remindAt: r.remindAt, repeat: 'none', remindFired: false });
  return createNote({ html: `<p>${esc(r.text)}</p>`, text: r.text });
}
