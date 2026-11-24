import type { World } from "./portfolio";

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

type Satellite = {
  id: Destination;
  label: string;
  offset: [number, number, number];
};

export const satellites: Record<World, Satellite[]> = {
  anas: [
    { id: "projects", label: "Projects", offset: [-3.1, 0.9, 0.8] },
    { id: "skills", label: "Skills", offset: [2.8, 1.8, 0] },
    { id: "contact", label: "Contact", offset: [2.6, -1.1, 1.7] },
    { id: "writing", label: "Writing", offset: [-2.8, -1.3, 1.8] },
  ],
  muzvn00: [
    { id: "youtube", label: "Gameplay", offset: [-3, 1.1, 1] },
    { id: "contact", label: "Contact", offset: [2.9, 0.5, 1] },
  ],
};
