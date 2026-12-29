// Which tower is meant when somebody points at the picture.
import { middle, type Plan, type Point } from './plan.ts';
import type { Scene } from './scene.ts';

/** Where a tower with an address stands, how far it is around it, and how high it goes. */
export interface Home {
  at: Point;
  wide: number;
  high: number;
}
export const homesOf = (plan: Plan): Home[] =>
  plan.doors.map(({ building, wall }) => {
    const { ring, high } = plan.buildings[building] ?? { ring: [wall], high: 0 };
    const at = middle(ring);
    return { at, high, wide: Math.max(8, ...ring.map(([x, y]) => Math.hypot(x - at[0], y - at[1]))) };
  });

/** Where two are behind each other it is the one in front. `tall` is the height of the picture. */
export function towerAt(scene: Scene | null, homes: Home[], [x, y]: Point, tall: number): number | null {
  let [best, front]: [number | null, number] = [null, Infinity];
  homes.forEach(({ at, wide, high }, i) => {
    const [foot, top] = [scene?.spot([at[0], at[1], 0]), scene?.spot([at[0], at[1], high])];
    if (!foot || !top || foot.far >= front) return;
    const [dx, dy] = [top.x - foot.x, top.y - foot.y];
    const t = Math.max(0, Math.min(1, ((x - foot.x) * dx + (y - foot.y) * dy) / (dx * dx + dy * dy || 1)));
    const off = Math.hypot(foot.x + dx * t - x, foot.y + dy * t - y);
    if (off < 3 + (wide * 0.85 * tall) / (foot.far * 0.51)) [best, front] = [i, foot.far];
  });
  return best;
}
