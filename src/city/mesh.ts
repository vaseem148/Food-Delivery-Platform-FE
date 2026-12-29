// Turns the plan into triangles. Everything that lies flat goes into one list, painted from the sea upwards; everything
// that stands goes into another one.
import earcut from 'earcut';
import { FLOOR, middle, type Plan, type Point } from './plan.ts';

export const Paint = {
  sea: 0,
  land: 1,
  water: 2,
  beach: 3,
  green: 4,
  path: 5,
  lane: 6,
  street: 7,
  highway: 8,
  pier: 9,
  rail: 10,
} as const;

export class Flat {
  /** x, y, paint */
  readonly points: number[] = [];

  triangle(a: Point, b: Point, c: Point, paint: number) {
    this.points.push(a[0], a[1], paint, b[0], b[1], paint, c[0], c[1], paint);
  }
  area(ring: Point[], paint: number) {
    const cut = earcut(ring.flat());
    for (let i = 0; i < cut.length; i += 3) this.triangle(ring[cut[i]], ring[cut[i + 1]], ring[cut[i + 2]], paint);
  }
  line(points: Point[], width: number, paint: number) {
    const half = width / 2;
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, ny] = [(-(b[1] - a[1]) / long) * half, ((b[0] - a[0]) / long) * half];
      this.triangle([a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], paint);
      this.triangle([a[0] - nx, a[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny], paint);
    }
    // Round joints and ends, so that two streets meet without a notch.
    const sides = width > 6 ? 12 : 8;
    if (width < 2) return;
    for (const [x, y] of points)
      for (let s = 0; s < sides; s++) {
        const [p, q] = [(s / sides) * Math.PI * 2, ((s + 1) / sides) * Math.PI * 2];
        this.triangle(
          [x, y],
          [x + Math.cos(p) * half, y + Math.sin(p) * half],
          [x + Math.cos(q) * half, y + Math.sin(q) * half],
          paint,
        );
      }
  }
}

const widths = [13, 11, 9, 8, 7, 4.6];

export function ground(plan: Plan): Float32Array {
  const flat = new Flat();
  const far = 9000;
  flat.area([[-far, -far], [far, -far], [far, far], [-far, far]], Paint.sea); // prettier-ignore
  for (const ring of plan.land) flat.area(ring, Paint.land);
  for (const ring of plan.water) flat.area(ring, Paint.water);
  for (const ring of plan.islands) flat.area(ring, Paint.land);
  for (const ring of plan.beach) flat.area(ring, Paint.beach);
  for (const ring of plan.green) flat.area(ring, Paint.green);
  for (const { rank, points } of plan.paths) flat.line(points, rank === 6 ? 5 : rank === 5 ? 3.6 : 1.5, Paint.path);
  for (const pier of plan.piers) {
    if (pier.closed) flat.area(pier.points, Paint.pier);
    else flat.line(pier.points, 1.9, Paint.pier);
  }
  for (const line of plan.tram) flat.line(line, 3, Paint.rail);
  for (const street of [...plan.streets].sort((a, b) => b.rank - a.rank))
    flat.line(
      street.points,
      street.link ? 6 : widths[street.rank],
      street.rank === 0 ? Paint.highway : street.rank < 4 ? Paint.street : Paint.lane,
    );
  return new Float32Array(flat.points);
}

/** What is built on and what is land, for the map from which the shade between the houses is made. */
export function footprints(plan: Plan): { built: Float32Array; land: Float32Array } {
  const built = new Flat();
  for (const b of plan.buildings) if (b.base < 4) built.area(b.ring, Math.min(1, 0.25 + b.high / 90));
  const land = new Flat();
  for (const ring of plan.land) land.area(ring, 1);
  for (const ring of plan.water) land.area(ring, 0);
  for (const ring of plan.islands) land.area(ring, 1);
  return { built: new Float32Array(built.points), land: new Float32Array(land.points) };
}

/** x, y, z, normal, how far along the wall, which building (negative: steel, without windows) */
export const STANDING = 8;

export class Standing {
  readonly points: number[] = [];

