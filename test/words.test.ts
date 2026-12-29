import { describe, expect, it } from 'vitest';
import { sentence, told } from '../src/eat/say.ts';
import type { Fact, MyOrder, Shop, Stage, Track } from '../src/lib/types.ts';
import { aed, clock, metres, minutesLeft, money, plural, rest, span, storey } from '../src/lib/words.ts';

const HOUR = 3_600_000;

describe('numbers', () => {
  it('are written the way people read them', () => {
    expect([money(2400), money(2450), money(5), aed(0)]).toEqual(['24', '24.50', '0.05', 'AED 0']);
    expect([clock(16.7 * HOUR), clock(40.7 * HOUR), clock(24 * HOUR), clock(0)]).toEqual(['16:42', '16:42', '00:00', '']);
    expect(span([17 * HOUR, 17.05 * HOUR])).toBe('17:00–17:03');
    expect(span([17 * HOUR, 17 * HOUR + 20_000])).toBe('17:00');
    expect([metres(3), metres(284), metres(949), metres(951), metres(2_449)]).toEqual([
      '10 m',
      '280 m',
      '950 m',
      '1.0 km',
      '2.4 km',
    ]);
    expect([rest(245_000), rest(60_000), rest(59_400), rest(-5)]).toEqual(['4:05', '1:00', '1:00', '0 s']);
    expect([minutesLeft(61_000), minutesLeft(-1)]).toEqual([2, 0]);
    expect([storey(0), storey(0.7), storey(32.4)]).toEqual(['Lobby', 'Floor 1', 'Floor 32']);
    expect([plural(1, 'dish', 'dishes'), plural(2, 'dish', 'dishes')]).toEqual(['1 dish', '2 dishes']);
  });
});

const dish = (name: string) => ({ id: name, part: '', name, about: '', price: 1000, minutes: 9, extras: [] });
const shop = {
  id: 'x',
  name: 'Smash & Salt',
  food: '',
  place: '',
  about: '',
  dishes: [dish('Cheeseburger'), dish('Fries')],
} as Shop;
const order = (stage: Stage, more: Partial<MyOrder> = {}) =>
  ({
    id: 7,
    stage,
    floor: 61,
    rider: 'Rafiq',
    off: null,
    log: [],
    lines: [
      { dish: 0, n: 1, extras: 0, price: 1000, plate: 'wanted' },
      { dish: 1, n: 1, extras: 0, price: 1000, plate: 'wanted' },
    ],
    ...more,
  }) as unknown as MyOrder;

describe('what the customer reads', () => {
  it('is a whole sentence in every moment', () => {
    const track = (more: object) =>
      ({ order: 7, to_door: true, left: 740, floor: null, seen: { guess: false }, ...more }) as unknown as Track;
    for (const stage of ['placed', 'cooking', 'ready', 'riding', 'climbing', 'door', 'done', 'off'] as Stage[])
      for (const rider of [null, 'Rafiq'])
        for (const known of [null, track({}), track({ floor: 33 }), track({ seen: { guess: true } }), track({ order: 8 })]) {
          const { title, more } = sentence(order(stage, { rider }), shop.name, known);
          expect(title.length).toBeGreaterThan(5);
          expect(title + more).not.toMatch(/undefined|null|NaN/);
        }
    expect(sentence(order('riding'), shop.name, track({})).more).toBe('750 m to your tower.');
    expect(sentence(order('riding'), shop.name, track({ to_door: false, left: 40 })).more).toBe('');
    expect(sentence(order('climbing'), shop.name, track({ floor: 32.6 })).more).toBe('Passing floor 33 of 61.');
    expect(sentence(order('riding'), shop.name, track({ seen: { guess: true } })).more).toContain('no network');
  });
  it('knows every fact, and says nothing about a rider who did not want to', () => {
    const facts: Fact[] = [
      'placed',
      'rider_there',
      'ready',
      'picked',
      'tower',
      'door',
      'done',
      { accepted: { minutes: 9 } },
      { missing: { line: 1 } },
      { swapped: { line: 1 } },
      { dropped: { line: 1 } },
      { late: { minutes: 5 } },
      { rider: { rider: 0 } },
      { off: { why: 'silence' } },
    ];
    const all = facts.map((fact) => told(fact, order('done'), shop));
    expect(new Set(all).size).toBe(facts.length);
    for (const text of all) expect(text).toMatch(/^[A-Z&](?!.*(undefined|null)).{5,}/);
    expect(all).toContain('You took Fries instead');
    expect(told({ passed: { rider: 3 } }, order('done'), shop)).toBe('');
  });
});
