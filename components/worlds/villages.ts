import type { World } from "../../lib/catalog/world";
import openings from "./doorways.json";
import { heightAt } from "./terrain";

/** A point on the ground: x to the right, z toward the viewer. */
export type Spot = readonly [x: number, z: number];
/**
 * A rounded box in the way: centre, half sizes, corner radius, height and turn.
 * The height only matters to the camera, which looks over low things.
 */
export type Solid = readonly [
  x: number,
  z: number,
  halfX: number,
  halfZ: number,
  radius: number,
  height?: number,
  turn?: number,
];

export type Village = {
  id: string;
  name: string;
  /** The page with the same content, for devices without 3D. */
  href: string;
  stop: Spot;
  guide: Spot;
};

export const worldName: Record<World, string> = {
  anas: "Anas Masti",
  muzvn00: "Muzvn00",
};
/** The same places as scripts/worlds/anas.py, where Blender's y is our -z. */
export const towers: Spot[] = [
  [4.6, -40.5],
  [7.9, -43],
  [4.4, -46.2],
  [11.6, -41.2],
  [11.9, -46.8],
  [8, -50.2],
  [16, -45],
  [15.8, -51.5],
  [-7.4, -48],
  [-10.8, -52.5],
  [-12.4, -45.4],
  [19.9, -48.4],
];
export const houses: Spot[] = [
  [5, -69.5],
  [9.4, -71.6],
  [5.6, -75.8],
  [-5.6, -73.2],
  [-9.6, -76],
  [10.6, -78],
  [-5.2, -80.2],
];

const bends: Record<World, Spot[]> = {
  anas: [
    [0.1, 10],
    [-0.2, -2.5],
    [1, -12],
    [-0.4, -22],
    [0, -31],
    [0.1, -38.5],
    [-1.4, -46],
    [0, -61],
    [-0.5, -75],
    [0, -89],
    [-1, -102],
    [0, -113],
    [0.2, -122],
  ],
  muzvn00: [
    [0, 10],
    [-0.4, -3],
    [-0.5, -11],
    [-3.2, -18],
    [-2.6, -26],
    [0, -40],
    [0.2, -50],
  ],
};
/** The middle of the path at a given depth: a soft curve through its bends. */
export function pathX(z: number, world: World = "anas") {
  const points = bends[world];
  const next = points.findIndex((point) => point[1] <= z);
  if (next === 0) return points[0][0];
  if (next < 0) return points.at(-1)![0];
  const [x0, z0] = points[next - 1];
  const [x1, z1] = points[next];
  const t = (z0 - z) / (z0 - z1);
  return x0 + (x1 - x0) * t * t * (3 - 2 * t);
}
const onPath = (world: World, z: number): Spot => [pathX(z, world), z];

export const villages: Record<World, Village[]> = {
  anas: [
    {
      id: "about",
      name: "About",
      href: "/about",
      stop: onPath("anas", -2.5),
      guide: [3, -8],
    },
    {
      id: "projects",
      name: "Projects",
      href: "/projects",
      stop: onPath("anas", -31),
      guide: [2.5, -36.2],
    },
    {
      id: "skills",
      name: "Skills",
      href: "/skills",
      stop: onPath("anas", -61),
      guide: [2.6, -66],
    },
    {
      id: "writing",
      name: "Writing",
      href: "https://anasmasti.medium.com/",
      stop: onPath("anas", -89),
      guide: [2.9, -93.4],
    },
    {
      id: "contact",
      name: "Contact",
      href: "/contact",
      stop: onPath("anas", -113),
      guide: [2.4, -118],
    },
  ],
  muzvn00: [
    {
      id: "gameplay",
      name: "Gameplay",
      href: "/youtube?world=muzvn00",
      stop: onPath("muzvn00", -3),
      guide: [2.2, -8.4],
    },
    {
      id: "contact",
      name: "Contact",
      href: "/contact?world=muzvn00",
      stop: onPath("muzvn00", -42),
      guide: [2.5, -45.4],
    },
  ],
};

export const start: Spot = [0.1, 7];
/** The wormhole one came out of stays open behind the first step. */
export const rift: Record<World, Spot> = {
  anas: [-5.6, 14],
  muzvn00: [-5.4, 13.5],
};
/** The house with the television, turned a little toward the street. */
export const inn: Solid = [8.6, -21.5, 9, 2.6, 0.2, 5, -0.16];
const people = (world: World) =>
  villages[world].map(({ guide: [x, z] }): Solid => [x, z, 0, 0, 0.5]);
