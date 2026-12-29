// The line to the server. It may break at any moment: what was asked for is asked again, with the same id, until there is
// an answer, and the server does it once.
import { tick } from 'svelte';
import type { News } from './menu.ts';
import type { Fix, Pace, Role, Track, Trip, Wire } from './types.ts';

export interface Answer {
  ok: boolean;
  text?: string;
  order?: number;
}
type Command = { id: string; do: string } & Record<string, unknown>;
type Wish = { pace?: Pace; bad?: boolean; again?: true };

const address = (path: string) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/${path}`;

export class Link<V> {
  view = $state.raw<V | null>(null);
  /** Whether the server hears us. */
  open = $state(false);
  /** Pretends that the phone has no network. */
  cut = $state(false);
  speed = $state(1);
  pace = $state.raw<Pace>('story');
  bad = $state(false);
  /** Where the food is: the latest word, and the latest about every order. */
  track = $state.raw<Track | null>(null);
  tracks = $state.raw<Record<number, Track>>({});
  wires = $state.raw<Wire[]>([]);
  /** Commands that nobody has answered yet. */
  waiting = $state(0);
  /** Nothing has come yet, although it should have. */
  late = $state(false);
  trips = new Map<number, Trip>();
  /** The key opens nothing any more. */
  onlost: () => void = () => {};
  onfixed: (n: number) => void = () => {};
  /** An order has gone into the books. */
  onover: (order: unknown) => void = () => {};
  /** The server has said what time it is, before it shows anything. */
  onhello: () => void = () => {};
  /** A restaurant has changed. This is always said before anything that depends on it. */
  onmenu: (news: News) => void = () => {};

  readonly key: string;
  readonly role: Role;
  private readonly path: string;
  /** Which menu this page knows. The server sends another one when there is one. */
  private version: string;
  private socket: WebSocket | null = null;
  private asked = new Map<string, { command: Command; done: (answer: Answer) => void }>();
  private wishes: Wish[] = [];
  private base = { city: 0, here: 0 };
  private heard = 0;
  private tries = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly watch: ReturnType<typeof setInterval>;
  private readonly drawer: string;

  /** On a website the cookie says who this is. Then the key is only a name for the drawer. */
  constructor(role: Role, key: string, path = 'live', version = '') {
    [this.role, this.key, this.path, this.drawer] = [role, key, path, `luqma.asked.${key}`];
    this.version = version;
    for (const command of this.saved()) this.asked.set(command.id, { command, done: () => {} });
    this.waiting = this.asked.size;
    setTimeout(() => (this.late = true), 2500);
    this.connect();
    addEventListener('online', this.now_);
    // The clock ticks every two seconds. When it does not, the line is dead, whatever the browser says.
    this.watch = setInterval(() => {
      if (this.open && performance.now() - this.heard > 7000) this.drop();
    }, 1000);
  }

  private now_ = () => {
    if (!this.socket) this.connect();
  };

  private saved(): Command[] {
    try {
      return JSON.parse(localStorage.getItem(this.drawer) ?? '[]') as Command[];
    } catch {
      return [];
    }
  }
  private save() {
    this.waiting = this.asked.size;
    const all = [...this.asked.values()].map(({ command }) => command);
    try {
      if (all.length) localStorage.setItem(this.drawer, JSON.stringify(all));
      else localStorage.removeItem(this.drawer);
    } catch {
      // A browser that keeps nothing: then it only lives as long as the page.
    }
  }

  private connect() {
    clearTimeout(this.timer);
    if (this.cut || this.socket) return;
    const socket = new WebSocket(address(this.version ? `${this.path}?menu=${this.version}` : this.path));
    this.socket = socket;
    socket.onopen = () => {
      if (this.path === 'live') socket.send(JSON.stringify({ key: this.key }));
      for (const { command } of this.asked.values()) socket.send(JSON.stringify(command));
    };
    socket.onmessage = (event) => this.hear(JSON.parse(event.data as string));
    socket.onclose = (event) => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.open = false;
      if (event.code === 4004) return this.onlost();
      this.tries++;
      this.timer = setTimeout(() => this.connect(), Math.min(4000, 200 * 1.8 ** this.tries) * (0.7 + Math.random() * 0.6));
    };
  }
  private drop() {
    const socket = this.socket;
    this.socket = null;
    this.open = false;
    socket?.close();
    this.connect();
  }

  /** Pulls the plug, or puts it back. */
  setCut(cut: boolean) {
    if (cut === this.cut) return;
    this.cut = cut;
    this.tries = 0;
    this.drop();
  }

  close() {
    clearTimeout(this.timer);
    clearInterval(this.watch);
    removeEventListener('online', this.now_);
    const socket = this.socket;
    this.socket = null;
    socket?.close();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private hear(m: any) {
    this.heard = performance.now();
    switch (m.k) {
      case 'hello':
        this.tries = 0;
        this.open = true;
        [this.pace, this.bad] = [m.pace, m.bad];
        this.set(m.now, m.speed);
        this.onhello();
        for (const wish of this.wishes.splice(0)) this.wish(wish);
        break;
      case 'clock':
        this.set(m.now, m.speed);
        break;
      case 'view':
        this.set(m.now, m.speed);
        this.view = m.view;
        void this.painted(m.n);
        break;
      case 'track': {
        const known = this.tracks[m.order];
        this.set(m.now, m.speed);
        if (!m.line && (known?.to_door !== m.to_door || known?.version !== m.version)) break;
        const track: Track = { ...m, line: m.line ?? known.line };
        this.track = track;
        this.tracks = Object.fromEntries([...Object.entries({ ...this.tracks, [track.order]: track })].slice(-8));
        break;
      }
      case 'trips':
        for (const trip of m.trips as Trip[]) this.trips.set(trip.rider, trip);
        break;
      case 'wire':
        this.wires = m.wires;
        break;
      case 'menu':
        this.version = m.version;
        this.onmenu(m);
        break;
      case 'fixed':
        this.onfixed(m.n);
        break;
      case 'over':
        this.onover(m.order);
        break;
      case 'answer': {
        const asked = this.asked.get(m.id);
        this.asked.delete(m.id);
        this.save();
        asked?.done(m);
        break;
      }
    }
  }

  /** Tells the server when something new can really be seen, so that the time until then can be measured. */
  private async painted(n: number) {
    if (!n) return;
    await tick();
    requestAnimationFrame(() => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => this.send({ shown: n });
      channel.port2.postMessage(0);
    });
  }

  private set(city: number, speed: number) {
    const here = performance.now();
    const guess = this.now;
    // A message that was on the way for a moment longer must not turn the clock back.
    const late = guess - city;
    this.base = { city: speed === this.speed && late > 0 && late < 400 * speed ? guess - late * 0.2 : city, here };
    if (speed !== this.speed) this.speed = speed;
  }
  /** What time it is in the city, in milliseconds. 0 as long as nobody has told us. */
  get now(): number {
    if (!this.base.here) return 0;
    // Without a network the evening goes on all the same.
    const gone = performance.now() - this.base.here;
    return this.base.city + (this.open ? Math.min(gone, 4000) : gone) * this.speed;
  }

  send(message: unknown) {
    if (this.socket?.readyState === WebSocket.OPEN && this.open) this.socket.send(JSON.stringify(message));
  }
  /** What the big screen wants of the evening. Without a line it waits for one. */
  wish(wish: Wish) {
    if (wish.pace) this.pace = wish.pace;
    if (wish.bad !== undefined) this.bad = wish.bad;
    if (this.open) this.send(wish);
    else this.wishes.push(wish);
  }
  fixes(fixes: Fix[]) {
    this.send({ fixes });
  }

  /** Asks for something. The answer may take as long as the network does. */
  ask(what: string, args: Record<string, unknown> = {}): Promise<Answer> {
    const command: Command = { id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, do: what, ...args };
    return new Promise((done) => {
      this.asked.set(command.id, { command, done });
      this.save();
      if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(command));
    });
  }
}

/** The satellites. They have nothing to do with the network, so this line stays when the other one is cut. */
export function listenToSky(key: string, hear: (fixes: Fix[]) => void, path = 'sky'): () => void {
  let socket: WebSocket | null = null;
  let over = false;
  const connect = () => {
    if (over) return;
    socket = new WebSocket(address(path));
    socket.onopen = () => path === 'sky' && socket?.send(JSON.stringify({ key }));
    socket.onmessage = (event) => hear((JSON.parse(event.data as string) as { fixes: Fix[] }).fixes);
    socket.onclose = () => setTimeout(connect, 1200);
  };
  connect();
  return () => {
    over = true;
    socket?.close();
  };
}
