import { db } from '../../db/db';
import { addDays, format } from 'date-fns';
import { daysUntil, countdownText, upcoming } from '../calendar/dates';
import { HOLIDAYS } from '../calendar/holidays';
import { festivalOnDay } from '../festivals/festivals';
import { quoteFor } from '../xp/xp';
import { streakDays } from '../today/streak';
import { useUI } from '../../app/store';

/** What public/splash-fill.js shows on the splash screen. Kept tiny, and never includes locked notes. */
export interface SplashData {
  list?: { e: string; t: string; rows: { t: string; d: boolean }[] };
  bday?: { t: string; when: string };
  note?: { e: string; t: string; l: string };
  urgent?: { e: string; t: string };
  name?: string;
  streak?: { n: number; at: string };
  quotes?: Record<string, string>; // yyyy-MM-dd: quote of that day, for today and the next two days
  holidays?: Record<string, string>; // yyyy-MM-dd: holiday name, only when the festivals option is on
}

export const SPLASH_KEY = 'a1-splash-data';
const clip = (s: string, n: number) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

export async function buildSplashData(now = new Date()): Promise<SplashData> {
  const [notes, dates] = await Promise.all([db.notes.toArray(), db.dates.toArray()]);
  const live = notes.filter((n) => !n.deletedAt && !n.archived && !n.locked).sort((a, b) => b.updatedAt - a.updatedAt);
  const out: SplashData = {};
  const ui = useUI.getState();
  const key = (d: Date) => format(d, 'yyyy-MM-dd');
  if (ui.userName.trim()) out.name = clip(ui.userName, 20);
  const streak = streakDays(notes.filter((x) => !x.deletedAt).map((x) => x.updatedAt), now);
  if (streak >= 2) out.streak = { n: streak, at: key(now) };
  out.quotes = {};
  for (let i = 0; i < 3; i++) { const d = addDays(now, i); out.quotes[key(d)] = quoteFor(d); }
  if (ui.festivals || ui.festivalSkins) {
    out.holidays = {};
    for (let i = 0; i < 3; i++) {
      const d = addDays(now, i);
      const fest = ui.festivalSkins ? festivalOnDay(d) : undefined;
      const h = ui.festivals ? HOLIDAYS.find(([m, day]) => m === d.getMonth() + 1 && day === d.getDate()) : undefined;
      if (fest) out.holidays[key(d)] = fest.greeting;
      else if (h) out.holidays[key(d)] = h[2];
    }
    if (!Object.keys(out.holidays).length) delete out.holidays;
  }
  const list = live.find((n) => n.kind === 'checklist' && n.items?.length);
  if (list) out.list = { e: list.emoji ?? '✅', t: clip(list.title || 'My list', 14), rows: list.items!.slice(0, 3).map((i) => ({ t: clip(i.text, 14), d: i.done })) };
  const next = upcoming(dates.filter((d) => d.type === 'birthday'), now, 30)[0];
  if (next) out.bday = { t: clip(next.item.title, 14), when: capital(countdownText(daysUntil(next.item, now))) };
  const urgent = live.find((n) => n.stamp === 'urgent');
  if (urgent) out.urgent = { e: urgent.emoji ?? '🔥', t: clip(urgent.title || urgent.text || 'Urgent', 14) };
  const note = live.find((n) => n.kind === 'text' && (n.title || n.text) && n.id !== urgent?.id);
  if (note) out.note = { e: note.emoji ?? '📝', t: clip(note.title || note.text, 14), l: note.title ? clip(note.text, 18) : '' };
  return out;
}
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export async function saveSplashData() {
  try {
    if (useUI.getState().panic) { localStorage.removeItem(SPLASH_KEY); return; }
    localStorage.setItem(SPLASH_KEY, JSON.stringify(await buildSplashData()));
  } catch { /* storage full or blocked: the splash keeps its sample notes */ }
}

/** Refresh the splash data a few seconds after start and whenever the app goes to the background. */
export function startSplashSnapshot() {
  const t = window.setTimeout(() => { void saveSplashData(); }, 5000);
  const hide = () => { if (document.visibilityState === 'hidden') void saveSplashData(); };
  document.addEventListener('visibilitychange', hide);
  window.addEventListener('pagehide', () => { void saveSplashData(); });
  return () => { clearTimeout(t); document.removeEventListener('visibilitychange', hide); };
}
