// Where somebody is in the customer's app, and on the website the address of it.
import type { Shop } from '../lib/types.ts';

export type Page = 'home' | 'shop' | 'basket' | 'track' | 'door' | 'past' | 'account';
/** The browser keeps one of these for every step, so that its own button works, and a reload. */
export interface Step {
  page: Page;
  shop: number;
  /** The dish whose sheet is open. */
  dish: { shop: number; dish: number } | null;
  order: number | null;
  /** So many steps from the first page. */
  deep: number;
}
export const FIRST: Step = { page: 'home', shop: 0, dish: null, order: null, deep: 0 };

/** /order/dosa/podi-idli can be sent to somebody else. */
export function pathOf({ page, shop, dish, order }: Omit<Step, 'deep'>, menu: Shop[]): string {
  switch (page) {
    case 'home':
      return '/order';
    case 'shop':
      return ['/order', menu[shop].id, ...(dish ? [menu[dish.shop].dishes[dish.dish].id] : [])].join('/');
    case 'past':
      return '/order/orders';
    case 'track':
      return order === null ? '/order/orders' : `/order/orders/${order}`;
    default:
      return `/order/${page}`;
  }
}

export function stepAt(path: string, menu: Shop[]): Step {
  const [name, more] = path.split('/').slice(2).filter(Boolean);
  if (name === 'basket' || name === 'door' || name === 'account') return { ...FIRST, page: name };
  if (name === 'orders') {
    const order = /^\d{1,9}$/.test(more ?? '') ? Number(more) : null;
    return { ...FIRST, page: order === null ? 'past' : 'track', order };
  }
  const shop = menu.findIndex(({ id }) => id === name);
  if (shop < 0) return FIRST;
  const dish = menu[shop].dishes.findIndex(({ id, gone }) => id === more && !gone);
  return { ...FIRST, page: 'shop', shop, dish: dish < 0 ? null : { shop, dish } };
}
