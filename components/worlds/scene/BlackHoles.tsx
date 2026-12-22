import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Camera,
  DataTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MirroredRepeatWrapping,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { seeded } from "../../audio/synth";
import { isWeak } from "../core/power";
import { rig } from "../core/rig";
import Shader from "./Shader";

/**
 * Both discs lie along the line between the holes, so their matter meets in one
 * sheet. It is seen from low above: light from the far side bends over and under
 * each shadow, which gives every hole its ring.
 */
const discs = [
  new Vector3(-0.2, 1, 0.03).normalize(),
  new Vector3(-0.23, 1, 0.05).normalize(),
];
const home = new Vector3(-1, 5.6, 30);
const middle = new Vector3(0.1, 0, 0);
/** Where each hole rests. The pair is close enough to share its matter. */
const gaze = new Vector3();
const zero = new Vector2();
/** The same two, wide and stacked: one above the other they lie level. */
const level = discs.map((n) => n.clone());
const stacked = [
  new Vector3(-0.03, 1, 0.1).normalize(),
  new Vector3(0.03, 1, 0.09).normalize(),
];
const rest = [new Vector3(-4.55, -1.15, 1), new Vector3(4.75, 1.2, -1.3)];

const vertexShader = `void main() { gl_Position = vec4(position.xy, 0., 1.); }`;

/**
 * Noise from a small picture instead of arithmetic: one look-up for what used
 * to take eight hashes. Green repeats red one slice further along z.
 */
