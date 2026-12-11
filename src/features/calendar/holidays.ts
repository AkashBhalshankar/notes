/** Fixed-date days in India. Festivals that follow the lunar calendar move every year, so they are not listed. */
export const HOLIDAYS: [month: number, day: number, name: string][] = [
  [1, 1, "New Year's Day"], [1, 26, 'Republic Day'], [2, 14, "Valentine's Day"], [3, 8, "Women's Day"], [4, 14, 'Ambedkar Jayanti'],
  [5, 1, 'Labour Day'], [8, 15, 'Independence Day'], [9, 5, "Teachers' Day"], [10, 2, 'Gandhi Jayanti'], [11, 14, "Children's Day"], [12, 25, 'Christmas'],
];

/** Holiday names by yyyy-MM-dd for the years touched by `from`..`to`. */
export function holidaysByDay(from: Date, to: Date): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (let y = from.getFullYear(); y <= to.getFullYear(); y++) {
    for (const [m, d, name] of HOLIDAYS) (out[`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`] ??= []).push(name);
  }
  return out;
}
