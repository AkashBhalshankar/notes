import { useEffect, useMemo } from 'react';
import { Ban } from 'lucide-react';
import { burst } from '../../lib/burst';
import { format, subDays } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { streakDays } from './streak';
import { CountUp } from '../../components/Anim';
import { dailyPrompt, weeklyRecap } from './recap';
import { moodByDay } from '../calendar/MoodCalendar';
import { dayKey } from '../calendar/dates';

const MOODS = [['😴', 'tired'], ['😕', 'meh'], ['😌', 'chill'], ['😄', 'good'], ['🤩', 'unreal']] as const;
const LINES = ['tired, be gentle', 'meh, still counts', 'locked in, lowkey chill', 'good day energy', 'main character mode'];
/** One small nudge for each mood. */
const TIPS = ['Pick one easy task and take breaks.', 'Do the smallest thing first. Momentum helps.', 'Steady pace. A good day for deep work.', 'Ride the energy. Tackle the hard one now.', 'Write it down while you feel this good.'];

/** The last 7 days of vibes, oldest first, and the mood that came up most. */
export function weekVibes(moods: Record<string, number>, now: Date): { days: { key: string; label: string; mood?: number }[]; top?: number } {
  const days = Array.from({ length: 7 }, (_, i) => { const d = subDays(now, 6 - i); return { key: dayKey(d), label: format(d, 'EEEEE'), mood: moods[dayKey(d)] }; });
  const counts: Record<number, number> = {};
  for (const d of days) if (d.mood !== undefined) counts[d.mood] = (counts[d.mood] ?? 0) + 1;
  const logged = days.filter((d) => d.mood !== undefined).length;
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1] || Number(b[0]) - Number(a[0]))[0];
  return { days, top: logged >= 2 && best ? Number(best[0]) : undefined };
}

/** What falls on the Today screen for each mood. No vibe (none) shows nothing; sad gets rain. */
const FALL: { glyphs: string[]; count: number; size: [number, number]; slow: number; cls?: string }[] = [
  { glyphs: ['💤'], count: 10, size: [18, 26], slow: 11 },
  { glyphs: [], count: 0, size: [0, 0], slow: 0, cls: 'weather-rain' },
  { glyphs: ['🍃', '🍂', '🍃'], count: 16, size: [20, 30], slow: 9 },
  { glyphs: ['💗', '🩷', '♥'], count: 16, size: [18, 28], slow: 10, cls: 'weather-sun' },
  { glyphs: ['✨', '⭐', '✨'], count: 16, size: [16, 26], slow: 8, cls: 'weather-sun' },
];

/** A gentle falling layer behind the widgets, picked by the mood of the day. */
function MoodWeather({ mood }: { mood?: number }) {
  const w = mood === undefined ? undefined : FALL[mood];
  const bits = useMemo(() => (w ? Array.from({ length: w.count }, (_, i) => ({
    g: w.glyphs[i % w.glyphs.length],
    left: (i * 37 + 11) % 100,
    delay: -((i * 0.83) % w.slow),
    dur: w.slow + ((i * 7) % 5),
    size: w.size[0] + ((i * 5) % (w.size[1] - w.size[0] + 1)),
    dx: ((i % 2 ? 1 : -1) * (20 + ((i * 11) % 40))),
    rot: (i % 2 ? 1 : -1) * (120 + ((i * 29) % 240)),
  })) : []), [w]);
  if (!w) return null;
  return (
    <div aria-hidden className={`weather ${w.cls ?? ''}`}>
      {bits.map((b, i) => (
        <span key={i} className="fall-p" style={{ left: `${b.left}%`, fontSize: b.size, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, ['--dx' as string]: `${b.dx}px`, ['--rot' as string]: `${b.rot}deg` }}>{b.g}</span>
      ))}
    </div>
  );
}

/** First open checklist item or the next reminder: the one thing to do today. */
function mainQuest(notes: Note[], now: Date): string | undefined {
  const live = notes.filter((n) => !n.archived && !n.deletedAt && !n.locked);
  const rem = live.filter((n) => n.remindAt && !n.remindFired && n.remindAt <= now.getTime() + 864e5).sort((a, b) => a.remindAt! - b.remindAt!)[0];
  if (rem) return rem.title || rem.text.slice(0, 40) || undefined;
  const open = live.flatMap((n) => (n.items ?? []).filter((i) => !i.done && i.text.trim()))[0];
  return open?.text.slice(0, 40);
}

