// Draws the city: a white model on a table, with the sun of the hour and one order in orange.
import { lightAt } from './light.ts';
import { box, clamp, lookAt, multiply, perspective, project, type Mat4, type Vec3 } from './math.ts';
import {
  boat,
  boats,
  COPY,
  footprints,
  ground,
  parcel,
  scooter,
  STANDING,
  Standing,
  THING,
  towers,
  tree,
  trees,
  viaduct,
} from './mesh.ts';
import { floorAt, middle, type Door, type Plan, type Point } from './plan.ts';
import * as code from './shaders.ts';

export interface Camera {
  target: Vec3;
  /** How far the eye is away, in metres. */
  away: number;
  /** 0 looks along the street, π/2 straight down. */
  pitch: number;
  /** Which way is up in the picture: 0 is east, π/2 north. */
  heading: number;
  fov?: number;
  /** Moves the target away from the middle of the picture, in halves of its width and height. */
  shift?: [number, number];
}

export interface Copy {
  at: Vec3;
  angle: number;
  color: Vec3;
  size: number;
}

export interface Picture {
  camera: Camera;
  hour: number;
  /** Seconds, for what moves by itself. */
  time: number;
  scooters?: Copy[];
  /** The one that everything is about. It is seen through walls. */
  mine?: Copy & { kind: 'scooter' | 'parcel' };
  /** How far along the route the rider is. */
  done?: number;
  /** How high above the street the lift is, once the rider is in the tower. */
  lift?: number;
}

