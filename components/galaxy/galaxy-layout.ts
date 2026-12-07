import { Vector3 } from "three";
import type { World } from "../../lib/catalog/world";
export const locations: Record<World, [number, number, number]> = {
  anas: [-4.7, 0, 1],
  muzvn00: [5.4, 0.5, -2.5],
};

export const worldLight = { anas: "#956cbe", muzvn00: "#96adc2" };

export const planetRadius = 1.45;
export const lightDirection = new Vector3(-0.62, 0.46, 0.63).normalize();
export function focusedOrbitDistance(width: number, height: number) {
  return width < 700
    ? 22 * Math.max(1, height / (2.5 * Math.max(1, width - 80)))
    : 11;
}

export function landingNormal(
  center: [number, number, number],
  parent: [number, number, number]
) {
  const toward = new Vector3(...parent).sub(new Vector3(...center)).normalize();
  return new Vector3(0, 0, 1).addScaledVector(toward, 0.35).normalize();
}

export const relayOffset: [number, number, number] = [0.238, 0.13, 0.33];
export const relayRotation: [number, number, number] = [0.11, -0.13, -0.16];
export const relayScale = 0.038;
