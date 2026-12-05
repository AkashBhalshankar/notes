import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { useUI } from '../../app/store';
import { EmptyState } from '../../components/ui';
import { startTemplate } from './create';
import { getTemplate } from './store';

/** "+ New X" buttons for a few templates. */
export function StartButtons({ ids }: { ids: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id) => {
        const t = getTemplate(id);
        return t && <button key={id} className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={() => void startTemplate(id)}>+ {t.emoji} {t.name}</button>;
      })}
    </div>
  );
}

/** Live list of notes made from the given templates. Tap a row to open it. */
export function NoteList({ ids, empty, line, filter, sort }: {
  ids: string[]; empty: string; line?: (n: Note) => string | undefined; filter?: (n: Note) => boolean; sort?: (a: Note, b: Note) => number;
}) {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const openEditor = useUI((s) => s.openEditor);
  if (!notes) return null;
  const shown = notes.filter((n) => n.templateId && ids.includes(n.templateId) && n.deletedAt === undefined && !n.archived && (!filter || filter(n)))
    .sort(sort ?? ((a, b) => b.updatedAt - a.updatedAt));
  if (!shown.length) return <EmptyState emoji="🗒️" title={empty} />;
  return (
    <ul className="space-y-2">
      {shown.map((n) => {
        const t = getTemplate(n.templateId);
        const sub = n.locked ? '🔒 Locked' : line?.(n);
        return (
          <li key={n.id}>
            <button onClick={() => openEditor(n.id)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5 text-left">
              <span className="text-2xl" aria-hidden>{t?.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{n.title || t?.name || 'Note'}</span>
                {sub && <span className="block truncate text-xs text-muted">{sub}</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
