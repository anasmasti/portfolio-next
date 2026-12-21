import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Camera,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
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
import Sparks, { discs } from "./Sparks";
import Shader from "./Shader";

const home = new Vector3(-1, 6.6, 30);
const middle = new Vector3(0.1, 0, 0);
/** Where each hole rests. The pair is close enough to share its matter. */
const gaze = new Vector3();
const zero = new Vector2();
const level = discs.map((n) => n.clone());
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
 * Light is bent by both masses, and a little by the pointer. The two discs
 * turn like gears, so between the holes both streams run the same way: they
 * are pressed into one river, white along the seam where they meet.
 */
const fragmentShader = (steps: number, reach: string) => `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uAim, uRoll, uDive, uWide, uFelt, uEnergy, uBorn, uReach;
uniform vec3 uCam, uTarget, uP1, uP2, uRay, uN1, uN2, uLook;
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
float ring(float near) { return exp(-max(0., near - 1.5) * 6.) * smoothstep(1.5, 1.8, near); }
// One layer of stars: few are bright, and every one has its own warmth.
vec3 stars(vec3 d, float fine, float share, float sharp) {
  vec3 q = d * fine, i = floor(q), f = fract(q) - .5;
  float r = hash(i);
  if (r < 1. - share) return vec3(0);
  float a = hash(i + 19.), b = hash(i + 47.);
  f += (vec3(a, b, fract(a * 7.3 + b)) - .5) * .5;
  float blink = .82 + .18 * sin(uTime * (.6 + b * 1.6) + a * 40.);
  vec3 tint = mix(vec3(.62, .74, 1.), vec3(1., .80, .62), smoothstep(.45, 1., b));
  return tint * exp(-dot(f, f) * sharp) * pow(a, 5.) * blink;
}
// Everything behind the holes: a river of far stars, the gas that lies in it,
// violet around one hole and blue around the other, and dust in front.
vec3 space(vec3 d, vec3 seen) {
  // Three depths: the stars hardly move, the gas drifts and churns, the dust in
  // front slides past. None of it is tied to the holes.
  vec3 far = normalize(d - uLook * .004), deep = normalize(mix(seen, d, .25) - uLook * .016 + vec3(uTime * .0011, 0., 0.));
  // The gas lies far off to one side of the holes and is bent only a little.
  vec3 w = deep * 6.4 + 1.5 * vec3(noise(deep * 3.1 + 2. + uTime * .008), noise(deep * 3.1 + 17.), noise(deep * 3.1 + 31. - uTime * .006));
  float wide = noise(w * .62 + 5.), gas = noise(w) * .48 + noise(w * 2.3 + 7.) * .28 + noise(w * 5.1 + 13.) * .15 + noise(w * 11. + 23.) * .09;
  float lat = dot(deep, vec3(-.46, .865, -.19)) + (wide - .5) * .20, river = exp(-lat * lat * 30.);
  float cloud = smoothstep(.36, .78, gas) * river;
  float dust = smoothstep(.44, .70, noise(w * 1.5 + 43.) * .6 + noise(w * 3.7 + 51.) * .4) * river;
  float side = smoothstep(-.34, .34, deep.x + (wide - .5) * .5);
  vec3 back = mix(vec3(.20, .09, .30), vec3(.05, .13, .18), side), front = mix(vec3(.46, .28, .52), vec3(.16, .32, .38), side);
  vec3 c = mix(back, front, smoothstep(.50, .86, gas)) * cloud * .13 + vec3(.40, .36, .58) * river * river * gas * .022
    + vec3(1., .66, .30) * exp(-dot(deep - vec3(-.10, -.43, -.90), deep - vec3(-.10, -.43, -.90)) * 60.) * (.4 + gas) * .06;
  c *= 1. - dust * .82;
  float veil = 1. - dust * .7;
  c += stars(far, 190., .020 + .10 * river, 34.) * .95 * veil + stars(far, 92., .012 + .012 * river, 70.) * 2.3 * veil + stars(far, 34., .010, 460.) * 5.
    + stars(far, 260., .5 * exp(-dot(far - vec3(-.10, -.43, -.90), far - vec3(-.10, -.43, -.90)) * 14.), 40.) * vec3(1., .82, .6) * 1.4;
  return c;
}
// The bend a ray still has ahead of it on its way out, from one hole at o.
vec3 tail(vec3 o, vec3 v) {
  float r = length(o), x = -dot(o, v) / r; vec3 near = o + v * x * r; float b = max(length(near), 1.6);
  return near / b * (2. / b + 2.95 / (b * b)) * (.5 - .75 * (x - x * x * x / 3.));
}
// The flow around one hole, as a pattern wound into a spiral.
vec2 wound(float turn, float r, float seed) {
  vec2 k = vec2(cos(turn), sin(turn));
  float wide = noise(vec3(k * 2.3, r * 2.2 + seed)) * .62 + noise(vec3(k * 5.2, r * 5.4 + seed)) * .38;
  float fine = noise(vec3(k * 3.4, r * 15. + seed)) * .6 + noise(vec3(k * 6., r * 34. + seed)) * .4;
  return vec2(smoothstep(.20, .84, wide), fine * fine * 1.7);
}
// Inner matter laps outer matter, so a single pattern would wind up into hair.
// Two of them take turns instead, each one fading before it is worn out.
vec2 flow(vec3 q, vec3 n, float r, float spin) {
  vec3 u = normalize(cross(n, vec3(1, 0, 0))), v = cross(n, u);
  float turn = atan(dot(q, v), dot(q, u)) + spin * 6.5 / sqrt(r), lap = uTime / 7.;
  float speed = spin * 3.4 * 7. / (r * sqrt(r)), a = fract(lap), b = fract(lap + .5);
  return mix(
    wound(turn + speed * (a - .5), r, floor(lap) * 7.3),
    wound(turn + speed * (b - .5), r, floor(lap + .5) * 7.3 + 41.), abs(a * 2. - 1.));
}
// Dusty violet for Anas Masti, sea teal for Muzvn00. Only the last turn runs pale.
vec3 glowOf(float heat, float cold) {
  vec3 hot = mix(vec3(.82, .58, .86), vec3(.52, .84, .88), cold);
  vec3 warm = mix(vec3(.34, .13, .52), vec3(.08, .27, .32), cold);
  vec3 far = mix(vec3(.11, .035, .14), vec3(.02, .07, .085), cold);
  return mix(mix(far, warm, smoothstep(.08, .52, heat)), hot, smoothstep(.62, 1.25, heat));
}
// How far a point is from the seam between the two streams. It never moves:
// only what flows along it does.
float seamAt(float ca, float cs) {
  return ca + cs * .16 + sin(cs * .58) * .30 + (noise(vec3(cs * .8, ca * .7, 9.)) - .5) * .24;
}
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y * uWide;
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
  p += v * hash(vec3(gl_FragCoord.xy, 7.)) * .10;
  for (int i = 0; i < ${steps}; i++) {
    vec3 a = p - uP1, b = p - uP2, c = p - C;
    float rr1 = dot(a, a), rr2 = dot(b, b), r1 = sqrt(rr1), r2 = sqrt(rr2), r0 = min(r1, r2);
    // Nothing that falls this deep comes back.
    if (r0 < 1.45) { eaten = true; break; }
    if (r0 > 13. && dot(c, v) > 0.) break;
    near1 = min(near1, r1); near2 = min(near2, r2);
    float ds = clamp(r0 * ${reach}, .05, 1.5);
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
    if (h * k < 0.) {
      vec3 z = mix(p, q, h / (h - k)), n = normalize(mix(n1, n2, w0));
      // The pointer drags matter around with it.
      vec3 away = z - uCam - uRay * dot(z - uCam, uRay); float touch = exp(-dot(away, away) * .42) * uFelt;
      z += cross(uRay, away) * touch * (.35 + uEnergy * .45) - away * touch * .25;
      vec3 q1 = z - uP1, q2 = z - uP2, o = z - C; float d1 = length(q1), d2 = length(q2);
      if (min(d1, d2) < 10.6) {
      float za = dot(o, ax), zs = dot(o, side), seam = seamAt(za, zs);
      // Each disc ends at the seam and is pressed together on its way there.
      float soft = .55 + .10 * zs * zs;
      float in1 = smoothstep(1.85, 2.6, d1) * smoothstep(uReach, 2.4, d1) * smoothstep(soft, -soft * .6, seam);
      float in2 = smoothstep(1.85, 2.6, d2) * smoothstep(uReach, 2.4, d2) * smoothstep(-soft, soft * .6, seam);
      // At the very first moment light runs outward from both edges.
      in1 *= smoothstep(0., 2.4, uBorn * 11. + .6 - d1); in2 *= smoothstep(0., 2.4, uBorn * 11. + .6 - d2);
      vec2 f1 = in1 > .004 ? flow(q1, n1, d1, 1.) : vec2(0.), f2 = in2 > .004 ? flow(q2, n2, d2, -1.) : vec2(0.);
      // Each hole shows its own disc, never a sliver of the other one.
      in1 *= smoothstep(2.2, 3.6, near2); in2 *= smoothstep(2.2, 3.6, near1);
      float b1 = f1.x * (.30 + 1.1 * f1.y) * in1, b2 = f2.x * (.30 + 1.1 * f2.y) * in2;
      float i1 = 2.6 / d1, i2 = 2.6 / d2, h1 = i1 * sqrt(i1), h2 = i2 * sqrt(i2);
      vec3 e1 = cross(n1, q1 / d1) * .60 / sqrt(d1 * .5), e2 = -cross(n2, q2 / d2) * .60 / sqrt(d2 * .5);
      float s1 = pow(1. / max(.45, 1. + .4 * dot(e1, v)), 2.2), s2 = pow(1. / max(.45, 1. + .4 * dot(e2, v)), 2.2);
      vec3 col = glowOf(h1, 0.) * (h1 * 1.15 + .10) * s1 * b1 * g1 + glowOf(h2, 1.) * (h2 * 1.15 + .10) * s2 * b2 * g2;
      // The river between them: strands drawn out along the seam.
      float held = max(0., exp(-zs * zs * .13) - .05) * smoothstep(2.1, 3.5, min(d1, d2)) * smoothstep(.6, 1., uBorn), river = 0., core = 0.;
      if (held > 0.) {
        float wide = .52 + .16 * smoothstep(-1., 4., zs);
        float strand = noise(vec3(seam * 5.2, zs * .75 - uTime * 1.15, 5.)) * .6 + noise(vec3(seam * 13., zs * 1.6 - uTime * 2.1, 11.)) * .4;
        river = exp(-abs(seam) / wide) * smoothstep(.26, .78, strand) * held;
        core = (bell(seam / .06) * .3 + bell(seam / .24) * .18) * held * (.2 + 1. * strand);
        vec3 mixed = mix(vec3(.40, .16, .62), vec3(.10, .32, .38), smoothstep(-.34, .34, seam));
        col += (mixed * river * 1.25 + mix(mixed, vec3(1., .92, .82), .78) * core * 1.4) * burn;
      }
      col *= 1. + touch * (.5 + uEnergy * .6);
      float depth = 1. / max(.24, abs(dot(v, n)));
      float body = b1 + b2 + river * .8 + core;
      light += through * smoothstep(1.46, 1.78, min(near1, near2)) * col * depth * .30 * (1. - .4 * smoothstep(0., 2., body));
      through *= 1. - (1. - exp(-body * depth * .8)) * .85;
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
  vec3 beyond = vec3(0);
  // Rays still this close when the steps run out are on their way in.
  if (!eaten && (empty || min(distance(p, uP1), distance(p, uP2)) > 4.)) beyond += space(v, straight)
    + vec3(.34, .14, .52) * exp(-near1 * .60) * .06 * g1 + vec3(.08, .28, .34) * exp(-near2 * .60) * .06 * g2;
  if (!eaten) beyond += (glowOf(1.2, 0.) * g1 * ring(near1) + glowOf(1.2, 1.) * g2 * ring(near2)) * .26;
  light += through * beyond * smoothstep(1.5, 1.85, min(near1, near2));
  light += front(uv) * (1. - uDive);
  light *= 1. - smoothstep(.90, 1., uDive);
  light = clamp((light * (2.51 * light + .03)) / (light * (2.43 * light + .59) + .14), 0., 1.);
  gl_FragColor = vec4(pow(light, vec3(1. / 2.2)), 1.);
}`;

