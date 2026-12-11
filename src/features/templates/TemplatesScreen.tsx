import { useState } from 'react';
import { askConfirm } from '../../components/Alert';
import { Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { nanoid } from 'nanoid';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { ColumnSchema, FieldSchema, FieldType, Feed, FontKey, Note, PaperStyle, Template } from '../../db/types';
import { COLORS } from '../../components/ui';
import { htmlToText } from '../../lib/text';
import { BUILTINS, GROUPS } from './builtins';
import { newField } from './create';

const TYPES: FieldType[] = ['text', 'number', 'date', 'checklist', 'dropdown', 'tags', 'rating', 'link', 'checkbox', 'rows'];
const COL_TYPES: FieldType[] = ['text', 'number', 'date', 'dropdown', 'checkbox'];
const FEEDS: [Feed | '', string][] = [['', 'Not on Today'], ['due', 'Due soon'], ['bill', 'Bill due'], ['birthday', 'Birthday (yearly)'], ['exam', 'Exam countdown'], ['followup', 'Follow-up'], ['revise', 'Revise on']];
const box = 'w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const move = <T,>(a: T[], i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = [...a]; [c[i], c[j]] = [c[j], c[i]]; return c; };

function ColumnsEditor({ columns, onChange }: { columns: ColumnSchema[]; onChange: (c: ColumnSchema[]) => void }) {
  const set = (i: number, p: Partial<ColumnSchema>) => onChange(columns.map((c, k) => (k === i ? { ...c, ...p } : c)));
  return (
    <div className="space-y-2 rounded-lg bg-black/5 p-2">
      <p className="text-xs text-muted">Columns of each row</p>
      {columns.map((c, i) => (
        <div key={c.id} className="space-y-1">
          <div className="flex gap-1">
            <input aria-label="Column label" value={c.label} onChange={(e) => set(i, { label: e.target.value })} className={box} />
            <select aria-label="Column type" value={c.type} onChange={(e) => set(i, { type: e.target.value as FieldType })} className={`${box} w-28`}>
              {COL_TYPES.map((x) => <option key={x}>{x}</option>)}
            </select>
            <button aria-label="Delete column" className="tap" onClick={() => onChange(columns.filter((_, k) => k !== i))}><Trash2 size={16} strokeWidth={1.5} aria-hidden /></button>
          </div>
          {c.type === 'dropdown' && <input aria-label="Column options, comma separated" placeholder="Options, comma separated" value={(c.options ?? []).join(', ')} onChange={(e) => set(i, { options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} className={box} />}
        </div>
      ))}
      <button className="rounded-lg border border-line px-3 py-1 text-xs" onClick={() => onChange([...columns, { id: nanoid(6), label: 'Column', type: 'text' }])}>+ Add column</button>
    </div>
  );
}

function Editor({ tpl, onDone }: { tpl: Template; onDone: () => void }) {
  const [t, setT] = useState<Template>(tpl);
  const [body, setBody] = useState(htmlToText(tpl.body ?? ''));
  const set = <K extends keyof Template>(k: K, v: Template[K]) => setT((x) => ({ ...x, [k]: v }));
  const setField = (i: number, p: Partial<FieldSchema>) => set('schema', t.schema.map((f, k) => (k === i ? { ...f, ...p } : f)));

  const save = async () => {
    const html = body === htmlToText(tpl.body ?? '') ? tpl.body : body.split('\n').map((l) => `<p>${esc(l)}</p>`).join('');
    const order = tpl.order || (await db.templates.count()) + 1;
    await db.templates.put({ ...t, name: t.name.trim() || 'Untitled', body: html, order, builtIn: false });
    onDone();
  };

  return (
    <div className="space-y-4 pb-32">
      <div className="flex items-center gap-2">
        <button aria-label="Back to templates" className="tap" onClick={onDone}>←</button>
        <h1 className="text-xl font-semibold">Edit template</h1>
        <button onClick={() => void save()} className="ml-auto rounded-lg bg-accent px-4 py-2 text-sm text-onaccent">Save</button>
      </div>
      <div className="flex gap-2">
        <input aria-label="Emoji" value={t.emoji} maxLength={2} onChange={(e) => set('emoji', e.target.value)} className={`${box} w-14 text-center text-xl`} />
        <input aria-label="Template name" placeholder="Name" value={t.name} onChange={(e) => set('name', e.target.value)} className={box} />
      </div>
      <label className="flex items-center justify-between text-sm">Group
        <select value={t.group} onChange={(e) => set('group', e.target.value)} className={`${box} w-44`}>
          {[...GROUPS, 'My templates'].map((g) => <option key={g}>{g}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <div className="flex gap-1.5" role="radiogroup" aria-label="Default color">
          {COLORS.map((c, i) => <button key={i} role="radio" aria-checked={(t.color ?? 0) === i} aria-label={`Color ${i + 1}`} onClick={() => set('color', i as Note['color'])} className={`h-7 w-7 rounded-full border ${(t.color ?? 0) === i ? 'border-2 border-accent' : 'border-line'}`} style={{ background: c }} />)}
        </div>
        <select aria-label="Default font" value={t.font ?? 'sans'} onChange={(e) => set('font', e.target.value as FontKey)} className={`${box} w-auto`}>
          {([['sans', 'Clean'], ['serif', 'Serif'], ['hand', 'Handwriting'], ['mono', 'Typewriter'], ['round', 'Rounded']] as const).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select aria-label="Default paper" value={t.paper ?? 'plain'} onChange={(e) => set('paper', e.target.value as PaperStyle)} className={`${box} w-auto`}>
          {(['plain', 'ruled', 'grid', 'dotted'] as const).map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
        </select>
      </div>
      <label className="block text-sm">Default tags (comma separated)
        <input value={(t.tags ?? []).join(', ')} onChange={(e) => set('tags', e.target.value.split(',').map((x) => x.trim().replace(/^#/, '')).filter(Boolean))} className={`${box} mt-1`} />
      </label>
      <label className="block text-sm">Starting text
        <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className={`${box} mt-1`} />
      </label>

      <h2 className="text-xs font-semibold text-muted">Fields</h2>
      {t.schema.map((f, i) => (
        <div key={f.id} className="space-y-2 rounded-xl border border-line bg-card p-3">
          <div className="flex gap-2">
            <input aria-label="Field label" value={f.label} onChange={(e) => setField(i, { label: e.target.value })} className={box} />
            <select aria-label="Field type" value={f.type} onChange={(e) => setField(i, { type: e.target.value as FieldType })} className={`${box} w-32`}>
              {TYPES.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          {f.type === 'dropdown' && !f.optionsFrom && (
            <input aria-label="Options, comma separated" placeholder="Options, comma separated" value={(f.options ?? []).join(', ')}
              onChange={(e) => setField(i, { options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} className={box} />
          )}
          {f.type === 'dropdown' && f.optionsFrom && <p className="text-xs text-muted">Options come from your categories (Settings).</p>}
          {f.type === 'number' && <input aria-label="Unit" placeholder="Unit, e.g. ₹" value={f.unit ?? ''} onChange={(e) => setField(i, { unit: e.target.value || undefined })} className={`${box} w-32`} />}
          {f.type === 'date' && (
            <select aria-label="Show on Today" value={f.feed ?? ''} onChange={(e) => setField(i, { feed: (e.target.value || undefined) as Feed | undefined })} className={box}>
              {FEEDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          )}
          {f.type === 'rows' && <ColumnsEditor columns={f.columns ?? []} onChange={(columns) => setField(i, { columns })} />}
          {(f.type === 'rows' || f.type === 'checklist') && (
            <select aria-label="Extra display" value={f.widget ?? ''} onChange={(e) => setField(i, { widget: (e.target.value || undefined) as FieldSchema['widget'] })} className={box}>
              <option value="">No extra display</option>
              {f.type === 'rows' && <><option value="trend">Score trend chart</option><option value="timetable">Weekly grid</option><option value="totals">Column totals</option><option value="fund">Savings progress (needs a Target field)</option><option value="settle">Who owes whom (needs Members tags)</option></>}
              {f.type === 'checklist' && <><option value="progress">Progress bar and pace hint</option><option value="ring">Progress ring</option></>}
            </select>
          )}
          <div className="flex justify-end gap-1">
            <button aria-label="Move field up" disabled={i === 0} className="tap disabled:opacity-30" onClick={() => set('schema', move(t.schema, i, -1))}>↑</button>
            <button aria-label="Move field down" disabled={i === t.schema.length - 1} className="tap disabled:opacity-30" onClick={() => set('schema', move(t.schema, i, 1))}>↓</button>
            <button aria-label="Delete field" className="tap" onClick={() => set('schema', t.schema.filter((_, k) => k !== i))}><Trash2 size={16} strokeWidth={1.5} aria-hidden /></button>
          </div>
        </div>
      ))}
      <button className="rounded-lg border border-line px-4 py-2 text-sm" onClick={() => set('schema', [...t.schema, newField()])}>+ Add field</button>
    </div>
  );
}

export function TemplatesScreen() {
  const user = useLiveQuery(() => db.templates.orderBy('order').toArray(), []) ?? [];
  const [editing, setEditing] = useState<Template | null>(null);
  if (editing) return <div className="px-3 pt-3"><Editor tpl={editing} onDone={() => setEditing(null)} /></div>;

  const duplicate = async (t: Template) => {
    const copy: Template = { ...t, id: nanoid(), name: `${t.name} copy`, builtIn: false, order: (await db.templates.count()) + 1, schema: t.schema.map((f) => ({ ...f })) };
    await db.templates.put(copy);
    setEditing(copy);
  };
  const reorder = async (i: number, d: -1 | 1) => {
    const list = move(user, i, d);
    await db.transaction('rw', db.templates, () => Promise.all(list.map((t, k) => db.templates.where('id').equals(t.id).modify({ order: k + 1 }))));
  };
  const blank = (): Template => ({ id: nanoid(), name: '', emoji: '📄', group: 'My templates', builtIn: false, kind: 'custom', schema: [newField()], order: 0 });
  const row = 'flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2 text-sm';

  return (
    <div className="px-3 pb-32 pt-3">
      <div className="mb-3 flex items-center gap-1">
        <Link to="/settings" aria-label="Back to settings" className="tap">←</Link>
        <h1 className="text-xl font-semibold">Templates</h1>
        <button className="ml-auto rounded-lg bg-accent px-4 py-2 text-sm text-onaccent" onClick={() => setEditing(blank())}>New template</button>
      </div>
      <h2 className="mb-1 text-xs font-semibold text-muted">Mine</h2>
      <ul className="mb-5 space-y-2">
        {user.length === 0 && <li className="text-sm text-muted">Nothing yet. Make a new template, or duplicate a built-in one to change it.</li>}
        {user.map((t, i) => (
          <li key={t.id} className={row}>
            <span className="text-xl">{t.emoji}</span><span className="flex-1">{t.name}</span>
            <button aria-label="Move up" disabled={i === 0} className="tap disabled:opacity-30" onClick={() => void reorder(i, -1)}>↑</button>
            <button aria-label="Move down" disabled={i === user.length - 1} className="tap disabled:opacity-30" onClick={() => void reorder(i, 1)}>↓</button>
            <button className="px-2 text-accent" onClick={() => setEditing(t)}>Edit</button>
            <button className="px-2" onClick={() => void duplicate(t)}>Duplicate</button>
            <button aria-label={`Delete ${t.name}`} className="tap" onClick={() => { void askConfirm(`Delete template "${t.name}"? Notes made from it are kept.`, { ok: 'Delete' }).then((ok) => { if (ok) void db.templates.delete(t.id); }); }}><Trash2 size={16} strokeWidth={1.5} aria-hidden /></button>
          </li>
        ))}
      </ul>
      <h2 className="mb-1 text-xs font-semibold text-muted">Built-in</h2>
      <ul className="space-y-2">
        {BUILTINS.map((t) => (
          <li key={t.id} className={row}>
            <span className="text-xl">{t.emoji}</span><span className="flex-1">{t.name}<span className="ml-2 text-xs text-muted">{t.group}</span></span>
            <button className="px-2 text-accent" onClick={() => void duplicate(t)}>Duplicate to edit</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
