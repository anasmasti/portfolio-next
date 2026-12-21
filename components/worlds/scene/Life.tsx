import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  NormalBlending,
  Vector3,
  type Group,
  type Points,
} from "three";
import { air, hazeGLSL, skyGLSL } from "../core/air";
import { rig } from "../core/rig";
import { portalAt } from "./Sky";
import Shader from "./Shader";

// A fixed scatter, so every visit draws the same air.
export const scatter = (n: number) => {
  const value = Math.sin(n * 127.1) * 43758.5453;
  return value - Math.floor(value);
};
function useScatter(count: number) {
  const geometry = useMemo(() => {
    const seeds = new Float32Array(count * 4).map((_, i) => scatter(i + 1));
    const shape = new BufferGeometry();
    shape.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(count * 3), 3)
    );
    shape.setAttribute("aSeed", new BufferAttribute(seeds, 4));
    return shape;
  }, [count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

const softPoint = `
varying vec4 vColor; varying float vSoft;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = smoothstep(1., vSoft, r) * vColor.a;
  if (a < .003) discard;
  gl_FragColor = vec4(vColor.rgb * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Grains in the wind. They part around the pointer, and near ones blur wide. */
export function Dust({
  count,
  color,
  wind,
}: {
  count: number;
  color: string;
  wind: [number, number, number];
}) {
  const geometry = useScatter(count);
  const uniforms = useMemo(
    () => ({
      ...air,
      uColor: { value: new Color(color) },
      uWind: { value: new Vector3(...wind) },
      uScale: { value: 1 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fixed for the life of a world
    []
  );
  const points = useRef<Points>(null);
  useFrame(({ size, viewport }) => {
    uniforms.uScale.value = size.height * viewport.dpr;
  });
  return (
    <points ref={points} geometry={geometry} frustumCulled={false}>
      <Shader
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        vertexShader={`attribute vec4 aSeed; varying vec4 vColor; varying float vSoft;
uniform float uTime, uScale; uniform vec3 uWind, uColor, uTouch;
void main() {
  vec3 box = vec3(32., 9., 32.);
  vec3 p = aSeed.xyz * box + uWind * uTime * (.5 + aSeed.w);
  p += vec3(sin(uTime * .7 + aSeed.w * 50.), sin(uTime * .9 + aSeed.x * 60.) * .6, cos(uTime * .6 + aSeed.y * 40.)) * .5;
  vec3 ahead = -vec3(viewMatrix[0][2], 0., viewMatrix[2][2]);
  vec3 c = cameraPosition + vec3(0., 1., 0.) + ahead * 13.;
  p = mod(p - c, box) + c - box * .5;
  p.y = mod(p.y, box.y);
  vec2 push = p.xz - uTouch.xy; float d = length(push);
  p.xz += push / (d + .2) * uTouch.z * 1.9 * exp(-d * d * .12);
  p.y += uTouch.z * exp(-d * d * .2) * .9;
  vec4 view = viewMatrix * vec4(p, 1.); float far = -view.z;
  // Out of focus close to the lens: bigger, softer, fainter.
  float blur = smoothstep(5.5, 1.2, far);
  float size = (.012 + .022 * aSeed.w * aSeed.w) * (1. + blur * 5.);
  gl_PointSize = clamp(size * uScale * 1.5 / max(.4, far), 1., 90.);
  vSoft = mix(.2, .82, blur);
  float twinkle = .55 + .45 * sin(uTime * (1.5 + aSeed.y * 3.) + aSeed.z * 90.);
  vColor = vec4(uColor * (1.1 + aSeed.x), twinkle * mix(.75, .10, blur) * smoothstep(17., 9., far) * smoothstep(.5, 1.6, far));
  gl_Position = projectionMatrix * view;
}`}
        fragmentShader={softPoint}
      />
    </points>
  );
}

const puffs = 48;
/** Sand, or water, thrown up by each step. */
export function Steps({
  color,
  wet = false,
}: {
  color: string;
  wet?: boolean;
}) {
  const geometry = useScatter(puffs);
  const last = useRef({ far: 0, slot: 0, x: 0, z: 0 });
  const uniforms = useMemo(
    () => ({
      uTime: air.uTime,
      uColor: { value: new Color(color) },
      uScale: { value: 1 },
    }),
    [color]
  );
  const born = useMemo(
    () => new BufferAttribute(new Float32Array(puffs).fill(-99), 1),
    []
  );
  useEffect(() => {
    geometry.setAttribute("aBorn", born);
  }, [geometry, born]);
  useFrame(({ size, viewport }) => {
    uniforms.uScale.value = size.height * viewport.dpr;
    const step = last.current;
    const { player } = rig;
    step.far += Math.hypot(player.x - step.x, player.z - step.z);
    step.x = player.x;
    step.z = player.z;
    if (step.far < 0.42 || rig.speed < 1) return;
    step.far = 0;
    const spots = geometry.attributes.position;
    for (let i = 0; i < 3; i++) {
      const slot = step.slot++ % puffs;
      spots.setXYZ(
        slot,
        player.x + (Math.random() - 0.5) * 0.35,
        player.y + 0.04,
        player.z + 0.1 + (Math.random() - 0.5) * 0.3
      );
      born.setX(slot, air.uTime.value);
    }
    spots.needsUpdate = true;
    born.needsUpdate = true;
  });
  return (
    <points geometry={geometry} frustumCulled={false}>
      <Shader
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={NormalBlending}
        premultipliedAlpha
        vertexShader={`attribute vec4 aSeed; attribute float aBorn; uniform float uTime, uScale; uniform vec3 uColor; varying vec4 vColor; varying float vSoft;
void main() {
  float age = uTime - aBorn, life = age / ${wet ? ".55" : "1.5"};
  vec3 p = position;
  p += ${
    wet
      ? "vec3((aSeed.x - .5) * 2., 2.4 * aSeed.y - 4.9 * age, (aSeed.z - .5) * 2.) * age"
      : "vec3(.55, .28 + .2 * aSeed.x, .18) * age + vec3(aSeed.y - .5, 0., aSeed.z - .5) * age * .5"
  };
  vec4 view = viewMatrix * vec4(p, 1.);
  gl_PointSize = life > 1. ? 0. : uScale * ${wet ? "(.02 + .02 * aSeed.w)" : "(.10 + .5 * sqrt(life))"} * 1.5 / -view.z;
  vSoft = ${wet ? ".5" : "0."};
  vColor = vec4(uColor, ${wet ? ".8" : ".20"} * (1. - life) * step(life, 1.));
  gl_Position = projectionMatrix * view;
}`}
        fragmentShader={softPoint}
      />
    </points>
  );
}

/** Steam over the pots, lit by the lanterns around it. */
export function Steam({ at }: { at: [number, number, number][] }) {
  const each = 7;
  const geometry = useScatter(at.length * each);
  useEffect(() => {
    const spots = geometry.attributes.position;
    for (let i = 0; i < spots.count; i++)
      spots.setXYZ(i, ...at[Math.floor(i / each)]);
    spots.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pots stay where they are
  }, [geometry]);
  const uniforms = useMemo(
    () => ({ uTime: air.uTime, uScale: { value: 1 } }),
    []
  );
  useFrame(({ size, viewport }) => {
    uniforms.uScale.value = size.height * viewport.dpr;
  });
  return (
    <points geometry={geometry} frustumCulled={false}>
      <Shader
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        vertexShader={`attribute vec4 aSeed; uniform float uTime, uScale; varying vec4 vColor; varying float vSoft;
void main() {
  float life = fract(uTime * (.16 + .06 * aSeed.w) + aSeed.x);
  vec3 p = position + vec3((aSeed.y - .5) * .2 + sin(uTime * .9 + aSeed.z * 20.) * .12 * life, life * 1.05, (aSeed.z - .5) * .2 + life * .14);
  vec4 view = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = clamp(uScale * (.10 + .42 * life) * 1.5 / max(.5, -view.z), 1., 220.);
  vSoft = 0.;
  vColor = vec4(1., .82, .66, .085 * smoothstep(0., .15, life) * pow(1. - life, 1.4) * smoothstep(1., 2.5, -view.z));
  gl_Position = projectionMatrix * view;
}`}
        fragmentShader={softPoint}
      />
    </points>
  );
}

/** Wings: storks circling a place, or pages leaving a book. */
export function Flock({
  at,
  count,
  color,
  pages = false,
}: {
  at: [number, number, number];
  count: number;
  color: string;
  pages?: boolean;
}) {
  const geometry = useMemo(() => {
    const shape = new InstancedBufferGeometry();
    // Two wings of two panels each, hinged along z.
    const points: number[] = [];
    const panel = (x0: number, x1: number, w0: number, w1: number) =>
      points.push(
        x0,
        0,
        -w0,
        x1,
        0,
        -w1,
        x1,
        0,
        w1,
        x0,
        0,
        -w0,
        x1,
        0,
        w1,
        x0,
        0,
        w0
      );
    for (const side of [-1, 1]) {
      if (pages) {
        panel(0, side * 0.5, 0.7, 0.7);
        panel(side * 0.5, side, 0.7, 0.7);
      } else {
        panel(0, side * 0.55, 0.2, 0.17);
        panel(side * 0.55, side * 1.25, 0.17, 0.02);
      }
    }
    // Neck and tail of the bird.
    if (!pages)
      points.push(
        -0.05,
        0,
        0.1,
        0.05,
        0,
        0.1,
        0,
        0,
        0.75,
        -0.06,
        0,
        0,
        0.06,
        0,
        0,
        0,
        0,
        -0.6
      );
    shape.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(points), 3)
    );
    shape.setAttribute(
      "aSeed",
      new InstancedBufferAttribute(
        new Float32Array(count * 4).map((_, i) => scatter(i + 31)),
        4
      )
    );
    shape.instanceCount = count;
    return shape;
  }, [count, pages]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const uniforms = useMemo(
    () => ({
      ...air,
      uAt: { value: new Vector3(...at) },
      uColor: { value: new Color(color) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fixed for the life of a world
    []
  );
  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <Shader
        uniforms={uniforms}
        side={DoubleSide}
        vertexShader={`attribute vec4 aSeed; uniform float uTime; uniform vec3 uAt; varying vec3 vWorld; varying float vLit;
vec3 path(float t) {
  ${
    pages
      ? `float life = fract(t * .045 + aSeed.x), a = life * 9. + aSeed.y * 6.283, r = .4 + life * life * 15.;
  return uAt + vec3(cos(a) * r - life * 5., life * 8. + sin(t * 1.3 + aSeed.z * 20.) * .35, sin(a) * r * .7);`
      : `float a = t * (.16 + .05 * aSeed.y) + aSeed.x * 6.283, r = 8. + aSeed.z * 13.;
  return uAt + vec3(cos(a) * r, aSeed.w * 5. + sin(t * .4 + aSeed.x * 30.) * 1.2, sin(a) * r * .7);`
  }
}
void main() {
  vec3 p = path(uTime), ahead = normalize(path(uTime + .12) - p);
  vec3 side = normalize(cross(vec3(0., 1., 0.), ahead)), up = cross(ahead, side);
  float beat = uTime * ${pages ? "(7. + aSeed.w * 3.)" : "(5. + aSeed.w * 2.)"} + aSeed.y * 40.;
  // Birds beat their wings, then glide.
  float power = ${pages ? ".75" : "mix(.10, .62, smoothstep(-.2, .5, sin(uTime * .5 + aSeed.z * 20.)))"};
  float lift = sin(beat) * power, tip = sin(beat - .9) * power;
  vec3 q = position; float w = abs(q.x);
  q.y = w * lift + max(0., w - .5) * tip * .9 + .12 * w;
  float size = ${pages ? ".34 * smoothstep(0., .05, fract(uTime * .045 + aSeed.x)) * smoothstep(1., .8, fract(uTime * .045 + aSeed.x))" : ".62 + .3 * aSeed.w"};
  vLit = .55 + .45 * sin(beat + sign(q.x) * 1.4);
  vec3 world = p + (side * q.x + up * q.y + ahead * q.z) * size;
  vWorld = world; gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`}
        fragmentShader={`uniform vec3 uColor; varying vec3 vWorld; varying float vLit;
${skyGLSL}${hazeGLSL}
void main() {
  gl_FragColor = vec4(hazed(uColor * mix(vec3(.45, .34, .62), vec3(1.5, 1.05, .78), vLit), vWorld), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}
      />
    </mesh>
  );
}

/** Water leaving the bowl of the fountain. */
export function Fountain({
  at,
  count = 260,
}: {
  at: [number, number, number];
  count?: number;
}) {
  const geometry = useScatter(count);
  const uniforms = useMemo(
    () => ({ uTime: air.uTime, uScale: { value: 1 } }),
    []
  );
  useFrame(({ size, viewport }) => {
    uniforms.uScale.value = size.height * viewport.dpr;
  });
  return (
    <points geometry={geometry} position={at} frustumCulled={false}>
      <Shader
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        vertexShader={`attribute vec4 aSeed; uniform float uTime, uScale; varying vec4 vColor; varying float vSoft;
void main() {
  float age = fract(uTime * .95 + aSeed.x) * .86;
  float spout = floor(aSeed.y * 8.) / 8. * 6.283 + (aSeed.z - .5) * .12;
  float speed = 1.05 + aSeed.w * .12;
  vec3 p = vec3(cos(spout) * speed * age, 1.45 + 1.7 * age - 4.2 * age * age, sin(spout) * speed * age);
  if (p.y < .6) p.y = .6;
  vec4 view = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uScale * (.018 + .014 * aSeed.w) * 1.5 / -view.z;
  vSoft = .3; vColor = vec4(vec3(1.2, 1.15, 1.35), .55);
  gl_Position = projectionMatrix * view;
}`}
        fragmentShader={softPoint}
      />
    </points>
  );
}

/** Sand lifted off the desert and drawn, turn by turn, into the hole in the sky. */
export function Stream({ from, to }: { from: string; to: string }) {
  const geometry = useScatter(900);
  const points = useRef<Points>(null);
  const uniforms = useMemo(
    () => ({
      uTime: air.uTime,
      uScale: { value: 1 },
      uFrom: { value: new Color(from) },
      uTo: { value: new Color(to) },
      uEnd: { value: new Vector3() },
    }),
    [from, to]
  );
  useFrame(({ camera, size, viewport }) => {
    points.current?.position.copy(camera.position);
    portalAt(uniforms.uEnd.value, size.width < size.height);
    uniforms.uScale.value = size.height * viewport.dpr;
  });
  return (
    <points
      ref={points}
      geometry={geometry}
      renderOrder={-1}
      frustumCulled={false}
    >
      <Shader
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        vertexShader={`attribute vec4 aSeed; uniform float uTime, uScale; uniform vec3 uEnd, uFrom, uTo; varying vec4 vColor; varying float vSoft;
void main() {
  float s = fract(uTime * (.018 + .014 * aSeed.w) + aSeed.x); float k = s * s * (3. - 2. * s);
  vec3 start = vec3(34. + aSeed.y * 30., 1., -150.);
  vec3 bend = vec3(14., 12., -150.);
  vec3 p = mix(mix(start, bend, k), mix(bend, uEnd, k), k);
  float a = aSeed.z * 6.283 + s * 16., r = mix(9. * aSeed.y + 1., 16. * (1. - s) + 4., k);
  p += vec3(cos(a) * r, sin(a) * r * mix(.18, .45, k), 0.);
  vec4 view = viewMatrix * vec4(p + cameraPosition, 1.);
  gl_PointSize = uScale * (.12 + .25 * aSeed.w * aSeed.w) * 1.5 / -view.z;
  vSoft = .1;
  vColor = vec4(mix(uFrom, uTo, smoothstep(.55, .95, s)) * 1.6, smoothstep(0., .12, s) * smoothstep(1., .9, s) * .8);
  gl_Position = projectionMatrix * view;
}`}
        fragmentShader={softPoint}
      />
    </points>
  );
}

/** Rings of signal leaving the dish. */
export function Signal({
  at,
  toward,
  color,
}: {
  at: [number, number, number];
  toward: [number, number, number];
  color: string;
}) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    group.current?.children.forEach((ring, i) => {
      const life = (clock.elapsedTime * 0.22 + i / 4) % 1;
      ring.position.z = 1.5 + life * 13;
      ring.scale.setScalar(0.35 + life * 3.4);
      const { material } = ring as unknown as { material: { opacity: number } };
      material.opacity = Math.sin(life * Math.PI) ** 2 * 0.9;
    });
  });
  useEffect(() => {
    group.current?.lookAt(new Vector3(...at).add(new Vector3(...toward)));
  }, [at, toward]);
  return (
    <group ref={group} position={at}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i}>
          <torusGeometry args={[1, 0.012, 6, 72]} />
          <meshBasicMaterial
            color={new Color(color).multiplyScalar(3)}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Rain around the camera, falling through the same box again and again. */
