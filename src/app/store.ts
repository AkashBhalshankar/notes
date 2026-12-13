import { create } from 'zustand';
import { db } from '../db/db';
import { setHaptics } from '../lib/haptics';
import { setSounds } from '../lib/sound';
import type { SortKey } from '../features/notes/filter';

export type ThemeMode = 'light' | 'dark' | 'auto' | 'sunset';
export type Look = 'sticky' | 'ios' | 'paper' | 'modern' | 'bold' | 'lavender' | 'peach' | 'midnight';
export type AppFont = 'hand' | 'neat' | 'messy' | 'clean' | 'serif' | 'rounded' | 'mono';
export type Desk = 'dots' | 'grid' | 'cork' | 'plain' | 'linen' | 'grain';
export type TextSize = 'small' | 'medium' | 'large' | 'system';

interface Prefs {
  theme: ThemeMode; layout: 'grid' | 'list' | 'board'; sort: SortKey; textSize: TextSize;
  look: Look; desk: Desk; accent: string; sounds: boolean; contrast: boolean; reduceMotion: boolean; reduceTransparency: boolean; installDismissed: boolean;
  haptics: boolean; headingPopup: boolean;
  geoNew: boolean; festivals: boolean; trail: boolean; soundPack: 'paper' | 'soft' | 'retro'; panic: boolean; palette: string; deskColor: string; appFont: AppFont; userName: string; festivalSkins: boolean; accurateVoice: boolean; dailyBrief: boolean; lastBriefDay: string; backupReminder: boolean; lastBackupAt: number; firstRunAt: number; lastNudgeAt: number;
  voiceIntroSeen: boolean; indic: boolean; tourSeen: boolean; gestureHint: boolean; lookV: number;
}
interface UI extends Prefs {
  query: string; tag?: string; notebookId?: string;
  selected: string[]; editingId?: string;
  toast?: { msg: string; undo?: () => void; label: string; sticky: boolean; id: number; extra?: { label: string; run: () => void }[] };
  setPref: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void;
  setQuery: (q: string) => void; setTag: (t?: string) => void; setNotebook: (id?: string) => void;
  toggleSelect: (id: string) => void; clearSelection: () => void; selectMany: (ids: string[]) => void;
  openEditor: (id?: string) => void;
  showToast: (msg: string, undo?: () => void, opts?: { label?: string; sticky?: boolean; extra?: { label: string; run: () => void }[] }) => void; hideToast: () => void;
}

const defaults: Prefs = {
  theme: 'light', look: 'sticky', desk: 'dots', accent: '', sounds: true, contrast: false, reduceMotion: false, reduceTransparency: false, installDismissed: false, layout: 'grid', sort: 'manual', textSize: 'medium', haptics: true, headingPopup: true,
  geoNew: false, festivals: false, trail: false, soundPack: 'paper', panic: false, palette: 'default', deskColor: 'sky', appFont: 'neat', userName: '', festivalSkins: true, accurateVoice: false, dailyBrief: false, lastBriefDay: '', backupReminder: true, lastBackupAt: 0, firstRunAt: 0, lastNudgeAt: 0,
  voiceIntroSeen: false, indic: false, tourSeen: false, gestureHint: false, lookV: 0,
};
const PREF_KEYS = Object.keys(defaults) as (keyof Prefs)[];

export const useUI = create<UI>((set) => ({
  ...defaults, query: '', selected: [],
  setPref: (k, v) => {
    set({ [k]: v } as Partial<UI>);
    void db.settings.put({ key: k, value: v });
  },
  setQuery: (query) => set({ query }),
  setTag: (tag) => set({ tag }),
  setNotebook: (notebookId) => set({ notebookId }),
  toggleSelect: (id) =>
    set((s) => ({ selected: s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id] })),
  clearSelection: () => set({ selected: [] }),
  selectMany: (ids) => set({ selected: ids }),
  openEditor: (editingId) => set({ editingId }),
  showToast: (msg, undo, opts) =>
    set({ toast: { msg, undo, label: opts?.label ?? 'Undo', sticky: !!opts?.sticky, id: Date.now(), extra: opts?.extra } }),
  hideToast: () => set({ toast: undefined }),
}));

export async function loadPrefs() {
  const rows = await db.settings.bulkGet(PREF_KEYS);
  const patch: Record<string, unknown> = {};
  rows.forEach((r, i) => { if (r) patch[PREF_KEYS[i]] = r.value; });
  useUI.setState(patch);
  if (!useUI.getState().firstRunAt) useUI.getState().setPref('firstRunAt', Date.now());
  // One-time: everyone moves to the Sticky wall look and ruled paper (red margin line) on existing plain notes.
  if (useUI.getState().lookV < 1) {
    useUI.getState().setPref('look', 'sticky');
    await db.notes.filter((n) => n.paper === 'plain').modify({ paper: 'ruled' }).catch(() => undefined);
    useUI.getState().setPref('lookV', 1);
  }
  // One-time: light is the default. Anyone left on Auto moves to Light; Dark stays a choice in Settings.
  if (useUI.getState().lookV < 2) {
    if (useUI.getState().theme === 'auto') useUI.getState().setPref('theme', 'light');
    useUI.getState().setPref('lookV', 2);
  }
}

/** Apply theme, text size and haptics to the document. */
export function applyPrefs(p: Pick<Prefs, 'theme' | 'textSize' | 'haptics'> & { look?: Look; desk?: Desk; accent?: string; sounds?: boolean; contrast?: boolean; reduceMotion?: boolean; reduceTransparency?: boolean }) {
  const hour = new Date().getHours() + new Date().getMinutes() / 60;
  const dark = p.look === 'bold' || p.look === 'midnight' || p.theme === 'dark' || (p.theme === 'sunset' && (hour >= 18.5 || hour < 6)) || (p.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.size = p.textSize;
  root.dataset.look = p.look ?? 'sticky';
  root.dataset.desk = p.desk ?? 'dots';
  root.dataset.contrast = p.contrast ? 'high' : 'normal';
  root.dataset.reduceMotion = String(!!p.reduceMotion);
  root.dataset.reduceTransparency = String(!!p.reduceTransparency);
  if (p.accent && /^#[0-9a-f]{6}$/i.test(p.accent)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(p.accent!.slice(i, i + 2), 16));
    root.style.setProperty('--accent', p.accent);
    root.style.setProperty('--on-accent', (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#1a1612' : '#ffffff');
  } else { root.style.removeProperty('--accent'); root.style.removeProperty('--on-accent'); }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim() || (dark ? '#1a1612' : '#f6f1e9'));
  setHaptics(p.haptics);
  setSounds(!!p.sounds);
}



