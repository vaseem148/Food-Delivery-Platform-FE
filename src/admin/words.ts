// What the admin reads about orders and restaurants.
import type { Desk, Entry, Fact, Out, Running, Shop } from '../lib/types.ts';
import { factName } from '../lib/types.ts';
import { clock } from '../lib/words.ts';

const MINUTE = 60_000;

/** Minutes until the customer was promised to have it. Below nothing it is late, and without an answer there is no promise. */
export const left = ({ promise }: Pick<Running, 'promise'>, now: number): number | null =>
  promise && (promise[1] >= now ? Math.ceil((promise[1] - now) / MINUTE) : Math.floor((promise[1] - now) / MINUTE));
export const isLate = (order: Pick<Running, 'promise'>, now: number): boolean => (left(order, now) ?? 0) < 0;

/** Who needs a look first. A kitchen that has not answered yet comes when somebody else would be nearly late. */
export const urgent = (orders: Running[]): Running[] => {
  const due = ({ promise, placed }: Running) => promise?.[1] ?? placed + 30 * MINUTE;
  return orders.toSorted((a, b) => due(a) - due(b));
};

/** What is happening with it now. */
export function doing({ stage, plan, log }: Running, rider: string, now: number): string {
  switch (stage) {
    case 'placed':
      return 'The kitchen has not answered yet';
    case 'cooking':
      if (!plan) return 'Cooking';
      return plan > now - MINUTE ? `Cooking, packed at ${clock(plan)}` : `Still cooking, the kitchen had said ${clock(plan)}`;
    case 'ready':
      if (!rider) return 'Packed, and no rider yet';
      return log.some(([, fact]) => fact === 'rider_there')
        ? `${rider} is at the counter`
        : `Packed, ${rider} is on the way there`;
    case 'riding':
      return `${rider} has it on the scooter`;
    case 'climbing':
      return `${rider} is in the lift`;
    case 'door':
      return `${rider} is at the door`;
    default:
      return '';
  }
}

/** One line of what has happened. */
export function happened(
  fact: Fact,
  order: Pick<Running, 'lines'>,
  shop: Shop,
  rider: (n: number) => string,
  now: string,
): string {
  const dish = (i: number) => shop.dishes[order.lines[i]?.dish]?.name ?? 'A dish';
  if (typeof fact === 'object') {
    if ('accepted' in fact) return `The kitchen said ${fact.accepted.minutes} minutes`;
    if ('missing' in fact) return `${dish(fact.missing.line)} was sold out`;
    if ('swapped' in fact) return `${dish(fact.swapped.line)} instead`;
    if ('dropped' in fact) return `${dish(fact.dropped.line)} left out`;
    if ('late' in fact) return `The kitchen needs ${fact.late.minutes} minutes more`;
    if ('passed' in fact) return `${rider(fact.passed.rider)} said no`;
    if ('rider' in fact) return `${rider(fact.rider.rider)} takes it`;
    return 'Called off';
  }
  const said: Record<string, string> = {
    placed: 'Ordered',
    rider_there: `${now} is at the counter`,
    ready: 'Packed',
    picked: `${now} has the bag`,
    tower: `${now} is in the tower`,
    door: `${now} is at the door`,
    done: 'Handed over',
  };
  return said[factName(fact)] ?? '';
}

/** What a rider does, with the order that they have. */
export function busy(
  rider: Out,
  order: Running | undefined,
  tower: (door: number) => string,
  shop: (n: number) => string,
): string {
  if (!rider.online) return 'Off for today';
  if (!order) return 'Waits for an order';
  if (['riding', 'climbing', 'door'].includes(order.stage)) return `To ${tower(order.door)}, floor ${order.floor}`;
  return `To the counter of ${shop(order.shop)}`;
}

export type Mood = 'good' | 'quiet' | 'stop';
/** Whether a restaurant sells, and when not, whose decision that is. */
export function mood({ shop }: Entry, desk: Desk | undefined): { text: string; mood: Mood } {
  if (shop.off) return { text: 'Off the list', mood: 'stop' };
  if (!shop.dishes.some(({ gone }) => !gone)) return { text: 'No menu yet', mood: 'quiet' };
  return desk && !desk.open ? { text: 'Closed by itself', mood: 'quiet' } : { text: 'Taking orders', mood: 'good' };
}
/** When somebody of the restaurant was here. Both times are in seconds. */
export function lastHere({ account }: Entry, desk: Desk | undefined, now: number): string {
  if (!account) return 'No account';
  if (account.fresh) return 'Never signed in';
  if (desk?.here) return 'At the screen now';
  const days = Math.floor(now / 86_400) - Math.floor((account.seen ?? 0) / 86_400);
  if (!account.seen || days > 400) return 'Not here yet';
  return days < 1 ? 'Here today' : days < 2 ? 'Here yesterday' : `Here ${days} days ago`;
}

/** "Zaatar & Oil" becomes zaatar-oil. */
export const idOf = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f']/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 30)
    .replace(/^-+|-+$/g, '');

/** What the restaurant is sent. */
export const letter = (name: string, id: string, password: string, address: string): string =>
  `Welcome to Luqma, ${name}.

Your restaurant: ${address}
ID: ${id}
First password: ${password}

Sign in with them and choose a password of your own. Then put your dishes on the menu. Customers find you as soon as the first one is there.`;
