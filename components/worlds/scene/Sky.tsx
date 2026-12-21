import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BackSide, type Mesh, type Vector3 } from "three";
import type { World } from "../../../lib/catalog/world";
import { air, lights, noiseGLSL, skyGLSL } from "../core/air";
import Shader from "./Shader";

/** The sky itself: gradient, slow clouds and stars. */
export function Sky({ world }: { world: World }) {
  const sky = useRef<Mesh>(null);
  const uniforms = useMemo(
    () => ({
      ...air,
      uStorm: { value: world === "muzvn00" ? 1 : 0 },
      uSun: { value: lights[world].from.clone().normalize() },
    }),
    [world]
  );
  useFrame(({ camera }) => {
    sky.current?.position.copy(camera.position);
  });
  return (
    // Last of the solid things, so it only fills what nothing else covers.
    <mesh ref={sky} renderOrder={5} frustumCulled={false}>
      <sphereGeometry args={[260, 32, 24]} />
      <Shader
        side={BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`}
        fragmentShader={`varying vec3 vDir; uniform float uTime, uStorm; uniform vec3 uSun;
${noiseGLSL}${skyGLSL}
void main() {
  vec3 d = normalize(vDir); float h = d.y;
  vec3 c = skyAt(h);
  vec2 q = d.xz / (abs(h) + .22);
  float cloud = fbm2(q * 1.4 + vec2(uTime * .012, 0.) + fbm2(q * 2.3 - uTime * .008) * .9);
  float there = smoothstep(.45, .85, cloud) * smoothstep(.02, .3, h);
  // Evening light: warm around the sun, and on the thin edges of the clouds.
  float toSun = max(0., dot(d, uSun)), low = 1. - smoothstep(.0, .55, h);
  float glow = (1. - uStorm) * (pow(toSun, 5.) * .35 + pow(toSun, 40.) * .6);
  c += vec3(1., .46, .18) * glow * (.35 + .65 * low);
  vec3 lit = mix(vec3(.15, .05, .085), vec3(.62, .25, .14), pow(toSun, 2.) * .8 + low * .12) * (1. - .55 * smoothstep(.7, .95, cloud));
  c += mix(lit, vec3(.012, .026, .055), uStorm) * there;
  vec2 g = vec2(atan(d.x, d.z) * 110., h * 122.); vec2 i = floor(g);
  float r = hash21(i);
  float star = step(.975, r) * exp(-dot(fract(g) - .5, fract(g) - .5) * 90.);
  star *= .6 + .4 * sin(uTime * (1. + r * 2.) + r * 900.);
  c += (1. - uStorm) * star * smoothstep(.10, .42, h) * vec3(1.5, 1.35, 1.6);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}
      />
    </mesh>
  );
}

/** Where the wormhole hangs in the sky, measured from the camera. */
export const portalAt = (target: Vector3, tall: boolean) =>
  target.set(tall ? -4 : -27, tall ? 52 : 36, -132);
