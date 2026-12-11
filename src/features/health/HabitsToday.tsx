import { format } from 'date-fns';
import { useSetting } from '../../lib/settings';
import { haptic } from '../../lib/haptics';
import { dayKey } from '../study/stats';
import { habitStreak, toggleHabit, type HabitData } from './health';

/** Today's habits as tick rows. Hidden when the user has no habits. */
export function HabitsToday() {
  const [data, save] = useSetting<HabitData>('habits', { items: [], logs: {} });
  if (!data.items.length) return null;
  const now = new Date();
  const day = dayKey(now);
  const done = data.logs[day] ?? [];
  return (
    <section className="mb-5" aria-label="Habits for today">
      <h2 className="mb-1.5 text-xs font-semibold text-muted">Habits for today Â· {done.length} of {data.items.length}</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
        {data.items.map((h) => {
          const on = done.includes(h.id);
          const s = habitStreak(data.logs, h.id, now);
          return (
            <li key={h.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={on} aria-label={`${h.name}, ${format(now, 'd MMMM')}`}
                  onChange={(e) => { haptic(); if (!on && s + 1 === 7) { const r = e.currentTarget.getBoundingClientRect(); void import('../../lib/burst').then((m) => m.burst(r.left, r.top)); } void save({ ...data, logs: toggleHabit(data.logs, day, h.id) }); }} />
                <span className={`flex-1 ${on ? 'text-muted line-through' : ''}`}>{h.name}</span>
                {s > 1 && <span className="text-xs text-muted">ðŸ”¥ {s}</span>}
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

