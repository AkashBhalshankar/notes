import { create } from 'zustand';
import type { DragMoveEvent } from '@dnd-kit/core';
import { Trash2 } from 'lucide-react';

export type DropTarget = { kind: 'bin' } | { kind: 'notebook'; id: string } | null;
interface DragState { id?: string; over: DropTarget; set: (p: Partial<Pick<DragState, 'id' | 'over'>>) => void }
export const useDrag = create<DragState>((set) => ({ over: null, set: (p) => set(p) }));

/** Where is the finger or mouse right now? dnd-kit gives the start event plus how far we moved. */
export function pointerOf(e: Pick<DragMoveEvent, 'activatorEvent' | 'delta'>): { x: number; y: number } | null {
  const a = e.activatorEvent as MouseEvent & TouchEvent;
  const t = a.touches?.[0] ?? a.changedTouches?.[0];
  const x = t ? t.clientX : a.clientX, y = t ? t.clientY : a.clientY;
  return typeof x === 'number' ? { x: x + e.delta.x, y: y + e.delta.y } : null;
}

/** Which drop zone is under the pointer: the bin, or a notebook in the sidebar. */
export function targetAt(pt: { x: number; y: number } | null): DropTarget {
  if (!pt) return null;
  const inside = (el: Element, pad = 0) => {
    const r = el.getBoundingClientRect();
    return pt.x >= r.left - pad && pt.x <= r.right + pad && pt.y >= r.top - pad && pt.y <= r.bottom + pad;
  };
  const bin = document.querySelector('[data-drop-bin]');
  if (bin && bin.classList.contains('bin-in') && inside(bin, 16)) return { kind: 'bin' };
  for (const el of document.querySelectorAll<HTMLElement>('[data-drop-notebook]')) if (inside(el)) return { kind: 'notebook', id: el.dataset.dropNotebook! };
  return null;
}

/** Slides up while a card is being dragged. Drop a card on it to move that note to the trash. */
export function TrashBin() {
  const { id, over } = useDrag();
  const hot = over?.kind === 'bin';
  return (
    <div aria-hidden={!id} data-drop-bin className={`bin ${id ? 'bin-in' : ''} ${hot ? 'bin-hot' : ''}`}>
      <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <g className="bin-lid"><path d="M8 13h32" /><path d="M19 13V9h10v4" /></g>
        <path d="M12 17l2.2 24h19.6L36 17" /><path d="M20 23v12M28 23v12" />
      </svg>
      <span className="text-sm font-semibold">{hot ? 'Release to delete' : 'Drop here to delete'}</span>
      <Trash2 className="hidden" aria-hidden />
    </div>
  );
}
