import { useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { noteTint } from '../../components/ui';
import { useUI } from '../../app/store';
import { loadHandFonts } from '../../lib/fonts';

const W = 150, H = 100, GAP = 24;
const MAX = 80;
const linkIds = (html: string) => [...html.matchAll(/data-note-id="([^"]+)"/g)].map((m) => m[1]);

/** Notes without a saved place are laid out in rows, so a fresh board is tidy. */
export function autoPos(i: number, cols = 4): { x: number; y: number } {
  return { x: GAP + (i % cols) * (W + GAP), y: GAP + Math.floor(i / cols) * (H + GAP + 20) };
}

/** Free board: drag notes anywhere. Red string joins notes that link to each other with [[ ]]. */
export function WhiteboardScreen() {
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().filter((n) => !n.deletedAt && !n.archived && !n.locked).limit(MAX).toArray(), []);
  const open = useUI((s) => s.openEditor);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const start = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  loadHandFonts();

  const pos = useMemo(() => {
    const m: Record<string, { x: number; y: number }> = {};
    (notes ?? []).forEach((n, i) => { m[n.id] = n.pos ?? autoPos(i); });
    return m;
  }, [notes]);
  const at = (n: Note) => (drag?.id === n.id ? drag : pos[n.id]);
  const size = useMemo(() => {
    const all = Object.values(pos);
    return { w: Math.max(900, ...all.map((p) => p.x + W + GAP)), h: Math.max(640, ...all.map((p) => p.y + H + GAP)) };
  }, [pos]);
  const strings = useMemo(() => {
    const ids = new Set((notes ?? []).map((n) => n.id));
    const out: [string, string][] = [];
    for (const n of notes ?? []) for (const to of new Set(linkIds(n.html))) if (ids.has(to) && to !== n.id) out.push([n.id, to]);
    return out;
  }, [notes]);

  const down = (n: Note) => (e: RPE) => {
    const p = at(n);
    start.current = { dx: e.clientX - p.x, dy: e.clientY - p.y, sx: e.clientX, sy: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ id: n.id, ...p });
  };
  const move = (n: Note) => (e: RPE) => {
    const s = start.current; if (!s || drag?.id !== n.id) return;
    if (Math.abs(e.clientX - s.sx) + Math.abs(e.clientY - s.sy) > 5) s.moved = true;
    setDrag({ id: n.id, x: Math.max(0, e.clientX - s.dx), y: Math.max(0, e.clientY - s.dy) });
  };
  const up = (n: Note) => () => {
    const s = start.current; start.current = null;
    if (!s || !drag) return;
    if (s.moved) void db.notes.update(n.id, { pos: { x: Math.round(drag.x), y: Math.round(drag.y) } }); // no updatedAt bump: moving is not editing
    else open(n.id);
    setDrag(null);
  };

  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-1 text-xl font-semibold">Whiteboard</h1>
      <p className="mb-3 text-sm text-muted">Drag notes anywhere. Tap one to open it. Type [[ in a note to link another, and a string joins them.</p>
      {notes && notes.length === 0 ? <p className="text-sm text-muted">No notes yet.</p> : (
        <div className="overflow-auto rounded-3xl" style={{ maxHeight: '70dvh' }}>
          <div className="wb" style={{ width: size.w, height: size.h }}>
            <svg className="pointer-events-none absolute inset-0" width={size.w} height={size.h} aria-hidden>
              {strings.map(([a, b]) => {
                const pa = notes!.find((n) => n.id === a)!, pb = notes!.find((n) => n.id === b)!, A = at(pa), B = at(pb);
                const x1 = A.x + W / 2, y1 = A.y + 4, x2 = B.x + W / 2, y2 = B.y + 4;
                return <path key={a + b} d={`M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.max(y1, y2) + 60} ${x2} ${y2}`} fill="none" stroke="#d62828" strokeWidth="2.5" strokeLinecap="round" />;
              })}
            </svg>
            {notes?.map((n) => {
              const p = at(n);
              return (
                <div key={n.id} role="button" tabIndex={0} aria-label={n.title || n.text.slice(0, 30) || 'Untitled note'} data-wb={n.id}
                  className={`wb-note f-${n.font} ${drag?.id === n.id ? 'drag' : ''}`} style={{ left: p.x, top: p.y, ...noteTint(n) }}
                  onPointerDown={down(n)} onPointerMove={move(n)} onPointerUp={up(n)} onKeyDown={(e) => e.key === 'Enter' && open(n.id)}>
                  <i className="pin" aria-hidden />
                  <b className="block truncate">{n.title || n.text.slice(0, 40) || 'Untitled'}</b>
                  {n.title && n.text && <span className="line-clamp-2 text-[13px] opacity-80">{n.text.slice(0, 80)}</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
