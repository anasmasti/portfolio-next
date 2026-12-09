import type { World } from "./catalog/world";

export const orbitLabel: Record<World, string> = {
  anas: "01 / JAVASCRIPT ENGINEER",
  muzvn00: "02 / GAMER",
};

export type Destination =
  | "about"
  | "projects"
  | "skills"
  | "contact"
  | "youtube"
  | "writing";

export const skillsMoonRadius = 0.17;

type Satellite = {
  id: Destination;
  label: string;
  radius: number;
  /** Distance from the planet, and where on that ring it starts (degrees). */
  orbit: number;
  angle: number;
};

export const satellites: Record<World, Satellite[]> = {
  anas: [
    { id: "projects", label: "Projects", radius: 0.175, orbit: 3, angle: 190 },
    {
      id: "skills",
      label: "Skills",
      radius: skillsMoonRadius,
      orbit: 3.38,
      angle: 55,
    },
    { id: "contact", label: "Contact", radius: 0.163, orbit: 4.15, angle: -25 },
    { id: "writing", label: "Writing", radius: 0.16, orbit: 3.75, angle: -110 },
    { id: "about", label: "About", radius: 0.172, orbit: 2.65, angle: 118 },
  ],
  muzvn00: [
    {
      id: "youtube",
      label: "Gameplay",
      radius: 0.173,
      orbit: 3.25,
      angle: 170,
    },
    { id: "contact", label: "Contact", radius: 0.165, orbit: 4.1, angle: -10 },
  ],
};
