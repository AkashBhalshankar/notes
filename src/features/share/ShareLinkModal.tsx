import { useEffect, useState } from 'react';
import { Modal } from '../../components/ui';
import { copyText } from '../../lib/share';
import { useUI } from '../../app/store';
import type { ChecklistItem } from '../../db/types';
import { getShare, giveConsent, hasConsent, pullList, pushList, shareListLink, shareNoteLink, stopSharing, type RemoteList, type ShareRecord } from './shareLink';

export interface ShareNoteData { id: string; title: string; text: string; emoji?: string; color: number; items: ChecklistItem[]; onlyChecklist: boolean }

const box = 'w-full rounded-full py-2.5 font-medium';

/** Make a link for a note: a read-only copy, or a live checklist. Asks once before anything is uploaded. */
export function ShareLinkModal({ note, onApplyItems, onClose }: { note: ShareNoteData; onApplyItems: (items: ChecklistItem[]) => void; onClose: () => void }) {
  const showToast = useUI((s) => s.showToast);
  const [consent, setConsent] = useState<boolean>();
  const [rec, setRec] = useState<ShareRecord | undefined | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void hasConsent().then(setConsent); void getShare(note.id).then(setRec); }, [note.id]);
  if (consent === undefined || rec === null) return null;

  const run = async (fn: () => Promise<void>, fail = 'Could not reach the share server. Check your connection.') => {
    setBusy(true);
    try { await fn(); } catch { showToast(fail); } finally { setBusy(false); }
  };
  const canList = note.items.length > 0 && note.onlyChecklist;
  const hasText = !!(note.title.trim() || note.text.trim());

  if (!consent) {
    return (
      <Modal title="Share with a link" onClose={onClose}>
        <div className="space-y-3 text-sm">
          <p>To make a link, A1Notes uploads this note to the A1Notes share server. Your other notes stay on your phone.</p>
          <ul className="list-disc space-y-1 pl-5 text-muted">
            <li>Only the title, text, emoji and colour are sent. Photos, audio and locked notes are never shared.</li>
            <li>Anyone who has the link can read it (or, for a live list, edit it).</li>
            <li>Read-only links expire after 30 days. You can stop sharing at any time.</li>
          </ul>
          <button className={`${box} press bg-accent text-onaccent`} onClick={() => { void giveConsent().then(() => setConsent(true)); }}>I understand, continue</button>
        </div>
      </Modal>
    );
  }

  const copy = async (url: string) => showToast((await copyText(url)) ? 'Link copied' : 'Copy failed');
  const send = async (url: string) => {
    if (navigator.share) { try { await navigator.share({ title: note.title || 'A note', url }); return; } catch { /* cancelled */ } }
    await copy(url);
  };
  const applyRemote = (r: RemoteList) => { onApplyItems(r.items); showToast('Updated from the shared list'); };

  if (rec) {
    return (
      <Modal title={rec.kind === 'list' ? 'Live list' : 'Shared link'} onClose={onClose}>
        <div className="space-y-3 text-sm">
          <input readOnly aria-label="Share link" value={rec.url} onFocus={(e) => e.currentTarget.select()} className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs" />
          <div className="flex gap-2">
            <button className={`${box} press bg-accent text-onaccent`} onClick={() => void copy(rec.url)}>Copy link</button>
            <button className={`${box} press border border-line`} onClick={() => void send(rec.url)}>Share…</button>
          </div>
          {rec.kind === 'note' && <p className="text-xs text-muted">A read-only copy of the note as it was when you shared it. It expires on {new Date(rec.expiresAt ?? 0).toLocaleDateString()}. To update it, stop sharing and share again.</p>}
          {rec.kind === 'list' && (
            <>
              <p className="text-xs text-muted">Anyone with the link can tick items and add to the list. Changes on the web page appear here when you tap Get changes; send yours with Update.</p>
              <div className="flex gap-2">
                <button disabled={busy} className={`${box} press border border-line`} onClick={() => void run(async () => {
                  const r = await pushList(note.id, note.title, note.items);
                  if (r.ok) showToast('Shared list updated');
                  else { applyRemote(r.remote); showToast('Someone had changed the list. Their version is now here.'); }
                  setRec(await getShare(note.id));
                })}>Update shared list</button>
                <button disabled={busy} className={`${box} press border border-line`} onClick={() => void run(async () => { applyRemote(await pullList(note.id)); setRec(await getShare(note.id)); })}>Get changes</button>
              </div>
            </>
          )}
          <button disabled={busy} className="w-full text-center text-sm text-red-600 underline" onClick={() => void run(async () => { await stopSharing(note.id); setRec(undefined); showToast('Stopped sharing. The link no longer works.'); })}>Stop sharing</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Share with a link" onClose={onClose}>
      <div className="space-y-3 text-sm">
        {hasText && (
          <button disabled={busy} className={`${box} press bg-accent text-onaccent`} onClick={() => void run(async () => { setRec(await shareNoteLink(note)); })}>
            Read-only link
          </button>
        )}
        <p className="-mt-1 text-xs text-muted">A copy of the title and text that anyone with the link can read. Expires in 30 days.</p>
        <button disabled={busy || !canList} className={`${box} press border border-line disabled:opacity-40`} onClick={() => void run(async () => { setRec(await shareListLink(note)); })}>
          Live checklist link
        </button>
        <p className="-mt-1 text-xs text-muted">{canList ? 'Friends and family can tick items and add to the list from a web page, no app needed.' : 'Live lists work when the whole note is a checklist.'}</p>
      </div>
    </Modal>
  );
}
