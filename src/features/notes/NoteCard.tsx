import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { m, useReducedMotion } from 'framer-motion';
import type { Note } from '../../db/types';
import { noteTint } from '../../components/ui';
import { splitMatches } from '../../lib/text';
import { format } from 'date-fns';
import { useAttachmentUrl } from '../media/useAttachmentUrl';
import { getTemplate } from '../templates/store';
import { formatINR } from '../../lib/format';
import { Archive, Bell, CheckSquare, GripVertical, Lock, MoreHorizontal, Pin, RotateCw, Square, Trash2 } from 'lucide-react';
import { haptic } from '../../lib/haptics';
import { useDrag } from './dragDrop';
import { COVERS, GRADS, MOOD_EMOJI, TAPES } from './tape';
import { loadHandFonts } from '../../lib/fonts';
import { wasRestored } from '../../lib/restored';
import { setOpenFrom } from '../../lib/openFrom';
import { TRASH_DAYS } from '../../db/queries';
import { tagColor } from '../../lib/tagColor';

function Hl({ text, q }: { text: string; q: string }) {
  return <>{splitMatches(text, q).map((p, i) => (p.hit ? <mark key={i} className="hit">{p.s}</mark> : p.s))}</>;
}

interface Props {
  note: Note; index: number; query: string; selecting: boolean; selected: boolean;
  sortable: boolean; compact?: boolean;
  onOpen: (n: Note) => void; onToggleSelect: (id: string) => void;
  onSwipeDelete?: (n: Note) => void;
  onSwipe?: (n: Note) => void; onSwipePin?: (n: Note) => void; onMenu?: (n: Note, el: HTMLElement) => void;
}

/** Cards that have already appeared once. When a delete or reorder moves a card to another column it remounts, and it must not fade in again. */
const SEEN = new Set<string>();

