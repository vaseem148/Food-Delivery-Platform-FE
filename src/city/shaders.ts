const head = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
`;

/** The same for everything that is lit. */
const lit = `
uniform mat4 uView, uShade;
uniform vec3 uEye, uToward, uSun, uSky, uBounce, uFar, uTop;
uniform vec2 uHalf;
uniform float uWindows, uLamps, uTime, uHaze;
uniform sampler2DShadow uDark;
uniform sampler2D uGround;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

float sunlit(vec3 p, vec3 n) {
  vec3 s = (uShade * vec4(p + n * .9, 1.)).xyz * .5 + .5;
  if (s.x < .003 || s.y < .003 || s.x > .997 || s.y > .997 || s.z > 1.) return 1.;
  s.z -= .0009;
  vec2 px = 1. / vec2(textureSize(uDark, 0));
  float turn = hash(gl_FragCoord.xy) * 6.283;
  float sum = 0.;
  for (int i = 0; i < 6; i++) {
    float r = (float(i) + .5) / 6.;
    float a = turn + float(i) * 2.4;
    sum += texture(uDark, vec3(s.xy + vec2(cos(a), sin(a)) * sqrt(r) * 1.7 * px, s.z));
  }
  return sum / 6.;
}

vec3 haze(vec3 c, vec3 p) {
  float d = distance(p, uEye);
  float f = 1. - exp(-pow(d * uHaze, 1.6));
  float edge = max(abs(p.x) / uHalf.x, abs(p.y) / uHalf.y);
  f = max(f, smoothstep(.8, 1.03, edge));
  return mix(c, uFar, f);
}

vec4 screen(vec3 c) {
  c = c * (1. + c * .12) / (1. + c * .36);
  return vec4(pow(max(c, 0.), vec3(1. / 2.2)), 1.);
}
`;

export const skyV = `${head}
in vec2 aAt;
out vec2 vAt;
void main() { vAt = aAt; gl_Position = vec4(aAt, .99999, 1.); }`;

export const skyF = `${head}
in vec2 vAt;
uniform vec3 uFar, uTop;
uniform float uHorizon;
out vec4 color;
void main() {
  vec3 c = mix(uFar, uTop, smoothstep(0., 1.1, vAt.y - uHorizon));
  c = c * (1. + c * .12) / (1. + c * .36);
  color = vec4(pow(c, vec3(1. / 2.2)), 1.);
}`;

// ---- what lies flat -----------------------------------------------------------------------------------------------------------

export const flatV = `${head}
in vec3 aFlat;
uniform mat4 uView;
out vec3 vAt;
flat out int vPaint;
void main() {
  vAt = vec3(aFlat.xy, 0.);
  vPaint = int(aFlat.z + .5);
  gl_Position = uView * vec4(vAt, 1.);
}`;

export const flatF = `${head}${lit}
in vec3 vAt;
flat in int vPaint;
uniform vec3 uPaint[11];
uniform vec3 uDeep, uShallow;
out vec4 color;

float wave(vec2 p) {
  float t = uTime * .5;
  return sin(p.x * .21 + t) * .3 + sin(p.y * .17 - t * 1.2 + p.x * .06) * .3 + sin((p.x + p.y) * .43 + t * 1.7) * .22 + sin((p.x - p.y * 1.4) * .7 - t * 2.1) * .18;
}

