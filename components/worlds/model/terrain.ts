import type { World } from "../../../lib/catalog/world";

/** The dunes as scripts/worlds/anas.py wrote them: centimetres, one per metre. */
const west = -40;
const north = 44;
const wide = 81;
let dunes: Int16Array | undefined;

export function loadDunes(data: ArrayBuffer) {
  dunes ??= new Int16Array(data);
}

/** The height of the ground. The night world is flat water. */
export function heightAt(world: World, x: number, z: number) {
  if (world !== "anas" || !dunes) return 0;
  const tall = dunes.length / wide;
  const across = Math.min(wide - 1.001, Math.max(0, x - west));
  const along = Math.min(tall - 1.001, Math.max(0, north - z));
  const i = Math.floor(across);
  const j = Math.floor(along);
  const u = across - i;
  const v = along - j;
  const at = j * wide + i;
  const near = dunes[at] * (1 - u) + dunes[at + 1] * u;
  const far = dunes[at + wide] * (1 - u) + dunes[at + wide + 1] * u;
  return (near * (1 - v) + far * v) / 100;
}
