import { useEffect, useRef, useState } from 'react';
import { IconButton } from '../../components/ui';

const PENS = [3, 7, 14];
const INKS = ['#3b3026', '#c0392b', '#2e86c1', '#27ae60', '#e67e22', '#8e44ad'];
type Stroke = { color: string; size: number; erase: boolean; pts: [number, number][] };

/** Drawing canvas. Saves as PNG on a paper-colored background so it reads in dark mode. */
export default function SketchPad({ onSave, onClose }: { onSave: (blob: Blob, w: number, h: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const cur = useRef<Stroke | null>(null);
  const [pen, setPen] = useState(1);
  const [ink, setInk] = useState(0);
  const [erase, setErase] = useState(false);
  const [count, setCount] = useState(0);

  const redraw = () => {
    const c = ref.current!, ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const s of [...strokes.current, ...(cur.current ? [cur.current] : [])]) {
      ctx.strokeStyle = s.erase ? '#fffdf6' : s.color;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = s.size;
      ctx.beginPath();
      s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (s.pts.length === 1) { ctx.arc(s.pts[0][0], s.pts[0][1], s.size / 2, 0, Math.PI * 2); ctx.fill(); } else ctx.stroke();
    }
  };

  useEffect(() => {
    const c = ref.current!;
    const box = c.getBoundingClientRect();
    c.width = Math.round(box.width); c.height = Math.round(box.height);
    redraw();
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const down = (e: React.PointerEvent) => {
    ref.current!.setPointerCapture(e.pointerId);
    cur.current = { color: INKS[ink], size: erase ? PENS[pen] * 2.5 : PENS[pen], erase, pts: [pos(e)] };
    redraw();
  };
  const move = (e: React.PointerEvent) => { if (cur.current) { cur.current.pts.push(pos(e)); redraw(); } };
  const up = () => {
    if (!cur.current) return;
    strokes.current.push(cur.current); cur.current = null;
    setCount(strokes.current.length); redraw();
  };
  const undo = () => { strokes.current.pop(); setCount(strokes.current.length); redraw(); };
  const save = () => {
    const c = ref.current!;
    c.toBlob((b) => b && onSave(b, c.width, c.height), 'image/png');
  };

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-bg" role="dialog" aria-label="Sketch pad">
      <div className="flex items-center gap-1 overflow-x-auto px-2 pt-[env(safe-area-inset-top)]">
        <IconButton label="Cancel sketch" onClick={onClose}>✕</IconButton>
        {PENS.map((p, i) => (
          <button key={p} aria-label={`Pen size ${i + 1}`} aria-pressed={pen === i} onClick={() => setPen(i)} className={`tap ${pen === i ? 'bg-accent/20' : ''}`}>
            <span className="rounded-full bg-ink" style={{ width: p + 4, height: p + 4 }} />
          </button>
        ))}
        {INKS.map((c, i) => (
          <button key={c} aria-label={`Ink ${i + 1}`} aria-pressed={!erase && ink === i} onClick={() => { setInk(i); setErase(false); }}
            className={`h-8 w-8 shrink-0 rounded-full border-2 ${!erase && ink === i ? 'border-accent' : 'border-line'}`} style={{ background: c }} />
        ))}
        <IconButton label="Eraser" active={erase} onClick={() => setErase(!erase)}>⌫</IconButton>
        <IconButton label="Undo stroke" disabled={!count} onClick={undo}>↶</IconButton>
        <button onClick={save} disabled={!count} className="ml-auto rounded-lg bg-accent px-4 py-2 text-sm text-onaccent disabled:opacity-40">Save</button>
      </div>
      <canvas ref={ref} className="m-2 flex-1 touch-none rounded-xl border border-line"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    </div>
  );
}
