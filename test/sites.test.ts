// What the websites work out by themselves: addresses, days, the sums of a restaurant, and the way on the map.
import { describe, expect, it } from 'vitest';
import { quickest } from '../src/city/route.ts';
import { found } from '../src/eat/find.ts';
import { FIRST, pathOf, stepAt, type Step } from '../src/eat/paths.ts';
import type { Dish, Line, Shop, Sold } from '../src/lib/types.ts';
import { counts, csv, sums } from '../src/restaurant/sums.ts';
import { marks } from '../src/web/Bars.svelte';
import { byDay, dayName, dayOf, weekday } from '../src/web/days.ts';
import { town } from './little.ts';

const [MINUTE, HOUR, DAY] = [60_000, 3_600_000, 86_400_000];
const dish = (id: string, name: string, about = ''): Dish => ({ id, part: '', name, about, price: 1000, minutes: 9, extras: [] });
const shop = (id: string, name: string, dishes: Dish[]): Shop => ({ id, name, food: 'Grill', place: '', about: '', dishes });
const menu = [
  shop('dosa', 'Karama Dosa Room', [dish('idli', 'Idli'), dish('masala-dosa', 'Masala dosa', 'Potato masala')]),
  shop('pho', 'Phở Canal', [dish('rolls', 'Summer rolls', 'Prawns, mint, rice paper')]),
];

describe('addresses', () => {
  it('lead back to the page they were made for', () => {
    const steps: Partial<Step>[] = [
      {},
      { page: 'shop', shop: 1 },
      { page: 'shop', shop: 0, dish: { shop: 0, dish: 1 } },
      { page: 'basket' },
      { page: 'door' },
      { page: 'account' },
      { page: 'past' },
      { page: 'track', order: 1612 },
    ];
    for (const some of steps) {
      const step = { ...FIRST, ...some };
      expect(stepAt(pathOf(step, menu), menu)).toEqual(step);
    }
    expect(pathOf({ ...FIRST, page: 'shop', dish: { shop: 0, dish: 1 } }, menu)).toBe('/order/dosa/masala-dosa');
  });
  it('that nobody knows lead to the first page, or as far as one can follow them', () => {
    for (const path of ['/order', '/order/', '/order/burgers', '/order/burgers/12']) expect(stepAt(path, menu)).toEqual(FIRST);
    expect(stepAt('/order/pho/pizza', menu)).toEqual({ ...FIRST, page: 'shop', shop: 1 });
    expect(stepAt('/order/orders/<b>', menu)).toEqual({ ...FIRST, page: 'past' });
  });
});

describe('the search', () => {
  it('finds a dish by what is in it and by who cooks it', () => {
    const names = (sought: string) => found(menu, sought).map(({ dish }) => dish.name);
    expect(names('prawn')).toEqual(['Summer rolls']);
    expect(names('  MASALA ')).toEqual(['Masala dosa']);
    expect(names('dosa room idli')).toEqual(['Idli']);
    expect(names('grill')).toHaveLength(3);
    expect(names('pizza')).toEqual([]);
    // One letter is not a question yet.
    expect(names('d')).toEqual([]);
  });
});

describe('days', () => {
  it('have the names that people use', () => {
    expect([dayName(12, 12), dayName(11, 12), dayName(10, 12), dayName(6, 12)]).toEqual([
      'Today',
      'Yesterday',
      'Wednesday',
      'Saturday',
    ]);
    expect(dayName(5, 12)).toBe('Friday, day 5');
    expect([weekday(0), weekday(7), weekday(-1)]).toEqual(['Sunday', 'Sunday', 'Saturday']);
  });
  it('part a list in the order it has', () => {
    const rows = [2 * DAY + HOUR, 2 * DAY, DAY + 5, 3].map((at) => ({ at }));
    expect(byDay(rows, ({ at }) => at).map(({ day, rows }) => [day, rows.length])).toEqual([
      [2, 2],
      [1, 1],
      [0, 1],
    ]);
    expect(byDay([], () => 0)).toEqual([]);
  });
});

const line = (more: Partial<Line> = {}): Line => ({ dish: 0, n: 1, extras: 0, price: 1000, plate: 'wanted', ...more });
const sold = (id: number, placed: number, more: Partial<Sold> = {}): Sold => ({
  id,
  mine: false,
  name: 'Noura',
  lines: [line()],
  note: '',
  food: 1000,
  taken: 820,
  placed,
  minutes: 10,
  accepted: placed + MINUTE,
  ready: placed + 11 * MINUTE,
  done: placed + 25 * MINUTE,
  rider: 'Rafiq',
  off: null,
  stars: null,
  ...more,
});

