// The city as the server sends it, unpacked. Lengths are in metres here, with the middle of the map at 0, 0.
import type { Vec3 } from './math.ts';

export interface PlanFile {
  source: string;
  size: [number, number];
  names: string[];
  nodes: number[];
  streets: number[][];
  paths: number[][];
  doors: [string, number, number, number, number, number][];
  kitchens: [string, number][];
  buildings: number[][];
  twisted: number;
  wheel: [number, number, number];
  land: number[][];
  water: number[][];
  islands: number[][];
  beach: number[][];
  green: number[][];
  piers: number[][];
  tram: number[][];
  metro: number[][];
}

export type Point = [number, number];
export interface Building {
  high: number;
  base: number;
  kind: number;
  ring: Point[];
}
export interface Door {
  name: string;
  node: number;
  wall: Point;
  floors: number;
  building: number;
}
export interface Plan {
  source: string;
  half: Point;
  names: string[];
  nodes: Point[];
  streets: { from: number; to: number; rank: number; link: boolean; one: boolean; name: number; points: Point[] }[];
  paths: { rank: number; points: Point[] }[];
  doors: Door[];
  kitchens: { id: string; node: number }[];
  buildings: Building[];
  twisted: number;
  wheel: { at: Point; angle: number };
  land: Point[][];
  water: Point[][];
  islands: Point[][];
  beach: Point[][];
  green: Point[][];
  piers: { closed: boolean; points: Point[] }[];
  tram: Point[][];
  metro: Point[][];
  /** What the scenes on a page have in common: they are worked out once. */
  shapes?: Record<string, Float32Array>;
}

export function unpack(file: PlanFile): Plan {
  const half: Point = [file.size[0] / 20, file.size[1] / 20];
  const place = (x: number, y: number): Point => [x / 10 - half[0], y / 10 - half[1]];
  const steps = (flat: number[], from = 0): Point[] => {
    const points: Point[] = [];
    let [x, y] = [0, 0];
    for (let i = from; i < flat.length; i += 2) points.push(place((x += flat[i]), (y += flat[i + 1])));
    return points;
  };
  const nodes = steps(file.nodes);
  return {
    source: file.source,
    half,
    names: file.names,
    nodes,
    streets: file.streets.map(([from, to, code, name, ...between]) => {
      const points = [nodes[from]];
      for (let i = 0; i < between.length; i += 2) points.push(place(between[i], between[i + 1]));
      points.push(nodes[to]);
      return { from, to, rank: code >> 2, link: (code & 2) > 0, one: (code & 1) > 0, name, points };
    }),
    paths: file.paths.map((path) => ({ rank: path[0], points: steps(path, 1) })),
    doors: file.doors.map(([name, node, x, y, floors, building]) => ({ name, node, wall: place(x, y), floors, building })),
    kitchens: file.kitchens.map(([id, node]) => ({ id, node })),
    buildings: file.buildings.map((b) => ({ high: b[0] / 10, base: b[1] / 10, kind: b[2], ring: steps(b, 3) })),
    twisted: file.twisted,
    wheel: { at: place(file.wheel[0], file.wheel[1]), angle: file.wheel[2] },
    land: file.land.map((one) => steps(one)),
    water: file.water.map((one) => steps(one)),
    islands: file.islands.map((one) => steps(one)),
    beach: file.beach.map((one) => steps(one)),
    green: file.green.map((one) => steps(one)),
    piers: file.piers.map((one) => ({ closed: one[0] === 1, points: steps(one, 1) })),
    tram: file.tram.map((one) => steps(one)),
    metro: file.metro.map((one) => steps(one)),
  };
}

export const middle = (ring: Point[]): Point => {
  let [x, y] = [0, 0];
  for (const p of ring) [x, y] = [x + p[0] / ring.length, y + p[1] / ring.length];
  return [x, y];
};

export const FLOOR = 3.5;
/** The height of a floor above the street, in a tower that may have higher floors than others. */
export const floorAt = (plan: Plan, door: Door, floor: number): number => {
  const building = plan.buildings[door.building];
  const each = building ? building.high / Math.max(door.floors, 1) : FLOOR;
  return (floor + 0.5) * Math.min(each, 4.4);
};
export const lift = (p: Point, z: number): Vec3 => [p[0], p[1], z];
