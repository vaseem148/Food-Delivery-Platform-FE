import type { Riding } from '../ride/state.svelte.ts';
import { Hand, wait } from './hand.ts';

export function begin(app: Riding) {
  let told: { order: number; code: number } | null = null;
  let no = false;
  const hand = new Hand(
    (cut) => app.link?.setCut(cut),
    (said) => {
      if (said.luqma === 'code') told = { order: said.order!, code: said.code! };
      if (said.luqma === 'pass') no = true;
    },
  );

  void hand.live(async () => {
    const { view, job, offer } = app;
    if (!view) return;
    if (offer && !job) {
      // Forty seconds of the city are two of ours when it runs twenty times as fast.
      const left = (offer.until - app.link!.now) / app.link!.speed;
      await wait(Math.min(no ? 900 : 1700, left * 0.3));
      await hand.tap(no ? 'pass' : 'take', Math.min(420, left * 0.2));
      no = false;
      await wait(600);
    } else if (job?.stage === 'ready' && job.there) {
      await wait(1200);
      await hand.tap('picked');
      await wait(600);
    } else if (job?.stage === 'door' && told?.order === job.order) {
      await wait(900);
      for (const digit of String(told.code)) {
        if (!(await hand.tap(`key:${digit}`, 210))) return;
        await wait(60);
      }
      told = null;
      await wait(800);
    }
  });
}
