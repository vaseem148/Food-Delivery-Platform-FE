// Where the eye is, and what it can see from there.
import { describe, expect, it } from 'vitest';
import { Eye, type Shot } from '../src/city/director.ts';
import { lightAt } from '../src/city/light.ts';
import { lookAt, multiply, perspective, project, type Vec3 } from '../src/city/math.ts';
import { floorAt, middle } from '../src/city/plan.ts';
import { carried, cityShot, clearPitch, shotFor, towerShot, wayShot, type Band } from '../src/city/shots.ts';
import type { Stage } from '../src/lib/types.ts';
import { apart } from '../src/web/apart.ts';
import { town } from './little.ts';

const shot = (more: Partial<Shot> = {}): Shot => ({ target: [0, 0, 0], away: 500, pitch: 0.8, heading: 0, ...more });

describe('the eye', () => {
  it('arrives, and goes the short way around', () => {
    const eye = new Eye(shot({ heading: 3 }));
    let most = 0;
    for (let i = 0; i < 600; i++) most = Math.max(most, eye.step(shot({ target: [100, 40, 0], heading: -3 }), 0.016).heading);
    expect(eye.now.target[0]).toBeCloseTo(100, 1);
    expect(eye.now.target[1]).toBeCloseTo(40, 1);
    // From 3 to −3 it is 0.28 over the back, and not 6 over the front.
    expect(eye.now.heading).toBeCloseTo(2 * Math.PI - 3, 2);
    expect(most).toBeLessThan(3.4);
  });
  it('does not swing, however slow the computer is', () => {
    for (const dt of [0.004, 0.016, 0.1, 0.25]) {
      const eye = new Eye(shot());
      for (let t = 0; t < 12; t += dt) expect(eye.step(shot({ target: [100, 0, 0] }), dt).target[0]).toBeLessThan(100.001);
      expect(eye.now.target[0]).toBeCloseTo(100, 1);
    }
  });
  it('stays with a scooter that moves', () => {
    const eye = new Eye(shot());
    let x = 0;
    for (let i = 0; i < 900; i++) {
      x += 120 * 0.016;
      eye.step(shot({ target: [x, 0, 0], drift: [120, 0] }), 0.016);
    }
    expect(Math.abs(eye.now.target[0] - x)).toBeLessThan(0.5);
  });
});

/** Where on the picture a place is, from its left and from its upper edge. Both are shares of it. */
function onPicture({ target, away, pitch, heading }: Shot, at: Vec3, shift = 0, wide = 0.5): [number, number] {
  const eye: Vec3 = [
    target[0] - Math.cos(heading) * Math.cos(pitch) * away,
    target[1] - Math.sin(heading) * Math.cos(pitch) * away,
    target[2] + Math.sin(pitch) * away,
  ];
  const seen = multiply(perspective(0.5, wide, 1, 9000, [0, shift]), lookAt(eye, target, [0, 0, 1]));
  const [x, y] = project(seen, at);
  return [(1 + x) / 2, (1 - y) / 2];
}
const height = (shot: Shot, at: Vec3, shift = 0) => onPicture(shot, at, shift)[1];

describe('a tower', () => {
  const door = town.doors[0];
  it('fits into the picture from the lift to the floor where the bag has to go', () => {
    for (const floor of [2, 20, 41, 60])
      for (const up of [0, floor / 2, floor]) {
        const [low, high] = [floorAt(town, door, up), floorAt(town, door, floor)];
        const view = towerShot(town, door, low, high, 0, 0.5);
        const [x, y] = door.wall;
        for (const z of [low, high]) {
          const at = height(view, [x, y, z]);
          expect(at, `floor ${floor} from ${up}`).toBeGreaterThan(0.02);
          expect(at, `floor ${floor} from ${up}`).toBeLessThan(0.7);
        }
      }
  });
  it('has floors that are as high as the house is, shared out', () => {
    expect(floorAt(town, door, 0)).toBeCloseTo(2);
    expect(floorAt(town, door, 59)).toBeCloseTo(238);
    expect(floorAt(town, town.doors[1], 1)).toBeLessThan(7);
  });
});

