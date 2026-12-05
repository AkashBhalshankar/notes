import type { Note } from '../../db/types';
import { streak } from '../study/stats';

export const STAGES = ['Applied', 'Interview', 'Offer', 'Rejected'] as const;
export type Stage = (typeof STAGES)[number];

const live = (n: Note) => n.deletedAt === undefined && !n.archived;
export const applications = (notes: Note[]) => notes.filter((n) => n.templateId === 'jobapp' && live(n));

/** A card with no or unknown status counts as Applied. */
export const stageOf = (n: Note): Stage => STAGES.find((s) => s === n.fields?.status) ?? 'Applied';

/** Applications per applied-on day (yyyy-MM-dd). */
export function appliedCounts(notes: Note[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const n of applications(notes)) {
    const d = String(n.fields?.applied ?? '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) m.set(d, (m.get(d) ?? 0) + 1);
  }
  return m;
}

/** Days in a row that met the goal. Today may still be short without breaking the streak. */
export function goalStreak(counts: Map<string, number>, goal: number, today: Date): number {
  if (goal <= 0) return 0;
  return streak(new Set([...counts].filter(([, c]) => c >= goal).map(([d]) => d)), today);
}

export interface Msg { id: string; name: string; text: string }
export const DEFAULT_MESSAGES: Msg[] = [
  { id: 'followup', name: 'Follow-up', text: 'Hi {name},\n\nI applied for the {role} role at {company} on {date} and wanted to check on the status. I am still very interested and happy to share anything that helps.\n\nThank you,\n{me}' },
  { id: 'referral', name: 'Referral ask', text: 'Hi {name},\n\nI saw an opening for {role} at {company} and think my background is a good fit. Would you be open to referring me? I can send my resume and a short note.\n\nThanks a lot,\n{me}' },
  { id: 'thanks', name: 'Thank-you after interview', text: 'Hi {name},\n\nThank you for your time today. I enjoyed learning about the {role} role at {company} and our discussion made me more excited about it.\n\nBest regards,\n{me}' },
];

/** Placeholder names used in a message, in order, without repeats. */
export const placeholdersIn = (text: string): string[] => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];

/** Fill {name}-style placeholders. Empty or unknown ones stay visible so nothing is silently dropped. */
export const fillPlaceholders = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (all, k: string) => values[k]?.trim() || all);

export interface OfferRow { note: Note; company: string; role: string; location: string; fixed: number; variable: number; bonus: number; ctc: number; notice: string; pros: string; cons: string }
const num = (v: unknown) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : 0);

/** Offer notes for the comparison table, best total CTC first. */
export function compareOffers(notes: Note[]): OfferRow[] {
  return notes.filter((n) => n.templateId === 'joboffer' && live(n)).map((n) => {
    const f = n.fields ?? {};
    const fixed = num(f.fixed), variable = num(f.variable), bonus = num(f.bonus);
    return {
      note: n, company: String(f.company ?? '') || n.title || 'Offer', role: String(f.role ?? ''), location: String(f.location ?? ''),
      fixed, variable, bonus, ctc: fixed + variable + bonus, notice: String(f.notice ?? ''), pros: String(f.pros ?? ''), cons: String(f.cons ?? ''),
    };
  }).sort((a, b) => b.ctc - a.ctc);
}
