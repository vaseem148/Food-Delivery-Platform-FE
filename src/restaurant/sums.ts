// What a day was like for a restaurant, from its books.
import type { Shop, Sold } from '../lib/types.ts';
import { dayOf } from '../web/days.ts';

const HOUR = 3_600_000;
/** The kitchens open at eleven, and the last order comes before midnight. Whoever cooks at other hours sees those too. */
const [OPENS, CLOSES] = [11, 23];
const hourOf = (ms: number) => Math.floor((ms % (24 * HOUR)) / HOUR);

export interface Kept {
  order: number;
  /** The hour of the day, with its minutes as a share. */
  hour: number;
  said: number;
  /** Minutes too late, or too early when it is below nothing. */
  late: number;
}

export function sums(books: Sold[], day: number, shop: Shop) {
  const all = books.filter(({ placed }) => dayOf(placed) === day);
  const sold = all.filter(({ done }) => done !== null);
  const first = Math.min(OPENS, ...all.map(({ placed }) => hourOf(placed)));
  const hours = Array.from({ length: CLOSES + 1 - first }, (_, i) => first + i).map((hour) => {
    const then = all.filter(({ placed }) => hourOf(placed) === hour);
    return { hour, n: then.length, food: then.reduce((sum, { food, done }) => sum + (done === null ? 0 : food), 0) };
  });
  const dishes = shop.dishes
    .map((dish, i) => {
      const lines = sold.flatMap((order) => order.lines.filter((line) => line.dish === i && line.plate !== 'gone'));
      return {
        dish,
        i,
        n: lines.reduce((sum, { n }) => sum + n, 0),
        fils: lines.reduce((sum, { n, price }) => sum + n * price, 0),
      };
    })
    .filter(({ dish, n }) => n > 0 || !dish.gone)
    .sort((a, b) => b.n - a.n || b.fils - a.fils);
  const kept = all.flatMap<Kept>(({ id, placed, accepted, minutes, ready }) =>
    accepted === null || minutes === null || ready === null
      ? []
      : [
          {
            order: id,
            hour: (placed % (24 * HOUR)) / HOUR,
            said: minutes,
            late: Math.round((ready - accepted) / 60_000 - minutes),
          },
        ],
  );
  const stars = sold.flatMap(({ stars }) => stars ?? []);
  return {
    all,
    sold,
    off: all.length - sold.length,
    taken: sold.reduce((sum, { taken }) => sum + taken, 0),
    hours,
    dishes,
    kept,
    /** Bags that were packed when the kitchen had said, give or take two minutes. */
    inTime: kept.filter(({ late }) => late <= 2).length,
    stars: stars.length ? stars.reduce((sum, n) => sum + n, 0) / stars.length : null,
    rated: stars.length,
  };
}

/** How often each dish was sold since a day began. */
export function counts(books: Sold[], from: number, dishes: number): number[] {
  const all = Array<number>(dishes).fill(0);
  for (const { placed, done, lines } of books)
    if (done !== null && dayOf(placed) >= from) for (const { dish, n, plate } of lines) if (plate !== 'gone') all[dish] += n;
  return all;
}

const cell = (text: string) => {
  // A spreadsheet would take a name that begins with = for a formula.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
export function csv(rows: (string | number | null)[][]): string {
  return rows.map((row) => row.map((v) => (typeof v === 'string' ? cell(v) : (v ?? ''))).join(',')).join('\r\n');
}
