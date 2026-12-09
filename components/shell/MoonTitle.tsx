import Image from "next/image";
import type { CSSProperties } from "react";

// Sizes of the images from scripts/model-title.py, rendered at 300 pixels per
// unit, so sizing by units keeps every title's letters the same size.
const sizes = {
  Projects: [960, 263],
  Skills: [594, 215],
  Contact: [1002, 214],
  Writing: [830, 266],
  About: [708, 212],
  // Muzvn00's moons.
  Gameplay: [1199, 265],
  "Contact-ice": [1002, 214],
} as const;

/** A moon's heading, carved from that moon's rock. */
export default function MoonTitle({ name }: { name: keyof typeof sizes }) {
  const [width, height] = sizes[name];
  return (
    <h1 className="moon-title">
      <Image
        src={`/images/${name.toLowerCase()}-title.webp`}
        alt={name.split("-")[0]}
        width={width}
        height={height}
        priority
        unoptimized
        draggable={false}
        style={{ "--units": width / 300 } as CSSProperties}
      />
    </h1>
  );
}
