import { useMemo } from 'react';
import {
  DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import type { Note } from '../../db/types';
import { useColumns } from './useColumns';
import { NoteCard } from './NoteCard';

interface Props {
  notes: Note[]; query: string; selected: string[]; list: boolean; sortable: boolean;
  onOpen: (n: Note) => void; onToggleSelect: (id: string) => void;
  onReorder: (ids: string[]) => void;
  onSwipe?: (n: Note) => void; onSwipePin?: (n: Note) => void; onMenu?: (n: Note, el: HTMLElement) => void;
}

/** Masonry grid: items deal into columns in reading order; one sortable context spans all columns. */
export function NoteGrid(p: Props) {
  const { ref, cols } = useColumns(p.list);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 280, tolerance: 8 } }),
  );
  const columns = useMemo(() => {
    const out: { note: Note; index: number }[][] = Array.from({ length: cols }, () => []);
    p.notes.forEach((note, index) => out[index % cols].push({ note, index }));
    return out;
  }, [p.notes, cols]);

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = p.notes.map((n) => n.id);
    p.onReorder(arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))));
  };
  const selecting = p.selected.length > 0;

  return (
    <div ref={ref}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={p.notes.map((n) => n.id)} strategy={rectSortingStrategy}>
          <div className="flex gap-3">
            {columns.map((col, c) => (
              <div key={c} className="min-w-0 flex-1">
                {col.map(({ note, index }) => (
                  <NoteCard key={note.id} note={note} index={index} query={p.query} selecting={selecting}
                    selected={p.selected.includes(note.id)} sortable={p.sortable}
                    onOpen={p.onOpen} onToggleSelect={p.onToggleSelect} onSwipe={p.onSwipe} onSwipePin={p.onSwipePin} onMenu={p.onMenu} />
                ))}
              </div>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
