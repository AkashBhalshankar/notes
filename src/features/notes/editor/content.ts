import type { Editor, JSONContent } from '@tiptap/core';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { nanoid } from 'nanoid';
import type { ChecklistItem } from '../../../db/types';

const textOf = (n: JSONContent): string => (n.text ?? '') + (n.content ?? []).map(textOf).join('');

/** Pull checklist items out of the doc (for cards and search). */
export function extractItems(doc: JSONContent): ChecklistItem[] {
  const out: ChecklistItem[] = [];
  for (const block of doc.content ?? []) {
    if (block.type !== 'taskList') continue;
    for (const li of block.content ?? []) {
      const text = textOf(li).trim();
      if (text) out.push({ id: nanoid(8), text, done: !!li.attrs?.checked });
    }
  }
  return out;
}

export const startsWithChecklist = (doc: JSONContent) => doc.content?.[0]?.type === 'taskList';

export const countTasks = (doc: PMNode) => {
  let n = 0;
  doc.descendants((node) => { if (node.type.name === 'taskItem') n++; });
  return n;
};
export const countChecked = (doc: PMNode) => {
  let n = 0;
  doc.descendants((node) => { if (node.type.name === 'taskItem' && node.attrs.checked) n++; });
  return n;
};

/** Move ticked items below unticked ones in every task list. Returns true if the doc changed. */
export function sinkDone(editor: Editor): boolean {
  const { state } = editor;
  const tr = state.tr;
  let changed = false;
  state.doc.forEach((node, offset) => {
    if (node.type.name !== 'taskList') return;
    const kids: PMNode[] = [];
    node.forEach((c) => kids.push(c));
    const sorted = [...kids.filter((k) => !k.attrs.checked), ...kids.filter((k) => k.attrs.checked)];
    if (sorted.every((k, i) => k === kids[i])) return;
    tr.replaceWith(tr.mapping.map(offset), tr.mapping.map(offset + node.nodeSize), node.copy(Fragment.from(sorted)));
    changed = true;
  });
  if (changed) editor.view.dispatch(tr);
  return changed;
}

/** Delete every ticked item. */
export function clearDone(editor: Editor) {
  const { state } = editor;
  const tr = state.tr;
  const ranges: [number, number][] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name === 'taskItem' && node.attrs.checked) ranges.push([pos, pos + node.nodeSize]);
  });
  ranges.reverse().forEach(([a, b]) => tr.delete(a, b));
  if (ranges.length) editor.view.dispatch(tr);
}