void main() {
  vec2 uv = (vAt.xy / uHalf) * .5 + .5;
  vec4 ground = texture(uGround, uv);
  float open = 1. - ground.b * .62;
  float near = 1. - ground.r * .55;
  float sun = sunlit(vAt, vec3(0., 0., 1.)) * max(uToward.z, 0.);
  vec3 toEye = normalize(uEye - vAt);

  if (vPaint == 0 || vPaint == 2) {
    float inside = clamp(uv.x, 0., 1.) == uv.x && clamp(uv.y, 0., 1.) == uv.y ? ground.g : 0.;
    float shore = vPaint == 2 ? .62 : smoothstep(.02, .8, inside);
    float w = wave(vAt.xy) + (hash(floor(vAt.xy * .5)) - .5) * .12;
    float far = 1. / (1. + distance(vAt, uEye) * .0012);
    vec3 n = normalize(vec3(cos(vAt.x * .21 + uTime * .5) * .05 + w * .03, cos(vAt.y * .17 - uTime * .6) * .05 + w * .03, 1.));
    vec3 c = mix(uDeep, uShallow, shore) * (sun * .55 + .55) * (1. + w * .06 * far);
    float skim = pow(1. - max(dot(toEye, n), 0.), 4.);
    c = mix(c, mix(uFar, uTop, .35), skim * .5);
    float glint = pow(max(dot(reflect(-uToward, n), toEye), 0.), 140.);
    c += uSun * glint * .7 * sun;
    // At night the towers stand upside down in the water.
    c += vec3(1., .6, .3) * uWindows * smoothstep(.04, .6, ground.b) * (.25 + .5 * smoothstep(.1, .8, w)) * .5;
    color = screen(haze(c, vAt));
    return;
  }

  vec3 base = uPaint[vPaint];
  vec3 sky = mix(uBounce, uSky, .82) * open * near;
  vec3 c = base * (uSun * sun * near + sky);
  bool road = vPaint >= 6 && vPaint <= 8;
  float lamp = uLamps * (road ? (vPaint == 6 ? .2 : .55) : .05);
  c += vec3(1., .58, .28) * lamp * (.55 + ground.b * .9);
  color = screen(haze(c, vAt));
}`;

// ---- what stands ----------------------------------------------------------------------------------------------------------------

export const standV = `${head}
in vec3 aAt;
in vec3 aNormal;
in vec2 aWall;
uniform mat4 uView;
uniform float uChosen;
uniform bool uGhost;
out vec3 vAt, vNormal;
out vec2 vWall;
flat out float vId;
void main() {
  vAt = aAt; vNormal = aNormal; vWall = vec2(aWall.x, aAt.z);
  vId = aWall.y;
  bool chosen = uChosen >= 0. && (abs(aWall.y - uChosen) < .5 || abs(-1. - aWall.y - uChosen) < .5);
  gl_Position = chosen == uGhost ? uView * vec4(aAt, 1.) : vec4(2., 2., 2., 1.);
}`;

export const standF = `${head}${lit}
in vec3 vAt, vNormal;
in vec2 vWall;
flat in float vId;
uniform bool uGhost;
uniform vec4 uLens;
uniform float uLensDeep, uLift;
uniform vec3 uAccent, uModel;
out vec4 color;

float band(float v, float size, float thick) {
  float d = abs(fract(v / size) - .5) * size;
  float soft = fwidth(v) * .8;
  return 1. - smoothstep(thick * .5 - soft, thick * .5 + soft, d);
}

