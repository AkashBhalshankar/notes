import { useMemo } from 'react';
import {
  DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type DragMoveEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, horizontalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import type { Note } from '../../db/types';
import { useColumns } from './useColumns';
import { NoteCard } from './NoteCard';
import { pointerOf, targetAt, useDrag } from './dragDrop';

interface Props {
  notes: Note[]; query: string; selected: string[]; list: boolean; sortable: boolean;
  onOpen: (n: Note) => void; onToggleSelect: (id: string) => void;
  onReorder: (ids: string[]) => void;
  strip?: boolean; onArchiveDrop?: (n: Note) => void; onPinDrop?: (n: Note) => void;
  onTrash?: (n: Note) => void; onMoveTo?: (n: Note, notebookId: string) => void;
  onSwipe?: (n: Note) => void; onSwipePin?: (n: Note) => void; onMenu?: (n: Note, el: HTMLElement) => void;
}

/** Masonry grid: items deal into columns in reading order; one sortable context spans all columns. */
export function NoteGrid(p: Props) {
  const { ref, cols } = useColumns(p.list);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 420, tolerance: 8 } }),
  );
  const columns = useMemo(() => {
    const out: { note: Note; index: number }[][] = Array.from({ length: cols }, () => []);
    p.notes.forEach((note, index) => out[index % cols].push({ note, index }));
    return out;
  }, [p.notes, cols]);

  const drag = useDrag;
  const onDragStart = (e: DragStartEvent) => drag.getState().set({ id: String(e.active.id), over: null });
  const onDragMove = (e: DragMoveEvent) => {
    let t = targetAt(pointerOf(e));
    // Pull a card well below where it started, mostly straight down, and it is a delete.
    if (!t && p.onTrash && e.delta.y > 120 && Math.abs(e.delta.x) < e.delta.y * 0.5) t = { kind: 'bin' };
    const cur = drag.getState().over;
    if (JSON.stringify(t) !== JSON.stringify(cur)) drag.getState().set({ over: t });
  };
  const onDragEnd = (e: DragEndEvent) => {
    const t = drag.getState().over;
    drag.getState().set({ id: undefined, over: null });
    const note = p.notes.find((n) => n.id === String(e.active.id));
    if (t && note) {
      if (t.kind === 'archive') { p.onArchiveDrop?.(note); return; }
      if (t.kind === 'pin') { p.onPinDrop?.(note); return; }
      if (t.kind === 'bin') { if (!document.querySelector(`article[data-note-id="${note.id}"][data-crumple]`)) p.onTrash?.(note); }
      else if (t.kind === 'notebook') p.onMoveTo?.(note, t.id);
      return;
    }
    if (!e.over || e.active.id === e.over.id) return;
    const ids = p.notes.map((n) => n.id);
    p.onReorder(arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))));
  };
  const selecting = p.selected.length > 0;

  return (
    <div ref={ref}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} onDragCancel={() => drag.getState().set({ id: undefined, over: null })}>
        <SortableContext items={p.notes.map((n) => n.id)} strategy={p.strip ? horizontalListSortingStrategy : rectSortingStrategy}>
          {p.strip ? (
            <div className="strip -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1">
              {p.notes.map((note, index) => (
                <div key={note.id} className="w-44 shrink-0 snap-start">
                  <NoteCard note={note} index={index} query={p.query} selecting={selecting} compact
                    selected={p.selected.includes(note.id)} sortable={p.sortable}
                    onOpen={p.onOpen} onToggleSelect={p.onToggleSelect} onSwipe={p.onSwipe} onSwipePin={p.onSwipePin} onSwipeDelete={p.onTrash} onMenu={p.onMenu} />
                </div>
              ))}
            </div>
          ) : (
          <div className="flex gap-3">
            {columns.map((col, c) => (
              <div key={c} className="min-w-0 flex-1">
                {col.map(({ note, index }) => (
                  <NoteCard key={note.id} note={note} index={index} query={p.query} selecting={selecting}
                    selected={p.selected.includes(note.id)} sortable={p.sortable}
                    onOpen={p.onOpen} onToggleSelect={p.onToggleSelect} onSwipe={p.onSwipe} onSwipePin={p.onSwipePin} onSwipeDelete={p.onTrash} onMenu={p.onMenu} />
                ))}
              </div>
            ))}
          </div>
          )}
        </SortableContext>
      </DndContext>
    </div>
  );
}

