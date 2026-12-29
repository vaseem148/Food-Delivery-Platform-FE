import { dishes, sells } from '../lib/menu.ts';
import type { Shop } from '../lib/types.ts';

/** Dishes in which every word of the question appears, somewhere between their name and their restaurant. */
export function found(menu: Shop[], sought: string, most = 30) {
  const words = sought.trim().toLowerCase();
  if (words.length < 2) return [];
  return menu
    .flatMap((shop, s) =>
      (sells(shop) ? dishes(shop) : []).map(({ dish, d }) => ({
        shop,
        s,
        dish,
        d,
        text: `${dish.name} ${dish.about} ${shop.name} ${shop.food}`.toLowerCase(),
      })),
    )
    .filter(({ text }) => words.split(/\s+/).every((word) => text.includes(word)))
    .slice(0, most);
}
