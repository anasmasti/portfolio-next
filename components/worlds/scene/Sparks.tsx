import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
  Vector3,
} from "three";
import type { Gate } from "./BlackHoles";
import Shader from "./Shader";

/**
 * Both discs are seen almost edge on, seven degrees from above. Light from
 * their far sides bends over and under each shadow, so every hole shows a
 * round shadow, the flat disc across it and a ring of light around it.
 */
export const discs = [
  new Vector3(-0.03, 1, 0.1).normalize(),
  new Vector3(0.03, 1, 0.09).normalize(),
];

const vertexShader = `
attribute vec3 aAt, aSpeed; attribute vec2 aKind;
uniform vec2 uRes; uniform float uRoll, uWide, uDive; uniform vec3 uCam, uTarget, uP1, uP2;
varying vec2 vUv; varying vec3 vColor;
vec3 f, s, u;
vec3 onScreen(vec3 p) {
  vec3 d = p - uCam; float far = dot(d, f);
  vec2 q = vec2(dot(d, s), dot(d, u)) / max(.1, far) * 1.62;
  q = q * mat2(cos(uRoll), sin(uRoll), -sin(uRoll), cos(uRoll));
  return vec3(q / uWide * 2., far);
}
// The shadows stay clean: nothing crosses them, in front or behind.
float seen(vec3 p, vec3 hole) {
  vec3 d = normalize(p - uCam), h = hole - uCam; float t = dot(h, d);
  return smoothstep(2.95, 3.4, length(h - d * t));
}
void main() {
  f = normalize(uTarget - uCam); s = normalize(cross(f, vec3(.06, 1., 0.))); u = cross(s, f);
  vec3 a = onScreen(aAt), b = onScreen(aAt - aSpeed * .045);
  vec2 along = a.xy - b.xy; float stretch = length(along);
  vec2 dir = stretch > .0001 ? along / stretch : vec2(1., 0.), wide = vec2(-dir.y, dir.x);
  float size = (.02 + aKind.y * .03) / max(1., a.z) * 1.7;
  vec2 p = mix(b.xy, a.xy, uv.x) + (uv.x * 2. - 1.) * dir * size + (uv.y * 2. - 1.) * wide * size;
  float clear = seen(aAt, uP1) * seen(aAt, uP2);
  float on = step(.01, clear) * step(.5, a.z) * step(.001, aKind.y) * smoothstep(.3, .05, uDive);
  gl_Position = vec4(p * vec2(uRes.y / uRes.x, 1.) * on + (1. - on) * 9., 0., 1.);
  vUv = uv * 2. - 1.;
  float near1 = exp(-distance(aAt, uP1) * .22), near2 = exp(-distance(aAt, uP2) * .22);
  vColor = mix(vec3(.46, .26, .72), vec3(.20, .46, .52), aKind.x);
  vColor = mix(vColor, vec3(1., .93, .86), clamp(max(near1, near2) * .9 + length(aSpeed) * .05, 0., .9)) * min(1., aKind.y * 1.6) * clear * .85;
}`;

const fragmentShader = `varying vec2 vUv; varying vec3 vColor;
void main() { float d = dot(vUv, vUv); if (d > 1.) discard; gl_FragColor = vec4(vColor * pow(1. - d, 2.2), 1.); }`;

