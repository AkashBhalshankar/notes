import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { progress } from './xp';

/** Badge shelf for Settings. Earned badges are in colour, the rest are shadows with a hint. */
export function Trophies() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const p = useMemo(() => progress(notes ?? []), [notes]);
  return (
    <div>
      <p className="mb-2 text-sm text-muted">Level {p.level} · {p.xp} XP · {p.stats.notes} notes · {p.stats.ticked} tasks ticked</p>
      <ul className="grid grid-cols-3 gap-2">
        {p.badges.map((b) => (
          <li key={b.id} title={b.hint} className={`rounded-xl border border-line p-2 text-center ${b.got ? 'bg-card' : 'opacity-50'}`}>
            <span className={`block text-2xl ${b.got ? '' : 'grayscale'}`} aria-hidden>{b.emoji}</span>
            <span className="block text-xs font-semibold">{b.name}</span>
            <span className="block text-[10px] text-muted">{b.got ? 'Earned' : b.hint}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
