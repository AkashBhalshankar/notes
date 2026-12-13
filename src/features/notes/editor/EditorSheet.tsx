import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArrowLeft, Bell, Link2 as LinkIcon, MapPin, Maximize2, Mic, Minimize2, Check, ChevronDown, MoreHorizontal, Share2, X, Plus, SlidersHorizontal, StickyNote, Trash2, Type } from 'lucide-react';
import { GRADS, MOOD_EMOJI, TAPES } from '../tape';
import { paperPlane } from '../../../lib/paperFx';
import { EditorContent, useEditor, BubbleMenu } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import { Highlight } from './highlight';
import { Decorate } from './Decorate';
import { fabIntent } from '../../../app/fabState';
import { NoteLinkPicker } from './NoteLinkPicker';
import { ReadMode } from './ReadMode';
import { useLiveQuery } from 'dexie-react-hooks';
import { loadHandFonts } from '../../../lib/fonts';
import Link from '@tiptap/extension-link';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import { animate, m, useMotionValue, useReducedMotion } from 'framer-motion';
import { lazy, Suspense } from 'react';
import { liveQuery } from 'dexie';
import { db } from '../../../db/db';
import { detectWhen, suggestTags } from './smart';
import { deleteForever, moveToTrash, setArchived, updateNote } from '../../../db/queries';
import type { FontKey, Note, PaperStyle } from '../../../db/types';
import { AnimatedNumber, COLORS, DropPill, NotebookIcon, IconButton, noteTint, useOpen } from '../../../components/ui';
import { useUI } from '../../../app/store';
import { haptic } from '../../../lib/haptics';
import { copyText, shareNote } from '../../../lib/share';
import { htmlToText, sanitizeHtml, wordCount } from '../../../lib/text';
import { exportMd, exportPdf, exportTxt } from '../export';
import { locate } from '../geo';
import { shareNoteImage } from '../shareCard';
import { recordVersion } from '../../history/versions';
import { HistoryModal } from '../../history/HistoryModal';
import { encryptHtml, createLock, packLock, unlock, type LockMeta } from '../../../lib/pin';
import { PinPrompt, PinSetup } from '../../lock/PinDialogs';
import { ReminderModal } from '../../reminders/ReminderModal';
import { compressImage, addAttachment, removeAttachment } from '../../media/images';
import { useAttachmentUrl } from '../../media/useAttachmentUrl';
import { ImageViewer } from '../../media/ImageViewer';
import { MicButton } from '../../../components/MicButton';
import { speechSupported, splitSpoken, startSpeech, type Session } from '../../media/speech';
import { Modal } from '../../../components/ui';
import { format } from 'date-fns';
import { FieldsPanel } from '../../templates/FieldsPanel';
import { getTemplate } from '../../templates/store';
import { EventWidgets } from '../../events/EventWidgets';
import { scheduleRevision, spacedTimes } from '../../reminders/reminders';
import { FormatBar } from './FormatBar';
import { applyToLine, createHeadingHint, createSlash, type SlashState } from './extensions';
import { ActionSheet } from '../../../components/ActionSheet';
import { burst } from '../../../lib/burst';
import { blip } from '../../../lib/sound';
import { takeOpenFrom } from '../../../lib/openFrom';
import { clearDone, countChecked, countTasks, extractItems, sinkDone, startsWithChecklist } from './content';

const SketchPad = lazy(() => import('../../media/SketchPad'));
type LockState = { key: CryptoKey; meta: LockMeta };

