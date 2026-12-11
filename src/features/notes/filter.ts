import type { Note } from '../../db/types';

export type SortKey = 'manual' | 'edited' | 'created' | 'color' | 'az';
export type View = 'notes' | 'archive' | 'trash';

export interface Filters {
  view: View;
  query: string;
  tag?: string;
  notebookId?: string;
  sort: SortKey;
}

export function searchHaystack(n: Note): string {
  const items = (n.items ?? []).map((i) => i.text).join(' ');
  const fields = n.fields ? JSON.stringify(Object.entries(n.fields).filter(([k]) => k !== '_lock').map(([, v]) => v)) : '';
  return `${n.title} ${n.text} ${n.tags.join(' ')} ${items} ${fields}`.toLowerCase();
}

export function matchesQuery(n: Note, query: string): boolean {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = searchHaystack(n);
  return terms.every((t) => hay.includes(t));
}

const sorters: Record<SortKey, (a: Note, b: Note) => number> = {
  manual: (a, b) => a.order - b.order,
  edited: (a, b) => b.updatedAt - a.updatedAt,
  created: (a, b) => b.createdAt - a.createdAt,
  color: (a, b) => a.color - b.color || a.order - b.order,
  az: (a, b) => (a.title || a.text).localeCompare(b.title || b.text),
};

export function filterNotes(all: Note[], f: Filters): Note[] {
  const list = all.filter((n) => {
    const trashed = n.deletedAt !== undefined;
    if (f.view === 'trash') return trashed;
    if (trashed) return false;
    if (f.view === 'archive' ? !n.archived : n.archived) return false;
    if (f.tag && !n.tags.includes(f.tag)) return false;
    if (f.notebookId && n.notebookId !== f.notebookId) return false;
    return matchesQuery(n, f.query);
  });
  return list.sort(sorters[f.sort]);
}

/** Split into pinned and others (pinned only shown in the main Notes view). */
export function groupPinned(list: Note[]) {
  return { pinned: list.filter((n) => n.pinned), others: list.filter((n) => !n.pinned) };
}

export function allTags(all: Note[]): string[] {
  const set = new Set<string>();
  all.forEach((n) => n.deletedAt === undefined && n.tags.forEach((t) => set.add(t)));
  return [...set].sort();
}

/** Bucket notes under Today, Yesterday, This week and Earlier. Keeps the given order inside each bucket. */
export function groupByAge(notes: Note[], key: 'updatedAt' | 'createdAt', now = new Date()): [string, Note[]][] {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const buckets: [string, Note[]][] = [['Today', []], ['Yesterday', []], ['This week', []], ['Earlier', []]];
  for (const n of notes) {
    const t = n[key];
    buckets[t >= day ? 0 : t >= day - 864e5 ? 1 : t >= day - 6 * 864e5 ? 2 : 3][1].push(n);
  }
  return buckets.filter(([, l]) => l.length);
}
