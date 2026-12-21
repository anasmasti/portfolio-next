import { useEffect, useRef, type CSSProperties } from "react";
import type { World } from "../../../lib/catalog/world";
import wordmark from "./name.json";
import { rig } from "../core/rig";
import { worldName } from "../model/villages";

/** When a letter appears, counted from the first. */
const order = (i: number) => ({ "--i": i }) as CSSProperties;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * A name written the way its world would write it: cut in stone for Anas
 * Masti, the channel's own letters for Muzvn00. Given a hole to fall into, the
 * letters follow the camera down, the nearest first, and come back with it.
 */
export default function Name({ id, falls }: { id: World; falls?: boolean }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!falls) return;
    const own = id === "anas" ? 0 : 1;
    const letters = [...root.current!.querySelectorAll<HTMLElement>("i")];
    const role = root.current!.nextElementSibling as HTMLElement;
    let homes: { x: number; y: number; late: number }[] = [];
    // Where the letters rest, and who is closest to the hole.
    const measure = () => {
      homes = letters.map((letter) => {
        letter.style.transform = "";
        const box = letter.getBoundingClientRect();
        return {
          x: box.left + box.width / 2,
          y: box.top + box.height / 2,
          late: 0,
        };
      });
      const hole = rig.holes[own];
      const order = homes
        .map(({ x, y }, i) => [Math.hypot(hole.x - x, hole.y - y), i])
        .sort(([a], [b]) => a - b);
      order.forEach(([, i], place) => (homes[i].late = place * 0.018));
    };
    let frame = 0;
    let resting = true;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const gone = rig.aim === (own ? 1 : -1) ? rig.dive : 0;
      if (gone < 0.001) {
        if (!resting)
          for (const each of [...letters, role]) {
            each.style.transform = "";
            each.style.opacity = "";
          }
        resting = true;
        return;
      }
      if (resting) measure();
      resting = false;
      role.style.opacity = `${clamp(0.8 - gone * 7)}`;
      const hole = rig.holes[own];
      letters.forEach((letter, i) => {
        const { x, y, late } = homes[i];
        const t = clamp((gone - late) / 0.4) ** 1.7;
        const dx = hole.x - x;
        const dy = hole.y - y;
        const turn = Math.atan2(dy, dx);
        // A small swing on the way in, and longer the closer it gets.
        const swing = Math.sin(t * Math.PI) * 0.16;
        const long = 1 + Math.sin(t * Math.PI) * 1.1;
        letter.style.transform = `translate(${dx * t - dy * swing}px, ${dy * t + dx * swing}px) rotate(${turn}rad) scale(${long * (1 - t)}, ${1 - t}) rotate(${-turn}rad)`;
        letter.style.opacity = `${1 - t ** 3}`;
      });
    };
    draw();
    const again = () => (resting = true);
    window.addEventListener("resize", again);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", again);
    };
  }, [id, falls]);

  return (
    <strong ref={root} className={`worlds-name worlds-name-${id}`}>
      <span className="sr-only">{worldName[id]}</span>
      <span aria-hidden="true">
        {id === "anas"
          ? worldName[id].split("").map((letter, i) =>
              letter === " " ? (
                " "
              ) : (
                <i key={i} style={order(i)}>
                  {letter}
                </i>
              )
            )
          : wordmark.letters.map(({ x, width, path }, i) => (
              <i
                key={x}
                style={{
                  ...order(i),
                  left: `${x / 10}%`,
                  width: `${width / 10}%`,
                }}
              >
                <svg viewBox={`0 0 ${width} ${wordmark.height}`}>
                  <path d={path} />
                </svg>
              </i>
            ))}
      </span>
    </strong>
  );
}