  private corner(x: number, y: number, z: number, n: readonly [number, number, number], along: number, id: number) {
    this.points.push(x, y, z, n[0], n[1], n[2], along, id);
  }
  quad(a: Point, b: Point, low: number, high: number, along: number, id: number) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long, 0] as const;
    this.corner(a[0], a[1], low, n, along, id);
    this.corner(b[0], b[1], low, n, along + long, id);
    this.corner(b[0], b[1], high, n, along + long, id);
    this.corner(a[0], a[1], low, n, along, id);
    this.corner(b[0], b[1], high, n, along + long, id);
    this.corner(a[0], a[1], high, n, along, id);
    return long;
  }
  roof(ring: Point[], z: number, id: number) {
    const cut = earcut(ring.flat());
    for (const i of cut) this.corner(ring[i][0], ring[i][1], z, [0, 0, 1], 0, id);
  }
  block(ring: Point[], low: number, high: number, id: number) {
    let along = 0;
    ring.forEach((p, i) => (along += this.quad(p, ring[(i + 1) % ring.length], low, high, along, id)));
    this.roof(ring, high, id);
  }
  /** Any slab between two points in space, for the big wheel. */
  beam(a: readonly number[], b: readonly number[], thick: number, id: number) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = Math.hypot(...d) || 1;
    const w = d.map((v) => v / long);
    const up = Math.abs(w[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    const cross = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const norm = (p: number[]) => p.map((v) => v / (Math.hypot(...p) || 1));
    const u = norm(cross(up, w));
    const v = cross(w, u);
    const h = thick / 2;
    for (const [side, other] of [
      [u, v],
      [v, u.map((x) => -x)],
      [u.map((x) => -x), v.map((x) => -x)],
      [v.map((x) => -x), u],
    ]) {
      const n = [side[0], side[1], side[2]] as const;
      const at = (end: readonly number[], s: number) => end.map((e, i) => e + side[i] * h + other[i] * h * s);
      const [p, q, r, s] = [at(a, -1), at(b, -1), at(b, 1), at(a, 1)];
      for (const c of [p, q, r, p, r, s]) this.corner(c[0], c[1], c[2], n, 0, id);
    }
  }
}

const shrink = (ring: Point[], by: number, spin = 0): Point[] => {
  const [cx, cy] = middle(ring);
  const [c, s] = [Math.cos(spin), Math.sin(spin)];
  return ring.map(([x, y]) => [cx + ((x - cx) * c - (y - cy) * s) * by, cy + ((x - cx) * s + (y - cy) * c) * by]);
};
const size = (ring: Point[]) =>
  Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - y * ring[(i + 1) % ring.length][0], 0)) / 2;

export function towers(plan: Plan): Float32Array {
  const out = new Standing();
  plan.buildings.forEach(({ ring, high, base }, id) => {
    if (id === plan.twisted) {
      // Cayan Tower turns a quarter on its way up.
      const slices = 36;
      for (let i = 0; i < slices; i++) {
        const [low, top] = [(i / slices) * high, ((i + 1) / slices) * high];
        const slab = shrink(ring, 1, -(i / slices) * (Math.PI / 2));
        out.block(slab, low, top, id);
      }
      return;
    }
    out.block(ring, base, high, id);
    // The machine room of the lift, which every tower has on its roof.
    if (high > 45 && size(ring) > 250) out.block(shrink(ring, 0.42), high, high + Math.min(9, 3 + high * 0.03), -1 - id);
  });

  const { at, angle } = plan.wheel;
  const [r, hub] = [119, 128];
  const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
  const steel = -1_000_000;
  const rim = (t: number, radius: number, side: number) =>
    [
      at[0] + ax * Math.cos(t) * radius - ay * side,
      at[1] + ay * Math.cos(t) * radius + ax * side,
      hub + Math.sin(t) * radius,
    ] as const;
  const parts = 72;
  for (let i = 0; i < parts; i++) {
    const [t, u] = [(i / parts) * Math.PI * 2, ((i + 1) / parts) * Math.PI * 2];
    for (const side of [-4, 4]) out.beam(rim(t, r, side), rim(u, r, side), 3, steel);
    if (i % 3 === 0) out.beam(rim(t, r + 4, -3), rim(t, r + 4, 3), 6.5, steel);
    if (i % 3 === 0) out.beam(rim(t, r, i % 2 ? 4 : -4), rim(t, 5, i % 2 ? 6 : -6), 0.7, steel);
  }
  out.beam(rim(0, 0, -11), rim(0, 0, 11), 13, steel);
  for (const side of [-1, 1])
    for (const foot of [-1, 1])
      out.beam(
        [at[0] + ax * 66 * foot - ay * 34 * side, at[1] + ay * 66 * foot + ax * 34 * side, 0],
        rim(0, 0, 10 * side),
        7,
        steel,
      );
  return new Float32Array(out.points);
}

