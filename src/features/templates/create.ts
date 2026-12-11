import { nanoid } from 'nanoid';
import { format } from 'date-fns';
import { createNote } from '../../db/queries';
import type { Note, Template } from '../../db/types';
import { useUI } from '../../app/store';
import { getTemplate } from './store';

const empty = (type: string): unknown =>
  type === 'checklist' || type === 'tags' || type === 'rows' ? [] : type === 'checkbox' ? false : type === 'rating' || type === 'number' ? undefined : '';

export async function createFromTemplate(t: Template, over: Partial<Note> = {}): Promise<Note> {
  const fields: Record<string, unknown> = {};
  for (const s of t.schema) fields[s.id] = empty(s.type);
  return createNote({
    kind: t.kind, templateId: t.id, fields: { ...fields, ...over.fields },
    title: t.titleToday ? format(new Date(), 'd MMMM yyyy') : '',
    html: t.body ?? '', color: t.color ?? 0, font: t.font ?? 'sans', paper: t.paper ?? 'ruled', tags: t.tags ?? [],
    notebookId: useUI.getState().notebookId, ...over,
    ...(over.fields ? { fields: { ...fields, ...over.fields } } : {}),
  });
}

export async function startTemplate(id: string) {
  const t = getTemplate(id);
  if (!t) return;
  const n = await createFromTemplate(t);
  useUI.getState().openEditor(n.id);
}

export const newField = () => ({ id: nanoid(6), label: 'New field', type: 'text' as const });