describe('the day of a restaurant', () => {
  const noon = 4 * DAY + 12 * HOUR;
  const books = [
    sold(1, noon, { stars: 5 }),
    sold(2, noon + 20 * MINUTE, { lines: [line({ dish: 1, n: 3 }), line({ plate: 'gone' })], food: 3000, taken: 2460, stars: 2 }),
    sold(3, noon + 3 * HOUR, { ready: noon + 3 * HOUR + 18 * MINUTE }),
    // The customer took it back before anybody cooked.
    sold(4, noon + 4 * HOUR, { accepted: null, minutes: null, ready: null, done: null, off: 'customer', taken: 0 }),
    sold(5, noon - DAY),
  ];
  const evening = sums(books, 4, menu[0]);

  it('counts what was paid, and only that day', () => {
    expect([evening.all.length, evening.sold.length, evening.off]).toEqual([4, 3, 1]);
    expect(evening.taken).toBe(820 + 2460 + 820);
    expect([evening.stars, evening.rated]).toEqual([3.5, 2]);
    // What was sold out in the end has not been eaten.
    expect(evening.dishes.map(({ i, n, fils }) => [i, n, fils])).toEqual([
      [1, 3, 3000],
      [0, 2, 2000],
    ]);
  });
  it('has every hour that the kitchen is open, and earlier ones if somebody ordered then', () => {
    expect([evening.hours[0].hour, evening.hours.at(-1)!.hour]).toEqual([11, 23]);
    expect(evening.hours.filter(({ n }) => n).map(({ hour, n, food }) => [hour, n, food])).toEqual([
      [12, 2, 4000],
      [15, 1, 1000],
      [16, 1, 0],
    ]);
    expect(sums([sold(9, 4 * DAY + 7 * HOUR)], 4, menu[0]).hours[0].hour).toBe(7);
  });
  it('remembers how long the bags took', () => {
    expect(evening.kept.map(({ order, late }) => [order, late])).toEqual([
      [1, 0],
      [2, 0],
      [3, 7],
    ]);
    expect(evening.inTime).toBe(2);
    expect(evening.kept[2].hour).toBeCloseTo(15);
  });
  it('is empty when nobody came', () => {
    const none = sums([], 4, menu[0]);
    expect([none.taken, none.stars, none.kept.length, none.hours.length]).toEqual([0, null, 0, 13]);
  });
  it('knows what went well in the last days', () => {
    expect(counts(books, 4, 2)).toEqual([2, 3]);
    expect(counts(books, dayOf(noon) - 1, 2)).toEqual([3, 3]);
  });
});

describe('the file for a spreadsheet', () => {
  it('keeps commas and quotes, and starts no formula', () => {
    expect(
      csv([
        ['order', 'customer', 'late'],
        [7, 'Noor, "the quick"', null],
        [8, '=SUM(A1:A9)', -2],
      ]),
    ).toBe('order,customer,late\r\n7,"Noor, ""the quick""",\r\n8,\'=SUM(A1:A9),-2');
  });
});

describe('the lines behind the bars', () => {
  it('stand at numbers that one can read, and above the highest bar', () => {
    expect(marks(0)).toEqual([0]);
    expect(marks(1)).toEqual([0, 1]);
    expect(marks(5)).toEqual([0, 2, 4, 6]);
    expect(marks(103.52)).toEqual([0, 50, 100, 150]);
    for (let most = 1; most < 900; most += 7) {
      const lines = marks(most);
      expect(lines.at(-1)!).toBeGreaterThanOrEqual(most);
      expect(lines.length, String(most)).toBeLessThan(6);
    }
  });
});

describe('the quickest way', () => {
  it('goes along the streets, in both directions', () => {
    const [a, b, c] = town.nodes;
    expect(quickest(town, 0, 2)).toEqual([a, b, c]);
    expect(quickest(town, 2, 0)).toEqual([c, b, a]);
    expect(quickest(town, 1, 1)).toEqual([]);
  });
  it('does not drive against a one-way street', () => {
    const oneWay = { ...town, streets: town.streets.map((street) => ({ ...street, one: true })) };
    expect(quickest(oneWay, 0, 2)).toHaveLength(3);
    expect(quickest(oneWay, 2, 0)).toEqual([]);
  });
});
