import type { Note } from '../../db/types';

const WEEK = 7 * 864e5;

/** Last seven days: notes written and checklist items ticked in notes touched that week. */
export function weeklyRecap(notes: Note[], now: Date): { written: number; ticked: number } {
  const since = now.getTime() - WEEK;
  const live = notes.filter((n) => !n.deletedAt);
  return {
    written: live.filter((n) => n.createdAt >= since).length,
    ticked: live.filter((n) => n.updatedAt >= since && !n.locked).reduce((sum, n) => sum + (n.items ?? []).filter((i) => i.done).length, 0),
  };
}

export const PROMPTS = [
  'one thing you are proud of this week', 'what made you smile today', 'a tiny win nobody saw', 'something you want to remember',
  'who do you want to thank', 'one thing to let go of', 'what would make tomorrow easier', 'a song stuck in your head',
  'what are you looking forward to', 'one thing you learned today', 'a place you want to visit', 'what did you do just for fun',
  'a goal for this month', 'a small thing that felt good',
];

/** One prompt per calendar day, stable through the day. */
export function dailyPrompt(now: Date): string {
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
  return PROMPTS[day % PROMPTS.length];
}
