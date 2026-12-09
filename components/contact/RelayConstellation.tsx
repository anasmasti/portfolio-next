"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";

type Point = { x: number; y: number };

// Where each star sits across the gutter, as a fraction of its width, and how
// far below the top of its field. The line zigzags so it reads as a figure
// drawn between stars, not a progress bar.
const stars = [
  { across: 0.8, drop: 10 },
  { across: 0.15, drop: 10 },
  { across: 0.9, drop: 10 },
  { across: 0.35, drop: 22 },
];
// Faint background stars along the way: height as a fraction of the line, and
// position across the gutter.
const dust = [
  [0.08, 0.7],
  [0.17, 0.25],
  [0.29, 0.85],
  [0.41, 0.1],
  [0.5, 0.6],
  [0.63, 0.3],
  [0.74, 0.8],
  [0.86, 0.2],
  [0.95, 0.65],
];
// A four-pointed glint, one unit from its centre to each tip.
const glint =
  "M0-1C.08-.33.33-.08 1 0 .33.08.08.33 0 1-.08.33-.33.08-1 0-.33-.08-.08-.33 0-1Z";

/**
 * The line of light from the satellite's port down the form. Each field has a
 * star on it; completing a field lights its star and the stretch to the next.
 */
export default function RelayConstellation({
  host,
  port,
  nodes,
  lit,
  spark,
}: {
  host: RefObject<HTMLDivElement | null>;
  port: RefObject<HTMLSpanElement | null>;
  nodes: RefObject<Array<HTMLElement | null>>;
  /** One flag per star: name, email, message, then ready to send. */
  lit: boolean[];
  /** Set when a message was just delivered: the light climbs back to the dish. */
  spark: number;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [points, setPoints] = useState<Point[] | null>(null);

  useEffect(() => {
    const frame = host.current;
    if (!frame) return;
    const measure = () => {
      const box = frame.getBoundingClientRect();
      const gutter = svg.current?.getBoundingClientRect().width ?? 0;
      const start = port.current?.getBoundingClientRect();
      if (!start || !gutter) return;
      const next: Point[] = [
        {
          x: start.left + start.width / 2 - box.left,
          y: start.top + start.height / 2 - box.top,
        },
      ];
      stars.forEach(({ across, drop }, i) => {
        const field = nodes.current[i]?.getBoundingClientRect();
        if (field)
          next.push({
            x: 8 + across * (gutter - 24),
            y: field.top - box.top + drop,
          });
      });
      setPoints((old) =>
        old &&
        old.length === next.length &&
        old.every(
          (p, i) =>
            Math.abs(p.x - next[i].x) < 0.5 && Math.abs(p.y - next[i].y) < 0.5
        )
          ? old
          : next
      );
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(frame);
    if (svg.current) observer?.observe(svg.current);
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [host, port, nodes]);

  const path = (a: Point, b: Point) => `M${a.x} ${a.y}L${b.x} ${b.y}`;
  const climb = points
    ? "M" +
      [...points]
        .reverse()
        .map((p) => `${p.x} ${p.y}`)
        .join("L")
    : "";
  const first = points?.[0];
  const last = points?.[points.length - 1];

  return (
    <svg className="relay-constellation" ref={svg} aria-hidden="true">
      {points && first && last && (
        <>
          {dust.map(([along, across], i) => (
            <circle
              key={i}
              className="relay-dust"
              style={{ "--i": i } as CSSProperties}
              cx={8 + across * 36}
              cy={first.y + along * (last.y - first.y)}
              r={i % 3 ? 1.1 : 1.7}
            />
          ))}
          {points.slice(1).map((to, i) => (
            <g key={i}>
              <path className="relay-thread" d={path(points[i], to)} />
              <path
                className="relay-thread-lit"
                pathLength="1"
                data-lit={i === 0 || lit[i - 1]}
                d={path(points[i], to)}
              />
            </g>
          ))}
          {points.slice(1).map((at, i) => (
            <g key={i} transform={`translate(${at.x} ${at.y})`}>
              <path
                className="relay-star"
                style={{ "--i": i } as CSSProperties}
                data-lit={lit[i]}
                d={glint}
              />
            </g>
          ))}
          {spark > 0 && (
            <circle key={spark} className="relay-spark" r="4.5">
              <animateMotion
                path={climb}
                dur="0.65s"
                keyPoints="0;1"
                keyTimes="0;1"
                calcMode="spline"
                keySplines="0.5 0 0.8 0.4"
                fill="freeze"
              />
              <animate
                attributeName="opacity"
                values="1;1;0"
                keyTimes="0;0.8;1"
                dur="0.65s"
                fill="freeze"
              />
            </circle>
          )}
        </>
      )}
    </svg>
  );
}
