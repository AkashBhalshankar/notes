import type { DateItem } from '../../db/types';
import { wish } from './wish';
import { buildIcs } from './ics';
import { holidaysByDay } from './holidays';
import { countdownText, datesByDay, daysUntil, dueReminders, nextDate, turning, upcoming } from './dates';

const b = (o: Partial<DateItem> = {}): DateItem => ({ id: 'b', type: 'birthday', title: 'Asha', date: '2000-03-10', createdAt: 0, ...o });
const plan = (o: Partial<DateItem> = {}): DateItem => ({ id: 'p', type: 'plan', title: 'Trip', date: '2026-06-20', createdAt: 0, ...o });

describe('dates', () => {
  it('rolls a birthday to next year once it has passed', () => {
    expect(nextDate(b(), new Date(2026, 2, 10)).getFullYear()).toBe(2026);
    expect(nextDate(b(), new Date(2026, 2, 11)).getFullYear()).toBe(2027);
    expect(daysUntil(b(), new Date(2026, 2, 8))).toBe(2);
  });
  it('computes the age being turned, unless the year is unknown', () => {
    expect(turning(b({ date: '1999-03-10' }), new Date(2026, 0, 1))).toBe(27);
    expect(turning(b({ noYear: true }), new Date(2026, 0, 1))).toBeUndefined();
    expect(turning(plan())).toBeUndefined();
  });
  it('words the countdown', () => {
    expect([0, 1, 5, -2].map(countdownText)).toEqual(['today', 'tomorrow', 'in 5 days', '2d ago']);
  });
  it('puts birthdays on every year in range and plans on their day', () => {
    const m = datesByDay([b(), plan()], new Date(2026, 2, 1), new Date(2026, 5, 30));
    expect(m['2026-03-10']).toHaveLength(1);
    expect(m['2026-06-20']?.[0].title).toBe('Trip');
  });
  it('lists upcoming items nearest first and drops past plans', () => {
    const r = upcoming([plan({ date: '2026-01-01' }), b(), b({ id: 'c', title: 'Zed', date: '1990-03-09' })], new Date(2026, 2, 8), 30);
    expect(r.map((x) => x.item.title)).toEqual(['Zed', 'Asha']);
  });
  it('fires each reminder once, at 9 am on its day', () => {
    const item = b({ remind: [1, 0] });
    expect(dueReminders([item], new Date(2026, 2, 9, 8, 0))).toHaveLength(0);
    expect(dueReminders([item], new Date(2026, 2, 9, 9, 30)).map((x) => x.lead)).toEqual([1]);
    const seen = b({ remind: [1, 0], notified: ['2026-03-10:1'] });
    expect(dueReminders([seen], new Date(2026, 2, 9, 10, 0))).toHaveLength(0);
    expect(dueReminders([seen], new Date(2026, 2, 10, 10, 0)).map((x) => x.lead)).toEqual([0]);
    expect(dueReminders([b({ remind: [0], notified: ['2026-03-10:0'] })], new Date(2026, 2, 11, 10, 0))).toHaveLength(0);
  });
  it('never reminds for a plan that has passed', () => {
    expect(dueReminders([plan({ remind: [0] })], new Date(2026, 6, 1, 10))).toHaveLength(0);
  });
});

describe('repeat, wish, ics, holidays', () => {
  it('repeats a weekly plan on every week in range and finds the next one', () => {
    const w = plan({ date: '2026-06-01', repeat: 'weekly' });
    const m = datesByDay([w], new Date(2026, 5, 1), new Date(2026, 5, 30));
    expect(Object.keys(m)).toEqual(['2026-06-01', '2026-06-08', '2026-06-15', '2026-06-22', '2026-06-29']);
    expect(nextDate(w, new Date(2026, 5, 10)).getDate()).toBe(15);
    expect(nextDate(plan({ date: '2026-06-01' }), new Date(2026, 5, 10)).getDate()).toBe(1);
  });
  it('keeps a monthly plan on the 31st from drifting', () => {
    const m = datesByDay([plan({ date: '2026-01-31', repeat: 'monthly' })], new Date(2026, 0, 1), new Date(2026, 3, 30));
    expect(Object.keys(m)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  });
  it('writes a wish for each tone, with the name', () => {
    for (const t of ['sweet', 'funny', 'formal'] as const) expect(wish('Asha', t, 25)).toContain('Asha');
  });
  it('builds an ics file with yearly birthdays, escaped text and alarms', () => {
    const ics = buildIcs([b({ title: 'Asha; B', remind: [1, 0] }), plan({ time: '18:30', place: 'Goa, India' })], new Date(2026, 0, 1));
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('RRULE:FREQ=YEARLY');
    expect(ics).toContain("SUMMARY:Asha\\; B's birthday");
    expect(ics).toContain('TRIGGER;RELATED=START:-PT15H');
    expect(ics).toContain('TRIGGER;RELATED=START:PT9H');
    expect(ics).toContain('DTSTART:20260620T183000');
    expect(ics).toContain('LOCATION:Goa\\, India');
    expect(ics.split('\r\n').length).toBeGreaterThan(10);
  });
  it('lists fixed holidays for each year in range', () => {
    const h = holidaysByDay(new Date(2026, 11, 20), new Date(2027, 0, 5));
    expect(h['2026-12-25']).toEqual(['Christmas']);
    expect(h['2027-01-01']).toBeDefined();
  });
});