/** Both leaves of every open door, each one leaning a little to its side. */
const leaves = openings.flatMap(([x, , z, wide]) =>
  [-1, 1].map((side): Solid => {
    const lean = 0.49;
    return [
      x + side * wide * (1.04 + Math.sin(lean) / 2),
      z + (wide * Math.cos(lean)) / 2,
      wide / 2,
      0.03,
      0.03,
      2,
      Math.atan2(-Math.cos(lean), side * Math.sin(lean)),
    ];
  })
);
export const solids: Record<World, Solid[]> = {
  anas: [
    ...leaves,
    ...people("anas"),
    ...towers.map(([x, z]): Solid => [x, z, 1.3, 1.3, 0.3, 9]),
    ...houses.map(([x, z]): Solid => [x, z, 1.4, 1.4, 0.3, 5]),
    // The town wall of About, open only at its gate.
    [-22.8, -12, 17.2, 0.5, 0.2, 4.4],
    [24, -12, 16.2, 0.5, 0.2, 4.2],
    [-3.95, -12.4, 1.7, 1.7, 0.3, 9],
    [6, -12.4, 1.7, 1.7, 0.3, 8],
    [-1.4, -12, 0.5, 0.9, 0.2, 6],
    [3.45, -12, 0.5, 0.9, 0.2, 6],
    // The two leaves of the gate, standing open behind it.
    [2.94, -13.64, 0.82, 0.05, 0.05, 4.8, 1.326],
    [-0.94, -13.64, 0.82, 0.05, 0.05, 4.8, 1.815],
    // Books, dish and fountain.
    [5.6, -98.6, 2.6, 2.1, 0.3, 8],
    [1.7, -95.6, 0, 0, 0.4],
    [6, -124.5, 1.3, 1.3, 0.6, 5],
    [6, -122.7, 1.1, 0.75, 0.05, 2.9],
    [5.2, -19.5, 0, 0, 1.5],
    // The walled garden, its gate on the far side, and what stands in it.
    [-16.5, -15.5, 5.2, 0.2, 0.05, 3.4],
    [-21.5, -20.5, 0.2, 5.2, 0.05, 3.4],
    [-11.5, -20.5, 0.2, 5.2, 0.05, 3.4],
    [-19.6, -25.5, 2.1, 0.2, 0.05, 3.4],
    [-13.4, -25.5, 2.1, 0.2, 0.05, 3.4],
    [-18.6, -18.9, 0, 0, 0.42, 3],
    [-14.6, -20.9, 0, 0, 0.5],
    [-13.9, -17.5, 0, 0, 1.1],
    [-17.9, -24.8, 0, 0, 0.3],
    [-12.2, -23.1, 0, 0, 0.3],
    [-12.4, -24.4, 0, 0, 0.2],
    [-20.5, -24.4, 0, 0, 0.2],
    [-12.3, -19.2, 0, 0, 0.2],
    // Somebody lives in this one.
    [-10.9, -55.1, 0.28, 0.23, 0.05],
    // The spice stall, the dyers' vats with their wool, the corner to read in.
    [-5.4, -42.4, 2.1, 0.8, 0.15, 2.6, 0.62],
    [8.2, -63.6, 2.45, 1.25, 0.1, 0.6, -0.22],
    [8.54, -65.11, 2.2, 0.1, 0.1, 2.2, -0.22],
    [-4.6, -100.6, 1.3, 0.7, 0.1, 1, 0.35],
    [-3.83, -41.74, 0, 0, 0.2],
    // The names of the villages.
    [-9, -8.1, 2.3, 0.1, 0.2, 1.5],
    [-3.4, -37.8, 2.7, 0.1, 0.2, 1.2],
    [-3.6, -67.6, 2.3, 0.1, 0.2, 1.6],
    [-3.5, -95.8, 2.5, 0.1, 0.2, 1.4],
    [-3.5, -119.8, 2.5, 0.1, 0.2, 1.3],
  ],
  muzvn00: [
    ...people("muzvn00"),
    inn,
    [-15.5, -44, 3.2, 3.2, 0.3, 14],
    [-13.4, -48.8, 0, 0, 0.4],
    [-17.6, -48.8, 0, 0, 0.4],
    [6.6, -11.6, 2.5, 0.1, 0.2, 4, -0.2],
    [-7.6, -14.2, 2.1, 0.1, 0.2, 3.6, 0.42],
    [4.6, -50.5, 0.6, 0.6, 0.15],
    [-3.1, -60, 0, 0, 0.5],
    [3.9, -60, 0, 0, 0.5],
    [-4.1, -9.9, 2.1, 0.1, 0.2, 1.1, 0.14],
    [-3.9, -50.1, 2.2, 0.1, 0.2, 1.3, 0.14],
    // The ramen cart and its stools, the vending machine, the cherry, the boat.
    [-6.68, -27.12, 1.45, 1.05, 0.1, 2.6, 0.85],
    [3.2, -29.5, 0.56, 0.37, 0.1, 2, -1.1],
    [5.6, -34, 0, 0, 2.4, 0.5],
    [5.6, -2.6, 2.1, 0.45, 0.1, 0.6, 0.52],
    [3.05, -49.95, 0, 0, 0.6, 1],
    [-10.4, -11.4, 0, 0, 0.45, 1.9],
    [10.6, -8.6, 0, 0, 0.45, 1.9],
    [-6.4, -20.5, 0, 0, 0.45, 1.9],
    [-4.6, 10, 0, 0, 0.45, 1.9],
    [5.2, 11.5, 0, 0, 0.45, 1.9],
    [19.5, -18, 0, 0, 0.45, 1.9],
    [8.4, -47.6, 0, 0, 0.45, 1.9],
    [-8.2, -46.2, 0, 0, 0.45, 1.9],
  ],
};

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
/** Half the width of a body. */
const body = 0.35;

