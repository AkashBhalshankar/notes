import { useState } from 'react';
import { Image as ImageIcon, Paintbrush, RotateCw, Type, Smile, SmilePlus, Square, Sticker, Stamp, Tag, type LucideIcon } from 'lucide-react';
import type { Note } from '../../../db/types';
import { COVERS, FRAMES, GRADS, MAX_STICKERS, SIZES, TITLE_EMOJI, TITLE_FX, MOOD_EMOJI, PACKS, STAMPS, TAPES } from '../tape';

type Deco = Pick<Note, 'stickers' | 'tape' | 'frame' | 'stamp' | 'mood' | 'cover' | 'back' | 'grad' | 'titleFx' | 'size' | 'emoji'>;
const pill = (on: boolean) => `press rounded-full border px-3 py-1 text-xs font-semibold ${on ? 'is-on border-accent' : 'border-line'}`;

/** Stickers, tape, doodle frame, stamp, mood, cover and the back side of a note. Opens a panel under the options row. */
const TABS: [string, string, LucideIcon][] = [['stickers', 'Stickers', Smile], ['tape', 'Tape', Tag], ['frame', 'Frame', Square], ['stamp', 'Stamp', Stamp], ['mood', 'Mood', SmilePlus], ['cover', 'Cover', ImageIcon], ['tint', 'Tint', Paintbrush], ['text', 'Text', Type], ['back', 'Back', RotateCw]];

