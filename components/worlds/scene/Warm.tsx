import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import {
  HalfFloatType,
  WebGLRenderTarget,
  type Group,
  type Material,
  type Mesh,
  type Texture,
} from "three";
import { allQueued } from "../core/pack";

const nextFrame = () => new Promise(requestAnimationFrame);

/** Every picture the materials below an object will ask for. */
function pictures(group: Group) {
  const found = new Set<Texture>();
  const take = (value: unknown) => {
    const texture = value as Texture | null;
    if (texture?.isTexture && texture.image && !texture.isRenderTargetTexture)
      found.add(texture);
  };
  group.traverse((object) => {
    const { material } = object as Mesh;
    for (const each of [material].flat() as (Material | undefined)[]) {
      if (!each) continue;
      Object.values(each).forEach(take);
      const { uniforms } = each as {
        uniforms?: Record<string, { value: unknown }>;
      };
      for (const uniform of Object.values(uniforms ?? {})) take(uniform.value);
    }
  });
  return found;
}

/**
 * Prepares a scene while it cannot be seen: shaders compile in parallel and
 * pictures reach the graphics card one per frame. Without this the first view
 * of a world would freeze the wormhole for two seconds.
 */
export default function Warm({
  filmed,
  onWarm,
  children,
}: {
  /** Whether the scene is drawn into a buffer, which changes its shaders. */
  filmed: boolean;
  onWarm: () => void;
  children: ReactNode;
}) {
  const group = useRef<Group>(null);
  const { gl, scene, camera } = useThree();
  useLayoutEffect(() => {
    const world = group.current!;
    let current = true;
    world.visible = false;
    void (async () => {
      await allQueued();
      if (!current) return;
      // Only now is everybody here, with the lights and the sky they will have.
      world.visible = true;
      const film = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
      gl.setRenderTarget(filmed ? film : null);
      const compiled = gl.compileAsync(scene, camera);
      gl.setRenderTarget(null);
      film.dispose();
      world.visible = false;
      await compiled;
      for (const texture of pictures(world)) {
        if (!current) return;
        gl.initTexture(texture);
        await nextFrame();
      }
      if (!current) return;
      world.visible = true;
      onWarm();
    })();
    return () => {
      current = false;
      world.visible = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each world
  }, []);
  return <group ref={group}>{children}</group>;
}