const pull = 15;
/** Loose matter, thrown from one hole to the other and scattered by the pointer. */
export default function Sparks({ gate, count }: { gate: Gate; count: number }) {
  const cloud = useMemo(
    () => ({
      at: new Float32Array(count * 3),
      speed: new Float32Array(count * 3),
      /** Colour (0 warm, 1 cold) and brightness. */
      kind: new Float32Array(count * 2),
      life: new Float32Array(count),
      p: new Vector3(),
      v: new Vector3(),
      d: new Vector3(),
      c: new Vector3(),
      axis: new Vector3(),
      e: new Vector3(),
    }),
    [count]
  );
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(1, 1);
    const shape = new InstancedBufferGeometry();
    shape.index = plane.index;
    shape.setAttribute("position", plane.attributes.position);
    shape.setAttribute("uv", plane.attributes.uv);
    const live = (name: string, array: Float32Array, size: number) =>
      shape.setAttribute(
        name,
        new InstancedBufferAttribute(array, size).setUsage(DynamicDrawUsage)
      );
    live("aAt", cloud.at, 3);
    live("aSpeed", cloud.speed, 3);
    live("aKind", cloud.kind, 2);
    shape.instanceCount = count;
    return shape;
  }, [cloud, count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const born = useRef(false);

  useFrame((_, rawDelta) => {
    // The same slow clock as the discs.
    const delta = Math.min(rawDelta, 1 / 40) * 0.5;
    const { at, speed, kind, life, p, v, d, e, c, axis } = cloud;
    const holes = [gate.uP1.value, gate.uP2.value];
    const { uCam, uRay, uFelt, uEnergy } = gate;
    c.addVectors(holes[0], holes[1]).multiplyScalar(0.5);
    axis.subVectors(holes[1], holes[0]).normalize();
    const felt = uFelt.value * (1.5 + uEnergy.value * 7);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      p.fromArray(at, i3);
      v.fromArray(speed, i3);
      life[i] -= delta;
      if (life[i] <= 0) {
        const own = Math.random() < 0.5 ? 0 : 1;
        const crash = Math.random() < 0.12;
        if (crash) {
          // Thrown out of the collision, up and down more than sideways.
          p.copy(c).addScaledVector(axis, (Math.random() - 0.5) * 0.8);
          p.z += (Math.random() - 0.5) * 2.6;
          v.set(
            (Math.random() - 0.5) * 3,
            (Math.random() - 0.5) * 5,
            (Math.random() - 0.5) * 4
          );
        } else {
          const r = 2.4 + Math.random() ** 1.5 * 5.2;
          const a = Math.random() * Math.PI * 2;
          const round = Math.sqrt(pull / r) * (own ? -1 : 1);
          const n = discs[own];
          d.set(1, 0, 0).cross(n).negate().normalize();
          e.crossVectors(n, d);
          p.copy(holes[own])
            .addScaledVector(d, Math.cos(a) * r)
            .addScaledVector(e, Math.sin(a) * r)
            .addScaledVector(n, (Math.random() - 0.5) * 0.35);
          v.copy(d)
            .multiplyScalar(Math.sin(a) * round)
            .addScaledVector(e, -Math.cos(a) * round);
        }
        life[i] = (crash ? 0.5 : 2) + Math.random() * (crash ? 1.3 : 5);
        // The first cloud is already old, so it does not die all at once.
        if (!born.current) life[i] *= Math.random();
        kind[i * 2] = own;
        kind[i * 2 + 1] = 0;
      }
      for (const hole of holes) {
        d.subVectors(hole, p);
        const r = Math.max(0.8, d.length());
        if (r < 1.5) life[i] = 0;
        v.addScaledVector(d, (pull * delta) / (r * r * r));
      }
      if (felt > 0.02) {
        // Pushed aside and swept around the pointer's ray.
        d.subVectors(p, uCam.value);
        d.addScaledVector(uRay.value, -d.dot(uRay.value));
        const r2 = d.lengthSq();
        if (r2 < 9) {
          const force = felt * Math.exp(-r2 * 0.7) * delta;
          v.addScaledVector(d, force * 1.6);
          d.cross(uRay.value);
          v.addScaledVector(d, -force * 2.2);
        }
      }
      v.multiplyScalar(1 - 0.1 * delta);
      if (v.lengthSq() > 260) v.setLength(16);
      p.addScaledVector(v, delta);
      p.toArray(at, i3);
      v.toArray(speed, i3);
      const want = Math.min(1, life[i] * 1.6);
      kind[i * 2 + 1] += (want - kind[i * 2 + 1]) * Math.min(1, delta * 6);
    }
    born.current = true;
    for (const name of ["aAt", "aSpeed", "aKind"])
      geometry.attributes[name].needsUpdate = true;
  });
  return (
    <mesh geometry={geometry} frustumCulled={false} renderOrder={1}>
      <Shader
        uniforms={gate}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        blending={AdditiveBlending}
        transparent
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}
