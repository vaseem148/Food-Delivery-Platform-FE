// Where to look from while an order is on its way. The customer's app and the big screen tell the same story.
import type { MyOrder, Stage } from '../lib/types.ts';
import type { Place } from '../lib/follow.ts';
import type { Shot } from './director.ts';
import type { Vec3 } from './math.ts';
import { floorAt, middle, type Plan, type Point } from './plan.ts';

/** The part of the picture that nothing stands in front of: from here to there, as shares of its height from the top. */
export type Band = [number, number];

export interface Frame {
  plan: Plan;
  order: Pick<MyOrder, 'shop' | 'door' | 'floor' | 'stage'>;
  place: Place | null;
  /** Which way the ride goes over the next streets. */
  ahead: number;
  time: number;
  /** 1 for the big screen, less for a small one. */
  size: number;
  band?: Band;
  /** At which height of the picture the eye looks. */
  centre?: number;
}

interface Block {
  at: Point;
  wide: number;
  high: number;
  ring: Point[];
}
const blocks = new WeakMap<Plan, Block[]>();
/** Every house with a circle around it: enough to know which of them may stand in the way. */
function blocksOf(plan: Plan): Block[] {
  let all = blocks.get(plan);
  if (!all) {
    all = plan.buildings.map(({ ring, high }) => {
      const at = middle(ring);
      return { at, high, ring, wide: Math.max(...ring.map(([x, y]) => Math.hypot(x - at[0], y - at[1]))) };
    });
    blocks.set(plan, all);
  }
  return all;
}

/** After how many metres a line from here meets a house, with some air on both sides of it. */
function wallAhead(ring: Point[], [x, y]: Point, [ux, uy]: Point): number {
  let first = Infinity;
  for (const side of [-7, 0, 7]) {
    const [px, py] = [x - uy * side, y + ux * side];
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[(i + 1) % ring.length];
      const cross = ux * (by - ay) - uy * (bx - ax);
      const along = ((ax - px) * (by - ay) - (ay - py) * (bx - ax)) / cross;
      const share = ((ax - px) * uy - (ay - py) * ux) / cross;
      if (along > 0 && along < first && share >= 0 && share <= 1) first = along;
    }
  }
  return first;
}

/** How steeply one has to look down on somebody in the street, so that no house is in between. */
export function clearPitch(plan: Plan, [x, y]: Point, heading: number, away: number, least: number): number {
  const back: Point = [-Math.cos(heading), -Math.sin(heading)];
  let need = Math.tan(least);
  for (const { at, wide, high, ring } of blocksOf(plan)) {
    const [dx, dy] = [at[0] - x, at[1] - y];
    const along = dx * back[0] + dy * back[1];
    if (along < -wide || along > away + wide || Math.abs(dx * back[1] - dy * back[0]) > wide + 7) continue;
    const near = Math.max(wallAhead(ring, [x, y], back), 6);
    if (near < Math.cos(Math.atan(need)) * away) need = Math.max(need, high / near);
  }
  return Math.min(Math.atan(need), 1.32);
}

const facing = new Map<string, number>();

/** From where a tower is seen best: the heading with the fewest walls between it and the eye. */
export function openSide(
  plan: Plan,
  { building, wall }: Plan['doors'][number],
  height: number,
  away: number,
  pitch: number,
): number {
  const name = [building, Math.round(height), Math.round(away / 60), pitch].join();
  const known = facing.get(name);
  if (known !== undefined) return known;
  const { at: home, wide } = blocksOf(plan)[building] ?? { at: wall, wide: 10 };
  const street = Math.atan2(home[1] - wall[1], home[0] - wall[0]);
  const [level, eye] = [Math.cos(pitch) * away, height * 0.4 + Math.sin(pitch) * away];
  const near = blocksOf(plan).filter(
    ({ at, high }, i) => i !== building && high > 12 && Math.hypot(at[0] - home[0], at[1] - home[1]) < level + 80,
  );
  let [best, least] = [street, Infinity];
  for (let i = 0; i < 48; i++) {
    const heading = street + (i / 48) * Math.PI * 2;
    const [x, y] = [-Math.cos(heading), -Math.sin(heading)];
    let hidden = 0.25 * (1 - Math.cos(heading - street));
    for (const one of near) {
      const [dx, dy] = [one.at[0] - home[0], one.at[1] - home[1]];
      const along = dx * x + dy * y;
      if (along <= 0 || along > level) continue;
      const over = 1 - Math.abs(dx * y - dy * x) / (one.wide + wide * (1 - along / level));
      if (over <= 0) continue;
      const [low, high] = [(along / level) * eye, height + (along / level) * (eye - height)];
      hidden += Math.min(1, over * 1.6) * Math.max(0, Math.min(1, (one.high - low) / Math.max(high - low, 1)));
    }
    if (hidden < least) [best, least] = [heading, hidden];
  }
  if (facing.size > 60) facing.clear();
  facing.set(name, best);
  return best;
}

