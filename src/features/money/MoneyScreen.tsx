import { useMemo, useState } from 'react';
import { addMonths, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Note } from '../../db/types';
import { Chip, EmptyState } from '../../components/ui';
import { useUI } from '../../app/store';
import { formatINR } from '../../lib/format';
import { useSetting } from '../../lib/settings';
import { countdown } from '../today/feed';
import { markDone, remindDue } from './actions';
import { startTemplate } from '../templates/create';
import { NoteList, StartButtons } from '../templates/NoteList';
import { download } from '../backup/backup';
import { Attendance } from './Attendance';
import { byCategory, expensesToCsv, lastMonths, owedSummary, round2, settleUp, toExpenses, totalFor } from './calc';

type Tab = 'spend' | 'bills' | 'owed' | 'splits' | 'goals' | 'milk';
const TABS: [Tab, string][] = [['spend', '💸 Spending'], ['bills', '🧾 Bills'], ['owed', '🤲 Owed'], ['splits', '🍕 Splits'], ['goals', '🐷 Goals'], ['milk', '🥛 Milk and maid']];
export interface MoneyPrefs { budget?: number; dailyLimit?: number }
const box = 'rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm';
const bar = (pct: number, over = false) => (
  <div className="h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={Math.min(100, pct)} aria-valuemin={0} aria-valuemax={100}>
    <div className={`h-full ${over ? 'bg-red-500' : 'bg-accent'}`} style={{ width: `${Math.min(100, pct)}%` }} />
  </div>
);