export function Decorate({ open, onOpenChange, value, hasPhoto, onChange }: { open: boolean; onOpenChange: (o: boolean) => void; value: Deco; hasPhoto: boolean; onChange: (p: Partial<Note>) => void }) {
  const [tab, setTab] = useState('stickers');
  const setOpen = onOpenChange;
  const [pack, setPack] = useState(0);
  const stickers = value.stickers ?? [];
  const tape = value.tape ?? 0;
  const toggle = (s: string) => {
    const has = stickers.includes(s);
    if (!has && stickers.length >= MAX_STICKERS) return;
    const next = has ? stickers.filter((x) => x !== s) : [...stickers, s];
    onChange({ stickers: next.length ? next : undefined });
  };
  return (
    <>
      <button type="button" aria-expanded={open} aria-label="Stickers and tape" title="Decorate" onClick={() => setOpen(!open)}
        className={`press grid h-9 w-9 place-items-center rounded-full border bg-card ${open ? 'is-on border-accent' : 'border-line'}`}>
        <Sticker size={16} aria-hidden />
      </button>
      {open && (
        <div className="basis-full rounded-2xl border border-line bg-card p-3" role="group" aria-label="Decorate">
          <div className="mb-2 flex items-center gap-1" role="tablist" aria-label="Decorate options">
            {TABS.map(([k, name, Icon]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} aria-label={name} title={name} onClick={() => setTab(k)}
                className={`press grid h-9 w-9 place-items-center rounded-full ${tab === k ? 'bg-accent text-onaccent' : 'border border-line'}`}><Icon size={16} aria-hidden /></button>
            ))}
            <span className="ml-auto text-xs font-semibold text-muted">{TABS.find(([k]) => k === tab)?.[1]}</span>
          </div>
          {tab === 'stickers' && <>
            <div className="mb-1.5 flex gap-1.5 overflow-x-auto" role="tablist" aria-label="Sticker packs">
              {PACKS.map(([name], i) => <button key={name} type="button" role="tab" aria-selected={pack === i} onClick={() => setPack(i)} className={pill(pack === i)}>{name}</button>)}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PACKS[pack][1].map((s) => (
                <button key={s} type="button" aria-pressed={stickers.includes(s)} aria-label={`Sticker ${s}`} onClick={() => toggle(s)}
                  className={`press grid h-10 w-10 place-items-center rounded-xl text-xl ${stickers.includes(s) ? 'is-on' : 'border border-line'}`}>{s}</button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted">Up to {MAX_STICKERS}</p>
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const s = String(f.get('mine') ?? '').trim().slice(0, 6); if (s) { toggle(s); e.currentTarget.reset(); } }}>
              <input name="mine" aria-label="Make your own sticker" maxLength={6} placeholder="Your own: emoji or 6 letters" className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-1.5 text-sm" />
              <button type="submit" className="press rounded-full border border-line px-3 py-1 text-xs font-semibold">Add</button>
            </form>
          </>}
          {tab === 'tape' && (
            <div className="flex flex-wrap gap-2">
              {TAPES.map(([name, css], i) => (
                <button key={name} type="button" aria-pressed={tape === i} aria-label={`${name} tape`} onClick={() => onChange({ tape: i || undefined })}
                  className="press h-6 w-12 rounded-sm border border-line" style={{ background: css, boxShadow: tape === i ? '0 0 0 2px var(--card), 0 0 0 4px var(--accent)' : undefined }} />
              ))}
            </div>
          )}
          {tab === 'frame' && (
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Doodle frame">
              {FRAMES.map(([k, l]) => <button key={l} type="button" role="radio" aria-checked={(value.frame ?? '') === k} onClick={() => onChange({ frame: k || undefined })} className={pill((value.frame ?? '') === k)}>{l}</button>)}
            </div>
          )}
          {tab === 'stamp' && (
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Stamp">
              {STAMPS.map(([k, l]) => <button key={l} type="button" role="radio" aria-checked={(value.stamp ?? '') === k} onClick={() => onChange({ stamp: k || undefined })} className={pill((value.stamp ?? '') === k)}>{l}</button>)}
            </div>
          )}
          {tab === 'mood' && (
            <div className="flex gap-1.5" role="radiogroup" aria-label="Mood">
              {MOOD_EMOJI.map((e, i) => (
                <button key={e} type="button" role="radio" aria-checked={value.mood === i} aria-label={`Mood ${e}`} onClick={() => onChange({ mood: value.mood === i ? undefined : i })}
                  className={`press grid h-10 w-10 place-items-center rounded-xl text-xl ${value.mood === i ? 'is-on' : 'border border-line'}`}>{e}</button>
              ))}
            </div>
          )}
          {tab === 'cover' && (
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Cover">
              <button type="button" role="radio" aria-checked={!value.cover} onClick={() => onChange({ cover: undefined })} className={pill(!value.cover)}>None</button>
              {COVERS.map((c, i) => (
                <button key={c} type="button" role="radio" aria-checked={value.cover === `g${i}`} aria-label={`Cover ${i + 1}`} onClick={() => onChange({ cover: `g${i}` })}
                  className="press h-7 w-10 rounded-md border border-line" style={{ background: c, boxShadow: value.cover === `g${i}` ? '0 0 0 2px var(--card), 0 0 0 4px var(--accent)' : undefined }} />
              ))}
              <button type="button" role="radio" aria-checked={value.cover === 'photo'} disabled={!hasPhoto} onClick={() => onChange({ cover: 'photo' })} className={`${pill(value.cover === 'photo')} disabled:opacity-40`}>First photo</button>
            </div>
          )}
          {tab === 'tint' && (
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Card tint">
              <button type="button" role="radio" aria-checked={value.grad === undefined} onClick={() => onChange({ grad: undefined })} className={pill(value.grad === undefined)}>None</button>
              {GRADS.map(([name, css], i) => (
                <button key={name} type="button" role="radio" aria-checked={value.grad === i} aria-label={`${name} tint`} onClick={() => onChange({ grad: i })}
                  className="press h-8 w-8 rounded-full border border-line" style={{ background: css, boxShadow: value.grad === i ? '0 0 0 2px var(--card), 0 0 0 4px var(--accent)' : undefined }} />
              ))}
            </div>
          )}
          {tab === 'text' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Title effect">
                <span className="w-14 text-xs text-muted">Title</span>
                {TITLE_FX.map(([k, l]) => <button key={l} type="button" role="radio" aria-checked={(value.titleFx ?? '') === k} onClick={() => onChange({ titleFx: k || undefined })} className={pill((value.titleFx ?? '') === k)}>{l}</button>)}
              </div>
              <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Text size">
                <span className="w-14 text-xs text-muted">Size</span>
                {SIZES.map(([k, l]) => <button key={l} type="button" role="radio" aria-checked={(value.size ?? 0) === k} onClick={() => onChange({ size: k || undefined })} className={pill((value.size ?? 0) === k)}>{l}</button>)}
              </div>
              <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Emoji before title">
                <span className="w-14 text-xs text-muted">Emoji</span>
                <button type="button" role="radio" aria-checked={!value.emoji} onClick={() => onChange({ emoji: undefined })} className={pill(!value.emoji)}>None</button>
                {TITLE_EMOJI.map((e) => <button key={e} type="button" role="radio" aria-checked={value.emoji === e} aria-label={`Emoji ${e}`} onClick={() => onChange({ emoji: e })} className={`press grid h-8 w-8 place-items-center rounded-lg text-lg ${value.emoji === e ? 'is-on' : 'border border-line'}`}>{e}</button>)}
              </div>
            </div>
          )}
          {tab === 'back' && (
            <textarea aria-label="Back of the note" rows={2} placeholder="A hidden page. Tap the curl on the card to flip it." value={value.back ?? ''}
              onChange={(e) => onChange({ back: e.target.value || undefined })} className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm" />
          )}
        </div>
      )}
    </>
  );
}

