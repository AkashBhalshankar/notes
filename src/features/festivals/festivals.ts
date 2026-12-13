import { addDays, format } from 'date-fns';

export interface Festival {
  id: string; name: string; emoji: string; greeting: string;
  date: string; // yyyy-MM-dd, the main day
  before: number; after: number; // days the skin is shown around the main day
  fall: string[]; // what falls on the screen
  garland: string; // emoji repeated along the top edge
}

const look = {
  newyear: { id: 'newyear', name: "New Year", emoji: '🎉', greeting: 'Happy New Year 🎉', fall: ['🎉', '✨', '🎊'], garland: '🎉', before: 1, after: 1 },
  republic: { id: 'republic', name: 'Republic Day', emoji: '🇮🇳', greeting: 'Happy Republic Day 🇮🇳', fall: ['🇮🇳', '🧡', '🤍', '💚'], garland: '🇮🇳', before: 1, after: 0 },
  valentine: { id: 'valentine', name: "Valentine's Day", emoji: '💖', greeting: "Happy Valentine's Day 💖", fall: ['💖', '💗', '🌹'], garland: '💖', before: 1, after: 0 },
  independence: { id: 'independence', name: 'Independence Day', emoji: '🇮🇳', greeting: 'Happy Independence Day 🇮🇳', fall: ['🇮🇳', '🧡', '🤍', '💚'], garland: '🇮🇳', before: 1, after: 0 },
  christmas: { id: 'christmas', name: 'Christmas', emoji: '🎄', greeting: 'Merry Christmas 🎄', fall: ['❄️', '🎄', '⭐'], garland: '🎄', before: 2, after: 1 },
  holi: { id: 'holi', name: 'Holi', emoji: '🎨', greeting: 'Happy Holi 🎨', fall: ['🟣', '🔵', '🟡', '🩷', '🟢'], garland: '🎨', before: 1, after: 1 },
  diwali: { id: 'diwali', name: 'Diwali', emoji: '🪔', greeting: 'Happy Diwali 🪔', fall: ['🪔', '✨', '🎆'], garland: '🪔', before: 2, after: 1 },
  ganesh: { id: 'ganesh', name: 'Ganesh Chaturthi', emoji: '🌺', greeting: 'Ganpati Bappa Morya 🌺', fall: ['🌺', '🪷', '✨'], garland: '🌺', before: 1, after: 1 },
  eid: { id: 'eid', name: 'Eid', emoji: '🌙', greeting: 'Eid Mubarak 🌙', fall: ['🌙', '⭐', '✨'], garland: '🌙', before: 1, after: 1 },
};

/** Festivals that follow the moon move every year. These dates are close, and can be a day off when the moon is sighted late. */
const LUNAR: [keyof typeof look, string][] = [
  ['holi', '2026-03-04'], ['eid', '2026-03-20'], ['ganesh', '2026-09-14'], ['diwali', '2026-11-08'],
  ['holi', '2027-03-22'], ['eid', '2027-03-10'], ['ganesh', '2027-09-04'], ['diwali', '2027-10-29'],
  ['holi', '2028-03-11'], ['eid', '2028-02-26'], ['ganesh', '2028-08-23'], ['diwali', '2028-10-17'],
];
const FIXED_DAYS: [keyof typeof look, number, number][] = [
  ['newyear', 1, 1], ['republic', 1, 26], ['valentine', 2, 14], ['independence', 8, 15], ['christmas', 12, 25],
];

export function festivalsInYear(year: number): Festival[] {
  const out: Festival[] = FIXED_DAYS.map(([k, m, d]) => ({ ...look[k], date: `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` }));
  for (const [k, date] of LUNAR) if (date.startsWith(String(year))) out.push({ ...look[k], date });
  return out;
}

/** The festival whose skin should show on this day, if any. */
export function activeFestival(now: Date): Festival | undefined {
  const day = format(now, 'yyyy-MM-dd');
  // Look a year either side so New Year's Eve and early January both work.
  for (const y of [now.getFullYear(), now.getFullYear() + 1, now.getFullYear() - 1]) {
    for (const f of festivalsInYear(y)) {
      const main = new Date(`${f.date}T00:00`);
      if (day >= format(addDays(main, -f.before), 'yyyy-MM-dd') && day <= format(addDays(main, f.after), 'yyyy-MM-dd')) return f;
    }
  }
  return undefined;
}

/** Main days of festivals on or after `from`, for the splash greeting. */
export function festivalOnDay(day: Date): Festival | undefined {
  const k = format(day, 'yyyy-MM-dd');
  return festivalsInYear(day.getFullYear()).find((f) => f.date === k);
}
