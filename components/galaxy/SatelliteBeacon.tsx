"use client";
import type { World } from "../../lib/catalog/world";
import type { Destination } from "../../lib/destinations";

export default function SatelliteBeacon({
  id,
  modeled = false,
  world,
  radius,
  label,
  onOpen,
}: {
  id: Destination;
  modeled?: boolean;
  world?: World;
  radius?: number;
  label: string;
  onOpen: (destination: Destination) => void;
}) {
  return (
    <button
      type="button"
      className="satellite-beacon"
      data-moon={id}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={() => onOpen(id)}
    >
      <span
        className="satellite-moon"
        aria-hidden="true"
        style={
          modeled
            ? undefined
            : {
                width: (radius ?? 0.145) * 154,
                backgroundImage:
                  "url(/images/moon-" +
                  (world === "muzvn00" && id === "contact"
                    ? "icy-contact"
                    : id) +
                  "-disc.webp)",
              }
        }
      />
      <span className="satellite-name">{label}</span>
    </button>
  );
}
