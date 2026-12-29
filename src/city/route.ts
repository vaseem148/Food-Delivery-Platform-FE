// The quickest way through free streets, for looking at. What counts is what the rider really rides, and that comes from
// the server.
import type { Plan, Point } from './plan.ts';

/** Metres in a second, from the motorway to the lane in front of a garage. */
const SPEED = [19, 14, 11.5, 10, 8.3, 5];
interface Piece {
  to: number;
  seconds: number;
  points: Point[];
}
const maps = new WeakMap<Plan, Piece[][]>();

function pieces(plan: Plan): Piece[][] {
  let out = maps.get(plan);
  if (out) return out;
  out = plan.nodes.map(() => []);
  for (const { from, to, rank, one, points } of plan.streets) {
    let long = 0;
    for (let i = 1; i < points.length; i++) long += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    // A small price for every corner keeps the way simple.
    const seconds = long / SPEED[Math.min(rank, 5)] + 1.5;
    out[from].push({ to, seconds, points });
    if (!one) out[to].push({ to: from, seconds, points: points.toReversed() });
  }
  maps.set(plan, out);
  return out;
}

export function quickest(plan: Plan, from: number, to: number): Point[] {
  const out = pieces(plan);
  const best = new Map([[from, 0]]);
  const came = new Map<number, { node: number; piece: Piece }>();
  const open = new Set([from]);
  while (open.size) {
    let node = -1;
    for (const one of open) if (node < 0 || best.get(one)! < best.get(node)!) node = one;
    if (node === to) break;
    open.delete(node);
    for (const piece of out[node]) {
      const seconds = best.get(node)! + piece.seconds;
      if (seconds >= (best.get(piece.to) ?? Infinity)) continue;
      best.set(piece.to, seconds);
      came.set(piece.to, { node, piece });
      open.add(piece.to);
    }
  }
  const way: Point[][] = [];
  for (let at = came.get(to); at; at = came.get(at.node)) way.unshift(at.piece.points);
  return way.flatMap((points, i) => (i ? points.slice(1) : points));
}
