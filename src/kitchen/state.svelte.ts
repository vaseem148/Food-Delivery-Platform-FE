import { Link } from '../lib/link.svelte.ts';
import { renew } from '../lib/menu.ts';
import { isQuiet, keepQuiet, ring } from '../lib/ring.ts';
import { embedded, forget, keyFor, shared } from '../lib/shared.ts';
import type { KitchenView, Shop, Sold, Ticket } from '../lib/types.ts';
import type { Account } from '../web/account.svelte.ts';

export type Column = 'placed' | 'cooking' | 'ready';

/** A row that is there already gets a new text: somebody has given stars. */
const write = (books: Sold[] | null, order: Sold): Sold[] => {
  const known = books?.findIndex(({ id }) => id === order.id) ?? -1;
  return known < 0 ? [order, ...(books ?? [])] : books!.with(known, order);
};

export class Cooking {
  link = $state.raw<Link<KitchenView> | null>(null);
  /** The restaurant's account on the website. The tablet of a practice city belongs to nobody. */
  account = $state.raw<Account | null>(null);
  /** Everything that is over. Nothing until the server has sent it. */
  books = $state.raw<Sold[] | null>(null);
  menu = $state.raw<Shop[]>([]);
  trouble = $state('');
  column = $state<Column>('placed');
  /** The page with the menu, where dishes are switched off. */
  selling = $state(false);
  /** The dish of a ticket that somebody has tapped. */
  touched = $state<{ order: number; line: number } | null>(null);
  minutes = $state<Record<number, number>>({});
  wrong = $state('');
  now = $state(0);
  quiet = $state(isQuiet());

  view = $derived(this.link?.view ?? null);
  shop = $derived(this.view ? this.menu[this.view.shop] : null);

  async start(account: Account | null = null) {
    const listed = account ? shared().shops : shared().menu;
    const [{ version, shops }, key] = await Promise.all([listed, account?.tag ?? keyFor('kitchen')]);
    if (typeof key !== 'string') {
      this.trouble = key.text;
      return;
    }
    [this.menu, this.account] = [shops, account];
    const link = new Link<KitchenView>('kitchen', key, account ? 'restaurant/live' : undefined, version);
    link.onmenu = (news) => (this.menu = renew(this.menu, news));
    link.onover = (order) => (this.books = write(this.books, order as Sold));
    link.onlost = () => {
      if (account) return account.lost();
      forget('kitchen');
      if (embedded) parent.postMessage({ luqma: 'lost' }, location.origin);
      else location.reload();
    };
    this.link = link;
    link.onhello = () => (this.now = link.now);
    setInterval(link.onhello, 200);
    if (account) {
      const past = await account.past<Sold>();
      // What was finished in the meantime is newer than this answer.
      this.books = (this.books ?? []).reduceRight<Sold[]>(write, past);
    }
  }
  /** How long until then. In the shared city, whose clock is quick, it is in seconds of the person who reads it. */
  left = (until: number) => (until - this.now) / (this.account ? Math.max(1, this.link?.speed ?? 1) : 1);

  of(column: Column): Ticket[] {
    return this.view?.tickets.filter((ticket) => ticket.stage === column) ?? [];
  }
  ring() {
    if (!this.quiet) ring([784, 1047]);
  }
  hush() {
    this.quiet = !this.quiet;
    keepQuiet(this.quiet);
    if (!this.of('placed').length) this.ring();
  }
  async act(what: string, args: Record<string, unknown>): Promise<boolean> {
    const answer = await this.link!.ask(what, args);
    this.wrong = answer.ok ? '' : (answer.text ?? 'That did not work.');
    if (this.wrong) setTimeout(() => (this.wrong = ''), 5000);
    return answer.ok;
  }
}
export const cooking = new Cooking();
