import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Briefcase, X, Check, ChevronDown, Folder, House, RotateCcw } from 'lucide-react';
import { useUI } from '../app/store';
import { haptic } from '../lib/haptics';
import { useSwipeClose } from '../lib/swipeClose';

/** Background and readable text colour for a note, honouring a custom colour. */
export function noteTint(n: { color: number; customColor?: string }): { background: string; color?: string } {
  const hex = n.customColor;
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return { background: COLORS[n.color] };
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
  return { background: hex, color: light ? '#2f261d' : '#fdf8ee' };
}
export const COLORS = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];

export function IconButton({ label, onClick, children, active, disabled, className = '' }: {
  label: string; onClick?: () => void; children: ReactNode; active?: boolean; disabled?: boolean; className?: string;
}) {
  return (
    <button
      type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      className={`tap press text-lg disabled:opacity-40 ${active ? 'is-on' : ''} ${className}`}
    >
      {children}
    </button>
  );
}

export function Chip({ children, active, onClick, className = '' }: { children: ReactNode; active?: boolean; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button" onClick={onClick}
      className={`${className} shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium ${active ? 'border-accent bg-accent text-onaccent shadow-sm' : 'border-line bg-card'}`}
    >
      {typeof children === 'string' ? children.replace(/^[^\p{L}\p{N}]+/u, '') : children}
    </button>
  );
}

/** A1Notes name with a tilted pink 1. */
export function Wordmark() {
  return <span className="wordmark" aria-label="A1Notes">A<b aria-hidden>1</b>Notes</span>;
}

export type EmptyKind = 'notes' | 'trash' | 'archive' | 'search';
const ART: Record<EmptyKind, ReactNode> = {
  notes: (<>
    <g transform="rotate(-9 44 46)"><path d="M18 18h52v50H18z" fill="var(--c4)" /><rect x="32" y="12" width="22" height="8" rx="1" fill="#ff8ccd" opacity=".85" /></g>
    <g transform="rotate(7 76 44)"><path d="M52 14h50v44l-12 14H52z" fill="var(--c0)" stroke="rgba(0,0,0,.06)" /><path d="M102 58l-12 14V62q0-4 4-4z" fill="rgba(0,0,0,.14)" /><rect x="66" y="8" width="22" height="8" rx="1" fill="#7fd0ff" opacity=".85" /><path d="M62 32h30M62 42h30M62 52h16" stroke="var(--ink)" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" /></g>
    <circle cx="96" cy="72" r="13" fill="var(--accent)" /><path d="M96 65v14M89 72h14" stroke="var(--on-accent)" strokeWidth="2.5" strokeLinecap="round" />
  </>),
  trash: (<>
    <rect className="art-paper" style={{ animationDelay: '0.5s' }} x="50" y="-6" width="12" height="15" rx="2" fill="var(--card)" stroke="var(--line)" />
    <rect className="art-paper" style={{ animationDelay: '0.8s' }} x="66" y="-6" width="11" height="14" rx="2" fill="var(--card)" stroke="var(--line)" />
    <rect className="art-paper" style={{ animationDelay: '1.1s' }} x="42" y="-6" width="10" height="13" rx="2" fill="var(--card)" stroke="var(--line)" />
    <path d="M38 30l4 46h36l4-46" fill="var(--paper)" stroke="var(--line)" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M52 38v26M60 38v26M68 38v26" stroke="var(--line)" strokeWidth="2.5" strokeLinecap="round" />
    <g className="art-lid"><path d="M32 26h56" stroke="var(--muted)" strokeWidth="3" strokeLinecap="round" /><path d="M52 26v-6h16v6" stroke="var(--muted)" strokeWidth="2.5" fill="none" strokeLinejoin="round" /></g>
    <circle className="art-spark" cx="90" cy="24" r="4" fill="var(--accent)" opacity=".6" /><circle className="art-spark" style={{ animationDelay: '1.6s' }} cx="28" cy="40" r="3" fill="var(--accent)" opacity=".4" />
  </>),
  archive: (<>
    <path d="M34 8h52v22H34z" fill="var(--c2)" transform="rotate(-4 60 20)" /><path d="M40 4h40v22H40z" fill="var(--c3)" transform="rotate(3 60 14)" />
    <rect x="24" y="22" width="72" height="18" rx="5" fill="var(--card)" stroke="var(--line)" strokeWidth="1.5" />
    <path d="M30 40h60v34a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6z" fill="var(--paper)" stroke="var(--line)" strokeWidth="1.5" />
    <rect x="48" y="50" width="24" height="8" rx="4" fill="var(--accent)" opacity=".85" />
    <g fill="var(--muted)" fontWeight="700"><text className="zzz" x="88" y="22" fontSize="12">z</text><text className="zzz" style={{ animationDelay: '0.8s' }} x="96" y="14" fontSize="9">z</text><text className="zzz" style={{ animationDelay: '1.6s' }} x="102" y="8" fontSize="7">z</text></g>
  </>),
  search: (<>
    <g transform="rotate(-8 30 30)"><path d="M14 12h34v28H14z" fill="var(--c0)" /><rect x="22" y="8" width="16" height="6" rx="1" fill="#ff8ccd" opacity=".85" /></g>
    <circle cx="54" cy="42" r="20" fill="var(--paper)" fillOpacity=".75" stroke="var(--muted)" strokeWidth="3.5" />
    <path d="M69 57l18 18" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" />
    <path d="M45 42h18" stroke="var(--line)" strokeWidth="3" strokeLinecap="round" />
  </>),
};

