import type { Group } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
let equipment: Promise<Group> | undefined;

export function loadRelay() {
  return (equipment ??= new GLTFLoader()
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
