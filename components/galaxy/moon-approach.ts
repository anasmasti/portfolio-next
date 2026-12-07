import { type Camera, MathUtils, Quaternion, Vector3 } from "three";

export function createMoonApproach() {
  const position = new Vector3();
  const rotation = new Quaternion();
  let captured = false;
  let claimed = false;

  return {
    capture(camera: Camera) {
      if (claimed || captured) return;
      position.copy(camera.position);
      rotation.copy(camera.quaternion);
      captured = true;
    },
    get waiting() {
      return captured && !claimed;
    },
    claim() {
      claimed = true;
    },
    restore(camera: Camera, progress = 0) {
      if (!captured) return;
      const weight = 1 - MathUtils.smootherstep(progress, 0, 0.35);
      camera.position.lerp(position, weight);
      camera.quaternion.slerp(rotation, weight);
    },
  };
}

export type MoonApproach = ReturnType<typeof createMoonApproach>;
