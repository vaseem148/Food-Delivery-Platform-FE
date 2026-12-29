// What the admin and the menus work out by themselves: prices as people write them, IDs, who is late, and the sums.
import { describe, expect, it } from 'vitest';
import { byShop, inTime, total } from '../src/admin/sums.ts';
import { busy, doing, happened, idOf, isLate, lastHere, left, letter, mood, urgent } from '../src/admin/words.ts';
import { Crowd } from '../src/city/crowd.ts';
import { parts, photo, renew, settle, stars } from '../src/lib/menu.ts';
import type { Desk, Dish, Entry, Out, Running, Shop, Sum, Trip } from '../src/lib/types.ts';
import { draftOf, fils, typed } from '../src/web/dishes.ts';
import { line, town } from './little.ts';

const MINUTE = 60_000;
const NOON = 12 * 60 * MINUTE;
const dish = (id: string, part: string, more: Partial<Dish> = {}): Dish => ({
  id,
  part,
  name: id,
  about: '',
  price: 2450,
  minutes: 9,
  extras: [['Extra cheese', 500]],
  ...more,
});
const shop = (id: string, dishes: Dish[] = []): Shop => ({ id, name: id, food: 'Grill', place: '', about: '', dishes });

describe('a menu', () => {
  const menu = shop('oven', [
    dish('bread', 'Oven'),
    dish('tea', 'Drinks'),
    dish('old', 'Oven', { gone: true }),
    dish('cake', 'Oven'),
  ]);

  it('keeps the numbers of its dishes when one is taken off', () => {
    const all = parts(menu).map(({ part, dishes }) => [part, dishes.map(({ d }) => d)]);
    expect(all).toEqual([
      ['Oven', [0, 3]],
      ['Drinks', [1]],
    ]);
  });
  it('changes for one restaurant, or for all of them', () => {
    const [before, other] = [[menu], shop('new')];
    const after = renew(before, { version: 'b', n: 1, shop: other });
    expect(after).toEqual([menu, other]);
    expect(before).toHaveLength(1);
    expect(renew(after, { version: 'c', shops: [other] })).toEqual([other]);
  });
  it('puts a new kitchen on the map', () => {
    const plan = { ...town };
    settle(plan, [shop('smash'), { ...shop('new'), node: 2 }]);
    expect(plan.kitchens).toEqual([
      { id: 'smash', node: 0 },
      { id: 'new', node: 2 },
    ]);
  });
  it('has photos of its own, those of the library, or none', () => {
    expect(photo(dish('dosa', ''), true)).toBe('/food/s/dosa.webp');
    expect(photo(dish('oven-1', '', { photo: 'falafel' }))).toBe('/food/falafel.webp');
    expect(photo(dish('oven-1', '', { photo: 'u/12ab' }))).toBe('/api/photos/12ab/l');
    expect(photo(dish('oven-1', '', { photo: '' }))).toBe('/food/none.svg');
    expect([stars({ stars: 4.46, rated: 12 }), stars({ stars: 5, rated: 0 })]).toEqual(['4.5', 'New']);
  });
});

describe('a dish in the form', () => {
  it('has a price in the way in which somebody writes it', () => {
    expect(['24', '24.5', ' 24,50 ', '0.05'].map(fils)).toEqual([2400, 2450, 2450, 5]);
    expect(['', 'free', '24.505', '-3', '1e3'].map(fils)).toEqual([null, null, null, null, null]);
  });
  it('goes back to the server as it came', () => {
    const { name, part, about, price, minutes, extras } = dish('tea', 'Drinks');
    expect(typed(draftOf(dish('tea', 'Drinks'), ''))).toEqual({ name, part, about, price, minutes, extras, photo: 'tea' });
  });
  it('says what is missing before it is sent', () => {
    const draft = { ...draftOf(null, 'Oven'), name: 'Bread' };
    expect(typed(draft)).toMatch(/What does it cost/);
    const extras = [
      { name: '', price: ' ' },
      { name: 'Honey', price: '' },
      { name: 'Cheese', price: 'five' },
    ];
    expect(typed({ ...draft, price: '14', extras })).toMatch(/What does Cheese cost/);
    // An empty line is no extra, and one without a price is free.
    expect(typed({ ...draft, price: '14', extras: extras.slice(0, 2) })).toMatchObject({ price: 1400, extras: [['Honey', 0]] });
  });
});

