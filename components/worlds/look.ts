// What the visitor wears. The clothes are layers of scripts/worlds/people.py,
// the dyes are the colours of its white materials.
import type { Secret } from "./secrets";

/** Each set of clothes: its layers, and the joint every layer hangs on. */
const sides = (layer: string, joint: string) => ({
  [`${layer}L`]: `${joint}L`,
  [`${layer}R`]: `${joint}R`,
});
export const clothes = {
  coat: {
    name: "Traveller",
    layers: {
      belt: "hips",
      pouch: "hips",
      coat: "torso",
      ...sides("skirt", "tail"),
      ...sides("sleeve", "arm"),
    },
  },
  haori: {
    name: "Haori",
    layers: {
      haori: "torso",
      ...sides("panel", "tail"),
      ...sides("wide", "arm"),
    },
  },
  hoodie: {
    name: "Hoodie",
    layers: {
      hoodie: "torso",
      ...sides("bulk", "arm"),
      ...sides("cuff", "fore"),
    },
  },
} satisfies Record<string, { name: string; layers: Record<string, string> }>;

export const hats = {
  none: "None",
  fez: "Tarbouche",
  straw: "Straw hat",
  headset: "Headset",
};

export const dyes = {
  indigo: {
    name: "Indigo",
    cloth: "#3e4071",
    over: "#67386c",
    sash: "#ce7d34",
  },
  saffron: {
    name: "Saffron",
    cloth: "#b56f1f",
    over: "#6e2b22",
    sash: "#2f7377",
  },
  garnet: {
    name: "Garnet",
    cloth: "#7c1f2c",
    over: "#2f2740",
    sash: "#d3a24a",
  },
  cedar: { name: "Cedar", cloth: "#2f5d4a", over: "#b99c6d", sash: "#b5482f" },
  ink: { name: "Ink", cloth: "#25252f", over: "#34548c", sash: "#4fb6d6" },
  salt: { name: "Salt", cloth: "#cfc3ae", over: "#3d5f86", sash: "#b8442f" },
};
export type Dyed = "cloth" | "over" | "sash" | "pane";

export const glasses = {
  copper: { name: "Copper", pane: "#f9bc7c" },
  violet: { name: "Violet", pane: "#a786ff" },
  sea: { name: "Sea", pane: "#5fd4e6" },
  smoke: { name: "Smoke", pane: "#8c93a3" },
};

export type Look = {
  clothes: keyof typeof clothes;
  hat: keyof typeof hats;
  dye: keyof typeof dyes;
  glass: keyof typeof glasses;
  /** These two have to be found first. */
  mask: boolean;
  sword: boolean;
  rug: boolean;
};
export const plain: Look = {
  clothes: "coat",
  hat: "none",
  dye: "indigo",
  glass: "copper",
  mask: true,
  sword: true,
  rug: true,
};

/** Storage can hold anything, so every choice has to exist. */
export function asLook(saved: unknown): Look {
  const from = (saved ?? {}) as Record<string, unknown>;
  const one = <T extends object>(
    list: T,
    key: "clothes" | "hat" | "dye" | "glass"
  ) =>
    (Object.hasOwn(list, String(from[key]))
      ? from[key]
      : plain[key]) as keyof T;
  const worn = (key: "mask" | "sword" | "rug") => from[key] !== false;
  return {
    clothes: one(clothes, "clothes"),
    hat: one(hats, "hat"),
    dye: one(dyes, "dye"),
    glass: one(glasses, "glass"),
    mask: worn("mask"),
    sword: worn("sword"),
    rug: worn("rug"),
  };
}

/** Whether the look asks for the second file of clothes. */
export const isSpare = ({ clothes, hat }: Look) =>
  clothes !== "coat" || hat !== "none";

/** The layers that show, out of everything that hangs on the joints. */
export function worn(look: Look, found: Secret[]) {
  const masked = look.mask && found.includes("mask");
  return new Set<string>([
    ...Object.keys(clothes[look.clothes].layers),
    look.hat,
    ...(look.rug ? ["gear"] : []),
    ...(masked ? ["mask"] : []),
    // The brim of the straw hat sits where the ears would be.
    ...(look.hat === "straw" ? [] : ["ears"]),
    ...(look.sword && found.includes("sword") ? ["sheath"] : []),
  ]);
}

const key = "portfolio-look";
export function recallLook(): Look {
  try {
    return asLook(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return plain;
  }
}
export function rememberLook(look: Look) {
  try {
    localStorage.setItem(key, JSON.stringify(look));
  } catch {
    // Private windows forget, and that is fine.
  }
}
