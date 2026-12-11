import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db } from '../db/db';
import { NotebookIcon } from '../components/ui';
import { useDrag } from '../features/notes/dragDrop';
import { useUI } from './store';

/** Desktop sidebar: notebooks with note counts. Click to filter; drop a dragged card on one to move it. */
export function SidebarFolders() {
  const books = useLiveQuery(() => db.notebooks.orderBy('order').toArray(), []) ?? [];
  const counts = useLiveQuery(async () => {
    const m: Record<string, number> = {};
    await db.notes.each((n) => { if (n.notebookId && !n.archived && n.deletedAt === undefined) m[n.notebookId] = (m[n.notebookId] ?? 0) + 1; });
    return m;
  }, []) ?? {};
  const { notebookId, setNotebook } = useUI();
  const over = useDrag((s) => s.over);
  const dragging = useDrag((s) => !!s.id);
  const navigate = useNavigate();
  if (!books.length) return null;
  return (
    <div className="mt-4" aria-label="Notebooks">
      <p className="mb-1 px-3 text-xs font-semibold text-muted">Notebooks</p>
      {books.map((b) => {
        const hot = over?.kind === 'notebook' && over.id === b.id;
        return (
          <button key={b.id} data-drop-notebook={b.id} aria-pressed={notebookId === b.id}
            onClick={() => { setNotebook(notebookId === b.id ? undefined : b.id); navigate('/'); }}
            className={`press flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition-[background-color,box-shadow,transform] ${hot ? 'drop-hot' : ''} ${notebookId === b.id ? 'is-on font-semibold' : 'text-muted hover:text-ink'} ${dragging && !hot ? 'ring-1 ring-dashed ring-[var(--line)]' : ''}`}>
            <NotebookIcon emoji={b.emoji} size={18} /><span className="flex-1 truncate text-left">{b.name}</span>
            <span className="text-xs tabular-nums opacity-70">{counts[b.id] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}
