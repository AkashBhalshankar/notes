import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { Chip, EmptyState } from '../../components/ui';
import { useUI } from '../../app/store';
import { startTemplate } from '../templates/create';

const eventDate = (n: Note): Date => {
  const d = n.fields?.date;
  return typeof d === 'string' && d ? new Date(`${d}T00:00`) : new Date(n.createdAt);
};
const topicsOf = (n: Note) => (Array.isArray(n.fields?.topics) ? (n.fields!.topics as string[]) : []);

/** Attended events by date, with simple stats and a topic filter. */
export function EventsScreen() {
  const notes = useLiveQuery(() => db.notes.where('kind').equals('event').toArray(), []);
  const people = useLiveQuery(() => db.people.toArray(), []) ?? [];
  const open = useUI((s) => s.openEditor);
  const [topic, setTopic] = useState<string>();

  const events = useMemo(
    () => (notes ?? []).filter((n) => n.deletedAt === undefined && !n.archived && n.templateId === 'event').sort((a, b) => +eventDate(b) - +eventDate(a)),
    [notes],
  );
  const topics = useMemo(() => [...new Set(events.flatMap(topicsOf))].sort(), [events]);
  const shown = topic ? events.filter((n) => topicsOf(n).includes(topic)) : events;
  const year = new Date().getFullYear();
  const thisYear = events.filter((n) => eventDate(n).getFullYear() === year).length;
  const ids = new Set(events.map((n) => n.id));
  const met = people.filter((p) => p.eventNoteId && ids.has(p.eventNoteId));
  const count = (id: string) => met.filter((p) => p.eventNoteId === id).length;

  const years = [...new Set(shown.map((n) => eventDate(n).getFullYear()))];

  return (
    <div className="px-3 pb-32 pt-3">
      <div className="mb-3 flex items-center gap-1">
        <Link to="/areas" aria-label="Back to areas" className="tap">←</Link>
        <h1 className="text-xl font-semibold">Events</h1>
        <button className="ml-auto rounded-lg bg-accent px-4 py-2 text-sm text-onaccent" onClick={() => void startTemplate('event')}>New event</button>
      </div>
      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        {[[thisYear, `in ${year}`], [events.length, 'events'], [met.length, 'people met']].map(([n, l]) => (
          <div key={String(l)} className="rounded-xl border border-line bg-card py-3"><p className="text-2xl font-semibold">{n}</p><p className="text-xs text-muted">{l}</p></div>
        ))}
      </div>
      {topics.length > 0 && (
        <div className="mb-4 flex gap-2 overflow-x-auto" aria-label="Topics">
          <Chip active={!topic} onClick={() => setTopic(undefined)}>All</Chip>
          {topics.map((t) => <Chip key={t} active={topic === t} onClick={() => setTopic(topic === t ? undefined : t)}>#{t}</Chip>)}
        </div>
      )}
      {notes && shown.length === 0 && <EmptyState emoji="🎤" title={topic ? 'No events with that topic' : 'No events yet'} hint="Add the talks you attend, the people you meet and what you learned." />}
      {years.map((y) => (
        <section key={y} className="mb-4">
          <h2 className="mb-1.5 text-xs font-semibold text-muted">{y}</h2>
          <ol className="space-y-2 border-l-2 border-line pl-4">
            {shown.filter((n) => eventDate(n).getFullYear() === y).map((n) => (
              <li key={n.id} className="relative">
                <span aria-hidden className="absolute -left-[1.4rem] top-3 h-2.5 w-2.5 rounded-full bg-accent" />
                <button onClick={() => open(n.id)} className="w-full rounded-xl border border-line bg-card px-4 py-3 text-left text-sm">
                  <span className="flex items-baseline justify-between gap-2"><span className="font-medium">{n.title || 'Untitled event'}</span><span className="text-xs text-muted">{format(eventDate(n), 'd MMM')}</span></span>
                  <span className="block text-xs text-muted">{[typeof n.fields?.venue === 'string' && n.fields.venue, count(n.id) ? `${count(n.id)} people met` : ''].filter(Boolean).join(' · ')}</span>
                  {topicsOf(n).length > 0 && <span className="mt-1 flex flex-wrap gap-1">{topicsOf(n).map((t) => <span key={t} className="rounded-full bg-black/10 px-2 py-0.5 text-xs">#{t}</span>)}</span>}
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