describe('the ID of a restaurant', () => {
  it('comes from its name', () => {
    expect(['Zaatar & Oil', 'Phở Canal', "Noura's Kitchen", ' 44 '].map(idOf)).toEqual([
      'zaatar-oil',
      'pho-canal',
      'nouras-kitchen',
      '44',
    ]);
    expect(idOf('A very long name of a restaurant - in the Marina')).toBe('a-very-long-name-of-a-restaura');
  });
  it('is handed over in a message with everything in it', () => {
    const text = letter('Zaatar House', 'zaatar-house', 'abcd-efgh-jkmn', 'http://localhost:4028/restaurant');
    for (const part of ['Zaatar House', 'ID: zaatar-house', 'abcd-efgh-jkmn', 'http://localhost:4028/restaurant'])
      expect(text).toContain(part);
  });
});

const order = (id: number, more: Partial<Running> = {}): Running => ({
  id,
  shop: 0,
  stage: 'cooking',
  mine: false,
  name: 'Noor',
  door: 0,
  floor: 7,
  lines: [{ dish: 0, n: 1, extras: 0, price: 2450, plate: 'wanted' }],
  food: 2450,
  rider: null,
  placed: NOON,
  plan: null,
  promise: [NOON + 20 * MINUTE, NOON + 26 * MINUTE],
  log: [],
  ...more,
});

describe('open orders', () => {
  it('are late from the minute after the promise', () => {
    const one = order(1);
    expect([20, 25.5, 26, 26.1, 28].map((min) => left(one, NOON + min * MINUTE))).toEqual([6, 1, 0, -1, -2]);
    expect(isLate(one, NOON + 26 * MINUTE)).toBe(false);
    expect(isLate(one, NOON + 27 * MINUTE)).toBe(true);
    expect(isLate(order(2, { promise: null }), NOON + 900 * MINUTE)).toBe(false);
  });
  it('stand in the order in which they need somebody', () => {
    const soon = order(1);
    const silent = order(2, { promise: null, placed: NOON - 6 * MINUTE, stage: 'placed' });
    const later = order(3, { promise: [NOON, NOON + 40 * MINUTE] });
    expect(urgent([later, soon, silent]).map(({ id }) => id)).toEqual([2, 1, 3]);
  });
  it('say what happens to them', () => {
    expect(doing(order(1, { stage: 'placed' }), '', NOON)).toBe('The kitchen has not answered yet');
    const nine = order(1, { plan: NOON + 9 * MINUTE });
    expect(doing(nine, '', NOON)).toBe('Cooking, packed at 12:09');
    expect(doing(nine, '', NOON + 11 * MINUTE)).toBe('Still cooking, the kitchen had said 12:09');
    expect(doing(order(1, { stage: 'ready' }), '', NOON)).toBe('Packed, and no rider yet');
    expect(doing(order(1, { stage: 'ready', log: [[NOON, 'rider_there']] }), 'Sami', NOON)).toBe('Sami is at the counter');
    const kitchen = shop('oven', [dish('Bread', 'Oven')]);
    const rider = (n: number) => ['Anil', 'Sami'][n];
    expect(happened({ missing: { line: 0 } }, order(1), kitchen, rider, 'Sami')).toBe('Bread was sold out');
    expect(happened({ passed: { rider: 0 } }, order(1), kitchen, rider, 'Sami')).toBe('Anil said no');
    expect(happened('tower', order(1), kitchen, rider, 'Sami')).toBe('Sami is in the tower');
  });
  it('are where their riders go', () => {
    const rider = { name: 'Sami', online: true } as Out;
    const [tower, counter] = [() => 'High Tower', () => 'Smash & Salt'];
    expect(busy(rider, undefined, tower, counter)).toBe('Waits for an order');
    expect(busy(rider, order(1), tower, counter)).toBe('To the counter of Smash & Salt');
    expect(busy(rider, order(1, { stage: 'climbing' }), tower, counter)).toBe('To High Tower, floor 7');
    expect(busy({ ...rider, online: false }, order(1), tower, counter)).toBe('Off for today');
  });
});