function Spending() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const [prefs, setPrefs] = useSetting<MoneyPrefs>('money', {});
  const openEditor = useUI((s) => s.openEditor);
  const showToast = useUI((s) => s.showToast);
  const [monthStart, setMonthStart] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const all = useMemo(() => toExpenses(notes ?? []), [notes]);
  const month = format(monthStart, 'yyyy-MM');
  const inMonth = all.filter((e) => e.day.startsWith(month));
  const monthTotal = totalFor(all, month);
  const today = totalFor(all, format(new Date(), 'yyyy-MM-dd'));
  const cats = byCategory(inMonth);
  const months = lastMonths(all, monthStart);
  const maxMonth = Math.max(1, ...months.map((m) => m.total));
  const budgetPct = prefs.budget ? Math.round((monthTotal / prefs.budget) * 100) : 0;
  const overLimit = !!prefs.dailyLimit && today > prefs.dailyLimit;

  const exportCsv = () => {
    if (!all.length) return showToast('No expenses to export yet');
    download(`expenses-${format(new Date(), 'yyyy-MM-dd')}.csv`, '﻿' + expensesToCsv(all), 'text/csv;charset=utf-8');
  };
  const num = (v: string) => (v === '' ? undefined : Math.max(0, Number(v) || 0));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button className="rounded-lg bg-accent px-4 py-2 text-sm text-onaccent" onClick={() => void startTemplate('expense')}>+ Expense</button>
        <button className="rounded-lg border border-line px-4 py-2 text-sm" onClick={exportCsv}>Export CSV</button>
      </div>
      <p className="text-xs text-muted">Tip: type “250 lunch upi” in the Today quick-add bar. Attach a receipt photo inside the expense.</p>

      {overLimit && <p role="alert" className="rounded-xl border border-red-400 bg-red-500/10 px-3 py-2 text-sm">Today’s spending {formatINR(today)} is over your daily limit of {formatINR(prefs.dailyLimit!)}.</p>}

      <div className="flex items-center justify-between">
        <button aria-label="Previous month" className="tap" onClick={() => setMonthStart(addMonths(monthStart, -1))}>‹</button>
        <h3 className="font-semibold">{format(monthStart, 'MMMM yyyy')}</h3>
        <button aria-label="Next month" className="tap" onClick={() => setMonthStart(addMonths(monthStart, 1))}>›</button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-line bg-card p-3"><p className="text-xs text-muted">This month</p><p className="text-xl font-semibold">{formatINR(monthTotal)}</p></div>
        <div className="rounded-2xl border border-line bg-card p-3"><p className="text-xs text-muted">Today</p><p className="text-xl font-semibold">{formatINR(today)}</p></div>
      </div>

      {prefs.budget ? (
        <div>
          {bar(budgetPct, budgetPct > 100)}
          <p className="mt-1 text-xs text-muted">{budgetPct}% of {formatINR(prefs.budget)} budget · {monthTotal <= prefs.budget ? `${formatINR(round2(prefs.budget - monthTotal))} left` : `${formatINR(round2(monthTotal - prefs.budget))} over`}</p>
        </div>
      ) : null}

      {cats.length > 0 && (
        <section aria-label="Spending by category" className="space-y-1.5">
          <h3 className="text-sm font-semibold">By category</h3>
          {cats.map((c) => (
            <div key={c.category}>
              <div className="flex justify-between text-sm"><span>{c.category}</span><span>{formatINR(c.total)}</span></div>
              {bar(Math.round((c.total / (cats[0].total || 1)) * 100))}
            </div>
          ))}
        </section>
      )}

      <section aria-label="Monthly summary">
        <h3 className="mb-1 text-sm font-semibold">Last 6 months</h3>
        <div className="flex h-24 items-end gap-2" role="img" aria-label={months.map((m) => `${format(parseISO(m.month + '-01'), 'MMMM')} ${formatINR(m.total)}`).join(', ')}>
          {months.map((m) => (
            <div key={m.month} className="flex flex-1 flex-col items-center justify-end gap-1">
              <div className={`w-full rounded-t ${m.month === month ? 'bg-accent' : 'bg-accent/40'}`} style={{ height: `${Math.max(2, (m.total / maxMonth) * 64)}px` }} />
              <span className="text-[10px] text-muted">{format(parseISO(m.month + '-01'), 'MMM')}</span>
            </div>
          ))}
        </div>
      </section>

      <details className="rounded-xl border border-line bg-card px-3 py-2">
        <summary className="cursor-pointer text-sm font-semibold">Budget and daily limit</summary>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          <label><span className="block text-xs text-muted">Monthly budget (₹)</span>
            <input aria-label="Monthly budget" type="number" inputMode="decimal" min="0" value={prefs.budget ?? ''} onChange={(e) => void setPrefs({ ...prefs, budget: num(e.target.value) })} className={`${box} w-32`} /></label>
          <label><span className="block text-xs text-muted">Daily limit (₹)</span>
            <input aria-label="Daily limit" type="number" inputMode="decimal" min="0" value={prefs.dailyLimit ?? ''} onChange={(e) => void setPrefs({ ...prefs, dailyLimit: num(e.target.value) })} className={`${box} w-32`} /></label>
        </div>
        <p className="mt-1 text-xs text-muted">You get an alert while the app is open when a day goes over the limit.</p>
      </details>

      {inMonth.length === 0 ? <EmptyState emoji="💸" title="No expenses this month" hint="Add one with the button above or the Today quick-add bar." /> : (
        <ul className="space-y-1.5" aria-label="Expenses">
          {inMonth.map((e) => (
            <li key={e.id}>
              <button onClick={() => openEditor(e.id)} className="flex w-full items-center justify-between rounded-xl border border-line bg-card px-3 py-2 text-left">
                <span className="min-w-0"><span className="block truncate">{e.title || e.category}</span><span className="block text-xs text-muted">{e.category}{e.paidBy ? ` · ${e.paidBy}` : ''} · {format(parseISO(e.day), 'd MMM')}</span></span>
                <b className="shrink-0">{formatINR(e.amount)}</b>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Bills() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const openEditor = useUI((s) => s.openEditor);
  const showToast = useUI((s) => s.showToast);
  const bills = (notes ?? []).filter((n) => n.templateId === 'bill' && n.deletedAt === undefined && !n.archived && !n.locked);
  const pending = bills.filter((n) => n.fields?.status !== 'Paid').sort((a, b) => String(a.fields?.due || '9999').localeCompare(String(b.fields?.due || '9999')));
  const paid = bills.filter((n) => n.fields?.status === 'Paid');
  const monthly = pending.filter((n) => n.fields?.repeat === 'Monthly').reduce((a, n) => a + (Number(n.fields?.amount) || 0), 0);

  const row = (n: Note, isPaid: boolean) => {
    const due = String(n.fields?.due ?? '');
    const days = due ? differenceInCalendarDays(parseISO(due), new Date()) : undefined;
    const amount = Number(n.fields?.amount);
    return (
      <li key={n.id} className="rounded-xl border border-line bg-card px-3 py-2">
        <button className="flex w-full items-center justify-between text-left" onClick={() => openEditor(n.id)}>
          <span className="min-w-0"><span className="block truncate font-medium">{n.title || 'Bill'}</span>
            <span className={`block text-xs ${days !== undefined && days < 0 && !isPaid ? 'text-red-500' : 'text-muted'}`}>
              {due ? `${format(parseISO(due), 'd MMM yyyy')}${isPaid ? '' : ` · ${countdown(days!)}`}` : 'No due date'}{n.fields?.repeat && n.fields.repeat !== 'None' ? ` · ${String(n.fields.repeat).toLowerCase()}` : ''}</span></span>
          <b className="shrink-0">{Number.isFinite(amount) ? formatINR(amount) : ''}</b>
        </button>
        {!isPaid && (
          <div className="mt-1 flex gap-2">
            <button className="rounded-lg border border-line px-3 py-1 text-xs" onClick={() => void markDone(n, 'Paid', showToast)}>Mark paid</button>
            <button className="rounded-lg border border-line px-3 py-1 text-xs" onClick={() => void remindDue(n, showToast)}>Remind me on due date</button>
          </div>
        )}
      </li>
    );
  };
  return (
    <div className="space-y-3">
      <StartButtons ids={['bill']} />
      <p className="text-xs text-muted">Rent, EMI, subscriptions, electricity, recharge. Set “Repeats” and Mark paid moves the due date forward. Bills due within a week show on Today.</p>
      {monthly > 0 && <p className="text-sm">Monthly bills: <b>{formatINR(monthly)}</b></p>}
      {pending.length ? <ul className="space-y-2" aria-label="Pending bills">{pending.map((n) => row(n, false))}</ul> : <EmptyState emoji="🧾" title="No pending bills" />}
      {paid.length > 0 && <details><summary className="cursor-pointer text-sm text-muted">Paid ({paid.length})</summary><ul className="mt-2 space-y-2">{paid.map((n) => row(n, true))}</ul></details>}
    </div>
  );
}

function Owed() {
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const showToast = useUI((s) => s.showToast);
  const openEditor = useUI((s) => s.openEditor);
  const rows = owedSummary((notes ?? []).filter((n) => !n.locked));
  const settle = async (n: Note) => { await db.notes.update(n.id, { fields: { ...n.fields, status: 'Settled' }, updatedAt: Date.now() }); showToast('Marked settled'); };
  return (
    <div className="space-y-3">
      <StartButtons ids={['lent']} />
      {rows.length === 0 ? <EmptyState emoji="🤲" title="Nothing pending" hint="Track money you lent or borrowed." /> : rows.map((r) => (
        <section key={r.person} className="rounded-2xl border border-line bg-card p-3">
          <div className="flex items-baseline justify-between">
            <h3 className="font-semibold">{r.person}</h3>
            <span className={r.net >= 0 ? '' : 'text-red-500'}>{r.net === 0 ? 'Even' : r.net > 0 ? `owes you ${formatINR(r.net)}` : `you owe ${formatINR(-r.net)}`}</span>
          </div>
          <ul className="mt-1 space-y-1">
            {r.items.map((n) => (
              <li key={n.id} className="flex items-center justify-between gap-2 text-sm">
                <button className="min-w-0 truncate text-left underline-offset-2 hover:underline" onClick={() => openEditor(n.id)}>{String(n.fields?.direction ?? '')} {formatINR(Number(n.fields?.amount) || 0)}{n.fields?.date ? ` · ${format(parseISO(String(n.fields.date)), 'd MMM')}` : ''}</button>
                <button className="shrink-0 rounded-lg border border-line px-2 py-0.5 text-xs" aria-label={`Settle ${r.person} ${n.fields?.amount}`} onClick={() => void settle(n)}>Settled</button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs text-muted">Add a reminder inside any entry to nudge yourself.</p>
    </div>
  );
}

export function MoneyScreen() {
  const [tab, setTab] = useState<Tab>('spend');
  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Money</h1>
      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Money sections">
        {TABS.map(([id, label]) => <span key={id} role="tab" aria-selected={tab === id}><Chip active={tab === id} onClick={() => setTab(id)}>{label}</Chip></span>)}
      </div>
      {tab === 'spend' && <Spending />}
      {tab === 'bills' && <Bills />}
      {tab === 'owed' && <Owed />}
      {tab === 'splits' && (
        <div className="space-y-3">
          <StartButtons ids={['split']} />
          <NoteList ids={['split']} empty="No splits yet" line={(n) => {
            const rows = (n.fields?.expenses as Record<string, unknown>[]) ?? [];
            const r = settleUp((n.fields?.members as string[]) ?? [], rows.map((x) => ({ paidBy: String(x.paidBy ?? ''), amount: Number(x.amount) })));
            return r.total ? `${formatINR(r.total)} total · ${r.transfers.length ? `${r.transfers.length} to settle` : 'all settled'}` : 'Add members and expenses';
          }} />
        </div>
      )}
      {tab === 'goals' && (
        <div className="space-y-3">
          <StartButtons ids={['savings', 'festival', 'sip']} />
          <NoteList ids={['savings', 'festival', 'sip']} empty="No goals yet" line={(n) => {
            const sumOf = (field: string, col: string) => ((n.fields?.[field] as Record<string, unknown>[]) ?? []).reduce((a, r) => a + (Number(r[col]) || 0), 0);
            if (n.templateId === 'savings') { const t = Number(n.fields?.target) || 0; const s = sumOf('deposits', 'amount'); return `${formatINR(s)}${t ? ` of ${formatINR(t)} (${Math.min(100, Math.round((s / t) * 100))}%)` : ''}`; }
            if (n.templateId === 'festival') { const b = Number(n.fields?.budget) || 0; const s = sumOf('items', 'spent'); return `${formatINR(s)} spent${b ? ` of ${formatINR(b)}` : ''}`; }
            return `${formatINR(sumOf('entries', 'amount'))} paid in`;
          }} />
        </div>
      )}
      {tab === 'milk' && <Attendance />}
    </div>
  );
}
