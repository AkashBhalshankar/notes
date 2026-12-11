import { useState } from 'react';
import { ChevronDown, Plus, Trash2, X } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { nanoid } from 'nanoid';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useOpen } from '../../components/ui';
import type { ColumnSchema, FieldSchema } from '../../db/types';
import { groupTimetable, paceHint, percent, trendPoints } from '../study/stats';
import { loadCategories, DEFAULT_CATEGORIES, OTHER } from '../today/categories';
import { formatINR } from '../../lib/format';
import { settleUp } from '../money/calc';

type Item = { id: string; text: string; done: boolean };
const box = 'w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_22%,transparent)]';
const addBtn = 'press inline-flex items-center gap-1.5 rounded-full tint-dash px-3.5 py-1.5 text-sm font-medium text-accent';
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : /^[\w.-]+\.[a-z]{2,}/i.test(u) ? `https://${u}` : '');

function Checklist({ value, onChange, label }: { value: Item[]; onChange: (v: Item[]) => void; label: string }) {
  const [text, setText] = useState('');
  const add = () => { const t = text.trim(); if (t) { onChange([...value, { id: nanoid(6), text: t, done: false }]); setText(''); } };
  return (
    <div>
      <ul className="space-y-1.5">
        {value.map((it) => (
          <li key={it.id} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm soft-card">
            <input type="checkbox" aria-label={`Done: ${it.text}`} checked={it.done} className="h-4 w-4 accent-[var(--accent)]"
              onChange={() => onChange(value.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))} />
            <span className={`flex-1 ${it.done ? 'text-muted line-through' : ''}`}>{it.text}</span>
            <button aria-label={`Remove ${it.text}`} className="rounded-full p-1 text-muted transition-colors hover:text-accent" onClick={() => onChange(value.filter((x) => x.id !== it.id))}><X size={14} /></button>
          </li>
        ))}
      </ul>
      <input aria-label={`Add to ${label}`} placeholder="Add item" value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} onBlur={add} className={`${box} mt-2`} />
    </div>
  );
}

function Tags({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('');
  const add = (raw: string) => { const t = raw.trim().replace(/^#/, ''); if (t && !value.includes(t)) onChange([...value, t]); setText(''); };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((t) => <button key={t} aria-label={`Remove ${t}`} className="press inline-flex items-center gap-1 rounded-full tint px-2.5 py-1 text-xs font-medium text-accent" onClick={() => onChange(value.filter((x) => x !== t))}>#{t} <X size={12} /></button>)}
      <input aria-label="Add topic" placeholder="Add topic" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text && add(text)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(text); } }} className="w-24 rounded-full bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted" />
    </div>
  );
}

type Row = { id: string } & Record<string, unknown>;

function RowsEditor({ columns, value, onChange, label, categories }: { columns: ColumnSchema[]; value: Row[]; onChange: (v: Row[]) => void; label: string; categories: string[] }) {
  return (
    <div className="space-y-3">
      {value.map((row, i) => (
        <div key={row.id} className="rise rounded-2xl p-3.5 soft-card">
          <div className="grid gap-2 sm:grid-cols-2">
            {columns.map((c) => (
              <div key={c.id}>
                <span className="mb-1 block text-xs font-medium text-muted">{c.label}</span>
                <FieldInput field={c} value={row[c.id]} categories={categories} onChange={(v) => onChange(value.map((r) => (r.id === row.id ? { ...r, [c.id]: v } : r)))} />
              </div>
            ))}
          </div>
          <button aria-label={`Remove ${label} row ${i + 1}`} className="press mt-2.5 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted transition-colors hover:text-accent" onClick={() => onChange(value.filter((r) => r.id !== row.id))}><Trash2 size={12} /> Remove</button>
        </div>
      ))}
      <button className={addBtn} onClick={() => onChange([...value, { id: nanoid(6) }])}><Plus size={14} /> Add {label.toLowerCase().replace(/ \(.*/, '')}</button>
    </div>
  );
}

export function FieldInput({ field, value, onChange, categories }: { field: ColumnSchema; value: unknown; onChange: (v: unknown) => void; categories: string[] }) {
  switch (field.type) {
    case 'text': return <input aria-label={field.label} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} className={box} />;
    case 'number': return (
      <div className="flex items-center gap-1.5">
        {field.unit && <span className="text-sm text-muted">{field.unit}</span>}
        <input aria-label={field.label} type="number" inputMode="decimal" min="0" value={value === undefined || value === '' ? '' : String(value)}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} className={box} />
      </div>);
    case 'date': return <input aria-label={field.label} type="date" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} className={box} />;
    case 'dropdown': {
      const opts = field.optionsFrom === 'categories' ? [...categories, OTHER] : field.options ?? [];
      return (
        <select aria-label={field.label} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} className={box}>
          <option value="">Choose…</option>{opts.map((o) => <option key={o}>{o}</option>)}
        </select>);
    }
    case 'checkbox': return <input type="checkbox" aria-label={field.label} checked={value === true} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />;
    case 'rows': return <RowsEditor label={field.label} columns={(field as FieldSchema).columns ?? []} value={Array.isArray(value) ? (value as Row[]) : []} onChange={onChange} categories={categories} />;
    case 'tags': return <Tags value={(value as string[]) ?? []} onChange={onChange} />;
    case 'checklist': return <Checklist label={field.label} value={(value as Item[]) ?? []} onChange={onChange} />;
    case 'rating': return (
      <div role="radiogroup" aria-label={field.label} className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className="tap press text-2xl transition-colors" style={{ color: (value as number) >= n ? 'var(--accent)' : 'var(--muted)' }}
            onClick={() => onChange(value === n ? undefined : n)}>{(value as number) >= n ? '★' : '☆'}</button>
        ))}
      </div>);
    case 'link': {
      const href = safeUrl(String(value ?? ''));
      return (
        <div className="flex items-center gap-2">
          <input aria-label={field.label} type="url" inputMode="url" placeholder="https://" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} className={box} />
          {href && <a href={href} target="_blank" rel="noopener noreferrer" className="press shrink-0 rounded-full tint px-3 py-1.5 text-sm font-medium text-accent">Open</a>}
        </div>);
    }
  }
}

