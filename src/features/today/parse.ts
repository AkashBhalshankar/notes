import { addDays, addHours, addMinutes, addMonths, endOfMonth, format, setDate, startOfDay } from 'date-fns';
import type { Category } from '../../db/types';
import { formatINR } from '../../lib/format';
import { categorize, OTHER } from './categories';

export type QuickKind = 'expense' | 'reminder' | 'list' | 'bill' | 'lent' | 'note' | 'birthday';
export interface QuickResult {
  kind: QuickKind;
  label: string;          // preview chip text
  title: string;
  text: string;           // original body for plain notes and reminders
  templateId?: string;
  fields?: Record<string, unknown>;
  remindAt?: number;
  items?: string[];
  birthday?: { name: string; date: string; noYear: boolean };
}

const AMT = String.raw`(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?`;
const num = (n: string, k?: string) => parseFloat(n.replace(/,/g, '')) * (k ? 1000 : 1);
const isoDay = (d: Date) => format(d, 'yyyy-MM-dd');
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Find a time and/or day phrase, return the moment it means and the text with the phrase removed. */
export function parseWhen(input: string, now: Date): { at?: number; rest: string } {
  let s = ` ${input} `;
  let base: Date | undefined;
  let hour: number | undefined, min = 0;
  let relative: Date | undefined;
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => {
    const m = s.match(re);
    if (m) { fn(m); s = s.replace(re, ' '); }
  };

  take(/\s(?:in|after)\s+(\d+)\s*(minutes?|mins?|hours?|hrs?|days?)\b/i, (m) => {
    const n = +m[1], u = m[2][0].toLowerCase();
    relative = u === 'm' ? addMinutes(now, n) : u === 'h' ? addHours(now, n) : addDays(now, n);
  });
  take(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i, (m) => {
    hour = (+m[1] % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0); min = +(m[2] ?? 0);
  });
  if (hour === undefined) {
    take(/\s(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/, (m) => { hour = +m[1]; min = +m[2]; });
  }
  take(/\s(?:on\s+)?(today|tonight|tomorrow|tmrw)\b/i, (m) => {
    const w = m[1].toLowerCase();
    base = w === 'today' ? now : w === 'tonight' ? now : addDays(now, 1);
    if (w === 'tonight' && hour === undefined) hour = 20;
  });
  if (!base) {
    take(new RegExp(String.raw`\s(?:on\s+)?(?:this\s+|next\s+)?(${DAYS.join('|')})\b`, 'i'), (m) => {
      const target = DAYS.indexOf(m[1].toLowerCase());
      base = addDays(now, ((target - now.getDay() + 6) % 7) + 1);
    });
  }

  const rest = s.replace(/\s+/g, ' ').replace(/\b(at|on|by)\s*$/i, '').trim();
  if (relative) return { at: relative.getTime(), rest };
  if (hour === undefined && !base) return { rest };
  const day = startOfDay(base ?? now);
  let at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour ?? 9, min).getTime();
  if (!base && at <= now.getTime()) at = addDays(at, 1).getTime(); // a bare time means the next occurrence
  return { at, rest };
}

/** "10th" -> next 10th; also "tomorrow", "today", "15 jan", weekdays. */
export function parseDueDate(input: string, now: Date): Date | undefined {
  const s = input.trim().toLowerCase();
  const today = startOfDay(now);
  if (s === 'today') return today;
  if (s === 'tomorrow') return addDays(today, 1);
  const dm = s.match(new RegExp(String.raw`^(\d{1,2})(?:st|nd|rd|th)?\s+(${MONTHS.join('|')})[a-z]*$`));
  const md = s.match(new RegExp(String.raw`^(${MONTHS.join('|')})[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?$`));
  if (dm || md) {
    const day = +(dm ? dm[1] : md![2]);
    const month = MONTHS.indexOf(dm ? dm[2] : md![1]);
    let d = new Date(today.getFullYear(), month, day);
    if (d < today) d = new Date(today.getFullYear() + 1, month, day);
    return d;
  }
  const wd = DAYS.indexOf(s);
  if (wd >= 0) return addDays(today, ((wd - today.getDay() + 6) % 7) + 1);
  const n = s.match(/^(\d{1,2})(?:st|nd|rd|th)?$/);
  if (n && +n[1] >= 1 && +n[1] <= 31) {
    const clamp = (m: Date) => setDate(m, Math.min(+n[1], endOfMonth(m).getDate()));
    let d = clamp(today);
    if (d < today) d = clamp(addMonths(today, 1));
    return d;
  }
  return undefined;
}

/** "12 mar", "mar 12", "12th march 1995". Without a year the birthday repeats from no fixed year. */
export function parseBirthDate(input: string): { date: string; noYear: boolean } | undefined {
  const s = input.trim().toLowerCase().replace(/,/g, '');
  const mon = MONTHS.join('|');
  const dm = s.match(new RegExp(String.raw`^(\d{1,2})(?:st|nd|rd|th)?\s+(${mon})[a-z]*(?:\s+(\d{4}))?$`));
  const md = s.match(new RegExp(String.raw`^(${mon})[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s+(\d{4}))?$`));
  const day = +(dm ? dm[1] : md?.[2] ?? 0), month = MONTHS.indexOf(dm ? dm[2] : md?.[1] ?? ''), year = dm ? dm[3] : md?.[3];
  if (!(dm || md) || day < 1 || day > 31 || month < 0) return undefined;
  const y = year ? +year : 2000;
  return { date: isoDay(new Date(y, month, day)), noYear: !year };
}