const noiseGLSL = `
uniform sampler2D uNoise;
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  vec2 two = textureLod(uNoise, (i.xy + vec2(37., 17.) * i.z + f.xy + .5) / 256., 0.).rg;
  return mix(two.x, two.y, f.z);
}`;
function makeNoise() {
  const size = 256;
  const at = (x: number, y: number) =>
    grain[(y & (size - 1)) * size + (x & (size - 1))];
  const random = seeded(7);
  const grain = Uint8Array.from({ length: size * size }, () => random() * 256);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      data.set([at(x, y), at(x + 37, y + 17), 0, 255], (y * size + x) * 4);
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * The matter of a disc, drawn once: round it from left to right, outward from
 * bottom to top. Red is where it gathers, green the threads it is torn into.
 * One look-up in here replaces the eight that drew far less.
 */
const matter = `
${noiseGLSL}
uniform vec2 uSize;
float cloud(vec3 p) { return noise(p) * .52 + noise(p * 2.03 + 11.) * .27 + noise(p * 4.1 + 23.) * .14 + noise(p * 8.3 + 5.) * .07; }
float thread(vec3 p) { float n = 1. - abs(noise(p) * 2. - 1.); return n * n; }
void main() {
  vec2 at = gl_FragCoord.xy / uSize; float turn = at.x * 6.28318, out1 = at.y * 2.63;
  vec2 k = vec2(cos(turn), sin(turn));
  // Stirred before it is torn, so no thread runs straight for long.
  float a = cloud(vec3(k * 2.1, out1 * 3.)), b = cloud(vec3(k * 4.3 + 9., out1 * 7.));
  float o = out1 + (a - .5) * .15 + (b - .5) * .05;
  vec2 w = k + (vec2(b, a) - .5) * .22;
  float wide = cloud(vec3(w * 1.5 + 31., o * 6.4));
  float fine = thread(vec3(w * 1.9, o * 14.)) * .36 + thread(vec3(w * 4.1 + 3., o * 33.)) * .28
    + thread(vec3(w * 8.7 + 7., o * 72.)) * .21 + thread(vec3(w * 18. + 1., o * 131.)) * .15;
  gl_FragColor = vec4(smoothstep(.24, .76, wide), smoothstep(.10, .82, fine), 0., 1.);
}`;

/**
 * Light is bent by both masses, and a little by the pointer. The two discs
 * turn like gears, so between the holes both streams run the same way: they
 * are pressed into one river, white along the seam where they meet.
 */
const fragmentShader = (steps: number, reach: string) => `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uAim, uRoll, uDive, uWide, uFelt, uEnergy, uBorn, uReach;
uniform vec3 uCam, uTarget, uP1, uP2, uRay, uN1, uN2, uLook;
uniform sampler2D uMatter; uniform vec2 uShift; uniform float uGrain;
${noiseGLSL}
float bell(float x) { return exp(-x * x); }
// Nearest of all, drawn over the holes: thin dust sliding past the eye, and
// every few seconds a star that falls somewhere else.
vec3 front(vec2 uv) {
  vec2 q = uv * 1.3 - uLook.xy * .09 + vec2(uTime * .012, uTime * .004);
  float dust = smoothstep(.55, .95, noise(vec3(q * 1.6, uTime * .02)) * .65 + noise(vec3(q * 4.1, 3.)) * .35);
  vec3 c = mix(vec3(.30, .20, .40), vec3(.16, .28, .32), smoothstep(-.6, .6, uv.x)) * dust * .02;
  float at = uTime / 6.5, k = floor(at), t = fract(at) * 6.5;
  vec3 r = vec3(hash(vec3(k, 1., 2.)), hash(vec3(k, 5., 7.)), hash(vec3(k, 9., 3.)));
  if (t < .9 && r.z > .35) {
    vec2 from = vec2(r.x * 1.8 - .9, r.y * .5 + .2) * uWide, way = normalize(vec2(-.85, -.42 - r.z * .3));
    vec2 head = from + way * t * .9, o = uv - head;
    float back = clamp(-dot(o, way), 0., .22), side = length(o + way * back);
    float fade = smoothstep(0., .12, t) * smoothstep(.9, .5, t);
    c += vec3(1., .9, .78) * exp(-side * side * 9e4) * (1. - back / .22) * fade * 1.6;
  }
  return c;
}
// Brightest just outside the shadow, rising from black so its edge stays smooth.
float ring(float near) { return exp(-max(0., near - 1.5) * 16.) * smoothstep(1.5, 1.62, near); }
// One layer of stars. A star is a point however its light was bent, so each is
// drawn round in pixels of the screen: gx and gy are one pixel's step.
vec3 stars(vec3 d, vec3 gx, vec3 gy, float fine, float share, float power) {
  vec3 q = d * fine, i = floor(q), f = fract(q) - .5; gx *= fine; gy *= fine;
  float r = hash(i);
  if (r < 1. - share) return vec3(0);
  float a = hash(i + 19.), b = hash(i + 47.);
  f += (vec3(a, b, fract(a * 7.3 + b)) - .5) * .86;
  float xx = dot(gx, gx), yy = dot(gy, gy), xy = dot(gx, gy), all = max(xx * yy - xy * xy, 1e-12);
  vec2 g = vec2(dot(f, gx), dot(f, gy)), off = vec2(g.x * yy - g.y * xy, g.y * xx - g.x * xy) / all;
  float size = 1.5 - power * .06, blink = .86 + .14 * sin(uTime * (.6 + b * 1.6) + a * 40.);
  vec3 tint = b < .5 ? mix(vec3(.60, .73, 1.), vec3(1.), b * 2.) : mix(vec3(1.), vec3(1., .72, .46), b * 2. - 1.);
  return tint * exp(-dot(off, off) * size) * (.04 + pow(a, 9.) * power) * blink * smoothstep(.9, .3, sqrt(max(xx, yy)));
}
// Everything behind the holes: our own galaxy seen from the side. Far stars
// thicken into a pale band, and cold dust lies in front of it in dark lanes.
vec3 space(vec3 d, vec3 gx, vec3 gy) {
  vec3 far = normalize(d - uLook * .004), deep = normalize(d - uLook * .012 + vec3(uTime * .0006, 0., 0.));
  vec3 w = deep * 4.2; w += 1.6 * (vec3(noise(w * .9 + 2.), noise(w * .9 + 17.), noise(w * .9 + 31.)) - .5);
  // Turned at every size, or the grid the noise is made on would show.
  const mat3 T = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
  vec3 w1 = T * w * 1.3, w2 = T * w1 * 2.1, w3 = T * w2 * 2.1, w4 = T * w3 * 2.1, w5 = T * w4 * 2.1;
  float a = noise(w1 + 5.), b = noise(w2 + 7.), c1 = noise(w3 + 13.), e = noise(w4 + 23.), g = noise(w5 + 3.), k = noise(T * w5 * 2.1 + 9.);
  float soft = a * .44 + b * .27 + c1 * .15 + e * .08 + g * .04 + k * .02;
  // Lanes of dust are torn, not round: folded noise keeps their edges sharp.
  float torn = abs(a - .5) * .9 + abs(b - .5) * .55 + abs(c1 - .5) * .32 + abs(e - .5) * .2 + abs(g - .5) * .12 + abs(k - .5) * .07;
  float lat = dot(deep, vec3(-.50, .85, -.16)) + (a - .5) * .10;
  float band = exp(-lat * lat * 26.), heart = exp(-lat * lat * 120.);
  float lane = smoothstep(.40, .10, torn * 1.15 + abs(lat + .015) * 1.2) * band;
  float side = smoothstep(-.4, .4, deep.x), core = exp(-dot(deep - vec3(-.62, -.40, -.68), deep - vec3(-.62, -.40, -.68)) * 3.4);
  vec3 dusk = mix(vec3(.40, .33, .50), vec3(.26, .38, .46), side), gold = vec3(.62, .44, .44);
  vec3 c = mix(dusk, gold, clamp(core * .85 + heart * .15, 0., 1.)) * (band * .55 + heart * .6) * smoothstep(.36, .72, soft) * (.024 + core * .006);
  // Here and there young stars set the gas alight.
  c += mix(vec3(.42, .12, .30), vec3(.07, .26, .34), side) * smoothstep(.54, .80, b * .5 + c1 * .3 + e * .2) * band * .022;
  float veil = 1. - lane * .86;
  c *= veil;
  c += stars(far, gx, gy, 190., .03 + .26 * band, .35) * veil * (.35 + band * .8);
  c += stars(far, gx, gy, 83., .035 + .04 * band, 2.6) * veil + stars(far, gx, gy, 37., .07, 10.);
  return c;
}
// The bend a ray still has ahead of it on its way out, from one hole at o.
vec3 tail(vec3 o, vec3 v) {
  float r = length(o), x = -dot(o, v) / r; vec3 near = o + v * x * r; float b = max(length(near), 1.6);
  return near / b * (2. / b + 2.95 / (b * b)) * (.5 - .75 * (x - x * x * x / 3.));
}
// What lies at one place in a disc. seed moves on to matter not seen before.
vec2 lay(float turn, float r, float seed, float lod) {
  return textureLod(uMatter, vec2(turn / 6.28318 + seed * .37, log2(r) * .38 + seed * .213), lod).rg;
}
// Inner matter laps outer matter, so a single pattern would wind up into hair.
// Two of them take turns instead, each one fading before it is worn out.
vec2 flow(vec3 q, vec3 n, float r, float spin, float lod) {
  vec3 u = normalize(cross(n, vec3(1, 0, 0))), v = cross(n, u);
  float turn = atan(dot(q, v), dot(q, u)) + spin * 3.6 / sqrt(r), lap = uTime / 7.;
  float speed = spin * 3.4 * 7. / (r * sqrt(r)), a = fract(lap), b = fract(lap + .5);
  return mix(lay(turn + speed * (a - .5), r, floor(lap), lod),
    lay(turn + speed * (b - .5), r, floor(lap + .5) + .5, lod), abs(a * 2. - 1.));
}
// Hot matter is white whatever the hole. It cools on its way out: dusty violet
// round gold for Anas Masti, sea teal round ice for Muzvn00.
vec3 glowOf(float heat, float cold) {
  vec3 ember = mix(vec3(.13, .055, .20), vec3(.015, .085, .13), cold);
  vec3 warm = mix(vec3(.46, .17, .50), vec3(.06, .32, .42), cold);
  vec3 pale = mix(vec3(1., .54, .27), vec3(.36, .78, .92), cold), white = mix(vec3(1., .88, .70), vec3(.88, .97, 1.), cold);
  vec3 c = mix(ember, warm, smoothstep(.16, .46, heat));
  return mix(mix(c, pale, smoothstep(.42, .86, heat)), white, smoothstep(.78, 1.40, heat));
}
// Matter lies thickest in its middle plane. This is how much of it a straight
// step from height a to height b passes through, exactly, however long it is.
float edge(float x) { return sign(x) * sqrt(1. - exp(-1.2732 * x * x)); }
float passed(float a, float b) { float d = b - a; return abs(d) < .02 ? exp(-a * a) : .8862 * (edge(b) - edge(a)) / d; }
// How far a point is from the seam between the two streams. It never moves:
// only what flows along it does.
float seamAt(float ca, float cs) {
  return ca + cs * .16 + sin(cs * .58) * .30 + (noise(vec3(cs * .8, ca * .7, 9.)) - .5) * .24;
}
void main() {
  vec2 uv = (gl_FragCoord.xy + uShift - .5 * uRes) / uRes.y * uWide;
  uv = mat2(cos(uRoll), sin(uRoll), -sin(uRoll), cos(uRoll)) * uv;
  vec3 f = normalize(uTarget - uCam), s = normalize(cross(f, vec3(.06, 1, 0))), u = cross(s, f);
  vec3 v = normalize(f * 1.62 + uv.x * s + uv.y * u), p = uCam, straight = v;

  vec3 across = uP2 - uP1, C = .5 * (uP1 + uP2); float apart = length(across); vec3 ax = across / apart;
  vec3 n1 = uN1, n2 = uN2;
  vec3 side = normalize(cross(normalize(n1 + n2), ax));
  float g1 = 1. - .5 * smoothstep(0., 1., uAim), g2 = 1. - .5 * smoothstep(0., 1., -uAim);
  vec3 M = uCam + uRay * max(4., dot(C - uCam, uRay));
  float pull = uFelt * (.3 + uEnergy * .4);

  vec3 light = vec3(0); float through = 1., near1 = 99., near2 = 99.; bool eaten = false;
  // A ray that passes both holes at a distance only ever meets stars.
  vec3 o1 = uP1 - p, o2 = uP2 - p; float t1 = max(0., dot(o1, v)), t2 = max(0., dot(o2, v));
  float miss1 = length(o1 - v * t1), miss2 = length(o2 - v * t2);
  bool empty = min(miss1, miss2) > 11.6;
  vec3 rest = tail(o1, v) + tail(o2, v), shortcut = normalize(v + rest);
  if (empty) { near1 = miss1; near2 = miss2; v = shortcut; }
  else {
  p += v * max(0., min(distance(p, uP1), distance(p, uP2)) - 12.);
  v = normalize(v + rest - tail(uP1 - p, v) - tail(uP2 - p, v));
  float burn = .78 + .22 * noise(vec3(uTime * .9, 3., 1.)) + uEnergy * .2;
  // Where in each step matter is looked at: elsewhere in every pixel and frame.
  float dice = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uGrain);
  for (int i = 0; i < ${steps}; i++) {
    vec3 a = p - uP1, b = p - uP2, c = p - C;
    float rr1 = dot(a, a), rr2 = dot(b, b), r1 = sqrt(rr1), r2 = sqrt(rr2), r0 = min(r1, r2);
    // Nothing that falls this deep comes back.
    if (r0 < 1.45) { eaten = true; break; }
    if (r0 > 13. && dot(c, v) > 0.) break;
    near1 = min(near1, r1); near2 = min(near2, r2);
    float ds = clamp(r0 * ${reach}, .05, 1.5);
    // Short steps where there is matter to see, long ones over it.
    float tall0 = abs(mix(dot(a, n1), dot(b, n2), smoothstep(-.42, .42, dot(a, ax) / apart - .5)));
    if (r0 < 10.6 && tall0 < .5) ds = min(ds, .22 + tall0 * 1.4);
    vec3 x1 = cross(a, v), x2 = cross(b, v);
    vec3 bend = a * (dot(x1, x1) / (rr1 * rr1 * r1)) + b * (dot(x2, x2) / (rr2 * rr2 * r2));
    if (pull > .004) {
      vec3 m = p - M, x3 = cross(m, v); float far = dot(m, m) + .55;
      bend += pull * m * dot(x3, x3) / (far * far * sqrt(far));
    }
    v = normalize(v - 1.5 * ds * bend);
    vec3 q = p + v * ds;

    // One ribbon of matter, tilted with whichever hole is nearer.
    float w0 = smoothstep(-.42, .42, dot(a, ax) / apart - .5), w1 = smoothstep(-.42, .42, dot(q - uP1, ax) / apart - .5);
    float h = mix(dot(a, n1), dot(b, n2), w0), k = mix(dot(q - uP1, n1), dot(q - uP2, n2), w1);
    float thick = .016 + .013 * r0;
    if (h * k < 0. || min(abs(h), abs(k)) < thick * 2.4) {
      float span = abs(h - k), at = h * k < 0. ? h / (h - k) : step(abs(k), abs(h));
      at = clamp(at + (dice - .5) * min(1., 2.2 * thick / max(span, 1e-4)), 0., 1.);
      vec3 z = mix(p, q, at);
      // The pointer drags matter around with it.
      vec3 away = z - uCam - uRay * dot(z - uCam, uRay); float touch = exp(-dot(away, away) * .42) * uFelt;
      z += cross(uRay, away) * touch * (.35 + uEnergy * .45) - away * touch * .25;
      vec3 q1 = z - uP1, q2 = z - uP2, o = z - C; float d1 = length(q1), d2 = length(q2);
      if (min(d1, d2) < 10.6) {
      float za = dot(o, ax), zs = dot(o, side), seam = seamAt(za, zs);
      // Each disc ends at the seam and is pressed together on its way there.
      float soft = .55 + .10 * zs * zs;
      float in1 = smoothstep(1.95, 2.75, d1) * smoothstep(uReach, uReach * .42, d1) * smoothstep(soft, -soft * .6, seam);
      float in2 = smoothstep(1.95, 2.75, d2) * smoothstep(uReach, uReach * .42, d2) * smoothstep(-soft, soft * .6, seam);
      // At the very first moment light runs outward from both edges.
      in1 *= smoothstep(0., 2.4, uBorn * 11. + .6 - d1); in2 *= smoothstep(0., 2.4, uBorn * 11. + .6 - d2);
      // Each hole shows its own disc, never a sliver of the other one.
      in1 *= smoothstep(2.2, 3.6, near2); in2 *= smoothstep(2.2, 3.6, near1);
      // Threads lean with their height, so the disc is torn through its depth too.
      float high0 = mix(h, k, at), lod = max(0., log2(distance(z, uCam) * 34. / uRes.y / min(d1, d2)));
      vec2 f1 = in1 > .004 ? flow(q1, n1, d1 + high0 * .9, 1., lod) : vec2(0.), f2 = in2 > .004 ? flow(q2, n2, d2 + high0 * .9, -1., lod) : vec2(0.);
      // Where matter gathers it also stands higher.
      float lump = f1.x * in1 + f2.x * in2, high = thick * (.45 + .95 * min(lump, 1.));
      float heat1 = 2.6 / max(d1, 1.9), heat2 = 2.6 / max(d2, 1.9);
      float b1 = (.16 + f1.x) * (.22 + 1.2 * f1.y) * in1 * (.5 + 1.1 * heat1), b2 = (.16 + f2.x) * (.22 + 1.2 * f2.y) * in2 * (.5 + 1.1 * heat2);
      // Closer in it orbits near half the speed of light, so the side coming
      // toward the eye is brighter and whiter than the side going away.
      vec3 e1 = cross(n1, q1 / d1) * sqrt(.30 / max(.6, d1 - 1.)), e2 = -cross(n2, q2 / d2) * sqrt(.30 / max(.6, d2 - 1.));
      float s1 = 1. / max(.4, 1. + dot(e1, v)), s2 = 1. / max(.4, 1. + dot(e2, v));
      float i1 = 2.6 / d1, i2 = 2.6 / d2, h1 = pow(i1, .92), h2 = pow(i2, .92);
      vec3 c1 = glowOf(h1 * s1 * (.55 + .7 * f1.y), 0.) * (h1 * h1 * h1 * .92 + h1 * .20) * (.16 + 1.5 * f1.y) * (.45 + .75 * f1.x) * s1 * s1 * g1;
      vec3 c2 = glowOf(h2 * s2 * (.55 + .7 * f2.y), 1.) * (h2 * h2 * h2 * .92 + h2 * .20) * (.16 + 1.5 * f2.y) * (.45 + .75 * f2.x) * s2 * s2 * g2;
      float body = b1 + b2; vec3 col = c1 * b1 + c2 * b2;
      // The river between them: strands drawn out along the seam.
      float held = max(0., exp(-zs * zs * .13) - .05) * smoothstep(2.1, 3.5, min(d1, d2)) * smoothstep(.6, 1., uBorn);
      if (held > 0.) {
        float wide = .52 + .16 * smoothstep(-1., 4., zs);
        float strand = noise(vec3(seam * 5.2, zs * .75 - uTime * 1.15, 5.)) * .6 + noise(vec3(seam * 13., zs * 1.6 - uTime * 2.1, 11.)) * .4;
        float river = exp(-abs(seam) / wide) * smoothstep(.26, .78, strand) * held;
        float core = (bell(seam / .06) * .3 + bell(seam / .24) * .18) * held * (.2 + 1. * strand);
        vec3 mixed = mix(vec3(.40, .16, .62), vec3(.10, .32, .38), smoothstep(-.34, .34, seam));
        col += (mixed * river * .8 + mix(mixed, vec3(1., .92, .82), .8) * core * 3.) * burn; body += river * .7 + core;
      }
      col *= 1. + touch * (.5 + uEnergy * .6);
      float met = body * passed(h / high, k / high) * ds / high * .62, taken = 1. - exp(-met);
      light += through * smoothstep(1.46, 1.78, min(near1, near2)) * col / max(body, 1e-4) * taken;
      through *= 1. - taken;
      }
    }
    // The closest each step comes, not only where it lands, so the shadow's edge is smooth.
    float m1 = length(a + v * clamp(-dot(a, v), 0., ds)), m2 = length(b + v * clamp(-dot(b, v), 0., ds));
    near1 = min(near1, m1); near2 = min(near2, m2);
    if (min(m1, m2) < 1.45) { eaten = true; break; }
    p = q;
    if (through < .03) break;
  }
  v = normalize(v + tail(uP1 - p, v) + tail(uP2 - p, v));
  // Both ways of bending agree before one takes over from the other.
  v = normalize(mix(v, shortcut, smoothstep(8.8, 11.6, min(miss1, miss2))));
  }
  // Far from both, the sky keeps still: stars stay points instead of scratches.
  float pass = max(0., min(miss1, miss2) - 2.8) / 2.4;
  v = normalize(mix(straight, v, .10 + .90 * exp(-pass * pass)));
  // What lies beyond the holes: the sky and the photon ring, light that circled
  // a hole once before escaping. Only this fades at the shadow's edge; the disc
  // in front keeps its light, or the fade would draw a dark line across it.
  vec3 beyond = vec3(0), gx = dFdx(v), gy = dFdy(v);
  // Rays still this close when the steps run out are on their way in.
  if (!eaten && (empty || min(distance(p, uP1), distance(p, uP2)) > 4.)) beyond += space(v, gx, gy);
  if (!eaten) beyond += (glowOf(1.2, 0.) * g1 * ring(near1) + glowOf(1.2, 1.) * g2 * ring(near2)) * .5;
  light += through * beyond * smoothstep(1.5, 1.85, min(near1, near2));
  light += front(uv) * (1. - uDive);
  light *= 1. - smoothstep(.90, 1., uDive);
  gl_FragColor = vec4(clamp(light, 0., 60.), 1.);
}`;

/**
 * Every frame looks through a slightly different corner of each pixel, and here
 * they are laid over each other on a finer grid than any of them was drawn on.
 * So thirty small pictures make one large one, with detail none of them had.
 * What the last ones say is held to what is there now, so nothing leaves a trail.
 */
const settle = `
uniform sampler2D uNow, uPast; uniform float uKeep, uMove; uniform vec2 uShift, uFine;
vec3 low(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); }
vec3 back(vec3 c) { return c / max(.004, 1. - max(c.r, max(c.g, c.b))); }
void main() {
  vec2 size = vec2(textureSize(uNow, 0)), p = gl_FragCoord.xy / uFine * size - uShift;
  ivec2 at = clamp(ivec2(floor(p)), ivec2(0), ivec2(size) - 1);
  vec3 sum = vec3(0), both = vec3(0), now = low(texelFetch(uNow, at, 0).rgb);
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    vec3 c = low(texelFetch(uNow, clamp(at + ivec2(x, y), ivec2(0), ivec2(size) - 1), 0).rgb); sum += c; both += c * c;
  }
  sum /= 9.; vec3 wide = sqrt(max(both / 9. - sum * sum, 0.)) * 2. + .002;
  // How close this look came to the middle of this finer pixel.
  vec2 off = (fract(p) - .5) * uFine / size; float close = exp(-dot(off, off) * 2.2);
  float fresh = (1. - uKeep) * mix(close * mix(1., 1.6, step(1.2, uFine.x / size.x)), 1., uMove);
  now = mix(now, low(textureLod(uNow, p / size, 0.).rgb), uMove);
  vec3 past = clamp(low(texelFetch(uPast, ivec2(gl_FragCoord.xy), 0).rgb), sum - wide, sum + wide);
  gl_FragColor = vec4(back(mix(past, now, clamp(fresh, 0., 1.))), 1.);
}`;

/**
 * The holes are drawn small and enlarged here with a soft curve that keeps
 * edges firm (Catmull-Rom in five look-ups). Light is still counted as light up
 * to this point, far brighter than a screen can show; this is the lens and the
 * film it falls on. Dither hides what eight bits of darkness would show as bands.
 */
const enlarge = `
uniform sampler2D uPicture; uniform vec2 uSize, uRes;
// What shines spills into the dark around it, as in a lens: the smaller copies
// of the picture, spread smoothly (B-spline in four look-ups each).
vec3 spill(int level) {
  vec2 s = vec2(textureSize(uPicture, level)), p = gl_FragCoord.xy / uRes * s - .5, i = floor(p), f = p - i, g = 1. - f;
  vec2 w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., a = g * g * g / 6. + w1, b = 1. - a;
  vec2 l = (i - .5 + w1 / a) / s, r = (i + 1.5 + w3 / b) / s; float n = float(level);
  return (textureLod(uPicture, l, n).rgb * a.x + textureLod(uPicture, vec2(r.x, l.y), n).rgb * b.x) * a.y
    + (textureLod(uPicture, vec2(l.x, r.y), n).rgb * a.x + textureLod(uPicture, r, n).rgb * b.x) * b.y;
}
void main() {
  vec2 at = gl_FragCoord.xy / uRes * uSize, c = floor(at - .5) + .5, f = at - c;
  vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
  vec2 w = w1 + w2, m = (c + w2 / w) / uSize, l = (c - 1.) / uSize, r = (c + 2.) / uSize;
  vec4 sum = vec4(textureLod(uPicture, vec2(m.x, l.y), 0.).rgb, 1.) * w.x * w0.y + vec4(textureLod(uPicture, vec2(l.x, m.y), 0.).rgb, 1.) * w0.x * w.y
    + vec4(textureLod(uPicture, m, 0.).rgb, 1.) * w.x * w.y + vec4(textureLod(uPicture, vec2(r.x, m.y), 0.).rgb, 1.) * w3.x * w.y
    + vec4(textureLod(uPicture, vec2(m.x, r.y), 0.).rgb, 1.) * w.x * w3.y;
  vec3 g = fract(vec3(gl_FragCoord.xyx) * .1031); g += dot(g, g.yzx + 33.33);
  vec3 lit = max(sum.rgb / sum.a, 0.) + spill(3) * .06 + spill(5) * .03 + spill(6) * .015;
  // Too bright for one colour spills into the others, so what burns turns white.
  lit += dot(max(lit - .8, 0.), vec3(.07));
  lit = clamp((lit * (2.51 * lit + .03)) / (lit * (2.43 * lit + .59) + .14), 0., 1.);
  gl_FragColor = vec4(pow(lit, vec3(1. / 2.2)) + (fract((g.x + g.y) * g.z) - .5) / 140., 1.);
}`;

/** What the shader reads. */
function makeGate() {
  return {
    uRes: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uAim: { value: 0 },
    uRoll: { value: 0 },
    uLook: { value: new Vector3() },
    uReach: { value: 10.4 },
    uN1: { value: discs[0] },
    uN2: { value: discs[1] },
    uDive: { value: 0 },
    uWide: { value: 1 },
    uCam: { value: home.clone() },
    uTarget: { value: middle.clone() },
    uP1: { value: rest[0].clone() },
    uP2: { value: rest[1].clone() },
    /** The pointer as a ray, how much it is over a hole and how hard it moves. */
    uRay: { value: new Vector3(0, 0, -1) },
    uFelt: { value: 0 },
    uEnergy: { value: 0 },
    /** 0 in the dark, 1 once both discs burn. */
    uBorn: { value: 0 },
    /** Where in its pixel this frame looks, and where in each step. */
    uShift: { value: new Vector2() },
    uGrain: { value: 0 },
  };
}

const warmed = new WeakMap<WebGLRenderer, PMREMGenerator>();
/**
 * Every world blurs its sky for reflections. Those shaders are slow to compile,
 * so they are compiled here, before anybody sees the gate.
 */
function warmUp(gl: WebGLRenderer) {
  if (warmed.has(gl)) return;
  const blur = new PMREMGenerator(gl);
  blur.fromScene(new Scene(), 0, 0.1, 10, { size: 128 }).dispose();
  warmed.set(gl, blur);
}

/**
 * The picture of the gate. It is kept after the gate is left: its shader takes
 * seconds to compile on some machines, and nobody should wait for that twice.
 */
function makePicture(gl: WebGLRenderer) {
  const weak = isWeak();
  const uniforms = makeGate();
  const scene = new Scene();
  const eye = new Camera();
  const pass = (
    uniforms: Record<string, { value: unknown }>,
    fragmentShader: string
  ) =>
    new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
  const noise = { value: makeNoise() };
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const draw = (material: ShaderMaterial, to: WebGLRenderTarget) => {
    quad.material = material;
    gl.setRenderTarget(to);
    gl.render(scene, eye);
    gl.setRenderTarget(null);
  };

  const wide = weak ? 1024 : 2048;
  const disc = new WebGLRenderTarget(wide, wide / 2, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    wrapS: RepeatWrapping,
    wrapT: MirroredRepeatWrapping,
  });
  const once = pass(
    { uNoise: noise, uSize: { value: new Vector2(wide, wide / 2) } },
    matter
  );
  draw(once, disc);
  once.dispose();

  const traced = pass(
    { ...uniforms, uNoise: noise, uMatter: { value: disc.texture } },
    fragmentShader(weak ? 56 : 96, weak ? ".19" : ".135")
  );
  // More light than a screen can show, so the glare knows what truly burns.
  const light = { depthBuffer: false, type: HalfFloatType };
  const now = new WebGLRenderTarget(4, 4, light);
  const pictures = [0, 1].map(
    () =>
      new WebGLRenderTarget(4, 4, {
        ...light,
        generateMipmaps: true,
        minFilter: LinearMipmapLinearFilter,
      })
  );
  const past = {
    uNow: { value: now.texture },
    uPast: { value: pictures[0].texture },
    uKeep: { value: 0 },
    uMove: { value: 0 },
    uShift: uniforms.uShift,
    uFine: { value: new Vector2(4, 4) },
  };
  const settled = pass(past, settle);
  let frame = 0;
  /** Draws one more look at the gate over the last ones. */
  const render = (keep: number, move: number) => {
    const { x, y } = uniforms.uRes.value;
    // Up to twice as fine as one look, and never finer than the screen.
    const fine = past.uFine.value
      .set(2 * x, 2 * y)
      .min(shown.uRes.value)
      .floor();
    const fresh = pictures[0].width !== fine.x || pictures[0].height !== fine.y;
    if (now.width !== x || now.height !== y) now.setSize(x, y);
    if (fresh) for (const each of pictures) each.setSize(fine.x, fine.y);
    shown.uSize.value.copy(fine);
    past.uMove.value = fresh ? 1 : move;
    frame++;
    uniforms.uShift.value.set(halton(frame % 32, 2), halton(frame % 32, 3));
    uniforms.uGrain.value = (frame * 0.61803) % 1;
    draw(traced, now);
    past.uPast.value = pictures[(frame + 1) % 2].texture;
    past.uKeep.value = fresh ? 0 : keep;
    draw(settled, pictures[frame % 2]);
    shown.uPicture.value = pictures[frame % 2].texture;
  };
  const shown = {
    uPicture: { value: pictures[0].texture },
    uSize: { value: new Vector2(1, 1) },
    uRes: { value: new Vector2(1, 1) },
  };
  return { uniforms, shown, render };
}
const kept = new WeakMap<WebGLRenderer, ReturnType<typeof makePicture>>();
function pictureOf(gl: WebGLRenderer) {
  if (!kept.has(gl)) kept.set(gl, makePicture(gl));
  return kept.get(gl)!;
}

