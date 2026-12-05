import { Link } from 'react-router-dom';
import { Modal } from '../../components/ui';
import { startNote } from '../notes/NotesScreen';
import { GROUPS } from './builtins';
import { startTemplate } from './create';
import { allTemplates, useTemplates } from './store';

/** "+" opens this: Blank, Checklist, then templates grouped by area. */
export function Gallery({ onClose }: { onClose: () => void }) {
  const user = useTemplates((s) => s.user);
  const all = allTemplates(user);
  const groups = [...GROUPS.map((g) => [g, all.filter((t) => t.group === g)] as const), ['My templates', all.filter((t) => !GROUPS.includes(t.group as never))] as const].filter(([, l]) => l.length);
  const go = (fn: () => Promise<void>) => () => { onClose(); void fn(); };
  const tile = 'flex flex-col items-center gap-1 rounded-xl border border-line bg-paper p-3 text-center text-sm hover:border-accent';
  return (
    <Modal title="New" onClose={onClose}>
      <div className="grid grid-cols-3 gap-2">
        <button className={tile} onClick={go(() => startNote('text'))}><span className="text-2xl">📝</span>Blank</button>
        <button className={tile} onClick={go(() => startNote('checklist'))}><span className="text-2xl">☑️</span>Checklist</button>
      </div>
      {groups.map(([g, list]) => (
        <section key={g} className="mt-4">
          <h3 className="mb-1.5 text-xs font-semibold text-muted">{g}</h3>
          <div className="grid grid-cols-3 gap-2">
            {list.map((t) => <button key={t.id} className={tile} onClick={go(() => startTemplate(t.id))}><span className="text-2xl">{t.emoji}</span>{t.name}</button>)}
          </div>
        </section>
      ))}
      <Link to="/templates" onClick={onClose} className="mt-5 block text-center text-sm text-accent underline">Manage templates</Link>
    </Modal>
  );
}
