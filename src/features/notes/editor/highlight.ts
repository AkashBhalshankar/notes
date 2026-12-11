import { Mark, mergeAttributes } from '@tiptap/core';

export type HlColor = 'yellow' | 'pink' | 'blue' | 'green' | 'orange';
export const HL_COLORS: HlColor[] = ['yellow', 'pink', 'blue', 'green', 'orange'];

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    highlight: { toggleHighlight: (color: HlColor) => ReturnType };
  }
}

/** Highlighter marker: yellow or pink background on selected text. */
export const Highlight = Mark.create({
  name: 'highlight',
  addAttributes() {
    return {
      color: {
        default: 'yellow',
        parseHTML: (el) => el.getAttribute('data-hl') ?? 'yellow',
        renderHTML: (attrs) => ({ 'data-hl': attrs.color }),
      },
    };
  },
  parseHTML() { return [{ tag: 'mark[data-hl]' }]; },
  renderHTML({ HTMLAttributes }) { return ['mark', mergeAttributes(HTMLAttributes, { class: 'hl' }), 0]; },
  addCommands() {
    return {
      toggleHighlight: (color) => ({ editor, commands }) => (editor.isActive('highlight', { color }) ? commands.unsetMark('highlight') : commands.setMark('highlight', { color })),
    };
  },
});