/** Spreads the looks evenly over a pixel, around its middle. */
function halton(index: number, base: number) {
  let part = 1;
  let sum = 0;
  for (let i = index + 1; i > 0; i = Math.floor(i / base)) {
    part /= base;
    sum += part * (i % base);
  }
  return sum - 0.5;
}
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The entrance: two black holes about to merge, feeding one fire. */
export default function BlackHoles({
  quality,
  still,
  onReady,
}: {
  /** 1 for the sharpest picture, less when the frames do not keep up. */
  quality: number;
  /** For those who asked for less motion: lit from the first frame. */
  still: boolean;
  onReady: () => void;
}) {
  const frames = useRef(0);
  const { gl, scene, camera } = useThree();
  const weak = isWeak();
  const small = useMemo(() => pictureOf(gl), [gl]);
  const { uniforms } = small;
  const state = useMemo(
    () => ({
      last: new Vector2(9, 9),
      lead: new Vector2(),
      look: new Vector2(),
      dive: 0,
      old: still,
      want: new Vector3(),
      hole: new Vector3(),
      forward: new Vector3(),
      right: new Vector3(),
      up: new Vector3(),
    }),
    [still]
  );
  useEffect(() => {
    warmUp(gl);
    // The wormhole waits in the scene, so its shader is ready when it opens.
    gl.compile(scene, camera);
  }, [gl, scene, camera]);
  useFrame(({ gl, size }, rawDelta) => {
    const u = uniforms;
    const delta = Math.min(rawDelta, 0.05);
    const ease = (rate: number) => 1 - Math.exp(-rate * delta);
    // The wheel only says how deep. A spring takes the eye there, so the fall
    // has no first jolt, and whoever takes over finds it already moving.
    if (rig.sink === null)
      rig.plunge = delta ? (rig.dive - state.dive) / delta : 0;
    else {
      rig.plunge += ((rig.sink - rig.dive) * 9 - rig.plunge * 6) * delta;
      rig.dive = Math.max(0, rig.dive + rig.plunge * delta);
    }
    state.dive = rig.dive;
    // Whoever comes back from a world finds them burning already.
    if (state.old || rig.dive > 0.2) u.uBorn.value = 1;
    else if (frames.current > 3)
      u.uBorn.value += (1.02 - u.uBorn.value) * ease(1.15);
    if (u.uBorn.value >= 1) state.old = true;
    const { dive, pointer } = rig;
    // Slow and heavy. The dive itself is what makes time run.
    u.uTime.value += delta * (0.4 + u.uEnergy.value * 0.25 + dive * 0.9);
    const { shown } = small;
    gl.getDrawingBufferSize(shown.uRes.value);
    // The light is soft and every frame adds to the last, so 1.8e6 rays are
    // enough for any screen, and a third of that on a phone or a small card.
    const { x: across, y: down } = shown.uRes.value;
    const share =
      Math.min(1, Math.sqrt((weak ? 6.2e5 : 1.75e6) / (across * down))) *
      quality;
    u.uRes.value.copy(shown.uRes.value).multiplyScalar(share).ceil();
    u.uAim.value += (rig.aim - u.uAim.value) * ease(2.4);
    u.uDive.value = dive;

    // Upright screens turn the pair on its side, one world above the other.
    const tall = size.width < size.height;
    const roll = tall ? 1.42 : 0;
    const wide = tall ? 1.7 : 1;
    u.uRoll.value = roll;
    // Stacked on a phone, each disc ends before the seam would cut it in a straight line.
    u.uReach.value = tall ? 5.6 : 10.4;
    // The discs turn with the screen, so a phone sees them as a desktop does.
    gaze.copy(u.uTarget.value).sub(u.uCam.value).normalize();
    discs.forEach((n, i) =>
      n.copy((tall ? stacked : level)[i]).applyAxisAngle(gaze, -roll)
    );
    u.uWide.value = wide;

    // The pointer: where it is and how fast it goes.
    const here = pointer.x < 5;
    if (here) {
      if (state.last.x > 5) {
        state.last.copy(pointer);
        state.lead.copy(pointer);
      }
      const speed = state.last.distanceTo(pointer) / Math.max(delta, 0.001);
      u.uEnergy.value += Math.min(1, speed * 0.2) * ease(4);
      state.last.copy(pointer);
      state.lead.lerp(pointer, ease(4));
    }
    u.uEnergy.value = Math.min(1, u.uEnergy.value * Math.exp(-delta * 1.7));
    u.uEnergy.value = Math.max(u.uEnergy.value, Math.min(0.8, rig.pull));
    rig.pull *= Math.exp(-delta * 2.2);
    // The shape holds still until the pointer passes over a hole, and comes
    // back to rest once it has left.
    const near = Math.min(
      ...rig.holes.map((hole) =>
        Math.hypot(
          hole.x - ((pointer.x + 1) / 2) * size.width,
          hole.y - ((1 - pointer.y) / 2) * size.height
        )
      )
    );
    const over = here
      ? 1 - smooth(clamp((near * wide) / size.height / 0.16 - 1.25))
      : 0;
    u.uFelt.value += (over * (1 - dive) - u.uFelt.value) * ease(over ? 4 : 2.2);

    // Never a jump from one hole to the other, even when the mind changes late.
    const hole = state.hole.lerpVectors(
      u.uP1.value,
      u.uP2.value,
      (u.uAim.value + 1) / 2
    );
    const turn = Math.min(1, dive * 1.7);
    u.uTarget.value.copy(middle).lerp(hole, smooth(turn));
    u.uCam.value.copy(home);
    u.uCam.value.z -= 5 * (1 - Math.min(1, u.uBorn.value)) ** 2;
    u.uCam.value.lerp(hole, 0.97 * (1 - (1 - dive) ** 1.6));

    // The same basis the shader builds, to turn the pointer into a ray.
    const { forward, right, up } = state;
    forward.subVectors(u.uTarget.value, u.uCam.value).normalize();
    right.set(0.06, 1, 0);
    right.crossVectors(forward, right).normalize();
    up.crossVectors(right, forward);
    const px = ((state.lead.x * size.width) / size.height / 2) * wide;
    const py = (state.lead.y / 2) * wide;
    const cos = Math.cos(roll);
    const sin = Math.sin(roll);
    u.uRay.value
      .copy(forward)
      .multiplyScalar(1.62)
      .addScaledVector(right, cos * px - sin * py)
      .addScaledVector(up, sin * px + cos * py)
      .normalize();
    // The sky follows the pointer slowly and from far away; the holes do not.
    state.look.lerp(here ? state.lead : zero, ease(0.8));
    u.uLook.value
      .copy(right)
      .multiplyScalar(state.look.x)
      .addScaledVector(up, state.look.y);
    // And back: where each hole is on screen, for the names that fall into it.
    [u.uP1.value, u.uP2.value].forEach((each, i) => {
      state.want.subVectors(each, u.uCam.value);
      const far = Math.max(0.1, state.want.dot(forward));
      const x = ((state.want.dot(right) / far) * 1.62) / wide;
      const y = ((state.want.dot(up) / far) * 1.62) / wide;
      rig.holes[i].set(
        size.width / 2 + (cos * x + sin * y) * size.height,
        size.height / 2 - (cos * y - sin * x) * size.height
      );
    });
    // The faster the eye falls, the less the last pictures still say.
    const move = clamp(Math.abs(rig.plunge) * 3);
    small.render(Math.exp(-delta * 10) * (1 - 0.3 * move), move);
    if (++frames.current === 3) onReady();
  });
  return (
    <>
      <mesh frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <Shader
          uniforms={small.shown}
          vertexShader={vertexShader}
          fragmentShader={enlarge}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