export function Rain({ count }: { count: number }) {
  const geometry = useMemo(() => {
    const shape = new BufferGeometry();
    const seeds = new Float32Array(count * 2 * 4);
    const ends = new Float32Array(count * 2 * 3);
    for (let i = 0; i < count; i++)
      for (const end of [0, 1]) {
        const at = i * 2 + end;
        for (let k = 0; k < 4; k++) seeds[at * 4 + k] = scatter(i * 4 + k + 5);
        ends[at * 3] = end;
      }
    shape.setAttribute("position", new BufferAttribute(ends, 3));
    shape.setAttribute("aSeed", new BufferAttribute(seeds, 4));
    return shape;
  }, [count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments geometry={geometry} frustumCulled={false}>
      <Shader
        uniforms={air}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        vertexShader={`attribute vec4 aSeed; uniform float uTime; varying float vA;
void main() {
  vec3 box = vec3(28., 14., 28.);
  vec3 p = aSeed.xyz * box - vec3(uTime * 1.1, uTime * (17. + 5. * aSeed.w), 0.);
  vec3 c = cameraPosition - vec3(viewMatrix[0][2], 0., viewMatrix[2][2]) * 12.;
  p.xz = mod(p.xz - c.xz, box.xz) + c.xz - box.xz * .5; p.y = mod(p.y, box.y);
  p += position.x * vec3(.03, .55 + .3 * aSeed.w, 0.);
  vec4 view = viewMatrix * vec4(p, 1.);
  vA = smoothstep(26., 6., -view.z) * smoothstep(.6, 2.5, -view.z) * (.35 + .65 * aSeed.w) * position.x;
  gl_Position = projectionMatrix * view;
}`}
        fragmentShader={`varying float vA; void main() { gl_FragColor = vec4(vec3(.42, .62, .85) * vA * .42, 1.); }`}
      />
    </lineSegments>
  );
}