/**
 * The holes are drawn small and enlarged here with a soft curve that keeps
 * edges firm (Catmull-Rom in five look-ups). Dither hides what eight bits of
 * darkness would show as bands.
 */
const enlarge = `
uniform sampler2D uPicture; uniform vec2 uSize, uRes;
// What shines spills into the dark around it, as in a lens: the smaller copies
// of the picture, spread smoothly (B-spline in four look-ups each).
vec3 spill(int level) {
  vec2 s = vec2(textureSize(uPicture, level)), p = gl_FragCoord.xy / uRes * s - .5, i = floor(p), f = p - i, g = 1. - f;
  vec2 w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., a = g * g * g / 6. + w1, b = 1. - a;
  vec2 l = (i - .5 + w1 / a) / s, r = (i + 1.5 + w3 / b) / s; float n = float(level);
  vec3 c = (textureLod(uPicture, l, n).rgb * a.x + textureLod(uPicture, vec2(r.x, l.y), n).rgb * b.x) * a.y
    + (textureLod(uPicture, vec2(l.x, r.y), n).rgb * a.x + textureLod(uPicture, r, n).rgb * b.x) * b.y;
  return c * c;
}
void main() {
  vec2 at = gl_FragCoord.xy / uRes * uSize, c = floor(at - .5) + .5, f = at - c;
  vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
  vec2 w = w1 + w2, m = (c + w2 / w) / uSize, l = (c - 1.) / uSize, r = (c + 2.) / uSize;
  vec4 sum = vec4(textureLod(uPicture, vec2(m.x, l.y), 0.).rgb, 1.) * w.x * w0.y + vec4(textureLod(uPicture, vec2(l.x, m.y), 0.).rgb, 1.) * w0.x * w.y
    + vec4(textureLod(uPicture, m, 0.).rgb, 1.) * w.x * w.y + vec4(textureLod(uPicture, vec2(r.x, m.y), 0.).rgb, 1.) * w3.x * w.y
    + vec4(textureLod(uPicture, vec2(m.x, r.y), 0.).rgb, 1.) * w.x * w3.y;
  vec3 g = fract(vec3(gl_FragCoord.xyx) * .1031); g += dot(g, g.yzx + 33.33);
  vec3 lit = clamp(sum.rgb / sum.a, 0., 1.), shine = spill(3) * .22 + spill(5) * .30 + spill(6) * .26;
  lit = 1. - (1. - lit) * (1. - min(shine, 1.));
  gl_FragColor = vec4(lit + (fract((g.x + g.y) * g.z) - .5) / 140., 1.);
}`;

