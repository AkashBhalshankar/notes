import { create } from 'zustand';
import { db } from '../db/db';
import { setHaptics } from '../lib/haptics';
import type { SortKey } from '../features/notes/filter';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type TextSize = 'small' | 'medium' | 'large';

interface Prefs {
  theme: ThemeMode; layout: 'grid' | 'list'; sort: SortKey; textSize: TextSize;
  haptics: boolean; headingPopup: boolean;
  backupReminder: boolean; lastBackupAt: number; firstRunAt: number; lastNudgeAt: number;
  voiceIntroSeen: boolean; indic: boolean; tourSeen: boolean;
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
  theme: 'auto', layout: 'grid', sort: 'manual', textSize: 'medium', haptics: true, headingPopup: true,
  backupReminder: true, lastBackupAt: 0, firstRunAt: 0, lastNudgeAt: 0,
  voiceIntroSeen: false, indic: false, tourSeen: false,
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
}

/** Apply theme, text size and haptics to the document. */
export function applyPrefs(p: Pick<Prefs, 'theme' | 'textSize' | 'haptics'>) {
  const dark = p.theme === 'dark' || (p.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.size = p.textSize;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#1f1b17' : '#f6f1e9');
  setHaptics(p.haptics);
}
