import { Euler, Group, MathUtils, Vector3 } from "three";
import { satellites } from "../../lib/destinations";
import type { World } from "../../lib/catalog/world";
import type { Coordinates } from "./scene-types";
import { locations, orbitPlane } from "./galaxy-layout";

/** A small solar system: circular orbits in one plane, inner moons faster. */
export function makeOrbits(world: World) {
  const plane = new Euler(...orbitPlane[world]);
  const axis = new Vector3(0, 0, 1).applyEuler(plane);
  return satellites[world].map(({ id, label, orbit, angle, radius }) => {
    const group = new Group();
    const surface = new Group();
    const center: Coordinates = [...locations[world]];
    const start = MathUtils.degToRad(angle);
    const speed = 0.09 * Math.pow(3 / orbit, 1.5);
    const place = (at: number, target: Vector3) =>
      target
        .set(Math.cos(at) * orbit, Math.sin(at) * orbit, 0)
        .applyEuler(plane);
    const track = Array.from(
      { length: 129 },
      (_, i): Coordinates =>
        place((i / 128) * Math.PI * 2, new Vector3()).toArray()
    );
    let turned = 0;
    function advance(dt: number) {
      turned = (turned + dt * speed) % (2 * Math.PI);
      place(start + turned, group.position);
      // Synchronous spin keeps the same side toward the planet.
      surface.quaternion.setFromAxisAngle(axis, turned);
      group.position.toArray(center);
      for (let i = 0; i < 3; i++) center[i] += locations[world][i];
    }
    advance(0);
    return { id, label, radius, group, surface, track, center, advance };
  });
}
