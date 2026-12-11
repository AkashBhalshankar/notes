export type Tone = 'sweet' | 'funny' | 'formal';
export const TONES: [Tone, string][] = [['sweet', 'Sweet'], ['funny', 'Funny'], ['formal', 'Formal']];

/** A short birthday wish. `age` is the age being turned, when known. */
export function wish(name: string, tone: Tone, age?: number): string {
  const n = name.trim() || 'you';
  const a = age ? ` ${age}` : '';
  if (tone === 'funny') return `Happy birthday, ${n}! Another year older${a ? `, now officially${a}` : ''} and still somehow the best one in the group. Cake first, adulting later.`;
  if (tone === 'formal') return `Wishing you a very happy birthday, ${n}. May the year ahead bring you good health, success and happiness.`;
  return `Happy birthday, ${n}! Hope your day is full of love, good food and everything you wished for${a ? `. Here's to${a}` : ''}.`;
}