type Program = { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

const ORANGE: Vec3 = [1, 0.105, 0.012];
const paints = (night: number): number[] => {
  const day = [[0, 0, 0], [0.64, 0.67, 0.69], [0, 0, 0], [0.84, 0.74, 0.55], [0.4, 0.56, 0.4], [0.78, 0.78, 0.76], [0.5, 0.53, 0.56], [0.36, 0.39, 0.43], [0.27, 0.3, 0.34], [0.86, 0.8, 0.7], [0.3, 0.32, 0.35]]; // prettier-ignore
  const dark = [[0, 0, 0], [0.42, 0.46, 0.54], [0, 0, 0], [0.5, 0.46, 0.42], [0.24, 0.34, 0.3], [0.5, 0.5, 0.54], [0.4, 0.42, 0.47], [0.36, 0.38, 0.43], [0.32, 0.34, 0.4], [0.52, 0.5, 0.48], [0.3, 0.32, 0.36]]; // prettier-ignore
  return day.flatMap((c, i) => c.map((v, j) => v + (dark[i][j] - v) * night));
};

export class Scene {
  readonly gl: WebGL2RenderingContext;
  private readonly programs: Record<'sky' | 'flat' | 'stand' | 'dark' | 'thing' | 'thingDark' | 'route', Program>;
  private readonly quad: Mesh;
  private readonly flat: Mesh;
  private readonly stand: Mesh;
  private readonly rail: Mesh;
  private readonly things: { mesh: Mesh; copies: number }[];
  private readonly riders: { scooter: { mesh: Mesh; copies: WebGLBuffer }; parcel: { mesh: Mesh; copies: WebGLBuffer } };
  private readonly route: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number };
  private readonly glow: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number };
  /** How many of its points are the floor. The others are the way of the lift. */
  private slab = 0;
  private readonly shade: { texture: WebGLTexture; frame: WebGLFramebuffer; size: number };
  private readonly map: WebGLTexture;
  private readonly plan: Plan;
  private chosen = -1;
  private shadeFor = '';
  private shadeView: Mat4 = new Float32Array(16);
  view: Mat4 = new Float32Array(16);
  private eye: Vec3 = [0, 0, 0];

  constructor(canvas: HTMLCanvasElement, plan: Plan, options: { shade?: number } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser cannot draw the city.');
    this.gl = gl;
    this.plan = plan;
    const make = (v: string, f: string): Program => {
      const program = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
        const shader = gl.createShader(kind)!;
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      } // prettier-ignore
      ['aAt', 'aNormal', 'aWall', 'aPlace', 'aLook', 'aFlat', 'aRoute', 'aAcross', 'aTint'].forEach((name, i) =>
        gl.bindAttribLocation(program, i, name),
      );
      gl.linkProgram(program);
      const places = new Map<string, WebGLUniformLocation | null>();
      return {
        program,
        at: (name) => {
          if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
          return places.get(name)!;
        },
      };
    };
    this.programs = {
      sky: make(code.skyV, code.skyF),
      flat: make(code.flatV, code.flatF),
      stand: make(code.standV, code.standF),
      dark: make(code.darkV, code.darkF),
      thing: make(code.thingV, code.thingF),
      thingDark: make(code.thingDarkV, code.darkF),
      route: make(code.routeV, code.routeF),
    };
    for (const [name, { program }] of Object.entries(this.programs))
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const logs = (gl.getAttachedShaders(program) ?? []).map((shader) => gl.getShaderInfoLog(shader)).join('\n');
        throw new Error(`${name}: ${gl.getProgramInfoLog(program)}\n${logs}`);
      }

    const { shapes } = this;
    this.quad = this.mesh(new Float32Array([-1, -1, 3, -1, -1, 3]), 2, [[0, 2]]);
    this.flat = this.mesh(shapes.ground, 3, [[5, 3]]);
    this.stand = this.mesh(shapes.towers, STANDING, [[0, 3], [1, 3], [2, 2]]); // prettier-ignore
    this.rail = this.mesh(shapes.viaduct, STANDING, [[0, 3], [1, 3], [2, 2]]); // prettier-ignore
    const copied = (shape: Float32Array, copies: Float32Array | null) => {
      const mesh = this.mesh(shape, THING, [[0, 3], [1, 3], [8, 1]]); // prettier-ignore
      const buffer = gl.createBuffer();
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (copies) gl.bufferData(gl.ARRAY_BUFFER, copies, gl.STATIC_DRAW);
      for (const [place, from] of [[3, 0], [4, 16]]) {
        gl.enableVertexAttribArray(place);
        gl.vertexAttribPointer(place, 4, gl.FLOAT, false, COPY * 4, from);
        gl.vertexAttribDivisor(place, 1);
      } // prettier-ignore
      return { mesh, copies: buffer };
    };
    this.things = [[tree(), shapes.trees], [boat(), shapes.boats]].map(([shape, copies]) => ({ mesh: copied(shape, copies).mesh, copies: copies.length / COPY })); // prettier-ignore
    this.riders = { scooter: copied(scooter(), null), parcel: copied(parcel(), null) };

    const dynamic = (stride: number, parts: [number, number][]) => {
      const vao = gl.createVertexArray();
      const buffer = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      this.lay(stride, parts);
      return { vao, buffer, count: 0 };
    };
    this.route = dynamic(6, [[6, 4], [7, 2]]); // prettier-ignore
    this.glow = dynamic(STANDING, [[0, 3], [1, 3], [2, 2]]); // prettier-ignore

    const size = options.shade ?? 2048;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    this.shade = { texture, frame, size };
    this.map = this.shadeMap(make(code.stampV, code.stampF), make(code.skyV, code.blurF));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private get shapes(): Record<string, Float32Array> {
    const { plan } = this;
    plan.shapes ??= {
      ground: ground(plan),
      towers: towers(plan),
      viaduct: viaduct(plan),
      trees: trees(plan),
      boats: boats(plan),
      ...footprints(plan),
    };
    return plan.shapes;
  }

  private lay(stride: number, parts: [number, number][]) {
    const { gl } = this;
    let from = 0;
    for (const [place, size] of parts) {
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride * 4, from * 4);
      from += size;
    }
  }
  private mesh(data: Float32Array, stride: number, parts: [number, number][]): Mesh {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    this.lay(stride, parts);
    return { vao, count: data.length / stride };
  }

  /** Red: right next to a wall. Green: near the coast. Blue: how much of the sky the houses hide. */
  private shadeMap(stamp: Program, blur: Program): WebGLTexture {
    const { gl, plan } = this;
    const size = 1536;
    const target = () => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      return { texture, frame };
    };
    const [one, two] = [target(), target()];
    const { built, land } = this.shapes;
    gl.viewport(0, 0, size, size);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, one.frame);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(stamp.program);
    gl.uniform2f(stamp.at('uHalf'), ...plan.half);
    gl.uniform4f(stamp.at('uMask'), 0, 1, 0, 1);
    let mesh = this.mesh(land, 3, [[5, 3]]);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    gl.colorMask(true, false, true, false);
    gl.uniform4f(stamp.at('uMask'), 1, 0, 1, 1);
    mesh = this.mesh(built, 3, [[5, 3]]);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    gl.colorMask(true, true, true, true);
    gl.useProgram(blur.program);
    gl.uniform1i(blur.at('uFrom'), 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.quad.vao);
    for (const [from, to, x, y] of [[one, two, 1, 0], [two, one, 0, 1], [one, two, 1.7, 0], [two, one, 0, 1.7]] as const) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
      gl.bindTexture(gl.TEXTURE_2D, from.texture);
      gl.uniform2f(blur.at('uStep'), x / size, y / size);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } // prettier-ignore
    return one.texture;
  }

  /** The way that is drawn on the streets, or none. */
  setRoute(points: Point[]) {
    const { gl, route } = this;
    const out: number[] = [];
    let along = 0;
    const ways = points.slice(1).map((b, i) => {
      const a = points[i];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { long, x: (b[0] - a[0]) / long, y: (b[1] - a[1]) / long };
    });
    const corner = (i: number) => {
      const [p, q] = [ways[Math.max(0, i - 1)], ways[Math.min(ways.length - 1, i)]];
      const [x, y] = [-(p.y + q.y), p.x + q.x];
      const l = Math.hypot(x, y);
      if (l < 0.3) return [-q.y, q.x];
      const stretch = Math.min(1.6, 2 / l);
      return [(x / l) * stretch, (y / l) * stretch];
    };
    for (let i = 0; i < ways.length; i++) {
      const [a, b, m, n] = [points[i], points[i + 1], corner(i), corner(i + 1)];
      const end = along + ways[i].long;
      const at = (p: Point, side: number, s: number, v: number[]) => out.push(p[0], p[1], side, s, v[0], v[1]);
      at(a, -1, along, m);
      at(b, -1, end, n);
      at(b, 1, end, n);
      at(a, -1, along, m);
      at(b, 1, end, n);
      at(a, 1, along, m); // prettier-ignore
      along = end;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, route.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW);
    route.count = out.length / 6;
  }

  /** Makes one building see-through, and lights the floor where the food is going. */
  choose(door?: Door, floor?: number) {
    const { gl, glow, plan } = this;
    this.chosen = door?.building ?? -1;
    this.shadeFor = '';
    const out = new Standing();
    const body = plan.buildings[this.chosen];
    if (door && body && floor !== undefined) {
      const z = floorAt(plan, door, floor);
      const [cx, cy] = middle(body.ring);
      const wide = body.ring.map(([x, y]): Point => [cx + (x - cx) * 1.02, cy + (y - cy) * 1.02]);
      out.block(wide, z - 1.7, z + 1.7, -1_000_000);
      this.slab = out.points.length / STANDING;
      out.beam([...door.wall, 0], [...door.wall, z], 1.5, -1_000_000);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, glow.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out.points), gl.DYNAMIC_DRAW);
    glow.count = out.points.length / STANDING;
  }

  /** Where a point of the city is in the picture, in CSS pixels, or null when it is behind the eye. */
  spot(p: Vec3): { x: number; y: number; far: number } | null {
    const canvas = this.gl.canvas as HTMLCanvasElement;
    const [x, y, w] = project(this.view, p);
    if (w <= 0) return null;
    return { x: ((x + 1) / 2) * canvas.clientWidth, y: ((1 - y) / 2) * canvas.clientHeight, far: w };
  }

  draw({ camera, hour, time, scooters = [], mine, done = 0, lift = -99 }: Picture) {
    const { gl, programs, plan } = this;
    const canvas = gl.canvas;
    const light = lightAt(hour);
    const { target, away, pitch, heading, fov = 0.5, shift = [0, 0] } = camera;
    const level = Math.cos(pitch) * away;
    this.eye = [target[0] - Math.cos(heading) * level, target[1] - Math.sin(heading) * level, target[2] + Math.sin(pitch) * away];
    const upward: Vec3 = pitch > 1.5 ? [Math.cos(heading), Math.sin(heading), 0] : [0, 0, 1];
    const near = Math.max(2, away * 0.04);
    const lens = perspective(fov, canvas.width / canvas.height, near, away * 6 + 5000, shift);
    this.view = multiply(lens, lookAt(this.eye, target, upward));

    this.castShade(light.toward, target, clamp(away * 0.62, 160, 1900));

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    const horizon = project(this.view, [this.eye[0] + Math.cos(heading) * 1e5, this.eye[1] + Math.sin(heading) * 1e5, 0]);
    gl.useProgram(programs.sky.program);
    gl.uniform3fv(programs.sky.at('uFar'), light.far);
    gl.uniform3fv(programs.sky.at('uTop'), light.top);
    gl.uniform1f(programs.sky.at('uHorizon'), clamp(horizon[1], -3, 3));
    this.show(this.quad);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shade.texture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.map);

    const lit = (p: Program) => {
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.at('uView'), false, this.view);
      gl.uniformMatrix4fv(p.at('uShade'), false, this.shadeView);
      gl.uniform3fv(p.at('uEye'), this.eye);
      gl.uniform3fv(p.at('uToward'), light.toward);
      gl.uniform3fv(p.at('uSun'), light.sun);
      gl.uniform3fv(p.at('uSky'), light.sky);
      gl.uniform3fv(p.at('uBounce'), light.bounce);
      gl.uniform3fv(p.at('uFar'), light.far);
      gl.uniform3fv(p.at('uTop'), light.top);
      gl.uniform2f(p.at('uHalf'), ...plan.half);
      gl.uniform1f(p.at('uWindows'), light.windows);
      gl.uniform1f(p.at('uLamps'), light.lamps);
      gl.uniform1f(p.at('uTime'), time);
      gl.uniform1f(p.at('uHaze'), 1 / Math.max(4200, away * 3.4));
      gl.uniform1i(p.at('uDark'), 0);
      gl.uniform1i(p.at('uGround'), 1);
      return p;
    };

    const flat = lit(programs.flat);
    gl.uniform3fv(flat.at('uPaint'), paints(light.night));
    gl.uniform3fv(flat.at('uDeep'), light.deep);
    gl.uniform3fv(flat.at('uShallow'), light.shallow);
    this.show(this.flat);

    // The way is painted on the street. Where a tower stands in front of it, it shines through.
    const pixel = (2 * Math.tan(fov / 2)) / canvas.height;
    const way = (fade: number) => {
      if (!this.route.count) return;
      const p = programs.route;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.at('uView'), false, this.view);
      gl.uniform1f(p.at('uPixel'), pixel);
      gl.uniform1f(p.at('uWide'), 6);
      gl.uniform2f(p.at('uThick'), Math.max(4, canvas.height / 160), Math.max(8, canvas.height / 75));
      gl.uniform3f(p.at('uAhead'), 1, 0.35, 0.1);
      gl.uniform3fv(p.at('uBehind'), light.night > 0.5 ? [0.66, 0.74, 0.84] : [0.07, 0.13, 0.18]);
      gl.uniform1f(p.at('uDone'), done);
      gl.uniform1f(p.at('uFade'), fade);
      gl.uniform1f(p.at('uPulse'), time * 0.35);
      gl.bindVertexArray(this.route.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.route.count);
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    way(1);
    gl.disable(gl.BLEND);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const stand = lit(programs.stand);
    gl.uniform1f(stand.at('uChosen'), this.chosen);
    gl.uniform1i(stand.at('uGhost'), 0);
    gl.uniform3fv(stand.at('uAccent'), ORANGE);
    gl.uniform3f(stand.at('uModel'), 0.9 - light.night * 0.32, 0.915 - light.night * 0.31, 0.93 - light.night * 0.27);
    gl.uniform1f(stand.at('uLift'), lift);
    const seen = mine && this.spot(mine.at);
    const scale = canvas.height / ((canvas as HTMLCanvasElement).clientHeight || canvas.height);
    if (seen && mine.kind === 'scooter')
      gl.uniform4f(stand.at('uLens'), seen.x * scale, canvas.height - seen.y * scale, canvas.height * 0.09, 0);
    else gl.uniform4f(stand.at('uLens'), 0, 0, 0, 0);
    gl.uniform1f(stand.at('uLensDeep'), seen ? seen.far - 12 : 0);
    this.show(this.stand);
    this.show(this.rail);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

    const thing = lit(programs.thing);
    gl.uniform1f(thing.at('uGlow'), 0);
    gl.uniform1f(thing.at('uFade'), 1);
    for (const { mesh, copies } of this.things) {
      gl.bindVertexArray(mesh.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.count, copies);
    }
    const copies = (rider: { mesh: Mesh; copies: WebGLBuffer }, list: Copy[]) => {
      if (!list.length) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, rider.copies);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(list.flatMap((one) => [...one.at, one.angle, ...one.color, one.size])),
        gl.DYNAMIC_DRAW,
      );
      gl.bindVertexArray(rider.mesh.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, rider.mesh.count, list.length);
    };
    copies(this.riders.scooter, scooters);

    // The part of the way that is hidden, thin and faint.
    gl.enable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    way(0.3);
    gl.enable(gl.DEPTH_TEST);

    if (this.chosen >= 0) {
      const p = lit(programs.stand);
      gl.uniform1i(p.at('uGhost'), 1);
      gl.depthMask(false);
      gl.enable(gl.CULL_FACE);
      this.show(this.stand);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(true);
      const g = lit(programs.thing);
      gl.uniform1f(g.at('uGlow'), 1);
      gl.vertexAttrib4f(3, 0, 0, 0, 0);
      gl.vertexAttrib4f(4, ...ORANGE, 1);
      gl.vertexAttrib1f(8, 0);
      const beat = 0.5 + 0.5 * Math.sin(time * 2.6);
      for (const [deep, fade] of [[false, 0.28], [true, 0.72 + 0.22 * beat]] as const) {
        if (deep) gl.enable(gl.DEPTH_TEST);
        else gl.disable(gl.DEPTH_TEST);
        gl.uniform1f(g.at('uFade'), fade);
        gl.uniform1f(g.at('uCut'), 1e6);
        gl.bindVertexArray(this.glow.vao);
        gl.drawArrays(gl.TRIANGLES, 0, this.slab);
      } // prettier-ignore
      if (lift > -50 && this.glow.count > this.slab) {
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.uniform1f(g.at('uFade'), 1);
        gl.uniform1f(g.at('uCut'), lift);
        gl.drawArrays(gl.TRIANGLES, this.slab, this.glow.count - this.slab);
        gl.disable(gl.CULL_FACE);
      }
      gl.enable(gl.DEPTH_TEST);
    }

    if (mine) {
      const p = lit(programs.thing);
      gl.uniform1f(p.at('uGlow'), 0.55);
      gl.uniform1f(p.at('uFade'), 1);
      // Its own depth, so that no wall can hide it.
      gl.clear(gl.DEPTH_BUFFER_BIT);
      copies(this.riders[mine.kind], [mine]);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  private show(mesh: Mesh) {
    this.gl.bindVertexArray(mesh.vao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, mesh.count);
  }

  /** What the sun does not reach. Only drawn again when the sun or the view has moved by enough to matter. */
  private castShade(toward: Vec3, target: Vec3, reach: number) {
    const { gl, programs, shade } = this;
    const half = 2 ** (Math.ceil(Math.log2(reach) * 2) / 2);
    const eye: Vec3 = [toward[0] * 3000, toward[1] * 3000, toward[2] * 3000];
    const turnOnly = lookAt(eye, [0, 0, 0], [0, 0, 1]);
    const middleOf = project(turnOnly, [target[0], target[1], 0]);
    // On whole points of the picture, so that edges do not crawl while the view moves.
    const grid = (half * 2) / shade.size;
    const step = grid * 64;
    const [x, y] = [Math.round(middleOf[0] / step) * step, Math.round(middleOf[1] / step) * step];
    const moved = new Float32Array(turnOnly);
    moved[12] -= x;
    moved[13] -= y;
    this.shadeView = multiply(box(half, 200, 6500), moved);
    const name = [x, y, half, ...toward.map((v) => v.toFixed(3)), this.chosen].join();
    if (name === this.shadeFor) return;
    this.shadeFor = name;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shade.frame);
    gl.viewport(0, 0, shade.size, shade.size);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    gl.useProgram(programs.dark.program);
    gl.uniformMatrix4fv(programs.dark.at('uShade'), false, this.shadeView);
    this.show(this.stand);
    this.show(this.rail);
    gl.useProgram(programs.thingDark.program);
    gl.uniformMatrix4fv(programs.thingDark.at('uShade'), false, this.shadeView);
    for (const { mesh, copies } of this.things) {
      gl.bindVertexArray(mesh.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.count, copies);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
}
