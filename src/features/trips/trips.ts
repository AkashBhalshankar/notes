import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { Note } from '../../db/types';
import { formatINR } from '../../lib/format';
import { round2, settleUp } from '../money/calc';

type Row = Record<string, unknown>;
const rows = (n: Note, id: string): Row[] => (Array.isArray(n.fields?.[id]) ? (n.fields![id] as Row[]) : []);
const str = (v: unknown) => String(v ?? '').trim();
const date = (v: unknown) => { const d = parseISO(str(v)); return Number.isNaN(d.getTime()) ? undefined : d; };
const items = (n: Note, id: string) => (Array.isArray(n.fields?.[id]) ? (n.fields![id] as { text: string; done: boolean }[]) : []);

export type TripPhase = 'upcoming' | 'ongoing' | 'done' | 'undated';
/** Where a trip is relative to `now`, with the days to go or since it ended. */
export function tripPhase(n: Note, now = new Date()): { phase: TripPhase; days: number } {
  const s = date(n.fields?.start), e = date(n.fields?.end) ?? s;
  if (!s || !e) return { phase: 'undated', days: 0 };
  const toStart = differenceInCalendarDays(s, now), toEnd = differenceInCalendarDays(e, now);
  if (toStart > 0) return { phase: 'upcoming', days: toStart };
  if (toEnd >= 0) return { phase: 'ongoing', days: toEnd };
  return { phase: 'done', days: -toEnd };
}

export const phaseText = (p: { phase: TripPhase; days: number }) =>
  p.phase === 'upcoming' ? (p.days === 1 ? 'Leaves tomorrow' : `Leaves in ${p.days} days`)
    : p.phase === 'ongoing' ? (p.days === 0 ? 'Last day' : `${p.days} day${p.days === 1 ? '' : 's'} left`)
      : p.phase === 'done' ? `Ended ${p.days} day${p.days === 1 ? '' : 's'} ago` : 'No dates yet';

export function tripStats(n: Note) {
  const s = date(n.fields?.start), e = date(n.fields?.end) ?? s;
  const days = s && e ? Math.max(1, differenceInCalendarDays(e, s) + 1) : 0;
  const exp = rows(n, 'expenses');
  const spent = round2(exp.reduce((a, r) => a + (Number(r.amount) > 0 ? Number(r.amount) : 0), 0));
  const members = Array.isArray(n.fields?.members) ? (n.fields!.members as string[]) : [];
  const budget = Number(n.fields?.budget) > 0 ? Number(n.fields?.budget) : 0;
  const packing = items(n, 'packing');
  return {
    days, spent, budget, places: rows(n, 'places').filter((r) => str(r.place)).length,
    packed: packing.filter((i) => i.done).length, packingTotal: packing.length,
    perHead: members.length ? round2(spent / members.length) : undefined,
    settle: settleUp(members, exp.map((r) => ({ paidBy: str(r.paidBy), amount: Number(r.amount) }))),
  };
}

const fmt = (v: unknown) => { const d = date(v); return d ? format(d, 'd MMM yyyy') : ''; };

/** Plain-text itinerary for sharing. Skips empty sections. */
export function itineraryText(n: Note): string {
  const f = n.fields ?? {};
  const name = n.title || str(f.place) || 'Trip';
  const out: string[] = [name];
  const span = [fmt(f.start), fmt(f.end)].filter(Boolean).join(' to ');
  if (str(f.place) && str(f.place) !== name) out.push(`Destination: ${str(f.place)}`);
  if (span) out.push(span);
  const members = Array.isArray(f.members) ? (f.members as string[]) : [];
  if (members.length) out.push(`Travellers: ${members.join(', ')}`);

  const section = (title: string, lines: string[]) => { if (lines.length) out.push('', title, ...lines); };
  section('Plan', rows(n, 'days').filter((r) => str(r.plan) || r.date).map((r) => `- ${fmt(r.date) || 'Day'}: ${str(r.plan)}`));
  section('Bookings', rows(n, 'bookings').filter((r) => str(r.title) || str(r.ref)).map((r) =>
    `- ${[str(r.type), str(r.title), str(r.ref) && `PNR/ref ${str(r.ref)}`, str(r.when), str(r.link)].filter(Boolean).join(', ')}`));
  section('Places', rows(n, 'places').filter((r) => str(r.place)).map((r) =>
    `- ${str(r.place)}${str(r.eat) ? ` (eat: ${str(r.eat)})` : ''}${str(r.map) ? ` ${str(r.map)}` : ''}`));
  section('Documents to carry', items(n, 'docs').map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`));
  if (str(f.transport)) section('Local transport and food', [str(f.transport)]);
  return out.join('\n') + '\n';
}

export interface Recap { title: string; days: number; places: string[]; spent: number; perHead?: number; photos: number }
export function recapOf(n: Note): Recap {
  const s = tripStats(n);
  return { title: n.title || str(n.fields?.place) || 'My trip', days: s.days, places: rows(n, 'places').map((r) => str(r.place)).filter(Boolean), spent: s.spent, perHead: s.perHead, photos: n.attachmentIds.length };
}

export const recapLines = (r: Recap): string[] => [
  r.days ? `${r.days} day${r.days === 1 ? '' : 's'}` : '',
  r.places.length ? `${r.places.length} place${r.places.length === 1 ? '' : 's'}: ${r.places.slice(0, 4).join(', ')}${r.places.length > 4 ? '…' : ''}` : '',
  r.spent ? `${formatINR(r.spent)} spent${r.perHead ? ` (${formatINR(r.perHead)} each)` : ''}` : '',
  r.photos ? `${r.photos} photo${r.photos === 1 ? '' : 's'}` : '',
].filter(Boolean);

export interface PackList { id: string; name: string; items: string[] }