/** The viaduct of the metro stands on columns. */
export function viaduct(plan: Plan): Float32Array {
  const out = new Standing();
  for (const line of plan.metro) {
    let since = 20;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      out.beam([a[0], a[1], 11], [b[0], b[1], 11], 2.4, -1_000_000);
      out.beam([a[0], a[1], 12.6], [b[0], b[1], 12.6], 1.4, -1_000_000);
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 32 - since; s < long; s += 32) {
        const p = [a[0] + ((b[0] - a[0]) * s) / long, a[1] + ((b[1] - a[1]) * s) / long];
        out.beam([p[0], p[1], 0], [p[0], p[1], 11], 2, -1_000_000);
      }
      since = (since + long) % 32;
    }
  }
  return new Float32Array(out.points);
}

// ---- small things, drawn many times ----------------------------------------------------------------------------------------

/** x, y, z, normal, how much of its own colour it shows (0: the colour of the copy, 1: white, 2: dark) */
export const THING = 7;

function solid(faces: { at: number[][]; tint: number }[]): Float32Array {
  const out: number[] = [];
  for (const { at, tint } of faces) {
    const [a, b, c] = at;
    const [u, v] = [b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    for (let i = 2; i < at.length; i++)
      for (const p of [at[0], at[i - 1], at[i]]) out.push(...p, n[0] / l, n[1] / l, n[2] / l, tint);
  }
  return new Float32Array(out);
}
const brick = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tint: number) =>
  [
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
    [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]],
    [[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]],
    [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]],
  ].map((at) => ({ at, tint })); // prettier-ignore

const wheel = (y: number, r: number) => {
  const rim = Array.from({ length: 10 }, (_, i) => [
    Math.cos((i / 10) * Math.PI * 2) * r,
    Math.sin((i / 10) * Math.PI * 2) * r + r,
  ]);
  const w = 0.12;
  const faces = rim.map((p, i) => {
    const q = rim[(i + 1) % rim.length];
    return { at: [[y + p[0], w, p[1]], [y + p[0], -w, p[1]], [y + q[0], -w, q[1]], [y + q[0], w, q[1]]], tint: 2 }; // prettier-ignore
  });
  return [
    ...faces,
    { at: rim.map((p) => [y + p[0], -w, p[1]]), tint: 2 },
    { at: [...rim].reverse().map((p) => [y + p[0], w, p[1]]), tint: 2 },
  ];
};

/** A scooter with its box, x to the front, about two metres long. */
export const scooter = () =>
  solid([
    ...wheel(-0.72, 0.3),
    ...wheel(0.78, 0.3),
    ...brick(-0.55, -0.17, 0.32, 0.5, 0.17, 0.5, 2),
    ...brick(-0.95, -0.2, 0.5, -0.05, 0.2, 0.82, 1),
    ...brick(0.42, -0.24, 0.42, 0.62, 0.24, 1.18, 1),
    ...brick(0.4, -0.42, 1.12, 0.52, 0.42, 1.2, 2),
    ...brick(-1.12, -0.42, 0.86, -0.28, 0.42, 1.66, 0),
    ...brick(-1.15, -0.45, 1.6, -0.25, 0.45, 1.72, 1),
  ]);

/** The box alone, for the way up in the lift. */
export const parcel = () => solid([...brick(-0.5, -0.5, 0, 0.5, 0.5, 0.94, 0), ...brick(-0.54, -0.54, 0.9, 0.54, 0.54, 1.04, 1)]);

export function tree(): Float32Array {
  const faces: { at: number[][]; tint: number }[] = [];
  const rings = [[0.34, 0.75], [0.52, 1.05], [0.46, 1.42], [0.2, 1.72]]; // prettier-ignore
  const n = 7;
  const at = (ring: number[], i: number) => [
    Math.cos((i / n) * Math.PI * 2) * ring[0],
    Math.sin((i / n) * Math.PI * 2) * ring[0],
    ring[1],
  ];
  for (let i = 0; i < n; i++) {
    faces.push({ at: [[0, 0, 0.62], at(rings[0], i + 1), at(rings[0], i)], tint: 0 });
    for (let r = 1; r < rings.length; r++)
      faces.push({ at: [at(rings[r - 1], i), at(rings[r - 1], i + 1), at(rings[r], i + 1), at(rings[r], i)], tint: 0 });
    faces.push({ at: [at(rings[3], i), at(rings[3], i + 1), [0, 0, 1.82]], tint: 0 });
  }
  return solid([...faces, ...brick(-0.05, -0.05, 0, 0.05, 0.05, 0.7, 2)]);
}

