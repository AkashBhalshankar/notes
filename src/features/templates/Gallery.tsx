import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ListChecks, Search, StickyNote } from 'lucide-react';
import { Modal } from '../../components/ui';
import { startNote } from '../notes/NotesScreen';
import { GROUPS } from './builtins';
import { startTemplate } from './create';
import { allTemplates, useTemplates } from './store';

/** "+" opens this: Blank and Checklist up front, then templates you can search or filter by area. */
export function Gallery({ onClose }: { onClose: () => void }) {
  const user = useTemplates((s) => s.user);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<string>('All');
  const all = allTemplates(user);
  const groups = useMemo(() => {
    const g = [...GROUPS.map((x) => [x, all.filter((t) => t.group === x)] as const), ['My templates', all.filter((t) => !GROUPS.includes(t.group as never))] as const];
    return g.filter(([, l]) => l.length);
  }, [all]);
  const needle = q.trim().toLowerCase();
  const shown = groups
    .filter(([g]) => group === 'All' || g === group)
    .map(([g, l]) => [g, needle ? l.filter((t) => `${t.name} ${g}`.toLowerCase().includes(needle)) : l] as const)
    .filter(([, l]) => l.length);
  const go = (fn: () => Promise<void>) => () => { onClose(); void fn(); };
  let n = 0;

  return (
    <Modal title="New note" onClose={onClose}>
      <div className="grid grid-cols-2 gap-2.5">
        <button className="press lift rise flex items-center gap-3 rounded-2xl bg-accent px-4 py-3.5 text-left text-onaccent" onClick={go(() => startNote('text'))}>
          <StickyNote size={22} aria-hidden /><span><span className="block font-semibold">Blank note</span><span className="block text-xs opacity-95">Just start writing</span></span>
        </button>
        <button className="press lift rise soft-card flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left" style={{ animationDelay: '40ms' }} onClick={go(() => startNote('checklist'))}>
          <ListChecks size={22} className="text-accent" aria-hidden /><span><span className="block font-semibold">Checklist</span><span className="block text-xs text-muted">Tick things off</span></span>
        </button>
      </div>

      <div className="relative mt-4">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input aria-label="Search templates" placeholder="Search templates" value={q} onChange={(e) => setQ(e.target.value)}
          className="w-full rounded-full border border-line bg-bg py-2 pl-9 pr-3 text-sm outline-none transition-[border-color,box-shadow] focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_22%,transparent)]" />
      </div>

      <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Template groups">
        {['All', ...groups.map(([g]) => g)].map((g) => (
          <button key={g} role="tab" aria-selected={group === g} onClick={() => setGroup(g)}
            className={`press shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium transition-colors ${group === g ? 'bg-accent text-onaccent' : 'border border-line text-muted hover:text-ink'}`}>{g}</button>
        ))}
      </div>

      {shown.map(([g, list]) => (
        <section key={g} className="mt-4">
          {group === 'All' && <h3 className="mb-2 text-xs font-semibold text-muted">{g}</h3>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {list.map((t) => (
              <button key={t.id} onClick={go(() => startTemplate(t.id))} style={{ animationDelay: `${Math.min(n++, 12) * 25}ms` }}
                className="pad press lift rise soft-card flex items-center gap-2.5 rounded-2xl p-2.5 text-left text-sm font-medium" data-pad={(t.color ?? 0) as number}>
                <span className="pad-emoji grid h-9 w-9 shrink-0 place-items-center rounded-xl text-xl" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)' }} aria-hidden>{t.emoji}</span>
                <span className="min-w-0 leading-tight">{t.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {!shown.length && <p className="mt-6 text-center text-sm text-muted">No template matches "{q}"</p>}
      <Link to="/templates" onClick={onClose} className="mt-5 block text-center text-sm text-accent underline">Manage templates</Link>
    </Modal>
  );
}
