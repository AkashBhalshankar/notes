import { sameSearch } from './SavedSearches';

describe('sameSearch', () => {
  const s = { id: '1', name: 'Work', query: 'Budget', tag: 'work' };
  it('ignores case and spaces in the query', () => { expect(sameSearch(s, { query: ' budget ', tag: 'work' })).toBe(true); });
  it('differs by tag or notebook', () => {
    expect(sameSearch(s, { query: 'budget' })).toBe(false);
    expect(sameSearch(s, { query: 'budget', tag: 'work', notebookId: 'n' })).toBe(false);
  });
});