/** A motor yacht, x to the front, one long. */
export function boat(): Float32Array {
  const deck = (z: number, w: number, bow: number) => [[-0.5, -w, z], [0.2, -w, z], [bow, 0, z], [0.2, w, z], [-0.5, w, z]]; // prettier-ignore
  const [low, top] = [deck(0, 0.11, 0.42), deck(0.1, 0.14, 0.52)];
  const sides = low.map((p, i) => ({ at: [p, low[(i + 1) % 5], top[(i + 1) % 5], top[i]], tint: 0 }));
  return solid([
    ...sides,
    { at: top, tint: 0 },
    ...brick(-0.34, -0.09, 0.1, 0.12, 0.09, 0.17, 2),
    ...brick(-0.3, -0.08, 0.17, 0.02, 0.08, 0.21, 0),
  ]);
}

/** Copies: x, y, z, angle, red, green, blue, size */
export const COPY = 8;

const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const holds = (ring: Point[], [x, y]: Point) => {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[a, b], [c, d]] = [ring[i], ring[j]];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) within = !within;
  }
  return within;
};

export function trees(plan: Plan): Float32Array {
  const roll = dice(7);
  const out: number[] = [];
  const put = (x: number, y: number) =>
    out.push(x, y, 0, roll() * 6.28, 0.7 + roll() * 0.05, 0.79 + roll() * 0.05, 0.7 + roll() * 0.05, 3.4 + roll() * 2.8);
  for (const ring of plan.green) {
    const xs = ring.map((p) => p[0]);
    const ys = ring.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const tries = Math.min(260, ((x1 - x0) * (y1 - y0)) / 150);
    for (let i = 0; i < tries; i++) {
      const p: Point = [x0 + roll() * (x1 - x0), y0 + roll() * (y1 - y0)];
      if (holds(ring, p)) put(...p);
    }
  }
  // Along the streets, where there is room between them and the walls.
  const cells = new Map<string, Point[][]>();
  for (const b of plan.buildings) {
    const xs = b.ring.map((p) => Math.floor(p[0] / 60));
    const ys = b.ring.map((p) => Math.floor(p[1] / 60));
    for (let x = Math.min(...xs); x <= Math.max(...xs); x++)
      for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
        const key = `${x},${y}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key)!.push(b.ring);
      }
  }
  const free = (p: Point) =>
    !(cells.get(`${Math.floor(p[0] / 60)},${Math.floor(p[1] / 60)}`) ?? []).some((ring) => holds(ring, p));
  const wet = (p: Point) => plan.water.some((ring) => holds(ring, p)) || !plan.land.some((ring) => holds(ring, p));
  for (const street of plan.streets) {
    if (street.rank < 1 || street.rank > 4 || street.link) continue;
    const away = widths[street.rank] / 2 + 3;
    for (let i = 1; i < street.points.length; i++) {
      const [a, b] = [street.points[i - 1], street.points[i]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 9; s < long - 6; s += 15) {
        for (const side of [-1, 1]) {
          if (roll() < 0.35) continue;
          const p: Point = [
            a[0] + ((b[0] - a[0]) * s - (b[1] - a[1]) * away * side) / long,
            a[1] + ((b[1] - a[1]) * s + (b[0] - a[0]) * away * side) / long,
          ];
          if (free(p) && !wet(p)) put(...p);
        }
      }
    }
  }
  return new Float32Array(out);
}

export function boats(plan: Plan): Float32Array {
  const roll = dice(11);
  const out: number[] = [];
  const lines = plan.piers.filter((pier) => !pier.closed && pier.points.length >= 2);
  for (const { points } of lines) {
    const [a, b] = [points[0], points.at(-1)!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 8 || long > 60) continue;
    if (roll() < 0.25) continue;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const length = Math.min(long * 0.95, 30) * (0.75 + roll() * 0.25);
    const off = 1.6 + length * 0.15;
    const side = roll() < 0.5 ? 1 : -1;
    out.push(
      (a[0] + b[0]) / 2 - Math.sin(angle) * off * side,
      (a[1] + b[1]) / 2 + Math.cos(angle) * off * side,
      0,
      angle + (roll() < 0.5 ? Math.PI : 0),
      0.96,
      0.97,
      0.98,
      length,
    );
  }
  return new Float32Array(out);
}

export { FLOOR };
