import type { Plan } from '../city/plan.ts';
import { Way } from '../lib/follow.ts';
import { Link, listenToSky } from '../lib/link.svelte.ts';
import { renew, settle } from '../lib/menu.ts';
import { embedded, forget, keyFor, shared } from '../lib/shared.ts';
import type { Brought, Fix, RideView, Shop, Track } from '../lib/types.ts';
import type { Account } from '../web/account.svelte.ts';

const write = (books: Brought[] | null, ride: Brought): Brought[] => {
  const known = books?.findIndex(({ id }) => id === ride.id) ?? -1;
  return known < 0 ? [ride, ...(books ?? [])] : books!.with(known, ride);
};

export class Riding {
  link = $state.raw<Link<RideView> | null>(null);
  /** Whose phone this is on the website. */
  account = $state.raw<Account | null>(null);
  /** Every ride that is over, the newest first. */
  books = $state.raw<Brought[] | null>(null);
  plan = $state.raw<Plan | null>(null);
  menu = $state.raw<Shop[]>([]);
  trouble = $state('');
  /** Positions that could not be sent yet. */
  kept = $state(0);
  told = $state('');
  wrong = $state('');
  digits = $state('');
  /** The button that was pressed without a network. */
  pressed = $state('');
  now = $state(0);
  private fixes: Fix[] = [];
  /** Where the phone itself thinks it is, while nobody else can say. */
  private own = $state.raw<{ order: number; fix: Fix } | null>(null);

  view = $derived(this.link?.view ?? null);
  job = $derived(this.view?.job ?? null);
  offer = $derived(this.view?.offer ?? null);
  track = $derived.by<Track | null>(() => {
    const track = this.link?.track ?? null;
    if (!track || track.order !== this.job?.order) return null;
    if (this.link?.open || !this.own || this.own.order !== track.order) return track;
    const { fix } = this.own;
    const done = new Way(track.line).nearest([fix.x, fix.y]);
    return { ...track, seen: { ...track.seen, t: fix.t, done, v: fix.v, guess: false }, left: Math.max(0, track.long - done) };
  });

  async start(account: Account | null = null) {
    const listed = account ? shared().shops : shared().menu;
    const [plan, { version, shops: menu }, key] = await Promise.all([shared().plan, listed, account?.tag ?? keyFor('ride')]);
    if (typeof key !== 'string') {
      this.trouble = key.text;
      return;
    }
    [this.plan, this.menu, this.account] = [plan, menu, account];
    settle(plan, menu);
    const link = new Link<RideView>('ride', key, account ? 'rider/live' : undefined, version);
    link.onmenu = (news) => settle(plan, (this.menu = renew(this.menu, news)));
    link.onover = (ride) => (this.books = write(this.books, ride as Brought));
    link.onlost = () => {
      if (account) return account.lost();
      forget('ride');
      if (embedded) parent.postMessage({ luqma: 'lost' }, location.origin);
      else location.reload();
    };
    link.onfixed = (n) => {
      if (n > 5) this.say(`${n} saved positions sent`);
    };
    link.onhello = () => (this.now = link.now);
    this.link = link;
    listenToSky(key, (fixes) => this.hear(fixes), account ? 'rider/sky' : undefined);
    setInterval(() => {
      this.now = link.now;
      if (link.open && this.fixes.length) this.hear([]);
    }, 200);
    if (account) {
      const past = await account.past<Brought>();
      this.books = (this.books ?? []).reduceRight<Brought[]>(write, past);
    }
  }
  /** How long until then. In the shared city, whose clock is quick, it is in seconds of the person who reads it. */
  left = (until: number) => (until - this.now) / (this.account ? Math.max(1, this.link?.speed ?? 1) : 1);

  private hear(fixes: Fix[]) {
    this.fixes.push(...fixes);
    const { link, job } = this;
    if (!link || !this.fixes.length) return;
    if (!link.open) {
      if (job) this.own = { order: job.order, fix: this.fixes.at(-1)! };
      if (this.fixes.length > 1800) this.fixes.splice(0, this.fixes.length - 1800);
      this.kept = this.fixes.length;
      return;
    }
    // Many at once after a tunnel, and in the order in which they were taken.
    for (let i = 0; i < this.fixes.length; i += 500) link.fixes(this.fixes.slice(i, i + 500));
    [this.fixes, this.kept] = [[], 0];
  }

  say(text: string) {
    this.told = text;
    setTimeout(() => {
      if (this.told === text) this.told = '';
    }, 4000);
  }

  async act(what: string, args: Record<string, unknown> = {}): Promise<boolean> {
    if (this.pressed === what) return false;
    this.pressed = what;
    const answer = await this.link!.ask(what, args);
    this.pressed = '';
    this.wrong = answer.ok ? '' : (answer.text ?? 'That did not work.');
    return answer.ok;
  }

  async type(digit: string) {
    if (digit === 'back') {
      this.digits = this.digits.slice(0, -1);
      return;
    }
    if (this.digits.length >= 4 || !this.job) return;
    this.digits += digit;
    this.wrong = '';
    if (this.digits.length < 4) return;
    await this.act('hand', { order: this.job.order, code: Number(this.digits) });
    this.digits = '';
  }
}
export const riding = new Riding();
