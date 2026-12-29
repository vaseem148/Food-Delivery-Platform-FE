// Drawing a rider who reports once a second as somebody who really moves.
import { describe, expect, it } from 'vitest';
import { Follow, Way } from '../src/lib/follow.ts';
import type { Track } from '../src/lib/types.ts';
import { turnsOf } from '../src/ride/turns.ts';
import { line, town } from './little.ts';

const track = (done: number, t: number, more: Partial<Track> = {}): Track => ({
  now: t,
  order: 7,
  to_door: true,
  version: 1,
  seen: { t, at: [0, 0], way: 0, v: 10, done, off: 0, guess: false, up: null },
  floor: null,
  left: 700 - done,
  long: 700,
  line,
  raw: null,
  ...more,
});
const far = ([x, y]: number[], [a, b]: number[]) => Math.hypot(x - a, y - b);

describe('a way', () => {
  const way = new Way(line);
  it('knows how long it is, and where one is on it', () => {
    expect(way.long).toBeCloseTo(700);
    expect(way.at(0)).toEqual([-500, -500]);
    expect(way.at(400)).toEqual([-100, -500]);
    expect(way.at(550)).toEqual([-100, -350]);
    expect(way.at(9_999)).toEqual([-100, -200]);
    expect(way.at(-5)).toEqual([-500, -500]);
  });
  it('finds the nearest place to a point beside it', () => {
    expect(way.nearest([-300, -480])).toBeCloseTo(200);
    expect(way.nearest([-60, -400])).toBeCloseTo(500);
    expect(way.heading(100)).toBeCloseTo(0);
    expect(way.heading(600)).toBeCloseTo(Math.PI / 2);
  });
  it('is nowhere when nobody has sent one', () => {
    expect(new Way([]).at(5)).toEqual([0, 0]);
    expect(new Way([]).long).toBe(0);
  });
});

describe('the scooter on the map', () => {
  it('moves in every picture, and never by a jump', () => {
    const follow = new Follow();
    let last = follow.step(track(0, 1000), 1000, 1, 0).at;
    let most = 0;
    for (let ms = 1016; ms < 60_000; ms += 16) {
      const second = Math.floor(ms / 1000);
      const place = follow.step(track((second - 1) * 10, second * 1000), ms, 1, 0.016);
      most = Math.max(most, far(place.at, last));
      last = place.at;
    }
    // At 10 m/s one picture is 16 cm.
    expect(most).toBeLessThan(0.5);
    expect(far(last, new Way(line).at(590))).toBeLessThan(12);
  });
  it('glides over to a new way', () => {
    const follow = new Follow();
    for (let i = 0; i < 200; i++) follow.step(track(300, 1000), 1000, 1, 0.016);
    const before = follow.step(track(300, 1000), 1000, 1, 0.016).at;
    const other = track(0, 1000, { version: 2, line: [before[0], before[1] + 40, 0, 300] });
    const after = follow.step(other, 1000, 1, 0.016).at;
    expect(far(before, after)).toBeLessThan(3);
    for (let i = 0; i < 300; i++) follow.step(other, 1000, 1, 0.016);
    expect(far(follow.step(other, 1000, 1, 0.016).at, new Way(other.line).at(0))).toBeLessThan(0.5);
  });
  it('stands at the end of the way when the last report is old', () => {
    const follow = new Follow();
    let place = follow.step(track(695, 1000), 1000, 1, 0);
    for (let i = 0; i < 400; i++) place = follow.step(track(695, 1000), 30_000, 1, 0.016);
    expect(place.done).toBeCloseTo(700, 1);
  });
  it('goes up with the lift only in the tower', () => {
    const follow = new Follow();
    expect(follow.step(track(700, 1000), 1000, 1, 0.016).floor).toBeNull();
    let floor = follow.step(track(700, 1000, { floor: 3 }), 1000, 1, 0.016).floor;
    expect(floor).toBe(3);
    for (let i = 0; i < 300; i++) floor = follow.step(track(700, 1000, { floor: 20 }), 1000, 1, 0.016).floor;
    expect(floor).toBeCloseTo(20, 1);
  });
});

describe('what to do at the next corner', () => {
  it('is said once for a corner, with the street after it', () => {
    const turns = turnsOf(town, new Way(line));
    expect(turns).toHaveLength(1);
    expect(turns[0]).toMatchObject({ icon: 'left', street: 'Short Street' });
    expect(Math.abs(turns[0].at - 400)).toBeLessThan(20);
  });
  it('is nothing on a straight road', () => {
    expect(turnsOf(town, new Way([0, 0, 100, 0, 200, 0, 300, 4]))).toEqual([]);
  });
});
