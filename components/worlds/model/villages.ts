import type { World } from "../../../lib/catalog/world";

/** A point on the ground: x to the right, z toward the viewer. */
export type Spot = readonly [x: number, z: number];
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
/** A way to follow the owner, as said on the post beside the first steps. */
export type Badge = {
  id: "github" | "linkedin" | "x" | "youtube" | "discord";
  label: string;
  /** Opened in a new tab, or else copied, for a name with no page of its own. */
  href?: string;
  copy?: string;
};
const post = (at: Spot, ...badges: Badge[]) => ({
  at,
  // Turned toward where the visitor lands.
  yaw: Math.atan2(start[0] - at[0], start[1] + 4 - at[1]),
  badges,
});
const onX: Badge = { id: "x", label: "X", href: "https://x.com/muzvn00" };
/** One on each side, where both a wide and a tall screen see it on landing. */
export const follow: Record<World, ReturnType<typeof post>> = {
  anas: post(
    [-1.5, 4.5],
    {
      id: "linkedin",
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/anasmasti/",
    },
    { id: "github", label: "GitHub", href: "https://github.com/muzvn00" },
    onX
  ),
  muzvn00: post(
    [2.05, 4.5],
    onX,
    {
      id: "youtube",
      label: "YouTube",
      href: "https://www.youtube.com/@muzvn00",
    },
    { id: "discord", label: "Copy Discord name", copy: "muzvn00" }
  ),
};