export function NoteCard(p: Props) {
  const { note: n } = p;
  const reduce = useReducedMotion();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: n.id, disabled: !p.sortable || p.selecting,
  });
  useEffect(() => { SEEN.add(n.id); }, [n.id]);
  const [pinPop, setPinPop] = useState(false);
  const wasPinned = useRef(n.pinned);
  useEffect(() => {
    if (!wasPinned.current && n.pinned) { setPinPop(true); const t = window.setTimeout(() => setPinPop(false), 650); wasPinned.current = n.pinned; return () => window.clearTimeout(t); }
    wasPinned.current = n.pinned;
  }, [n.pinned]);
  const [settle, setSettle] = useState(false);
  const wasDragging = useRef(false);
  useEffect(() => {
    if (wasDragging.current && !isDragging) { setSettle(true); const t = window.setTimeout(() => setSettle(false), 380); return () => window.clearTimeout(t); }
    wasDragging.current = isDragging;
  }, [isDragging]);
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; swiping: boolean } | null>(null);
  const passed = useRef(false);
  const [held, setHeld] = useState(false);
  const lifted = useDrag((s) => s.liftId === n.id);
  const holdTimer = useRef<number>();
  const [peek, setPeek] = useState<{ x: number; y: number } | null>(null);
  const peekTimer = useRef<number>();
  const longPress = useRef<number>();
  const thumb = useAttachmentUrl(n.locked ? undefined : n.attachmentIds[0]);
  const [flips, setFlips] = useState(0); // each tap on the curl flips once
  const flipped = flips % 2 === 1;
  useEffect(() => { if (n.font === 'neat' || n.font === 'messy' || n.font === 'marker') loadHandFonts(); }, [n.font]);
  const coverStyle: CSSProperties | undefined = n.locked || !n.cover ? undefined
    : n.cover === 'photo' ? (thumb ? { backgroundImage: `url(${thumb})` } : undefined)
    : { background: COVERS[Number(n.cover.slice(1))] ?? COVERS[0] };

  // Press, then pull straight down to delete (lists without drag-to-reorder). A native, non-passive listener
  // is needed so the page does not scroll while the card follows the finger.
  const cardRef = useRef<HTMLElement>(null);
  const [dy, setDy] = useState(0);
  const [armedUi, setArmedUi] = useState(false); // ready to pull: shows the ring
  const pull = useRef({ armed: false, y0: 0, x0: 0, timer: 0, dy: 0 });
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !p.onSwipeDelete || p.selecting) return;
    const q = pull.current;
    const down = (e: TouchEvent) => { q.armed = false; q.dy = 0; q.y0 = e.touches[0].clientY; q.x0 = e.touches[0].clientX; window.clearTimeout(q.timer); q.timer = window.setTimeout(() => { q.armed = true; haptic(10); setArmedUi(true); }, 150); };
    const move = (e: TouchEvent) => {
      const my = e.touches[0].clientY - q.y0, mx = e.touches[0].clientX - q.x0;
      if (!q.armed) { if (Math.abs(my) > 10 || Math.abs(mx) > 10) window.clearTimeout(q.timer); return; }
      if (my <= 0 || Math.abs(mx) > my) return;
      e.preventDefault();
      q.dy = my; setDy(my);
    };
    const up = () => {
      window.clearTimeout(q.timer);
      const go = q.armed && q.dy > 110;
      q.armed = false; q.dy = 0; setDy(0); setArmedUi(false);
      if (go && !document.querySelector(`article[data-note-id="${n.id}"][data-crumple]`)) p.onSwipeDelete?.(n);
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
    return () => { window.clearTimeout(q.timer); el.removeEventListener('touchstart', down); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', up); el.removeEventListener('touchcancel', up); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.onSwipeDelete, p.sortable, p.selecting, n]);

  const tilt =((n.id.charCodeAt(0) + n.id.charCodeAt(n.id.length - 1)) % 5 - 2) * 0.7;
  // The peel-and-slap plays once, when this note first appears. A remount into another column must not replay it.
  const [fresh, setFresh] = useState(() => Date.now() - n.createdAt < 2500 && !SEEN.has(n.id));
  // Drop the class once the peel is over, or the settle animation ending would restart it and fade the card.
  useEffect(() => { if (!fresh) return; const t = window.setTimeout(() => setFresh(false), 700); return () => window.clearTimeout(t); }, [fresh]);
  const [restoredNow] = useState(() => wasRestored(n.id));
  const left = n.deletedAt === undefined ? 0 : Math.max(0, Math.ceil(TRASH_DAYS - (Date.now() - n.deletedAt) / 864e5));
  const age = n.deletedAt === undefined ? 0 : 1 - left / TRASH_DAYS; // 0 fresh, 1 about to go
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform), transition,
    zIndex: isDragging ? 20 : undefined, touchAction: 'pan-y',
  };

  // Swipe sideways to archive. Vertical moves scroll; a still finger long-presses.
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY, swiping: false };
    if (p.sortable) holdTimer.current = window.setTimeout(() => { setHeld(true); haptic(10); }, 280);
    if (!p.sortable) { const el = e.currentTarget as HTMLElement; longPress.current = window.setTimeout(() => { haptic(12); if (p.onMenu) p.onMenu(n, el); else p.onToggleSelect(n.id); }, 450); }
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = start.current; if (!s || (!p.onSwipe && !p.onSwipePin) || p.selecting) return;
    const t = e.touches[0];
    const mx = t.clientX - s.x, my = t.clientY - s.y;
    if (Math.abs(mx) > 8 || Math.abs(my) > 8) { clearTimeout(longPress.current); if (!held) clearTimeout(holdTimer.current); }
    if (!s.swiping && Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) s.swiping = true;
    if (s.swiping) {
      const ok = mx < 0 ? !!p.onSwipe : !!p.onSwipePin;
      const v = ok ? mx : mx / 4;
      setDx(v);
      const over = Math.abs(v) > 90;
      if (over && !passed.current) haptic(12);
      passed.current = over;
    }
  };
  const onTouchEnd = () => {
    clearTimeout(longPress.current); clearTimeout(holdTimer.current); setHeld(false);
    if (start.current?.swiping && Math.abs(dx) > 90) (dx < 0 ? p.onSwipe : p.onSwipePin)?.(n);
    setDx(0); start.current = null; passed.current = false;
  };

  const tpl = n.templateId && !n.locked ? getTemplate(n.templateId) : undefined;
  const lines = (tpl?.schema ?? []).slice(0, 6).flatMap((f) => {
    const v = n.fields?.[f.id];
    if (v === undefined || v === '' || !['text', 'number', 'date', 'dropdown'].includes(f.type)) return [];
    const shown = f.type === 'number' ? (f.unit === '₹' ? formatINR(Number(v)) : `${v}${f.unit ? ' ' + f.unit : ''}`)
      : f.type === 'date' ? format(new Date(String(v) + 'T00:00:00'), 'd MMM yyyy') : String(v);
    return [`${f.label}: ${shown}`];
  }).slice(0, 3);
  const items = n.items ?? [];
  const preview = n.text.slice(0, 220);
  const emptyCard = !n.title && !preview && !items.length && !thumb && !n.locked && !lines.length;

  return (
    <div ref={setNodeRef} style={style} className="relative" {...(p.sortable && !p.selecting ? { onMouseDown: listeners?.onMouseDown as React.MouseEventHandler | undefined } : attributes)}>
      {dx !== 0 && (
        <div aria-hidden className={`absolute inset-x-0 bottom-3 top-0 flex items-center rounded-2xl px-5 text-onaccent ${dx < 0 ? 'justify-end' : 'justify-start'}`}
          style={{ background: 'var(--accent)', opacity: Math.min(1, Math.abs(dx) / 90) }}>
          {dx < 0 ? <Archive size={22} style={{ transform: `scale(${Math.abs(dx) > 90 ? 1.25 : 1})`, transition: 'transform .15s' }} /> : <Pin size={22} style={{ transform: `scale(${dx > 90 ? 1.25 : 1})`, transition: 'transform .15s' }} />}
        </div>
      )}
      {dy > 0 && (
        <div aria-hidden className="absolute inset-x-0 bottom-3 top-0 flex items-end justify-center rounded-2xl pb-3 text-white" style={{ background: '#e5484d', opacity: Math.min(1, dy / 110) }}>
          <Trash2 size={22} style={{ transform: `scale(${dy > 110 ? 1.3 : 1})`, transition: 'transform .15s' }} />
        </div>
      )}
      {p.sortable && !p.selecting && (
        <button type="button" ref={setActivatorNodeRef} aria-label="Drag to reorder" title="Drag to reorder" {...attributes} {...listeners}
          onClick={(e) => e.stopPropagation()} style={{ touchAction: 'none' }}
          className="drag-grip absolute left-1 top-1 z-10 grid h-7 w-7 cursor-grab place-items-center rounded-full bg-card/80 text-muted shadow-sm active:cursor-grabbing"><GripVertical size={16} aria-hidden /></button>
      )}
      <m.article ref={cardRef} layout={reduce || dx || dy || isDragging ? false : 'position'}
        initial={reduce || SEEN.has(n.id) ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: dy, x: dx, scale: dy ? Math.max(0.8, 1 - dy / 700) : isDragging || lifted ? 1.04 : 1, rotate: isDragging ? 1.2 : 0 }}
        whileHover={reduce || p.selecting ? undefined : { y: -2 }}
        whileTap={reduce ? undefined : { scale: 0.97 }}
        transition={{ delay: reduce || dx ? 0 : Math.min(p.index, 9) * 0.035, duration: dx ? 0 : 0.25 }}
        style={{ ...noteTint(n), ...(n.grad !== undefined && !n.locked && GRADS[n.grad] ? { backgroundImage: GRADS[n.grad][1] } : null), '--i': Math.min(p.index, 8), '--tilt': tilt, '--age': age, '--tape': n.tape ? TAPES[n.tape]?.[1] : undefined, opacity: isDragging ? 0.9 : undefined } as CSSProperties}
        className={`relative mb-3 cursor-pointer select-none rounded-2xl border border-line p-3 f-${n.font} ${
          isDragging || lifted ? 'shadow-2xl' : 'shadow-sm'} transition-[box-shadow,transform] duration-200 ${p.selected ? 'ring-2 ring-accent' : ''} ${held || armedUi ? 'holding' : ''} ${fresh ? 'stick-in' : ''} ${restoredNow ? 'unfold-in' : ''}`}
        data-pinpop={pinPop ? '' : undefined} data-settle={settle ? '' : undefined} data-lifted={isDragging || lifted ? '' : undefined} data-note-id={n.id} data-trash={n.deletedAt !== undefined ? (left <= 3 ? 'last' : '') : undefined} data-paper={n.paper !== 'plain' && n.paper !== 'ruled' ? n.paper : undefined} data-frame={n.frame} data-extra={(n.stamp || n.mood !== undefined) && !p.compact ? '' : undefined} data-flipped={flipped ? '' : undefined} data-size={n.size && !p.compact ? n.size : undefined}
        onClick={(e) => { if (p.selecting) { p.onToggleSelect(n.id); return; } setOpenFrom(e.currentTarget.getBoundingClientRect()); p.onOpen(n); }}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
        onMouseEnter={(e) => { if (!matchMedia('(hover: hover)').matches || p.compact || p.selecting || n.locked || n.text.length < 120) return; const r = e.currentTarget.getBoundingClientRect(); peekTimer.current = window.setTimeout(() => setPeek({ x: Math.min(r.right + 8, window.innerWidth - 320), y: Math.max(8, Math.min(r.top, window.innerHeight - 280)) }), 700); }}
        onMouseLeave={() => { clearTimeout(peekTimer.current); setPeek(null); }}
        onContextMenu={(e) => { e.preventDefault(); if (p.selecting) return; if (p.onMenu) { haptic(12); p.onMenu(n, e.currentTarget); } else if (!p.sortable) p.onToggleSelect(n.id); }}
      >
        {p.selecting && (
          <span aria-hidden className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border text-xs ${
            p.selected ? 'tick-pop border-accent bg-accent text-onaccent' : 'border-line'}`}>{p.selected ? '✓' : ''}</span>
        )}
        {(n.paper === 'crumple' || n.paper === 'grid' || n.paper === 'dotted') && <span aria-hidden className="paper-fx" />}
        {n.frame === 'squiggle' && <span aria-hidden className="frame-squig" />}
        {n.frame === 'corners' && <><span aria-hidden className="frame-corner" style={{ right: 8, top: 14 }}>⭐</span><span aria-hidden className="frame-corner" style={{ left: 8, bottom: 6 }}>💗</span></>}
        {coverStyle && !p.compact && <div aria-hidden className="card-cover" style={coverStyle} />}
        {n.pinned && !p.selecting && <><Pin aria-label="Pinned" size={14} className="pin-icon absolute right-2.5 top-2.5 rotate-45 text-accent" /><span aria-hidden className="pushpin" /></>}
        {!!n.stickers?.length && <span aria-hidden className="stickers">{n.stickers.slice(0, 3).map((s, i) => <span key={s} style={{ rotate: `${(i - 1) * 9}deg` }}>{s}</span>)}</span>}
        <div key={flips} className={flips ? 'flip-in' : undefined}>
        {flipped && n.back ? <p className="whitespace-pre-line break-words text-base">{n.back}</p> : <>
        {tpl && !p.compact && <span className="badge mb-1.5">{tpl.name}</span>}
        {thumb && n.cover !== 'photo' && <img src={thumb} alt="" loading="lazy" className="mb-2 max-h-40 w-full rounded-lg object-cover" />}
        {n.title && <h3 className={`mb-1 pr-5 text-base font-semibold leading-snug ${n.titleFx ? `fx-${n.titleFx}` : ''}`}>{n.emoji && !n.locked && <span aria-hidden className="mr-1">{n.emoji}</span>}<Hl text={n.title} q={p.query} /></h3>}
        {n.locked ? (
          <p className="flex items-center gap-1.5 text-sm text-muted"><span className="lock-snap"><Lock size={14} aria-hidden /></span>Locked note<span aria-hidden className="private-label">private</span></p>
        ) : items.length ? (
          <>
          <ul className="space-y-0.5 text-sm">
            {items.slice(0, p.compact ? 3 : 6).map((i) => (
              <li key={i.id} className={i.done ? 'text-muted line-through' : ''}>
                <span className="mr-1.5 inline-block align-[-2px]" aria-label={i.done ? 'Done' : 'Open'}>{i.done ? <CheckSquare size={14} aria-hidden /> : <Square size={14} aria-hidden />}</span><Hl text={i.text} q={p.query} />
              </li>
            ))}
            {items.length > 6 && <li className="text-muted">+{items.length - 6} more</li>}
          </ul>
          {!p.compact && items.length > 1 && (
            <div className="mt-2" role="progressbar" aria-label="Checklist progress" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={items.filter((i) => i.done).length}>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${(items.filter((i) => i.done).length / items.length) * 100}%` }} /></div>
            </div>
          )}
          </>
        ) : (
          preview && <p className="whitespace-pre-line break-words text-sm text-ink/80"><Hl text={p.compact ? preview.slice(0, 80) : preview} q={p.query} /></p>
        )}
        {emptyCard && <p className="text-sm italic text-muted">Empty note</p>}
        {lines.length > 0 && !p.compact && <ul className="mt-1 space-y-0.5 text-xs text-ink/70">{lines.map((l) => <li key={l} className="truncate">{l}</li>)}</ul>}
        {n.remindAt && !n.remindFired && !p.compact && (
          <p className="mt-2 flex items-center gap-1 text-xs font-medium"><Bell size={12} aria-hidden />{format(n.remindAt, 'd MMM, h:mm a')}</p>
        )}
        {n.tags.length > 0 && !p.compact && (
          <div className="mt-2 flex flex-wrap gap-1">
            {n.tags.map((t) => <span key={t} className="badge tag-dot" style={{ '--tag': tagColor(t) } as CSSProperties}>#{t}</span>)}
          </div>
        )}
        </>}
        </div>
        {n.stamp && !p.compact && <span aria-hidden className={`ink-stamp ${n.stamp} ${fresh || Date.now() - n.updatedAt < 2500 ? 'hit' : ''}`}>{n.stamp.toUpperCase()}</span>}
        {n.mood !== undefined && !p.compact && <span aria-hidden className="mood-dot">{MOOD_EMOJI[n.mood]}</span>}
        {n.back && !p.compact && !p.selecting && (
          <button type="button" aria-label={flipped ? 'Flip to front' : 'Flip note'} className="flip-btn" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); setFlips((f) => f + 1); haptic(8); }}><RotateCw size={15} aria-hidden /></button>
        )}
        {n.deletedAt !== undefined && !p.compact && (
          <span className="trash-left" aria-label={`${left} days left in trash`}>
            <span className="trash-left-bar" style={{ width: `${(left / TRASH_DAYS) * 100}%` }} />
            <span className="trash-left-text">{left <= 0 ? 'goes today' : `${left} day${left === 1 ? '' : 's'} left`}</span>
          </span>
        )}
        {!p.compact && <p className="stamp" aria-hidden>{format(n.updatedAt, 'EEE d MMM').toLowerCase()}</p>}
        {p.onMenu && !p.selecting && (
          <button type="button" aria-label="Note actions"
            className="tap absolute bottom-0 right-0 text-muted"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); p.onMenu?.(n, e.currentTarget); }}><MoreHorizontal size={18} aria-hidden /></button>
        )}
      </m.article>
      {peek && (
        <div aria-hidden className="pop soft-card pointer-events-none fixed z-[60] max-h-64 w-72 overflow-hidden p-3 text-sm shadow-2xl" style={{ left: peek.x, top: peek.y, ...noteTint(n) }}>
          {n.title && <p className="mb-1 font-semibold">{n.title}</p>}
          <p className="whitespace-pre-line break-words">{n.text.slice(0, 600)}</p>
        </div>
      )}
    </div>
  );
}


