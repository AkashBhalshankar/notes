import { addDays, format } from 'date-fns';
import { nanoid } from 'nanoid';
import type { Note } from '../../db/types';
import { formatINR } from '../../lib/format';
import { round2 } from '../money/calc';

/** EMI for a loan or no-cost-EMI purchase. Rate is the yearly percent. Undefined for bad input. */
export function emi(principal: number, yearlyPct: number, months: number) {
  if (!(principal > 0) || !(months >= 1) || !Number.isInteger(months) || yearlyPct < 0 || !Number.isFinite(yearlyPct)) return undefined;
  const r = yearlyPct / 1200;
  const monthly = r === 0 ? principal / months : (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1);
  const total = monthly * months;
  return { monthly: round2(monthly), total: round2(total), extra: round2(total - principal) };
}

export const SECTIONS = ['Veggies', 'Dairy', 'Grains', 'Snacks', 'Household', 'Other'] as const;
export interface GItem { id: string; name: string; qty?: string; price?: number; cat?: string; done?: boolean }

const KEYWORDS: Record<string, string[]> = {
  Veggies: ['tomato', 'onion', 'potato', 'spinach', 'palak', 'carrot', 'beans', 'cabbage', 'brinjal', 'okra', 'bhindi', 'cucumber', 'coriander', 'chilli', 'lemon', 'veggies', 'vegetables', 'fruits', 'banana', 'apple', 'ginger', 'garlic'],
  Dairy: ['milk', 'curd', 'paneer', 'butter', 'ghee', 'cheese', 'eggs', 'egg', 'yogurt', 'cream'],
  Grains: ['rice', 'atta', 'wheat', 'dal', 'daal', 'rava', 'sooji', 'poha', 'oats', 'flour', 'besan', 'millet', 'sugar', 'salt', 'oil'],
  Snacks: ['biscuits', 'biscuit', 'chips', 'namkeen', 'chocolate', 'maggi', 'noodles', 'cookies', 'juice'],
  Household: ['soap', 'detergent', 'shampoo', 'toothpaste', 'tissue', 'phenyl', 'dishwash', 'bulb', 'garbage', 'batteries', 'foil'],
};
/** Best-guess section from the item name. */
export function guessSection(name: string): string {
  const words = name.toLowerCase().match(/[\p{L}]+/gu) ?? [];
  for (const [sec, keys] of Object.entries(KEYWORDS)) if (words.some((w) => keys.includes(w))) return sec;
  return 'Other';
}

const secOf = (i: GItem) => ((SECTIONS as readonly string[]).includes(i.cat ?? '') ? i.cat! : 'Other');
/** Items by section in a fixed order. Within a section, ticked items sink to the bottom. Empty sections are dropped. */
export function groupGrocery(items: GItem[]): { section: string; items: GItem[] }[] {
  return SECTIONS.map((section) => {
    const mine = items.filter((i) => secOf(i) === section);
    return { section, items: [...mine.filter((i) => !i.done), ...mine.filter((i) => i.done)] };
  }).filter((g) => g.items.length);
}

export function groceryTotals(items: GItem[]) {
  const sum = (list: GItem[]) => round2(list.reduce((a, i) => a + (Number(i.price) > 0 ? Number(i.price) : 0), 0));
  return { all: sum(items), left: sum(items.filter((i) => !i.done)), remaining: items.filter((i) => !i.done).length };
}

/** What is still to buy, by section, ready to send. */
export function groceryText(items: GItem[], title: string): string {
  const groups = groupGrocery(items.filter((i) => !i.done));
  if (!groups.length) return '';
  return [title, ...groups.flatMap((g) => ['', `${g.section}:`, ...g.items.map((i) => `- ${i.name}${i.qty ? ` (${i.qty})` : ''}`)])].join('\n') + '\n';
}
export const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** Fresh unticked copy of a list, for starting next month's shopping. */
export const carryOver = (items: GItem[]): GItem[] => items.filter((i) => i.name.trim()).map((i) => ({ ...i, id: nanoid(6), done: false }));

const live = (n: Note) => n.deletedAt === undefined && !n.archived;
export const BIG_PURCHASE = 5000;
export const WAIT_DAYS = 7;

/** Days left in the 7-day wait for a big wanted item. 0 when there is no wait. */
export function waitLeft(n: Note, now = new Date(), bigAt = BIG_PURCHASE): number {
  if (n.templateId !== 'wish' || n.fields?.status === 'Bought' || !(Number(n.fields?.price) >= bigAt)) return 0;
  const until = addDays(new Date(n.createdAt), WAIT_DAYS).getTime();
  return Math.max(0, Math.ceil((until - now.getTime()) / 86_400_000));
}

/** Total price of "Want" items added this month, for the monthly wants cap. */
export function monthWants(notes: Note[], now = new Date()): number {
  const month = format(now, 'yyyy-MM');
  return round2(notes.filter((n) => n.templateId === 'wish' && live(n) && n.fields?.need === 'Want' && format(n.createdAt, 'yyyy-MM') === month)
    .reduce((a, n) => a + (Number(n.fields?.price) > 0 ? Number(n.fields?.price) : 0), 0));
}

/** Wishlist as text to paste or share. Bought items are left out. */
export function wishText(notes: Note[]): string {
  const list = notes.filter((n) => n.templateId === 'wish' && live(n) && n.fields?.status !== 'Bought');
  if (!list.length) return '';
  const total = list.reduce((a, n) => a + (Number(n.fields?.price) > 0 ? Number(n.fields?.price) : 0), 0);
  return ['My wishlist', '', ...list.map((n) => `- ${n.title || 'Item'}${Number(n.fields?.price) > 0 ? ` ${formatINR(Number(n.fields?.price))}` : ''}${n.fields?.link ? ` ${n.fields.link}` : ''}`), '', `Total ${formatINR(total)}`].join('\n') + '\n';
}
