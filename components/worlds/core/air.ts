import { Color, Vector2, Vector3 } from "three";
import type { World } from "../../../lib/catalog/world";

/**
 * Uniforms every material in a world shares: one clock, one wind, one sky and
 * one pool of light that follows the pointer.
 */
export const air = {
  uTime: { value: 0 },
  /** Pointer on the ground: x, z and how strongly it is felt. */
  uTouch: { value: new Vector3(0, 0, 0) },
  uTouchColor: { value: new Color() },
  uPlayer: { value: new Vector3() },
  uLow: { value: new Color() },
  uMid: { value: new Color() },
  uHigh: { value: new Color() },
  uTop: { value: new Color() },
  /** What is left in the deepest shadow. */
  uLift: { value: new Color() },
  /** Haze per metre, and the height where it thins out. */
  uHaze: { value: new Vector2() },
};

/** Where the light comes from, the same direction the bakes used. */
export const lights: Record<
  World,
  {
    from: Vector3;
    sun: string;
    power: number;
    sky: string;
    bounce: string;
    fill: number;
    shadow: number;
    exposure: number;
  }
> = {
  anas: {
    from: new Vector3(-0.8, 0.36, 0.5),
    sun: "#ffb985",
    power: 5.2,
    sky: "#7f7bd8",
    bounce: "#d98a52",
    fill: 1.5,
    shadow: 0.5,
    exposure: 0.8,
  },
  muzvn00: {
    from: new Vector3(-0.45, 0.62, -0.6),
    sun: "#9cc6ff",
    power: 2.6,
    sky: "#34618f",
    bounce: "#b4602c",
    fill: 1.5,
    shadow: 0,
    exposure: 1.15,
  },
};

export function setAir(world: World) {
  const anas = world === "anas";
  const set = (uniform: { value: Color }, r: number, g: number, b: number) =>
    uniform.value.setRGB(r, g, b);
  if (anas) {
    set(air.uLow, 0.92, 0.42, 0.22);
    set(air.uMid, 0.52, 0.19, 0.26);
    set(air.uHigh, 0.15, 0.085, 0.3);
    set(air.uTop, 0.035, 0.035, 0.15);
    set(air.uLift, 0.024, 0.013, 0.042);
    set(air.uTouchColor, 1, 0.62, 0.3);
    air.uHaze.value.set(0.0042, 0.05);
  } else {
    set(air.uLow, 0.04, 0.105, 0.16);
    set(air.uMid, 0.022, 0.055, 0.11);
    set(air.uHigh, 0.008, 0.02, 0.052);
    set(air.uTop, 0.002, 0.005, 0.016);
    set(air.uLift, 0.005, 0.011, 0.02);
    set(air.uTouchColor, 0.25, 0.75, 1);
    air.uHaze.value.set(0.013, 0.07);
  }
}

export const noiseGLSL = `
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm2(vec2 p) { return noise2(p) * .55 + noise2(p * 2.1 + 7.) * .3 + noise2(p * 4.3 + 3.) * .15; }`;

/** The sky gradient. The haze uses the same colours, so things fade into it. */
export const skyGLSL = `
uniform vec3 uLow, uMid, uHigh, uTop;
vec3 skyAt(float h) {
  h = max(0., h);
  vec3 c = mix(uLow, uMid, smoothstep(0., .13, h));
  c = mix(c, uHigh, smoothstep(.08, .36, h));
  return mix(c, uTop, smoothstep(.3, .8, h));
}`;

export const hazeGLSL = `
uniform vec2 uHaze;
vec3 hazed(vec3 c, vec3 world) {
  vec3 d = world - cameraPosition; float far = length(d);
  float thick = uHaze.x * exp(-max(0., world.y) * uHaze.y);
  return mix(c, skyAt(d.y / far * .6), 1. - exp(-far * thick));
}`;
