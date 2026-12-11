import { useEditorState, type Editor } from '@tiptap/react';
import { CheckSquare, Highlighter, List, ListOrdered, Quote, Redo2, Undo2 } from 'lucide-react';
import { IconButton } from '../../../components/ui';

/** Formatting bar above the keyboard. Heading buttons toggle back to normal text. */
export function FormatBar({ editor, onChecklist }: { editor: Editor; onChecklist: () => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive('heading', { level: 1 }), h2: e.isActive('heading', { level: 2 }),
      b: e.isActive('bold'), i: e.isActive('italic'), u: e.isActive('underline'), hy: e.isActive('highlight', { color: 'yellow' }), hp: e.isActive('highlight', { color: 'pink' }),
      ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), q: e.isActive('blockquote'),
      task: e.isActive('taskList'), undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const run = (fn: (c: ReturnType<Editor['chain']>) => ReturnType<Editor['chain']>) => () => fn(editor.chain().focus()).run();
  return (
    <div className="mx-2 my-1.5 flex items-center rounded-2xl bg-bg px-1 shadow-[0_0_0_1px_var(--line)]" role="toolbar" aria-label="Formatting">
      <IconButton className="!min-w-0 flex-1" label="Checklist" active={s.task} onClick={onChecklist}><CheckSquare size={18} strokeWidth={1.75} /></IconButton>
      <IconButton className="!min-w-0 flex-1" label="Heading" active={s.h1} onClick={run((c) => c.toggleHeading({ level: 1 }))}><b>H1</b></IconButton>
      <IconButton className="!min-w-0 flex-1" label="Sub-heading" active={s.h2} onClick={run((c) => c.toggleHeading({ level: 2 }))}><b>H2</b></IconButton>
            <IconButton className="!min-w-0 flex-1" label="Bold" active={s.b} onClick={run((c) => c.toggleBold())}><b>B</b></IconButton>
      <IconButton className="!min-w-0 flex-1" label="Italic" active={s.i} onClick={run((c) => c.toggleItalic())}><i>I</i></IconButton>
      <IconButton className="!min-w-0 flex-1" label="Underline" active={s.u} onClick={run((c) => c.toggleUnderline())}><u>U</u></IconButton>
      <IconButton className="!min-w-0 flex-1" label={s.hy ? 'Highlighter, pink next' : s.hp ? 'Highlighter, off next' : 'Highlighter'} active={s.hy || s.hp}
        onClick={run((c) => (s.hy ? c.toggleHighlight('pink') : s.hp ? c.unsetMark('highlight') : c.toggleHighlight('yellow')))}>
        <Highlighter size={18} strokeWidth={1.75} style={s.hp ? { color: '#e0409c' } : s.hy ? { color: '#c79a00' } : undefined} />
      </IconButton>
      <IconButton className="!min-w-0 flex-1" label="Bullets" active={s.ul} onClick={run((c) => c.toggleBulletList())}><List size={18} strokeWidth={1.75} /></IconButton>
      <IconButton className="!min-w-0 flex-1" label="Numbers" active={s.ol} onClick={run((c) => c.toggleOrderedList())}><ListOrdered size={18} strokeWidth={1.75} /></IconButton>
      <IconButton className="!min-w-0 flex-1" label="Quote" active={s.q} onClick={run((c) => c.toggleBlockquote())}><Quote size={18} strokeWidth={1.75} /></IconButton>
      <IconButton className="!min-w-0 flex-1" label="Undo" disabled={!s.undo} onClick={run((c) => c.undo())}><Undo2 size={18} strokeWidth={1.75} /></IconButton>
      <IconButton className="!min-w-0 flex-1" label="Redo" disabled={!s.redo} onClick={run((c) => c.redo())}><Redo2 size={18} strokeWidth={1.75} /></IconButton>
    </div>
  );
}
