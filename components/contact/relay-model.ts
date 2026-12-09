import type { Group } from "three";
import { createGltfLoader } from "../../lib/gltf-loader";
let equipment: Promise<Group> | undefined;

export function loadRelay() {
  return (equipment ??= createGltfLoader()
    .loadAsync("/models/orbital-relay.glb")
    .then(({ scene }) => {
      for (const part of [
        "RelayBody",
        "DishPivot",
        "SignalOrigin",
        "SignalAim",
      ]) {
        if (!scene.getObjectByName(part))
          throw new Error("Missing relay part: " + part);
      }
      return scene;
    })
    .catch((error) => {
      equipment = undefined;
      throw error;
    }));
}