describe('while the food cooks', () => {
  it('the kitchen and the floor are both between the header and the table', () => {
    const [door, kitchen] = [town.doors[0], town.nodes[town.kitchens[0].node]];
    const order = { shop: 0, door: 0, floor: 41, stage: 'cooking' as Stage };
    for (const band of [
      [0.16, 0.62],
      [0.13, 0.7],
      [0.21, 0.52],
    ] as Band[])
      for (const shift of [0, 0.13, 1 - band[0] - band[1]]) {
        const view = shotFor({ plan: town, order, place: null, ahead: 0, time: 0, size: 1, band, centre: 0.5 - shift / 2 });
        expect(height(view, [...kitchen, 0], shift)).toBeCloseTo(band[1], 2);
        expect(height(view, [...middle(town.buildings[door.building].ring), floorAt(town, door, 41)], shift)).toBeCloseTo(
          band[0],
          2,
        );
      }
  });
});

describe('a way that somebody may take', () => {
  it('is in the picture from its beginning to its end, on every screen', () => {
    const ways: [number, number][][] = [
      town.nodes,
      [
        [0, 0],
        [1900, 250],
        [1200, 900],
      ],
      [
        [-40, 10],
        [-20, 60],
      ],
    ];
    for (const way of ways)
      for (const wide of [0.6, 1.2, 1.9])
        for (const band of [
          [0.07, 0.96],
          [0.2, 0.6],
        ] as Band[])
          for (const up of [0, 1.4, 3.1, -2]) {
            const view = wayShot(way, up, band, wide);
            for (const at of way) {
              const [x, y] = onPicture(view, [...at, 0], 1 - band[0] - band[1], wide);
              expect(x).toBeGreaterThan(0.03);
              expect(x).toBeLessThan(0.97);
              expect(y).toBeGreaterThan(band[0] - 0.02);
              expect(y).toBeLessThan(band[1] + 0.02);
            }
          }
  });
});

describe('the whole city', () => {
  it('has all restaurants in it, also one that opens at the far end', () => {
    const first: [number, number][] = [
      [-1200, -700],
      [900, -1100],
      [300, 800],
      [-200, 100],
    ];
    const cases = [first, [...first, [1500, 1450]], [[40, 40]]] as [number, number][][];
    for (const places of cases)
      for (const wide of [0.7, 0.9, 1.9])
        for (const band of [
          [0.14, 0.97],
          [0.3, 0.9],
        ] as Band[]) {
          const view = cityShot(places, 3.77, band, wide);
          const seen = places.map((at) => onPicture(view, [...at, 0], 0, wide));
          for (const [x, y] of seen) {
            expect(x).toBeGreaterThan(0.06);
            expect(x).toBeLessThan(0.94);
            expect(y).toBeGreaterThan(band[0] - 0.02);
            expect(y).toBeLessThan(band[1] + 0.02);
          }
          // Not further away than it has to be.
          const [xs, ys] = [seen.map(([x]) => x), seen.map(([, y]) => y)];
          const share = Math.max(
            (Math.max(...xs) - Math.min(...xs)) / 0.84,
            (Math.max(...ys) - Math.min(...ys)) / (band[1] - band[0]),
          );
          if (places.length > 1) expect(share).toBeCloseTo(1, 1);
        }
  });
});

describe('a street', () => {
  it('is looked at from above where a house is in the way', () => {
    const behind: [number, number] = [-55, -500];
    const free = clearPitch(town, [-400, -500], 0, 300, 0.8);
    // South of this place there is a house of twenty metres.
    const over = clearPitch(town, [behind[0] - 25, behind[1] - 4], Math.PI / 2, 300, 0.2);
    expect(free).toBeCloseTo(0.8);
    expect(over).toBeGreaterThan(0.4);
    expect(over).toBeLessThan(1.33);
  });
});

