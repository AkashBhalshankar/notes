import { htmlToText } from '../../lib/text';
import { createNote } from '../../db/queries';
import type { Note } from '../../db/types';
import { createFromTemplate } from '../templates/create';
import { getTemplate } from '../templates/store';
import { checklistHtml, type QuickResult } from './parse';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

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
