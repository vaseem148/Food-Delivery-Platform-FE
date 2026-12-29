// The restaurants of the websites. They open, close down and write new menus while somebody looks at them.
import type { Plan } from '../city/plan.ts';
import type { Dish, Shop } from './types.ts';

export interface Menu {
  version: string;
  shops: Shop[];
}
/** All restaurants again, or the one that has changed. */
export type News = Menu | { version: string; n: number; shop: Shop };

export function renew(shops: Shop[], news: News): Shop[] {
  if ('shops' in news) return news.shops;
  const next = [...shops];
  next[news.n] = news.shop;
  return next;
}
/** The map of the city only knows the kitchens of the first day. */
export function settle(plan: Plan | null, shops: Shop[]) {
  if (plan) plan.kitchens = shops.map(({ id, node }, i) => ({ id, node: node ?? plan.kitchens[i].node }));
}

/** Whether customers can find it. In a practice city they find all twelve. */
export const sells = ({ sells = true }: Shop): boolean => sells;

export interface Numbered {
  dish: Dish;
  /** Orders know it by this number, so it stays the same when another dish is taken off. */
  d: number;
}
export const dishes = (shop: Shop): Numbered[] => shop.dishes.map((dish, d) => ({ dish, d })).filter(({ dish }) => !dish.gone);

/** The menu under its headings, in the order in which they were first used. */
export function parts(shop: Shop): { part: string; dishes: Numbered[] }[] {
  const all = new Map<string, Numbered[]>();
  for (const one of dishes(shop)) all.set(one.dish.part, [...(all.get(one.dish.part) ?? []), one]);
  return [...all].map(([part, dishes]) => ({ part, dishes }));
}

/** Where its picture is. The dishes of the first twelve have one that is called like them. */
export function photo({ id, photo = id }: Dish, small = false): string {
  if (!photo) return '/food/none.svg';
  if (photo.startsWith('u/')) return `/api/photos/${photo.slice(2)}/${small ? 's' : 'l'}`;
  return `/food/${small ? 's/' : ''}${photo}.webp`;
}

/** 4.6, or New as long as nobody has said anything. */
export const stars = ({ stars, rated }: { stars: number; rated: number }): string => (rated ? stars.toFixed(1) : 'New');
