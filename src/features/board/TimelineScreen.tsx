import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, isToday, isYesterday } from 'date-fns';
import { db } from '../../db/db';
import { useUI } from '../../app/store';
import { EmptyState } from '../../components/ui';
import { noteTint } from '../../components/ui';
import { setOpenFrom } from '../../lib/openFrom';
import type { Note } from '../../db/types';

const label = (d: Date) => (isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'EEEE, d MMMM yyyy'));

/** Every note along a date line, newest first. Tap one to open it. */
export default function TimelineScreen() {
  const all = useLiveQuery(() => db.notes.toArray(), []);
  const openEditor = useUI((s) => s.openEditor);
  const days = useMemo(() => {
    const by = new Map<string, Note[]>();
    for (const n of (all ?? []).filter((x) => x.deletedAt === undefined && !x.archived).sort((a, b) => b.createdAt - a.createdAt)) {
      const k = format(n.createdAt, 'yyyy-MM-dd');
      by.set(k, [...(by.get(k) ?? []), n]);
    }
    return [...by];
  }, [all]);

  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-2xl font-semibold">Timeline</h1>
      {all && days.length === 0 && <EmptyState variant="notes" title="Nothing on the timeline yet" hint="Notes you write show up here by day." />}
      <div className="tl-line">
        {days.map(([k, list]) => (
          <section key={k} className="relative mb-5" aria-label={label(new Date(k + 'T00:00:00'))}>
            <span aria-hidden className="tl-dot" />
            <h2 className="mb-2 text-xs font-semibold text-muted">{label(new Date(k + 'T00:00:00'))} · {list.length}</h2>
            <ul className="space-y-2">
              {list.map((n, i) => (
                <li key={n.id} className="tl-item" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                  <button type="button" className="w-full rounded-xl border border-line p-3 text-left" style={noteTint(n)}
                    onClick={(e) => { setOpenFrom(e.currentTarget.getBoundingClientRect()); openEditor(n.id); }}>
                    <span className="block truncate text-sm font-semibold">{n.locked ? 'Locked note' : n.title || n.text.slice(0, 60) || 'Empty note'}</span>
                    <span className="block text-xs text-muted">{format(n.createdAt, 'h:mm a')}{n.tags.length ? ' · ' + n.tags.map((t) => '#' + t).join(' ') : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
