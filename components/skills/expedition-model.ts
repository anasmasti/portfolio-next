import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { capabilities } from "../../lib/catalog/skills";
import type { Group } from "three";
let pending: Promise<Group> | undefined;
export function loadEquipment() {
  return (pending ??= new GLTFLoader()
    .loadAsync("/models/expedition-case.glb")
    .then((asset) => {
      for (const name of [
        "Chassis",
        "HingedLid",
        "LatchLeft",
        "LatchRight",
        ...capabilities.map(({ id }) => "Payload_" + id),
      ]) {
        if (!asset.scene.getObjectByName(name))
          throw Error("Incomplete expedition case: " + name);
      }
      return asset.scene;
    })
    .catch((error) => {
      pending = undefined;
      throw error;
    }));
}
