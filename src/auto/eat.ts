import type { Eating } from '../eat/state.svelte.ts';
import { missing } from '../lib/types.ts';
import { Hand, wait } from './hand.ts';

/** What somebody eats on different evenings: restaurant, dishes, tower, floor, tip. */
const evenings: [string, string[], string, number, number][] = [
  ['smash', ['cheeseburger', 'fries'], 'Cayan Tower', 61, 500],
  ['nami', ['nigiri', 'gyoza'], 'Ocean Heights', 72, 300],
  ['dosa', ['dosa', 'filtercoffee'], 'Lake Terrace', 33, 500],
  ['zeitoun', ['tawook', 'hummus'], 'DAMAC Heights', 79, 1000],
  ['forno', ['margherita', 'tiramisu'], 'Le Reve Tower', 44, 500],
  ['bangkok', ['padthai', 'mangorice'], '23 Marina', 81, 300],
];

export function begin(app: Eating) {
  let evening = 0;
  let finished = 0;
  let begun = 0;
  const hand = new Hand(
    (cut) => app.link?.setCut(cut),
    (said) => {
      if (said.luqma !== 'again') return;
      [evening, finished] = [0, 0];
      begun++;
      app.empty();
      app.toHome();
    },
  );
  /** Waits, but not into another evening. */
  const rest = async (ms: number) => {
    for (const now = begun; ms > 0 && begun === now; ms -= 200) await wait(200);
  };

  void hand.live(async () => {
    if (!app.view || !app.plan || !app.menu.length) return;
    const order = app.running;
    if (order) {
      if (app.page !== 'track') app.toHome('track', { order: order.id });
      const asked = order.lines.some((line) => missing(line.plate));
      if (asked) {
        await wait(2600);
        if (!(await hand.tap('swap'))) await hand.tap('drop');
        await wait(1200);
      }
      return;
    }
    const last = app.orders[0];
    if (app.page === 'track' && last && last.id !== finished) {
      finished = last.id;
      if (last.stage === 'done') {
        await rest(3200);
        await hand.tap('star:5');
        await rest(8000);
      } else await rest(5000);
      if (hand.on && !app.running) app.toHome();
      return;
    }
    const [id, dishes, tower, floor, tip] = evenings[evening % evenings.length];
    const shop = Math.max(
      0,
      app.menu.findIndex((one) => one.id === id),
    );
    const door = app.plan.doors.findIndex((one) => one.name === tower);
    if (app.page !== 'home') app.toHome();
    await wait(1500);

    if (door >= 0 && app.home.door !== door) {
      if (!(await hand.tap('door'))) return;
      await wait(600);
      const field = document.querySelector<HTMLInputElement>('input[type="search"]');
      for (let n = 1; field && hand.on && n <= tower.length; n++) {
        field.value = tower.slice(0, n);
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await wait(55);
      }
      await wait(350);
      if (!(await hand.tap(`tower:${door}`))) return;
      await wait(500);
      await hand.slide('facade', (floor - 0.5) / app.plan.doors[door].floors);
      await wait(700);
      if (!(await hand.tap('here'))) return;
      await wait(900);
    }

    for (const [i, name] of dishes.entries()) {
      const dish = app.menu[shop].dishes.findIndex((one) => one.id === name);
      if (dish < 0 || app.view.shops[shop].sold.includes(dish)) continue;
      if (app.basket.shop === shop && app.basket.lines.some((line) => line.dish === dish)) continue;
      if (!(await hand.tap(`dish:${shop}:${dish}`))) return;
      await wait(1100);
      if (i === 0 && (await hand.tap('extra:0', 300))) await wait(450);
      if (!(await hand.tap('add'))) return;
      await wait(750);
    }
    if (!(await hand.tap('basket'))) return;
    await wait(1100);
    if (await hand.tap(`tip:${tip}`)) await wait(650);
    if (!(await hand.tap('order'))) return;
    evening++;
    await wait(1500);
  });
}
