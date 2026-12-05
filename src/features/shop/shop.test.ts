import type { Note } from '../../db/types';
import { carryOver, emi, groceryText, groceryTotals, groupGrocery, guessSection, monthWants, waitLeft, whatsappLink, wishText } from './shop';

const wish = (fields: Record<string, unknown>, o: Partial<Note> = {}): Note => ({
  id: Math.random().toString(36), kind: 'wish', title: 'Headphones', html: '', text: '', color: 0, font: 'sans', paper: 'plain', tags: [], pinned: false, home: false, order: 0,
  archived: false, locked: false, attachmentIds: [], createdAt: new Date(2026, 11, 3, 12).getTime(), updatedAt: 0, templateId: 'wish', fields, ...o,
});

describe('emi', () => {
  it('matches the standard formula', () => {
    const r = emi(100000, 12, 12)!;
    expect(r.monthly).toBeCloseTo(8884.88, 2);
    expect(r.total).toBeCloseTo(106618.55, 0);
    expect(r.extra).toBeCloseTo(6618.55, 0);
  });
  it('splits evenly at zero interest', () => {
    expect(emi(12000, 0, 6)).toEqual({ monthly: 2000, total: 12000, extra: 0 });
  });
  it('rejects bad input', () => {
    expect(emi(0, 10, 12)).toBeUndefined();
    expect(emi(1000, -1, 12)).toBeUndefined();
    expect(emi(1000, 10, 0)).toBeUndefined();
    expect(emi(1000, 10, 6.5)).toBeUndefined();
    expect(emi(1000, NaN, 6)).toBeUndefined();
  });
});

describe('grocery', () => {
  const items = [
    { id: '1', name: 'Milk', qty: '2 L', price: 120, cat: 'Dairy', done: true },
    { id: '2', name: 'Curd', cat: 'Dairy', price: 40 },
    { id: '3', name: 'Tomato', qty: '1 kg', cat: 'Veggies' },
    { id: '4', name: 'Mystery', cat: 'Nonsense' },
  ];
  it('orders sections, sinks ticked items, drops empty sections', () => {
    const g = groupGrocery(items);
    expect(g.map((x) => x.section)).toEqual(['Veggies', 'Dairy', 'Other']);
    expect(g[1].items.map((i) => i.name)).toEqual(['Curd', 'Milk']);
  });
  it('totals all and what is left', () => {
    expect(groceryTotals(items)).toEqual({ all: 160, left: 40, remaining: 3 });
  });
  it('writes only what is left, and a WhatsApp link', () => {
    const t = groceryText(items, 'Kirana');
    expect(t).toBe('Kirana\n\nVeggies:\n- Tomato (1 kg)\n\nDairy:\n- Curd\n\nOther:\n- Mystery\n');
    expect(groceryText([{ id: 'x', name: 'A', done: true }], 'T')).toBe('');
    expect(whatsappLink('a b&c')).toBe('https://wa.me/?text=a%20b%26c');
  });
  it('guesses a section from the name', () => {
    expect(guessSection('Palak')).toBe('Veggies');
    expect(guessSection('amul butter')).toBe('Dairy');
    expect(guessSection('Toor dal 1kg')).toBe('Grains');
    expect(guessSection('Surf detergent')).toBe('Household');
    expect(guessSection('Biscuits')).toBe('Snacks');
    expect(guessSection('gadget')).toBe('Other');
  });
  it('carries items over unticked with new ids', () => {
    const c = carryOver(items);
    expect(c).toHaveLength(4);
    expect(c.every((i) => !i.done && !items.some((o) => o.id === i.id))).toBe(true);
    expect(c[0]).toMatchObject({ name: 'Milk', qty: '2 L', price: 120 });
  });
});

describe('wishlist', () => {
  const now = new Date(2026, 11, 6, 12); // created 3 days ago
  it('asks to wait 7 days before a big purchase', () => {
    expect(waitLeft(wish({ price: 8000, status: 'Wanted' }), now)).toBe(4);
    expect(waitLeft(wish({ price: 8000 }), new Date(2026, 11, 12, 12))).toBe(0);
    expect(waitLeft(wish({ price: 800 }), now)).toBe(0);
    expect(waitLeft(wish({ price: 8000, status: 'Bought' }), now)).toBe(0);
  });
  it('totals this month’s wants only', () => {
    const list = [wish({ price: 500, need: 'Want' }), wish({ price: 200, need: 'Need' }), wish({ price: 300, need: 'Want' }, { createdAt: new Date(2026, 10, 3).getTime() }), wish({ price: 100, need: 'Want' }, { deletedAt: 1 })];
    expect(monthWants(list, now)).toBe(500);
  });
  it('writes a shareable list without bought items', () => {
    const t = wishText([wish({ price: 1500, link: 'https://x.test' }), wish({ price: 99, status: 'Bought' }, { title: 'Pen' })]);
    expect(t).toBe('My wishlist\n\n- Headphones ₹1,500 https://x.test\n\nTotal ₹1,500\n');
    expect(wishText([])).toBe('');
  });
});
