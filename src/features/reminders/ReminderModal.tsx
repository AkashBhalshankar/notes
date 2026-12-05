import { useState } from 'react';
import { addDays, format, setHours, setMinutes } from 'date-fns';
import { Chip, Modal } from '../../components/ui';
import type { Note } from '../../db/types';

type Repeat = NonNullable<Note['repeat']>;
const toInput = (ts: number) => format(ts, "yyyy-MM-dd'T'HH:mm");
const at = (d: Date, h: number) => setMinutes(setHours(d, h), 0).getTime();

export function ReminderModal({ remindAt, repeat, onSave, onClear, onClose }: {
  remindAt?: number; repeat?: Repeat; onSave: (at: number, repeat: Repeat) => void; onClear: () => void; onClose: () => void;
}) {
  const [when, setWhen] = useState(toInput(remindAt ?? Date.now() + 3_600_000));
  const [rep, setRep] = useState<Repeat>(repeat ?? 'none');
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const ts = new Date(when).getTime();
  const now = new Date();
  const quick: [string, number][] = [
    ['In 1 hour', Date.now() + 3_600_000],
    ['Tonight 8 pm', at(now, 20)],
    ['Tomorrow 9 am', at(addDays(now, 1), 9)],
  ];
  return (
    <Modal title="Reminder" onClose={onClose}>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-2">
          {quick.filter(([, t]) => t > Date.now()).map(([l, t]) => <Chip key={l} onClick={() => setWhen(toInput(t))}>{l}</Chip>)}
        </div>
        <input type="datetime-local" aria-label="Remind at" value={when} onChange={(e) => setWhen(e.target.value)} className="w-full rounded-lg border border-line bg-paper px-3 py-2" />
        <label className="flex items-center justify-between">Repeat
          <select value={rep} onChange={(e) => setRep(e.target.value as Repeat)} className="rounded-lg border border-line bg-paper px-2 py-1.5">
            {(['none', 'daily', 'weekly', 'monthly', 'yearly'] as Repeat[]).map((r) => <option key={r} value={r}>{r === 'none' ? 'Does not repeat' : r[0].toUpperCase() + r.slice(1)}</option>)}
          </select>
        </label>
        {perm === 'default' && (
          <div className="rounded-lg bg-accent/10 p-3">
            <p>Allow notifications so reminders can alert you with a system notification.</p>
            <button className="mt-2 rounded-lg bg-accent px-3 py-1.5 text-onaccent" onClick={async () => setPerm(await Notification.requestPermission())}>Allow notifications</button>
          </div>
        )}
        {perm === 'denied' && <p className="text-muted">Notifications are blocked in your browser settings. You will still see reminders inside the app.</p>}
        <p className="text-xs text-muted">Reminders fire while the app is open. A closed web app cannot alert you reliably; the Android app will fix that.</p>
        <div className="flex gap-2">
          <button disabled={!ts || Number.isNaN(ts)} className="flex-1 rounded-lg bg-accent py-2.5 text-onaccent disabled:opacity-40" onClick={() => onSave(ts, rep)}>Set reminder</button>
          {remindAt && <button className="rounded-lg border border-line px-4" onClick={onClear}>Remove</button>}
        </div>
      </div>
    </Modal>
  );
}