/** What the shader and the sparks read. Both are drawn through this one eye. */
export function makeGate() {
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
  };
}
export type Gate = ReturnType<typeof makeGate>;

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
function makePicture() {
  const weak = isWeak();
  const uniforms = makeGate();
  const scene = new Scene();
  const material = new ShaderMaterial({
    uniforms: { ...uniforms, uNoise: { value: makeNoise() } },
    vertexShader,
    fragmentShader: fragmentShader(weak ? 56 : 96, weak ? ".19" : ".135"),
    depthTest: false,
    depthWrite: false,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  const target = new WebGLRenderTarget(4, 4, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  });
  const shown = {
    uPicture: { value: target.texture },
    uSize: { value: new Vector2(1, 1) },
    uRes: { value: new Vector2(1, 1) },
  };
  return { uniforms, scene, target, shown, eye: new Camera() };
}
const kept = new WeakMap<WebGLRenderer, ReturnType<typeof makePicture>>();
function pictureOf(gl: WebGLRenderer) {
  if (!kept.has(gl)) kept.set(gl, makePicture());
  return kept.get(gl)!;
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
    const { target, shown } = small;
    gl.getDrawingBufferSize(shown.uRes.value);
    // The light is soft, so two million rays are enough for any screen, and
    // eight hundred thousand on a phone or a small card.
    const { x: across, y: down } = shown.uRes.value;
    const share =
      Math.min(1, Math.sqrt((weak ? 8e5 : 2.1e6) / (across * down))) * quality;
    u.uRes.value.copy(shown.uRes.value).multiplyScalar(share).ceil();
    if (target.width !== u.uRes.value.x || target.height !== u.uRes.value.y)
      target.setSize(u.uRes.value.x, u.uRes.value.y);
    shown.uSize.value.copy(u.uRes.value);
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
    discs.forEach((n, i) => n.copy(level[i]).applyAxisAngle(gaze, -roll));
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
    gl.setRenderTarget(target);
    gl.render(small.scene, small.eye);
    gl.setRenderTarget(null);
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
      <Sparks gate={uniforms} count={weak ? 200 : 460} />
    </>
  );
}
