import { blankNote } from '../../db/queries';
import type { Template } from '../../db/types';
import { eventsByDay } from './calendar';

const tpl = (id?: string): Template | undefined => {
  if (id === 'bill') return { id: 'bill', name: 'Bill', emoji: '', group: '', builtIn: true, kind: 'bill', order: 0, schema: [{ id: 'due', label: 'Due', type: 'date', feed: 'bill' }] };
  if (id === 'bday') return { id: 'bday', name: 'Birthday', emoji: '', group: '', builtIn: true, kind: 'custom', order: 0, schema: [{ id: 'date', label: 'Date', type: 'date', feed: 'birthday' }] };
  if (id === 'meet') return { id: 'meet', name: 'Meeting', emoji: '', group: '', builtIn: true, kind: 'meeting', order: 0, schema: [{ id: 'acts', label: 'Actions', type: 'rows', columns: [{ id: 'due', label: 'Due', type: 'date', feed: 'due' }] }] };
  return undefined;
};
const from = new Date(2026, 11, 1), to = new Date(2026, 11, 31);

describe('eventsByDay', () => {
  it('places reminders, bills, rows and yearly birthdays on their day', () => {
    const rem = { ...blankNote(), title: 'Call mom', remindAt: new Date(2026, 11, 6, 18).getTime() };
    const bill = { ...blankNote(), templateId: 'bill', title: 'Rent', fields: { due: '2026-12-05' } };
    const bday = { ...blankNote(), templateId: 'bday', title: 'Asha', fields: { date: '1995-12-20' } };
    const meet = { ...blankNote(), templateId: 'meet', title: 'Sync', fields: { acts: [{ id: 'r', text: 'Send deck', due: '2026-12-09' }] } };
    const r = eventsByDay([rem, bill, bday, meet], tpl, from, to);
    expect(r['2026-12-06'][0]).toMatchObject({ label: 'Call mom', kind: 'reminder' });
    expect(r['2026-12-05'][0].kind).toBe('bill');
    expect(r['2026-12-20'][0].kind).toBe('birthday');
    expect(r['2026-12-09'][0]).toMatchObject({ label: 'Send deck', kind: 'due' });
  });
  it('marks paid bills and done rows as done, and skips archived, trashed and out-of-range', () => {
    const paid = { ...blankNote(), templateId: 'bill', title: 'Paid', fields: { due: '2026-12-02', status: 'Paid' } };
    const arch = { ...blankNote(), templateId: 'bill', archived: true, fields: { due: '2026-12-03' } };
    const trash = { ...blankNote(), templateId: 'bill', deletedAt: 1, fields: { due: '2026-12-04' } };
    const far = { ...blankNote(), templateId: 'bill', fields: { due: '2027-02-01' } };
    const r = eventsByDay([paid, arch, trash, far], tpl, from, to);
    expect(r['2026-12-02'][0].done).toBe(true);
    expect(Object.keys(r)).toEqual(['2026-12-02']);
  });
  it('lists open items before done ones', () => {
    const a = { ...blankNote(), templateId: 'bill', title: 'A', fields: { due: '2026-12-10', status: 'Paid' } };
    const b = { ...blankNote(), templateId: 'bill', title: 'B', fields: { due: '2026-12-10' } };
    expect(eventsByDay([a, b], tpl, from, to)['2026-12-10'].map((e) => e.label)).toEqual(['B', 'A']);
  });
});
