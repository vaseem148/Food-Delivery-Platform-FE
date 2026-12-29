import type { Fact, MyOrder, Shop, Track } from '../lib/types.ts';
import { factName } from '../lib/types.ts';

/** What is happening now, for the person who is hungry. */
export function sentence(order: MyOrder, shop: string, track: Track | null): { title: string; more: string } {
  const rider = order.rider ?? 'The rider';
  // When the bag changes hands, the last word may still be about the way to the kitchen.
  const known = track?.order === order.id && track.to_door ? track : null;
  switch (order.stage) {
    case 'placed':
      return { title: `Waiting for ${shop} to say yes`, more: 'You can still take the order back.' };
    case 'cooking':
      return {
        title: `${shop} is cooking`,
        more: order.rider
          ? `${rider} brings it and is on the way to the kitchen.`
          : 'We look for a rider when it is nearly done.',
      };
    case 'ready': {
      const there = order.log.some(([, fact]) => fact === 'rider_there');
      return {
        title: 'Packed and ready',
        more: !order.rider
          ? 'We are asking the riders who are close.'
          : there
            ? `${rider} is at the counter.`
            : `${rider} is on the way to the kitchen.`,
      };
    }
    case 'riding':
      if (known?.seen.guess)
        return {
          title: `${rider} is on the way`,
          more: `The phone of ${rider} has no network just now. This is where your food should be.`,
        };
      return {
        title: `${rider} is on the way`,
        more: known ? `${Math.max(50, Math.round(known.left / 50) * 50)} m to your tower.` : '',
      };
    case 'climbing':
      return {
        title: `${rider} is in your tower`,
        more: known?.floor ? `Passing floor ${Math.max(1, Math.round(known.floor))} of ${order.floor}.` : 'Waiting for the lift.',
      };
    case 'door':
      return { title: `${rider} is at your door`, more: 'Say the four digits. Then the food is yours.' };
    case 'done':
      return { title: 'Enjoy your meal', more: '' };
    case 'off':
      return {
        title: 'This order is closed',
        more: {
          customer: 'You took it back. Nothing was charged.',
          kitchen: `${shop} cannot cook it now. Nothing was charged.`,
          silence: `${shop} did not answer in time. Nothing was charged.`,
          empty: 'Every dish was sold out. Nothing was charged.',
        }[order.off ?? 'customer'],
      };
  }
}

/** One line of the order's story. */
export function told(fact: Fact, order: MyOrder, shop: Shop): string {
  const dish = (i: number) => shop.dishes[order.lines[i].dish].name;
  if (typeof fact === 'object') {
    if ('accepted' in fact) return `${shop.name} said yes: ${fact.accepted.minutes} minutes`;
    if ('missing' in fact) return 'A dish was sold out';
    if ('swapped' in fact) return `You took ${dish(fact.swapped.line)} instead`;
    if ('dropped' in fact) return `${dish(fact.dropped.line)} was left out`;
    if ('late' in fact) return `The kitchen needs ${fact.late.minutes} more minutes`;
    if ('rider' in fact) return `${order.rider} took the ride`;
    return 'off' in fact ? 'Closed' : '';
  }
  return {
    placed: 'You ordered',
    rider_there: `${order.rider} is at the counter`,
    ready: 'Packed and ready',
    picked: `${order.rider} has the food`,
    tower: `${order.rider} is in your tower`,
    door: `${order.rider} is at your door`,
    done: 'Handed over',
  }[factName(fact) as Exclude<Fact, object>];
}
