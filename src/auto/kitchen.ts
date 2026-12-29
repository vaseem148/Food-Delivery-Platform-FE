import type { Cooking } from '../kitchen/state.svelte.ts';
import { missing } from '../lib/types.ts';
import { Hand, wait } from './hand.ts';

export function begin(app: Cooking) {
  const hand = new Hand((cut) => app.link?.setCut(cut));
  const first = <T extends { mine: boolean }>(list: T[]) => [...list].sort((a, b) => Number(b.mine) - Number(a.mine))[0];

  void hand.live(async () => {
    if (!app.view) return;
    if (app.selling) app.selling = false;
    const show = async (column: 'placed' | 'cooking' | 'ready') => {
      if (app.column === column || !document.querySelector('.tabs')?.checkVisibility()) return;
      await hand.tap(`tab:${column}`, 260);
      await wait(380);
    };
    const placed = first(app.of('placed'));
    if (placed) {
      await show('placed');
      await wait(placed.mine ? 1300 : 300);
      await hand.tap(`accept:${placed.id}`);
      await wait(700);
      return;
    }
    const cooked = first(
      app
        .of('cooking')
        .filter((ticket) => ticket.lines.every((line, i) => !missing(line.plate) && (line.plate === 'gone' || ticket.done[i]))),
    );
    if (cooked) {
      await show('cooking');
      await wait(cooked.mine ? 900 : 200);
      await hand.tap(`ready:${cooked.id}`);
      await wait(700);
      return;
    }
    const mine = app.view.tickets.find((ticket) => ticket.mine);
    if (mine && (mine.stage === 'cooking' || mine.stage === 'ready')) await show(mine.stage);
    else if (!mine && !app.of(app.column).length) await show(app.of('cooking').length ? 'cooking' : 'placed');
  });
}
