import type { Note, Template } from '../../db/types';

export const CARD_TEMPLATES = ['formula', 'definition', 'facts', 'mistake'];
export interface Card { key: string; noteId: string; front: string; back: string; subject: string; source: 'card' | 'keypoint' }
export type Known = Record<string, 'known' | 'unknown'>;

const firstLine = (n: Note) => n.title || n.text.split('\n')[0] || 'Untitled';
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Revision cards: one per card note, plus one per key point of a study note (front heading, back detail). */
export function buildCards(notes: Note[], tpl: (id?: string) => Template | undefined): Card[] {
  const out: Card[] = [];
  for (const n of notes) {
    if (n.deletedAt !== undefined || n.archived || n.locked || !n.templateId) continue;
    const subject = str(n.fields?.subject) || 'General';
    if (CARD_TEMPLATES.includes(n.templateId) && tpl(n.templateId)) {
      const back = n.templateId === 'mistake'
        ? [str(n.fields?.wrong) && `Wrong: ${str(n.fields?.wrong)}`, str(n.fields?.fix) && `Fix: ${str(n.fields?.fix)}`].filter(Boolean).join('\n')
        : n.text;
      out.push({ key: n.id, noteId: n.id, front: firstLine(n), back: back || 'No details yet.', subject, source: 'card' });
    }
    const kp = n.fields?.keypoints;
    if (Array.isArray(kp)) {
      for (const r of kp as { id?: string; heading?: unknown; detail?: unknown }[]) {
        if (r?.id && str(r.heading)) out.push({ key: `${n.id}:${r.id}`, noteId: n.id, front: str(r.heading), back: str(r.detail) || 'No detail yet.', subject, source: 'keypoint' });
      }
    }
  }
  return out;
}

export const subjects = (cards: Card[]) => [...new Set(cards.map((c) => c.subject))].sort();

/** Review order: unknown and unseen first, known last. */
export function reviewOrder(cards: Card[], known: Known): Card[] {
  const rank = (c: Card) => (known[c.key] === 'known' ? 1 : 0);
  return [...cards].sort((a, b) => rank(a) - rank(b));
}
