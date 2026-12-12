import { CountdownStickies } from '../calendar/CountdownStickies';
import { useEffect, useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Folder, Hash, Palette, Pin, RotateCcw, Trash2, X } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { db } from '../../db/db';
import {
  bulkUpdate, createNote, deleteForever, duplicateNote, emptyTrash, moveToTrash, restoreFromTrash, saveOrder, setArchived,
} from '../../db/queries';
import type { Note } from '../../db/types';
import { MicButton } from '../../components/MicButton';
import { Chip, COLORS, DropPill, EmptyState, IconButton, NotebookIcon, NotesSkeleton } from '../../components/ui';
import { useUI } from '../../app/store';
import { haptic } from '../../lib/haptics';
import { blip } from '../../lib/sound';
import { markRestored } from '../../lib/restored';
import { CRUSH_MS, FLY_MS, bounceTab, crumpleToss, flyTo, glideFrom, shakeTab, shred, snapshotLayout } from '../../lib/shred';
import { ENVELOPE_FLY_MS, FOLD_MS, foldToEnvelope, photocopy } from '../../lib/paperFx';
import { allTags, filterNotes, groupByAge, groupPinned, type SortKey, type View } from './filter';
import { NoteGrid } from './NoteGrid';
import { NoteCard } from './NoteCard';
import { SavedSearches } from './SavedSearches';
import { askConfirm } from '../../components/Alert';
import { TrashBin, useDrag } from './dragDrop';
import { InstallCard, QuickAddBar, SearchPanel, rememberSearch } from './QuickBars';

const SORTS: [SortKey, string][] = [['manual', 'Manual'], ['edited', 'Last edited'], ['created', 'Created'], ['color', 'Color'], ['az', 'A to Z']];
const EMPTY: Record<View, [string, string, string]> = {
  notes: ['📝', 'Your wall is empty', 'Tap + to stick your first note on it.'],
  archive: ['🗄', 'Archive is empty', 'Swipe a note sideways to archive it.'],
  trash: ['🗑', 'Trash is spotless', 'Deleted notes hang out here for 30 days, just in case.'],
};