function Thumb({ id, onClick }: { id: string; onClick: () => void }) {
  const url = useAttachmentUrl(id);
  return (
    <button className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-line bg-black/10" aria-label="Open image" onClick={onClick}>
      {url && <img src={url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
    </button>
  );
}

const COLOR_NAMES = ['Paper', 'Rose', 'Sun', 'Mint', 'Sky', 'Lilac', 'Sand'];

/** One pill showing the current colour; opens a floating palette of big swatches. */
function ColorPicker({ value, custom, onChange, onCustom }: { value: number; custom?: string; onChange: (i: number) => void; onCustom: (hex: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative shrink-0">
      <button aria-haspopup="true" aria-expanded={open} aria-label={`Note color: ${custom ? custom : COLOR_NAMES[value]}`} onClick={() => setOpen(!open)}
        className="press grid h-9 w-9 place-items-center rounded-full border border-line bg-card transition-colors hover:border-accent">
        <span className="h-5 w-5 rounded-full ring-2 ring-accent" style={{ background: custom ?? COLORS[value] }} />
      </button>
      {open && (
        <div role="radiogroup" aria-label="Note color" className="pop absolute left-0 top-full z-50 mt-2 flex w-max max-w-[calc(100vw-1.5rem)] flex-wrap gap-2.5 rounded-2xl border border-line bg-card p-3 shadow-xl">
          {COLORS.map((c, i) => (
            <button key={i} role="radio" aria-checked={!custom && value === i} aria-label={COLOR_NAMES[i]} title={COLOR_NAMES[i]}
              onClick={() => { onChange(i); setOpen(false); }}
              className="press grid h-10 w-10 place-items-center rounded-full border border-line transition-transform hover:scale-110"
              style={{ background: c, boxShadow: !custom && value === i ? '0 0 0 2px var(--card), 0 0 0 4px var(--accent)' : undefined }}>
              {!custom && value === i && <Check size={16} className="text-accent" />}
            </button>
          ))}
          <label title="Pick any colour" aria-label="Custom colour" className="press relative grid h-10 w-10 cursor-pointer place-items-center overflow-hidden rounded-full border border-line transition-transform hover:scale-110"
            style={{ background: custom ?? 'conic-gradient(#f87171,#fbbf24,#4ade80,#38bdf8,#a78bfa,#f472b6,#f87171)', boxShadow: custom ? '0 0 0 2px var(--card), 0 0 0 4px var(--accent)' : undefined }}>
            {custom ? <Check size={16} className="text-accent" /> : <Plus size={16} className="text-white drop-shadow" />}
            <input type="color" value={custom ?? '#fff1c9'} onChange={(ev) => onCustom(ev.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        </div>
      )}
    </div>
  );
}

const FONTS: [FontKey, string][] = [['sans', 'Clean'], ['serif', 'Serif'], ['hand', 'Handwriting'], ['neat', 'Neat print'], ['messy', 'Messy script'], ['marker', 'Marker pen'], ['display', 'Bold display'], ['mono', 'Typewriter'], ['round', 'Rounded']];
const PAPERS: [PaperStyle, string][] = [['plain', 'Plain'], ['ruled', 'Ruled'], ['grid', 'Graph'], ['dotted', 'Dotted'], ['crumple', 'Crumpled'], ['torn', 'Torn edge']];

/** Wrapper loads the note, then mounts the editor once it exists. */
export function EditorSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const [note, setNote] = useState<Note | null | undefined>();
  const [open, setOpen] = useState<{ html: string; fields: Record<string, unknown>; key: CryptoKey; meta: LockMeta } | null>(null);
  useEffect(() => {
    let first = true;
    const sub = liveQuery(() => db.notes.get(id)).subscribe((n) => {
      if (first) { first = false; setNote(n ?? null); }
    });
    return () => sub.unsubscribe();
  }, [id]);
  useEffect(() => { if (note === null) onClose(); }, [note, onClose]);
  if (!note) return null;
  const meta = note.fields?._lock as LockMeta | undefined;
  if (note.locked && meta && !open) {
    return (
      <PinPrompt onCancel={onClose} onSubmit={async (pin) => {
        const r = await unlock(pin, meta);
        if (!r) return false;
        setOpen({ ...r, meta });
        return true;
      }} />
    );
  }
  const initial = open ? { ...note, html: open.html, text: htmlToText(open.html), fields: { ...open.fields, _lock: open.meta } } : note;
  return <Sheet key={initial.id} initial={initial} lock={open ? { key: open.key, meta: open.meta } : undefined} onClose={onClose} />;
}

function Sheet({ initial, lock, onClose }: { initial: Note; lock?: LockState; onClose: () => void }) {
  const reduce = useReducedMotion();
  const showToast = useUI((s) => s.showToast);
  const headingPopup = useUI((s) => s.headingPopup);
  const headingRef = useRef(headingPopup);
  headingRef.current = headingPopup;

  // Draft lives in a ref so autosave never reads stale state.
  const draft = useRef<Note>(initial);
  const [ui, setUi] = useState({
    title: initial.title, color: initial.color, customColor: initial.customColor, font: initial.font, paper: initial.paper, stickers: initial.stickers, tape: initial.tape, frame: initial.frame, stamp: initial.stamp, mood: initial.mood, cover: initial.cover, grad: initial.grad, titleFx: initial.titleFx, size: initial.size, emoji: initial.emoji, back: initial.back, place: initial.place, geo: initial.geo,
    tags: initial.tags, notebookId: initial.notebookId, pinned: initial.pinned, home: initial.home,
    attachmentIds: initial.attachmentIds, remindAt: initial.remindAt, repeat: initial.repeat, locked: initial.locked,
  });
  const lockRef = useRef<LockState | null>(lock ?? null);
  const tpl = getTemplate(initial.templateId);
  const tplSchema = tpl?.schema;
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>(() => {
    const { _lock: _l, ...rest } = initial.fields ?? {};
    void _l;
    return rest;
  });
  const remDirty = useRef(false);
  const [atts, setAtts] = useState<string[]>([]);
  const [viewer, setViewer] = useState<number | null>(null);
  const [sketch, setSketch] = useState(false);
  const [remModal, setRemModal] = useState(false);
  const [histModal, setHistModal] = useState(false);
  const [pinSetup, setPinSetup] = useState(false);
  const [voice, setVoice] = useState<null | 'text' | 'list'>(null);
  const [live, setLive] = useState('');
  const [voiceWorking, setVoiceWorking] = useState(false);
  const typeQueue = useRef<Promise<void>>(Promise.resolve());
  const [voiceIntro, setVoiceIntro] = useState<null | 'text' | 'list'>(null);
  const session = useRef<Session | null>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const scanRef = useRef<HTMLInputElement>(null);
  const [notebooks, setNotebooks] = useState<{ id: string; name: string }[]>([]);
  const [typing, setTyping] = useState(false);
  const [shareSheet, setShareSheet] = useState(false);
  // Swipe in from the left edge to go back, with the sheet following the finger.
  const backX = useMotionValue(0);
  const backStart = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const onBackStart = (e: React.TouchEvent) => { const t = e.touches[0]; backStart.current = { x: t.clientX, y: t.clientY, on: t.clientX < 28 }; };
  const onBackMove = (e: React.TouchEvent) => {
    const s = backStart.current; if (!s?.on) return;
    const t = e.touches[0]; const dx = t.clientX - s.x;
    if (Math.abs(t.clientY - s.y) > dx) { s.on = false; backX.set(0); return; }
    backX.set(Math.max(0, dx));
  };
  const onBackEnd = () => {
    if (!backStart.current?.on) return;
    backStart.current = null;
    if (backX.get() > 110) void close(); else void animate(backX, 0, { type: 'spring', stiffness: 400, damping: 38 });
  };
  const [focusMode, setFocusMode] = useState(false);
  const [extrasOpen, toggleExtras] = useOpen('editor-extras', false);
  const [optsOpen, toggleOpts] = useOpen('editor-options');
  const [decoOpen, setDecoOpen] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [fmtOpen, toggleFmt] = useOpen('editor-format');
  const [words, setWords] = useState(wordCount(initial.text));
  const [menu, setMenu] = useState(false);
  const [slash, setSlash] = useState<SlashState | null>(null);
  const [reading, setReading] = useState(false);
  const [hint, setHint] = useState<{ start: number; top: number; left: number } | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [inChecklist, setInChecklist] = useState(false);
  const timer = useRef<number>();
  const dirty = useRef(false);
  const failed = useRef(false);
  const hintTimer = useRef<number>();

  useEffect(() => {
    const sub = liveQuery(() => db.notebooks.orderBy('order').toArray()).subscribe(setNotebooks);
    return () => sub.unsubscribe();
  }, []);

  useEffect(() => {
    const sub = liveQuery(() => db.attachments.where('noteId').equals(initial.id).sortBy('createdAt')).subscribe((r) => setAtts(r.map((a) => a.id)));
    return () => sub.unsubscribe();
  }, [initial.id]);
  useEffect(() => () => session.current?.stop(), []);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    const d = draft.current;
    dirty.current = false; // edits made while saving set it again
    try {
      // Locked notes are written encrypted; plain text, items and search text are cleared.
      let { html, text, items, fields } = d;
      const lk = lockRef.current;
      const { _lock: _drop, ...rest } = d.fields ?? {};
      void _drop;
      fields = Object.keys(rest).length ? rest : undefined;
      if (lk) {
        lk.meta = await encryptHtml(lk.key, lk.meta, packLock(d.html, rest));
        html = ''; text = ''; items = undefined;
        fields = { _lock: lk.meta };
      }
      if (!lk) await recordVersion(await db.notes.get(d.id)); // keep the state we are about to overwrite
      await updateNote(d.id, {
        title: d.title, html, text, items, fields, kind: d.kind, color: d.color, customColor: d.customColor, font: d.font,
        stickers: d.stickers, tape: d.tape, frame: d.frame, stamp: d.stamp, mood: d.mood, cover: d.cover, grad: d.grad, titleFx: d.titleFx, size: d.size, emoji: d.emoji, back: d.back, place: d.place, geo: d.geo, paper: d.paper, tags: d.tags, notebookId: d.notebookId, pinned: d.pinned, home: d.home,
        locked: !!lk, attachmentIds: d.attachmentIds,
        // Only write reminder fields the user changed; the scheduler may have updated them meanwhile.
        ...(remDirty.current ? { remindAt: d.remindAt, repeat: d.repeat, remindFired: d.remindFired, spaced: d.spaced } : {}),
      });
      remDirty.current = false;
      failed.current = false;
    } catch {
      // Keep the draft in memory and tell the user; the next edit retries.
      dirty.current = true;
      if (!failed.current) showToast('Could not save. Your text is kept; storage may be full.');
      failed.current = true;
    }
  }, [showToast]);

  const schedule = useCallback(() => {
    dirty.current = true;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 400);
  }, [flush]);

  const patch = useCallback((p: Partial<Note>) => {
    draft.current = { ...draft.current, ...p };
    setUi((u) => ({ ...u, ...p }));
    schedule();
  }, [schedule]);

  // Opt-in: tag a brand-new note with where it was written.
  const geoNew = useUI((s) => s.geoNew);
  useEffect(() => {
    if (!geoNew || initial.geo || Date.now() - initial.createdAt > 15_000) return;
    void locate().then((g) => { if (g && !draft.current.geo) patch({ geo: g }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const extensions = useMemo(() => [
    StarterKit.configure({ heading: { levels: [1, 2] } }),
    Underline,
    Highlight,
    Link.extend({
      addAttributes() {
        return { ...this.parent?.(), noteId: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('data-note-id'), renderHTML: (a: { noteId?: string | null }) => (a.noteId ? { 'data-note-id': a.noteId } : {}) } };
      },
    }).configure({ openOnClick: false, autolink: true }),
    TaskList,
    TaskItem.configure({ nested: false }),
    Placeholder.configure({ placeholder: 'Start writing…  Type / for commands' }),
    createSlash(setSlash),
    createHeadingHint((start) => {
      const ed = editorRef.current;
      if (!ed) return;
      const c = ed.view.coordsAtPos(Math.min(start + 1, ed.state.doc.content.size));
      setHint({ start, top: c.bottom + 34, left: Math.max(12, Math.min(c.left, window.innerWidth - 320)) });
      clearTimeout(hintTimer.current);
      hintTimer.current = window.setTimeout(() => setHint(null), 4000);
    }, () => headingRef.current),
  ], []);

  const lastChecked = useRef(0);
  const [linkAt, setLinkAt] = useState<{ pos: number; strip: number } | null>(null);
  const editor = useEditor({
    extensions,
    content: initial.html || '',
    editorProps: {
      // Plain-text paste by default keeps notes clean.
      handlePaste: (view, e) => {
        const text = e.clipboardData?.getData('text/plain');
        if (!text) return false;
        view.pasteText(text);
        return true;
      },
    },
    onCreate: ({ editor: e }) => { lastChecked.current = countChecked(e.state.doc); },
    onUpdate: ({ editor: e }) => {
      setHint(null);
      const at = e.state.selection.from;
      if (at >= 2 && e.state.doc.textBetween(at - 2, at, '\n', '\0') === '[[') setLinkAt({ pos: at, strip: 2 });
      const checked = countChecked(e.state.doc);
      if (checked !== lastChecked.current) {
        const total = countTasks(e.state.doc);
        if (checked > lastChecked.current && total >= 2 && checked === total) { burst(window.innerWidth / 2, window.innerHeight * 0.55); blip('done'); }
        lastChecked.current = checked;
        if (sinkDone(e)) return; // dispatch triggers another update with the sorted list
      }
      const json = e.getJSON();
      const text = htmlToText(e.getHTML());
      const keepKind = draft.current.kind === 'text' || draft.current.kind === 'checklist';
      draft.current = {
        ...draft.current,
        html: sanitizeHtml(e.getHTML()), text,
        items: extractItems(json),
        kind: keepKind ? (startsWithChecklist(json) ? 'checklist' : 'text') : draft.current.kind,
      };
      setWords(wordCount(text));
      schedule();
    },
    onSelectionUpdate: ({ editor: e }) => setInChecklist(e.isActive('taskList')),
  });
  const editorRef = useRef(editor);
  editorRef.current = editor;
  useEffect(() => { if (ui.font === 'neat' || ui.font === 'messy' || ui.font === 'marker') loadHandFonts(); }, [ui.font]);
  const backlinks = useLiveQuery(() => db.notes.filter((n) => !n.deletedAt && !n.locked && n.id !== initial.id && n.html.includes(`data-note-id="${initial.id}"`)).toArray(), [initial.id]);
  const goNote = async (id: string) => { await flush(); if (!failed.current) useUI.getState().openEditor(id); };
  const insertLink = (n: { id: string; title: string }) => {
    const at = linkAt; setLinkAt(null);
    if (!editor || !at) return;
    editor.chain().focus().deleteRange({ from: at.pos - at.strip, to: at.pos }).insertContent([{ type: 'text', text: n.title, marks: [{ type: 'link', attrs: { href: '#', noteId: n.id } }] }, { type: 'text', text: ' ' }]).run();
  };

  // Never lose data: flush when the tab hides or the page is closed.
  useEffect(() => {
    const h = () => { void flush(); };
    const v = () => document.visibilityState === 'hidden' && h();
    window.addEventListener('pagehide', h);
    document.addEventListener('visibilitychange', v);
    return () => { window.removeEventListener('pagehide', h); document.removeEventListener('visibilitychange', v); };
  }, [flush]);

  useEffect(() => { if (!initial.html && !initial.title) editor?.commands.focus(); }, [editor, initial.html, initial.title]);

  const close = useCallback(async () => {
    await flush();
    if (failed.current) return; // keep the sheet open so the draft is not lost
    const d = draft.current;
    const empty = !d.title.trim() && !d.text.trim() && !(d.items?.length) && !d.attachmentIds.length;
    if (empty) await deleteForever([d.id]);
    else if (initial.templateId === 'study' && !d.remindAt && !d.locked && !d.spaced?.length) {
      showToast('Remind me to revise this? (1, 3 and 7 days)', () => void scheduleRevision(d.id), { label: 'Set reminders' });
    }
    onClose();
  }, [flush, onClose, showToast, initial.templateId]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !slash) void close(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [close, slash]);

  const act = async (kind: 'archive' | 'trash') => {
    await flush();
    const id = draft.current.id;
    if (kind === 'archive') {
      await setArchived([id], !draft.current.archived);
      showToast(draft.current.archived ? 'Unarchived' : 'Archived', () => void setArchived([id], draft.current.archived));
    } else {
      await moveToTrash([id]);
      showToast('Moved to trash', () => void db.notes.update(id, { deletedAt: undefined }));
    }
    haptic();
    onClose();
  };

  // Smart chips: a reminder time spotted in the text, and tags worth adding. Computed on the phone, nothing is sent anywhere.
  const [knownTags, setKnownTags] = useState<string[]>([]);
  useEffect(() => { void db.notes.toArray().then((all) => setKnownTags([...new Set(all.filter((n) => !n.deletedAt && !n.locked).flatMap((n) => n.tags))])); }, []);
  const smartWhen = !ui.remindAt && !ui.locked && words >= 2 ? detectWhen(draft.current.text) : undefined;
  const smartTags = !ui.locked && words >= 3 ? suggestTags(ui.title, draft.current.text, ui.tags, knownTags) : [];
  // Scan text from a photo: reads it on the phone and types it into the note.
  const onScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editorRef.current) return;
    if (ui.locked) return showToast('Unlock the note first');
    showToast('Reading the text. The first scan downloads the reader (about 8 MB).');
    try {
      const { scanText } = await import('../../media/ocr');
      let last = 0;
      const text = await scanText(file, (p, status) => { if (status.includes('recognizing') && p - last >= 25) { last = p; showToast(`Reading the text… ${p}%`); } });
      if (!text) return showToast('No text found in that photo');
      const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      editorRef.current.chain().focus().insertContent(text.split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('')).run();
      haptic();
      showToast('Text added. Please check it for mistakes.');
    } catch { showToast('Could not read the text. The first scan needs an internet connection.'); }
  };

  const addTag = (raw: string) => {
    const t = raw.trim().replace(/^#/, '').toLowerCase();
    if (t && !ui.tags.includes(t)) patch({ tags: [...ui.tags, t] });
    setTagInput('');
  };

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    let ids = draft.current.attachmentIds;
    for (const f of files) {
      try {
        const { blob, w, h } = await compressImage(f);
        ids = [...ids, await addAttachment(draft.current.id, blob, 'image', w, h)];
      } catch { showToast('Could not add that image'); }
    }
    if (ids !== draft.current.attachmentIds) patch({ attachmentIds: ids });
  };
  const dropAttachment = async (id: string) => {
    await removeAttachment(id);
    patch({ attachmentIds: draft.current.attachmentIds.filter((x) => x !== id) });
  };

  const insertSpoken = (mode: 'text' | 'list', t: string) => {
    const ed = editorRef.current;
    if (!ed || !t) return;
    // Spoken commands at the start of a phrase: "title buy groceries", "tag work and home". Anything else is typed into the note.
    const cmd = t.match(/^(title|tags?|hashtags?)[\s,:]+(.+)$/i);
    if (cmd) {
      const body = cmd[2].trim().replace(/[.!?]$/, '');
      if (/^title$/i.test(cmd[1])) { patch({ title: body.replace(/^./, (ch) => ch.toUpperCase()) }); haptic(8); return; }
      const have = draft.current.tags ?? [];
      const add = body.split(/,|\band\b/i).map((x) => x.trim().replace(/^#/, '').replace(/\s+/g, '-').toLowerCase()).filter((x) => x && !have.includes(x));
      if (add.length) { patch({ tags: [...have, ...add] }); haptic(8); showToast('Tagged ' + add.map((x) => '#' + x).join(' ')); }
      return;
    }
    if (mode === 'text') {
      // Words appear one by one, like typing. With Reduce motion on, the phrase lands at once.
      const words = useUI.getState().reduceMotion ? [t] : t.split(/\s+/);
      typeQueue.current = typeQueue.current.then(async () => {
        for (let i = 0; i < words.length; i++) {
          if (ed.isDestroyed) return;
          ed.chain().focus().insertContent(words[i] + ' ').run();
          if (words.length > 1) await new Promise((r) => setTimeout(r, 55));
        }
      });
      return;
    }
    const items = splitSpoken(t).map((x) => ({ type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph', content: [{ type: 'text', text: x }] }] }));
    if (items.length) ed.chain().focus().insertContent(ed.isActive('taskList') ? items : { type: 'taskList', content: items }).run();
  };
  const runVoice = (mode: 'text' | 'list') => {
    haptic(20);
    const s = startSpeech({
      continuous: mode === 'text',
      onText: (t) => { setLive(''); insertSpoken(mode, t); },
      onInterim: setLive,
      onStatus: (st) => setVoiceWorking(st === 'working'),
      onEnd: (err) => {
        session.current = null; setVoice(null); setLive(''); setVoiceWorking(false);
        if (err === 'not-allowed' || err === 'service-not-allowed') showToast('Microphone access is blocked in your browser settings.');
        else if (err === 'model') showToast('The voice model could not run. Turn off Accurate voice in Settings to use the browser service.');
        else if (err && err !== 'no-speech' && err !== 'aborted') showToast('Voice typing stopped. Check your connection.');
      },
    });
    session.current = s; setVoice(mode);
  };
  const beginVoice = (mode: 'text' | 'list') => {
    if (!speechSupported()) { showToast('Voice typing works in Chrome and Edge.'); return; }
    if (!useUI.getState().voiceIntroSeen) { setVoiceIntro(mode); return; }
    runVoice(mode);
  };

  // The + menu's Voice start: begin voice typing as soon as the new note opens.
  useEffect(() => {
    if (!fabIntent.voice) return;
    fabIntent.voice = false;
    const t = setTimeout(() => beginVoice('text'), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Grow out of the tapped card instead of sliding up from the bottom.
  const [fromRect] = useState(() => (reduce ? null : takeOpenFrom()));
  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sheetRef.current;
    if (!el || !fromRect || typeof el.animate !== 'function') return;
    const dx = fromRect.x - innerWidth / 2, dy = fromRect.y - innerHeight / 2;
    el.animate(
      [{ translate: `${dx}px ${dy}px`, scale: `${Math.min(1, fromRect.w / el.offsetWidth)} ${Math.min(1, fromRect.h / el.offsetHeight)}`, opacity: 0.2, borderRadius: '24px' },
        { translate: '0 0', scale: '1 1', opacity: 1, borderRadius: '0px' }],
      { duration: 380, easing: 'cubic-bezier(.2,.85,.25,1)' },
    );
  }, [fromRect]);

  const toggleChecklist = () => { editor?.chain().focus().toggleTaskList().run(); haptic(); };

  return (
    <m.div
      ref={sheetRef}
      role="dialog" aria-label="Edit note"
      initial={reduce || fromRect ? false : { y: '100%' }} animate={{ y: 0 }} exit={reduce ? undefined : { y: '100%' }}
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 38, mass: 0.9 }}
      className="fixed inset-0 z-50 mx-auto flex h-[100dvh] max-w-[900px] flex-col overflow-hidden bg-bg shadow-md xl:left-auto xl:right-0 xl:mx-0 xl:w-[min(780px,54vw)] xl:max-w-none xl:border-l xl:border-line xl:shadow-2xl"
      style={{ ...noteTint(ui), x: backX }} onTouchStart={onBackStart} onTouchMove={onBackMove} onTouchEnd={onBackEnd}
    >
      <header className="editor-head flex items-center gap-1 px-2 pt-[env(safe-area-inset-top)]">
        <IconButton label="Close editor" onClick={() => void close()}><ArrowLeft size={20} aria-hidden /></IconButton>
        {ui.emoji && <span aria-hidden className="select-none pl-1 text-2xl leading-none">{ui.emoji}</span>}
        <input
          aria-label="Title" value={ui.title} placeholder="Title" onChange={(e) => patch({ title: e.target.value })}
          className={`min-w-0 flex-1 bg-transparent py-2 text-lg font-semibold outline-none f-${ui.font} ${ui.titleFx ? `fx-${ui.titleFx}` : ''}`}
        />
        <button className="ios-only press px-3 py-2 text-[17px] font-semibold text-accent" onClick={() => void close()}>Done</button>
        <IconButton label={focusMode ? 'Leave focus mode' : 'Focus mode'} active={focusMode} onClick={() => setFocusMode(!focusMode)}>{focusMode ? <Minimize2 size={18} aria-hidden /> : <Maximize2 size={18} aria-hidden />}</IconButton>
        <IconButton label={draft.current.archived ? 'Unarchive' : 'Archive'} onClick={() => void act('archive')}><Archive size={18} aria-hidden /></IconButton>
        <IconButton label="Move to trash" onClick={() => void act('trash')}><Trash2 size={16} strokeWidth={1.5} aria-hidden /></IconButton>
        <IconButton label="Share and export" onClick={() => setShareSheet(true)}><Share2 size={18} aria-hidden /></IconButton>
        <div className="relative">
          <IconButton label="More" onClick={() => setMenu((m) => !m)} active={menu}><MoreHorizontal size={20} aria-hidden /></IconButton>
          {menu && (
            <div role="menu" className="absolute right-0 top-11 z-10 max-h-[70dvh] w-52 overflow-y-auto rounded-xl border border-line bg-card text-sm shadow-md" onMouseLeave={() => setMenu(false)}>
              {[
                ['#Organise', () => {}],
                [ui.pinned ? 'Unpin' : 'Pin to top', () => patch({ pinned: !ui.pinned })],
                [ui.home ? 'Remove from Home' : 'Add to Home', () => patch({ home: !ui.home })],
                [ui.remindAt ? 'Edit reminder' : 'Reminder', () => setRemModal(true)],
                ...(initial.templateId === 'study' && !ui.locked ? [['Revision reminders (1, 3, 7 days)', () => {
                  const [first, ...rest] = spacedTimes();
                  remDirty.current = true;
                  patch({ remindAt: first, repeat: 'none', remindFired: false, spaced: rest });
                  showToast('Revision reminders set');
                }] as [string, () => void]] : []),
                [ui.locked ? 'Remove lock' : 'Lock with PIN', () => {
                  if (ui.locked) { lockRef.current = null; patch({ locked: false }); showToast('Lock removed'); } else setPinSetup(true);
                }],
                ['#Add', () => {}],
                ['Take photo', () => camRef.current?.click()],
                ['Add image', () => galRef.current?.click()],
                ['Scan text from photo', () => scanRef.current?.click()],
                ['Sketch', () => setSketch(true)],
                [voice ? 'Stop voice typing' : 'Voice typing', () => (voice ? session.current?.stop() : beginVoice('text'))],
                ['Voice to checklist', () => beginVoice('list')],
                ['#View', () => {}],
                ['Reading mode', () => setReading(true)],
                ['Word count', () => { const w = (editor?.getText() ?? '').trim().split(/\s+/).filter(Boolean).length; showToast(`${w} word${w === 1 ? '' : 's'} · about ${Math.max(1, Math.round(w / 200))} min read`); }],
                ...(!ui.locked ? [['Version history', async () => { await flush(); setHistModal(true); }] as [string, () => void]] : []),
                ['#Copy', () => {}],
                ['Copy as text', async () => showToast((await copyText(draft.current.text)) ? 'Copied' : 'Copy failed')],
                ['Copy with formatting', async () => showToast((await copyText(draft.current.text, draft.current.html)) ? 'Copied' : 'Copy failed')],
              ].map(([label, fn]) => (label as string).startsWith('#') ? (
                <p key={label as string} className="border-t border-line px-4 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted first:border-t-0">{(label as string).slice(1)}</p>
              ) : (
                <button key={label as string} className="block w-full px-4 py-3 text-left hover:bg-accent/10"
                  onClick={() => { void (fn as () => void)(); setMenu(false); }}>{label as string}</button>
              ))}
            </div>
          )}
        </div>
      </header>

      <div hidden={focusMode} className={`flex items-start gap-1 px-3 pb-2 text-sm transition-opacity duration-300 hover:opacity-100 focus-within:opacity-100 ${typing ? 'opacity-60' : ''}`}>
        <button type="button" aria-expanded={optsOpen} aria-label={optsOpen ? 'Hide options' : 'Show options'} onClick={toggleOpts}
          className="press grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-card text-muted transition-colors hover:border-accent hover:text-accent">
          <SlidersHorizontal size={16} aria-hidden />
        </button>
      {optsOpen && <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 pl-0.5">
        <ColorPicker value={ui.color} custom={ui.customColor} onChange={(i) => patch({ color: i as Note['color'], customColor: undefined })} onCustom={(hex) => patch({ customColor: hex })} />
        <DropPill iconOnly icon={<Type size={16} aria-hidden />} label="Font" value={ui.font} onChange={(k) => patch({ font: k as FontKey })}
          options={FONTS.map(([k, l]) => ({ key: k, label: l, className: `f-${k}`, preview: <span className={`f-${k} w-6 text-lg`} aria-hidden>Aa</span> }))} />
        <DropPill iconOnly icon={<StickyNote size={16} aria-hidden />} label="Paper style" value={ui.paper} onChange={(k) => patch({ paper: k as PaperStyle })}
          options={PAPERS.map(([k, l]) => ({ key: k, label: l, preview: <span className={`paper-${k} h-6 w-8 shrink-0 overflow-hidden rounded-md border border-line`} aria-hidden /> }))} />
        <DropPill iconOnly label="Notebook" icon={<NotebookIcon />} value={ui.notebookId ?? ''} onChange={(k) => patch({ notebookId: k || undefined })}
          options={[{ key: '', label: 'None' }, ...notebooks.map((n) => ({ key: n.id, label: n.name }))]} />
        <button type="button" aria-label="Link a note" title="Link a note" className="press grid h-9 w-9 place-items-center rounded-full border border-line bg-card" onClick={() => setLinkAt({ pos: editor?.state.selection.from ?? 0, strip: 0 })}><LinkIcon size={16} aria-hidden /></button>
        <button type="button" aria-label="Place and location" title="Place and location" aria-expanded={placeOpen} onClick={() => { setPlaceOpen(!placeOpen); setDecoOpen(false); }}
          className={`press grid h-9 w-9 place-items-center rounded-full border bg-card ${placeOpen || ui.place || ui.geo ? 'border-accent text-accent' : 'border-line'}`}><MapPin size={16} aria-hidden /></button>
        <Decorate open={decoOpen} onOpenChange={(o) => { setDecoOpen(o); if (o) setPlaceOpen(false); }} value={ui} hasPhoto={ui.attachmentIds.length > 0} onChange={(p) => patch(p)} />
        {placeOpen && (
          <div className="basis-full rounded-2xl border border-line bg-card p-3" role="group" aria-label="Place and location">
            <input aria-label="Place" placeholder="Place, for example Cafe Nook" value={ui.place ?? ''} onChange={(e) => patch({ place: e.target.value || undefined })}
              className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm" />
            <button type="button" className={`press mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${ui.geo ? 'border-accent font-medium text-accent' : 'border-line text-muted'}`} aria-label={ui.geo ? 'Remove saved location' : 'Save my location on this note'}
              onClick={() => { if (ui.geo) { patch({ geo: undefined }); return; } void locate().then((g) => g ? patch({ geo: g }) : showToast('Could not get your location')); }}>
              <MapPin size={14} aria-hidden />{ui.geo ? `${ui.geo.lat.toFixed(3)}, ${ui.geo.lon.toFixed(3)} · remove` : 'Save my location'}
            </button>
          </div>
        )}
      </div>}
      </div>

      <div hidden={focusMode} className="flex flex-wrap items-center gap-1.5 px-3 pb-2">
        {ui.tags.map((t) => (
          <button key={t} className="badge px-2 py-0.5 text-xs" aria-label={`Remove tag ${t}`}
            onClick={() => patch({ tags: ui.tags.filter((x) => x !== t) })}>#{t} <X size={11} className="inline" aria-hidden /></button>
        ))}
        {ui.remindAt && (
          <button className="tint px-2.5 py-0.5 text-xs font-medium text-accent" onClick={() => setRemModal(true)}>
            <Bell size={12} aria-hidden />{format(ui.remindAt, 'd MMM, h:mm a')}{ui.repeat && ui.repeat !== 'none' ? ` · ${ui.repeat}` : ''}
          </button>
        )}
        {ui.locked && <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs">🔒 Locked</span>}
        {smartWhen !== undefined && (
          <button type="button" className="tint-dash px-2.5 py-0.5 text-xs font-medium text-accent" title="Set this reminder"
            onClick={() => { remDirty.current = true; patch({ remindAt: smartWhen, repeat: 'none', remindFired: false }); haptic(); showToast(`Reminder set for ${format(smartWhen, 'EEE d MMM, h:mm a')}`); }}>
            <Bell size={12} aria-hidden /> Remind me {format(smartWhen, 'EEE d MMM, h:mm a')}?
          </button>
        )}
        {smartTags.map((t) => (
          <button key={t} type="button" className="tint-dash px-2 py-0.5 text-xs text-muted" title="Add this tag" aria-label={`Add tag ${t}`} onClick={() => addTag(t)}>+ #{t}</button>
        ))}
        <input aria-label="Add tag" placeholder="+ tag" value={tagInput} onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagInput); } }}
          onBlur={() => tagInput && addTag(tagInput)}
          className="w-20 bg-transparent text-xs outline-none placeholder:text-muted" />
        <MicButton label="Speak the title" text="Title" onText={(x) => patch({ title: x.replace(/^title[\s,:]+/i, '').replace(/[.!?]$/, '').replace(/^./, (ch) => ch.toUpperCase()) })} />
        <MicButton label="Speak tags" text="Tags" onText={(x) => { for (const tg of x.split(/,|\band\b/i)) { const v = tg.trim().replace(/^#/, '').replace(/\s+/g, '-').toLowerCase().replace(/[.!?]$/, ''); if (v && !(draft.current.tags ?? []).includes(v)) patch({ tags: [...(draft.current.tags ?? []), v] }); } }} />
      </div>

      {(!!ui.stickers?.length || ui.tape || ui.stamp || ui.mood !== undefined || ui.grad !== undefined || ui.frame) && !focusMode && (
        <button type="button" aria-label="Edit decorations" title="Edit decorations" onClick={() => { if (!optsOpen) toggleOpts(); setDecoOpen(true); }}
          className="deco-strip mx-3 mb-1 flex items-center gap-3 overflow-hidden rounded-xl border border-line px-3 py-2 text-left"
          style={ui.grad !== undefined && GRADS[ui.grad] ? { backgroundImage: GRADS[ui.grad][1] } : undefined}>
          {ui.tape ? <span aria-hidden className="h-4 w-14 shrink-0 rounded-sm border border-line" style={{ background: TAPES[ui.tape]?.[1], rotate: '-3deg' }} /> : null}
          <span aria-hidden className="flex items-center gap-1.5 text-3xl leading-none">
            {ui.stickers?.map((s, i) => <span key={s} style={{ rotate: `${(i % 3 - 1) * 8}deg` }}>{s}</span>)}
          </span>
          {ui.mood !== undefined && <span aria-hidden className="text-2xl leading-none">{MOOD_EMOJI[ui.mood]}</span>}
          {ui.stamp && <span aria-hidden className={`ink-stamp ${ui.stamp}`} style={{ position: 'static', rotate: '-4deg' }}>{ui.stamp.toUpperCase()}</span>}
          <span className="ml-auto text-xs text-muted">Edit</span>
        </button>
      )}
      <div onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onClick={(e) => { const a = (e.target as HTMLElement).closest('a[data-note-id]'); if (a) { e.preventDefault(); void goNote(a.getAttribute('data-note-id')!); } }} className={`editor flex-1 overflow-y-auto px-4 pb-2 pt-0 text-base paper-${ui.paper} f-${ui.font}`} data-size={ui.size}>
        {editor && (
          <BubbleMenu editor={editor} tippyOptions={{ duration: 120 }} className="flex overflow-hidden rounded-lg border border-line bg-card text-sm shadow-md">
            <button className="px-3 py-2 font-semibold" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()}>B</button>
            <button className="px-3 py-2 italic" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleItalic().run()}>I</button>
            <button className="px-3 py-2 font-semibold" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H</button>
            <button className="px-3 py-2 underline" onMouseDown={(e) => e.preventDefault()} onClick={() => {
              const prev = editor.getAttributes('link').href as string | undefined;
              const url = window.prompt('Link address', prev ?? 'https://');
              if (url === null) return;
              if (url === '') editor.chain().focus().unsetLink().run();
              else editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
            }}>Link</button>
          </BubbleMenu>
        )}
        <EditorContent editor={editor} />
        {!!backlinks?.length && (
          <div className="mt-3 rounded-lg bg-white/50 px-3 py-2 text-xs font-semibold" aria-label="Linked from">
            Linked from: {backlinks.map((b, i) => <span key={b.id}>{i ? ' · ' : ''}<button type="button" className="underline" onClick={() => void goNote(b.id)}>{b.title || b.text.slice(0, 24) || 'Untitled'}</button></span>)}
          </div>
        )}
      </div>
      {reading && <ReadMode title={ui.title} html={draft.current.html} font={ui.font} emoji={ui.emoji} onClose={() => setReading(false)} />}
      {linkAt && <NoteLinkPicker exceptId={initial.id} onPick={insertLink} onClose={() => setLinkAt(null)} />}

      {(tplSchema || tpl?.widgets) && !focusMode && (
        <div className="shrink-0 border-t border-line bg-card">
          <button type="button" aria-expanded={extrasOpen} onClick={toggleExtras}
            className="press flex w-full items-center justify-between px-4 py-2.5 text-sm font-semibold">
            <span className="flex items-center gap-2"><ChevronDown size={16} className={`text-muted transition-transform ${extrasOpen ? '' : '-rotate-90'}`} aria-hidden />Details, people and photos</span>
            <span className="text-xs font-normal text-muted">{extrasOpen ? 'Hide' : 'Show'}</span>
          </button>
          {extrasOpen && <div className="max-h-[45dvh] overflow-y-auto border-t border-line">
          {tplSchema && <FieldsPanel schema={tplSchema} values={fieldValues} onChange={(id, v) => { patch({ fields: { ...draft.current.fields, [id]: v } }); setFieldValues((f) => ({ ...f, [id]: v })); }} />}
          {tpl?.widgets && (
            <EventWidgets widgets={tpl.widgets} noteId={initial.id} title={ui.title} fields={fieldValues} atts={atts}
              onOpenPhoto={setViewer} onCamera={() => camRef.current?.click()} onGallery={() => galRef.current?.click()} />
          )}
          </div>}
        </div>
      )}

      {shareSheet && (
        <ActionSheet title="Share and export" onClose={() => setShareSheet(false)} actions={[
          { label: 'Send to an app', run: async () => {
            paperPlane();
            const r = await shareNote(draft.current.title, `${draft.current.title}\n\n${draft.current.text}`.trim());
            if (r === 'copied') showToast('Copied to clipboard');
            if (r === 'failed') showToast('Sharing is not available');
          } },
          { label: 'Share as image', run: async () => {
            if (ui.locked) return showToast('Unlock the note to share it');
            paperPlane();
            try { await shareNoteImage(draft.current); } catch { showToast('Could not make the image'); }
          } },
          { label: 'Export as PDF', run: async () => { showToast('Preparing PDF…'); try { await exportPdf(draft.current); } catch { showToast('PDF export failed'); } } },
          { label: 'Export as Markdown', run: () => exportMd(draft.current) },
          { label: 'Export as text', run: () => exportTxt(draft.current) },
        ]} />
      )}
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onFiles} />
      <input ref={galRef} type="file" accept="image/*" multiple hidden onChange={onFiles} />
      <input ref={scanRef} type="file" accept="image/*" hidden onChange={onScan} aria-label="Scan text from a photo" />
      {atts.length > 0 && !tpl?.widgets?.includes('album') && (
        <div className="flex gap-2 overflow-x-auto border-t border-line px-3 py-2" aria-label="Attachments">
          {atts.map((id, i) => <Thumb key={id} id={id} onClick={() => setViewer(i)} />)}
        </div>
      )}
      {!voice && editor && !focusMode && (
        <button type="button" aria-label="Speak to type" title="Speak to type" onMouseDown={(e) => e.preventDefault()} onClick={() => beginVoice('text')}
          className="mic-fab press fixed bottom-28 right-4 z-[65] flex items-center gap-1.5 rounded-full py-2.5 pl-3 pr-4 text-sm font-semibold text-white">
          <Mic size={18} aria-hidden />Speak
        </button>
      )}
      {voice && (
        <div className="fixed inset-x-0 bottom-28 z-[65] flex flex-col items-center gap-2 px-6">
          {live && <p aria-live="polite" className="max-w-full truncate rounded-xl bg-black/70 px-3 py-1.5 text-sm italic text-white">{live}</p>}
          <button onClick={() => session.current?.stop()} className="voice-pill flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-sm text-white shadow-md">
            <span aria-hidden className="voice-wave"><i /><i /><i /><i /><i /></span> {voiceWorking ? 'Turning speech into text…' : 'Listening… tap to stop'}
          </button>
        </div>
      )}
      {viewer !== null && <ImageViewer ids={atts} start={viewer} onClose={() => setViewer(null)} onDelete={(id) => void dropAttachment(id)} />}
      {sketch && (
        <Suspense fallback={null}>
          <SketchPad onClose={() => setSketch(false)} onSave={async (blob, w, h) => {
            const id = await addAttachment(draft.current.id, blob, 'sketch', w, h);
            patch({ attachmentIds: [...draft.current.attachmentIds, id] });
            setSketch(false);
          }} />
        </Suspense>
      )}
      {histModal && <HistoryModal noteId={initial.id} onClose={() => setHistModal(false)} onRestored={() => { dirty.current = false; showToast('Version restored'); onClose(); }} />}
      {remModal && (
        <ReminderModal remindAt={ui.remindAt} repeat={ui.repeat} onClose={() => setRemModal(false)}
          onSave={(at, repeat) => { remDirty.current = true; patch({ remindAt: at, repeat, remindFired: false }); setRemModal(false); haptic(); showToast('Reminder set'); }}
          onClear={() => { remDirty.current = true; patch({ remindAt: undefined, repeat: undefined, remindFired: undefined }); setRemModal(false); }} />
      )}
      {pinSetup && (
        <PinSetup onCancel={() => setPinSetup(false)} onDone={async (pin) => {
          const { meta, key } = await createLock(pin);
          lockRef.current = { key, meta };
          patch({ locked: true });
          setPinSetup(false); haptic(); showToast('Note locked');
        }} />
      )}
      {voiceIntro && (
        <Modal title="Voice typing" onClose={() => setVoiceIntro(null)}>
          <p className="text-sm">Your browser will ask to use the microphone. Speech is turned into text by your browser's speech service, so it may be sent to that service. The app itself never uploads anything.</p>
          <button className="mt-4 w-full rounded-lg bg-accent py-2.5 text-onaccent" onClick={() => { const m = voiceIntro; useUI.getState().setPref('voiceIntroSeen', true); setVoiceIntro(null); runVoice(m); }}>Continue</button>
        </Modal>
      )}

      {hint && editor && (
        <div className="fixed z-[60] flex gap-1 rounded-xl border border-line bg-card p-1 text-sm shadow-md" style={{ top: hint.top, left: hint.left }}>
          {([
            ['Heading', (c: ReturnType<typeof editor.chain>) => c.setNode('heading', { level: 1 })],
            ['Sub-heading', (c: ReturnType<typeof editor.chain>) => c.setNode('heading', { level: 2 })],
            ['Bullet', (c: ReturnType<typeof editor.chain>) => c.toggleBulletList()],
            ['Quote', (c: ReturnType<typeof editor.chain>) => c.toggleBlockquote()],
          ] as const).map(([label, fn]) => (
            <button key={label} className="rounded-lg px-2.5 py-1.5 hover:bg-accent/15" onMouseDown={(e) => e.preventDefault()}
              onClick={() => { applyToLine(editor, hint.start, fn); setHint(null); }}>{label}</button>
          ))}
          <button className="px-2 text-muted" aria-label="Dismiss" onMouseDown={(e) => e.preventDefault()} onClick={() => setHint(null)}><X size={14} aria-hidden /></button>
        </div>
      )}

      {slash && slash.items.length > 0 && slash.rect && (
        <div className="fixed z-[60] w-56 overflow-hidden rounded-xl border border-line bg-card text-sm shadow-md"
          style={{ top: Math.min(slash.rect.bottom + 6, window.innerHeight - 280), left: Math.max(8, Math.min(slash.rect.left, window.innerWidth - 232)) }}>
          {slash.items.map((it, i) => (
            <button key={it.title} className={`flex w-full items-baseline justify-between px-3 py-2.5 text-left ${i === slash.index ? 'bg-accent/15' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); slash.pick(it); }}>
              <span>{it.title}</span><span className="text-xs text-muted">{it.hint}</span>
            </button>
          ))}
        </div>
      )}

      <footer className="border-t border-line bg-card/80 pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between px-4 pt-1.5 text-xs text-muted">
          <span><AnimatedNumber value={words} /> {words === 1 ? 'word' : 'words'}</span>
          <button type="button" aria-expanded={fmtOpen} onMouseDown={(ev) => ev.preventDefault()} onClick={toggleFmt} className="press inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-accent"><Type size={13} aria-hidden />{fmtOpen ? 'Hide formatting' : 'Formatting'}</button>
          {inChecklist && <button className="underline" onMouseDown={(e) => e.preventDefault()} onClick={() => editor && clearDone(editor)}>Clear done</button>}
        </div>
        {editor && fmtOpen && !focusMode && <FormatBar editor={editor} onChecklist={toggleChecklist} />}
      </footer>
    </m.div>
  );
}



