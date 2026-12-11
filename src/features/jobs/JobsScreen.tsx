import { useState } from 'react';
import { askConfirm } from '../../components/Alert';
import { DndContext, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';
import { nanoid } from 'nanoid';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { Chip, EmptyState } from '../../components/ui';
import { useUI } from '../../app/store';
import { formatINR } from '../../lib/format';
import { copyText } from '../../lib/share';
import { useSetting } from '../../lib/settings';
import { countdown } from '../today/feed';
import { createFromTemplate } from '../templates/create';
import { getTemplate } from '../templates/store';
import { NoteList, StartButtons } from '../templates/NoteList';
import { dayKey } from '../study/stats';
import { DEFAULT_MESSAGES, STAGES, appliedCounts, applications, compareOffers, fillPlaceholders, goalStreak, placeholdersIn, stageOf, type Msg, type Stage } from './jobs';

type Tab = 'board' | 'goal' | 'prep' | 'offers' | 'messages';
const TABS: [Tab, string][] = [['board', '📋 Board'], ['goal', '🔥 Daily goal'], ['prep', '🎯 Prep'], ['offers', '💰 Offers'], ['messages', '✉️ Messages']];
interface JobPrefs { goal: number; myName: string }
const box = 'rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';

function AppCard({ n }: { n: Note }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: n.id });
  const openEditor = useUI((s) => s.openEditor);
  const f = n.fields ?? {};
  const fu = String(f.followup ?? '');
  const days = fu ? differenceInCalendarDays(parseISO(fu), new Date()) : undefined;
  const move = (s: string) => db.notes.update(n.id, { fields: { ...n.fields, status: s }, updatedAt: Date.now() });
  return (
    <li ref={setNodeRef} {...attributes} {...listeners}
      style={{ transform: transform ? `translate3d(${transform.x}px,${transform.y}px,0)` : undefined, opacity: isDragging ? 0.6 : 1, touchAction: 'manipulation' }}
      className="rounded-xl border border-line bg-card p-2.5 text-sm shadow-sm">
      <button className="block w-full text-left" onClick={() => openEditor(n.id)}>
        <span className="block font-medium">{String(f.company ?? '') || n.title || 'Application'}</span>
        <span className="block text-xs text-muted">{String(f.role ?? '')}</span>
      </button>
      {days !== undefined && !Number.isNaN(days) && <p className={`mt-1 text-xs ${days < 0 ? 'text-red-500' : 'text-muted'}`}>Follow up {countdown(days)}</p>}
      {f.resume ? <p className="text-xs text-muted">Resume: {String(f.resume)}</p> : null}
      <select aria-label={`Move ${String(f.company ?? '') || 'application'}`} value={stageOf(n)} onChange={(e) => void move(e.target.value)} className={`${box} mt-1.5 w-full text-xs`}>
        {STAGES.map((s) => <option key={s}>{s}</option>)}
      </select>
    </li>
  );
}

function Column({ stage, notes }: { stage: Stage; notes: Note[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <section ref={setNodeRef} aria-label={`${stage}, ${notes.length}`} className={`w-60 shrink-0 rounded-2xl border p-2 sm:w-auto sm:min-w-0 sm:flex-1 ${isOver ? 'border-accent bg-accent/10' : 'border-line bg-black/[0.03]'}`}>
      <h3 className="mb-2 px-1 text-sm font-semibold">{stage} <span className="font-normal text-muted">{notes.length}</span></h3>
      <ul className="min-h-12 space-y-2">{notes.map((n) => <AppCard key={n.id} n={n} />)}</ul>
    </section>
  );
}

function Board() {
  const all = useLiveQuery(() => db.notes.toArray(), []);
  const openEditor = useUI((s) => s.openEditor);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 280, tolerance: 8 } }));
  const apps = applications(all ?? []).filter((n) => !n.locked);
  const add = async () => {
    const n = await createFromTemplate(getTemplate('jobapp')!, { fields: { status: 'Applied', applied: dayKey(new Date()) } });
    openEditor(n.id);
  };
  const onEnd = (e: DragEndEvent) => {
    const stage = STAGES.find((s) => s === e.over?.id);
    const n = apps.find((x) => x.id === e.active.id);
    if (stage && n && stageOf(n) !== stage) void db.notes.update(n.id, { fields: { ...n.fields, status: stage }, updatedAt: Date.now() });
  };
  return (
    <div className="space-y-3">
      <button className="rounded-lg bg-accent px-4 py-2 text-sm text-onaccent" onClick={() => void add()}>+ Application</button>
      <p className="text-xs text-muted">Drag a card to another column, or use the menu on the card. Offer and Rejected cards stop showing follow-ups on Today.</p>
      {apps.length === 0 && <EmptyState emoji="💼" title="No applications yet" hint="Add one to start your board." />}
      <DndContext sensors={sensors} onDragEnd={onEnd}>
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-2">
          {STAGES.map((s) => <Column key={s} stage={s} notes={apps.filter((n) => stageOf(n) === s)} />)}
        </div>
      </DndContext>
    </div>
  );
}

