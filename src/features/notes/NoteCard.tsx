import { useRef, useState, type CSSProperties } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { m, useReducedMotion } from 'framer-motion';
import type { Note } from '../../db/types';
import { COLORS } from '../../components/ui';
import { splitMatches } from '../../lib/text';
import { format } from 'date-fns';
import { useAttachmentUrl } from '../media/useAttachmentUrl';
import { getTemplate } from '../templates/store';
import { formatINR } from '../../lib/format';

function Hl({ text, q }: { text: string; q: string }) {
  return <>{splitMatches(text, q).map((p, i) => (p.hit ? <mark key={i} className="hit">{p.s}</mark> : p.s))}</>;
}

interface Props {
  note: Note; index: number; query: string; selecting: boolean; selected: boolean;
  sortable: boolean; compact?: boolean;
  onOpen: (n: Note) => void; onToggleSelect: (id: string) => void;
  onSwipe?: (n: Note) => void; onMenu?: (n: Note, el: HTMLElement) => void;
}

export function NoteCard(p: Props) {
  const { note: n } = p;
  const reduce = useReducedMotion();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: n.id, disabled: !p.sortable || p.selecting,
  });
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; swiping: boolean } | null>(null);
  const longPress = useRef<number>();
  const thumb = useAttachmentUrl(n.locked ? undefined : n.attachmentIds[0]);

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform), transition,
    zIndex: isDragging ? 20 : undefined, touchAction: 'pan-y',
  };

  // Swipe sideways to archive. Vertical moves scroll; a still finger long-presses.
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY, swiping: false };
    if (!p.sortable) longPress.current = window.setTimeout(() => p.onToggleSelect(n.id), 450);
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = start.current; if (!s || !p.onSwipe || p.selecting) return;
    const t = e.touches[0];
    const mx = t.clientX - s.x, my = t.clientY - s.y;
    if (Math.abs(mx) > 8 || Math.abs(my) > 8) clearTimeout(longPress.current);
    if (!s.swiping && Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) s.swiping = true;
    if (s.swiping) setDx(mx);
  };
  const onTouchEnd = () => {
    clearTimeout(longPress.current);
    if (start.current?.swiping && Math.abs(dx) > 90) p.onSwipe?.(n);
    setDx(0); start.current = null;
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
    <div ref={setNodeRef} style={style} {...attributes} {...(p.sortable && !p.selecting ? listeners : {})}>
      <m.article
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0, x: dx }}
        whileHover={reduce || p.selecting ? undefined : { y: -3, rotate: -0.4 }}
        whileTap={reduce ? undefined : { scale: 0.97 }}
        transition={{ delay: reduce || dx ? 0 : Math.min(p.index, 9) * 0.035, duration: dx ? 0 : 0.25 }}
        style={{ background: COLORS[n.color], opacity: isDragging ? 0.9 : undefined }}
        className={`relative mb-3 cursor-pointer select-none rounded-2xl border border-line p-3 f-${n.font} ${
          isDragging ? 'shadow-md' : 'shadow-sm'} ${p.selected ? 'ring-2 ring-accent' : ''}`}
        onClick={() => (p.selecting ? p.onToggleSelect(n.id) : p.onOpen(n))}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
        onContextMenu={(e) => { if (!p.sortable) { e.preventDefault(); p.onToggleSelect(n.id); } }}
      >
        {p.selecting && (
          <span aria-hidden className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border text-xs ${
            p.selected ? 'border-accent bg-accent text-onaccent' : 'border-line'}`}>{p.selected ? '✓' : ''}</span>
        )}
        {n.pinned && !p.selecting && <span aria-label="Pinned" className="absolute right-2 top-2 text-xs">📌</span>}
        {thumb && <img src={thumb} alt="" loading="lazy" className="mb-2 max-h-40 w-full rounded-lg object-cover" />}
        {n.title && <h3 className="mb-1 pr-5 text-base font-semibold leading-snug"><Hl text={n.title} q={p.query} /></h3>}
        {n.locked ? (
          <p className="text-sm text-muted">Locked note</p>
        ) : items.length ? (
          <ul className="space-y-0.5 text-sm">
            {items.slice(0, p.compact ? 3 : 6).map((i) => (
              <li key={i.id} className={i.done ? 'text-muted line-through' : ''}>
                {i.done ? '☑' : '☐'} <Hl text={i.text} q={p.query} />
              </li>
            ))}
            {items.length > 6 && <li className="text-muted">+{items.length - 6} more</li>}
          </ul>
        ) : (
          preview && <p className="whitespace-pre-line break-words text-sm text-ink/80"><Hl text={p.compact ? preview.slice(0, 80) : preview} q={p.query} /></p>
        )}
        {emptyCard && <p className="text-sm italic text-muted">Empty note</p>}
        {lines.length > 0 && !p.compact && <ul className="mt-1 space-y-0.5 text-xs text-ink/70">{lines.map((l) => <li key={l} className="truncate">{l}</li>)}</ul>}
        {n.remindAt && !n.remindFired && !p.compact && (
          <p className="mt-2 text-xs text-accent">🔔 {format(n.remindAt, 'd MMM, h:mm a')}</p>
        )}
        {n.tags.length > 0 && !p.compact && (
          <div className="mt-2 flex flex-wrap gap-1">
            {n.tags.map((t) => <span key={t} className="rounded-full bg-black/10 px-2 py-0.5 text-xs">#{t}</span>)}
          </div>
        )}
        {p.onMenu && !p.selecting && (
          <button type="button" aria-label="Note actions"
            className="tap absolute bottom-0 right-0 text-muted"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); p.onMenu?.(n, e.currentTarget); }}>⋯</button>
        )}
      </m.article>
    </div>
  );
}
