import { useState } from 'react';
import { Clock, CornerDownLeft, Hash, Plus, Smartphone, X } from 'lucide-react';
import { isIOS, isStandalone, promptInstall, usePWA } from '../pwa/pwa';
import { createNote } from '../../db/queries';
import { getSetting } from '../../lib/settings';
import { db } from '../../db/db';
import { useSetting } from '../../lib/settings';
import { useUI } from '../../app/store';
import { haptic } from '../../lib/haptics';
import { MicButton } from '../../components/MicButton';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const KEY = 'recentSearches';

/** Remember a search so it shows under the search box next time. Keeps the last 6. */
export async function rememberSearch(q: string) {
  const t = q.trim();
  if (t.length < 2) return;
  const cur = await getSetting<string[]>(KEY, []);
  await db.settings.put({ key: KEY, value: [t, ...cur.filter((x) => x !== t)].slice(0, 6) });
}

/** Shown while the search box is focused and empty: recent searches and tags. */
export function SearchPanel({ tags, onPick, onTag }: { tags: string[]; onPick: (q: string) => void; onTag: (t: string) => void }) {
  const [recent] = useSetting<string[]>(KEY, []);
  if (!recent.length && !tags.length) return null;
  const keep = (e: React.MouseEvent) => e.preventDefault(); // keep focus so the click lands
  return (
    <div className="pop soft-card space-y-2.5 p-3" onMouseDown={keep}>
      {recent.length > 0 && (
        <div>
          <p className="mb-1.5 flex items-center gap-1 text-xs font-medium text-muted"><Clock size={12} aria-hidden />Recent</p>
          <div className="flex flex-wrap gap-1.5">{recent.map((r) => <button key={r} className="tint px-2.5 py-1 text-sm text-accent" onClick={() => onPick(r)}>{r}</button>)}</div>
        </div>
      )}
      {tags.length > 0 && (
        <div>
          <p className="mb-1.5 flex items-center gap-1 text-xs font-medium text-muted"><Hash size={12} aria-hidden />Tags</p>
          <div className="flex flex-wrap gap-1.5">{tags.slice(0, 12).map((t) => <button key={t} className="badge px-2.5 py-1 text-xs" onClick={() => onTag(t)}>#{t}</button>)}</div>
        </div>
      )}
    </div>
  );
}

/** One line in, one note out. Enter saves without opening the editor. */
export function QuickAddBar() {
  const [text, setText] = useState('');
  const { notebookId, showToast } = useUI();
  const add = async () => {
    const t = text.trim();
    if (!t) return;
    const n = await createNote({ text: t, html: `<p>${esc(t)}</p>`, notebookId });
    setText(''); haptic();
    showToast('Note added', () => { void db.notes.delete(n.id); });
  };
  return (
    <div className="qa soft-card mb-3 flex items-center gap-2 px-3 py-1.5">
      <Plus size={18} className="shrink-0 text-accent" aria-hidden />
      <input aria-label="Quick note" placeholder="Brain dump here…" value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') void add(); }} className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none" />
      <MicButton label="Speak a note" onText={(x) => setText((p) => (p ? p + ' ' : '') + x)} />
      {text.trim() && <button aria-label="Add note" onClick={() => void add()} className="tint press px-2.5 py-1 text-xs font-medium text-accent"><CornerDownLeft size={13} aria-hidden />Add</button>}
    </div>
  );
}

/** One-time card inviting the user to install the app. Hidden once installed or dismissed. */
export function InstallCard() {
  const { install } = usePWA();
  const { installDismissed, tourSeen, setPref } = useUI();
  if (installDismissed || !tourSeen || isStandalone() || (!install && !isIOS())) return null;
  return (
    <div className="soft-card rise mb-3 flex items-center gap-3 p-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-accent" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)' }}><Smartphone size={20} aria-hidden /></span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">Install Notes</p>
        <p className="text-xs text-muted">{install ? 'Opens like an app and works offline.' : 'Tap Share, then Add to Home Screen.'}</p>
      </div>
      {install && <button className="press rounded-full bg-accent px-3.5 py-1.5 text-sm font-semibold text-onaccent" onClick={() => void promptInstall()}>Install</button>}
      <button aria-label="Dismiss" className="press p-1 text-muted" onClick={() => setPref('installDismissed', true)}><X size={16} aria-hidden /></button>
    </div>
  );
}
