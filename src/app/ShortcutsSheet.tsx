import { useEffect, useState } from 'react';
import { Modal } from '../components/ui';

export const OPEN_SHORTCUTS = 'open-shortcuts';

const GROUPS: [string, [string, string][]][] = [
  ['Anywhere', [['N', 'New note'], ['/', 'Search'], ['?', 'This list'], ['Esc', 'Close the editor or a dialog']]],
  ['In a note', [['Ctrl + B', 'Bold'], ['Ctrl + I', 'Italic'], ['Ctrl + U', 'Underline'], ['Ctrl + Z', 'Undo'], ['Ctrl + Shift + Z', 'Redo'], ['/', 'Slash menu for blocks']]],
  ['On a note card', [['Grip handle', 'Drag to reorder, or onto the bin, archive or a notebook'], ['Swipe left', 'Archive'], ['Swipe right', 'Pin']]],
];

/** Press ? (or use Settings) for a cheat sheet. Ignored while typing in a field. */
export function ShortcutsSheet() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== '?' || e.ctrlKey || e.metaKey || el.matches('input, textarea, select, [contenteditable=true]')) return;
      e.preventDefault(); setOpen((o) => !o);
    };
    const show = () => setOpen(true);
    window.addEventListener('keydown', key);
    window.addEventListener(OPEN_SHORTCUTS, show);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener(OPEN_SHORTCUTS, show); };
  }, []);
  if (!open) return null;
  return (
    <Modal title="Keyboard shortcuts" onClose={() => setOpen(false)}>
      <div className="space-y-4 text-sm">
        {GROUPS.map(([name, rows]) => (
          <section key={name}>
            <h3 className="mb-1 text-xs font-semibold text-muted">{name}</h3>
            <dl className="divide-y divide-line">
              {rows.map(([k, d]) => (
                <div key={k} className="flex items-center justify-between gap-3 py-1.5">
                  <dt className="text-muted">{d}</dt>
                  <dd><kbd className="rounded-md border border-line bg-paper px-2 py-0.5 text-xs font-semibold">{k}</kbd></dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
