// Moves the eye through the city. It starts slowly, ends slowly, and can be sent somewhere else on the way.
import type { Vec3 } from './math.ts';
import type { Point } from './plan.ts';

export interface Shot {
  target: Vec3;
  away: number;
  pitch: number;
  heading: number;
  /** How fast the target itself moves, in metres a second. Without it the eye would trail behind a scooter. */
  drift?: Point;
}

class Spring {
  v = 0;
  at: number;
  constructor(at: number) {
    this.at = at;
  }
  step(to: number, dt: number, w: number, drift = 0) {
    // Critically damped, solved exactly, so that a slow computer does not make it swing.
    const [x, v, e] = [this.at - (to - drift * dt), this.v - drift, Math.exp(-w * dt)];
    const c = v + w * x;
    this.at = to + (x + c * dt) * e;
    this.v = drift + (v - w * c * dt) * e;
  }
}

export class Eye {
  private readonly parts: Spring[];
  constructor(shot: Shot) {
    this.parts = Eye.list(shot).map((v) => new Spring(v));
  }
  private static list = ({ target, away, pitch, heading }: Shot) => [...target, Math.log(away), pitch, heading];

  step(shot: Shot, dt: number, quick = 1.6): Shot {
    const to = Eye.list(shot);
    const turn = this.parts[5];
    // The short way around.
    to[5] = turn.at + Math.atan2(Math.sin(to[5] - turn.at), Math.cos(to[5] - turn.at));
    this.parts.forEach((part, i) => part.step(to[i], dt, quick, shot.drift?.[i]));
    return this.now;
  }
  jump(shot: Shot) {
    Eye.list(shot).forEach((v, i) => ([this.parts[i].at, this.parts[i].v] = [v, 0]));
  }
  get now(): Shot {
    const [x, y, z, away, pitch, heading] = this.parts.map((part) => part.at);
    return { target: [x, y, z], away: Math.exp(away), pitch, heading };
  }
}
