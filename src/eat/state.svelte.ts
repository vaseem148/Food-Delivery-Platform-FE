import type { Plan } from '../city/plan.ts';
import { Link } from '../lib/link.svelte.ts';
import { renew, settle } from '../lib/menu.ts';
import { embedded, forget, keyFor, read, shared, write } from '../lib/shared.ts';
import type { EatView, MyOrder, Shop, Track } from '../lib/types.ts';
import type { Account } from '../web/account.svelte.ts';
import { FIRST, pathOf, stepAt, type Page, type Step } from './paths.ts';

export interface Home {
  /** Its number on the map, which may be another one on the next map. The name stays. */
  door: number;
  tower: string;
  floor: number;
  flat: number;
  name: string;
}
export interface Wanted {
  dish: number;
  n: number;
  extras: number;
}

const kept = <T>(name: string, usual: T): T => {
  try {
    return { ...usual, ...(JSON.parse(read(name) ?? '{}') as T) };
  } catch {
    return usual;
  }
};

export class Eating {
  link = $state.raw<Link<EatView> | null>(null);
  /** Whose app this is on the website. In a practice city there are no accounts. */
  account = $state.raw<Account | null>(null);
  /** An account that has not said yet where the food should go. */
  homeless = $state(false);
  plan = $state.raw<Plan | null>(null);
  menu = $state.raw<Shop[]>([]);
  trouble = $state('');
  at = $state.raw(FIRST);
  /** Orders of other days, as far as they are known here. */
  private past = $state.raw<MyOrder[]>([]);
  /** The phones on the big screen share one history with it, so they remember their steps themselves. */
  private below: Step[] = [];
  private leaving = false;
  private landed: (() => void) | null = null;
  home = $state<Home>({ door: -1, tower: 'Cayan Tower', floor: 61, flat: 6104, name: 'Hana' });
  basket = $state<{ shop: number; lines: Wanted[]; note: string; tip: number }>({ shop: -1, lines: [], note: '', tip: 0 });
  sending = $state(false);

  page = $derived(this.at.page);
  shop = $derived(this.at.shop);
  dish = $derived(this.at.dish);

  view = $derived(this.link?.view ?? null);
  tower = $derived(this.plan?.doors[this.home.door] ?? null);
  orders = $derived.by(() => {
    const now = this.view?.orders ?? [];
    const known = new Set(now.map(({ id }) => id));
    return [...now, ...this.past.filter(({ id }) => !known.has(id))];
  });
  live = $derived(this.orders.filter(({ stage }) => stage !== 'done' && stage !== 'off'));
  running = $derived(this.live[0] ?? null);
  watched = $derived<MyOrder | null>(this.orders.find((order) => order.id === this.at.order) ?? this.orders[0] ?? null);
  pieces = $derived(this.basket.lines.reduce((sum, line) => sum + line.n, 0));
  food = $derived(
    this.basket.lines.reduce((sum, line) => sum + line.n * this.price(this.basket.shop, line.dish, line.extras), 0),
  );

  async start(account: Account | null = null) {
    const listed = account ? shared().shops : shared().menu;
    const [plan, { version, shops: menu }, key] = await Promise.all([shared().plan, listed, account?.tag ?? keyFor('eat')]);
    if (typeof key !== 'string') {
      this.trouble = key.text;
      return;
    }
    this.account = account;
    const usual = this.home;
    const at = (tower: string) => plan.doors.findIndex((one) => one.name === tower);
    this.home = kept(this.drawer('home'), usual);
    if (at(this.home.tower) < 0) this.home = usual;
    this.home = { ...this.home, door: at(this.home.tower) };
    this.basket = kept(this.drawer('basket'), this.basket);
    [this.plan, this.menu] = [plan, menu];
    settle(plan, menu);
    if (account) this.moveIn(account, plan);
    if (!embedded) {
      const before = history.state as Step | null;
      if (before?.page) this.at = before;
      else {
        this.at = account ? stepAt(location.pathname, menu) : FIRST;
        history.replaceState(this.at, '', this.path(this.at));
      }
      addEventListener('popstate', (event) => this.popped(event.state as Step | null));
    }
    const link = new Link<EatView>('eat', key, account ? 'order/live' : undefined, version);
    link.onmenu = (news) => settle(plan, (this.menu = renew(this.menu, news)));
    link.onlost = () => {
      if (account) return account.lost();
      forget('eat');
      if (embedded) parent.postMessage({ luqma: 'lost' }, location.origin);
      else location.reload();
    };
    link.onover = (order) => (this.past = [order as MyOrder, ...this.past.filter(({ id }) => id !== (order as MyOrder).id)]);
    this.link = link;
    if (account) {
      const past = await account.past<MyOrder>();
      // What was handed over in the meantime is newer than this answer.
      this.past = [...this.past, ...past.filter(({ id }) => !this.past.some((known) => known.id === id))];
    }
  }