const taskListHtml = (items: string[]) =>
  items.map((t) => `<li data-type="taskItem" data-checked="false"><p>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p></li>`).join('');
export const checklistHtml = (items: string[]) => `<ul data-type="taskList">${taskListHtml(items)}</ul>`;

export function parseQuick(raw: string, cats: Category[], now = new Date()): QuickResult | null {
  const input = raw.trim().replace(/\s+/g, ' ');
  if (!input) return null;
  let m: RegExpMatchArray | null;

  // Riya's birthday 12 mar   |   birthday Riya 12 mar 1995
  const bd = input.match(/^(.+?)(?:'s|’s|s')?\s+(?:birthday|bday|b'day)\s+(?:on\s+)?(.+)$/i) ?? input.match(/^(?:birthday|bday)\s+(?:of\s+|for\s+)?(.+?)\s+(?:on\s+)?(\d.*|[a-z]{3,9}\s+\d.*)$/i);
  const bdate = bd ? parseBirthDate(bd[2]) : undefined;
  if (bd && bdate) {
    const name = cap(bd[1].trim());
    return { kind: 'birthday', title: name, text: input, label: `${name}'s birthday, ${format(new Date(bdate.date + 'T00:00'), 'd MMM')}`, birthday: { name, ...bdate } };
  }

  // lent 500 to Ravi / borrowed 300 from Amit
  if ((m = input.match(new RegExp(String.raw`^(lent|lend|gave|borrowed|borrow)\s+${AMT}\s+(?:to|from)\s+(.+)$`, 'i')))) {
    const lent = /^(lent|lend|gave)$/i.test(m[1]);
    const amount = num(m[2], m[3]), person = cap(m[4]);
    return {
      kind: 'lent', templateId: 'lent', title: `${lent ? 'Lent to' : 'Borrowed from'} ${person}`, text: input,
      label: `${lent ? 'Lent' : 'Borrowed'} ${formatINR(amount)} ${lent ? 'to' : 'from'} ${person}`,
      fields: { person, amount, direction: lent ? 'Lent' : 'Borrowed', date: isoDay(now), status: 'Pending' },
    };
  }

  // bill electricity 1200 on 10th   (or: bill 1200 electricity on 10th)
  const dueRe = String.raw`(?:\s+(?:on|due|by|before)\s+(.+))?$`;
  const b1 = input.match(new RegExp(String.raw`^bill\s+(.+?)\s+${AMT}${dueRe}`, 'i'));
  const b2 = b1 ? null : input.match(new RegExp(String.raw`^bill\s+${AMT}\s+(.+?)${dueRe}`, 'i'));
  if (b1 || b2) {
    const name = cap((b1 ? b1[1] : b2![3]).trim());
    const amount = b1 ? num(b1[2], b1[3]) : num(b2![1], b2![2]);
    const dueText = b1 ? b1[4] : b2![4];
    const due = dueText ? parseDueDate(dueText, now) : undefined;
    return {
      kind: 'bill', templateId: 'bill', title: name, text: input,
      label: `Bill: ${name} ${formatINR(amount)}${due ? `, due ${format(due, 'd MMM')}` : ''}`,
      fields: { amount, due: due ? isoDay(due) : '', status: 'Pending' },
    };
  }

  // remind me call mom 6pm
  if ((m = input.match(/^remind(?:\s+me)?(?:\s+to)?\s+(.+)$/i))) {
    const { at, rest } = parseWhen(m[1], now);
    const when = at ?? addHours(now, 1).getTime();
    const task = cap(rest) || 'Reminder';
    return {
      kind: 'reminder', title: task, text: '', remindAt: when,
      label: `Reminder: ${task}, ${format(when, 'EEE d MMM, h:mm a')}`,
    };
  }

  // spent 250 on lunch
  if ((m = input.match(new RegExp(String.raw`^(?:spent|paid|expense)\s+${AMT}(?:\s+(?:on|for|at))?\s*(.*)$`, 'i')))) {
    const amount = num(m[1], m[2]), what = m[3].trim();
    const category = (what && categorize(what, cats)) || OTHER;
    return {
      kind: 'expense', templateId: 'expense', title: what ? cap(what) : 'Expense', text: input,
      label: `Expense ${formatINR(amount)}, ${category}`,
      fields: { amount, category, paidBy: 'Cash', date: isoDay(now) },
    };
  }

  // milk, eggs, bread  ->  shopping list
  const stripped = input.replace(/^(buy|get|need)\s+/i, '');
  const parts = stripped.split(/\s*,\s*|\s+and\s+/i).map((p) => p.trim()).filter(Boolean);
  const short = parts.every((p) => p.split(' ').length <= 3 && !/[.!?:;]/.test(p));
  if (input.includes(',') && parts.length >= 2 && short && input.length <= 120 && (parts.length >= 3 || parts.every((p) => !p.includes(' ')))) {
    const items = parts.map(cap);
    return { kind: 'list', title: 'Shopping list', text: input, items, label: `Shopping list, ${items.length} items` };
  }

  return { kind: 'note', title: '', text: input, label: 'Note' };
}
