import { X } from 'lucide-react';
import { nanoid } from 'nanoid';
import { Chip } from '../../components/ui';
import { useUI } from '../../app/store';
import { useSetting } from '../../lib/settings';

export interface SavedSearch { id: string; name: string; query: string; tag?: string; notebookId?: string }

export const sameSearch = (a: SavedSearch, q: { query: string; tag?: string; notebookId?: string }) =>
  a.query.trim().toLowerCase() === q.query.trim().toLowerCase() && a.tag === q.tag && a.notebookId === q.notebookId;

/** One-tap filters: the search text, tag and notebook saved under a name. Stored in settings, so backups keep them. */
export function SavedSearches() {
  const ui = useUI();
  const [list, setList] = useSetting<SavedSearch[]>('savedSearches', []);
  const cur = { query: ui.query, tag: ui.tag, notebookId: ui.notebookId };
  const filtering = !!(cur.query.trim() || cur.tag || cur.notebookId);
  const active = list.find((s) => sameSearch(s, cur));
  const save = () => {
    const name = window.prompt('Name this search', cur.query.trim() || (cur.tag ? `#${cur.tag}` : 'Search'))?.trim();
    if (name) void setList([...list, { id: nanoid(), name: name.slice(0, 24), ...cur, query: cur.query.trim() }]);
  };
  const apply = (s: SavedSearch) => { ui.setQuery(s.query); ui.setTag(s.tag); ui.setNotebook(s.notebookId); };
  const clear = () => { ui.setQuery(''); ui.setTag(undefined); ui.setNotebook(undefined); };
  return (
    <>
      {list.map((s) => (
        <span key={s.id} className="inline-flex shrink-0 items-center">
          <Chip active={active?.id === s.id} onClick={() => (active?.id === s.id ? clear() : apply(s))}>{s.name}</Chip>
          {active?.id === s.id && (
            <button aria-label={`Delete saved search ${s.name}`} className="ml-1 p-1 text-muted" onClick={() => { void setList(list.filter((x) => x.id !== s.id)); clear(); }}>
              <X size={14} strokeWidth={1.5} aria-hidden />
            </button>
          )}
        </span>
      ))}
      {filtering && !active && <Chip onClick={save}>★ Save search</Chip>}
    </>
  );
}
