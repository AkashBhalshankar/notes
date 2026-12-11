import { create } from 'zustand';
import type { DragMoveEvent } from '@dnd-kit/core';
import { Archive, Pin } from 'lucide-react';

export type DropTarget = { kind: 'bin' | 'archive' | 'pin' } | { kind: 'notebook'; id: string } | null;
interface DragState { id?: string; liftId?: string; over: DropTarget; set: (p: Partial<Pick<DragState, 'id' | 'over' | 'liftId'>>) => void }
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
  for (const el of document.querySelectorAll<HTMLElement>('[data-drop-zone]')) {
    if (el.classList.contains('bin-in') && inside(el, 12)) return { kind: el.dataset.dropZone as 'bin' | 'archive' | 'pin' };
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-drop-notebook]')) if (inside(el)) return { kind: 'notebook', id: el.dataset.dropNotebook! };
  return null;
}

/** Slides up while a card is dragged: Pin, Archive and the bin. Drop a card on one to apply it. */
export function TrashBin({ pinLabel = 'Pin' }: { pinLabel?: string }) {
  const { id, over } = useDrag();
  const zone = (k: 'pin' | 'archive' | 'bin', label: string, hot: string, icon: React.ReactNode, extra = '') => {
    const on = over?.kind === k;
    return (
      <div key={k} data-drop-zone={k} data-drop-bin={k === 'bin' ? '' : undefined} className={`bin ${k === 'bin' ? 'bin-main' : 'bin-side'} ${extra} ${id ? 'bin-in' : ''} ${on ? 'bin-hot' : ''}`}
        style={{ transitionDelay: id ? (k === 'bin' ? '0ms' : '60ms') : '0ms' }}>
        {icon}<span className="text-sm font-semibold">{on ? hot : label}</span>
      </div>
    );
  };
  return (
    <div aria-hidden={!id} className="bin-row">
      {zone('pin', pinLabel, 'Release to pin', <Pin size={20} aria-hidden />)}
      {zone('bin', 'Delete', 'Release to delete', (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <g className="bin-lid"><path d="M8 13h32" /><path d="M19 13V9h10v4" /></g>
          <path d="M12 17l2.2 24h19.6L36 17" /><path d="M20 23v12M28 23v12" />
        </svg>))}
      {zone('archive', 'Archive', 'Release to archive', <Archive size={20} aria-hidden />)}
    </div>
  );
}
