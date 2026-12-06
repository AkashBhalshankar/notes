import { useEffect, type ReactNode } from 'react';
import { NotebookPen } from 'lucide-react';
import { useUI } from '../app/store';

export const COLORS = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];

export function IconButton({ label, onClick, children, active, disabled, className = '' }: {
  label: string; onClick?: () => void; children: ReactNode; active?: boolean; disabled?: boolean; className?: string;
}) {
  return (
    <button
      type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      className={`tap text-lg disabled:opacity-40 ${active ? 'bg-accent/20 text-accent' : ''} ${className}`}
    >
      {children}
    </button>
  );
}

export function Chip({ children, active, onClick }: { children: ReactNode; active?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button" onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium ${active ? 'border-accent bg-accent text-onaccent shadow-sm' : 'border-line bg-card'}`}
    >
      {typeof children === 'string' ? children.replace(/^[^\p{L}\p{N}]+/u, '') : children}
    </button>
  );
}

export function EmptyState({ title, hint }: { emoji?: string; title: string; hint?: string }) {
  return (
    <div className="mx-auto mt-16 max-w-xs text-center text-muted">
      <NotebookPen size={40} strokeWidth={1.5} className="mx-auto text-muted" aria-hidden />
      <p className="mt-3 text-lg text-ink">{title}</p>
      {hint && <p className="mt-1 text-sm">{hint}</p>}
    </div>
  );
}

export function Toast() {
  const toast = useUI((s) => s.toast);
  const hide = useUI((s) => s.hideToast);
  useEffect(() => {
    if (!toast || toast.sticky) return;
    const t = setTimeout(hide, 4500);
    return () => clearTimeout(t);
  }, [toast, hide]);
  if (!toast) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4">
      <div className="flex items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-bg shadow-md">
        <span>{toast.msg}</span>
        {toast.undo && (
          <button className="font-semibold underline" onClick={() => { toast.undo?.(); hide(); }}>
            {toast.label}
          </button>
        )}
        {toast.extra?.map((x) => (
          <button key={x.label} className="rounded-lg border border-bg/40 px-2 py-0.5 text-xs" onClick={() => { x.run(); hide(); }}>{x.label}</button>
        ))}
        {toast.sticky && !toast.undo && <button aria-label="Dismiss" onClick={hide}>✕</button>}
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="max-h-[85dvh] w-full max-w-md overflow-auto rounded-t-2xl bg-card p-5 shadow-md sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <IconButton label="Close" onClick={onClose}>✕</IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}
