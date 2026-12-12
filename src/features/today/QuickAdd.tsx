import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useUI } from '../../app/store';
import { haptic } from '../../lib/haptics';
import { MicButton } from '../../components/MicButton';
import { applyBirthday, applyQuick } from './apply';
import { DEFAULT_CATEGORIES, loadCategories } from './categories';
import { parseQuick } from './parse';

const ICON = { expense: '💸', reminder: '🔔', list: '🛒', birthday: '🎂', bill: '🧾', lent: '🤲', note: '📝' } as const;

/** One text box that turns plain English into the right note, after a one-tap confirm. */
export function QuickAdd() {
  const cats = useLiveQuery(loadCategories, []) ?? DEFAULT_CATEGORIES;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const showToast = useUI((s) => s.showToast);
  const openEditor = useUI((s) => s.openEditor);
  const result = useMemo(() => parseQuick(text, cats), [text, cats]);

  const confirm = async () => {
    if (!result || busy) return;
    setBusy(true);
    try {
      if (result.kind === 'birthday') { await applyBirthday(result); haptic(); setText(''); showToast(`Added: ${result.label}`); setBusy(false); return; }
      const n = await applyQuick(result);
      haptic();
      setText('');
      showToast(`Added: ${result.label}`, () => openEditor(n.id), { label: 'Open' });
    } catch { showToast('Could not add that'); }
    setBusy(false);
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void confirm(); }} className="space-y-2" aria-label="Quick add">
      <div className="relative">
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Quick add"
        placeholder="spent 250 on lunch · remind me call mom 6pm · Riya's birthday 12 mar"
        className="w-full rounded-xl border border-line bg-card py-3 pl-4 pr-12 text-sm outline-none focus:border-accent" />
        <MicButton label="Speak to add" className="absolute right-1.5 top-1/2 -translate-y-1/2" onText={(x) => setText((p) => (p ? p + ' ' : '') + x)} />
      </div>
      {result && (
        <div className="flex items-center gap-2" role="status">
          <span className="min-w-0 flex-1 truncate rounded-full border border-line bg-paper px-3 py-1.5 text-sm">{ICON[result.kind]} {result.label}</span>
          <button disabled={busy} className="rounded-full bg-accent px-4 py-1.5 text-sm text-onaccent disabled:opacity-50" aria-label="Confirm and add">Add</button>
        </div>
      )}
    </form>
  );
}
