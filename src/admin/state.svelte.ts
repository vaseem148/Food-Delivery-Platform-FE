import type { Plan } from '../city/plan.ts';
import { Link } from '../lib/link.svelte.ts';
import { renew, settle } from '../lib/menu.ts';
import { shared } from '../lib/shared.ts';
import type { Entry, OfficeView, Shop } from '../lib/types.ts';
import type { Account } from '../web/account.svelte.ts';

/** What a restaurant signs in with for the first time. */
export interface Key {
  n: number;
  id: string;
  password: string;
}

export class Office {
  link = $state.raw<Link<OfficeView> | null>(null);
  account = $state.raw<Account | null>(null);
  plan = $state.raw<Plan | null>(null);
  menu = $state.raw<Shop[]>([]);
  /** What is written down about every restaurant. Nothing until the server has sent it. */
  entries = $state.raw<Entry[] | null>(null);
  /** The time here when that was said, in seconds. */
  asked = $state(0);
  /** A first password that has just been made. The server tells it once. */
  key = $state.raw<Key | null>(null);
  now = $state(0);

  view = $derived(this.link?.view ?? null);

  async start(account: Account) {
    this.account = account;
    const [plan, { version, shops }] = await Promise.all([shared().plan, shared().shops]);
    [this.plan, this.menu] = [plan, shops];
    settle(plan, shops);
    const link = new Link<OfficeView>('office', account.tag, 'admin/live', version);
    link.onmenu = (news) => {
      settle(plan, (this.menu = renew(this.menu, news)));
      void this.load();
    };
    link.onlost = account.lost;
    this.link = link;
    link.onhello = () => (this.now = link.now);
    setInterval(link.onhello, 250);
    while (!(await this.load())) await new Promise((done) => setTimeout(done, 1500));
  }

  async load(): Promise<boolean> {
    const said = await this.account!.call<{ shops: Entry[]; now: number }>('shops');
    if (typeof said === 'string') return false;
    [this.entries, this.asked] = [said.shops, said.now];
    return true;
  }
  /** Asks the desk for something. In words what is wrong, or nothing. */
  async tell<T>(path: string, body?: unknown): Promise<T | string> {
    const said = await this.account!.call<T>(path, 'POST', body);
    if (typeof said !== 'string') await this.load();
    return said;
  }
}
export const office = new Office();
