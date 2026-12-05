import { db } from '../../db/db';
import { BUILTINS } from './builtins';
import { categorize } from '../today/categories';
import { DEFAULT_CATEGORIES } from '../today/categories';
import { createFromTemplate } from './create';

describe('built-in templates', () => {
  it('have unique ids, unique field ids per template, and sane dropdowns', () => {
    expect(new Set(BUILTINS.map((t) => t.id)).size).toBe(BUILTINS.length);
    for (const t of BUILTINS) {
      expect(new Set(t.schema.map((f) => f.id)).size).toBe(t.schema.length);
      for (const f of t.schema) {
        if (f.type === 'dropdown') expect(f.optionsFrom || f.options?.length).toBeTruthy();
        if (f.feed) expect(f.type).toBe('date');
      }
    }
  });
  it('quick-add targets exist with the field ids the parser writes', () => {
    const ids = (id: string) => BUILTINS.find((t) => t.id === id)!.schema.map((f) => f.id);
    expect(ids('expense')).toEqual(expect.arrayContaining(['amount', 'category', 'paidBy', 'date']));
    expect(ids('bill')).toEqual(expect.arrayContaining(['amount', 'due', 'status']));
    expect(ids('lent')).toEqual(expect.arrayContaining(['person', 'amount', 'direction', 'date', 'status']));
  });
});

describe('createFromTemplate', () => {
  beforeEach(() => db.notes.clear());
  it('creates a note with empty fields, defaults and overrides', async () => {
    const t = BUILTINS.find((x) => x.id === 'expense')!;
    const n = await createFromTemplate(t, { title: 'Lunch', fields: { amount: 250 } });
    const saved = await db.notes.get(n.id);
    expect(saved).toMatchObject({ kind: 'expense', templateId: 'expense', title: 'Lunch', color: 6 });
    expect(saved?.fields).toMatchObject({ amount: 250, category: '', paidBy: '' });
  });
  it('titles journal notes with today', async () => {
    const n = await createFromTemplate(BUILTINS.find((x) => x.id === 'journal')!);
    expect(n.title).toMatch(/\d{4}$/);
  });
});

describe('categorize', () => {
  it('matches words and plurals, not substrings', () => {
    expect(categorize('Auto fare', DEFAULT_CATEGORIES)).toBe('Transport');
    expect(categorize('veggies', DEFAULT_CATEGORIES)).toBe('Groceries');
    expect(categorize('automatic gadget', DEFAULT_CATEGORIES)).toBeUndefined();
    expect(categorize('doctors fee', DEFAULT_CATEGORIES)).toBe('Health');
    expect(categorize('dinner at 9', DEFAULT_CATEGORIES)).toBe('Food');
  });
});
