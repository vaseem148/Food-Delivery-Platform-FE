// The line to the server, with a server that is played here and hangs up when it likes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Link, type Answer } from '../src/lib/link.svelte.ts';
import { Account } from '../src/web/account.svelte.ts';

class FakeSocket {
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  static get last() {
    return FakeSocket.all.at(-1)!;
  }
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen = () => {};
  onmessage: (event: { data: string }) => void = () => {};
  onclose: (event: { code: number }) => void = () => {};
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  close() {
    this.hangUp(1000);
  }
  // What the server does:
  pickUp(now = 60_000, speed = 1) {
    this.readyState = 1;
    this.onopen();
    this.say({ k: 'hello', now, speed, pace: 'story', bad: false });
  }
  say(message: object) {
    this.onmessage({ data: JSON.stringify(message) });
  }
  hangUp(code = 1006) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose({ code });
  }
}

const drawer = new Map<string, string>();
let link: Link<unknown>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  FakeSocket.all = [];
  drawer.clear();
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('location', { protocol: 'https:', host: 'luqma.test' });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('removeEventListener', () => {});
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => drawer.get(name) ?? null,
    setItem: (name: string, value: string) => void drawer.set(name, value),
    removeItem: (name: string) => void drawer.delete(name),
  });
  // Every page has been open for a moment before it calls.
  vi.advanceTimersByTime(100);
  link = new Link('eat', 'abc');
});
afterEach(() => {
  link.close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the line', () => {
  it('begins with the key, on the safe port when the page is safe', () => {
    FakeSocket.last.pickUp();
    expect(FakeSocket.last.url).toBe('wss://luqma.test/api/live');
    expect(FakeSocket.last.sent[0]).toEqual({ key: 'abc' });
    expect(link.open).toBe(true);
  });

  it('asks again with the same id when it broke before the answer', async () => {
    FakeSocket.last.pickUp();
    const answers: Answer[] = [];
    void link.ask('order', { shop: 3 }).then((answer) => answers.push(answer));
    const [, first] = FakeSocket.last.sent;
    expect(first).toMatchObject({ do: 'order', shop: 3 });
    FakeSocket.last.hangUp();
    expect([link.open, link.waiting]).toEqual([false, 1]);
    vi.advanceTimersByTime(5_000);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.last.pickUp();
    expect(FakeSocket.last.sent[1]).toEqual(first);
    FakeSocket.last.say({ k: 'answer', id: first.id, ok: true, order: 12 });
    // An answer that comes twice is heard once.
    FakeSocket.last.say({ k: 'answer', id: first.id, ok: true, order: 12 });
    await Promise.resolve();
    expect(answers).toEqual([expect.objectContaining({ ok: true, order: 12 })]);
    expect(link.waiting).toBe(0);
    expect(drawer.size).toBe(0);
  });

  it('still knows what it wanted after the page was closed', () => {
    void link.ask('picked', { order: 5 });
    link.close();
    const again = new Link('eat', 'abc');
    FakeSocket.last.pickUp();
    expect(FakeSocket.last.sent[1]).toMatchObject({ do: 'picked', order: 5 });
    again.close();
  });

  it('waits a little longer each time, and never for long', () => {
    const waits: number[] = [];
    for (let i = 0; i < 9; i++) {
      const before = FakeSocket.all.length;
      FakeSocket.last.hangUp();
      let ms = 0;
      for (; FakeSocket.all.length === before && ms < 10_000; ms += 20) vi.advanceTimersByTime(20);
      waits.push(ms);
    }
    expect(waits[0]).toBeLessThan(600);
    expect(Math.max(...waits)).toBeLessThan(5_400);
    expect(waits.at(-1)).toBeGreaterThan(waits[0]);
  });

  it('hangs up by itself when the server says nothing for too long', () => {
    FakeSocket.last.pickUp();
    vi.advanceTimersByTime(4_000);
    FakeSocket.last.say({ k: 'clock', now: 64_000, speed: 1 });
    vi.advanceTimersByTime(6_000);
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(3_000);
    expect(FakeSocket.all.length).toBeGreaterThan(1);
  });

  it('says that the city is gone, and does not knock at its door again', () => {
    const lost = vi.fn();
    link.onlost = lost;
    FakeSocket.last.hangUp(4004);
    vi.advanceTimersByTime(20_000);
    expect(lost).toHaveBeenCalledOnce();
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('is dead while the plug is out, and keeps what was pressed', () => {
    FakeSocket.last.pickUp();
    link.setCut(true);
    void link.ask('ready', { order: 5 });
    vi.advanceTimersByTime(30_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect([link.open, link.waiting]).toEqual([false, 1]);
    link.setCut(false);
    FakeSocket.last.pickUp();
    expect(FakeSocket.last.sent[1]).toMatchObject({ do: 'ready', order: 5 });
  });

  it('remembers what the big screen wished for before there was a line', () => {
    link.wish({ pace: { times: 20 } });
    expect(link.pace).toEqual({ times: 20 });
    FakeSocket.last.pickUp();
    expect(FakeSocket.last.sent).toContainEqual({ pace: { times: 20 } });
    expect(link.pace).toEqual({ times: 20 });
  });
});

describe('the clock of the city', () => {
  it('runs as fast as the server says', () => {
    expect(link.now).toBe(0);
    FakeSocket.last.pickUp(60_000, 12);
    vi.advanceTimersByTime(500);
    expect(link.now).toBeCloseTo(66_000, -2);
  });
  it('never runs back because a message was late', () => {
    FakeSocket.last.pickUp(60_000, 1);
    let last = link.now;
    for (let i = 1; i < 100; i++) {
      vi.advanceTimersByTime(100);
      // Every third message was on the way for a quarter of a second.
      FakeSocket.last.say({ k: 'clock', now: 60_000 + i * 100 - (i % 3 ? 0 : 250), speed: 1 });
      expect(link.now).toBeGreaterThanOrEqual(last - 51);
      last = link.now;
    }
    expect(Math.abs(last - 69_900)).toBeLessThan(300);
  });
  it('goes on without a network', () => {
    FakeSocket.last.pickUp(60_000, 2);
    link.setCut(true);
    vi.advanceTimersByTime(30_000);
    expect(link.now).toBeCloseTo(120_000, -2);
  });
});

describe('on a website', () => {
  beforeEach(() => {
    link.close();
    link = new Link('eat', 'order.k3x', 'order/live');
  });
  it('the cookie says who it is, and nothing else does', () => {
    expect(FakeSocket.last.url).toBe('wss://luqma.test/api/order/live');
    FakeSocket.last.pickUp();
    expect(FakeSocket.last.sent).toEqual([]);
  });
  it('follows several orders at once, and hears when one has gone into the books', () => {
    const over = vi.fn();
    link.onover = over;
    FakeSocket.last.pickUp();
    const track = { k: 'track', now: 60_000, speed: 10, to_door: true, version: 1, line: [0, 0, 9, 9] };
    FakeSocket.last.say({ ...track, order: 5 });
    FakeSocket.last.say({ ...track, order: 6, line: [4, 4, 5, 5] });
    FakeSocket.last.say({ ...track, order: 5, now: 61_000, line: null });
    expect(link.tracks[5]).toMatchObject({ now: 61_000, line: [0, 0, 9, 9] });
    expect(link.tracks[6]).toMatchObject({ now: 60_000, line: [4, 4, 5, 5] });
    FakeSocket.last.say({ k: 'over', order: { id: 5 } });
    expect(over).toHaveBeenCalledWith({ id: 5 });
  });
  it('does not take a server that is away for an empty book', async () => {
    const said = [() => Promise.reject(new Error('away')), () => Promise.resolve(Response.json([{ id: 4 }]))];
    vi.stubGlobal('fetch', () => said.shift()!());
    const books = new Account('order').past();
    await vi.advanceTimersByTimeAsync(500);
    expect(await books).toEqual([{ id: 4 }]);
  });
  it('signing out ends on the first page, also where the line is closed before the answer', async () => {
    const [assign, reload] = [vi.fn(), vi.fn()];
    vi.stubGlobal('location', { assign, reload });
    let answer = (_: Response) => {};
    vi.stubGlobal('fetch', () => new Promise<Response>((done) => (answer = done)));
    const account = new Account('rider');
    const out = account.leave();
    account.lost();
    expect(assign).toHaveBeenCalledWith('/rider');
    answer(Response.json({ me: null }));
    expect(await out).toBe('');
    expect(reload).not.toHaveBeenCalled();
  });
  it('says so when signing out did not work', async () => {
    const [assign, reload] = [vi.fn(), vi.fn()];
    vi.stubGlobal('location', { assign, reload });
    vi.stubGlobal('fetch', () => Promise.reject(new Error('away')));
    const account = new Account('rider');
    expect(await account.leave()).toMatch('no line');
    expect(assign).not.toHaveBeenCalled();
    account.lost();
    expect(reload).toHaveBeenCalled();
  });
});

describe('the way of the rider', () => {
  const track = { k: 'track', now: 60_000, speed: 1, order: 5, to_door: true, version: 1, line: [0, 0, 9, 9] };
  it('is sent once, and kept for the places that follow', () => {
    FakeSocket.last.pickUp();
    FakeSocket.last.say(track);
    FakeSocket.last.say({ ...track, now: 61_000, line: null });
    expect(link.track).toMatchObject({ now: 61_000, line: [0, 0, 9, 9] });
    // The place on a way that has not come yet cannot be drawn on the old one.
    FakeSocket.last.say({ ...track, now: 62_000, version: 2, line: null });
    expect(link.track).toMatchObject({ now: 61_000, version: 1 });
  });
});