/** How much of the city is as high as the picture, for each metre between the eye and its target. */
const SPAN = 2 * Math.tan(0.25);

/** High above a way, with all of it in the free part of a picture that is `wide` times as wide as it is high. */
export function wayShot(way: Point[], up: number, [top, bottom]: Band, wide: number): Shot {
  const pitch = 1.08;
  let best: Shot | null = null;
  // Upwards if it can be, turned if the way is seen from much nearer then.
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
    const heading = up + turn;
    const [c, s] = [Math.cos(heading), Math.sin(heading)];
    const along = way.map(([x, y]) => x * c + y * s);
    const across = way.map(([x, y]) => x * s - y * c);
    const [low, high] = [Math.min(...along), Math.max(...along)];
    const [left, right] = [Math.min(...across), Math.max(...across)];
    const tall = ((high - low) * Math.sin(pitch)) / (bottom - top);
    const away = (Math.max(tall, (right - left) / (wide * 0.8), 420) * 1.2) / SPAN;
    if (best && away > best.away * 0.9) continue;
    const [u, v] = [(low + high) / 2, (left + right) / 2];
    best = { target: [u * c + v * s, u * s - v * c, 0], away, pitch, heading };
  }
  return best!;
}

/** From high up over the whole city, with every one of these places in the free part of the picture. */
export function cityShot(places: Point[], heading: number, [top, bottom]: Band, wide: number): Shot {
  const pitch = 0.7;
  const [c, s] = [Math.cos(heading), Math.sin(heading)];
  const target: Vec3 = [...middle(places), 0];
  let away = 4000;
  // As in `between`: what is further away is smaller, so one step is not enough.
  for (let i = 0; i < 16; i++) {
    const seen = places.map(([x, y]): Point => {
      const [along, across] = [(x - target[0]) * c + (y - target[1]) * s, (x - target[0]) * s - (y - target[1]) * c];
      const far = Math.max(away + along * Math.cos(pitch), 100) * SPAN;
      return [across / far, 0.5 - (along * Math.sin(pitch)) / far];
    });
    const [xs, ys] = [seen.map(([x]) => x), seen.map(([, y]) => y)];
    const [left, right, high, low] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const aside = ((left + right) / 2) * away * SPAN;
    const on = ((top + bottom - high - low) / 2 / Math.sin(pitch)) * away * SPAN;
    target[0] += on * c + aside * s;
    target[1] += on * s - aside * c;
    away = Math.max(2200, away * Math.max((right - left) / (wide * 0.84), (low - high) / (bottom - top)));
  }
  return { target, away, pitch, heading };
}

/** Two places at once, one at the lower edge of the band and one at the upper. */
function between(low: Vec3, high: Vec3, pitch: number, heading: number, [top, bottom]: Band, centre: number): Shot {
  const target: Vec3 = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2];
  let away = 1500;
  const share = ([x, y, z]: Vec3) => {
    const flat = (x - target[0]) * Math.cos(heading) + (y - target[1]) * Math.sin(heading);
    const up = z - target[2];
    const deep = away + flat * Math.cos(pitch) - up * Math.sin(pitch);
    return (flat * Math.sin(pitch) + up * Math.cos(pitch)) / (Math.max(deep, 100) * SPAN);
  };
  // What is further away is smaller, so one step is not enough.
  for (let i = 0; i < 12; i++) {
    const [a, b] = [share(high), share(low)];
    away = Math.max(800, Math.min(6000, (away * (a - b)) / (bottom - top)));
    target[2] += (((a + b) / 2 - centre + (top + bottom) / 2) * away * SPAN) / Math.cos(pitch);
  }
  return { target, away, pitch, heading };
}