export function NotesScreen({ view }: { view: View }) {
  const ui = useUI();
  const all = useLiveQuery(() => db.notes.toArray(), []);
  const notebooks = useLiveQuery(() => db.notebooks.orderBy('order').toArray(), []) ?? [];
  const [menu, setMenu] = useState<{ note: Note; x: number; y: number } | null>(null);
  useEffect(() => { useDrag.getState().set({ liftId: menu?.note.id }); }, [menu]);
  const [emptying, setEmptying] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tray, setTray] = useState<'color' | 'notebook' | null>(null);

  const notes = useMemo(
    () => filterNotes(all ?? [], { view, query: ui.query, tag: ui.tag, notebookId: ui.notebookId, sort: ui.sort }),
    [all, view, ui.query, ui.tag, ui.notebookId, ui.sort],
  );
  const tags = useMemo(() => allTags(all ?? []), [all]);
  const live = useMemo(() => (all ?? []).filter((n) => !n.archived && n.deletedAt === undefined), [all]);
  const count = (id: string) => live.filter((n) => n.notebookId === id).length;
  const tagCount = (tg: string) => live.filter((n) => n.tags?.includes(tg)).length;
  const home = useMemo(
    () => (all ?? []).filter((n) => n.home && !n.archived && n.deletedAt === undefined).sort((a, b) => a.order - b.order),
    [all],
  );
  const { pinned, others } = useMemo(
    () => (view === 'notes' ? groupPinned(notes) : { pinned: [], others: notes }),
    [notes, view],
  );
  const canReorder = view === 'notes' && ui.sort === 'manual' && !ui.query;
  const filtering = !!(ui.query || ui.tag || ui.notebookId);
  const shelf = view === 'archive' && !ui.query; // Archive reads like a shelf, one tab per month
  const grouped = shelf || (view === 'notes' && (ui.sort === 'edited' || ui.sort === 'created'));
  const groups = useMemo((): [string, Note[]][] => {
    if (shelf) {
      const by = new Map<string, Note[]>();
      for (const n of others) { const k = format(n.updatedAt, 'MMMM yyyy'); by.set(k, [...(by.get(k) ?? []), n]); }
      return [...by];
    }
    return grouped ? groupByAge(others, ui.sort === 'created' ? 'createdAt' : 'updatedAt') : [];
  }, [others, grouped, shelf, ui.sort]);

  // One-time tip for touch users once they have a note to try it on.
  useEffect(() => {
    if (view !== 'notes' || ui.gestureHint || !ui.tourSeen || !notes.length || !matchMedia('(pointer: coarse)').matches) return;
    const t = setTimeout(() => { ui.showToast('Tip: swipe a note left to archive, right to pin. Hold it and drag down to delete'); ui.setPref('gestureHint', true); }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, notes.length, ui.gestureHint, ui.tourSeen]);

  // Clear selection and menus when switching screens.
  const clearSelection = useUI((s) => s.clearSelection);
  useEffect(() => { clearSelection(); setMenu(null); setTray(null); }, [view, clearSelection]);

  const open = (n: Note) => {
    if (view === 'trash') return;
    ui.openEditor(n.id);
  };

  const undoable = (msg: string, ids: string[], redo: () => Promise<void>, undo: () => Promise<void>) => {
    void redo();
    haptic();
    ui.showToast(msg, () => void undo());
    void ids;
  };

  const archive = (ns: Note[]) => {
    const ids = ns.map((n) => n.id);
    const to = view !== 'archive';
    blip('swish');
    const pins = ns.filter((n) => n.pinned).map((n) => n.id);
    const go = () => undoable(to ? `Archived ${ids.length}` : `Unarchived ${ids.length}`, ids,
      () => { if (!to) markRestored(ids); return setArchived(ids, to); },
      async () => { if (to) markRestored(ids); await setArchived(ids, !to); if (to && pins.length) await bulkUpdate(pins, { pinned: true }); });
    if (!to) { blip('zip'); flyTo(ids, '/', go); return; } // unarchive: fly to the Notes tab
    // Fold the card in thirds into an envelope and slide it into the Archive tab. The archive commits mid-flight; the tab bounces on landing.
    const els = ids.flatMap((id) => [...document.querySelectorAll<HTMLElement>(`article[data-note-id="${id}"]`)]);
    const snap = snapshotLayout();
    const flew = els.length && document.documentElement.dataset.reduceMotion !== 'true' && els.map((e, i) => foldToEnvelope(e, '/archive', i * 60)).some(Boolean);
    if (!flew) { go(); return; }
    const last = (els.length - 1) * 60;
    window.setTimeout(() => { go(); glideFrom(snap, ids); }, FOLD_MS + ENVELOPE_FLY_MS * 0.35 + last);
    window.setTimeout(() => { blip('lid'); bounceTab('/archive'); }, FOLD_MS + ENVELOPE_FLY_MS + last);
  };
  const restore = (ids: string[]) => new Promise<void>((done) => {
    blip('zip');
    flyTo(ids, '/', () => { markRestored(ids); void restoreFromTrash(ids).then(() => done()); });
  });
  const forever = (ids: string[]) => {
    const els = ids.flatMap((id) => [...document.querySelectorAll<HTMLElement>(`article[data-note-id="${id}"]`)]);
    const ran = els.map((e, i) => shred(e, i * 80)).some(Boolean);
    blip('shred'); haptic([12, 20, 12, 20, 12]);
    window.setTimeout(() => void deleteForever(ids), ran ? 650 + els.length * 80 : 0);
  };
  const trash = (ns: Note[]) => {
    const ids = ns.map((n) => n.id);
    const go = () => undoable(`Moved ${ids.length} to trash`, ids, () => moveToTrash(ids), () => restore(ids));
    const root = document.documentElement.dataset;
    const els = ids.flatMap((id) => [...document.querySelectorAll<HTMLElement>(`article[data-note-id="${id}"]`)]);
    if (!els.length || root.reduceMotion === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches) { blip('crunch'); go(); return; }
    // Crush the note into a paper ball and throw it into the bin. The delete commits while the ball is in the air, so the grid
    // closes up as it flies; the bin bounces and thumps when the ball lands.
    const snap = snapshotLayout();
    blip('crumple'); haptic([14, 30, 10]);
    const flew = els.map((e, i) => crumpleToss(e, '/trash', i * 70)).some(Boolean);
    if (!flew) { blip('bin'); go(); return; }
    const last = (els.length - 1) * 70;
    window.setTimeout(() => blip('throw'), CRUSH_MS - 20 + last);
    window.setTimeout(() => { go(); glideFrom(snap, ids); }, CRUSH_MS + FLY_MS * 0.3 + last);
    window.setTimeout(() => { blip('bin'); bounceTab('/trash'); haptic(10); }, CRUSH_MS + FLY_MS + last);
  };

  /** Re-deal the same order values among the notes in this section, so notes hidden by a filter keep their place. */
  const reorder = (section: 'pinned' | 'others') => (ids: string[]) => {
    const cur = section === 'pinned' ? pinned : others;
    const vals = cur.map((n) => n.order).sort((a, b) => a - b);
    const prev = cur.map((n) => [n.id, n.order] as const);
    const apply = (pairs: readonly (readonly [string, number])[]) => db.transaction('rw', db.notes, () => Promise.all(pairs.map(([id, order]) => db.notes.update(id, { order }))));
    if (new Set(vals).size === vals.length) void apply(ids.map((id, i) => [id, vals[i]] as const));
    else void saveOrder(section === 'pinned' ? [...ids, ...others.map((n) => n.id)] : [...pinned.map((n) => n.id), ...ids]); // tied values: renumber
    haptic();
    ui.showToast('Moved', () => void apply(prev));
  };

  const homeSensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 280, tolerance: 8 } }),
  );
  const reorderHome = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = home.map((n) => n.id);
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    // Re-deal the same order values so other notes keep their relative place.
    const vals = home.map((n) => n.order);
    void db.transaction('rw', db.notes, () => Promise.all(next.map((id, i) => db.notes.update(id, { order: vals[i] }))));
  };

  const selected = ui.selected;
  const selectedNotes = notes.filter((n) => selected.includes(n.id));
  const selecting = selected.length > 0;

  const gridProps = {
    query: ui.query, selected, list: ui.layout === 'list', onOpen: open, onToggleSelect: ui.toggleSelect,
    onSwipe: view === 'trash' ? undefined : (n: Note) => archive([n]),
    onArchiveDrop: view === 'trash' ? undefined : (n: Note) => archive([n]),
    onPinDrop: view === 'notes' ? (n: Note) => { void bulkUpdate([n.id], { pinned: !n.pinned }); haptic(); blip('thunk'); } : undefined,
    onTrash: view === 'trash' ? undefined : (n: Note) => trash([n]),
    onMoveTo: view === 'trash' ? undefined : (n: Note, nb: string) => { void bulkUpdate([n.id], { notebookId: nb }); ui.showToast('Moved to notebook', () => void bulkUpdate([n.id], { notebookId: n.notebookId })); haptic(); },
    onSwipePin: view === 'notes' ? (n: Note) => { void bulkUpdate([n.id], { pinned: !n.pinned }); haptic(); blip('thunk'); } : undefined,
    onMenu: (n: Note, el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      setMenu({ note: n, x: Math.min(r.left, window.innerWidth - 190), y: Math.min(r.bottom, window.innerHeight - 260) });
    },
  };

  const menuItems = (n: Note): [string, () => void][] =>
    view === 'trash'
      ? [['Restore', () => void restore([n.id])], ['Delete forever', () => { void askConfirm('Delete this note forever?', { ok: 'Delete' }).then((ok) => { if (ok) forever([n.id]); }); }]]
      : [
          ['Select', () => ui.toggleSelect(n.id)],
          [n.pinned ? 'Unpin' : 'Pin to top', () => void bulkUpdate([n.id], { pinned: !n.pinned })],
          [n.home ? 'Remove from Home' : 'Add to Home', () => void bulkUpdate([n.id], { home: !n.home })],
          ['Duplicate', () => { const el = document.querySelector<HTMLElement>(`article[data-note-id="${n.id}"]`); if (el) photocopy(el); blip('zip'); window.setTimeout(() => { void duplicateNote(n).then(() => { ui.showToast('Duplicated'); haptic(); }); }, el ? 380 : 0); }],
          [view === 'archive' ? 'Unarchive' : 'Archive', () => archive([n]),],
          ['Delete', () => trash([n])],
        ];

  const addTag = () => {
    const t = window.prompt('Tag to add to selected notes')?.trim().replace(/^#/, '').toLowerCase();
    if (!t) return;
    void db.transaction('rw', db.notes, () =>
      Promise.all(selectedNotes.map((n) => db.notes.update(n.id, { tags: [...new Set([...n.tags, t])], updatedAt: Date.now() }))));
    ui.clearSelection();
  };

  return (
    <div className={`pb-28 view-${view} ${emptying ? 'emptying' : ''}`}>
      <h1 className="sr-only">{view === 'archive' ? 'Archive' : view === 'trash' ? 'Trash' : 'Notes'}</h1>
      {selecting ? (
        <div className="sticky top-2 z-30 mx-2 mt-[env(safe-area-inset-top)] rise soft-card px-1.5 py-1 shadow-xl">
          <div className="flex items-center gap-0.5">
            <IconButton label="Cancel selection" onClick={ui.clearSelection}><X size={18} aria-hidden /></IconButton>
            <span className="tint mr-auto px-3 py-1 text-sm font-semibold text-accent">{selected.length} selected</span>
            {view !== 'trash' ? (
              <>
                <IconButton label="Pin" onClick={() => { void bulkUpdate(selected, { pinned: !selectedNotes.every((n) => n.pinned) }); ui.clearSelection(); }}><Pin size={18} aria-hidden /></IconButton>
                <IconButton label="Color" active={tray === 'color'} onClick={() => setTray(tray === 'color' ? null : 'color')}><Palette size={18} aria-hidden /></IconButton>
                <IconButton label="Add tag" onClick={addTag}><Hash size={18} aria-hidden /></IconButton>
                <IconButton label="Notebook" active={tray === 'notebook'} onClick={() => setTray(tray === 'notebook' ? null : 'notebook')}><Folder size={18} aria-hidden /></IconButton>
                <IconButton label={view === 'archive' ? 'Unarchive' : 'Archive'} onClick={() => { archive(selectedNotes); ui.clearSelection(); }}>{view === 'archive' ? <ArchiveRestore size={18} aria-hidden /> : <Archive size={18} aria-hidden />}</IconButton>
                <IconButton label="Delete" onClick={() => { trash(selectedNotes); ui.clearSelection(); }}><Trash2 size={18} aria-hidden /></IconButton>
              </>
            ) : (
              <>
                <IconButton label="Restore" onClick={() => { void restore(selected); ui.clearSelection(); }}><RotateCcw size={18} aria-hidden /></IconButton>
                <IconButton label="Delete forever" onClick={() => { void askConfirm(`Delete ${selected.length} notes forever?`, { ok: 'Delete' }).then((ok) => { if (ok) { forever(selected); ui.clearSelection(); } }); }}><Trash2 size={18} aria-hidden /></IconButton>
              </>
            )}
          </div>
          {tray === 'color' && (
            <div className="flex gap-2 px-3 pb-2">
              {COLORS.map((c, i) => (
                <button key={i} aria-label={`Color ${i + 1}`} className="h-8 w-8 rounded-full border border-line" style={{ background: c }}
                  onClick={() => { void bulkUpdate(selected, { color: i as Note['color'] }); ui.clearSelection(); setTray(null); }} />
              ))}
            </div>
          )}
          {tray === 'notebook' && (
            <div className="flex gap-2 overflow-x-auto px-3 pb-2">
              <Chip onClick={() => { void bulkUpdate(selected, { notebookId: undefined }); ui.clearSelection(); setTray(null); }}>None</Chip>
              {notebooks.map((nb) => (
                <Chip key={nb.id} onClick={() => { void bulkUpdate(selected, { notebookId: nb.id }); ui.clearSelection(); setTray(null); }}><span className="flex items-center gap-1.5"><NotebookIcon emoji={nb.emoji} />{nb.name}</span></Chip>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="sticky top-[calc(env(safe-area-inset-top)+3rem)] z-10 space-y-2 bg-bg/80 px-3 pb-2 pt-1 backdrop-blur-sm">
          <div className="relative">
          <input
            id="search" type="search" aria-label="Search notes" placeholder="Find a note  ( / )" value={ui.query}
            onChange={(e) => ui.setQuery(e.target.value)}
            onFocus={() => setSearchOpen(true)} onBlur={() => { setSearchOpen(false); rememberSearch(ui.query); }}
            className="w-full rounded-xl border border-line bg-card py-2.5 pl-4 pr-12 outline-none transition-[border-color,box-shadow] focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_22%,transparent)]"
          />
            <MicButton label="Search by voice" className="absolute right-1.5 top-1/2 -translate-y-1/2" onText={(x) => ui.setQuery(x)} />
          </div>
          {searchOpen && !ui.query && <SearchPanel tags={tags} onPick={(q) => ui.setQuery(q)} onTag={(t) => ui.setTag(t)} />}
          <div className="chip-row flex items-center gap-2 overflow-x-auto" aria-label="Filters">
            <DropPill label="Sort notes" value={ui.sort} onChange={(k) => ui.setPref('sort', k as SortKey)}
              options={SORTS.map(([k, l]) => ({ key: k, label: l }))} />
            {view === 'notes' && <SavedSearches />}
            {notebooks.map((nb) => (
              <Chip key={nb.id} className="nb-label" active={ui.notebookId === nb.id} onClick={() => ui.setNotebook(ui.notebookId === nb.id ? undefined : nb.id)}>
                <span className="flex items-center gap-1.5"><NotebookIcon emoji={nb.emoji} />{nb.name}{count(nb.id) > 0 && <span className="chip-n">{count(nb.id)}</span>}</span>
              </Chip>
            ))}
            {tags.map((t) => <Chip key={t} active={ui.tag === t} onClick={() => ui.setTag(ui.tag === t ? undefined : t)}><span className="flex items-center gap-1.5">#{t}<span className="chip-n">{tagCount(t)}</span></span></Chip>)}
          </div>
          {view === 'trash' && notes.length > 0 && (
            <button className="tint press px-3.5 py-1.5 text-sm font-medium" disabled={emptying} onClick={() => void restore(notes.map((n) => n.id))}>Restore all</button>
          )}
          {view === 'trash' && notes.length > 0 && (
            <button className="tint press px-3.5 py-1.5 text-sm font-medium text-accent" disabled={emptying} onClick={() => {
              void askConfirm('Empty trash? This cannot be undone.', { ok: 'Empty' }).then((ok) => {
                if (!ok) return;
                setEmptying(true); haptic(25); blip('swish'); void import('../../lib/burst').then((m) => m.burst(window.innerWidth / 2, window.innerHeight * 0.6, 'paper'));
                setTimeout(() => { void emptyTrash().then(() => { setEmptying(false); blip('slam'); setTimeout(() => blip('sparkle'), 160); haptic([30, 40, 30]); shakeTab('/trash'); ui.showToast('Trash emptied'); }); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100);
              });
            }}><Trash2 size={14} aria-hidden />Empty trash</button>
          )}
        </div>
      )}

      <div className="px-3 pt-2">
        {view === 'notes' && !filtering && <CountdownStickies />}
        {view === 'notes' && !filtering && <InstallCard />}
        {view === 'notes' && !filtering && <QuickAddBar />}
        {view === 'notes' && !filtering && home.length > 0 && (
          <section aria-label="Home board" className="mb-4">
            <h2 className="mb-1.5 text-xs font-semibold text-muted">Home</h2>
            <DndContext sensors={homeSensors} collisionDetection={closestCenter} onDragEnd={reorderHome}>
              <SortableContext items={home.map((n) => n.id)} strategy={horizontalListSortingStrategy}>
                <div className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-1">
                  {home.map((n, i) => (
                    <div key={n.id} className="w-40 shrink-0">
                      <NoteCard note={n} index={i} query="" selecting={false} selected={false} sortable compact
                        onOpen={open} onToggleSelect={ui.toggleSelect} />
                    </div>
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </section>
        )}

        {!all && <NotesSkeleton />}
        {all && notes.length === 0 && (
          filtering
            ? <EmptyState variant="search" title="No notes match" hint="Try a different word or clear the filters." />
            : <EmptyState variant={view === 'notes' ? 'notes' : view} title={EMPTY[view][1]} hint={EMPTY[view][2]} />
        )}

        {pinned.length > 0 && (
          <>
            <h2 className="mb-1.5 text-xs font-semibold text-muted">Pinned</h2>
            <NoteGrid strip notes={pinned} sortable={canReorder} onReorder={reorder('pinned')} {...gridProps} />
            {others.length > 0 && <h2 className="mb-1.5 mt-2 text-xs font-semibold text-muted">Others</h2>}
          </>
        )}
        {others.length > 0 && (grouped
          ? groups.map(([label, list]) => (
            <section key={label} aria-label={label}>
              <h2 className={shelf ? 'shelf-tab' : 'mb-1.5 mt-3 text-xs font-semibold text-muted'}>{shelf ? `Archived in ${label}` : label}{shelf && <span className="ml-2 opacity-60">{list.length}</span>}</h2>
              <NoteGrid notes={list} sortable={false} onReorder={reorder('others')} {...gridProps} />
            </section>))
          : <NoteGrid notes={others} sortable={canReorder} onReorder={reorder('others')} {...gridProps} />)}
      </div>
      {view !== 'trash' && <TrashBin />}

      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(null)} />
          <div role="menu" className="fixed z-50 w-44 overflow-hidden rounded-xl border border-line bg-card text-sm shadow-md" style={{ left: menu.x, top: menu.y }}>
            {menuItems(menu.note).map(([label, fn]) => (
              <button key={label} role="menuitem" className="block w-full px-4 py-3 text-left hover:bg-accent/10" onClick={() => { fn(); setMenu(null); }}>{label}</button>
            ))}
          </div>
        </>
      )}

      {view === 'trash' && (
        <p className="px-4 pt-6 text-center text-xs text-muted">Tap ⋯ on a note to restore or delete it. Notes are removed after 30 days.</p>
      )}
    </div>
  );
}

/** Create a note and open it in the editor. */
export async function startNote(kind: 'text' | 'checklist') {
  const ui = useUI.getState();
  const n = await createNote(
    kind === 'checklist'
      ? { kind, html: '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p></p></li></ul>', notebookId: ui.notebookId }
      : { notebookId: ui.notebookId },
  );
  ui.openEditor(n.id);
}

