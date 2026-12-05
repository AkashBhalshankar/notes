import type { Note } from '../../db/types';
import { buildReport, groupByYear, lateSummary, minutes, needsRest, nextAt, standupSections, weekKey } from './work';

const NOW = new Date(2026, 11, 6, 18, 0); // Sunday, ISO week 49 (Mon 30 Nov to Sun 6 Dec)
const note = (o: Partial<Note>): Note => ({ id: Math.random().toString(36), kind: 'custom', title: '', html: '', text: '', color: 0, font: 'sans', paper: 'plain', tags: [], pinned: false, home: false, order: 0, archived: false, locked: false, attachmentIds: [], createdAt: NOW.getTime(), updatedAt: 0, ...o });
const standup = (at: Date, y: string, t: string, b: string) => note({ templateId: 'standup', createdAt: at.getTime(), html: `<h2>Yesterday</h2><p>${y}</p><h2>Today</h2><ul><li><p>${t}</p></li></ul><h2>Blockers</h2><p>${b}</p>` });

describe('standupSections', () => {
  it('splits by heading and drops empty lines', () => {
    expect(standupSections('<h2>Yesterday</h2><p>Fixed login</p><p></p><h2>Blockers</h2><p>None</p>')).toEqual({ Yesterday: ['Fixed login'], Blockers: ['None'] });
  });
  it('reads list items', () => {
    expect(standupSections('<h2>Today</h2><ul><li><p>A</p></li><li><p>B</p></li></ul>').Today).toEqual(['A', 'B']);
  });
});

describe('buildReport', () => {
  const notes = [
    standup(new Date(2026, 11, 1, 10), 'Shipped invoice export', 'Review PRs', 'Waiting on design'),
    standup(new Date(2026, 11, 3, 10), 'Fixed login bug', 'Write tests', 'None'),
    standup(new Date(2026, 10, 20, 10), 'Last month thing', 'x', 'old blocker'),
    note({ templateId: 'meeting', title: 'Planning', fields: { date: '2026-12-02', actions: [{ id: '1', text: 'Send plan', owner: 'Me', done: true }, { id: '2', text: 'Book room', owner: 'Ravi', due: '2026-12-09', done: false }] } }),
  ];
  const text = buildReport(notes, NOW);
  it('has the week range and sections', () => {
    expect(text).toContain('Weekly status: 30 Nov to 6 Dec 2026');
    expect(text).toMatch(/Done\n- Shipped invoice export\n- Fixed login bug\n- Send plan \(Me\)/);
  });
  it('keeps real blockers, drops "None" and other weeks', () => {
    expect(text).toContain('Blockers\n- Waiting on design\n');
    expect(text).not.toContain('Last month thing');
    expect(text).not.toContain('old blocker');
  });
  it('plans next from the latest stand-up and open actions', () => {
    expect(text).toContain('Next\n- Write tests\n- Book room (Ravi), due 9 Dec');
  });
  it('says so when nothing is logged', () => {
    expect(buildReport([], NOW)).toContain('Done\n- Nothing logged');
  });
});

describe('groupByYear', () => {
  it('groups brag notes by their date, newest year and day first', () => {
    const b = (date: string) => note({ templateId: 'brag', fields: { date } });
    const r = groupByYear([b('2025-03-01'), b('2026-01-10'), b('2026-06-01'), note({ templateId: 'brag', deletedAt: 1 }), note({ templateId: 'x' })]);
    expect(r.map((y) => y.year)).toEqual([2026, 2025]);
    expect(r[0].items.map((i) => i.note.fields?.date)).toEqual(['2026-06-01', '2026-01-10']);
  });
});

describe('late hours', () => {
  const log = [{ day: '2026-12-01', time: '19:30' }, { day: '2026-12-02', time: '18:00' }, { day: '2026-12-03', time: '21:15' }, { day: '2026-11-20', time: '23:00' }, { day: '2026-12-04', time: 'bad' }];
  it('summarises this week only against the log-off time', () => {
    expect(lateSummary(log, '18:30', NOW)).toEqual({ entries: 3, lateDays: 2, lateMinutes: 60 + 165, latest: '21:15' });
  });
  it('reports no late days without a valid log-off time', () => {
    expect(lateSummary(log, '', NOW).lateDays).toBe(0);
  });
  it('parses times', () => {
    expect(minutes('18:30')).toBe(1110);
    expect(minutes('x')).toBeNaN();
  });
});

describe('needsRest', () => {
  it('flags two low weeks in a row', () => {
    expect(needsRest([{ week: '2026-W48', energy: 2, stress: 3 }, { week: '2026-W49', energy: 4, stress: 4 }], NOW)).toBe(true);
  });
  it('does not flag one good week, a gap, or old data', () => {
    expect(needsRest([{ week: '2026-W48', energy: 2, stress: 3 }, { week: '2026-W49', energy: 4, stress: 2 }], NOW)).toBe(false);
    expect(needsRest([{ week: '2026-W46', energy: 1, stress: 5 }, { week: '2026-W49', energy: 1, stress: 5 }], NOW)).toBe(false);
    expect(needsRest([{ week: '2026-W30', energy: 1, stress: 5 }, { week: '2026-W31', energy: 1, stress: 5 }], NOW)).toBe(false);
    expect(needsRest([{ week: '2026-W49', energy: 1, stress: 5 }], NOW)).toBe(false);
  });
  it('builds ISO week keys', () => {
    expect(weekKey(NOW)).toBe('2026-W49');
    expect(weekKey(new Date(2027, 0, 1))).toBe('2026-W53');
  });
});

describe('nextAt', () => {
  it('picks today if the time is ahead, otherwise tomorrow', () => {
    expect(new Date(nextAt('19:00', NOW)).getDate()).toBe(6);
    expect(new Date(nextAt('17:00', NOW)).getDate()).toBe(7);
  });
});