describe('what is carried', () => {
  const place = { at: [-100, -210] as [number, number], way: 1.5, pace: 8, done: 690, floor: null, guess: false };
  it('is a scooter in the street and a bag in the tower', () => {
    const of = (stage: Stage, floor: number | null) => carried(town, { door: 0, stage }, { ...place, floor }, 300, 2).mine;
    expect(of('riding', null)).toMatchObject({ kind: 'scooter', at: [-100, -210, 0] });
    expect(of('climbing', null).kind).toBe('parcel');
    const [x, y, z] = of('climbing', 30).at;
    // At the wall where the lift line is, and as high as the floor.
    expect([x, y]).toEqual(town.doors[0].wall);
    expect(z).toBeCloseTo(floorAt(town, town.doors[0], 30));
  });
  it('is somewhere sensible in every stage', () => {
    for (const stage of ['placed', 'cooking', 'ready', 'riding', 'climbing', 'door', 'done', 'off'] as Stage[])
      for (const known of [null, place]) {
        const order = { shop: 0, door: 0, floor: 41, stage };
        const view = shotFor({ plan: town, order, place: known, ahead: 0, time: 3, size: 0.6 });
        for (const n of [...view.target, view.away, view.pitch, view.heading]) expect(Number.isFinite(n), stage).toBe(true);
        expect(view.away).toBeGreaterThan(100);
        expect(view.pitch).toBeGreaterThan(0.2);
        expect(view.pitch).toBeLessThan(1.4);
      }
  });
});

describe('the light', () => {
  it('changes slowly, all day long', () => {
    const flat = (hour: number) => {
      const { sun, sky, bounce, far, top, deep, shallow, windows, lamps } = lightAt(hour);
      return [...sun, ...sky, ...bounce, ...far, ...top, ...deep, ...shallow, windows, lamps];
    };
    let last = flat(0);
    for (let minute = 1; minute <= 24 * 60; minute++) {
      const next = flat(minute / 60);
      next.forEach((v, i) => expect(Math.abs(v - last[i]), `at ${minute / 60}`).toBeLessThan(0.12));
      last = next;
    }
  });
  it('is out of the windows when it is dark', () => {
    expect(lightAt(13).windows).toBe(0);
    expect(lightAt(20).windows).toBeGreaterThan(0.25);
    expect(lightAt(20).night).toBe(1);
    expect(lightAt(44)).toEqual(lightAt(20));
  });
});

describe('names on the map', () => {
  const room = ({ long }: { long: number }): [number, number] => [long, 30];
  const box = (one: { x: number; y: number; up: number; left?: boolean; long: number }) => ({
    from: one.left ? one.x - one.long : one.x,
    until: one.left ? one.x : one.x + one.long,
    top: one.y - one.up - 30,
    foot: one.y - one.up,
  });

  it('do not cover each other, and stay on their places', () => {
    const places = [
      { x: 100, y: 300, long: 40, up: 9 },
      { x: 190, y: 310, long: 160, up: 9 },
      { x: 180, y: 300, long: 120, up: 9, left: true },
      { x: 200, y: 292, long: 90, up: 9 },
    ];
    const names = apart(places, room);
    expect(names.map(({ x, y }) => [x, y])).toEqual(places.map(({ x, y }) => [x, y]));
    const boxes = names.map(box);
    boxes.forEach((a, i) => {
      for (const b of boxes.slice(i + 1))
        expect(a.from >= b.until || b.from >= a.until || a.foot <= b.top || b.foot <= a.top).toBe(true);
    });
  });
  it('keep their short sticks where there is room', () => {
    const names = [
      { x: 10, y: 80, long: 60, up: 9 },
      { x: 90, y: 80, long: 60, up: 9 },
      { x: 10, y: 160, long: 60, up: 9 },
    ];
    expect(apart(names, room).map(({ up }) => up)).toEqual([9, 9, 9]);
  });
});
