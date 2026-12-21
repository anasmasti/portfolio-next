import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { air, hazeGLSL, noiseGLSL, skyGLSL } from "../core/air";
import { cue } from "../core/ambience";
import Baked, { useModel } from "./Baked";
import { scatter } from "./Life";
import { rig } from "../core/rig";
import { outdoors } from "../model/rooms";
import Shader from "./Shader";
import { heightAt } from "../model/terrain";

const ease = (rate: number, delta: number) => 1 - Math.exp(-rate * delta);
const place = (id: string) =>
  [...outdoors.anas, ...outdoors.muzvn00].find((thing) => thing.id === id)!.at;

/** Copies of the small things of scripts/worlds/people.py, each at its origin. */
export function useThings(...names: string[]) {
  const { scene } = useModel("things");
  const key = names.join(" ");
  return useMemo(
    () =>
      key.split(" ").map((name) => {
        const thing = scene.getObjectByName(name)!.clone(true);
        thing.traverse((object: Object3D) => {
          const mesh = object as Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          (mesh.material as MeshStandardMaterial).envMapIntensity = 0.8;
        });
        return thing;
      }),
    [scene, key]
  );
}

/** Petals that let go of an old tree, one after the other. */
export function Petals({
  count,
  at,
  colors,
}: {
  count: number;
  at: [number, number, number];
  colors: [string, string];
}) {
  const uniforms = useMemo(
    () => ({
      ...air,
      uFrom: { value: new Color(colors[0]) },
      uTo: { value: new Color(colors[1]) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fixed for the life of a world
    []
  );
  const geometry = useMemo(() => {
    const shape = new BufferGeometry();
    const corners: number[] = [];
    const seeds: number[] = [];
    const index: number[] = [];
    for (let i = 0; i < count; i++) {
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        corners.push(x, y, i);
        seeds.push(scatter(i), scatter(i + 300), scatter(i + 600));
      }
      const at = i * 4;
      index.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
    shape.setAttribute("position", new Float32BufferAttribute(corners, 3));
    shape.setAttribute("aSeed", new Float32BufferAttribute(seeds, 3));
    shape.setIndex(index);
    return shape;
  }, [count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={at} frustumCulled={false}>
      <Shader
        uniforms={uniforms}
        side={DoubleSide}
        vertexShader={`attribute vec3 aSeed; uniform float uTime; varying vec3 vWorld; varying float vTone;
void main() {
  float fall = fract(uTime * (.045 + aSeed.z * .04) + aSeed.x), t = uTime + aSeed.y * 40.;
  vec3 at = vec3((aSeed.x - .5) * 9., 4. * (1. - fall), (aSeed.y - .5) * 9.);
  at.x += sin(t * 1.1) * .5 + fall * 1.2; at.z += cos(t * .8) * .4;
  vec2 c = position.xy * vec2(.030, .045); float a = t * 2.1, b = t * 1.4;
  vec3 p = vec3(c.x * cos(a), c.x * sin(a) * .6 + c.y * sin(b), c.y * cos(b) + c.x * .3 * sin(a));
  vTone = aSeed.z;
  vec4 w = modelMatrix * vec4(at + p * smoothstep(0., .05, fall), 1.); vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`}
        fragmentShader={`uniform float uTime; uniform vec3 uFrom, uTo; varying vec3 vWorld; varying float vTone;
${noiseGLSL}${skyGLSL}${hazeGLSL}
void main() {
  gl_FragColor = vec4(hazed(mix(uFrom, uTo, vTone), vWorld), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}
      />
    </mesh>
  );
}

/** Behind the town wall, with its gate on the side nobody walks past. */
export function Garden({ taken }: { taken: boolean }) {
  const [left, right, blade] = useThings("half0", "half1", "blade");
  const [x, , z] = place("sword");
  return (
    <>
      <Baked name="garden" />
      <Petals
        count={90}
        at={[-16.5, 0.3, -20.5]}
        colors={["#a26fd4", "#e7bfff"]}
      />
      <group position={[x, 0.34, z]} rotation={[0, 0.7, 0]}>
        <group scale={0.42}>
          <primitive object={left} />
          <primitive object={right} />
        </group>
        <group
          position={[0.04, 1.14, 0]}
          rotation={[0.1, 0.9, 0.16]}
          scale={1.22}
        >
          <primitive object={blade} visible={!taken} />
        </group>
      </group>
    </>
  );
}

/** A pedlar's box behind the towers. Whoever is inside would like company. */
export function Knocker({ opened }: { opened: boolean }) {
  const [box] = useThings("crate");
  const group = useRef<Group>(null);
  const face = useRef<Group>(null);
  const state = useMemo(() => ({ next: 2, hit: 9, wide: 0, age: 99 }), []);
  const was = useRef(opened);
  const [x, , z] = place("box");
  useFrame(({ clock }, rawDelta) => {
    if (!group.current || !face.current) return;
    const delta = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    group.current.position.y = heightAt("anas", x, z) - 0.04;
    if (opened && !was.current) state.age = 0;
    was.current = opened;
    state.age += delta;
    const away = Math.hypot(rig.player.x - x, rig.player.z - z);
    if (!opened && away < 11 && t > state.next) {
      state.next = t + 2.4 + Math.random() * 1.6;
      state.hit = 0;
      cue("knock");
    }
    state.hit += delta;
    const shake = Math.exp(-state.hit * 7) * Math.sin(state.hit * 70);
    group.current.rotation.set(0.03 * shake, 0.14, 0.05 * shake);
    // Wide open for a moment, then left ajar.
    const want = !opened ? 0 : state.age < 6 ? 1.9 : 0.4;
    state.wide += (want - state.wide) * ease(5, delta);
    const lid = box.getObjectByName("lid");
    if (lid) lid.rotation.y = state.wide;
    face.current.visible = state.wide > 0.2;
    const blink = Math.sin(t * 0.9) > 0.985 || Math.sin(t * 2.3) > 0.995;
    face.current.scale.y = blink ? 0.1 : 1;
  });
  return (
    <group ref={group} position={[x, 0, z]}>
      <primitive object={box} />
      <mesh position={[0, 0.46, -0.232]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.45, 0.76]} />
        <meshBasicMaterial color="#0b0508" />
      </mesh>
      <group ref={face} position={[0, 0.52, -0.236]} visible={false}>
        {[-0.07, 0.07].map((side) => (
          <mesh key={side} position={[side, 0, 0]} scale={[0.8, 1.1, 0.2]}>
            <sphereGeometry args={[0.03, 16, 12]} />
            <meshBasicMaterial color="#ff9ab8" toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** The mask that is missing from the hall, hung on a lantern in the rain. */
export function Mask({ taken }: { taken: boolean }) {
  const [mask] = useThings("mask");
  const [x, , z] = place("mask");
  useEffect(() => {
    // Nobody has tied it yet.
    const cord = mask.getObjectByName("cord");
    if (cord) cord.visible = false;
  }, [mask]);
  return (
    <group position={[x, 0.8, z + 0.34]} visible={!taken}>
      <primitive object={mask} />
    </group>
  );
}

/** A stone taller than a man, until somebody brings the right sword. */
export function GreatStone({ cut }: { cut: boolean }) {
  const [left, right] = useThings("half0", "half1");
  const slash = useRef<Mesh>(null);
  const state = useMemo(
    () => ({ was: cut, age: 99, open: +cut }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only how it was found
    []
  );
  const uniforms = useMemo(() => ({ ...air, uAge: { value: 9 } }), []);
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (cut && !state.was) state.age = 0;
    state.was = cut;
    state.age += delta;
    uniforms.uAge.value = state.age;
    if (slash.current) slash.current.visible = state.age < 1.8;
    const apart = cut && state.age > 0.75 ? 1 : 0;
    state.open += (apart - state.open) * ease(3.2, delta);
    const k = state.open;
    left.position.set(-0.3 * k, 0, 0.05 * k);
    left.rotation.z = 0.13 * k;
    right.position.set(0.34 * k, 0, -0.04 * k);
    right.rotation.z = -0.17 * k;
  });
  return (
    <group position={[0, 0.23, -8.6]}>
      <primitive object={left} />
      <primitive object={right} />
      {/* The sword draws a wave: water, the first thing one learns. */}
      <mesh
        ref={slash}
        position={[0, 0.9, 1.45]}
        rotation={[-0.35, 0.1, 0.25]}
        visible={false}
      >
        <ringGeometry args={[0.7, 1.75, 96, 8, -0.5, 4.1]} />
        <Shader
          uniforms={uniforms}
          transparent
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
          vertexShader={`varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`}
          fragmentShader={`uniform float uAge, uTime; varying vec2 vAt;
${noiseGLSL}
void main() {
  float r = (length(vAt) - .7) / 1.05, a = (3.6 - mod(atan(vAt.y, vAt.x) + .5, 6.2832)) / 4.1;
  float head = smoothstep(.18, .78, uAge) * 1.25, tail = smoothstep(.55, 1.7, uAge) * 1.25;
  float body = smoothstep(head, head - .10, a) * smoothstep(tail - .25, tail, a);
  float curl = noise2(vec2(a * 9. - uTime * 3., r * 5.)) * .6 + noise2(vec2(a * 26. - uTime * 6., r * 11.)) * .4;
  float edge = .5 + .34 * sin(a * 3.1416), wave = smoothstep(edge, edge - .28, abs(r - .5) + curl * .34);
  float foam = smoothstep(.52, .60, curl) * smoothstep(.2, .9, r) + smoothstep(.10, .02, abs(abs(r - .5) + curl * .34 - edge + .16));
  vec3 c = mix(vec3(.01, .10, .42), vec3(.08, .48, .95), curl) + vec3(.42, .62, .75) * foam;
  gl_FragColor = vec4(c * 1.35, body * wave);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}
        />
      </mesh>
    </group>
  );
}
