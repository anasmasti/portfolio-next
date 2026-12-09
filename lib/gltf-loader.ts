import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// The models are Draco compressed. The decoder runs in a worker and its files
// are served from /draco (copied from three/examples/jsm/libs/draco/gltf).
let draco: DRACOLoader | undefined;

export function createGltfLoader() {
  draco ??= new DRACOLoader().setDecoderPath("/draco/");
  return new GLTFLoader().setDRACOLoader(draco);
}
