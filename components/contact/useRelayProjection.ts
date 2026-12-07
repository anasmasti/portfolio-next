import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Relay } from "./useRelay";
export function useRelayProjection(
  relay: Relay,
  visualStatus: string,
  effects: boolean
) {
  const projection = useRef<SVGSVGElement>(null);
  const composer = useRef<HTMLDivElement>(null);
  const [scan, setScan] = useState(0);
  const receiver = useRef<HTMLSpanElement>(null);
  const packet = useRef<SVGPathElement>(null);
  const transit = useRef<Animation | null>(null);
  useEffect(
    () => () => transit.current?.cancel(),
    [effects, visualStatus, scan]
  );
  const lastPacket = useRef(-Infinity);
  const { bindProjector } = relay;
  useLayoutEffect(() => {
    const svg = projection.current;
    const panel = composer.current;
    if (!svg || !panel || visualStatus !== "docked" || !effects) return;
    const field = receiver.current;
    if (!field) return;
    let point: { x: number; y: number; canvas: HTMLCanvasElement } | undefined;
    let bounds = svg.getBoundingClientRect();
    let box = field.getBoundingClientRect();
    let canvasBounds: DOMRect | undefined;
    const paint = () => {
      if (!point || !canvasBounds) return;
      const x = canvasBounds.left - bounds.left + point.x * canvasBounds.width;
      const y = canvasBounds.top - bounds.top + point.y * canvasBounds.height;
      const endX = box.left - bounds.left + box.width / 2;
      const endY = box.top - bounds.top + box.height / 2;
      const source = "M" + x + " " + y + " L" + endX + " ";
      const dx = endX - x,
        dy = endY - y;
      const length = Math.max(1, Math.hypot(dx, dy));
      const nx = (-dy / length) * 5,
        ny = (dx / length) * 5;
      svg.children[0].setAttribute(
        "d",
        "M" +
          x +
          " " +
          y +
          " L" +
          (endX + nx) +
          " " +
          (endY + ny) +
          " L" +
          (endX - nx) +
          " " +
          (endY - ny) +
          " Z"
      );
      const trace = source + endY;
      svg.children[1].setAttribute("d", trace);
      svg.children[2].setAttribute("d", trace);
      svg.children[3].setAttribute("cx", String(x));
      svg.children[3].setAttribute("cy", String(y));
    };
    bindProjector((x, y, canvas) => {
      if (canvas !== point?.canvas)
        canvasBounds = canvas.getBoundingClientRect();
      point = { x, y, canvas };
      paint();
    });
    const measure = () => {
      bounds = svg.getBoundingClientRect();
      box = field.getBoundingClientRect();
      canvasBounds = point?.canvas.getBoundingClientRect();
      paint();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    let measurement = 0;
    const afterScroll = () => {
      cancelAnimationFrame(measurement);
      measurement = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", afterScroll, true);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(measurement);
      window.removeEventListener("scroll", afterScroll, true);
      bindProjector(null);
    };
  }, [bindProjector, visualStatus, effects, scan]);

  function pulseReceiver() {
    const now = performance.now();
    if (
      effects &&
      packet.current &&
      visualStatus === "docked" &&
      now - lastPacket.current > 380
    ) {
      lastPacket.current = now;
      transit.current?.cancel();
      const animation = packet.current.animate(
        [{ strokeDashoffset: "-1" }, { strokeDashoffset: ".06" }],
        { duration: 350, easing: "ease-in" }
      );
      transit.current = animation;
      animation.onfinish = relay.receive;
    }
  }
  return {
    projection,
    composer,
    scan,
    setScan,
    receiver,
    packet,
    pulseReceiver,
  };
}
