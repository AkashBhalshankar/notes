import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../db/db';
import { Modal } from '../../../components/ui';

/** Pick a note to link to. Locked and deleted notes are not offered. */
export function NoteLinkPicker({ exceptId, onPick, onClose }: { exceptId: string; onPick: (n: { id: string; title: string }) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().filter((n) => !n.deletedAt && !n.locked && n.id !== exceptId).toArray(), [exceptId]);
  const label = (n: { title: string; text: string }) => n.title || n.text.slice(0, 40) || 'Untitled';
  const list = (notes ?? []).filter((n) => label(n).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 30);
  return (
    <Modal title="Link a note" onClose={onClose}>
      <input autoFocus aria-label="Find a note to link" placeholder="Find a note" value={q} onChange={(e) => setQ(e.target.value)} className="mb-2 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm" />
      {list.length === 0 ? <p className="text-sm text-muted">No notes found.</p> : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {list.map((n) => <li key={n.id}><button className="w-full px-3 py-2.5 text-left text-sm" onClick={() => onPick({ id: n.id, title: label(n) })}>{label(n)}</button></li>)}
        </ul>
      )}
    </Modal>
  );
}
