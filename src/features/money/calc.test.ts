import type { Note } from '../../db/types';
import { byCategory, cycleQty, expensesToCsv, lastMonths, monthBill, nextDue, owedSummary, settleUp, toExpenses, totalFor } from './calc';

const note = (o: Partial<Note>): Note => ({ id: Math.random().toString(36), kind: 'custom', title: '', html: '', text: '', color: 0, font: 'sans', paper: 'plain', tags: [], pinned: false, home: false, order: 0, archived: false, locked: false, attachmentIds: [], createdAt: new Date(2026, 11, 6).getTime(), updatedAt: 0, ...o });
const exp = (title: string, fields: Record<string, unknown>, o: Partial<Note> = {}) => note({ templateId: 'expense', title, fields, ...o });

describe('expenses', () => {
  const notes = [
    exp('Lunch', { amount: 250, category: 'Food', date: '2026-12-06' }),
    exp('Auto', { amount: 80, category: 'Transport', date: '2026-12-06' }),
    exp('Old', { amount: 1000, category: 'Food', date: '2026-11-20' }),
    exp('No date', { amount: 20, category: '' }),
    exp('Deleted', { amount: 999 }, { deletedAt: 1 }),
    exp('Bad', { amount: 'abc' }),
    note({ templateId: 'bill', fields: { amount: 5 } }),
  ];
  const list = toExpenses(notes);
  it('keeps only valid, live expenses and falls back to the created day', () => {
    expect(list).toHaveLength(4);
    expect(list.find((e) => e.title === 'No date')).toMatchObject({ day: '2026-12-06', category: 'Other' });
  });
  it('totals by day and month, and by category', () => {
    expect(totalFor(list, '2026-12-06')).toBe(350);
    expect(totalFor(list, '2026-12')).toBe(350);
    expect(totalFor(list, '2026-11')).toBe(1000);
    expect(byCategory(list)[0]).toEqual({ category: 'Food', total: 1250 });
  });
  it('gives the last months oldest first, with empty months as zero', () => {
    const m = lastMonths(list, new Date(2026, 11, 6), 3);
    expect(m.map((x) => x.month)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(m.map((x) => x.total)).toEqual([0, 1000, 350]);
  });
});

describe('expensesToCsv', () => {
  it('quotes commas and quotes, and defuses formulas', () => {
    const csv = expensesToCsv([
      { id: '1', title: 'Tea, snacks', amount: 40, category: 'Food', paidBy: 'UPI', day: '2026-12-02' },
      { id: '2', title: '=HYPERLINK("x")', amount: 5, category: '+cmd', paidBy: '', day: '2026-12-01' },
    ]);
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe('Date,Title,Amount,Category,Paid by');
    expect(lines[1]).toBe(`2026-12-01,"'=HYPERLINK(""x"")",5,'+cmd,`);
    expect(lines[2]).toBe('2026-12-02,"Tea, snacks",40,Food,UPI');
  });
});

describe('settleUp', () => {
  it('works out who owes whom', () => {
    const r = settleUp(['Asha', 'Ben', 'Chitra'], [{ paidBy: 'Asha', amount: 900 }, { paidBy: 'ben', amount: 300 }]);
    expect(r.total).toBe(1200);
    expect(r.perHead).toBe(400);
    expect(r.transfers).toEqual([{ from: 'Chitra', to: 'Asha', amount: 400 }, { from: 'Ben', to: 'Asha', amount: 100 }]);
  });
  it('adds payers who are not listed as members, and ignores empty or bad rows', () => {
    const r = settleUp(['A'], [{ paidBy: 'B', amount: 100 }, { paidBy: '', amount: 50 }, { paidBy: 'A', amount: NaN }]);
    expect(r.transfers).toEqual([{ from: 'A', to: 'B', amount: 50 }]);
  });
  it('leaves everyone level with no transfers when nothing is spent', () => {
    expect(settleUp(['A', 'B'], []).transfers).toEqual([]);
  });
  it('settles an uneven split to the paisa', () => {
    const r = settleUp(['A', 'B', 'C'], [{ paidBy: 'A', amount: 100 }]);
    expect(r.transfers.reduce((a, t) => a + t.amount, 0)).toBeCloseTo(66.67, 1);
  });
});

describe('nextDue', () => {
  it('moves monthly and yearly bills forward and clamps month end', () => {
    expect(nextDue('2026-12-05', 'Monthly')).toBe('2027-01-05');
    expect(nextDue('2026-01-31', 'Monthly')).toBe('2026-02-28');
    expect(nextDue('2026-12-05', 'Yearly')).toBe('2027-12-05');
    expect(nextDue('2026-12-05', 'None')).toBeUndefined();
    expect(nextDue('', 'Monthly')).toBeUndefined();
  });
});

describe('owedSummary', () => {
  it('nets lent against borrowed per person and skips settled', () => {
    const l = (person: string, amount: number, direction: string, status = 'Pending') => note({ templateId: 'lent', fields: { person, amount, direction, status } });
    const r = owedSummary([l('Ravi', 500, 'Lent'), l('ravi', 200, 'Borrowed'), l('Ravi', 900, 'Lent', 'Settled'), l('Sam', 100, 'Borrowed')]);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ person: 'Ravi', net: 300 });
    expect(r[1]).toMatchObject({ person: 'Sam', net: -100 });
  });
});

describe('milk and maid', () => {
  it('cycles quantities per unit', () => {
    expect(cycleQty('day', 0)).toBe(1);
    expect(cycleQty('day', 1)).toBe(0);
    expect(cycleQty('litre', 0)).toBe(0.5);
    expect(cycleQty('litre', 2)).toBe(0);
    expect(cycleQty('litre', 7)).toBe(0.5);
  });
  it('bills only the month asked, at the current rate', () => {
    const marks = { milk: { '2026-12-01': 1, '2026-12-02': 1.5, '2026-12-03': 0, '2026-11-30': 2 } };
    const item = { id: 'milk', name: 'Milk', rate: 62, unit: 'litre' as const };
    expect(monthBill(item, marks, '2026-12')).toEqual({ days: 2, qty: 2.5, amount: 155 });
    expect(monthBill({ ...item, id: 'none' }, marks, '2026-12')).toEqual({ days: 0, qty: 0, amount: 0 });
  });
});
