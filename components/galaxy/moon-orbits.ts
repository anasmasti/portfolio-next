import { Group, Vector3 } from "three";
import { satellites } from "../../lib/destinations";
import type { World } from "../../lib/catalog/world";
import type { Coordinates } from "./scene-types";
import { locations } from "./galaxy-layout";
export function makeOrbits(world: World) {
  return satellites[world].map(({ id, label, offset, radius }, index) => {
    const group = new Group();
    const base = new Vector3(...offset);
    const radial = base.clone().normalize();
    const trail = new Group();
    const axis = new Vector3(
      0.09 * (index - 1),
      1,
      0.34 + index * 0.07
    ).normalize();
    axis.addScaledVector(radial, -axis.dot(radial)).normalize();
    const tangent = axis.clone().cross(radial);
    const eccentricity = 0.025 + index * 0.012;
    const a = base.length() / (1 - eccentricity);
    const b = a * Math.sqrt(1 - eccentricity * eccentricity);
    const speed = 0.092 * Math.pow(3.25 / a, 1.5);
    const orbitCenter = radial.clone().multiplyScalar(-a * eccentricity);
    const surface = new Group();
    const center: Coordinates = [...locations[world]];
    const track = Array.from({ length: 33 }, (_, i): Coordinates => {
      const arc = (i / 32 - 1) * 1.45;
      return [Math.cos(arc), Math.sin(arc), 0];
    });
    const trailX = new Vector3(),
      trailY = new Vector3();
    trail.matrixAutoUpdate = false;
    let mean = 0;
    function advance(dt: number) {
      mean = (mean + dt * speed) % (2 * Math.PI);
      // Solve Kepler's equation for these low-eccentricity orbits.
      let phase = mean;
      for (let n = 0; n < 2; n++)
        phase -=
          (phase - eccentricity * Math.sin(phase) - mean) /
          (1 - eccentricity * Math.cos(phase));
      const cos = Math.cos(phase),
        sin = Math.sin(phase);
      trailX
        .copy(radial)
        .multiplyScalar(a * cos)
        .addScaledVector(tangent, b * sin);
      trailY
        .copy(radial)
        .multiplyScalar(-a * sin)
        .addScaledVector(tangent, b * cos);
      trail.matrix.makeBasis(trailX, trailY, axis).setPosition(orbitCenter);
      trail.matrixWorldNeedsUpdate = true;
      group.position.copy(orbitCenter).add(trailX);
      // Synchronous spin keeps the near side toward its planet on average.
      surface.quaternion.setFromAxisAngle(axis, mean);
      group.position.toArray(center);
      for (let i = 0; i < 3; i++) center[i] += locations[world][i];
    }
    advance(0);
    return { id, label, radius, group, surface, trail, track, center, advance };
  });
}