void main() {
  vec3 n = normalize(vNormal);
  vec2 uv = (vAt.xy / uHalf) * .5 + .5;
  vec4 ground = texture(uGround, uv);
  float low = smoothstep(0., 26., vAt.z);
  float ao = mix(.5, 1., low) * mix(1. - ground.b * .5, 1., smoothstep(0., 110., vAt.z));
  bool roof = n.z > .5;
  bool steel = vId < -500000.;
  float sun = max(dot(n, uToward), 0.);
  sun *= sunlit(vAt, n);
  vec3 sky = mix(uBounce, uSky, n.z * .35 + .65) * ao;
  // A wall that looks away from the sun still gets some light from the side of the sun.
  sky *= .86 + .2 * dot(n.xy, uToward.xy);

  vec3 base = uModel * (.965 + .05 * hash(vec2(vId, 3.)));
  vec3 c = base * (uSun * sun + sky);
  vec3 toEye = normalize(uEye - vAt);

  if (!roof && !steel && vId >= 0.) {
    float kind = hash(vec2(vId, 1.));
    float floorH = 3.5, pane = kind < .3 ? 1.9 : kind < .7 ? 3.1 : 4.6;
    float detail = 1. - smoothstep(.35, 1.1, max(fwidth(vWall.y) / floorH, fwidth(vWall.x) / pane) * 1.6);
    float slab = band(vWall.y, floorH, kind > .55 ? 1.25 : .8);
    float post = kind < .55 ? band(vWall.x, pane, kind < .3 ? .55 : .7) : band(vWall.x, pane * 2.2, .5);
    float glass = (1. - max(slab, post));
    float away = pow(1. - max(dot(toEye, n), 0.), 3.);
    vec3 pic = mix(vec3(.62, .72, .78) * sky * 1.25, mix(uFar, uTop, .4), .25 + away * .5) + uSun * sun * .32;
    c = mix(c, mix(c * .93, mix(c, pic, .62), glass), detail * .8 + .0);
    c *= mix(.965, 1., detail);
    // Somebody is at home.
    vec2 cell = vec2(floor(vWall.x / (kind < .3 ? pane * 2. : pane)), floor(vWall.y / floorH));
    float dice = hash(cell + vec2(vId * 7.3, vId * 1.7));
    float on = step(dice, uWindows * (.55 + kind * .7));
    float tone = hash(cell.yx + vId);
    vec3 lamp = mix(vec3(1., .5, .18), vec3(1., .8, .52), tone) * (.45 + .75 * hash(cell + 9.1));
    if (tone > .93) lamp = vec3(.6, .8, 1.) * .8;
    vec3 far = vec3(1., .62, .3) * uWindows * .26 * (.55 + kind * .7);
    c += mix(far, lamp * on * glass, detail) * smoothstep(3., 8., vAt.z) * 1.05;
  }
  if (steel) {
    c = vec3(.93, .95, .97) * (uSun * max(dot(n, uToward), 0.) + sky * 1.1) + vec3(.5, .62, 1.) * uLamps * .16;
  }
  // The red light on the highest roofs is left out on purpose: orange belongs to the order.

  float alpha = 1.;
  if (uGhost) {
    float line = band(vWall.y, 3.5, .6) * .3 + pow(1. - abs(dot(toEye, n)), 2.) * .4;
    alpha = roof ? .4 : .24 + line;
    c = mix(c, mix(uFar, vec3(1.), .5) * (1. - uLamps * .55) + .1, .4);
    c += uAccent * smoothstep(5., 0., abs(vAt.z - uLift)) * (roof ? 0. : .9);
    color = vec4(screen(haze(c, vAt)).rgb, alpha);
    return;
  }
  // The rider is seen through a tower that stands in front, but not through the low roof they ride past.
  if (uLens.z > 0.) {
    float d = distance(gl_FragCoord.xy, uLens.xy) / uLens.z;
    float before = smoothstep(0., 12., uLensDeep - 1. / gl_FragCoord.w) * smoothstep(8., 20., vAt.z);
    alpha = 1. - .94 * before * (1. - smoothstep(.55, 1., d));
  }
  color = vec4(screen(haze(c, vAt)).rgb, alpha);
}`;

export const darkV = `${head}
in vec3 aAt;
uniform mat4 uShade;
void main() { gl_Position = uShade * vec4(aAt, 1.); }`;
export const darkF = `${head}
void main() {}`;

// ---- small things -----------------------------------------------------------------------------------------------------------------

const placed = `
in vec3 aAt;
in vec3 aNormal;
in float aTint;
in vec4 aPlace;
in vec4 aLook;
vec3 placed() {
  float c = cos(aPlace.w), s = sin(aPlace.w);
  vec3 p = aAt * aLook.w;
  return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z) + aPlace.xyz;
}
`;
export const thingV = `${head}${placed}
uniform mat4 uView;
out vec3 vAt, vNormal, vTint;
void main() {
  vAt = placed();
  float c = cos(aPlace.w), s = sin(aPlace.w);
  vNormal = vec3(aNormal.x * c - aNormal.y * s, aNormal.x * s + aNormal.y * c, aNormal.z);
  vTint = aTint < .5 ? aLook.rgb : aTint < 1.5 ? vec3(.95) : vec3(.09, .11, .15);
  gl_Position = uView * vec4(vAt, 1.);
}`;
export const thingF = `${head}${lit}
in vec3 vAt, vNormal, vTint;
uniform float uGlow, uFade, uCut;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal);
  float open = 1. - texture(uGround, (vAt.xy / uHalf) * .5 + .5).b * .4;
  float sun = max(dot(n, uToward), 0.) * sunlit(vAt, n);
  vec3 c = vTint * (uSun * sun + mix(uBounce, uSky, n.z * .4 + .6) * open);
  c = mix(c, vTint * (.8 + .35 * n.z + .15 * n.x), uGlow);
  // The way of the lift: behind the bag it is there, before the bag it is only planned.
  bool ahead = uGlow > .9 && vAt.z > uCut;
  color = vec4(screen(uGlow > .5 ? c : haze(c, vAt)).rgb, ahead ? uFade * .3 : uFade);
}`;
export const thingDarkV = `${head}${placed}
uniform mat4 uShade;
void main() { gl_Position = uShade * vec4(placed(), 1.); }`;

// ---- the way there ------------------------------------------------------------------------------------------------------------------

export const routeV = `${head}
in vec4 aRoute; // x, y, side, how far along
in vec2 aAcross;
uniform mat4 uView;
uniform float uPixel, uWide;
uniform vec2 uThick;
out float vSide, vAlong;
void main() {
  vec4 mid = uView * vec4(aRoute.xy, .8, 1.);
  float half_ = .5 * clamp(uWide, uThick.x * mid.w * uPixel, uThick.y * mid.w * uPixel);
  vSide = aRoute.z; vAlong = aRoute.w;
  gl_Position = uView * vec4(aRoute.xy + aAcross * aRoute.z * half_, .8, 1.);
}`;
export const routeF = `${head}
in float vSide, vAlong;
uniform vec3 uAhead, uBehind;
uniform float uDone, uFade, uPulse;
out vec4 color;
void main() {
  float edge = 1. - smoothstep(.82, 1., abs(vSide));
  vec3 c = vAlong < uDone ? uBehind : uAhead;
  if (vAlong >= uDone) c += .22 * smoothstep(.9, 1., 1. - abs(fract(vAlong / 220. - uPulse) - .5) * 2.);
  color = vec4(c, edge * uFade * (vAlong < uDone ? .55 : 1.));
}`;

// ---- the map of shade between the houses ---------------------------------------------------------------------------------------------

export const stampV = `${head}
in vec3 aFlat;
uniform vec2 uHalf;
out float vV;
void main() { vV = aFlat.z; gl_Position = vec4(aFlat.xy / uHalf, 0., 1.); }`;
export const stampF = `${head}
in float vV;
uniform vec4 uMask;
out vec4 color;
void main() { color = vec4(vV) * uMask; }`;
export const blurF = `${head}
in vec2 vAt;
uniform sampler2D uFrom;
uniform vec2 uStep;
out vec4 color;
void main() {
  vec2 uv = vAt * .5 + .5;
  vec4 sum = vec4(0.); vec3 all = vec3(0.);
  for (int i = -16; i <= 16; i++) {
    float x = float(i);
    vec3 w = exp(-x * x / vec3(9., 130., 60.));
    vec4 s = texture(uFrom, uv + uStep * x);
    sum.rgb += s.rgb * w; all += w;
  }
  color = vec4(sum.rgb / all, 1.);
}`;
