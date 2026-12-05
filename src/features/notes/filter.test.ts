import { blankNote } from '../../db/queries';
import { filterNotes, groupPinned, matchesQuery } from './filter';

const base = { view: 'notes', query: '', sort: 'manual' } as const;

describe('filterNotes', () => {
  const a = blankNote({ title: 'Milk', order: 2, tags: ['home'] });
  const b = blankNote({ title: 'Report', text: 'quarterly numbers', order: 1, pinned: true });
  const c = blankNote({ title: 'Old', archived: true });
  const d = blankNote({ title: 'Gone', deletedAt: 1 });
  const all = [a, b, c, d];

  it('hides archived and trashed in notes view, sorts manual', () => {
    expect(filterNotes(all, base).map((n) => n.title)).toEqual(['Report', 'Milk']);
  });
  it('shows archive and trash views', () => {
    expect(filterNotes(all, { ...base, view: 'archive' })).toEqual([c]);
    expect(filterNotes(all, { ...base, view: 'trash' })).toEqual([d]);
  });
  it('searches title, text, tags, items', () => {
    expect(matchesQuery(b, 'quarterly')).toBe(true);
    expect(matchesQuery(a, 'home')).toBe(true);
    expect(matchesQuery(a, 'zzz')).toBe(false);
    const cl = blankNote({ items: [{ id: '1', text: 'eggs', done: false }] });
    expect(matchesQuery(cl, 'eggs')).toBe(true);
  });
  it('filters by tag and groups pinned', () => {
    expect(filterNotes(all, { ...base, tag: 'home' })).toEqual([a]);
    const g = groupPinned(filterNotes(all, base));
    expect(g.pinned).toEqual([b]);
    expect(g.others).toEqual([a]);
  });
});
