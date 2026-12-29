// What somebody types about a dish, and how it gets onto the menu.
import type { Dish } from '../lib/types.ts';
import { shrink } from '../lib/shrink.ts';
import type { Account } from './account.svelte.ts';

/** As it stands in the fields. */
export interface Draft {
  name: string;
  part: string;
  about: string;
  price: string;
  minutes: string;
  extras: { name: string; price: string }[];
  photo: string;
}

const text = (fils: number) => (fils % 100 ? (fils / 100).toFixed(2) : String(fils / 100));
/** 24, 24.5 and 24,50 are all prices. Nothing for everything else. */
export function fils(price: string): number | null {
  const found = /^\s*(\d{1,5})(?:[.,](\d{1,2}))?\s*$/.exec(price);
  return found ? Number(found[1]) * 100 + Number((found[2] ?? '').padEnd(2, '0')) : null;
}

export const draftOf = (dish: Dish | null, part: string): Draft => ({
  name: dish?.name ?? '',
  part: dish?.part ?? part,
  about: dish?.about ?? '',
  price: dish ? text(dish.price) : '',
  minutes: String(dish?.minutes ?? 10),
  extras: (dish?.extras ?? []).map(([name, price]) => ({ name, price: text(price) })),
  photo: dish ? (dish.photo ?? dish.id) : '',
});

/** What the server wants to have, or in words what is missing. */
export function typed({ name, part, about, price, minutes, extras, photo }: Draft) {
  const costs = fils(price);
  if (costs === null) return 'What does it cost? A number like 24 or 24.50 is enough.';
  const some = extras.filter((extra) => extra.name.trim() || extra.price.trim());
  const more = some.map((extra) => [extra.name, extra.price.trim() ? fils(extra.price) : 0] as const);
  const wrong = more.find(([, costs]) => costs === null);
  if (wrong) return `What does ${wrong[0].trim() || 'this extra'} cost? A number like 3 or 3.50 is enough.`;
  return { name, part, about, price: costs, minutes: Number(minutes.replace(',', '.')) || 0, extras: more, photo };
}

export async function save(account: Account, shop: number, d: number | null, draft: Draft): Promise<string> {
  const what = typed(draft);
  if (typeof what === 'string') return what;
  const path = d === null ? `shops/${shop}/dishes` : `shops/${shop}/dishes/${d}`;
  const said = await account.call(path, 'POST', what);
  return typeof said === 'string' ? said : '';
}
export async function drop(account: Account, shop: number, d: number): Promise<string> {
  const said = await account.call(`shops/${shop}/dishes/${d}`, 'DELETE');
  return typeof said === 'string' ? said : '';
}
/** The name under which the server keeps it, or in words why it does not. */
export async function upload(account: Account, file: Blob): Promise<{ photo: string } | string> {
  const sizes = await shrink(file);
  if (!sizes) return 'This file is not a photo that the browser can open.';
  const { small, big } = sizes;
  return account.call<{ photo: string }>(`photos?small=${small.size}`, 'POST', new Blob([small, big]));
}
