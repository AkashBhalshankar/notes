import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { nanoid } from 'nanoid';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarPlus, ChevronDown, Copy, Image as ImageIcon, Pin, PinOff, Share2, Trash2 } from 'lucide-react';
import { db } from '../../db/db';
import type { DateItem } from '../../db/types';
import { Chip, Modal, Segmented } from '../../components/ui';
import { askConfirm } from '../../components/Alert';
import { useUI } from '../../app/store';
import { copyText, shareNote } from '../../lib/share';
import { download } from '../backup/backup';
import { REMIND_OPTIONS, countdownText, daysUntil, dayKey, nextDate, turning } from './dates';
import { buildIcs } from './ics';
import { TONES, wish, type Tone } from './wish';
import { shareBirthdayCard } from './card';
import { MicButton } from '../../components/MicButton';

const RELATIONS = ['Family', 'Friend', 'Work', 'Other'];
const REPEATS: [NonNullable<DateItem['repeat']>, string][] = [['none', 'Does not repeat'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year']];
const field = 'w-full rounded-lg border border-line bg-paper px-3 py-2';
/** A collapsed section, so the sheet stays short. */
function More({ title, hint, children, open }: { title: string; hint?: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-xl border border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-semibold">
        <span>{title}{hint ? <span className="ml-2 text-xs font-normal text-muted">{hint}</span> : null}</span>
        <ChevronDown size={16} className="text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-3 px-3 pb-3">{children}</div>
    </details>
  );
}
const smallBtn = 'flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line py-2';

/** Plain text of a plan or birthday, for sharing. */
export function dateText(d: DateItem): string {
  const when = format(parseISO(d.date), d.noYear ? 'EEE d MMM' : 'EEE d MMM yyyy');
  return d.type === 'birthday' ? `${d.title}'s birthday: ${format(nextDate(d), 'EEE d MMM yyyy')}` : [`${d.title}`, `${when}${d.time ? `, ${d.time}` : ''}`, d.place].filter(Boolean).join('\n');
}

/** Add or edit a birthday (also the person's profile with gift ideas) or a plan. */
export function DateSheet({ item, day, type: initialType, onClose }: { item?: DateItem; day?: string; type?: DateItem['type']; onClose: () => void }) {
  const showToast = useUI((s) => s.showToast);
  const openEditor = useUI((s) => s.openEditor);
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().filter((n) => !n.deletedAt && !n.locked).limit(60).toArray(), []);
  const [d, setD] = useState<DateItem>(() => item ?? {
    id: nanoid(), type: initialType ?? 'birthday', title: '', date: day ?? dayKey(new Date()), remind: [], gifts: [], createdAt: Date.now(),
  });
  const [gift, setGift] = useState('');
  const [task, setTask] = useState('');
  const [tone, setTone] = useState<Tone>('sweet');
  const set = (p: Partial<DateItem>) => setD((x) => ({ ...x, ...p }));
  const bday = d.type === 'birthday';
  const valid = d.title.trim().length > 0 && !Number.isNaN(parseISO(d.date).getTime());
  const left = valid ? daysUntil(d) : undefined;
  const age = valid ? turning(d) : undefined;
  const message = wish(d.title, tone, age);

  const save = async () => {
    await db.dates.put({ ...d, title: d.title.trim(), notified: item && (item.date !== d.date || item.remind?.join() !== d.remind?.join()) ? [] : d.notified });
    showToast(item ? 'Saved' : bday ? 'Birthday added' : 'Plan added');
    onClose();
  };
  const remove = async () => {
    if (!(await askConfirm(`Delete "${d.title}"?`, { ok: 'Delete', cancel: 'Keep', destructive: true }))) return;
    await db.dates.delete(d.id);
    onClose();
  };
  const addGift = () => { const t = gift.trim(); if (!t) return; set({ gifts: [...(d.gifts ?? []), { id: nanoid(), text: t, done: false }] }); setGift(''); };
  const addTask = () => { const t = task.trim(); if (!t) return; set({ checklist: [...(d.checklist ?? []), { id: nanoid(), text: t, done: false }] }); setTask(''); };
  const tickGift = (id: string) => set({ gifts: d.gifts!.map((g) => (g.id === id ? { ...g, done: !g.done, year: g.done ? undefined : new Date().getFullYear() } : g)) });
  const linked = notes?.find((n) => n.id === d.noteId);
  const given = (d.gifts ?? []).filter((g) => g.done && g.year).sort((a, b) => b.year! - a.year!);

  return (
    <Modal title={item ? (bday ? 'Birthday' : 'Plan') : bday ? 'New birthday' : 'New plan'} onClose={onClose}>
      <div className="space-y-3 text-sm">
        {!item && <Segmented label="Type" value={d.type} options={[['birthday', 'Birthday'], ['plan', 'Plan']]} onChange={(type) => set({ type })} />}
        <div className="relative">
          <input aria-label={bday ? 'Name' : 'Plan title'} autoFocus placeholder={bday ? 'Name' : 'What is the plan'} value={d.title} onChange={(e) => set({ title: e.target.value })} className={`${field} pr-12`} />
          <MicButton label="Speak" className="absolute right-1.5 top-1/2 -translate-y-1/2" onText={(x) => set({ title: (d.title ? d.title + ' ' : '') + x.replace(/[.!?]$/, '') })} />
        </div>
        <div className="flex gap-2">
          <input type="date" aria-label="Date" value={d.date} onChange={(e) => set({ date: e.target.value })} className={field} />
          {!bday && <input type="time" aria-label="Time" value={d.time ?? ''} onChange={(e) => set({ time: e.target.value || undefined })} className={`${field} w-32`} />}
        </div>
        {bday && (
          <label className="flex items-center justify-between">I don't know the year
            <input type="checkbox" checked={!!d.noYear} onChange={(e) => set({ noYear: e.target.checked, date: e.target.checked ? `2000${d.date.slice(4)}` : d.date })} />
          </label>
        )}
        {left !== undefined && <p className="hand-text text-base">{countdownText(left)}{age ? ` · turns ${age}` : ''}</p>}
        {bday && <div className="flex flex-wrap gap-2" role="group" aria-label="Relation">{RELATIONS.map((r) => <Chip key={r} active={d.relation === r} onClick={() => set({ relation: d.relation === r ? undefined : r })}>{r}</Chip>)}</div>}
        {!bday && <input aria-label="Place" placeholder="Place (optional)" value={d.place ?? ''} onChange={(e) => set({ place: e.target.value || undefined })} className={field} />}
        {!bday && (
          <label className="flex items-center justify-between">Repeat
            <select value={d.repeat ?? 'none'} onChange={(e) => set({ repeat: e.target.value as DateItem['repeat'] })} className="rounded-lg border border-line bg-paper px-2 py-1.5">
              {REPEATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        )}
        <label className="flex items-center justify-between">Remind me at 9 am
          <select value={REMIND_OPTIONS.findIndex(([, v]) => v.join() === (d.remind ?? []).join())} onChange={(e) => set({ remind: REMIND_OPTIONS[Number(e.target.value)][1] })} className="rounded-lg border border-line bg-paper px-2 py-1.5">
            {REMIND_OPTIONS.map(([l], i) => <option key={l} value={i}>{l}</option>)}
          </select>
        </label>

        {bday && (
          <More title="Gift ideas" hint={(d.gifts ?? []).length ? String(d.gifts!.length) : undefined}>
            <div>
            <ul>
              {(d.gifts ?? []).map((g) => (
                <li key={g.id} className="flex items-center gap-2 py-1">
                  <input type="checkbox" aria-label={`${g.text} given`} checked={g.done} onChange={() => tickGift(g.id)} />
                  <span className={`flex-1 ${g.done ? 'text-muted line-through' : ''}`}>{g.text}{g.done && g.year ? <span className="ml-2 text-xs">given {g.year}</span> : null}</span>
                  <button aria-label={`Remove ${g.text}`} className="px-1 text-muted" onClick={() => set({ gifts: d.gifts!.filter((x) => x.id !== g.id) })}>×</button>
                </li>
              ))}
            </ul>
            <div className="mt-1 flex gap-2">
              <input aria-label="New gift idea" placeholder="Add an idea" value={gift} onChange={(e) => setGift(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addGift()} className={field} />
              <button className="rounded-lg border border-line px-3" onClick={addGift}>Add</button>
            </div>
            {given.length > 0 && <p className="mt-1 text-xs text-muted">Already given: {given.map((g) => `${g.text} (${g.year})`).join(', ')}. Pick something new.</p>}
            </div>
          </More>
        )}

        {!bday && (
          <More title="Checklist" hint={(d.checklist ?? []).length ? `${d.checklist!.filter((c) => c.done).length} of ${d.checklist!.length}` : undefined}>
            <div>
            <ul>
              {(d.checklist ?? []).map((c) => (
                <li key={c.id} className="flex items-center gap-2 py-1">
                  <input type="checkbox" aria-label={c.text} checked={c.done} onChange={() => set({ checklist: d.checklist!.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) })} />
                  <span className={`flex-1 ${c.done ? 'text-muted line-through' : ''}`}>{c.text}</span>
                  <button aria-label={`Remove ${c.text}`} className="px-1 text-muted" onClick={() => set({ checklist: d.checklist!.filter((x) => x.id !== c.id) })}>×</button>
                </li>
              ))}
            </ul>
            <div className="mt-1 flex gap-2">
              <input aria-label="New checklist item" placeholder="Pack, book, buy…" value={task} onChange={(e) => setTask(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTask()} className={field} />
              <button className="rounded-lg border border-line px-3" onClick={addTask}>Add</button>
            </div>
            </div>
          </More>
        )}

        <More title="Notes and linked note">
        <textarea aria-label="Notes" rows={2} placeholder={bday ? 'Likes, allergies, what they gave you' : 'Notes'} value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value || undefined })} className={field} />

        <label className="flex items-center justify-between gap-3">Linked note
          <select aria-label="Linked note" value={d.noteId ?? ''} onChange={(e) => set({ noteId: e.target.value || undefined })} className="min-w-0 max-w-[60%] rounded-lg border border-line bg-paper px-2 py-1.5">
            <option value="">None</option>
            {notes?.map((n) => <option key={n.id} value={n.id}>{n.title || n.text.slice(0, 30) || 'Untitled'}</option>)}
          </select>
        </label>
        {linked && <button className={smallBtn} onClick={() => { onClose(); openEditor(linked.id); }}>Open “{(linked.title || linked.text.slice(0, 24) || 'note')}”</button>}

        </More>

        {bday && valid && (
          <More title="Birthday wish">
            <div>
            <div className="mb-2 flex gap-2" role="group" aria-label="Tone">{TONES.map(([k, l]) => <Chip key={k} active={tone === k} onClick={() => setTone(k)}>{l}</Chip>)}</div>
            <p className="hand-text mb-2 text-base leading-snug">{message}</p>
            <div className="flex gap-2">
              <button className={smallBtn} onClick={async () => showToast((await copyText(message)) ? 'Wish copied' : 'Could not copy')}><Copy size={14} aria-hidden />Copy</button>
              <button className={smallBtn} onClick={async () => { const r = await shareNote('Birthday wish', message); if (r === 'copied') showToast('Wish copied'); }}><Share2 size={14} aria-hidden />Share</button>
              <button className={smallBtn} onClick={async () => showToast((await shareBirthdayCard(d.title, age ? `turns ${age}` : '', message)) === 'shared' ? 'Card shared' : 'Card saved')}><ImageIcon size={14} aria-hidden />Card</button>
            </div>
            </div>
          </More>
        )}

        <div className="flex items-center gap-2">
          <button disabled={!valid} className="flex-1 rounded-lg bg-accent py-2.5 text-onaccent disabled:opacity-40" onClick={() => void save()}>Save</button>
          <button type="button" aria-label={d.pinned ? 'Remove countdown sticky' : 'Pin countdown sticky to the wall'} title="Countdown sticky" aria-pressed={!!d.pinned} onClick={() => set({ pinned: !d.pinned })}
            className={`press grid h-10 w-10 place-items-center rounded-lg border ${d.pinned ? 'border-accent text-accent' : 'border-line'}`}>{d.pinned ? <PinOff size={16} aria-hidden /> : <Pin size={16} aria-hidden />}</button>
          {valid && <>
            <button type="button" aria-label="Share" title="Share" className="press grid h-10 w-10 place-items-center rounded-lg border border-line" onClick={async () => { const r = await shareNote(d.title, dateText(d) + (d.checklist?.length ? '\n' + d.checklist.map((c) => `${c.done ? '☑' : '☐'} ${c.text}`).join('\n') : '')); if (r === 'copied') showToast('Copied'); }}><Share2 size={16} aria-hidden /></button>
            <button type="button" aria-label="Add to phone calendar" title="Add to phone calendar" className="press grid h-10 w-10 place-items-center rounded-lg border border-line" onClick={() => { download(`${d.title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 40)}.ics`, buildIcs([d]), 'text/calendar;charset=utf-8'); showToast('Calendar file saved'); }}><CalendarPlus size={16} aria-hidden /></button>
          </>}
          {item && <button aria-label="Delete" title="Delete" className="press grid h-10 w-10 place-items-center rounded-lg border border-line" onClick={() => void remove()}><Trash2 size={16} aria-hidden /></button>}
        </div>
        {item && <p className="text-xs text-muted">Added {format(d.createdAt, 'd MMM yyyy')}</p>}
      </div>
    </Modal>
  );
}
