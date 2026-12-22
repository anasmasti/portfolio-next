import type { SkillId } from "../../lib/catalog/skills";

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
