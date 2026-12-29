// All the riders of the evening. The server says once where a ride goes and when it is where, and from then on they move
// by themselves.
import { Way } from '../lib/follow.ts';
import type { Trip } from '../lib/types.ts';
import type { Point } from './plan.ts';
import type { Copy } from './scene.ts';

export class Crowd {
  private ways = new Map<Trip, Way>();

  wayOf(trip: Trip): Way {
    let way = this.ways.get(trip);
    if (!way) {
      if (this.ways.size > 120) this.ways.clear();
      this.ways.set(trip, (way = new Way(trip.line.map((v) => v / 10))));
    }
    return way;
  }

  /** How far along the way somebody is at this time of the city, where that is, and how many metres they make in a second. */
  where(trip: Trip, city: number): { at: Point; done: number; angle: number; pace: number } {
    const way = this.wayOf(trip);
    const { at } = trip;
    let [done, pace] = [0, 0];
    if (at.length > 1) {
      const next = at.findIndex((t) => t >= city);
      const i = Math.max(1, next < 0 ? at.length - 1 : next);
      const t = Math.max(0, Math.min(1, (city - at[i - 1]) / Math.max(1, at[i] - at[i - 1])));
      const long = way.sums[i] - way.sums[i - 1];
      done = way.sums[i - 1] + long * t;
      if (t > 0 && t < 1) pace = (long / Math.max(1, at[i] - at[i - 1])) * 1000;
    }
    return { at: way.at(done), done, pace, angle: at.length > 1 ? way.heading(done) : trip.rider * 1.7 };
  }

  /** Whoever has a bag is darker. `but` is the rider that somebody else draws. */
  draw(trips: Iterable<Trip>, city: number, night: boolean, but: number | null = null, size = 2.4): Copy[] {
    const all: Copy[] = [];
    for (const trip of trips) {
      if (trip.rider === but) continue;
      const { at, angle } = this.where(trip, city);
      const tone = night ? (trip.busy ? 0.95 : 0.5) : trip.busy ? 0.03 : 0.16;
      all.push({ at: [at[0], at[1], 0], angle, color: [tone, tone * 1.04, tone * 1.1], size });
    }
    return all;
  }
}