  /** The server knows where somebody lives. What everybody shares is only changed in this browser. */
  private moveIn(account: Account, plan: Plan) {
    const { home, name, fixed } = account.me!;
    this.home.name = name;
    this.homeless = !home && !read(this.drawer('home'));
    if (!home || !plan.doors[home[0]] || (fixed && read(this.drawer('home')))) return;
    const [door, floor, flat] = home;
    this.home = { door, tower: plan.doors[door].name, floor, flat, name };
  }
  /** Each account has its own things in this browser. */
  private drawer = (what: string) => (this.account ? `luqma.${what}.${this.account.tag}` : `luqma.${what}`);

  /** Another door. */
  move(home: Home) {
    this.home = home;
    this.homeless = false;
    write(this.drawer('home'), JSON.stringify(home));
    void this.account?.change({ home: [home.door, home.floor, home.flat] });
    this.sayHome();
  }
  /** Tells the server which tower it is, because the arrival times depend on it. */
  sayHome() {
    this.link?.send({ home: [this.home.door, this.home.floor] });
  }
  keepBasket() {
    write(this.drawer('basket'), JSON.stringify(this.basket));
  }
  trackOf = (order: MyOrder): Track | null => this.link?.tracks[order.id] ?? null;
  /** The clock of the shared city is quick. A countdown there is in seconds of the person who reads it. */
  haste = $derived(this.account ? Math.max(1, this.link?.speed ?? 1) : 1);
  empty() {
    this.basket = { shop: -1, lines: [], note: '', tip: this.basket.tip };
    this.keepBasket();
  }

  price(shop: number, dish: number, extras: number): number {
    const known = this.menu[shop]?.dishes[dish];
    if (!known) return 0;
    return known.price + known.extras.reduce((sum, [, fils], i) => sum + ((extras >> i) & 1 ? fils : 0), 0);
  }

  /** On the website every step has an address. The apps keep theirs. */
  path = (step: Omit<Step, 'deep'>) => (this.account ? pathOf(step, this.menu) : undefined);

  go(page: Page, more: Partial<Step> = {}) {
    const next: Step = { ...this.at, dish: null, ...more, page, deep: this.at.deep + 1 };
    if (embedded) this.below.push(this.at);
    else history.pushState(next, '', this.path(next));
    this.at = next;
  }
  back() {
    if (embedded) this.at = this.below.pop() ?? FIRST;
    else if (!this.at.deep) {
      // Somebody has come in through a link: a dish belongs to a restaurant, and everything else to the first page.
      this.at = this.at.dish ? { ...this.at, dish: null } : FIRST;
      history.replaceState(this.at, '', this.path(this.at));
    } else if (!this.leaving) {
      this.leaving = true;
      history.back();
    }
  }
  /** All the way back, and from there on to another page when there is one to go to. */
  toHome(page?: Page, more?: Partial<Step>) {
    const land = () => {
      this.at = FIRST;
      if (page) this.go(page, more);
    };
    this.below = [];
    if (embedded || !this.at.deep) return land();
    this.landed = land;
    history.go(-this.at.deep);
  }
  private popped(step: Step | null) {
    const { landed } = this;
    this.leaving = false;
    this.landed = null;
    if (landed) landed();
    else this.at = step ?? FIRST;
  }

  add(shop: number, dish: number, extras: number, n: number) {
    const { basket } = this;
    // One rider goes to one kitchen.
    if (basket.shop !== shop) [basket.shop, basket.lines] = [shop, []];
    const same = basket.lines.find((line) => line.dish === dish && line.extras === extras);
    if (same) same.n = Math.min(9, same.n + n);
    else basket.lines.push({ dish, n, extras });
    this.keepBasket();
  }
  change(at: number, by: number) {
    const line = this.basket.lines[at];
    line.n = Math.min(9, line.n + by);
    if (line.n < 1) this.basket.lines.splice(at, 1);
    this.keepBasket();
  }

  async send(): Promise<string> {
    if (!this.link || this.sending) return '';
    const { basket, home } = this;
    this.sending = true;
    const lines = basket.lines.map((line) => [line.dish, line.n, line.extras]);
    const answer = await this.link.ask('order', {
      shop: basket.shop, lines, door: home.door, floor: home.floor, flat: home.flat, name: home.name, note: basket.note, tip: basket.tip,
    }); // prettier-ignore
    this.sending = false;
    if (!answer.ok) return answer.text ?? 'That did not work.';
    this.empty();
    this.toHome('track', { order: answer.order ?? null });
    return '';
  }
}
/** The same food once more, as a basket. */
export const again = (order: MyOrder): { shop: number; lines: Wanted[] } => ({
  shop: order.shop,
  lines: order.lines.filter(({ plate }) => plate !== 'gone').map(({ dish, n, extras }) => ({ dish, n, extras })),
});
export const eating = new Eating();
