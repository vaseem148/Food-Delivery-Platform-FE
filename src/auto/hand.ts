// Plays an app by itself: it looks for the same buttons that a person would, and presses them where one can see it. The
// first real touch takes the app over.
import './hand.css';

export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
type Said = { luqma?: string; on?: boolean; cut?: boolean; code?: number; order?: number };

export class Hand {
  private playing = true;
  private readonly ring = Object.assign(document.createElement('div'), { className: 'hand' });
  private round = 0;
  private hear: (said: Said) => void;

  constructor(cut: (cut: boolean) => void, hear: (said: Said) => void = () => {}) {
    this.hear = hear;
    this.on = true;
    this.ring.setAttribute('aria-hidden', 'true');
    document.body.append(this.ring);
    addEventListener('message', (event: MessageEvent<Said>) => {
      if (event.origin !== location.origin || !event.data?.luqma) return;
      if (event.data.luqma === 'auto') this.on = event.data.on === true;
      if (event.data.luqma === 'cut') cut(event.data.cut === true);
      if (!this.on) this.ring.classList.remove('seen');
      this.hear(event.data);
    });
    const taken = (event: Event) => {
      if (!event.isTrusted || !this.on) return;
      this.on = false;
      this.ring.classList.remove('seen');
      parent.postMessage({ luqma: 'taken' }, location.origin);
    };
    for (const kind of ['pointerdown', 'keydown', 'wheel']) addEventListener(kind, taken, { capture: true, passive: true });
    parent.postMessage({ luqma: 'here' }, location.origin);
  }

  get on() {
    return this.playing;
  }
  set on(on: boolean) {
    this.playing = on;
    // Nothing makes a noise while it plays by itself.
    document.documentElement.dataset.auto = on ? 'on' : 'off';
  }

  find = (name: string) => document.querySelector<HTMLElement>(`[data-a="${name}"]:not(:disabled)`);

  /** Moves to a button and presses it. Says no when it is not there, or when somebody has taken over. */
  async tap(name: string, slow = 420): Promise<boolean> {
    let button = this.find(name);
    if (!button || !this.on) return false;
    if (this.bring(button)) await this.settled(button);
    const [x, y] = this.middle(button);
    this.ring.classList.add('seen');
    this.ring.style.translate = `${x}px ${y}px`;
    await wait(slow);
    button = this.find(name);
    if (!button || !this.on) return false;
    const [a, b] = this.middle(button);
    this.ring.style.translate = `${a}px ${b}px`;
    this.ring.classList.remove('press');
    void this.ring.offsetWidth;
    this.ring.classList.add('press');
    await wait(130);
    if (!this.on) return false;
    button.click();
    const mine = ++this.round;
    setTimeout(() => mine === this.round && this.ring.classList.remove('seen'), 1500);
    return true;
  }
  /** Scrolls until the button can be seen. The browser's own way would scroll the page around this one as well. */
  private bring(button: HTMLElement): boolean {
    let moved = false;
    for (let at = button.parentElement; at; at = at.parentElement) {
      const [inner, outer, style] = [button.getBoundingClientRect(), at.getBoundingClientRect(), getComputedStyle(at)];
      const over = (axis: 'X' | 'Y') => /auto|scroll/.test(style[`overflow${axis}`]);
      const [low, high] = [Math.max(outer.top, 0) + 8, Math.min(outer.bottom, innerHeight - 76)];
      const by = { left: 0, top: 0 };
      if (over('Y') && (inner.top < low || inner.bottom > high)) by.top = (inner.top + inner.bottom) / 2 - (low + high) / 2;
      if (over('X') && (inner.left < outer.left || inner.right > outer.right))
        by.left = (inner.left + inner.right) / 2 - (outer.left + outer.right) / 2;
      if (Math.abs(by.left) + Math.abs(by.top) < 4) continue;
      at.scrollBy({ ...by, behavior: 'smooth' });
      moved = true;
    }
    return moved;
  }
  private async settled(button: HTMLElement) {
    await wait(120);
    for (let i = 0, was = ''; i < 20; i++) {
      const now = this.middle(button).join();
      if (now === was) return;
      was = now;
      await wait(60);
    }
  }
  private middle(element: HTMLElement): [number, number] {
    const box = element.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  }

  /** Slides over something that listens to a finger, from where it is to a share of its height. */
  async slide(name: string, to: number, ms = 1500): Promise<void> {
    const area = this.find(name);
    if (!area) return;
    const box = area.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const send = (kind: string, y: number) =>
      area.dispatchEvent(new PointerEvent(kind, { clientX: x, clientY: y, pointerId: 77, bubbles: true }));
    this.ring.classList.add('seen');
    const [from, end] = [box.bottom - 30, box.bottom - box.height * to];
    for (let t = 0; t <= 1 && this.on; t += 1 / (ms / 30)) {
      const y = from + (end - from) * (t * t * (3 - 2 * t));
      this.ring.style.translate = `${x}px ${y}px`;
      send('luqma-slide', y);
      await wait(30);
    }
    send('luqma-slide', end);
  }

  /** Asks again and again what to do next. */
  async live(step: () => Promise<void>) {
    for (;;) {
      if (this.on && !document.hidden) await step().catch((error: unknown) => console.warn(error));
      await wait(180);
    }
  }
}
