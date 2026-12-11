import { Extension, type Editor } from '@tiptap/core';
import Suggestion, { type SuggestionProps } from '@tiptap/suggestion';
import { TextSelection } from '@tiptap/pm/state';

export interface SlashItem { title: string; hint: string; run: (e: Editor) => void }

const stamp = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-IN', opts).format(new Date());

export const slashItems: SlashItem[] = [
  { title: 'Heading', hint: 'Large title', run: (e) => e.chain().focus().setNode('heading', { level: 1 }).run() },
  { title: 'Sub-heading', hint: 'Medium title', run: (e) => e.chain().focus().setNode('heading', { level: 2 }).run() },
  { title: 'Bullets', hint: 'Bulleted list', run: (e) => e.chain().focus().toggleBulletList().run() },
  { title: 'Numbers', hint: 'Numbered list', run: (e) => e.chain().focus().toggleOrderedList().run() },
  { title: 'Checklist', hint: 'Tick-off list', run: (e) => e.chain().focus().toggleTaskList().run() },
  { title: 'Quote', hint: 'Highlighted quote', run: (e) => e.chain().focus().toggleBlockquote().run() },
  { title: 'Divider', hint: 'Horizontal line', run: (e) => e.chain().focus().setHorizontalRule().run() },
  { title: 'Date', hint: 'Insert today', run: (e) => e.chain().focus().insertContent(stamp({ dateStyle: 'medium' })).run() },
  { title: 'Time', hint: 'Insert now', run: (e) => e.chain().focus().insertContent(stamp({ timeStyle: 'short' })).run() },
  ...([['smile', '😊'], ['laugh', '😂'], ['heart', '❤️'], ['fire', '🔥'], ['star', '⭐'], ['idea', '💡'], ['party', '🎉'], ['thumbs up', '👍'], ['think', '🤔'], ['sparkle', '✨'], ['check', '✅'], ['warning', '⚠️'], ['pin', '📌'], ['book', '📖'], ['rocket', '🚀'], ['sleep', '😴']] as const)
    .map(([name, em]): SlashItem => ({ title: `Emoji ${name}`, hint: em, run: (e) => e.chain().focus().insertContent(em).run() })),
];

export interface SlashState { items: SlashItem[]; index: number; rect: DOMRect | null; pick: (i: SlashItem) => void }

/** "/" menu. State is pushed out so React renders the list. */
export function createSlash(onState: (s: SlashState | null) => void) {
  return Extension.create({
    name: 'slash',
    addProseMirrorPlugins() {
      return [
        Suggestion<SlashItem, SlashItem>({
          editor: this.editor,
          char: '/',
          items: ({ query }) =>
            slashItems.filter((i) => i.title.toLowerCase().includes(query.toLowerCase())).slice(0, 9),
          command: ({ editor, range, props }) => {
            editor.chain().focus().deleteRange(range).run();
            props.run(editor);
          },
          render: () => {
            let index = 0;
            let latest: SuggestionProps<SlashItem, SlashItem> | null = null;
            const push = () => {
              if (!latest) return;
              const cur = latest;
              onState({ items: cur.items, index, rect: cur.clientRect?.() ?? null, pick: (i) => cur.command(i) });
            };
            return {
              onStart: (p) => { index = 0; latest = p; push(); },
              onUpdate: (p) => { latest = p; index = Math.min(index, Math.max(p.items.length - 1, 0)); push(); },
              onKeyDown: ({ event }) => {
                if (!latest || !latest.items.length) return false;
                const n = latest.items.length;
                if (event.key === 'ArrowDown') { index = (index + 1) % n; push(); return true; }
                if (event.key === 'ArrowUp') { index = (index - 1 + n) % n; push(); return true; }
                if (event.key === 'Enter') { latest.command(latest.items[index]); return true; }
                if (event.key === 'Escape') { onState(null); return true; }
                return false;
              },
              onExit: () => { latest = null; onState(null); },
            };
          },
        }),
      ];
    },
  });
}

/** After Enter on a short top-level plain line, offer a quick "make it a heading" chip bar. */
export function createHeadingHint(onHint: (lineStart: number) => void, enabled: () => boolean) {
  return Extension.create({
    name: 'headingHint',
    addKeyboardShortcuts() {
      return {
        Enter: ({ editor }) => {
          const { $from, empty } = editor.state.selection;
          const atEnd = $from.parentOffset === $from.parent.content.size;
          const len = $from.parent.textContent.trim().length;
          if (enabled() && empty && $from.depth === 1 && $from.parent.type.name === 'paragraph' && atEnd && len > 0 && len < 60) {
            const start = $from.before();
            setTimeout(() => onHint(start), 0);
          }
          return false; // let the normal Enter run
        },
      };
    },
  });
}

/** Apply a block change to an earlier line without moving focus or the caret. */
export function applyToLine(editor: Editor, lineStart: number, fn: (c: ReturnType<Editor['chain']>) => void) {
  const caret = editor.state.selection.from;
  const chain = editor.chain().setTextSelection(lineStart + 1);
  fn(chain);
  chain
    .command(({ tr }) => {
      tr.setSelection(TextSelection.near(tr.doc.resolve(tr.mapping.map(caret))));
      return true;
    })
    .run();
}
