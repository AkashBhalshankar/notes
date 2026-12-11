import { useEffect, useRef, useState } from 'react';
import { useUI } from './store';

const KEYS = ['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '='];

/** Evaluate "a op b" step by step, like a pocket calculator. */
function apply(a: number, op: string, b: number): number {
  return op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : op === '÷' ? (b === 0 ? NaN : a / b) : b;
}

/**
 * A working pocket calculator that hides your notes. Three fingers on the screen (or Shift+Esc) shows it.
 * Press and hold the number display to go back. Only active when turned on in Settings.
 */
export function PanicCover() {
  const on = useUI((s) => s.panic);
  const [shown, setShown] = useState(false);
  const [disp, setDisp] = useState('0');
  const acc = useRef<{ a: number | null; op: string; fresh: boolean }>({ a: null, op: '', fresh: true });
  const hold = useRef(0);

  useEffect(() => {
    if (!on) return;
    const t = (e: TouchEvent) => { if (e.touches.length === 3) setShown(true); };
    const k = (e: KeyboardEvent) => { if (e.shiftKey && e.key === 'Escape') setShown(true); };
    addEventListener('touchstart', t, { passive: true }); addEventListener('keydown', k);
    return () => { removeEventListener('touchstart', t); removeEventListener('keydown', k); };
  }, [on]);

  if (!on || !shown) return null;
  const show = (n: number) => setDisp(Number.isFinite(n) ? String(Math.round(n * 1e9) / 1e9).slice(0, 12) : 'Error');
  const press = (key: string) => {
    const s = acc.current;
    if (/^\d$/.test(key) || key === '.') {
      const base = s.fresh || disp === '0' || disp === 'Error' ? '' : disp;
      if (key === '.' && base.includes('.')) return;
      setDisp((base || (key === '.' ? '0' : '')) + key); s.fresh = false; return;
    }
    if (key === 'C') { s.a = null; s.op = ''; s.fresh = true; setDisp('0'); return; }
    if (key === '±') { setDisp(String(-Number(disp))); return; }
    if (key === '%') { setDisp(String(Number(disp) / 100)); return; }
    const cur = Number(disp);
    const res = s.a === null || s.fresh ? (s.a === null ? cur : s.a) : apply(s.a, s.op, cur);
    s.a = key === '=' ? null : res; s.op = key === '=' ? '' : key; s.fresh = true; show(res);
  };
  const stop = () => window.clearTimeout(hold.current);
  return (
    <div className="fixed inset-0 z-[500] flex flex-col justify-end bg-black p-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-white" role="dialog" aria-label="Calculator">
      <div className="select-none px-3 pb-3 text-right text-6xl font-light tabular-nums"
        onPointerDown={() => { hold.current = window.setTimeout(() => { setShown(false); setDisp('0'); acc.current = { a: null, op: '', fresh: true }; }, 900); }}
        onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>{disp}</div>
      <div className="grid grid-cols-4 gap-2.5">
        {KEYS.map((key) => {
          const op = '÷×−+='.includes(key), top = 'C±%'.includes(key);
          return (
            <button key={key} onClick={() => press(key)}
              className={`h-16 rounded-full text-2xl ${key === '0' ? 'col-span-2 text-left pl-7' : ''} ${op ? 'bg-orange-500' : top ? 'bg-neutral-400 text-black' : 'bg-neutral-800'}`}>{key}</button>
          );
        })}
      </div>
    </div>
  );
}
