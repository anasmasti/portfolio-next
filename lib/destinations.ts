import type { World } from "./catalog/world";

export const orbitLabel: Record<World, string> = {
  anas: "01 / JAVASCRIPT ENGINEER",
  muzvn00: "02 / GAMER",
};

export type Destination =
  | "projects"
  | "skills"
  | "contact"
  | "youtube"
  | "writing";

export const skillsMoonRadius = 0.17;

export type Satellite = {
  id: Destination;
  label: string;
  radius: number;
  offset: [number, number, number];
};

export const satellites: Record<World, Satellite[]> = {
  anas: [
    {
      id: "projects",
      label: "Projects",
      radius: 0.175,
      offset: [-3.1, 0.9, 0.8],
    },
    {
      id: "skills",
      label: "Skills",
      radius: skillsMoonRadius,
      offset: [2.8, 1.8, 0],
    },
    {
      id: "contact",
      label: "Contact",
      radius: 0.163,
      offset: [2.6, -1.1, 1.7],
    },
    {
      id: "writing",
      label: "Writing",
      radius: 0.16,
      offset: [-2.8, -1.3, 1.8],
    },
  ],
  muzvn00: [
    { id: "youtube", label: "Gameplay", radius: 0.173, offset: [-3, 1.1, 1] },
    { id: "contact", label: "Contact", radius: 0.165, offset: [2.9, 0.5, 1] },
  ],
};
