import { addMonths, addYears, format, parseISO, subMonths } from 'date-fns';
import type { Note } from '../../db/types';

const dayKey = (d: Date | number) => format(d, 'yyyy-MM-dd');
const live = (n: Note) => n.deletedAt === undefined;

export interface Expense { id: string; title: string; amount: number; category: string; paidBy: string; day: string }

export function toExpenses(notes: Note[]): Expense[] {
  const out: Expense[] = [];
  for (const n of notes) {
    if (n.templateId !== 'expense' || !live(n)) continue;
    const amount = Number(n.fields?.amount);
    if (!Number.isFinite(amount) || amount < 0) continue;
    const date = String(n.fields?.date ?? '');
    out.push({
      id: n.id, title: n.title, amount, category: String(n.fields?.category ?? '') || 'Other',
      paidBy: String(n.fields?.paidBy ?? ''), day: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dayKey(n.createdAt),
    });
  }
  return out.sort((a, b) => b.day.localeCompare(a.day));
}

/** Sum of expenses whose day starts with `prefix` ("2026-12" for a month, "2026-12-06" for a day). */
export const totalFor = (list: Expense[], prefix: string) =>
  round2(list.filter((e) => e.day.startsWith(prefix)).reduce((a, e) => a + e.amount, 0));

export function byCategory(list: Expense[]): { category: string; total: number }[] {
  const m = new Map<string, number>();
  for (const e of list) m.set(e.category, (m.get(e.category) ?? 0) + e.amount);
  return [...m].map(([category, total]) => ({ category, total: round2(total) })).sort((a, b) => b.total - a.total);
}

/** Totals for the last `n` months, oldest first. */
export function lastMonths(list: Expense[], now: Date, n = 6): { month: string; total: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const month = format(subMonths(now, n - 1 - i), 'yyyy-MM');
    return { month, total: totalFor(list, month) };
  });
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

const guard = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
const cell = (s: string) => {
  const g = guard(s);
  return /[",\n\r]/.test(g) ? `"${g.replace(/"/g, '""')}"` : g;
};

/** CSV for spreadsheets. Text starting with = + - @ is prefixed so it cannot run as a formula. */
export function expensesToCsv(list: Expense[]): string {
  const lines = [['Date', 'Title', 'Amount', 'Category', 'Paid by'].join(',')];
  for (const e of [...list].sort((a, b) => a.day.localeCompare(b.day))) {
    lines.push([e.day, cell(e.title), String(e.amount), cell(e.category), cell(e.paidBy)].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

export interface Transfer { from: string; to: string; amount: number }
/** Equal split. Returns who pays whom so everyone ends level, with the fewest transfers a greedy match finds. */
export function settleUp(members: string[], paid: { paidBy: string; amount: number }[]) {
  const names: string[] = [];
  const canon = (raw: string) => {
    const k = raw.trim();
    if (!k) return undefined;
    const hit = names.find((x) => x.toLowerCase() === k.toLowerCase());
    if (hit) return hit;
    names.push(k);
    return k;
  };
  members.forEach(canon);
  const paidBy = new Map<string, number>();
  let total = 0;
  for (const p of paid) {
    const who = canon(p.paidBy);
    if (!who || !Number.isFinite(p.amount) || p.amount <= 0) continue;
    paidBy.set(who, (paidBy.get(who) ?? 0) + p.amount);
    total += p.amount;
  }
  if (!names.length || total <= 0) return { total: 0, perHead: 0, transfers: [] as Transfer[] };
  const perHead = total / names.length;
  const bal = names.map((name) => ({ name, v: Math.round(((paidBy.get(name) ?? 0) - perHead) * 100) }));
  const debtors = bal.filter((b) => b.v < 0).sort((a, b) => a.v - b.v);
  const creditors = bal.filter((b) => b.v > 0).sort((a, b) => b.v - a.v);
  const transfers: Transfer[] = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(-debtors[i].v, creditors[j].v);
    if (pay > 0) transfers.push({ from: debtors[i].name, to: creditors[j].name, amount: pay / 100 });
    debtors[i].v += pay; creditors[j].v -= pay;
    if (debtors[i].v === 0) i++;
    if (creditors[j].v === 0) j++;
  }
  return { total: round2(total), perHead: round2(perHead), transfers };
}

/** Next due date for a repeating bill, as yyyy-MM-dd. Undefined when it does not repeat. */
export function nextDue(due: string, repeat: string): string | undefined {
  const d = parseISO(due);
  if (Number.isNaN(d.getTime())) return undefined;
  if (repeat === 'Monthly') return dayKey(addMonths(d, 1));
  if (repeat === 'Yearly') return dayKey(addYears(d, 1));
  return undefined;
}

/** Net per person from lent and borrowed notes that are still pending. Positive: they owe you. */
export function owedSummary(notes: Note[]): { person: string; net: number; items: Note[] }[] {
  const m = new Map<string, { person: string; net: number; items: Note[] }>();
  for (const n of notes) {
    if (n.templateId !== 'lent' || !live(n) || n.fields?.status === 'Settled') continue;
    const person = String(n.fields?.person ?? '').trim() || 'Someone';
    const amount = Number(n.fields?.amount);
    if (!Number.isFinite(amount)) continue;
    const key = person.toLowerCase();
    const row = m.get(key) ?? { person, net: 0, items: [] };
    row.net = round2(row.net + (n.fields?.direction === 'Borrowed' ? -amount : amount));
    row.items.push(n);
    m.set(key, row);
  }
  return [...m.values()].sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}

export interface AttItem { id: string; name: string; rate: number; unit: 'day' | 'litre' }
export type Marks = Record<string, Record<string, number>>;
export const DEFAULT_ATT: AttItem[] = [
  { id: 'milk', name: 'Milk', rate: 60, unit: 'litre' },
  { id: 'maid', name: 'Maid', rate: 100, unit: 'day' },
];
export const ATT_STEPS = { day: [0, 1], litre: [0, 0.5, 1, 1.5, 2] } as const;

/** Next quantity when a day is tapped: cycles through the item's steps. */
export function cycleQty(unit: AttItem['unit'], current = 0): number {
  const steps = ATT_STEPS[unit];
  const i = steps.findIndex((s) => s === current);
  return i < 0 ? steps[1] : steps[(i + 1) % steps.length];
}

/** Days with a mark, total quantity and bill for one item in a month ("yyyy-MM"). Rate may be edited at any time. */
export function monthBill(item: AttItem, marks: Marks, month: string) {
  const entries = Object.entries(marks[item.id] ?? {}).filter(([d, q]) => d.startsWith(month) && q > 0);
  const qty = entries.reduce((a, [, q]) => a + q, 0);
  return { days: entries.length, qty, amount: round2(qty * item.rate) };
}
