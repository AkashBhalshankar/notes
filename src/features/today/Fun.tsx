import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { BookHeart, ClipboardCheck, Shuffle, Smile } from 'lucide-react';
import type { Note } from '../../db/types';
import { createNote } from '../../db/queries';
import { useUI } from '../../app/store';
import { blip } from '../../lib/sound';
import { haptic } from '../../lib/haptics';
import { getSetting } from '../../lib/settings';
import { db } from '../../db/db';
import { CountUp } from '../../components/Anim';
import { DAY_TEMPLATES, colorOfDay, progress, quoteFor } from '../xp/xp';

const LINES = {
  sleep: ['zzz… wake me tomorrow', 'shh, resting'],
  happy: ['look at you go', 'all clear. proud of you', 'on fire today'],
  sad: ['write one tiny note?', 'I missed you', 'start a streak with me'],
  hi: ['what are we writing?', 'ready when you are', 'tap + and go'],
};

/** A small sticky-note buddy. Its mood follows how your day is going; tap it for a line. */
function Buddy({ left, streak, notes, hour }: { left: number; streak: number; notes: number; hour: number }) {
  const mood = hour >= 23 || hour < 5 ? 'sleep' : notes > 0 && streak === 0 ? 'sad' : left === 0 || streak >= 3 ? 'happy' : 'hi';
  const [line, setLine] = useState(() => LINES[mood][0]);
  const [bounce, setBounce] = useState(0);
  useEffect(() => setLine(LINES[mood][0]), [mood]);
  const mouth = mood === 'happy' ? 'M15 27q5 6 10 0' : mood === 'sad' ? 'M15 30q5-5 10 0' : mood === 'sleep' ? 'M17 28h6' : 'M16 27q4 3 8 0';
  return (
    <button type="button" aria-label="Your buddy" className="buddy flex items-center gap-3 rounded-2xl border border-line bg-card px-3 py-2 text-left"
      onClick={() => { const a = LINES[mood]; setLine(a[(a.indexOf(line) + 1) % a.length]); setBounce((b) => b + 1); blip('pop'); haptic(8); }}>
      <svg key={bounce} viewBox="0 0 40 40" className={`h-12 w-12 shrink-0 ${bounce ? 'buddy-hop' : 'buddy-bob'}`} aria-hidden>
        <path d="M5 5h30v26l-6 6H5z" fill="var(--c0, #ffe45e)" stroke="rgba(0,0,0,.15)" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M29 37v-6h6" fill="rgba(0,0,0,.12)" />
        {mood === 'sleep'
          ? <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none"><path d="M12 19q3 2 6 0M22 19q3 2 6 0" /></g>
          : <g fill="currentColor"><ellipse className="buddy-eye" cx="15" cy="19" rx="2" ry="2.6" /><ellipse className="buddy-eye" cx="26" cy="19" rx="2" ry="2.6" /></g>}
        <path d={mouth} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        {mood === 'happy' && <g fill="#ff7aa8" opacity=".55"><circle cx="11" cy="25" r="2.2" /><circle cx="30" cy="25" r="2.2" /></g>}
        {mood === 'sleep' && <g className="zzz" fill="currentColor" fontSize="7" fontWeight="700"><text x="29" y="10">z</text></g>}
      </svg>
      <span className="buddy-bubble text-sm hand-text">{line}</span>
    </button>
  );
}

