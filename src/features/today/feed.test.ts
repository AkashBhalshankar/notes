import { blankNote } from '../../db/queries';
import type { Template } from '../../db/types';
import { buildToday, dayPick } from './feed';

const now = new Date(2025, 11, 10, 14, 0);
const T = (o: Partial<Template> & { id: string }): Template => ({
  name: o.id, emoji: '', group: '', builtIn: true, kind: 'custom', schema: [], order: 0, ...o,
});
const bill = T({ id: 'bill', schema: [{ id: 'due', label: 'Due', type: 'date', feed: 'bill' }] });
const bday = T({ id: 'bday', schema: [{ id: 'd', label: 'Date', type: 'date', feed: 'birthday' }] });
const exam = T({ id: 'exam', schema: [{ id: 'd', label: 'Exam date', type: 'date', feed: 'exam' }] });
const formula = T({ id: 'formula', cardOfDay: true });
const priv = T({ id: 'priv', private: true });
const tpl = (id?: string) => [bill, bday, exam, formula, priv].find((t) => t.id === id);
const at = (y: number, m: number, d: number, h = 9) => new Date(y, m - 1, d, h).getTime();

describe('buildToday', () => {
  it('reminders: overdue, later today, done today; skips tomorrow and trashed', () => {
    const notes = [
      blankNote({ id: 'o', remindAt: at(2025, 12, 9) }),
      blankNote({ id: 't', remindAt: at(2025, 12, 10, 18) }),
      blankNote({ id: 'd', remindAt: at(2025, 12, 10, 8), remindFired: true }),
      blankNote({ id: 'x', remindAt: at(2025, 12, 11) }),
      blankNote({ id: 'z', remindAt: at(2025, 12, 10, 18), deletedAt: 1 }),
    ];
    expect(buildToday(notes, tpl, now).reminders.map((r) => [r.note.id, r.state])).toEqual([['o', 'overdue'], ['d', 'done'], ['t', 'today']]);
  });
  it('bills within a week or overdue; paid and far-off hidden', () => {
    const mk = (id: string, due: string, status = 'Pending') => blankNote({ id, templateId: 'bill', fields: { due, status } });
    const d = buildToday([mk('a', '2025-12-12'), mk('b', '2025-12-08'), mk('c', '2025-12-30'), mk('p', '2025-12-11', 'Paid')], tpl, now);
    expect(d.bills.map((b) => [b.note.id, b.days])).toEqual([['b', -2], ['a', 2]]);
  });
  it('birthdays recur yearly, within 7 days', () => {
    const mk = (id: string, date: string) => blankNote({ id, templateId: 'bday', fields: { d: date } });
    const d = buildToday([mk('soon', '1990-12-14'), mk('far', '1990-03-01'), mk('today', '2001-12-10')], tpl, now);
    expect(d.birthdays.map((b) => [b.note.id, b.days])).toEqual([['today', 0], ['soon', 4]]);
  });
  it('exam countdown only for future dates', () => {
    const mk = (id: string, date: string) => blankNote({ id, templateId: 'exam', fields: { d: date } });
    const d = buildToday([mk('up', '2026-01-19'), mk('past', '2025-11-01')], tpl, now);
    expect(d.exams.map((e) => [e.note.id, e.days])).toEqual([['up', 40]]);
  });
  it('action items with a due date feed Today unless done', () => {
    const meeting = T({ id: 'meeting', schema: [{ id: 'actions', label: 'Actions', type: 'rows', columns: [
      { id: 'text', label: 'Action', type: 'text' }, { id: 'due', label: 'Due', type: 'date', feed: 'due' }, { id: 'done', label: 'Done', type: 'checkbox' }] }] });
    const n = blankNote({ id: 'm', title: 'Sync', templateId: 'meeting', fields: { actions: [
      { id: '1', text: 'Send deck', owner: 'Ravi', due: '2025-12-11', done: false },
      { id: '2', text: 'Done thing', due: '2025-12-11', done: true },
      { id: '3', text: 'Far off', due: '2026-02-01' },
      { id: '4', text: 'No date' },
    ] } });
    const d = buildToday([n], (id) => (id === 'meeting' ? meeting : undefined), now);
    expect(d.due.map((x) => [x.label, x.days, x.detail])).toEqual([['Send deck', 1, 'Sync · Ravi']]);
  });
  it('on this day excludes this year, locked and private', () => {
    const mk = (id: string, y: number, o: object = {}) => blankNote({ id, createdAt: new Date(y, 11, 10, 7).getTime(), ...o });
    const d = buildToday([mk('old', 2023), mk('new', 2025), mk('lock', 2022, { locked: true }), mk('pv', 2022, { templateId: 'priv' })], tpl, now);
    expect(d.onThisDay.map((o) => [o.note.id, o.years])).toEqual([['old', 2]]);
  });
  it('card of the day is stable within a day', () => {
    const notes = [1, 2, 3].map((i) => blankNote({ id: 'f' + i, templateId: 'formula', createdAt: i }));
    const a = buildToday(notes, tpl, now).card?.id;
    expect(a).toBeDefined();
    expect(buildToday(notes, tpl, new Date(2025, 11, 10, 22)).card?.id).toBe(a);
    expect(dayPick(3, now)).toBe(dayPick(3, new Date(2025, 11, 10, 1)));
  });
});

describe('people follow-ups', () => {
  it('shows people due within 3 days or overdue, hides followed up', () => {
    const p = (id: string, d: number, extra = {}) => ({ id, name: id, followUpAt: new Date(2025, 11, 10 + d, 9).getTime(), createdAt: 1, ...extra });
    const d = buildToday([], tpl, now, [p('late', -2), p('soon', 2), p('far', 9), p('done', 0, { followedUp: true })]);
    expect(d.peopleFollowups.map((x) => [x.person.id, x.days])).toEqual([['late', -2], ['soon', 2]]);
  });
});
