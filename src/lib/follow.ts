// Where to draw the rider. The server says once a second where they are; in between they move along their way.
import type { Point } from '../city/plan.ts';
import type { Track } from './types.ts';

export class Way {
  readonly points: Point[];
  readonly sums: number[] = [0];
  constructor(line: number[]) {
    this.points = [];
    for (let i = 0; i + 1 < line.length; i += 2) this.points.push([line[i], line[i + 1]]);
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]];
      this.sums.push(this.sums[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
  }
  get long() {
    return this.sums.at(-1) ?? 0;
  }
  at(s: number): Point {
    const { points, sums } = this;
    if (points.length < 2 || s <= 0) return points[0] ?? [0, 0];
    let [low, high] = [0, sums.length - 1];
    if (s >= sums[high]) return points[high];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (sums[middle] <= s) low = middle;
      else high = middle;
    }
    const t = (s - sums[low]) / (sums[high] - sums[low] || 1);
    return [points[low][0] + (points[high][0] - points[low][0]) * t, points[low][1] + (points[high][1] - points[low][1]) * t];
  }
  /** Which way it goes there, over the length of a scooter. */
  heading(s: number, reach = 7): number {
    const [a, b] = [this.at(Math.max(0, s - reach)), this.at(Math.min(this.long, s + reach))];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  nearest(p: Point): number {
    let [best, off] = [0, Infinity];
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]];
      const [x, y] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
      const far = Math.hypot(a[0] + x * t - p[0], a[1] + y * t - p[1]);
      if (far < off) [best, off] = [this.sums[i - 1] + t * (this.sums[i] - this.sums[i - 1]), far];
    }
    return best;
  }
}

export interface Place {
  at: Point;
  way: number;
  /** Metres in a second on the wall, not of the city. */
  pace: number;
  done: number;
  /** The floor that the lift is passing, or null on the street. */
  floor: number | null;
  guess: boolean;
}

export class Follow {
  route = new Way([]);
  /** Changes when the way does. */
  name = '';
  private done = 0;
  private pace = 0;
  private slip: Point = [0, 0];
  private floor: number | null = null;
  private last: Point | null = null;

  /** Moves on by `dt` seconds. `now` is the time of the city. */
  step(track: Track, now: number, speed: number, dt: number): Place {
    const name = `${track.order} ${track.to_door} ${track.version}`;
    const { seen } = track;
    if (name !== this.name) {
      const other = this.name.split(' ')[0] !== String(track.order);
      this.name = name;
      this.route = new Way(track.line);
      this.done = seen.done;
      const p = this.route.at(this.done);
      // On another way: from the place where the rider was drawn to the new one, instead of a jump.
      this.slip = this.last && !other ? [this.last[0] - p[0], this.last[1] - p[1]] : [0, 0];
      if (other) this.floor = null;
    }
    const age = Math.max(0, Math.min(2.5, (now - seen.t) / 1000));
    const target = Math.min(this.route.long, seen.done + seen.v * age);
    const quick = 1 - Math.exp(-dt * Math.min(9, 2.5 + speed * 0.6));
    const far = target - this.done;
    if (Math.abs(far) > 250) this.done = target;
    else {
      this.done += far * quick;
      if (dt > 0) this.pace += ((far * quick) / dt - this.pace) * (1 - Math.exp(-dt * 5));
    }
    const calm = Math.exp(-dt * 2.4);
    this.slip = [this.slip[0] * calm, this.slip[1] * calm];
    const p = this.route.at(this.done);
    this.last = [p[0] + this.slip[0], p[1] + this.slip[1]];
    if (track.floor === null || !track.to_door) this.floor = null;
    else this.floor = this.floor === null ? track.floor : this.floor + (track.floor - this.floor) * quick;
    const { last: at, done, pace, floor } = this;
    return { at, way: this.route.heading(done), pace, done, floor, guess: seen.guess };
  }
}
