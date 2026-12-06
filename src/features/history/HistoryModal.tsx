import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { Modal } from '../../components/ui';
import { listVersions, restoreVersion } from './versions';

/** Earlier saved states of one note. Restoring closes the editor so it reopens with the old text. */
export function HistoryModal({ noteId, onClose, onRestored }: { noteId: string; onClose: () => void; onRestored: () => void }) {
  const list = useLiveQuery(() => listVersions(noteId), [noteId]);
  return (
    <Modal title="Version history" onClose={onClose}>
      {list === undefined ? null : list.length === 0 ? (
        <p className="text-sm text-muted">No earlier versions yet. A version is saved when you edit a note, at most every 5 minutes.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((v) => (
            <li key={v.id} className="flex items-center gap-2 rounded-xl border border-line p-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">{format(v.at, 'd MMM, h:mm a')}</p>
                <p className="truncate text-sm">{v.title || v.text.slice(0, 60) || 'Empty note'}</p>
                <p className="truncate text-xs text-muted">{v.text.slice(0, 80)}</p>
              </div>
              <button className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-sm" onClick={() => void restoreVersion(v).then(onRestored)}>Restore</button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
