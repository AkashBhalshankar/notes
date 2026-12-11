import { useState } from 'react';
import { Sticker } from 'lucide-react';
import { MAX_STICKERS, STICKERS, TAPES } from '../tape';

/** Stickers and washi tape for a note. Opens a small panel under the options row. */
export function Decorate({ stickers, tape, onChange }: { stickers: string[]; tape: number; onChange: (p: { stickers?: string[]; tape?: number }) => void }) {
  const [open, setOpen] = useState(false);
  const toggle = (s: string) => {
    const has = stickers.includes(s);
    if (!has && stickers.length >= MAX_STICKERS) return;
    const next = has ? stickers.filter((x) => x !== s) : [...stickers, s];
    onChange({ stickers: next.length ? next : undefined });
  };
  return (
    <>
      <button type="button" aria-expanded={open} aria-label="Stickers and tape" onClick={() => setOpen(!open)}
        className={`press inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-medium ${open ? 'is-on' : ''}`}>
        <Sticker size={15} aria-hidden />Decorate
      </button>
      {open && (
        <div className="basis-full rounded-2xl border border-line bg-card p-3" role="group" aria-label="Decorate">
          <p className="mb-1.5 text-xs font-semibold text-muted">Stickers (up to {MAX_STICKERS})</p>
          <div className="flex flex-wrap gap-1.5">
            {STICKERS.map((s) => (
              <button key={s} type="button" aria-pressed={stickers.includes(s)} aria-label={`Sticker ${s}`} onClick={() => toggle(s)}
                className={`press grid h-10 w-10 place-items-center rounded-xl text-xl ${stickers.includes(s) ? 'is-on' : 'border border-line'}`}>{s}</button>
            ))}
          </div>
          <p className="mb-1.5 mt-3 text-xs font-semibold text-muted">Tape</p>
          <div className="flex flex-wrap gap-2">
            {TAPES.map(([name, css], i) => (
              <button key={name} type="button" aria-pressed={tape === i} aria-label={`${name} tape`} onClick={() => onChange({ tape: i || undefined })}
                className="press h-6 w-12 rounded-sm border border-line" style={{ background: css, boxShadow: tape === i ? '0 0 0 2px var(--card), 0 0 0 4px var(--accent)' : undefined }} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
