import { useState } from 'react';
import { askConfirm } from '../../components/Alert';
import { addMonths, format, getDaysInMonth, parse, startOfMonth } from 'date-fns';
import { nanoid } from 'nanoid';
import { useSetting } from '../../lib/settings';
import { formatINR } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { DEFAULT_ATT, cycleQty, monthBill, type AttItem, type Marks } from './calc';

const box = 'rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';
interface Data { items: AttItem[]; marks: Marks }

/** Month calendar for milk and maid (or anything else billed per day or litre). Tap a day to cycle its quantity. */
export function Attendance() {
  const [data, save] = useSetting<Data>('attendance', { items: DEFAULT_ATT, marks: {} });
  const [monthStart, setMonthStart] = useState(() => startOfMonth(new Date()));
  const [pick, setPick] = useState('');
  const items = data.items.length ? data.items : DEFAULT_ATT;
  const item = items.find((i) => i.id === pick) ?? items[0];
  const month = format(monthStart, 'yyyy-MM');
  const bill = monthBill(item, data.marks, month);
  const days = getDaysInMonth(monthStart);
  const lead = (monthStart.getDay() + 6) % 7; // Monday first
  const set = (next: Data) => void save(next);
  const setMarks = (id: string, m: Record<string, number>) => set({ ...data, items, marks: { ...data.marks, [id]: m } });
  const patchItem = (p: Partial<AttItem>) => set({ ...data, items: items.map((i) => (i.id === item.id ? { ...i, ...p } : i)) });

  const tap = (day: string) => {
    haptic();
    const m = { ...(data.marks[item.id] ?? {}) };
    const q = cycleQty(item.unit, m[day] ?? 0);
    if (q === 0) delete m[day]; else m[day] = q;
    setMarks(item.id, m);
  };
  const fillTillToday = () => {
    const last = month === format(new Date(), 'yyyy-MM') ? new Date().getDate() : month < format(new Date(), 'yyyy-MM') ? days : 0;
    const m = { ...(data.marks[item.id] ?? {}) };
    for (let d = 1; d <= last; d++) { const k = `${month}-${String(d).padStart(2, '0')}`; if (m[k] === undefined) m[k] = 1; }
    setMarks(item.id, m);
  };
  const clearMonth = () => {
    void askConfirm(`Clear all ${item.name} marks for ${format(monthStart, 'MMMM yyyy')}?`, { ok: 'Clear' }).then((ok) => {
      if (ok) setMarks(item.id, Object.fromEntries(Object.entries(data.marks[item.id] ?? {}).filter(([d]) => !d.startsWith(month))));
    });
  };
  const addItem = () => {
    const name = prompt('Name (for example Newspaper)')?.trim();
    if (!name) return;
    const id = nanoid(6);
    set({ ...data, items: [...items, { id, name, rate: 0, unit: 'day' }] });
    setPick(id);
  };
  const removeItem = () => {
    if (items.length < 2) return;
    void askConfirm(`Remove ${item.name} and its marks?`, { ok: 'Remove' }).then((ok) => {
      if (!ok) return;
      const marks = { ...data.marks };
      delete marks[item.id];
      set({ items: items.filter((i) => i.id !== item.id), marks });
      setPick('');
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {items.map((i) => (
          <button key={i.id} aria-pressed={i.id === item.id} onClick={() => setPick(i.id)} className={`rounded-full border px-3 py-1.5 text-sm ${i.id === item.id ? 'border-accent bg-accent text-onaccent' : 'border-line'}`}>{i.name}</button>
        ))}
        <button className="rounded-full border border-dashed border-line px-3 py-1.5 text-sm" onClick={addItem}>+ Add</button>
      </div>

      <div className="flex items-center justify-between">
        <button aria-label="Previous month" className="tap" onClick={() => setMonthStart(addMonths(monthStart, -1))}>‹</button>
        <h3 className="font-semibold">{format(monthStart, 'MMMM yyyy')}</h3>
        <button aria-label="Next month" className="tap" onClick={() => setMonthStart(addMonths(monthStart, 1))}>›</button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs" role="grid" aria-label={`${item.name} calendar`}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="text-muted">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, '0')}`;
          const q = data.marks[item.id]?.[day] ?? 0;
          const label = `${format(parse(day, 'yyyy-MM-dd', new Date()), 'd MMMM')}: ${q ? `${q} ${item.unit}${q === 1 ? '' : 's'}` : 'not marked'}`;
          return (
            <button key={day} role="gridcell" aria-label={label} onClick={() => tap(day)}
              className={`flex h-11 flex-col items-center justify-center rounded-lg border text-sm ${q ? 'border-accent bg-accent/20 font-semibold' : 'border-line'}`}>
              {i + 1}
              {q > 0 && item.unit === 'litre' && <span className="text-[10px] leading-none">{q}L</span>}
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-line bg-card p-3">
        <p className="text-sm text-muted">{bill.days} day{bill.days === 1 ? '' : 's'}{item.unit === 'litre' ? ` · ${bill.qty} litres` : ''} at {formatINR(item.rate)} per {item.unit}</p>
        <p className="text-2xl font-semibold">{formatINR(bill.amount)}</p>
        <div className="mt-2 flex flex-wrap items-end gap-2 text-sm">
          <label className="block"><span className="block text-xs text-muted">Rate (₹)</span>
            <input aria-label={`${item.name} rate`} type="number" inputMode="decimal" min="0" value={item.rate || ''} onChange={(e) => patchItem({ rate: Math.max(0, Number(e.target.value) || 0) })} className={`${box} w-24`} /></label>
          <label className="block"><span className="block text-xs text-muted">Billed per</span>
            <select aria-label="Billed per" value={item.unit} onChange={(e) => patchItem({ unit: e.target.value as AttItem['unit'] })} className={box}><option value="day">day</option><option value="litre">litre</option></select></label>
          <button className="rounded-lg border border-line px-3 py-1.5" onClick={fillTillToday}>Mark present till today</button>
          <button className="rounded-lg border border-line px-3 py-1.5" onClick={clearMonth}>Clear month</button>
          {items.length > 1 && <button className="px-2 py-1.5 text-muted underline" onClick={removeItem}>Remove {item.name}</button>}
        </div>
      </div>
      <p className="text-xs text-muted">Tap a day to {item.unit === 'litre' ? 'cycle 0.5, 1, 1.5, 2 litres' : 'mark present'}. The rate can change any time; the bill uses the current rate.</p>
    </div>
  );
}
