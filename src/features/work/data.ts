import { useEffect } from 'react';
import { liveQuery } from 'dexie';
import { db } from '../../db/db';
import type { CheckIn, LateEntry } from './work';

export interface DayLog { steps?: number; water?: number; lunchWalk?: boolean }
export interface WorkData {
  logoff: string;
  late: LateEntry[];
  checkins: CheckIn[];
  leave: { balance: number; planned: string[] };
  family: { goal: number; logs: { week: string; hours: number }[] };
  nudges: { eye: boolean; stretch: boolean };
  stepsGoal: number;
  daily: Record<string, DayLog>;
}
export const DEFAULT_WORK: WorkData = {
  logoff: '18:30', late: [], checkins: [], leave: { balance: 0, planned: [] },
  family: { goal: 10, logs: [] }, nudges: { eye: false, stretch: false }, stepsGoal: 6000, daily: {},
};
/** Stored data may be older or partial, so fill gaps from the defaults. */
export const withDefaults = (v?: Partial<WorkData>): WorkData => ({ ...DEFAULT_WORK, ...v, nudges: { ...DEFAULT_WORK.nudges, ...v?.nudges } });

/** Reminders to rest the eyes and stretch. They show as in-app messages while the app is open and visible. */
export function useNudges(showToast: (msg: string) => void) {
  useEffect(() => {
    let timers: number[] = [];
    let prev = '';
    const sub = liveQuery(() => db.settings.get('work')).subscribe((row) => {
      const n = withDefaults(row?.value as Partial<WorkData> | undefined).nudges;
      const key = `${n.eye}${n.stretch}`;
      if (key === prev) return; // other work data changed, keep the timers running
      prev = key;
      timers.forEach(clearInterval);
      timers = [];
      const every = (ms: number, msg: string) => timers.push(window.setInterval(() => document.visibilityState === 'visible' && showToast(msg), ms));
      if (n.eye) every(20 * 60_000, '20-20-20: look at something 20 feet away for 20 seconds');
      if (n.stretch) every(60 * 60_000, 'Stand up and stretch your neck, shoulders and back');
    });
    return () => { sub.unsubscribe(); timers.forEach(clearInterval); };
  }, [showToast]);
}
