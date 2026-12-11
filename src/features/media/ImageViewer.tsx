import { useEffect, useRef, useState } from 'react';
import { askConfirm } from '../../components/Alert';
import { Trash2 } from 'lucide-react';
import { IconButton } from '../../components/ui';
import { useAttachmentUrl } from './useAttachmentUrl';

/** Full-screen viewer: pinch or wheel to zoom, drag to pan when zoomed, double-tap to reset. */
export function ImageViewer({ ids, start, onClose, onDelete }: {
  ids: string[]; start: number; onClose: () => void; onDelete: (id: string) => void;
}) {
  const [i, setI] = useState(Math.min(start, ids.length - 1));
  const id = ids[i];
  const url = useAttachmentUrl(id);
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const last = useRef({ dist: 0, tap: 0 });

  useEffect(() => setT({ s: 1, x: 0, y: 0 }), [i]);
  useEffect(() => { if (!ids.length) onClose(); }, [ids.length, onClose]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, ids.length - 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [ids.length, onClose]);

  const clamp = (s: number) => Math.min(5, Math.max(1, s));
  const down = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    last.current.dist = 0;
    if (pts.current.size === 1) {
      const now = Date.now();
      if (now - last.current.tap < 300) setT({ s: 1, x: 0, y: 0 });
      last.current.tap = now;
    }
  };
  const move = (e: React.PointerEvent) => {
    const p = pts.current.get(e.pointerId);
    if (!p) return;
    const prev = { ...p };
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (last.current.dist) setT((c) => ({ ...c, s: clamp((c.s * dist) / last.current.dist) }));
      last.current.dist = dist;
    } else if (pts.current.size === 1 && t.s > 1) {
      setT((c) => ({ ...c, x: c.x + e.clientX - prev.x, y: c.y + e.clientY - prev.y }));
    }
  };
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); last.current.dist = 0; if (t.s === 1) setT((c) => ({ ...c, x: 0, y: 0 })); };

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-black/95 text-white" role="dialog" aria-label="Image viewer">
      <div className="flex items-center justify-between px-2 pt-[env(safe-area-inset-top)]">
        <IconButton label="Close viewer" onClick={onClose}>✕</IconButton>
        <span className="text-sm">{i + 1} / {ids.length}</span>
        <IconButton label="Delete image" onClick={() => { void askConfirm('Delete this image?', { ok: 'Delete' }).then((ok) => { if (ok) { onDelete(id); setI((n) => Math.max(0, Math.min(n, ids.length - 2))); } }); }}><Trash2 size={16} strokeWidth={1.5} aria-hidden /></IconButton>
      </div>
      <div className="relative flex flex-1 touch-none items-center justify-center overflow-hidden"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onWheel={(e) => setT((c) => ({ ...c, s: clamp(c.s - e.deltaY / 400) }))}>
        {url && <img src={url} alt="Attachment" draggable={false} className="max-h-full max-w-full select-none"
          style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})` }} />}
        {i > 0 && <button aria-label="Previous image" className="tap absolute left-1 bg-black/40 text-2xl" onPointerDown={(e) => e.stopPropagation()} onClick={() => setI(i - 1)}>‹</button>}
        {i < ids.length - 1 && <button aria-label="Next image" className="tap absolute right-1 bg-black/40 text-2xl" onPointerDown={(e) => e.stopPropagation()} onClick={() => setI(i + 1)}>›</button>}
      </div>
    </div>
  );
}
