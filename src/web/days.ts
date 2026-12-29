// The days of the city. Its first one was a Sunday.
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY = 86_400_000;

export const dayOf = (ms: number): number => Math.floor(ms / DAY);
export const weekday = (day: number): string => NAMES[((day % 7) + 7) % 7];

/** Today, Yesterday, Friday, and what is longer ago with its number: "Friday, day 12". */
export function dayName(day: number, today: number): string {
  if (day === today) return 'Today';
  if (day === today - 1) return 'Yesterday';
  return today - day < 7 ? weekday(day) : `${weekday(day)}, day ${day}`;
}

/** Rows that are sorted by time, day by day. */
export function byDay<T>(rows: T[], when: (row: T) => number): { day: number; rows: T[] }[] {
  const days: { day: number; rows: T[] }[] = [];
  for (const row of rows) {
    const day = dayOf(when(row));
    if (days.at(-1)?.day === day) days.at(-1)!.rows.push(row);
    else days.push({ day, rows: [row] });
  }
  return days;
}