function Trend({ rows }: { rows: Row[] }) {
  const pts = trendPoints(rows);
  if (pts.length < 2) return <p className="text-xs text-muted">Add two or more scored tests to see your trend.</p>;
  const W = 220, H = 64, max = Math.max(100, ...pts.map((p) => p.pct));
  const xy = pts.map((p, i) => [8 + (i * (W - 16)) / (pts.length - 1), H - 8 - (p.pct / max) * (H - 16)] as const);
  const avg = Math.round(pts.reduce((a, p) => a + p.pct, 0) / pts.length);
  return (
    <div role="img" aria-label={`Score trend, latest ${pts[pts.length - 1].pct} percent, average ${avg} percent`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-16 w-full">
        <polyline fill="none" stroke="var(--accent)" strokeWidth="2" points={xy.map((p) => p.join(',')).join(' ')} />
        {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="var(--accent)" />)}
      </svg>
      <p className="text-xs text-muted">Latest {pts[pts.length - 1].pct}% · average {avg}% · best {Math.max(...pts.map((p) => p.pct))}%</p>
    </div>
  );
}

function Timetable({ rows }: { rows: Row[] }) {
  return (
    <div className="grid grid-cols-7 gap-1 text-[10px]" aria-label="Weekly view">
      {groupTimetable(rows).map((d) => (
        <div key={d.day} className="min-w-0 rounded bg-line p-1">
          <p className="font-semibold">{d.day}</p>
          {d.slots.map((s) => <p key={String(s.id)} className="truncate">{String(s.time ?? '')} {String(s.subject ?? '')}</p>)}
        </div>
      ))}
    </div>
  );
}

function Progress({ items, date }: { items: { done: boolean }[]; date?: string }) {
  const done = items.filter((i) => i.done).length;
  const pct = percent(done, items.length);
  const days = date ? differenceInCalendarDays(parseISO(date), new Date()) : undefined;
  return (
    <div>
      <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-accent" style={{ width: `${pct}%` }} /></div>
      <p className="mt-1 text-xs text-muted">{done} of {items.length} done ({pct}%){days !== undefined && !Number.isNaN(days) && items.length > 0 ? ` · ${paceHint(items.length - done, days)}` : ''}</p>
    </div>
  );
}

const sum = (rows: Row[], col: string) => rows.reduce((a, r) => a + (Number.isFinite(Number(r[col])) && r[col] !== '' && r[col] !== undefined ? Number(r[col]) : 0), 0);

function Totals({ field, rows, budget }: { field: FieldSchema; rows: Row[]; budget?: number }) {
  const cols = (field.columns ?? []).filter((c) => c.type === 'number');
  if (!cols.length || !rows.length) return null;
  const spent = cols.find((c) => c.id === 'spent');
  return (
    <p className="text-xs text-muted">
      {cols.map((c) => `${c.label}: ${formatINR(sum(rows, c.id))}`).join(' · ')}
      {spent && typeof budget === 'number' && budget > 0 ? ` · ${budget - sum(rows, 'spent') >= 0 ? 'Left' : 'Over by'}: ${formatINR(Math.abs(budget - sum(rows, 'spent')))}` : ''}
    </p>
  );
}