/** Today widgets for the Sticky look: tasks left, streak, main quest, mood. */
export function StickyWidgets({ left, notes, now }: { left: number; notes: Note[]; now: Date }) {
  const key = `mood:${format(now, 'yyyy-MM-dd')}`;
  const mood = useLiveQuery(async () => (await db.settings.get(key))?.value as number | undefined, [key]);
  const vibes = useLiveQuery(() => db.settings.where('key').startsWith('mood:').toArray(), []);
  const week = useMemo(() => weekVibes(moodByDay(vibes ?? [], notes), now), [vibes, notes, now]);
  const streak = useMemo(() => streakDays(notes.map((n) => n.updatedAt), now), [notes, now]);
  // Confetti once for each streak milestone.
  useEffect(() => {
    if (![7, 14, 30, 50, 100].includes(streak)) return;
    const k = `confetti:streak:${streak}`;
    void db.settings.get(k).then((v) => { if (!v) { void db.settings.put({ key: k, value: true }); burst(window.innerWidth / 2, window.innerHeight * 0.4); } });
  }, [streak]);
  const quest = useMemo(() => mainQuest(notes, now), [notes, now]);
  const recap = useMemo(() => weeklyRecap(notes, now), [notes, now]);
  return (
    <div className="mb-4 space-y-2.5" aria-label="Today widgets">
      <MoodWeather mood={mood} />
      <div className="grid grid-cols-2 gap-2.5">
        <div className="soft-card press p-3"><p className="text-[11px] font-bold text-muted">TODAY</p><p className="text-3xl font-black leading-none">{left}<span className="ml-1 text-sm font-bold">left</span></p>
          <p className="mt-1 text-xs hand-text">{left === 0 ? 'all done, go touch grass' : 'you got this'}</p></div>
        <div className="soft-card press p-3"><p className="text-[11px] font-bold text-muted">STREAK{streak > 0 && <span aria-hidden className="flame ml-1">🔥</span>}</p><p className="text-3xl font-black leading-none"><CountUp value={streak} /><span className="ml-1 text-sm font-bold">{streak === 1 ? 'day' : 'days'}</span></p>
          <p className="mt-1 text-xs hand-text">{streak === 0 ? 'write one note to start' : 'don’t break it'}</p></div>
      </div>
      <div className="sticky-quest relative px-4 pb-3 pt-5">
        <p className="text-[11px] font-bold opacity-70">MAIN QUEST</p>
        <p className="hand-text text-lg font-semibold leading-snug">{quest ?? 'nothing urgent. enjoy it'}</p>
        <p className="hand-text mt-1 text-sm opacity-75">{dailyPrompt(now)}…</p>
      </div>
      {now.getDay() === 0 && (
        <div className="sticky-quest sticky-recap relative px-4 pb-3 pt-5" aria-label="Weekly recap">
          <p className="text-[11px] font-bold opacity-70">THIS WEEK</p>
          <p className="hand-text text-lg font-semibold leading-snug">{recap.written} {recap.written === 1 ? 'note' : 'notes'} written · {recap.ticked} {recap.ticked === 1 ? 'task' : 'tasks'} ticked · {streak} day streak</p>
        </div>
      )}
      <div className="soft-card px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold text-muted">VIBE<br />CHECK</p>
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Mood">
            <button role="radio" aria-checked={mood === undefined} aria-label="none" title="No vibe today" onClick={() => void db.settings.delete(key)}
              className={`mood-btn grid h-9 w-9 place-items-center rounded-full text-muted ${mood === undefined ? 'is-on' : ''}`}><Ban size={17} aria-hidden /></button>
            {MOODS.map(([e, label], i) => (
              <button key={label} role="radio" aria-checked={mood === i} aria-label={label} title={mood === i ? LINES[i] : label} onClick={() => void db.settings.put({ key, value: i })}
                className={`mood-btn grid h-9 w-9 place-items-center rounded-full text-xl ${mood === i ? 'is-on' : ''}`}>{e}</button>
            ))}
          </div>
        </div>
        {mood !== undefined && <p className="hand-text mt-1.5 text-sm" aria-live="polite">{LINES[mood]}. {TIPS[mood]}</p>}
        <div className="mt-2 flex items-center justify-between border-t border-line pt-2" aria-label="Vibes this week">
          <div className="flex gap-1.5">
            {week.days.map((d) => (
              <span key={d.key} className="grid w-7 place-items-center text-center" title={d.mood !== undefined ? `${d.key}: ${MOODS[d.mood][1]}` : `${d.key}: no vibe`}>
                <span className="text-base leading-6">{d.mood !== undefined ? MOODS[d.mood][0] : <span className="text-line">·</span>}</span>
                <span className="text-[9px] text-muted">{d.label}</span>
              </span>
            ))}
          </div>
          <p className="text-right text-xs text-muted">{week.top !== undefined ? `mostly ${MOODS[week.top][0]} this week` : 'log a few days to see your week'}</p>
        </div>
      </div>
    </div>
  );
}
