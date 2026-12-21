import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import type { World } from "../../../lib/catalog/world";
import { air } from "../core/air";
import { useModel } from "./Baked";
import { trinkets, type Secret } from "../model/secrets";
import Shader from "./Shader";
import { heightAt } from "../model/terrain";

/**
 * The small things hidden in a world, see scripts/worlds/trinkets.py. On sand
 * they lie still; on the flooded street they drift. Each catches the light now
 * and then, so a patient eye finds it.
 */
export default function Trinkets({
  world,
  found,
}: {
  world: World;
  found: Secret[];
}) {
  const { scene } = useModel("trinkets");
  const left = useMemo(
    () =>
      trinkets.filter(
        ([id, trinket]) => trinket.world === world && !found.includes(id)
      ),
    [world, found]
  );
  const things = useMemo(
    () =>
      left.map(([id]) => {
        const thing = scene.getObjectByName(`t-${id}`)!.clone(true);
        thing.position.set(0, 0, 0);
        thing.traverse((object: Object3D) => {
          const mesh = object as Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          (mesh.material as MeshStandardMaterial).envMapIntensity = 0.8;
        });
        return thing;
      }),
    [scene, left]
  );
  const glints = useMemo(() => {
    const shape = new BufferGeometry();
    shape.setAttribute(
      "position",
      new Float32BufferAttribute(new Float32Array(left.length * 3), 3)
    );
    shape.setAttribute(
      "aPhase",
      new Float32BufferAttribute(
        left.map((_, i) => (i * 0.618) % 1),
        1
      )
    );
    return shape;
  }, [left]);
  useEffect(() => () => glints.dispose(), [glints]);
  const groups = useRef<(Group | null)[]>([]);
  const floating = world === "muzvn00";

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    const at = glints.attributes.position;
    left.forEach(
      (
        [
          ,
          {
            at: [x, z],
            yaw,
          },
        ],
        i
      ) => {
        const group = groups.current[i];
        if (!group) return;
        let y = heightAt(world, x, z);
        if (floating) {
          y += 0.025 + Math.sin(time * 1.1 + i * 1.7) * 0.025;
          group.rotation.set(
            Math.sin(time * 0.9 + i) * 0.05,
            yaw + Math.sin(time * 0.2 + i) * 0.15,
            Math.cos(time * 0.8 + i * 2) * 0.05
          );
        } else group.rotation.set(0, yaw, 0);
        group.position.set(x, y, z);
        at.setXYZ(i, x, y + 0.32, z);
      }
    );
    at.needsUpdate = true;
  });

  return (
    <>
      {left.map(([id], i) => (
        <group
          key={id}
          ref={(group) => {
            groups.current[i] = group;
          }}
          scale={2}
        >
          <primitive object={things[i]} />
        </group>
      ))}
      <points geometry={glints} frustumCulled={false} renderOrder={2}>
        <Shader
          uniforms={air}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          vertexShader={`attribute float aPhase; uniform float uTime; varying float vGlow;
void main() {
  // A short glint every few seconds, each at its own moment.
  float t = fract(uTime * .13 + aPhase);
  vGlow = smoothstep(0., .03, t) * smoothstep(.16, .03, t);
  vec4 view = modelViewMatrix * vec4(position, 1.);
  gl_PointSize = 900. * (.25 + vGlow) / max(1., -view.z);
  gl_Position = projectionMatrix * view;
}`}
          fragmentShader={`varying float vGlow;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.;
  float star = max(0., 1. - length(q) * 2.4) * .8
    + max(0., 1. - abs(q.x) * 14.) * max(0., 1. - abs(q.y))
    + max(0., 1. - abs(q.y) * 14.) * max(0., 1. - abs(q.x));
  gl_FragColor = vec4(vec3(1., .86, .62) * star * (.06 + vGlow * 1.4), 1.);
}`}
        />
      </points>
    </>
  );
}
