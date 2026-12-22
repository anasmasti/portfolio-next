import { useEffect, useRef } from "react";
import { asset } from "../../../lib/asset";
import type { World } from "../../../lib/catalog/world";
import { rig } from "../core/rig";
import { rift, villages } from "../model/villages";

/** The pictures from scripts/worlds, seen from above: metres across and down. */
const sheets: Record<World, { wide: number; tall: number; top: number }> = {
  anas: { wide: 64, tall: 192, top: -156 },
  muzvn00: { wide: 64, tall: 108, top: -74 },
};

/**
 * Where the visitor stands, from above. The map turns with the camera, so up
 * is always ahead. Places out of view wait at the rim, the way to go.
 */
export default function MiniMap({
  world,
  village,
  onVisit,
}: {
  world: World;
  village: number;
  onVisit: (index: number) => void;
}) {
  const dial = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const arrow = useRef<SVGSVGElement>(null);
  const pins = useRef<(HTMLElement | null)[]>([]);
  const { wide, tall, top } = sheets[world];

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      if (!dial.current || !sheet.current || !arrow.current) return;
      const radius = dial.current.clientWidth / 2;
      const scale = radius / 21;
      const { player, yaw, facing } = rig;
      const x = (player.x + wide / 2) * scale;
      const y = (player.z - top) * scale;
      sheet.current.style.width = `${wide * scale}px`;
      sheet.current.style.height = `${tall * scale}px`;
      sheet.current.style.transformOrigin = `${x}px ${y}px`;
      sheet.current.style.transform = `translate(${radius - x}px, ${radius - y}px) rotate(${-yaw}rad)`;
      arrow.current.style.transform = `rotate(${Math.PI - facing - yaw}rad)`;
      const spots = [...villages[world].map(({ guide }) => guide), rift[world]];
      spots.forEach(([spotX, spotZ], index) => {
        const pin = pins.current[index];
        if (!pin) return;
        const dx = (spotX - player.x) * scale;
        const dy = (spotZ - player.z) * scale;
        const right = dx * Math.cos(yaw) + dy * Math.sin(yaw);
        const down = -dx * Math.sin(yaw) + dy * Math.cos(yaw);
        const far = Math.hypot(right, down);
        const rim = radius - 3;
        const k = far > rim ? rim / far : 1;
        pin.style.transform = `translate(${radius + right * k}px, ${radius + down * k}px)`;
        // Only the next place may wait at the rim, the others would pile up.
        pin.hidden = far > rim && index !== village + 1;
      });
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [world, village, wide, tall, top]);

  return (
    <div className="worlds-minimap">
      <div ref={dial} className="worlds-dial">
        <div
          ref={sheet}
          className="worlds-sheet"
          style={{
            backgroundImage: `url(${asset(`/models/worlds/map-${world}.webp`)})`,
          }}
        />
        <svg ref={arrow} viewBox="-10 -10 20 20" aria-hidden="true">
          <path d="M0-7.5 5.6 6 0 3-5.6 6Z" />
        </svg>
      </div>
      {villages[world].map(({ id, name }, index) => (
        <button
          key={id}
          ref={(pin) => {
            pins.current[index] = pin;
          }}
          className="worlds-pin"
          aria-label={`Walk to ${name}`}
          title={name}
          tabIndex={-1}
          data-here={index === village || undefined}
          onClick={() => onVisit(index)}
        />
      ))}
      <span
        ref={(pin) => {
          pins.current[villages[world].length] = pin;
        }}
        className="worlds-pin worlds-pin-rift"
        title="Wormhole"
      />
    </div>
  );
}
