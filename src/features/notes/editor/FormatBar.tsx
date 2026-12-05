import { useEditorState, type Editor } from '@tiptap/react';
import { IconButton } from '../../../components/ui';

/** Formatting bar above the keyboard. Heading buttons toggle back to normal text. */
export function FormatBar({ editor, onChecklist }: { editor: Editor; onChecklist: () => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive('heading', { level: 1 }), h2: e.isActive('heading', { level: 2 }),
      b: e.isActive('bold'), i: e.isActive('italic'), u: e.isActive('underline'),
      ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), q: e.isActive('blockquote'),
      task: e.isActive('taskList'), undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const run = (fn: (c: ReturnType<Editor['chain']>) => ReturnType<Editor['chain']>) => () => fn(editor.chain().focus()).run();
  return (
    <div className="flex items-center overflow-x-auto px-1" role="toolbar" aria-label="Formatting">
      <IconButton label="Checklist" active={s.task} onClick={onChecklist}>☑</IconButton>
      <IconButton label="Heading" active={s.h1} onClick={run((c) => c.toggleHeading({ level: 1 }))}><b>H1</b></IconButton>
      <IconButton label="Sub-heading" active={s.h2} onClick={run((c) => c.toggleHeading({ level: 2 }))}><b>H2</b></IconButton>
      <IconButton label="Normal text" onClick={run((c) => c.setParagraph())}>¶</IconButton>
      <IconButton label="Bold" active={s.b} onClick={run((c) => c.toggleBold())}><b>B</b></IconButton>
      <IconButton label="Italic" active={s.i} onClick={run((c) => c.toggleItalic())}><i>I</i></IconButton>
      <IconButton label="Underline" active={s.u} onClick={run((c) => c.toggleUnderline())}><u>U</u></IconButton>
      <IconButton label="Bullets" active={s.ul} onClick={run((c) => c.toggleBulletList())}>•</IconButton>
      <IconButton label="Numbers" active={s.ol} onClick={run((c) => c.toggleOrderedList())}>1.</IconButton>
      <IconButton label="Quote" active={s.q} onClick={run((c) => c.toggleBlockquote())}>❝</IconButton>
      <IconButton label="Divider" onClick={run((c) => c.setHorizontalRule())}>―</IconButton>
      <IconButton label="Undo" disabled={!s.undo} onClick={run((c) => c.undo())}>↶</IconButton>
      <IconButton label="Redo" disabled={!s.redo} onClick={run((c) => c.redo())}>↷</IconButton>
    </div>
  );
}
