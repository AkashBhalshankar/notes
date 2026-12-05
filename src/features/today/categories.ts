import { db } from '../../db/db';
import type { Category } from '../../db/types';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', name: 'Food', icon: '🍽️', keywords: ['lunch', 'dinner', 'breakfast', 'chai', 'tea', 'coffee', 'snack', 'swiggy', 'zomato', 'restaurant', 'biryani', 'pizza', 'burger'] },
  { id: 'groceries', name: 'Groceries', icon: '🥬', keywords: ['grocery', 'groceries', 'kirana', 'veggies', 'vegetables', 'fruits', 'milk', 'curd', 'paneer', 'butter', 'eggs', 'bread', 'rice', 'atta', 'dal', 'oil', 'sugar', 'biscuits', 'chips'] },
  { id: 'transport', name: 'Transport', icon: '🛺', keywords: ['auto', 'cab', 'uber', 'ola', 'rapido', 'bus', 'metro', 'train', 'petrol', 'diesel', 'fuel', 'parking', 'toll'] },
  { id: 'bills', name: 'Bills', icon: '🧾', keywords: ['electricity', 'water', 'gas', 'rent', 'recharge', 'wifi', 'broadband', 'emi', 'insurance', 'subscription'] },
  { id: 'health', name: 'Health', icon: '💊', keywords: ['medicine', 'medicines', 'doctor', 'pharmacy', 'hospital', 'gym', 'tablet', 'checkup'] },
  { id: 'shopping', name: 'Shopping', icon: '🛍️', keywords: ['clothes', 'shoes', 'amazon', 'flipkart', 'mall', 'gift', 'dress', 'shirt', 'jeans'] },
];
export const OTHER = 'Other';

export async function loadCategories(): Promise<Category[]> {
  const s = await db.settings.get('categories');
  return Array.isArray(s?.value) && s.value.length ? (s.value as Category[]) : DEFAULT_CATEGORIES;
}
export const saveCategories = (c: Category[]) => db.settings.put({ key: 'categories', value: c });

/** Name of the first category whose keyword appears in the text, or undefined. */
export function categorize(text: string, cats: Category[]): string | undefined {
  const lower = text.toLowerCase();
  const words = new Set(lower.match(/[\p{L}\p{M}]+/gu) ?? []);
  for (const c of cats) {
    for (const raw of c.keywords) {
      const k = raw.trim().toLowerCase();
      if (!k) continue;
      if (k.includes(' ') ? lower.includes(k) : words.has(k) || words.has(k + 's')) return c.name;
    }
  }
  return undefined;
}
