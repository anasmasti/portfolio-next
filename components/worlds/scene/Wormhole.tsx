import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector2, Vector3, type Mesh, type ShaderMaterial } from "three";
import type { World } from "../../../lib/catalog/world";
import { air, noiseGLSL, skyGLSL } from "../core/air";
import { rig } from "../core/rig";
import { portalAt } from "./Sky";
import { heightAt } from "../model/terrain";
import { rift } from "../model/villages";
import Shader from "./Shader";

export type End = "gate" | World;

/** The colours of a hole, as at the entrance: dusty violet for Anas Masti, sea teal for Muzvn00. */
const hueGLSL = `
uniform float uCold;
vec3 hotHue() { return mix(vec3(.90, .66, .92), vec3(.58, .90, .94), uCold); }
vec3 warmHue() { return mix(vec3(.40, .15, .60), vec3(.09, .31, .37), uCold); }
vec3 deepHue() { return mix(vec3(.12, .04, .16), vec3(.022, .075, .09), uCold); }`;

/**
 * The way from one scene to the next: a throat of light that fills the screen
 * from its middle, bends after the pointer, runs faster with the wheel and
 * opens onto wherever it leads. It keeps the colour of the hole it belongs to,
 * on the way in and on the way out, and hides the loading of the next place.
 */
export function Tunnel({ from, to }: { from: End; to: End }) {
  const mesh = useRef<Mesh>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMix: { value: 0 },
      uExit: { value: 0 },
      uRush: { value: 0 },
      uWide: { value: 1 },
      uFilm: { value: 0 },
      uBend: { value: new Vector2() },
      uCold: { value: 0 },
    }),
    []
  );
  useFrame(({ size }, rawDelta) => {
    if (!mesh.current) return;
    mesh.current.visible = rig.tunnel > 0.001;
    if (!mesh.current.visible) {
      uniforms.uTime.value = 0;
      return;
    }
    const delta = Math.min(rawDelta, 0.05);
    const u = uniforms;
    u.uRush.value +=
      (Math.min(1, rig.pull) - u.uRush.value) * (1 - Math.exp(-delta * 4));
    rig.pull *= Math.exp(-delta * 2);
    u.uTime.value += delta * (1 + u.uRush.value * 2.6);
    u.uMix.value = rig.tunnel;
    u.uExit.value = rig.exit;
    u.uWide.value = size.width / size.height;
    u.uCold.value = +(from === "muzvn00" || to === "muzvn00");
    const here = rig.pointer.x < 5;
    u.uBend.value.x +=
      ((here ? rig.pointer.x : 0) - u.uBend.value.x) * delta * 2.4;
    u.uBend.value.y +=
      ((here ? rig.pointer.y : 0) - u.uBend.value.y) * delta * 2.4;
  });
  return (
    <mesh
      ref={mesh}
      frustumCulled={false}
      renderOrder={1000}
      visible={false}
      onBeforeRender={(gl) => {
        uniforms.uFilm.value = +!!gl.getRenderTarget();
      }}
    >
      <planeGeometry args={[2, 2]} />
      {/* Raw, so the same program serves both scenes and no change of light or
          target makes the fall wait for a new one. */}
      <Shader
        raw
        uniforms={uniforms}
        transparent
        depthTest={false}
        depthWrite={false}
        vertexShader={`attribute vec3 position; varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`}
        fragmentShader={`precision highp float;
#define saturate(a) clamp(a, 0., 1.)
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
varying vec2 vAt; uniform float uTime, uMix, uExit, uRush, uWide, uFilm; uniform vec2 uBend;
${hueGLSL}
${noiseGLSL}
float bell(float x) { return exp(-x * x); }
// Noise that closes on itself around the throat.
float around(float a, float z, float folds) {
  vec2 k = vec2(cos(a), sin(a)) * folds;
  return noise2(k + vec2(z, z * .37)) * .6 + noise2(k * 2.1 + vec2(z * 1.7, -z)) * .4;
}
void main() {
  vec2 p = vAt * vec2(uWide, 1.);
  // Far down the throat the centre drifts; near the eye it stays put.
  vec2 bend = uBend * .42 + vec2(sin(uTime * .9), cos(uTime * .7)) * .10;
  float r = length(p);
  for (int i = 0; i < 2; i++) r = length(p - bend * exp(-r * 2.1));
  vec2 q = p - bend * exp(-r * 2.1);
  float deep = .42 / max(r, .012);
  float a = atan(q.y, q.x) + deep * .22 + uTime * .16;
  float z = deep * .9 + uTime * 2.6;
  vec3 tint = mix(warmHue(), hotHue(), .35);
  float wall = around(a + (around(a, z * .6, 1.) - .5) * .9, z * .8, 2.4);
  float vein = pow(1. - abs(2. * around(a + wall * 1.6, z * 1.3, 4.6) - 1.), 9.);
  float rib = pow(.5 + .5 * sin(z * 2.4 + wall * 5.), 10.);
  // Streaks of stars drawn out by the speed.
  float lane = floor((a / 6.2832 + .5) * 360.); float seed = hash21(vec2(lane, 3.));
  float dash = fract(z * (.16 + seed * .12) + seed * 9.);
  float star = step(.86, seed) * smoothstep(0., .04, dash) * smoothstep(.34 + uRush * .4, .04, dash);
  star *= smoothstep(.5, .1, abs(fract((a / 6.2832 + .5) * 360.) - .5));
  float near = smoothstep(.02, 1.1, r);
  // Gas, with darkness between its sheets and fine threads along it.
  float silk = around(a + wall * .7, z * 2.1, 11.);
  float gas = smoothstep(.42, .9, wall * .62 + silk * .45);
  vec3 c = mix(deepHue(), warmHue(), gas) * (gas * gas * 2.3 + vein * 1.3 + rib * gas * .6 + .10) * (.1 + near * 1.1);
  c += mix(tint, vec3(1.), .65) * star * (.2 + near * 2.2);
  c += mix(tint, vec3(1.), .5) * vein * vein * gas * 1.3;
  // The light at the end, then the place itself.
  float glow = exp(-r * (6.5 - uExit * 4.)) * (1.1 + 1.6 * uRush + uExit * 3.);
  c += mix(hotHue(), warmHue(), .22) * glow * smoothstep(.4, 2., uTime);
  float edge = r + (wall - .5) * .16 * (1. - uExit);
  float mouth = uExit * uExit * 2.6;
  c += hotHue() * bell((edge - mouth) / .07) * 2.4 * step(.001, uExit);
  float open = uExit > .001 ? smoothstep(mouth - .07, mouth + .05, edge) : 1.;
  float grown = uMix * uMix * 2.8;
  float shut = uMix > .999 ? 1. : smoothstep(grown, grown - .35 - .2 * uMix, edge);
  c += hotHue() * bell((edge - grown + .16) / .08) * 2. * (1. - step(.999, uMix));
  // Straight to the screen the film curve is applied here, else by the film.
  if (uFilm < .5) c = sRGBTransferOETF(vec4(AgXToneMapping(c), 1.)).rgb;
  gl_FragColor = vec4(c, open * shut);
}`}
      />
    </mesh>
  );
}

