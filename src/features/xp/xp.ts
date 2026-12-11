import type { Note } from '../../db/types';
import { streakDays } from '../today/streak';

export interface Badge { id: string; name: string; hint: string; emoji: string; got: boolean }
export interface Progress {
  xp: number; level: number; into: number; need: number; streak: number;
  stats: { notes: number; ticked: number; pinned: number; decorated: number; linked: number };
  badges: Badge[];
}

/** XP needed in total to reach a level. Level 1 is 0, level 2 is 50, level 3 is 150, and so on. */
export const xpFor = (level: number) => 25 * level * (level - 1);
export const levelOf = (xp: number) => Math.floor((1 + Math.sqrt(1 + (xp * 4) / 25)) / 2);

const decorated = (n: Note) => !!(n.stickers?.length || n.tape || n.frame || n.stamp || n.mood !== undefined || n.cover || n.grad !== undefined || n.titleFx || n.emoji);

/** Everything is worked out from the notes themselves. Nothing extra is stored, so it can never drift. */
export function progress(all: Note[], now = new Date()): Progress {
  const notes = all.filter((n) => n.deletedAt === undefined);
  const ticked = notes.reduce((s, n) => s + (n.items ?? []).filter((i) => i.done).length, 0);
  const pinned = notes.filter((n) => n.pinned).length;
  const deco = notes.filter(decorated).length;
  const linked = notes.filter((n) => n.html.includes('data-note-id')).length;
  const streak = streakDays(notes.map((n) => n.updatedAt), now);
  const xp = notes.length * 10 + ticked * 3 + streak * 8 + pinned * 2 + deco * 4 + linked * 5;
  const level = levelOf(xp);
  const hours = notes.map((n) => new Date(n.createdAt).getHours());
  const badges: Badge[] = [
    { id: 'first', name: 'First note', hint: 'Write 1 note', emoji: '📝', got: notes.length >= 1 },
    { id: 'ten', name: 'Ten up', hint: 'Write 10 notes', emoji: '🔟', got: notes.length >= 10 },
    { id: 'fifty', name: 'Wall full', hint: 'Write 50 notes', emoji: '🧱', got: notes.length >= 50 },
    { id: 's3', name: 'On a roll', hint: '3-day streak', emoji: '🔥', got: streak >= 3 },
    { id: 's7', name: 'Week warrior', hint: '7-day streak', emoji: '⚡', got: streak >= 7 },
    { id: 's30', name: 'Unstoppable', hint: '30-day streak', emoji: '🏆', got: streak >= 30 },
    { id: 'owl', name: 'Night owl', hint: 'Start a note between midnight and 4 am', emoji: '🦉', got: hours.some((h) => h < 4) },
    { id: 'bird', name: 'Early bird', hint: 'Start a note between 5 and 7 am', emoji: '🐦', got: hours.some((h) => h >= 5 && h < 7) },
    { id: 'tick', name: 'Tick master', hint: 'Tick 50 tasks', emoji: '✅', got: ticked >= 50 },
    { id: 'deco', name: 'Stylist', hint: 'Decorate 5 notes', emoji: '🎨', got: deco >= 5 },
    { id: 'pin', name: 'Pin pro', hint: 'Pin 3 notes', emoji: '📌', got: pinned >= 3 },
    { id: 'link', name: 'Connector', hint: 'Link two notes together', emoji: '🔗', got: linked >= 1 },
  ];
  return { xp, level, into: xp - xpFor(level), need: xpFor(level + 1) - xpFor(level), streak, stats: { notes: notes.length, ticked, pinned, decorated: deco, linked }, badges };
}

const QUOTES = [
  'Small notes, big memory.', 'Write it down, let your brain rest.', 'Done is a good colour on you.', 'One tick at a time.',
  'Messy notes beat perfect plans.', 'Future you will say thanks.', 'Start ugly, fix later.', 'Ideas leave fast. Catch them.',
  'A line a day builds a book.', 'Be kind to tomorrow’s you.', 'Clear head, full wall.', 'Plan lightly, begin today.',
  'Tiny wins stack up.', 'Today is a fresh sticky.', 'Done beats perfect.', 'Write first, judge never.',
  'Breathe, then begin.', 'Your streak is a story.', 'Stay curious, jot it down.', 'Focus is a superpower.',
  'Rest is part of the work.', 'Courage is writing the first line.', 'Make today easy to start.', 'Good notes are kind notes.',
  'Little by little, a lot.', 'Pick one thing. Do it well.', 'Read it twice, write it once.', 'Every page begins blank.',
  'Dream big, note small.', 'Progress, not pressure.',
];
export const quoteFor = (d: Date) => QUOTES[(d.getFullYear() * 366 + d.getMonth() * 31 + d.getDate()) % QUOTES.length];

const DAY_COLORS: { name: string; hex: string }[] = [
  { name: 'Mango', hex: '#f5a623' }, { name: 'Sky', hex: '#4aa3ff' }, { name: 'Mint', hex: '#2fbf8a' }, { name: 'Rose', hex: '#ec5f8d' },
  { name: 'Lilac', hex: '#9b7bff' }, { name: 'Coral', hex: '#ff6f61' }, { name: 'Lime', hex: '#8cc63f' }, { name: 'Ocean', hex: '#1a8fc4' },
  { name: 'Saffron', hex: '#ff9933' }, { name: 'Plum', hex: '#9b3d8f' }, { name: 'Teal', hex: '#1aa6a6' }, { name: 'Sunrise', hex: '#ff8a5c' },
  { name: 'Berry', hex: '#c2306a' }, { name: 'Sand', hex: '#d9b26f' },
];
/** One colour per day, so the app feels a little different each morning. */
export const colorOfDay = (d: Date) => DAY_COLORS[(d.getFullYear() * 366 + d.getMonth() * 31 + d.getDate()) % DAY_COLORS.length];

export const DAY_TEMPLATES: Record<'journal' | 'gratitude' | 'review', { title: (d: string) => string; html: string }> = {
  journal: { title: (d) => `Journal, ${d}`, html: '<p><strong>How was today?</strong></p><p></p><p><strong>One thing I learned</strong></p><p></p><p><strong>Tomorrow I will</strong></p><p></p>' },
  gratitude: { title: (d) => `Gratitude, ${d}`, html: '<p><strong>Three good things</strong></p><ol><li><p></p></li><li><p></p></li><li><p></p></li></ol><p><strong>Someone to thank</strong></p><p></p>' },
  review: { title: (d) => `Weekly review, week of ${d}`, html: '<p><strong>Wins</strong></p><ul><li><p></p></li></ul><p><strong>What slowed me down</strong></p><p></p><p><strong>Next week’s top 3</strong></p><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p></p></li><li data-type="taskItem" data-checked="false"><p></p></li><li data-type="taskItem" data-checked="false"><p></p></li></ul>' },
};