/** From the floor where the bag is to the floor where it has to go. */
export function towerShot(
  plan: Plan,
  door: Plan['doors'][number],
  up: number,
  height: number,
  time: number,
  size: number,
  [top, bottom]: Band = [0.16, 0.6],
  centre = 0.44,
): Shot {
  const body = plan.buildings[door.building];
  const home: Point = body ? middle(body.ring) : door.wall;
  const [low, high] = [Math.max(0, up - 14), height + 22];
  const away = Math.max(360 * size, (high - low) / (bottom - top) / SPAN);
  const heading = openSide(plan, door, height, Math.max(360, (height + 36) / 0.44 / SPAN), 0.3);
  return {
    target: [home[0], home[1], (low + high) / 2 - (centre - (top + bottom) / 2) * away * SPAN],
    away,
    pitch: 0.3,
    heading: heading + Math.sin(time * 0.09) * 0.16,
  };
}

const ORANGE: Vec3 = [1, 0.105, 0.012];

/** The one orange thing on the map: a scooter in the street, and in the tower only its bag. */
export function carried(plan: Plan, order: { door: number; stage: Stage }, place: Place, away: number, size: number) {
  const { at, way: angle } = place;
  if (order.stage !== 'climbing' && order.stage !== 'door')
    return { mine: { kind: 'scooter' as const, at: [at[0], at[1], 0] as Vec3, angle, color: ORANGE, size }, lift: -99 };
  const floor = place.floor ?? 0;
  const door = plan.doors[order.door];
  const lift = floorAt(plan, door, Math.max(0.2, floor));
  // From the end of the street through the lobby to the lift.
  const t = Math.min(1, Math.max(0, floor / 1.5));
  const spot: Vec3 = [at[0] + (door.wall[0] - at[0]) * t, at[1] + (door.wall[1] - at[1]) * t, lift];
  return { mine: { kind: 'parcel' as const, at: spot, angle, color: ORANGE, size: Math.max(3, away / 130) }, lift };
}

/** The way somebody in the street is moving, for the eye that follows. */
export const drift = ({ way, pace }: Place): Point => [Math.cos(way) * pace, Math.sin(way) * pace];

export function shotFor({ plan, order, place, ahead, time, size, band, centre }: Frame): Shot {
  const kitchen = plan.nodes[plan.kitchens[order.shop].node];
  const door = plan.doors[order.door];
  const body = plan.buildings[door.building];
  const home: Point = body ? middle(body.ring) : door.wall;
  const height = floorAt(plan, door, order.floor);
  switch (order.stage) {
    case 'climbing':
    case 'door':
    case 'done': {
      const up = order.stage === 'climbing' ? floorAt(plan, door, place?.floor ?? 0) : height;
      return towerShot(plan, door, up, height, time, order.stage === 'done' ? size * 1.7 : size, band, centre);
    }
    case 'riding':
      if (place)
        return {
          target: [place.at[0], place.at[1], 14],
          drift: drift(place),
          away: 620 * size,
          pitch: clearPitch(plan, place.at, ahead, 620 * size, 0.84),
          heading: ahead,
        };
  }
  if (place && (order.stage === 'cooking' || order.stage === 'ready')) {
    const [x, y] = [(place.at[0] + kitchen[0]) / 2, (place.at[1] + kitchen[1]) / 2];
    const far = Math.hypot(place.at[0] - kitchen[0], place.at[1] - kitchen[1]);
    return {
      target: [x, y, 10],
      away: (520 + far * 1.25) * size,
      pitch: 0.88,
      heading: Math.atan2(home[1] - kitchen[1], home[0] - kitchen[0]),
    };
  }
  const heading = Math.atan2(home[1] - kitchen[1], home[0] - kitchen[0]) + 0.35;
  return between([...kitchen, 0], [...home, height], 0.66, heading, band ?? [0.18, 0.86], centre ?? 0.45);
}