/** Moves a point out of a solid, to the nearest side, or leaves it alone. */
export function push(
  [boxX, boxZ, halfX, halfZ, radius, , turn = 0]: Solid,
  x: number,
  z: number,
  pad = body
): Spot | null {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const dx = x - boxX;
  const dz = z - boxZ;
  const along = dx * cos - dz * sin;
  const across = dx * sin + dz * cos;
  const nearX = clamp(along, -halfX, halfX);
  const nearZ = clamp(across, -halfZ, halfZ);
  const apart = Math.hypot(along - nearX, across - nearZ);
  const clear = radius + pad;
  if (apart >= clear) return null;
  let outX = along;
  let outZ = across;
  if (apart > 1e-4) {
    outX = nearX + ((along - nearX) * clear) / apart;
    outZ = nearZ + ((across - nearZ) * clear) / apart;
  } else if (halfX - Math.abs(along) < halfZ - Math.abs(across))
    outX = (along < 0 ? -1 : 1) * (halfX + clear);
  else outZ = (across < 0 ? -1 : 1) * (halfZ + clear);
  return [boxX + outX * cos + outZ * sin, boxZ - outX * sin + outZ * cos];
}

/** Where a step ends once everything solid has had its say. */
export function settle(things: Solid[], x: number, z: number): Spot {
  // A second pass for corners, where one wall pushes into the next.
  for (let pass = 0; pass < 2; pass++)
    for (const thing of things) [x, z] = push(thing, x, z) ?? [x, z];
  return [x, z];
}

/** How far one may wander: half the width, then the near and the far end. */
export const reach: Record<World, [number, number, number]> = {
  anas: [26, 26, -146],
  muzvn00: [24, 20, -70],
};
/** Moves one step, sliding around obstacles and staying in the valley. */
export function walk(world: World, [x, z]: Spot, dx: number, dz: number): Spot {
  const [side, near, far] = reach[world];
  return settle(
    solids[world],
    clamp(x + dx, -side, side),
    clamp(z + dz, far, near)
  );
}

/** The village whose stop or guide is close enough to talk, or -1. */
export function nearVillage(world: World, [x, z]: Spot) {
  return villages[world].findIndex(
    ({ stop, guide }) =>
      Math.hypot(x - stop[0], z - stop[1]) < 1.5 ||
      Math.hypot(x - guide[0], z - guide[1]) < 5.5
  );
}

/** The village one is in, talking or not, or -1 in the open. */
export const villageAt = (world: World, z: number) =>
  villages[world].findIndex(
    ({ guide }) => z < guide[1] + 9 && z > guide[1] - 17
  );

/** The next direction of a guided walk: along the path, then to its goal. */
export function steer(world: World, [x, z]: Spot, [goalX, goalZ]: Spot): Spot {
  const left = goalZ - z;
  if (Math.abs(left) <= 1) return [goalX - x, left];
  const step = Math.max(-2.2, Math.min(2.2, left));
  return [pathX(z + step, world) - x, step];
}

/**
 * The direction nearest to the wanted one in which a camera can stand this far
 * away and see the spot: no wall, no person and no dune between them.
 */
export function openSide(
  world: World,
  [x, z]: Spot,
  wanted: number,
  far: number
) {
  const ground = heightAt(world, x, z);
  for (let i = 0; i < 19; i++) {
    const side = wanted + Math.ceil(i / 2) * 0.35 * (i % 2 ? 1 : -1);
    let clear = true;
    for (let away = 0.8; clear && away <= far; away += 0.4) {
      const px = x + Math.sin(side) * away;
      const pz = z + Math.cos(side) * away;
      clear =
        heightAt(world, px, pz) < ground + 0.9 &&
        !solids[world].some((thing) => push(thing, px, pz, 0.35));
    }
    if (clear) return side;
  }
  return wanted;
}
