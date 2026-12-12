import { DEFAULT_CATEGORIES as C } from './categories';
import { parseDueDate, parseQuick, parseWhen } from './parse';

// Wednesday 10 Dec 2025, 14:00 local
const now = new Date(2025, 11, 10, 14, 0);
const hm = (t?: number) => (t ? new Date(t).toTimeString().slice(0, 5) : undefined);
const day = (t?: number) => (t ? new Date(t).getDate() : undefined);

describe('birthday quick-add', () => {
  it("Riya's birthday 12 mar", () => {
    const r = parseQuick("Riya's birthday 12 mar", C, now)!;
    expect(r).toMatchObject({ kind: 'birthday', label: "Riya's birthday, 12 Mar", birthday: { name: 'Riya', date: '2000-03-12', noYear: true } });
  });
  it('birthday Amit 5th june 1995 keeps the year', () => {
    expect(parseQuick('birthday Amit 5th june 1995', C, now)!.birthday).toEqual({ name: 'Amit', date: '1995-06-05', noYear: false });
  });
  it('an ordinary sentence stays a note', () => {
    expect(parseQuick('plan the birthday party', C, now)!.kind).toBe('note');
  });
});

describe('parseQuick rules', () => {
  it('expense: spent 250 on lunch', () => {
    const r = parseQuick('spent 250 on lunch', C, now)!;
    expect(r).toMatchObject({ kind: 'expense', templateId: 'expense', label: 'Expense ₹250, Food' });
    expect(r.fields).toMatchObject({ amount: 250, category: 'Food', date: '2025-12-10' });
  });
  it('expense: rupee sign, k suffix, unknown category, no description', () => {
    expect(parseQuick('paid ₹1,200 for auto', C, now)!.label).toBe('Expense ₹1,200, Transport');
    expect(parseQuick('spent 1.5k on movie', C, now)!.fields).toMatchObject({ amount: 1500, category: 'Other' });
    expect(parseQuick('spent 90', C, now)).toMatchObject({ kind: 'expense', title: 'Expense' });
  });
  it('reminder: remind me call mom 6pm', () => {
    const r = parseQuick('remind me call mom 6pm', C, now)!;
    expect(r.kind).toBe('reminder');
    expect(r.title).toBe('Call mom');
    expect(hm(r.remindAt)).toBe('18:00');
    expect(day(r.remindAt)).toBe(10);
  });
  it('reminder: past time rolls to tomorrow; tomorrow default 9am; relative', () => {
    expect(day(parseQuick('remind me gym 8am', C, now)!.remindAt)).toBe(11);
    const t = parseQuick('remind me to pay rent tomorrow', C, now)!;
    expect([day(t.remindAt), hm(t.remindAt)]).toEqual([11, '09:00']);
    expect(hm(parseQuick('remind me tea in 30 minutes', C, now)!.remindAt)).toBe('14:30');
    expect(hm(parseQuick('remind me call dad at 18:45', C, now)!.remindAt)).toBe('18:45');
  });
  it('list: milk, eggs, bread', () => {
    const r = parseQuick('milk, eggs, bread', C, now)!;
    expect(r).toMatchObject({ kind: 'list', items: ['Milk', 'Eggs', 'Bread'], label: 'Shopping list, 3 items' });
    expect(parseQuick('buy rice, dal and oil, salt', C, now)!.items).toEqual(['Rice', 'Dal', 'Oil', 'Salt']);
  });
  it('list: does not hijack sentences', () => {
    expect(parseQuick('Hi, how are you doing today', C, now)!.kind).toBe('note');
    expect(parseQuick('meeting went well, need to follow up with the client next week', C, now)!.kind).toBe('note');
  });
  it('bill: bill electricity 1200 on 10th', () => {
    const r = parseQuick('bill electricity 1200 on 10th', C, now)!;
    expect(r).toMatchObject({ kind: 'bill', templateId: 'bill', title: 'Electricity' });
    expect(r.fields).toMatchObject({ amount: 1200, due: '2025-12-10', status: 'Pending' });
    expect(r.label).toBe('Bill: Electricity ₹1,200, due 10 Dec');
  });
  it('bill: later day, past day rolls to next month, no date, amount first', () => {
    expect(parseQuick('bill rent 15000 due 1st', C, now)!.fields).toMatchObject({ amount: 15000, due: '2026-01-01' });
    expect(parseQuick('bill wifi 700 on 25th', C, now)!.fields).toMatchObject({ due: '2025-12-25' });
    expect(parseQuick('bill wifi 700', C, now)!.fields).toMatchObject({ due: '' });
    expect(parseQuick('bill 450 water on 12th', C, now)!.fields).toMatchObject({ amount: 450, due: '2025-12-12' });
  });
  it('lent / borrowed', () => {
    const r = parseQuick('lent 500 to Ravi', C, now)!;
    expect(r).toMatchObject({ kind: 'lent', label: 'Lent ₹500 to Ravi' });
    expect(r.fields).toMatchObject({ person: 'Ravi', amount: 500, direction: 'Lent', status: 'Pending' });
    expect(parseQuick('borrowed 300 from amit', C, now)!.fields).toMatchObject({ person: 'Amit', direction: 'Borrowed' });
  });
  it('falls back to a plain note, ignores empty input', () => {
    expect(parseQuick('Ideas for the blog post', C, now)).toMatchObject({ kind: 'note', text: 'Ideas for the blog post' });
    expect(parseQuick('   ', C, now)).toBeNull();
  });
});

describe('parseWhen / parseDueDate', () => {
  it('weekday and tonight', () => {
    const w = parseWhen('call bank friday 11am', now);
    expect(w.rest).toBe('call bank');
    expect([day(w.at), hm(w.at)]).toEqual([12, '11:00']);
    expect(hm(parseWhen('dinner tonight', now).at)).toBe('20:00');
  });
  it('no time means no date', () => expect(parseWhen('just a note', now)).toEqual({ rest: 'just a note' }));
  it('due date forms', () => {
    expect(parseDueDate('15 jan', now)).toEqual(new Date(2026, 0, 15));
    expect(parseDueDate('31st', new Date(2026, 1, 5))).toEqual(new Date(2026, 1, 28));
    expect(parseDueDate('whenever', now)).toBeUndefined();
  });
});
