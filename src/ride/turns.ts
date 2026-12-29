// What to do at the next corner, read from the line that the server has sent.
import type { Plan, Point } from '../city/plan.ts';
import type { Way } from '../lib/follow.ts';
import type { IconName } from '../ui/Icon.svelte';

export interface Turn {
  /** Metres from the beginning of the way. */
  at: number;
  icon: IconName;
  /** The street after it, or nothing when it has no name. */
  street: string;
}

const off = (p: Point, a: Point, b: Point) => {
  const [x, y] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
  return Math.hypot(a[0] + x * t - p[0], a[1] + y * t - p[1]);
};

export function streetAt(plan: Plan, p: Point): string {
  let [best, near] = ['', 14];
  for (const { name, points } of plan.streets) {
    const [a, b] = [points[0], points.at(-1)!];
    if (Math.min(a[0], b[0]) - 200 > p[0] || Math.max(a[0], b[0]) + 200 < p[0]) continue;
    for (let i = 1; i < points.length; i++) {
      const far = off(p, points[i - 1], points[i]);
      if (far < near) [best, near] = [plan.names[name] ?? '', far];
    }
  }
  return best;
}

const kind = (bend: number): IconName => {
  const size = Math.abs(bend);
  if (size > 2.5) return 'turn';
  if (size > 0.95) return bend > 0 ? 'left' : 'right';
  return bend > 0 ? 'slightleft' : 'slightright';
};

export function turnsOf(plan: Plan, way: Way): Turn[] {
  const turns: Turn[] = [];
  let hold: { at: number; bend: number } | null = null;
  const close = () => {
    if (hold) turns.push({ at: hold.at, icon: kind(hold.bend), street: streetAt(plan, way.at(hold.at + 32)) });
    hold = null;
  };
  for (let i = 1; i < way.points.length - 1; i++) {
    const s = way.sums[i];
    const [from, to] = [way.heading(Math.max(0, s - 16), 9), way.heading(s + 16, 9)];
    const bend = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    if (Math.abs(bend) < 0.5) continue;
    if (hold && s - hold.at < 34) {
      if (Math.abs(bend) > Math.abs(hold.bend)) hold = { at: s, bend };
    } else {
      close();
      hold = { at: s, bend };
    }
  }
  close();
  return turns;
}
