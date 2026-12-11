import { useMemo } from 'react';
import { eachDayOfInterval, endOfMonth, format, getDay, startOfMonth } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { MOOD_EMOJI } from '../notes/tape';
import { dayKey } from './dates';

/** The mood of each day of a month: the Today vibe check, or the mood of the day's last note. */
export function moodByDay(vibes: { key: string; value: unknown }[], notes: { createdAt: number; mood?: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const n of [...notes].sort((a, b) => a.createdAt - b.createdAt)) if (n.mood !== undefined) out[dayKey(new Date(n.createdAt))] = n.mood;
  for (const v of vibes) if (typeof v.value === 'number') out[v.key.slice(5)] = v.value;
  return out;
}

export function MoodCalendar({ month }: { month: Date }) {
  const vibes = useLiveQuery(() => db.settings.where('key').startsWith('mood:').toArray(), []);
  const notes = useLiveQuery(() => db.notes.filter((n) => n.mood !== undefined && !n.deletedAt).toArray(), []);
  const moods = useMemo(() => moodByDay(vibes ?? [], notes ?? []), [vibes, notes]);
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const lead = (getDay(days[0]) + 6) % 7; // Monday first
  const counts = days.reduce<Record<number, number>>((a, d) => { const m = moods[dayKey(d)]; if (m !== undefined) a[m] = (a[m] ?? 0) + 1; return a; }, {});
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return (
    <section aria-label="Mood calendar">
      <p className="mb-3 text-center text-sm text-muted">{top ? `Mostly ${MOOD_EMOJI[Number(top[0])]} this month` : 'No moods yet. Tap a mood on Today or on a note.'}</p>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {Array.from({ length: lead }, (_, i) => <i key={'x' + i} />)}
        {days.map((d) => {
          const m = moods[dayKey(d)];
          return <span key={dayKey(d)} aria-label={`${format(d, 'EEEE d MMMM')}${m !== undefined ? ', mood ' + MOOD_EMOJI[m] : ''}`} className="grid h-11 place-items-center rounded-xl border border-line bg-card text-lg">{m !== undefined ? MOOD_EMOJI[m] : <span className="text-xs text-muted">{format(d, 'd')}</span>}</span>;
        })}
      </div>
    </section>
  );
}
