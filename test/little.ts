// A town with one bent street, a kitchen, and two towers.
import { unpack, type PlanFile } from '../src/city/plan.ts';

/** Rings and lines begin at a place, and go on from there in steps. All of it is in decimetres. */
const steps = (points: [number, number][]) =>
  points.flatMap(([x, y], i) => (i ? [x - points[i - 1][0], y - points[i - 1][1]] : [x, y]));
const house = (x: number, y: number, wide: number, high: number) => [
  high * 10,
  0,
  0,
  ...steps([
    [x, y],
    [x + wide, y],
    [x + wide, y + wide],
    [x, y + wide],
  ]),
];

const file: PlanFile = {
  source: '© OpenStreetMap contributors',
  size: [20_000, 20_000],
  names: ['', 'Long Street', 'Short Street'],
  // The street goes 400 m to the east, and then 300 m to the north.
  nodes: steps([
    [5_000, 5_000],
    [9_000, 5_000],
    [9_000, 8_000],
  ]),
  streets: [
    [0, 1, 8, 1],
    [1, 2, 8, 2],
  ],
  paths: [],
  doors: [
    ['High Tower', 2, 9_200, 8_100, 60, 0],
    ['Low House', 1, 9_100, 4_800, 5, 1],
  ],
  kitchens: [['smash', 0]],
  buildings: [house(9_200, 8_000, 300, 240), house(9_050, 4_500, 200, 20)],
  twisted: 0,
  wheel: [1_000, 1_000, 0],
  land: [],
  water: [],
  islands: [],
  beach: [],
  green: [],
  piers: [],
  tram: [],
  metro: [],
};

export const town = unpack(file);
/** The way from the kitchen to the high tower, in metres, as the server sends it. */
export const line = town.nodes.flat();
