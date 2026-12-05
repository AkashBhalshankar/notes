import { useEffect } from 'react';
import { liveQuery } from 'dexie';
import { format } from 'date-fns';
import { db } from '../../db/db';
import { formatINR } from '../../lib/format';
import { toExpenses, totalFor } from './calc';
import type { MoneyPrefs } from './MoneyScreen';

const KEY = 'limitAlertDay';

/** While the app is open, warn once a day when spending passes the daily limit. */
export function useSpendAlert(showToast: (msg: string) => void) {
  useEffect(() => {
    const sub = liveQuery(async () => {
      const prefs = (await db.settings.get('money'))?.value as MoneyPrefs | undefined;
      if (!prefs?.dailyLimit) return undefined;
      const day = format(new Date(), 'yyyy-MM-dd');
      const notes = await db.notes.filter((n) => n.templateId === 'expense').toArray();
      return { day, total: totalFor(toExpenses(notes), day), limit: prefs.dailyLimit };
    }).subscribe((r) => {
      if (!r || r.total <= r.limit) return;
      try {
        if (localStorage.getItem(KEY) === r.day) return;
        localStorage.setItem(KEY, r.day);
      } catch { /* storage blocked: still warn */ }
      showToast(`Over today’s limit: ${formatINR(r.total)} of ${formatINR(r.limit)}`);
    });
    return () => sub.unsubscribe();
  }, [showToast]);
}