export function EmptyState({ title, hint, variant = 'notes' }: { emoji?: string; title: string; hint?: string; variant?: EmptyKind }) {
  return (
    <div className="mx-auto mt-16 max-w-xs text-center text-muted">
      <svg viewBox="0 0 120 90" className={`rise mx-auto h-24 w-32 overflow-visible ${variant === 'trash' ? 'trash-art' : ''}`} aria-hidden>{ART[variant]}</svg>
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
      <div key={toast.id} className={`${toast.msg.startsWith('🔔') ? 'toast-ring' : 'toast-card'} relative flex items-center gap-3 overflow-hidden rounded-2xl bg-ink px-4 py-2.5 text-sm text-bg shadow-xl`}>
        <span>{toast.msg}</span>
        {toast.undo && (
          <button className="flex items-center gap-1.5 font-semibold underline" onClick={() => { toast.undo?.(); hide(); }}>
            <RotateCcw size={13} aria-hidden className="rewind" />{toast.label}
          </button>
        )}
        {toast.extra?.map((x) => (
          <button key={x.label} className="rounded-lg border border-bg/40 px-2 py-0.5 text-xs" onClick={() => { x.run(); hide(); }}>{x.label}</button>
        ))}
        {toast.sticky && !toast.undo && <button aria-label="Dismiss" onClick={hide}>✕</button>}
        {!toast.sticky && <span aria-hidden className="toast-bar" style={{ animationDuration: '4500ms' }} />}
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
  useEffect(() => { haptic(8); }, []);
  const swipe = useSwipeClose(onClose);
  return (
    <div className="backdrop-in fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="max-h-[85dvh] w-full max-w-lg overflow-auto rounded-t-3xl bg-card p-5 shadow-xl sm:rounded-3xl" {...swipe}>
        <div aria-hidden className="grabber sm:hidden" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <IconButton label="Close" onClick={onClose}><X size={18} aria-hidden /></IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Open/closed state that survives reloads, so a hidden section stays hidden. */
export function useOpen(key: string, initial = true): [boolean, () => void] {
  const k = `open:${key}`;
  const [open, setOpen] = useState(() => { try { const v = localStorage.getItem(k); return v === null ? initial : v === '1'; } catch { return initial; } });
  const toggle = () => setOpen((o) => { try { localStorage.setItem(k, o ? '0' : '1'); } catch { /* private mode */ } return !o; });
  return [open, toggle];
}

/** Title row for a collapsible section: tap the title to hide or show; actions only show when open. */
export function SectionHead({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children?: ReactNode }) {
  return (
    <div className={`flex items-center justify-between gap-2 ${open ? 'mb-2.5' : ''}`}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="press -ml-1 flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-sm font-semibold text-ink">
        <ChevronDown size={16} className={`text-muted transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden />{title}
      </button>
      {open && children}
    </div>
  );
}

/** Line icon for a notebook, picked from its old emoji so existing notebooks keep a sensible look. */
export function NotebookIcon({ emoji, size = 14 }: { emoji?: string; size?: number }) {
  const I = emoji?.includes('💼') ? Briefcase : emoji?.includes('🏡') || emoji?.includes('🏠') ? House : Folder;
  return <I size={size} strokeWidth={1.75} aria-hidden />;
}

/** Placeholder blocks shown while a screen loads. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="space-y-3 px-3 py-4">
      <div className="skeleton h-8 w-1/3 rounded-xl" />
      <div className="skeleton h-12 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28 rounded-2xl" style={{ animationDelay: `${i * 90}ms` }} />)}</div>
    </div>
  );
}

/** Ghost note cards shown while the notes load, so the wall never flashes empty. */
export function NotesSkeleton() {
  const h = [132, 96, 164, 112, 148, 100];
  return (
    <div role="status" aria-label="Loading notes" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {h.map((x, i) => <div key={i} className="skeleton rounded-2xl" style={{ height: x, animationDelay: `${i * 90}ms` }} />)}
    </div>
  );
}

/** A number that counts up or down to its new value. Snaps when motion is reduced. */
export function AnimatedNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (from.current === value) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = value; setShown(value); return; }
    const start = performance.now(), a = from.current, dur = 350;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / dur);
      setShown(Math.round(a + (value - a) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="tabular-nums">{shown}</span>;
}

/** iOS-style segmented control with a sliding thumb. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const i = Math.max(0, options.findIndex(([k]) => k === value));
  return (
    <div role="radiogroup" aria-label={label} className="seg" style={{ '--n': options.length, '--i': i } as React.CSSProperties}>
      <span className="seg-thumb" aria-hidden />
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={k === value} onClick={() => onChange(k)} className="seg-btn">{l}</button>
      ))}
    </div>
  );
}

export interface DropOption { key: string; label: string; className?: string; preview?: ReactNode }

/** Pill that opens an animated list. Replaces the plain browser select so each choice can show a preview. */
export function DropPill({ label, value, options, onChange, icon, iconOnly }: { label: string; value: string; options: DropOption[]; onChange: (key: string) => void; icon?: ReactNode; iconOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const root = useRef<HTMLDivElement>(null);
  const toggle = () => { if (!open && root.current) { const b = root.current.getBoundingClientRect(); setPos({ top: b.bottom + 8, left: Math.max(8, Math.min(b.left, window.innerWidth - 200)) }); } setOpen(!open); };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const cur = options.find((o) => o.key === value) ?? options[0];
  return (
    <div ref={root} className="relative shrink-0">
      <button type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={toggle}
        title={iconOnly ? `${label}: ${cur?.label}` : undefined}
        className={`press flex items-center gap-1 rounded-full border bg-card text-sm font-medium transition-colors hover:border-accent ${iconOnly ? 'h-9 w-9 justify-center' : 'px-2.5 py-1.5'} ${open ? 'border-accent' : 'border-line'}`}>
        {icon}{!iconOnly && <span className={`max-w-[5.5rem] truncate ${cur?.className ?? ''}`}>{cur?.label}</span>}
        {!iconOnly && <ChevronDown size={14} aria-hidden className={`text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />}
      </button>
      {open && (
        <div role="listbox" aria-label={label} style={{ top: pos.top, left: pos.left }} className={`pop fixed z-[90] w-max min-w-[11rem] max-h-[50dvh] overflow-y-auto rounded-2xl border border-line bg-card p-1.5 shadow-xl`}>
          {options.map((o, i) => (
            <button key={o.key} type="button" role="option" aria-selected={o.key === value} onClick={() => { onChange(o.key); setOpen(false); }}
              style={{ animationDelay: `${i * 18}ms` }}
              className={`rise flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] ${o.key === value ? 'font-semibold text-accent' : ''}`}>
              {o.preview}
              <span className={`flex-1 text-base ${o.className ?? ''}`}>{o.label}</span>
              {o.key === value && <Check size={16} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