function Fund({ rows, target }: { rows: Row[]; target?: number }) {
  const saved = sum(rows, 'amount');
  const pct = target && target > 0 ? Math.min(100, percent(saved, target)) : 0;
  return (
    <div>
      {target && target > 0 ? <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Savings progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-accent" style={{ width: `${pct}%` }} /></div> : null}
      <p className="mt-1 text-xs text-muted">{formatINR(saved)} saved{target && target > 0 ? ` of ${formatINR(target)} (${pct}%) · ${saved >= target ? 'Goal reached' : `${formatINR(target - saved)} to go`}` : '. Set a target to see progress.'}</p>
    </div>
  );
}

function Ring({ items }: { items: { done: boolean }[] }) {
  const done = items.filter((i) => i.done).length;
  const pct = percent(done, items.length);
  const R = 18, C = 2 * Math.PI * R;
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`${done} of ${items.length} done`}>
      <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
        <circle cx="22" cy="22" r={R} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="5" />
        <circle cx="22" cy="22" r={R} fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
      </svg>
      <span className="text-xs text-muted">{done} of {items.length} done ({pct}%)</span>
    </div>
  );
}

function Settle({ members, rows, budget }: { members: string[]; rows: Row[]; budget?: number }) {
  const r = settleUp(members, rows.map((x) => ({ paidBy: String(x.paidBy ?? ''), amount: Number(x.amount) })));
  const spent = sum(rows, 'amount');
  const budgetLine = budget && budget > 0 && spent > 0 ? ` · ${spent <= budget ? `${formatINR(budget - spent)} of budget left` : `${formatINR(spent - budget)} over budget`}` : '';
  if (!r.total) return <p className="text-xs text-muted">{spent > 0 ? `Total ${formatINR(spent)}${budgetLine}. ` : ''}Add travellers or members and who paid to see who owes whom.</p>;
  return (
    <div className="text-sm" aria-label="Who owes whom">
      <p className="text-xs text-muted">Total {formatINR(r.total)} · {formatINR(r.perHead)} each{budgetLine}</p>
      {r.transfers.length ? <ul className="mt-1 space-y-0.5">{r.transfers.map((t, i) => <li key={i}>{t.from} pays {t.to} <b>{formatINR(t.amount)}</b></li>)}</ul> : <p>Everyone is settled.</p>}
    </div>
  );
}

/** Structured fields for a template note, shown above the body. */
export function FieldsPanel({ schema, values, onChange }: { schema: FieldSchema[]; values: Record<string, unknown>; onChange: (id: string, v: unknown) => void }) {
  const cats = useLiveQuery(loadCategories, []) ?? DEFAULT_CATEGORIES;
  const [open, toggle] = useOpen('details');
  if (!schema.length) return null;
  return (
    <section className="m-3 rounded-2xl panel p-3.5" aria-label="Details">
      <button className="flex w-full items-center justify-between text-sm font-semibold text-ink" aria-expanded={open} onClick={toggle}>
        Details <ChevronDown size={16} className={`text-muted transition-transform ${open ? '' : '-rotate-90'}`} />
      </button>
      {open && (
        <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
          {schema.map((f) => (
            <div key={f.id} className={['checklist', 'tags', 'rows'].includes(f.type) ? 'sm:col-span-2' : ''}>
              <span className="mb-1.5 block text-xs font-medium text-muted">{f.label}</span>
              <FieldInput field={f} value={values[f.id]} onChange={(v) => onChange(f.id, v)} categories={cats.map((c) => c.name)} />
              {f.widget === 'trend' && <div className="mt-2"><Trend rows={(values[f.id] as Row[]) ?? []} /></div>}
              {f.widget === 'timetable' && <div className="mt-2"><Timetable rows={(values[f.id] as Row[]) ?? []} /></div>}
              {f.widget === 'totals' && <div className="mt-2"><Totals field={f} rows={(values[f.id] as Row[]) ?? []} budget={Number(values.budget) || undefined} /></div>}
              {f.widget === 'fund' && <div className="mt-2"><Fund rows={(values[f.id] as Row[]) ?? []} target={Number(values.target) || undefined} /></div>}
              {f.widget === 'settle' && <div className="mt-2"><Settle members={(values.members as string[]) ?? []} rows={(values[f.id] as Row[]) ?? []} budget={Number(values.budget) || undefined} /></div>}
              {f.widget === 'ring' && <div className="mt-2"><Ring items={(values[f.id] as { done: boolean }[]) ?? []} /></div>}
              {f.widget === 'progress' &&<div className="mt-2"><Progress items={(values[f.id] as { done: boolean }[]) ?? []} date={values.date as string | undefined} /></div>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
