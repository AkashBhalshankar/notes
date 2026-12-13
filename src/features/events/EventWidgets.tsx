import { Suspense, lazy, useState } from 'react';
import { askConfirm } from '../../components/Alert';
import { Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { nanoid } from 'nanoid';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Person } from '../../db/types';
import { Chip, Modal, SectionHead, useOpen } from '../../components/ui';
import { useUI } from '../../app/store';
import { copyText } from '../../lib/share';
import { useAttachmentUrl } from '../media/useAttachmentUrl';
import { parseQr } from './qr';
import { renderPost, type PostStyle } from './post';
import { loadPostSettings } from './postSettings';

const QrScanner = lazy(() => import('./QrScanner'));
const box = 'w-full rounded-xl border border-line bg-card px-3 py-2 text-sm outline-none transition-[border-color,box-shadow] focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_22%,transparent)]';
const dayMs = (v: string) => (v ? new Date(`${v}T09:00`).getTime() : undefined);

function PersonForm({ p, onSave, onCancel }: { p: Person; onSave: (p: Person) => void; onCancel: () => void }) {
  const [v, setV] = useState(p);
  const set = (k: keyof Person, val: string) => setV((x) => ({ ...x, [k]: val || undefined }));
  const field = (k: 'name' | 'company' | 'linkedin' | 'phone' | 'email' | 'note', label: string, type = 'text') => (
    <label className="block text-xs text-muted">{label}
      <input type={type} value={(v[k] as string) ?? ''} onChange={(e) => set(k, e.target.value)} className={`${box} mt-0.5 text-ink`} />
    </label>
  );
  return (
    <div className="space-y-2.5 rounded-2xl p-3 panel">
      <div className="grid gap-2 sm:grid-cols-2">
        {field('name', 'Name')}{field('company', 'Company')}{field('linkedin', 'LinkedIn link', 'url')}
        {field('phone', 'Phone', 'tel')}{field('email', 'Email', 'email')}
        <label className="block text-xs text-muted">Follow up on
          <input type="date" value={v.followUpAt ? format(v.followUpAt, 'yyyy-MM-dd') : ''} onChange={(e) => setV({ ...v, followUpAt: dayMs(e.target.value), notified: false })} className={`${box} mt-0.5 text-ink`} />
        </label>
      </div>
      {field('note', 'Note')}
      <div className="flex gap-2">
        <button disabled={!v.name?.trim()} className="press rounded-full bg-accent px-5 py-1.5 text-sm font-medium text-onaccent disabled:opacity-40" onClick={() => onSave({ ...v, name: v.name.trim() })}>Save</button>
        <button className="press rounded-full border border-line px-5 py-1.5 text-sm" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

function People({ eventId }: { eventId: string }) {
  const people = useLiveQuery(() => db.people.where('eventNoteId').equals(eventId).sortBy('createdAt'), [eventId]) ?? [];
  const showToast = useUI((s) => s.showToast);
  const [editing, setEditing] = useState<Person | null>(null);
  const [scan, setScan] = useState(false);
  const blank = (over: Partial<Person> = {}): Person => ({ id: nanoid(), name: '', eventNoteId: eventId, createdAt: Date.now(), ...over });

  const onScanned = (text: string) => {
    setScan(false);
    const r = parseQr(text);
    if (r.kind === 'unknown') {
      showToast('That QR holds only a ticket ID or text, not contact details. Add the person by hand.');
      setEditing(blank({ note: r.raw.slice(0, 200) }));
    } else {
      setEditing(blank({ name: r.name ?? '', phone: r.phone, email: r.email, company: r.company, linkedin: r.linkedin ?? r.url }));
    }
  };
  const [open, toggle] = useOpen('people');
  const save = async (p: Person) => { await db.people.put(p); setEditing(null); };

  return (
    <section aria-label="People I met" className="soft-card mx-3 my-2 rounded-2xl p-3.5">
      <SectionHead title={`People I met (${people.length})`} open={open} onToggle={toggle}>
        <div className="flex gap-2">
          <button className="tint-dash px-3 py-1 text-xs font-medium text-accent" onClick={() => setScan(true)}>Scan QR</button>
          <button className="tint-dash px-3 py-1 text-xs font-medium text-accent" onClick={() => setEditing(blank())}>+ Add</button>
        </div>
      </SectionHead>
      {open && <ul className="space-y-2">
        {people.map((p) => editing?.id === p.id ? (
          <li key={p.id}><PersonForm p={editing} onSave={save} onCancel={() => setEditing(null)} /></li>
        ) : (
          <li key={p.id} className="flex items-start gap-2 rise soft-card px-3 py-2.5 text-sm">
            <input type="checkbox" aria-label={`Followed up with ${p.name}`} checked={!!p.followedUp} onChange={(e) => void db.people.update(p.id, { followedUp: e.target.checked })} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
            <div className="min-w-0 flex-1">
              <p className={p.followedUp ? 'text-muted line-through' : ''}>{p.name}{p.company && <span className="text-muted"> · {p.company}</span>}</p>
              <p className="truncate text-xs text-muted">
                {[p.phone, p.email].filter(Boolean).join(' · ')}
                {p.followUpAt && ` · follow up ${format(p.followUpAt, 'd MMM')}`}
              </p>
              {p.linkedin && /^https?:\/\//i.test(p.linkedin) && <a href={p.linkedin} target="_blank" rel="noopener noreferrer" className="text-xs text-accent underline">Open link</a>}
              {p.note && <p className="text-xs">{p.note}</p>}
            </div>
            <button className="px-1 text-xs text-accent" onClick={() => setEditing(p)}>Edit</button>
            <button aria-label={`Delete ${p.name}`} className="px-1 text-xs" onClick={() => { void askConfirm(`Remove ${p.name}?`, { ok: 'Remove' }).then((ok) => { if (ok) void db.people.delete(p.id); }); }}><Trash2 size={16} strokeWidth={1.5} aria-hidden /></button>
          </li>
        ))}
      </ul>}
      {editing && !people.some((p) => p.id === editing.id) && <div className="mt-2"><PersonForm p={editing} onSave={save} onCancel={() => setEditing(null)} /></div>}
      {scan && <Suspense fallback={null}><QrScanner onText={onScanned} onClose={() => setScan(false)} /></Suspense>}
    </section>
  );
}

function AlbumThumb({ id, onClick }: { id: string; onClick: () => void }) {
  const url = useAttachmentUrl(id);
  return <button aria-label="Open photo" onClick={onClick} className="press aspect-square overflow-hidden rounded-xl bg-line">{url && <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />}</button>;
}

function Album({ atts, onOpen, onCamera, onGallery }: { atts: string[]; onOpen: (i: number) => void; onCamera: () => void; onGallery: () => void }) {
  const [open, toggle] = useOpen('album');
  return (
    <section aria-label="Photo album" className="soft-card mx-3 my-2 rounded-2xl p-3.5">
      <SectionHead title={`Photo album (${atts.length})`} open={open} onToggle={toggle}>
        <div className="flex gap-2">
          <button className="tint-dash px-3 py-1 text-xs font-medium text-accent" onClick={onCamera}>Camera</button>
          <button className="tint-dash px-3 py-1 text-xs font-medium text-accent" onClick={onGallery}>Gallery</button>
        </div>
      </SectionHead>
      {open && (atts.length === 0 ? <p className="text-xs text-muted">Slides, group photos and whiteboards go here.</p> : (
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">{atts.map((id, i) => <AlbumThumb key={id} id={id} onClick={() => onOpen(i)} />)}</div>
      ))}
    </section>
  );
}

type Row = Record<string, unknown>;
export function PostBuilder({ eventId, title, fields, onClose }: { eventId: string; title: string; fields: Record<string, unknown>; onClose: () => void }) {
  const showToast = useUI((s) => s.showToast);
  const settings = useLiveQuery(loadPostSettings, []);
  const people = useLiveQuery(() => db.people.where('eventNoteId').equals(eventId).sortBy('createdAt'), [eventId]) ?? [];
  const [styleId, setStyleId] = useState<string>();
  const [edited, setEdited] = useState<{ id: string; text: string } | null>(null);
  if (!settings) return null;

  const style: PostStyle = settings.styles.find((s) => s.id === styleId) ?? settings.styles[0];
  const takeaways = ((fields.sessions as Row[]) ?? []).flatMap((r) => String(r.takeaways ?? '').split('\n').map((t) => t.trim()).filter(Boolean));
  const topics = Array.isArray(fields.topics) ? (fields.topics as string[]) : [];
  const date = typeof fields.date === 'string' && fields.date ? format(new Date(`${fields.date}T00:00`), 'd MMM yyyy') : '';
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const speakerRows = ((fields.speakers as Row[]) ?? []).map((r) => ({ name: str(r.name), topic: str(r.topic), quote: str(r.quote), linkedin: str(r.linkedin) })).filter((s) => s.name);
  const sessions = ((fields.sessions as Row[]) ?? []).map((r) => ({ title: str(r.title), takeaways: String(r.takeaways ?? '').split('\n').map((t) => t.trim()).filter(Boolean) }));
  const links = ((fields.resources as Row[]) ?? []).map((r) => ({ title: str(r.title), url: str(r.url) })).filter((l) => /^https?:\/\//i.test(l.url));
  const generated = renderPost(style, {
    event: title || 'the event', date, venue: str(fields.venue), takeaways, sessions, links, speakers: speakerRows,
    people: people.map((p) => p.name),
    hashtags: [...topics, ...settings.hashtags.split(/[\s,]+/)], signature: settings.signature,
  });
  const taggable = [...speakerRows.map((s) => ({ id: `s-${s.name}`, name: s.name, linkedin: s.linkedin, role: 'speaker' })), ...people.map((p) => ({ id: p.id, name: p.name, linkedin: p.linkedin ?? '', role: 'met' }))];
  const text = edited?.id === style.id ? edited.text : generated;

  return (
    <Modal title="LinkedIn post" onClose={onClose}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Post style">
          {settings.styles.map((s) => <Chip key={s.id} active={s.id === style.id} onClick={() => { setStyleId(s.id); setEdited(null); }}>{s.name}</Chip>)}
        </div>
        <textarea aria-label="Post preview" rows={14} value={text} onChange={(e) => setEdited({ id: style.id, text: e.target.value })} className={`${box} leading-relaxed`} />
        <p className={`text-right text-xs ${text.length > 3000 ? 'font-semibold text-red-600' : 'text-muted'}`}>{text.length} / 3000 characters{text.length > 3000 ? '. LinkedIn will cut it' : ''}</p>
        {takeaways.length === 0 && <p className="rounded-xl bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] px-3 py-2 text-xs">Add key takeaways under Sessions, plus speakers with a quote, and this post fills itself in.</p>}
        {edited && <button className="text-xs text-accent underline" onClick={() => setEdited(null)}>Reset to the template</button>}
        {taggable.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-semibold text-muted">Tag these people on LinkedIn</p>
            <ul className="space-y-0.5 text-sm">
              {taggable.map((p) => <li key={p.id}>{p.name}<span className="text-xs text-muted"> ({p.role === 'speaker' ? 'speaker' : 'met'})</span>{p.linkedin && /^https?:\/\//i.test(p.linkedin) && <> · <a href={p.linkedin} target="_blank" rel="noopener noreferrer" className="text-accent underline">profile</a></>}</li>)}
            </ul>
          </div>
        )}
        <p className="text-xs text-muted">Built from your event notes with a template. No AI is used. Add the speaker and people tags in LinkedIn after pasting.</p>
        <div className="flex gap-2">
          <button className="press flex-1 rounded-full bg-accent py-2.5 font-medium text-onaccent" onClick={async () => showToast((await copyText(text)) ? 'Post copied' : 'Copy failed')}>Copy</button>
          <button className="press flex-1 rounded-full border border-line py-2.5" onClick={() => window.open('https://www.linkedin.com/feed/', '_blank', 'noopener,noreferrer')}>Open LinkedIn</button>
        </div>
      </div>
    </Modal>
  );
}

export function EventWidgets(p: {
  widgets: ('people' | 'album' | 'post')[]; noteId: string; title: string; fields: Record<string, unknown>;
  atts: string[]; onOpenPhoto: (i: number) => void; onCamera: () => void; onGallery: () => void;
}) {
  const [post, setPost] = useState(false);
  return (
    <>
      {p.widgets.includes('people') && <People eventId={p.noteId} />}
      {p.widgets.includes('album') && <Album atts={p.atts} onOpen={p.onOpenPhoto} onCamera={p.onCamera} onGallery={p.onGallery} />}
      {p.widgets.includes('post') && (
        <div className="soft-card mx-3 my-2 rounded-2xl p-3.5">
          <button className="press w-full rounded-full bg-accent py-3 font-medium text-onaccent" onClick={() => setPost(true)}>Draft LinkedIn post</button>
        </div>
      )}
      {post && <PostBuilder eventId={p.noteId} title={p.title} fields={p.fields} onClose={() => setPost(false)} />}
    </>
  );
}
