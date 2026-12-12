import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useSwipeClose } from '../lib/swipeClose';

export interface SheetAction { label: string; run: () => void; destructive?: boolean }

/** iOS-style action sheet: rounded groups rising from the bottom, with a separate Cancel. */
export function ActionSheet({ title, actions, onClose }: { title?: string; actions: SheetAction[]; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  const swipe = useSwipeClose(onClose);
  return createPortal(
    <div className="backdrop-in fixed inset-0 z-[96] flex items-end justify-center bg-black/40 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]" onClick={onClose}>
      <div role="dialog" aria-label={title ?? 'Actions'} aria-modal="true" onClick={(e) => e.stopPropagation()} className="sheet-rise w-full max-w-md touch-pan-x space-y-2" {...swipe}>
        <div className="overflow-hidden rounded-2xl bg-card text-center">
          {title && <p className="border-b border-line px-4 py-2.5 text-xs font-medium text-muted">{title}</p>}
          {actions.map((a, i) => (
            <button key={a.label} className={`press block w-full py-3.5 text-[17px] ${i ? 'border-t border-line' : ''} ${a.destructive ? 'text-[#e5484d]' : 'text-accent'}`}
              onClick={() => { onClose(); a.run(); }}>{a.label}</button>
          ))}
        </div>
        <button className="press block w-full rounded-2xl bg-card py-3.5 text-[17px] font-semibold text-accent" onClick={onClose}>Cancel</button>
      </div>
    </div>, document.body);
}
