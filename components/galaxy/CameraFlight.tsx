import { useRef, useMemo, useEffect, useLayoutEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Matrix4, Quaternion, Vector3 } from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import type { World } from "../../lib/catalog/world";
import type { Destination } from "../../lib/destinations";
import type { Coordinates } from "./scene-types";
import { locations, focusedOrbitCamera } from "./galaxy-layout";
import type { MoonApproach } from "./moon-approach";
export default function CameraFlight({
  consumeReturn,
  closeUpMoon,
  focus,
  moonApproach,
  approachCenter,
  controls,
  motion,
  scene,
}: {
  consumeReturn: () => World | null;
  focus: World | null;
  moonApproach?: MoonApproach;
  approachCenter?: Coordinates;
  closeUpMoon: Coordinates;
  controls: React.RefObject<Controls | null>;
  motion: boolean;
  scene: Destination | null;
}) {
  const { camera, size, invalidate } = useThree();
  const flying = useRef(true);
  const destination = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector3(), []);
  const approach = useMemo(
    () => ({
      position: new Vector3(),
      rotation: new Quaternion(),
      matrix: new Matrix4(),
      center: new Vector3(),
    }),
    []
  );
  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const takeControl = () => {
      flying.current = false;
    };
    orbit.addEventListener("start", takeControl);
    return () => orbit.removeEventListener("start", takeControl);
  }, [controls]);
  useLayoutEffect(() => {
    const returnedTo = consumeReturn();
    if (returnedTo && returnedTo === focus && !scene) {
      flying.current = false;
      invalidate();
      return;
    }
    if (scene === "skills" || scene === "contact") {
      if (motion && approachCenter && moonApproach && !moonApproach.waiting) {
        moonApproach.capture(camera);
        if (moonApproach.waiting) {
          approach.center.set(...approachCenter);
          approach.position.copy(camera.position).lerp(approach.center, 0.16);
          approach.matrix.lookAt(approach.position, approach.center, camera.up);
          approach.rotation.setFromRotationMatrix(approach.matrix);
          invalidate();
        }
      }
      return;
    }
    const p = focus ? locations[focus] : [0, 0, 0];
    const { lift, back } = focus
      ? focusedOrbitCamera(size.width, size.height)
      : { lift: 8, back: Math.max(20, (18 * size.height) / size.width) };
    target.set(...(p as [number, number, number]));
    destination.set(p[0], p[1] + lift, p[2] + back);
    if (scene === "projects" || scene === "about") {
      const aspect = size.width / Math.max(1, size.height);
      // About moves in closer; on a phone its moon sits above the text.
      const near = scene === "about" ? 0.62 : 1;
      const phone = scene === "about" && size.width < 700;
      const drop = phone ? 0.6 : 0.34;
      target.set(
        closeUpMoon[0] + (phone ? 0 : Math.min(0.68, aspect * 0.32) * near),
        closeUpMoon[1] - drop * near,
        closeUpMoon[2]
      );
      destination.set(0, 0.26, 2.65).multiplyScalar(near).add(target);
    } else if (scene && focus) {
      const shift = 2.2;
      target.set(p[0] + (size.width < 700 ? 0 : shift), p[1], p[2]);
      destination.set(
        target.x,
        p[1] + 1.2,
        p[2] + (size.width < 700 ? 10 : 6.7)
      );
    }
    flying.current = true;
    if (!motion && controls.current) {
      camera.position.copy(destination);
      controls.current.target.copy(target);
      controls.current.update();
      flying.current = false;
    }
    invalidate();
  }, [
    consumeReturn,
    closeUpMoon,
    focus,
    size.width,
    size.height,
    destination,
    target,
    motion,
    scene,
    approach,
    approachCenter,
    moonApproach,
    camera,
    controls,
    invalidate,
  ]);
  useFrame((_, delta) => {
    if (motion && approachCenter && moonApproach?.waiting) {
      const t = 1 - Math.exp(-Math.min(delta, 0.08) * 3.5);
      camera.position.lerp(approach.position, t);
      camera.quaternion.slerp(approach.rotation, t * 0.55);
      if (
        camera.position.distanceToSquared(approach.position) > 0.0004 ||
        camera.quaternion.angleTo(approach.rotation) > 0.01
      )
        invalidate();
      return;
    }
    if (
      scene === "skills" ||
      scene === "contact" ||
      !controls.current ||
      !flying.current
    )
      return;
    const t = 1 - Math.exp(-Math.min(delta, 0.1) * 4.5);
    camera.position.lerp(destination, t);
    controls.current.target.lerp(target, t);
    controls.current.update();
    if (
      camera.position.distanceToSquared(destination) < 0.0004 &&
      controls.current.target.distanceToSquared(target) < 0.0004
    ) {
      camera.position.copy(destination);
      controls.current.target.copy(target);
      controls.current.update();
      flying.current = false;
    } else {
      invalidate();
    }
  });
  return null;
}
