import { buildBrief } from './brief';
import { blankNote } from '../../db/queries';
import type { DateItem } from '../../db/types';

const now = new Date(2026, 5, 10, 8, 0);
const bday = (title: string, d: Date): DateItem => ({ id: title, type: 'birthday', title, date: `2000-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, noYear: true, createdAt: 0 });

describe('buildBrief', () => {
  it('returns null when there is nothing to say', () => {
    expect(buildBrief([], [], now)).toBeNull();
  });
  it('counts open tasks, today reminders and birthdays, and skips locked notes', () => {
    const list = blankNote({ kind: 'checklist', items: [{ id: '1', text: 'a', done: false }, { id: '2', text: 'b', done: true }, { id: '3', text: 'c', done: false }] });
    const rem = blankNote({ remindAt: new Date(2026, 5, 10, 17, 0).getTime() });
    const secret = blankNote({ kind: 'checklist', locked: true, items: [{ id: '9', text: 'x', done: false }] });
    const b = buildBrief([list, rem, secret], [bday('Riya', now), bday('Meera', new Date(2026, 5, 11))], now)!;
    expect(b.body).toBe("1 reminder today · 2 open tasks · Riya's birthday today 🎂 · Meera's birthday tomorrow");
    expect(b.title).toBe('Good morning');
  });
});
