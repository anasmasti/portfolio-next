import { useEffect, useMemo, useRef } from "react";
import { asset } from "../../../lib/asset";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import {
  InstancedBufferAttribute,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  type InstancedMesh,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { air } from "../core/air";
import { rig } from "../core/rig";
import { pathX, start, villages } from "../model/villages";

const long = 2.86;
const wide = 1.74;
const patterns = [0, 1, 2, 3];
const firstZ = start[1] + 2.5;
const lastZ = villages.anas.at(-1)!.stop[1] - 2;
const count = Math.ceil((firstZ - lastZ) / long);

/**
 * The path of this world: carpets that unroll themselves ahead of the visitor.
 * The roll is bent in the vertex shader, one number moves all of them.
 */
export default function Rugs() {
  const front = useMemo(() => ({ value: 0 }), []);
  const reached = useRef(0);
  const images = useTexture(
    patterns.map((i) => asset(`/models/worlds/rug-${i}.webp`)),
    (textures) => {
      for (const texture of textures as Texture[]) {
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = 8;
      }
    }
  ) as Texture[];
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(wide, long, 12, 72);
    plane.rotateX(-Math.PI / 2);
    return plane;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ camera }, delta) => {
    // Distance along the path, always a few steps ahead.
    const ahead = firstZ - rig.player.z + 8 * (1 - rig.intro);
    reached.current = Math.max(reached.current, ahead);
    if (camera.position.z > 200) return;
    const pace = 1 - Math.exp(-Math.min(delta, 0.05) * 2.6);
    front.value += (reached.current - front.value) * pace;
  });
  const bend = useMemo(
    () => (shader: WebGLProgramParametersWithUniforms) => {
      shader.uniforms.uFront = front;
      shader.uniforms.uTime = air.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
attribute float aStart; uniform float uFront, uTime; varying float vGone;`
        )
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
float along = ${(long / 2).toFixed(3)} - position.z;
float open = clamp(uFront - aStart, 0., ${long.toFixed(3)});
vGone = step(uFront, aStart + .02);
float left = ${long.toFixed(3)} - open;
float over = max(0., along - open);
float thick = sqrt(.0036 + left * .0115);
// Outer turns are wider than inner ones, as in any roll.
float angle = over / thick; float tight = thick * (1. - .055 * angle / 3.14159);
if (over > 0.) objectNormal = vec3(0., cos(angle), sin(angle));`
        )
        .replace(
          "#include <begin_vertex>",
          `vec3 transformed = position;
transformed.y += .006 + .012 * max(0., sin(along * 2.1 - uTime * 1.6 + aStart)) * smoothstep(.2, .87, abs(position.x));
if (over > 0.) { transformed.z = ${(long / 2).toFixed(3)} - open - sin(angle) * tight; transformed.y = thick - cos(angle) * tight + .012; }
transformed *= 1. - vGone;`
        );
    },
    [front]
  );

  return images.map((image, pattern) => (
    <RugSet
      key={pattern}
      pattern={pattern}
      image={image}
      geometry={geometry}
      bend={bend}
    />
  ));
}

function RugSet({
  pattern,
  image,
  geometry,
  bend,
}: {
  pattern: number;
  image: Texture;
  geometry: PlaneGeometry;
  bend: (shader: WebGLProgramParametersWithUniforms) => void;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const mine = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => i).filter(
        (i) => i % patterns.length === pattern
      ),
    [pattern]
  );
  const shape = useMemo(() => {
    const own = geometry.clone();
    own.setAttribute(
      "aStart",
      new InstancedBufferAttribute(
        new Float32Array(mine.map((i) => i * long)),
        1
      )
    );
    return own;
  }, [geometry, mine]);
  useEffect(() => {
    const dummy = new Object3D();
    mine.forEach((i, slot) => {
      const near = firstZ - i * long;
      const far = near - long;
      const a = pathX(near);
      const b = pathX(far);
      dummy.position.set(
        (a + b) / 2,
        0.012 + (i % 2) * 0.006,
        (near + far) / 2
      );
      dummy.rotation.y = Math.atan2(a - b, long) + Math.sin(i * 12.9) * 0.02;
      dummy.scale.set(1, 1, 1.012);
      dummy.updateMatrix();
      mesh.current?.setMatrixAt(slot, dummy.matrix);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  }, [mine]);
  return (
    <instancedMesh
      ref={mesh}
      args={[shape, undefined, mine.length]}
      receiveShadow
      frustumCulled={false}
    >
      <meshStandardMaterial
        map={image}
        roughness={0.95}
        side={2}
        onBeforeCompile={bend}
      />
    </instancedMesh>
  );
}
