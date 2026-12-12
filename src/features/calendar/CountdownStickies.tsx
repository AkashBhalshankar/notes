import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { countdownText, daysUntil, turning } from './dates';
import { DateSheet } from './DateSheet';
import type { DateItem } from '../../db/types';

/** Pinned birthdays and plans as small taped stickies with a countdown. Shows nothing when none are pinned. */
export function CountdownStickies() {
  const items = useLiveQuery(() => db.dates.toArray(), []);
  const [edit, setEdit] = useState<DateItem>();
  const now = new Date();
  const pinned = (items ?? []).filter((d) => d.pinned || (d.type === 'birthday' && daysUntil(d, now) <= 14)).map((d) => ({ d, days: daysUntil(d, now) })).filter((x) => x.days >= 0).sort((a, b) => a.days - b.days);
  if (!pinned.length) return null;
  return (
    <>
      <div className="mb-4 flex gap-3 overflow-x-auto px-1 pb-2 pt-3" aria-label="Countdowns">
        {pinned.map(({ d, days }) => (
          <button key={d.id} onClick={() => setEdit(d)} className="sticky-quest relative w-36 shrink-0 px-3 pb-3 pt-5 text-left" aria-label={`${d.title}, ${countdownText(days)}`}>
            <p className="text-[11px] font-bold opacity-70">{days === 0 ? 'TODAY' : `${days} ${days === 1 ? 'DAY' : 'DAYS'}`}</p>
            <p className="hand-text truncate text-lg font-semibold leading-snug">{d.type === 'birthday' ? `${d.title}'s bday` : d.title}</p>
            {turning(d, now) && <p className="text-xs">turns {turning(d, now)}</p>}
          </button>
        ))}
      </div>
      {edit && <DateSheet item={edit} onClose={() => setEdit(undefined)} />}
    </>
  );
}
