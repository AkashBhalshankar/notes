import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Cake, Plus } from 'lucide-react';
import { db } from '../../db/db';
import type { DateItem } from '../../db/types';
import { countdownText, daysUntil, turning, upcoming } from './dates';
import { DateSheet } from './DateSheet';

/** Next birthdays at a glance, with a one-tap add. Sits on Today so birthdays are never buried in the calendar. */
export function BirthdayWidget() {
  const items = useLiveQuery(() => db.dates.toArray(), []);
  const [sheet, setSheet] = useState<{ item?: DateItem } | null>(null);
  if (!items) return null;
  const now = new Date();
  const next = upcoming(items.filter((d) => d.type === 'birthday'), now, 366).slice(0, 3);
  return (
    <section aria-label="Birthdays" className="soft-card mb-4 p-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-[11px] font-bold text-muted"><Cake size={14} aria-hidden />BIRTHDAYS</h2>
        <button onClick={() => setSheet({})} className="tint press flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-accent"><Plus size={13} aria-hidden />Add</button>
      </div>
      {next.length === 0 ? (
        <button onClick={() => setSheet({})} className="mt-2 w-full rounded-xl border border-dashed border-line px-3 py-3 text-left text-sm text-muted">Add a birthday and never forget it. Gift ideas and a wish card come with it.</button>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {next.map(({ item, days }) => (
            <li key={item.id}>
              <button onClick={() => setSheet({ item })} className="press flex w-full items-center gap-3 rounded-xl px-1 py-1 text-left">
                <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg ${days <= 1 ? 'bg-pink-200' : 'bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]'}`}>🎂</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{item.title}</span>
                  <span className="block text-xs text-muted">{turning(item, now) ? `turns ${turning(item, now)}` : 'birthday'}</span></span>
                <span className={`text-sm font-semibold ${daysUntil(item, now) <= 1 ? 'text-pink-600' : 'text-muted'}`}>{countdownText(days)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {sheet && <DateSheet item={sheet.item} type="birthday" onClose={() => setSheet(null)} />}
    </section>
  );
}