/** Level, XP bar and the badge you earned most recently. Celebrates when the level goes up. */
function XpCard({ notes, now }: { notes: Note[]; now: Date }) {
  const p = useMemo(() => progress(notes, now), [notes, now]);
  const showToast = useUI((s) => s.showToast);
  const seen = useRef(false);
  useEffect(() => {
    if (seen.current || !notes.length) return;
    seen.current = true;
    void (async () => {
      const last = await getSetting<number>('xp:level', 0);
      if (last && p.level > last) {
        blip('done'); haptic([15, 30, 15]); showToast(`Level ${p.level}. Nice work`);
        void import('../../lib/burst').then((m) => m.burst(innerWidth / 2, innerHeight / 3));
      }
      if (p.level !== last) await db.settings.put({ key: 'xp:level', value: p.level });
    })();
  }, [notes.length, p.level, showToast]);
  const earned = p.badges.filter((b) => b.got);
  return (
    <div className="rounded-2xl border border-line bg-card px-3 py-2.5">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold">Level <CountUp value={p.level} /></p>
        <p className="text-xs text-muted">{p.into} / {p.need} XP</p>
      </div>
      <div className="bar-track mt-1.5" role="progressbar" aria-label="XP to next level" aria-valuemin={0} aria-valuemax={p.need} aria-valuenow={p.into}>
        <div className="bar-fill" style={{ width: `${(p.into / p.need) * 100}%` }} />
      </div>
      <p className="mt-1.5 truncate text-xs text-muted" aria-label="Badges earned">{earned.length ? earned.slice(-6).map((b) => b.emoji).join(' ') + `  ${earned.length} of ${p.badges.length} badges` : 'Write your first note to earn a badge'}</p>
    </div>
  );
}

/** Quote of the day on a card that flips in, plus one-tap journal templates and a random old note. */
function DayCard({ notes, now }: { notes: Note[]; now: Date }) {
  const openEditor = useUI((s) => s.openEditor);
  const showToast = useUI((s) => s.showToast);
  const make = async (kind: keyof typeof DAY_TEMPLATES) => {
    const t = DAY_TEMPLATES[kind];
    const n = await createNote({ title: t.title(format(now, 'd MMM yyyy')), html: t.html, paper: 'ruled' });
    blip('pop'); haptic(10); openEditor(n.id);
  };
  const surprise = () => {
    const pool = notes.filter((n) => n.deletedAt === undefined && !n.locked && (n.title || n.text));
    if (!pool.length) { showToast('Write a few notes first and I will dig one up'); return; }
    const n = pool[Math.floor(Math.random() * pool.length)];
    blip('zip'); haptic(10); showToast(`From ${format(n.createdAt, 'd MMM yyyy')}`); openEditor(n.id);
  };
  const dayColor = colorOfDay(now);
  const chip = 'press flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium';
  return (
    <div>
      <div key={format(now, 'yyyy-MM-dd')} className="month-flip rounded-2xl border border-dashed px-4 py-3 text-center" style={{ borderColor: dayColor.hex, background: `color-mix(in srgb, ${dayColor.hex} 14%, var(--card))` }}>
        <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted"><i aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: dayColor.hex }} />COLOUR OF THE DAY: {dayColor.name.toUpperCase()}</p>
        <p className="mt-0.5 text-base hand-text">{quoteFor(now)}</p>
      </div>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1" aria-label="Quick templates">
        <button type="button" className={chip} onClick={() => void make('journal')}><BookHeart size={14} aria-hidden />Journal</button>
        <button type="button" className={chip} onClick={() => void make('gratitude')}><Smile size={14} aria-hidden />Gratitude</button>
        <button type="button" className={chip} onClick={() => void make('review')}><ClipboardCheck size={14} aria-hidden />Weekly review</button>
        <button type="button" className={chip} onClick={surprise}><Shuffle size={14} aria-hidden />Surprise me</button>
      </div>
    </div>
  );
}

/** The fun block on Today: buddy, level and quote with templates. */
export function FunBlock({ notes, left, now }: { notes: Note[]; left: number; now: Date }) {
  const p = useMemo(() => progress(notes, now), [notes, now]);
  return (
    <div className="mb-4 space-y-2.5" aria-label="Level and buddy">
      <Buddy left={left} streak={p.streak} notes={p.stats.notes} hour={now.getHours()} />
      <XpCard notes={notes} now={now} />
      <DayCard notes={notes} now={now} />
    </div>
  );
}
