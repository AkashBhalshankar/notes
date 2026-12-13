import { parseWhen } from '../../today/parse';

/** A reminder time spotted in what was just typed, like "call Riya tomorrow 5pm". Looks at the last few lines only. */
export function detectWhen(text: string, now = new Date()): number | undefined {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean).slice(-3).reverse();
  for (const line of lines) {
    if (line.length > 160) continue;
    const { at, rest } = parseWhen(line, now);
    if (at !== undefined && at > now.getTime() && rest !== line.replace(/\s+/g, ' ')) return at;
  }
  return undefined;
}

/** Words that point to a tag. Everything runs on the phone: no AI and no network. */
const TOPICS: [tag: string, words: string[]][] = [
  ['shopping', ['buy', 'grocery', 'groceries', 'milk', 'eggs', 'rice', 'vegetables', 'order', 'supermarket']],
  ['work', ['meeting', 'client', 'deadline', 'project', 'email', 'report', 'standup', 'sprint', 'boss', 'office']],
  ['money', ['rent', 'bill', 'emi', 'salary', 'paid', 'invoice', 'budget', 'rupees', 'tax', '₹']],
  ['health', ['doctor', 'medicine', 'gym', 'workout', 'diet', 'water', 'sleep', 'walk', 'yoga', 'tablet']],
  ['study', ['exam', 'chapter', 'revise', 'assignment', 'lecture', 'homework', 'syllabus', 'notes', 'class']],
  ['travel', ['trip', 'flight', 'ticket', 'hotel', 'train', 'packing', 'passport', 'visa', 'booking']],
  ['ideas', ['idea', 'maybe', 'what if', 'brainstorm', 'concept', 'prototype']],
  ['birthday', ['birthday', 'bday', 'gift', 'party', 'cake', 'celebrate']],
  ['food', ['recipe', 'cook', 'dinner', 'lunch', 'breakfast', 'restaurant', 'ingredients']],
  ['home', ['clean', 'repair', 'plumber', 'electrician', 'furniture', 'laundry', 'rent']],
  ['journal', ['grateful', 'gratitude', 'felt', 'today i', 'mood', 'reflection']],
];

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}₹]+/gu) ?? [];

/** Up to 4 tags to offer: tags you already use that appear in the text, then topics found by keyword. */
export function suggestTags(title: string, text: string, have: string[], known: string[], max = 4): string[] {
  const body = `${title} ${text}`.toLowerCase();
  const ws = new Set(words(body));
  const skip = new Set(have.map((t) => t.toLowerCase()));
  const out: string[] = [];
  const add = (t: string) => { if (!skip.has(t) && !out.includes(t) && out.length < max) out.push(t); };
  for (const t of known) { const k = t.toLowerCase(); if (k.length >= 3 && (ws.has(k) || body.includes(` ${k} `))) add(k); }
  for (const [tag, kws] of TOPICS) {
    const hits = kws.filter((k) => (k.includes(' ') ? body.includes(k) : ws.has(k))).length;
    if (hits >= (ws.size < 12 ? 1 : 2) || known.map((x) => x.toLowerCase()).includes(tag) && hits >= 1) add(tag);
  }
  return out;
}