describe('a restaurant in the list of the house', () => {
  const DAY = 86_400;
  const entry = (off: boolean, dishes: Dish[], account: Partial<Entry['account']> = {}): Entry =>
    ({
      shop: { ...shop('oven', dishes), off },
      account: { id: 'oven', fresh: false, fixed: false, seen: 40 * DAY, ...account },
    }) as Entry;
  const desk = { open: true, here: false } as Desk;

  it('sells, or somebody has decided that it does not', () => {
    const menu = [dish('bread', 'Oven')];
    expect(mood(entry(false, menu), desk).mood).toBe('good');
    expect(mood(entry(true, menu), desk).mood).toBe('stop');
    expect(mood(entry(false, menu), { ...desk, open: false }).text).toBe('Closed by itself');
    expect(mood(entry(false, [dish('bread', 'Oven', { gone: true })]), desk).text).toBe('No menu yet');
  });
  it('was here on a day that people have a word for', () => {
    const at = (days: number, more: Partial<Entry['account']> = {}, here = false) =>
      lastHere(entry(false, [], more), { ...desk, here }, (40 + days) * DAY + 3600);
    expect([at(0), at(1), at(9)]).toEqual(['Here today', 'Here yesterday', 'Here 9 days ago']);
    expect([at(0, { fresh: true }), at(3, {}, true)]).toEqual(['Never signed in', 'At the screen now']);
  });
});

describe('the money', () => {
  const sum = (day: number, shop: number, more: Partial<Sum> = {}): Sum => ({
    day,
    shop,
    orders: 10,
    off: 0,
    late: 1,
    food: 50_000,
    earned: 41_000,
    ours: 8_000,
    ...more,
  });
  it('is added up by restaurant, and the best one is first', () => {
    const all = byShop([sum(1, 0), sum(1, 1, { ours: 9_000 }), sum(2, 1, { off: 2 })]);
    expect(all.map(({ shop, orders, off, ours }) => [shop, orders, off, ours])).toEqual([
      [1, 20, 2, 17_000],
      [0, 10, 0, 8_000],
    ]);
    expect([total(all).food, inTime(total(all)), inTime(total([]))]).toEqual([150_000, 90, null]);
  });
});

describe('the riders on the map', () => {
  const crowd = new Crowd();
  // Seven hundred metres in seventy seconds, the corner after forty.
  const trip = { rider: 3, busy: true, line: line.map((v) => v * 10), at: [0, 40_000, 70_000] } as Trip;
  it('are where the server says that they will be', () => {
    const where = (at: number) => crowd.where(trip, at);
    expect([where(20_000).done, where(40_000).done, where(90_000).done]).toEqual([200, 400, 700]);
    expect(where(55_000).pace).toBeCloseTo(10);
    expect(where(90_000).pace).toBe(0);
    expect(where(-5).at).toEqual([...town.nodes[0]]);
  });
  it('are all drawn, but for the one that somebody follows', () => {
    const others = [trip, { ...trip, rider: 4 }];
    expect(crowd.draw(others, 1000, false)).toHaveLength(2);
    expect(crowd.draw(others, 1000, false, 3)).toHaveLength(1);
  });
});
