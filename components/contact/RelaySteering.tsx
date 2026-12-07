import { useRef } from "react";
import { FiRadio } from "react-icons/fi";
import type { Relay } from "./useRelay";
export default function RelaySteering({
  relay,
  onProject,
}: {
  relay: Pick<Relay, "bearing" | "setBearing">;
  onProject: () => void;
}) {
  const drag = useRef<{ x: number; bearing: number; moved: boolean } | null>(
    null
  );
  return (
    <button
      type="button"
      className="relay-steer"
      aria-label="Project the contact form. Drag or use left and right arrow keys to rotate the relay."
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
          x: e.clientX,
          bearing: relay.bearing,
          moved: false,
        };
      }}
      onPointerMove={(e) => {
        const start = drag.current;
        if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const dx = e.clientX - start.x;
        if (Math.abs(dx) > 3) start.moved = true;
        if (start.moved) relay.setBearing(start.bearing + dx * 0.012);
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onClick={() => {
        if (!drag.current?.moved) {
          relay.setBearing(0);
          onProject();
        }
        drag.current = null;
      }}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        relay.setBearing((v) => v + (e.key === "ArrowLeft" ? -0.18 : 0.18));
      }}
    >
      <span>
        <FiRadio aria-hidden="true" /> Replay signal
      </span>
    </button>
  );
}
