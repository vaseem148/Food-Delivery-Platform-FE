// What the days have brought, for the whole house and for every restaurant.
import type { Sum } from '../lib/types.ts';

export interface Total {
  orders: number;
  off: number;
  late: number;
  food: number;
  earned: number;
  ours: number;
}
const add = (a: Total, b: Total): Total => ({
  orders: a.orders + b.orders,
  off: a.off + b.off,
  late: a.late + b.late,
  food: a.food + b.food,
  earned: a.earned + b.earned,
  ours: a.ours + b.ours,
});
const NOTHING: Total = { orders: 0, off: 0, late: 0, food: 0, earned: 0, ours: 0 };
export const total = (sums: Total[]): Total => sums.reduce(add, NOTHING);

/** Restaurant by restaurant, and the one that brings most is first. */
export function byShop(sums: Sum[]): (Total & { shop: number })[] {
  const all = new Map<number, Total>();
  for (const sum of sums) all.set(sum.shop, add(all.get(sum.shop) ?? NOTHING, sum));
  return [...all].map(([shop, sum]) => ({ shop, ...sum })).sort((a, b) => b.ours - a.ours);
}
/** How many of a hundred came when they were promised. Nothing when nothing came. */
export const inTime = ({ orders, late }: Total): number | null => (orders ? Math.round((1 - late / orders) * 100) : null);
