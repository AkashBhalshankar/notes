import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

/** A value kept in the settings table (so it is part of backups). Re-renders when it changes. */
export function useSetting<T>(key: string, fallback: T): [T, (v: T) => Promise<unknown>] {
  const row = useLiveQuery(() => db.settings.get(key), [key]);
  const value = row && row.value !== undefined ? (row.value as T) : fallback;
  return [value, (v: T) => db.settings.put({ key, value: v })];
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row && row.value !== undefined ? (row.value as T) : fallback;
}
