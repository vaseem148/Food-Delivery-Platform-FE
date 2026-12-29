import type { Plan } from '../city/plan.ts';
import { Link } from '../lib/link.svelte.ts';
import { allKeys, forget, shared, type Keys } from '../lib/shared.ts';
import type { ScreenView, Shop } from '../lib/types.ts';

export type Who = 'eat' | 'kitchen' | 'ride';
export const people: { who: Who; name: string }[] = [
  { who: 'eat', name: 'Customer' },
  { who: 'kitchen', name: 'Restaurant' },
  { who: 'ride', name: 'Rider' },
];

export class Staging {
  link = $state.raw<Link<ScreenView> | null>(null);
  plan = $state.raw<Plan | null>(null);
  menu = $state.raw<Shop[]>([]);
  keys = $state.raw<Required<Keys> | null>(null);
  trouble = $state('');
  auto = $state<Record<Who, boolean>>({ eat: true, kitchen: true, ride: true });
  cut = $state<Record<Who, boolean>>({ eat: false, kitchen: false, ride: false });
  /** The tower that somebody is choosing on the customer's phone. */
  look = $state.raw<{ door: number; floor: number } | null>(null);
  raw = $state(true);
  saysNo = $state(false);
  frames: Partial<Record<Who, HTMLIFrameElement>> = {};
  private coded = 0;

  view = $derived(this.link?.view ?? null);
  mine = $derived(this.view?.mine ?? null);

  async start() {
    addEventListener('message', this.hear);
    const [plan, { shops: menu }, keys] = await Promise.all([shared().plan, shared().menu, allKeys()]);
    if ('text' in keys) {
      this.trouble = keys.text;
      return;
    }
    [this.plan, this.menu, this.keys] = [plan, menu, keys];
    const link = new Link<ScreenView>('screen', keys.screen);
    link.onlost = this.lost;
    this.link = link;
  }

  private lost = () => {
    forget('eat', 'kitchen', 'ride', 'screen');
    location.reload();
  };
  private hear = (event: MessageEvent) => {
    if (event.origin !== location.origin || !event.data?.luqma) return;
    const who = people.find((one) => this.frames[one.who]?.contentWindow === event.source)?.who;
    switch (event.data.luqma) {
      case 'lost':
        this.lost();
        break;
      case 'here':
        if (!who) return;
        this.tell(who, { luqma: 'auto', on: this.auto[who] });
        this.tell(who, { luqma: 'cut', cut: this.cut[who] });
        break;
      case 'taken':
        if (who) this.auto[who] = false;
        break;
      case 'look':
        this.look = event.data.door === null ? null : { door: event.data.door, floor: event.data.floor };
        break;
    }
  };
  tell(who: Who, what: object) {
    this.frames[who]?.contentWindow?.postMessage(what, location.origin);
  }
  setAuto(who: Who, on: boolean) {
    this.auto[who] = on;
    this.tell(who, { luqma: 'auto', on });
  }
  setCut(who: Who, cut: boolean) {
    this.cut[who] = cut;
    this.tell(who, { luqma: 'cut', cut });
  }

  /** The tablet stands in the restaurant where the visitor has ordered. */
  follow() {
    const { mine, view, link } = this;
    if (!mine || !view || !link) return;
    if (mine.stage !== 'done' && mine.stage !== 'off' && mine.shop !== view.stand) void link.ask('stand', { shop: mine.shop });
    if (mine.stage === 'door' && this.coded !== mine.id) {
      this.coded = mine.id;
      // At the door the customer says the code out loud. No app ever sends it to the rider.
      const say = { luqma: 'code', order: mine.id, code: mine.code };
      setTimeout(() => this.tell('ride', say), 1800);
    }
  }
}
export const staging = new Staging();
