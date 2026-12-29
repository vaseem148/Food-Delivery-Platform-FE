// Somebody takes the city in their hands: one finger moves it, two come nearer, and the right button turns it.
import type { Shot } from './director.ts';
import type { Point } from './plan.ts';

const near = (away: number) => Math.max(150, Math.min(5200, away));
const within = (v: number, most: number) => Math.max(-most, Math.min(most, v));

export class Grip {
  /** Where they look from. Nothing as long as nobody has touched the city. */
  shot: Shot | null = null;
  /** How far the fingers have gone since they came down, in points of the screen. */
  walked = 0;
  private readonly fingers = new Map<number, Point>();

  down(event: PointerEvent) {
    this.fingers.set(event.pointerId, [event.clientX, event.clientY]);
    this.walked = 0;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
  }
  up(event: PointerEvent) {
    this.fingers.delete(event.pointerId);
  }

  /** `now` is where the eye is, for the moment in which somebody takes over. */
  move(event: PointerEvent, now: Shot | undefined, tall: number): boolean {
    const before = this.fingers.get(event.pointerId);
    if (!before || !now) return false;
    const own = (this.shot ??= now);
    const [x, y] = [event.clientX - before[0], event.clientY - before[1]];
    this.walked += Math.hypot(x, y);
    const others = [...this.fingers.entries()].filter(([id]) => id !== event.pointerId).map(([, p]) => p);
    if (others.length) {
      const was = Math.hypot(before[0] - others[0][0], before[1] - others[0][1]);
      const is = Math.hypot(event.clientX - others[0][0], event.clientY - others[0][1]);
      this.shot = { ...own, away: near((own.away * was) / Math.max(is, 20)) };
    } else if (event.shiftKey || event.buttons === 2) {
      const pitch = Math.max(0.12, Math.min(1.45, own.pitch + y * 0.004));
      this.shot = { ...own, heading: own.heading + x * 0.005, pitch };
    } else {
      const metre = (own.away * 0.51) / tall;
      const [c, s] = [Math.cos(own.heading), Math.sin(own.heading)];
      const [right, up] = [-x * metre, (y * metre) / Math.max(0.35, Math.sin(own.pitch))];
      this.shot = {
        ...own,
        target: [
          within(own.target[0] + s * right + c * up, 1700),
          within(own.target[1] - c * right + s * up, 1750),
          own.target[2] * 0.97,
        ],
      };
    }
    this.fingers.set(event.pointerId, [event.clientX, event.clientY]);
    return true;
  }
  wheel(event: WheelEvent, now: Shot | undefined): boolean {
    event.preventDefault();
    return this.nearer(Math.exp(event.deltaY * 0.0011), now);
  }
  nearer(by: number, now: Shot | undefined): boolean {
    const own = this.shot ?? now;
    if (own) this.shot = { ...own, away: near(own.away * by) };
    return Boolean(own);
  }
  turn(by: number, now: Shot | undefined): boolean {
    const own = this.shot ?? now;
    if (own) this.shot = { ...own, heading: own.heading + by };
    return Boolean(own);
  }
}
