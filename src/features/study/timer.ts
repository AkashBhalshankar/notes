import { create } from 'zustand';
import { nanoid } from 'nanoid';
import { db } from '../../db/db';
import { haptic } from '../../lib/haptics';
import { useUI } from '../../app/store';
import { dayKey } from './stats';

interface TimerState {
  mode: 'focus' | 'break'; running: boolean; endAt: number; left: number;
  subject: string; focusMin: number; breakMin: number; goal: number;
  start: () => void; pause: () => void; reset: () => void; skip: () => void;
  set: (p: Partial<Pick<TimerState, 'subject' | 'focusMin' | 'breakMin' | 'goal'>>) => void;
  tick: () => void;
}

const ms = (min: number) => Math.max(1, min) * 60_000;

/** Pomodoro state lives here so the timer keeps running while you move between screens. */
export const useTimer = create<TimerState>((set, get) => ({
  mode: 'focus', running: false, endAt: 0, left: ms(25), subject: '', focusMin: 25, breakMin: 5, goal: 120,
  start: () => { const s = get(); set({ running: true, endAt: Date.now() + s.left }); },
  pause: () => { const s = get(); if (s.running) set({ running: false, left: Math.max(0, s.endAt - Date.now()) }); },
  reset: () => { const s = get(); set({ running: false, left: ms(s.mode === 'focus' ? s.focusMin : s.breakMin) }); },
  skip: () => { const s = get(); const mode = s.mode === 'focus' ? 'break' : 'focus'; set({ mode, running: false, left: ms(mode === 'focus' ? s.focusMin : s.breakMin) }); },
  set: (p) => {
    set(p);
    const s = get();
    if (!s.running) set({ left: ms(s.mode === 'focus' ? s.focusMin : s.breakMin) });
    void db.settings.put({ key: 'pomodoro', value: { focusMin: s.focusMin, breakMin: s.breakMin, goal: s.goal, subject: s.subject } });
  },
  tick: () => {
    const s = get();
    if (!s.running) return;
    if (Date.now() < s.endAt) { set({ left: s.endAt - Date.now() }); return; }
    const finished = s.mode;
    const next = finished === 'focus' ? 'break' : 'focus';
    set({ mode: next, running: false, left: ms(next === 'focus' ? s.focusMin : s.breakMin) });
    haptic(200);
    if (finished === 'focus') {
      const now = Date.now();
      void db.studySessions.add({ id: nanoid(), subject: s.subject.trim(), minutes: s.focusMin, at: now, day: dayKey(now) });
      void import('../../lib/burst').then((m) => m.burst(innerWidth / 2, innerHeight / 3));
      useUI.getState().showToast(`Focus session done: ${s.focusMin} min logged. Time for a break.`);
    } else useUI.getState().showToast('Break over. Ready for the next session?');
  },
}));

export async function loadTimerPrefs() {
  const v = (await db.settings.get('pomodoro'))?.value as Partial<TimerState> | undefined;
  if (v) useTimer.setState({ focusMin: v.focusMin ?? 25, breakMin: v.breakMin ?? 5, goal: v.goal ?? 120, subject: v.subject ?? '', left: ms(v.focusMin ?? 25) });
}

