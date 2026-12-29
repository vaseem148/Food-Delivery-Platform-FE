// What the light is like at an hour of the day. Colours are linear.
import { clamp, mix, unit, type Vec3 } from './math.ts';

type Key = {
  hour: number;
  sun: Vec3;
  sky: Vec3;
  bounce: Vec3;
  far: Vec3;
  top: Vec3;
  deep: Vec3;
  shallow: Vec3;
  windows: number;
  lamps: number;
};

const keys: Key[] = [
  { hour: 0, sun: [0.16, 0.2, 0.32], sky: [0.05, 0.075, 0.14], bounce: [0.05, 0.045, 0.06], far: [0.016, 0.026, 0.055], top: [0.005, 0.009, 0.024], deep: [0.003, 0.012, 0.03], shallow: [0.01, 0.045, 0.075], windows: 0.3, lamps: 1 },
  { hour: 5.4, sun: [0.16, 0.2, 0.32], sky: [0.06, 0.09, 0.16], bounce: [0.05, 0.045, 0.06], far: [0.03, 0.05, 0.1], top: [0.01, 0.018, 0.045], deep: [0.004, 0.016, 0.036], shallow: [0.014, 0.055, 0.085], windows: 0.12, lamps: 1 },
  { hour: 6.6, sun: [1.7, 0.92, 0.48], sky: [0.2, 0.27, 0.45], bounce: [0.18, 0.15, 0.16], far: [0.82, 0.62, 0.52], top: [0.22, 0.34, 0.58], deep: [0.02, 0.13, 0.22], shallow: [0.12, 0.36, 0.42], windows: 0.08, lamps: 0.3 },
  { hour: 8.5, sun: [1.35, 1.18, 0.96], sky: [0.5, 0.6, 0.77], bounce: [0.46, 0.47, 0.51], far: [0.74, 0.84, 0.92], top: [0.24, 0.45, 0.76], deep: [0.012, 0.21, 0.32], shallow: [0.12, 0.62, 0.66], windows: 0, lamps: 0 },
  { hour: 12.5, sun: [1.24, 1.16, 1.02], sky: [0.54, 0.64, 0.8], bounce: [0.48, 0.5, 0.54], far: [0.78, 0.87, 0.94], top: [0.26, 0.49, 0.82], deep: [0.012, 0.24, 0.36], shallow: [0.14, 0.68, 0.72], windows: 0, lamps: 0 },
  { hour: 16.2, sun: [1.3, 1.02, 0.72], sky: [0.6, 0.69, 0.83], bounce: [0.52, 0.53, 0.56], far: [0.78, 0.86, 0.93], top: [0.26, 0.47, 0.78], deep: [0.012, 0.25, 0.35], shallow: [0.11, 0.66, 0.68], windows: 0, lamps: 0 },
  { hour: 17.1, sun: [1.45, 1.03, 0.66], sky: [0.57, 0.65, 0.8], bounce: [0.51, 0.5, 0.53], far: [0.82, 0.86, 0.9], top: [0.26, 0.45, 0.75], deep: [0.012, 0.23, 0.33], shallow: [0.11, 0.62, 0.65], windows: 0, lamps: 0 },
  { hour: 17.6, sun: [1.75, 1, 0.52], sky: [0.5, 0.54, 0.72], bounce: [0.46, 0.41, 0.44], far: [0.94, 0.79, 0.67], top: [0.25, 0.38, 0.66], deep: [0.015, 0.18, 0.29], shallow: [0.12, 0.5, 0.56], windows: 0.06, lamps: 0.2 },
  { hour: 18.25, sun: [1.45, 0.55, 0.26], sky: [0.27, 0.28, 0.48], bounce: [0.23, 0.17, 0.21], far: [0.72, 0.33, 0.24], top: [0.12, 0.17, 0.4], deep: [0.015, 0.06, 0.15], shallow: [0.08, 0.2, 0.31], windows: 0.28, lamps: 0.75 },
  { hour: 18.8, sun: [0.12, 0.13, 0.22], sky: [0.095, 0.135, 0.28], bounce: [0.075, 0.065, 0.1], far: [0.17, 0.13, 0.24], top: [0.035, 0.055, 0.16], deep: [0.008, 0.028, 0.08], shallow: [0.03, 0.1, 0.18], windows: 0.3, lamps: 1 },
  { hour: 20.5, sun: [0.16, 0.2, 0.32], sky: [0.055, 0.082, 0.155], bounce: [0.055, 0.05, 0.065], far: [0.02, 0.032, 0.07], top: [0.006, 0.012, 0.034], deep: [0.004, 0.014, 0.034], shallow: [0.012, 0.052, 0.085], windows: 0.36, lamps: 1 },
  { hour: 24, sun: [0.16, 0.2, 0.32], sky: [0.05, 0.075, 0.14], bounce: [0.05, 0.045, 0.06], far: [0.016, 0.026, 0.055], top: [0.005, 0.009, 0.024], deep: [0.003, 0.012, 0.03], shallow: [0.01, 0.045, 0.075], windows: 0.3, lamps: 1 },
]; // prettier-ignore

export type Light = Omit<Key, 'hour'> & { toward: Vec3; night: number };

/** Where the sun stands, on a day in spring. After it has set, the moon takes over. */
function toward(hour: number): Vec3 {
  const day = (hour - 6.1) / 12.6;
  if (day <= 0.015 || day >= 0.985) return unit([-0.5, -0.45, 0.85]);
  // Never as low as it really is: the shade of one tower would lie on half the city.
  const height = 0.26 + 0.76 * Math.sin(day * Math.PI);
  const round = (1 - day) * Math.PI - 0.12;
  const flat = Math.cos(Math.asin(Math.min(1, height * 0.94)));
  return unit([Math.cos(round) * flat, -Math.sin(round) * 0.55 * flat - 0.12, height]);
}

export function lightAt(hour: number): Light {
  const h = ((hour % 24) + 24) % 24;
  const next = Math.max(
    1,
    keys.findIndex((key) => key.hour >= h),
  );
  const [a, b] = [keys[next - 1], keys[next]];
  const t = clamp((h - a.hour) / (b.hour - a.hour), 0, 1);
  const blend = (p: Vec3, q: Vec3): Vec3 => [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
  // While the sun hands over to the moon there is no light from either of them, and so no shadow that jumps.
  const day = (h - 6.1) / 12.6;
  const gap = Math.min(1, Math.min(Math.abs(day - 0.015), Math.abs(day - 0.985)) * 40);
  const sun = blend(a.sun, b.sun).map((v) => v * gap) as Vec3;
  return {
    sun,
    sky: blend(a.sky, b.sky),
    bounce: blend(a.bounce, b.bounce),
    far: blend(a.far, b.far),
    top: blend(a.top, b.top),
    deep: blend(a.deep, b.deep),
    shallow: blend(a.shallow, b.shallow),
    windows: mix(a.windows, b.windows, t),
    lamps: mix(a.lamps, b.lamps, t),
    toward: toward(h),
    night: clamp(mix(a.lamps, b.lamps, t), 0, 1),
  };
}
