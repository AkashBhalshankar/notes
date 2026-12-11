import { useEffect, useMemo } from 'react';
import { burst } from '../../lib/burst';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { streakDays } from './streak';
import { CountUp } from '../../components/Anim';
import { dailyPrompt, weeklyRecap } from './recap';

const MOODS = [['😴', 'tired'], ['😕', 'meh'], ['😌', 'chill'], ['😄', 'good'], ['🤩', 'unreal']] as const;
const LINES = ['tired, be gentle', 'meh, still counts', 'locked in, lowkey chill', 'good day energy', 'main character mode'];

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
      {mood !== undefined && mood !== 2 && <div aria-hidden className={`weather ${mood <= 1 ? 'weather-rain' : 'weather-sun'}`} />}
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
      <div className="soft-card flex items-center justify-between gap-2 px-3 py-2">
        <p className="text-[11px] font-bold text-muted">VIBE<br />CHECK</p>
        <div className="flex items-center gap-1" role="radiogroup" aria-label="Mood">
          {MOODS.map(([e, label], i) => (
            <button key={label} role="radio" aria-checked={mood === i} aria-label={label} title={mood === i ? LINES[i] : label} onClick={() => void db.settings.put({ key, value: i })}
              className={`mood-btn grid h-10 w-10 place-items-center rounded-full text-xl ${mood === i ? 'is-on' : ''}`}>{e}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
