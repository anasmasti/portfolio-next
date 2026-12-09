import { Vector3 } from "three";
import type { World } from "../../lib/catalog/world";
export const locations: Record<World, [number, number, number]> = {
  anas: [-4.7, 0, 1],
  muzvn00: [5.4, 0.5, -2.5],
};

export const worldLight = { anas: "#956cbe", muzvn00: "#96adc2" };

export const planetRadius = 1.45;
// The plane the moons orbit in. Muzvn00's follows the planet's own rings.
export const orbitPlane: Record<World, [number, number, number]> = {
  anas: [0.4 - Math.PI / 2, 0, 0],
  muzvn00: [-1.13, 0.2, 0.3],
};
export const lightDirection = new Vector3(-0.62, 0.46, 0.63).normalize();
/** How far above and behind its planet the camera rests in orbit. */
export function focusedOrbitCamera(width: number, height: number) {
  // Pulls back on tall screens so the outermost orbit still fits, and rises
  // there so the rings open up instead of crowding the planet.
  const distance = Math.max(11, (13.2 * height) / Math.max(1, width));
  return height > width
    ? { lift: distance * 0.65, back: distance * 0.8 }
    : { lift: 3.8, back: distance };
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