/**
 * A wormhole seen from a world: a ball of glass with the two black holes of
 * the gate inside it. One hangs in the sky, one stands where the visitor
 * arrived. Both lead to the gate and nowhere else.
 */
export function Mouth({
  world,
  sky = false,
  onAim,
}: {
  world: World;
  sky?: boolean;
  onAim?: (aimed: boolean) => void;
}) {
  const ball = useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const aimed = useRef(false);
  const screen = useMemo(() => new Vector3(), []);
  const uniforms = useMemo(
    () => ({
      ...air,
      uAwake: { value: 0 },
      uFar: { value: +sky },
      uCold: { value: +(world === "muzvn00") },
    }),
    [sky, world]
  );
  useFrame(({ camera, size }, delta) => {
    if (!ball.current || !material.current) return;
    const { position } = ball.current;
    let now: boolean;
    if (sky) {
      portalAt(position, size.width < size.height).add(camera.position);
      screen.copy(position).project(camera);
      const away = Math.hypot(
        (rig.pointer.x - screen.x) * (size.width / size.height),
        rig.pointer.y - screen.y
      );
      now = screen.z < 1 && away < 0.3 && rig.fall === 0;
    } else {
      const [x, z] = rift[world];
      position.set(x, heightAt(world, x, z) + 1.75, z);
      now = Math.hypot(rig.player.x - x, rig.player.z - z) < 5;
    }
    ball.current.quaternion.copy(camera.quaternion);
    if (now !== aimed.current) {
      aimed.current = now;
      onAim?.(now);
    }
    const { uAwake } = material.current.uniforms;
    const want = Math.max(+now, rig.lift, rig.fall);
    uAwake.value += (want - uAwake.value) * Math.min(1, delta * 4);
    ball.current.scale.setScalar(1 + uAwake.value * (sky ? 0.22 : 0.08));
  });
  return (
    <mesh ref={ball} renderOrder={sky ? -2 : 5} frustumCulled={false}>
      <planeGeometry args={sky ? [58, 58] : [6, 6]} />
      <Shader
        ref={material}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        vertexShader={`varying vec2 vAt; void main() { vAt = position.xy / ${sky ? "29." : "3."}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`}
        fragmentShader={`varying vec2 vAt; uniform float uTime, uAwake, uFar;
${hueGLSL}
${noiseGLSL}${skyGLSL}
const float R = .56;
float bell(float x) { return exp(-x * x); }
vec3 hole(vec2 p, vec2 at, float spin, vec3 near, vec3 far) {
  vec2 d = p - at; d = vec2(d.x + d.y * .25 * spin, d.y - d.x * .25 * spin); float r = length(d * vec2(1., 2.5)), core = length(d);
  float a = atan(d.y * 2.5, d.x) * spin - uTime * .9 / (r + .25) + 4. / (r + .2);
  float arm = .45 + .55 * noise2(vec2(cos(a), sin(a)) * 2.2 + r * 3.);
  float disc = smoothstep(.15, .24, r) * exp(-r * 3.1) * arm * 3.4;
  vec3 c = mix(far, near, exp(-r * 4.)) * disc;
  c += near * bell((core - .165) / .022) * .9;
  return c * smoothstep(.12, .16, max(core, r * .62 * step(d.y, 0.)));
}
// The gate: both holes, the fire between them and a few stars.
vec3 gate(vec2 p) {
  vec3 c = hole(p, vec2(-.42, -.06), 1., vec3(1.1, .8, 1.1), vec3(.40, .16, .62)) + hole(p, vec2(.42, .08), -1., vec3(.72, 1.1, 1.15), vec3(.10, .32, .38));
  c += vec3(.92, .80, .86) * exp(-p.x * p.x * 60. - p.y * p.y * 9.) * (.5 + .5 * noise2(vec2(uTime * 3., p.y * 6. - uTime * 2.)));
  vec2 g = p * 17.; float s = hash21(floor(g));
  return c + step(.93, s) * exp(-dot(fract(g) - .5, fract(g) - .5) * 40.) * vec3(.88, .84, .80);
}
void main() {
  vec2 p = vAt; float r = length(p);
  if (r > 1.) discard;
  float wobble = (noise2(p * 4. + uTime * .4) - .5) * .02 * (1. + uAwake);
  float k = (r + wobble) / R;
  vec3 c = vec3(0.); float a = 0.;
  if (k < 1.) {
    // All of the other sky is folded into the ball, most of it near the rim.
    float fold = 1. / sqrt(max(.03, 1. - k * k));
    vec2 q = p / R * mix(.62, 1., k * k) * (.72 + .28 * fold);
    q += vec2(sin(uTime * .3), cos(uTime * .23)) * .05;
    c = gate(q) * (1.25 + uAwake * .9) * smoothstep(1., .86, k);
    c += warmHue() * pow(k, 7.) * .5;
    a = 1.;
  }
  // Light that only just escaped, and what is bent around the outside.
  float ring = bell((k - 1.) / .035);
  c += mix(hotHue(), warmHue(), .25) * ring * (1.5 + uAwake * 1.6);
  float halo = smoothstep(1., .1, (r - R) / (1. - R)) * step(1., k);
  float swirl = noise2(vec2(atan(p.y, p.x) * 3. + r * 9. - uTime * .5, r * 10. - uTime * .7));
  c += mix(warmHue(), hotHue(), .3) * halo * halo * (.10 + .34 * swirl * (.4 + uAwake));
  a = max(a, clamp(ring + halo * halo * (.10 + .3 * swirl), 0., 1.));
  gl_FragColor = vec4(c, a * smoothstep(1., .9, r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}
      />
    </mesh>
  );
}