function Goal() {
  const all = useLiveQuery(() => db.notes.toArray(), []);
  const [prefs, save] = useSetting<JobPrefs>('jobs', { goal: 3, myName: '' });
  const counts = appliedCounts(all ?? []);
  const today = new Date();
  const done = counts.get(dayKey(today)) ?? 0;
  const st = goalStreak(counts, prefs.goal, today);
  return (
    <div className="space-y-3">
      <label className="block text-sm"><span className="block text-xs text-muted">Applications per day</span>
        <input aria-label="Daily applications goal" type="number" min="1" max="50" value={prefs.goal} onChange={(e) => void save({ ...prefs, goal: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })} className={`${box} w-24`} /></label>
      <div className="rounded-2xl border border-line bg-card p-3">
        <p className="text-3xl font-semibold">{done} <span className="text-base font-normal text-muted">of {prefs.goal} today</span></p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-label="Today’s applications" aria-valuenow={Math.min(100, Math.round((done / prefs.goal) * 100))} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-accent" style={{ width: `${Math.min(100, (done / prefs.goal) * 100)}%` }} /></div>
        <p className="mt-2 text-sm">{st > 0 ? `🔥 ${st}-day streak` : 'No streak yet. Meet the goal today to start one.'}</p>
      </div>
      <div className="flex gap-1.5" aria-label="Last 7 days">
        {Array.from({ length: 7 }, (_, i) => subDays(today, 6 - i)).map((d) => {
          const c = counts.get(dayKey(d)) ?? 0;
          return <div key={dayKey(d)} className={`flex h-10 flex-1 flex-col items-center justify-center rounded-lg border text-[11px] ${c >= prefs.goal ? 'border-accent bg-accent/20' : 'border-line'}`} aria-label={`${format(d, 'EEEE')}: ${c} applications`}><span className="text-muted">{format(d, 'EEEEE')}</span><b>{c}</b></div>;
        })}
      </div>
      <p className="text-xs text-muted">Counted from the “Applied on” date of each application.</p>
    </div>
  );
}

