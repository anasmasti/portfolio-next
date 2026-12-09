import type { SkillId } from "./useExpedition";

export const chestKinds = [
  "moon",
  "star",
  "astral",
  "nebula",
  "pirate",
] as const;
export type ChestKind = (typeof chestKinds)[number];

export const chestKind: Record<SkillId, ChestKind> = {
  frontend: "astral",
  backend: "star",
  mobile: "moon",
  tools: "pirate",
  quality: "star",
  design: "astral",
  ai: "nebula",
};

export const chestNames: Record<ChestKind, string> = {
  moon: "Moon chest",
  star: "Starsteel chest",
  astral: "Astral chest",
  nebula: "Nebula chest",
  pirate: "Pirate chest",
};