function Offers() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const openEditor = useUI((s) => s.openEditor);
  const rows = compareOffers((notes ?? []).filter((n) => !n.locked));
  const best = rows[0]?.ctc;
  const lines: [string, (r: (typeof rows)[number]) => string][] = [
    ['Role', (r) => r.role], ['Location', (r) => r.location], ['Fixed pay', (r) => formatINR(r.fixed)], ['Variable pay', (r) => formatINR(r.variable)],
    ['Bonus and other', (r) => formatINR(r.bonus)], ['Notice period', (r) => r.notice], ['Pros', (r) => r.pros], ['Cons', (r) => r.cons],
  ];
  return (
    <div className="space-y-3">
      <StartButtons ids={['joboffer']} />
      {rows.length === 0 ? <EmptyState emoji="💰" title="No offers yet" hint="Add each offer, then compare them side by side." /> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-sm">
            <caption className="sr-only">Offer comparison</caption>
            <thead><tr><th className="p-1.5 text-left text-xs font-normal text-muted" scope="col">Offer</th>
              {rows.map((r) => <th key={r.note.id} scope="col" className="p-1.5 text-left"><button className="font-semibold underline-offset-2 hover:underline" onClick={() => openEditor(r.note.id)}>{r.company}</button></th>)}</tr></thead>
            <tbody>
              <tr className="border-t border-line"><th scope="row" className="p-1.5 text-left text-xs font-normal text-muted">Total per year</th>
                {rows.map((r) => <td key={r.note.id} className={`p-1.5 font-semibold ${r.ctc === best && rows.length > 1 ? 'text-accent' : ''}`}>{formatINR(r.ctc)}{r.ctc === best && rows.length > 1 ? ' ★' : ''}</td>)}</tr>
              {lines.map(([label, get]) => (
                <tr key={label} className="border-t border-line align-top"><th scope="row" className="p-1.5 text-left text-xs font-normal text-muted">{label}</th>
                  {rows.map((r) => <td key={r.note.id} className="p-1.5">{get(r) || '–'}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Messages() {
  const [msgs, saveMsgs] = useSetting<Msg[]>('jobMessages', DEFAULT_MESSAGES);
  const [prefs, savePrefs] = useSetting<JobPrefs>('jobs', { goal: 3, myName: '' });
  const all = useLiveQuery(() => db.notes.toArray(), []);
  const showToast = useUI((s) => s.showToast);
  const [pick, setPick] = useState('');
  const [appId, setAppId] = useState('');
  const [vals, setVals] = useState<Record<string, string>>({});
  const msg = msgs.find((m) => m.id === pick) ?? msgs[0];
  const apps = applications(all ?? []).filter((n) => !n.locked);
  const app = apps.find((n) => n.id === appId);
  if (!msg) return <button className="rounded-lg border border-line px-4 py-2 text-sm" onClick={() => void saveMsgs(DEFAULT_MESSAGES)}>Restore the default messages</button>;

  const auto: Record<string, string> = {
    me: prefs.myName, company: String(app?.fields?.company ?? ''), role: String(app?.fields?.role ?? ''),
    date: app?.fields?.applied ? format(parseISO(String(app.fields.applied)), 'd MMM') : '',
  };
  const keys = placeholdersIn(msg.text);
  const value = (k: string) => vals[k] ?? auto[k] ?? '';
  const out = fillPlaceholders(msg.text, Object.fromEntries(keys.map((k) => [k, value(k)])));
  const patch = (p: Partial<Msg>) => void saveMsgs(msgs.map((m) => (m.id === msg.id ? { ...m, ...p } : m)));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Messages">
        {msgs.map((m) => <Chip key={m.id} active={m.id === msg.id} onClick={() => { setPick(m.id); setVals({}); }}>{m.name}</Chip>)}
        <button className="rounded-full border border-dashed border-line px-3 py-1.5 text-sm" onClick={() => { const id = nanoid(6); void saveMsgs([...msgs, { id, name: 'New message', text: 'Hi {name},\n\n' }]); setPick(id); setVals({}); }}>+ New</button>
      </div>
      <label className="block text-sm"><span className="block text-xs text-muted">For application (fills company, role and date)</span>
        <select aria-label="Application" value={appId} onChange={(e) => { setAppId(e.target.value); setVals({}); }} className={`${box} w-full`}>
          <option value="">None</option>{apps.map((n) => <option key={n.id} value={n.id}>{String(n.fields?.company ?? '') || n.title || 'Application'} · {String(n.fields?.role ?? '')}</option>)}
        </select></label>
      <div className="grid grid-cols-2 gap-2">
        {keys.map((k) => (
          <label key={k} className="block text-sm"><span className="block text-xs text-muted">{`{${k}}`}</span>
            <input aria-label={`Fill ${k}`} value={value(k)} onChange={(e) => { setVals({ ...vals, [k]: e.target.value }); if (k === 'me') void savePrefs({ ...prefs, myName: e.target.value }); }} className={`${box} w-full`} /></label>
        ))}
      </div>
      <label className="block text-sm"><span className="block text-xs text-muted">Message (ready to copy)</span>
        <textarea aria-label="Message preview" readOnly value={out} rows={9} className={`${box} w-full`} /></label>
      <button className="w-full rounded-lg bg-accent py-2.5 text-onaccent" onClick={async () => showToast((await copyText(out)) ? 'Copied' : 'Could not copy')}>Copy</button>
      <details className="rounded-xl border border-line bg-card px-3 py-2">
        <summary className="cursor-pointer text-sm font-semibold">Edit this template</summary>
        <div className="mt-2 space-y-2">
          <input aria-label="Template name" value={msg.name} onChange={(e) => patch({ name: e.target.value })} className={`${box} w-full`} />
          <textarea aria-label="Template text" value={msg.text} rows={8} onChange={(e) => patch({ text: e.target.value })} className={`${box} w-full`} />
          <p className="text-xs text-muted">Use {'{name}'}, {'{company}'}, {'{role}'}, {'{date}'}, {'{me}'} or your own in curly braces.</p>
          <div className="flex gap-3 text-sm">
            <button className="underline" onClick={() => { void askConfirm('Restore the default messages? Your edits are lost.', { ok: 'Restore' }).then((ok) => { if (ok) { void saveMsgs(DEFAULT_MESSAGES); setPick(''); } }); }}>Restore defaults</button>
            <button className="text-red-600 underline" onClick={() => { if (msgs.length > 1) void askConfirm(`Delete “${msg.name}”?`, { ok: 'Delete' }).then((ok) => { if (ok) { void saveMsgs(msgs.filter((m) => m.id !== msg.id)); setPick(''); } }); }}>Delete</button>
          </div>
        </div>
      </details>
    </div>
  );
}

export function JobsScreen() {
  const [tab, setTab] = useState<Tab>('board');
  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Jobs</h1>
      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Job sections">
        {TABS.map(([id, label]) => <span key={id} role="tab" aria-selected={tab === id}><Chip active={tab === id} onClick={() => setTab(id)}>{label}</Chip></span>)}
      </div>
      {tab === 'board' && <Board />}
      {tab === 'goal' && <Goal />}
      {tab === 'offers' && <Offers />}
      {tab === 'messages' && <Messages />}
      {tab === 'prep' && (
        <div className="space-y-3">
          <StartButtons ids={['prep', 'referral', 'star', 'qbank', 'resumes']} />
          <NoteList ids={['prep', 'referral', 'star', 'qbank', 'resumes']} empty="Nothing here yet" line={(n) => {
            const f = n.fields ?? {};
            const extra = n.templateId === 'referral' ? [f.company, f.followup ? `follow up ${f.followup}` : ''] : n.templateId === 'prep' ? [f.company, f.role] : [];
            return [getTemplate(n.templateId)?.name, ...extra].filter(Boolean).join(' · ');
          }} />
        </div>
      )}
    </div>
  );
}
