import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { archivedPortfolios } from "../../../lib/catalog/archive";
import { projects } from "../../../lib/catalog/projects";
import type { MediumPost } from "../../../lib/feeds/medium";
import { easels, lecterns, plaques, rooms, type Exhibit } from "../model/rooms";

type Draw = (
  c: CanvasRenderingContext2D,
  width: number,
  height: number
) => void | Promise<void>;
const face = "Manrope, sans-serif";
const ink = "#2b1a12";

function load(source: string) {
  const image = new Image();
  image.src = source;
  return image.decode().then(() => image);
}
/** Fits an image into a box without cropping it. */
function fit(
  c: CanvasRenderingContext2D,
  image: HTMLImageElement,
  [x, y, width, height]: [number, number, number, number]
) {
  const k = Math.min(width / image.width, height / image.height);
  const w = image.width * k;
  const h = image.height * k;
  c.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}
/** Writes in lines no wider than asked and returns where the next one goes. */
function write(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  line: number
) {
  let row = "";
  for (const word of text.split(" ")) {
    const longer = row ? `${row} ${word}` : word;
    if (c.measureText(longer).width > width && row) {
      c.fillText(row, x, y);
      y += line;
      row = word;
    } else row = longer;
  }
  c.fillText(row, x, y);
  return y + line;
}

/** A sheet of paper, drawn once the fonts are there. */
function Sheet({
  exhibit: { at, yaw, pitch = 0, size },
  scale = 420,
  paper = "#efe2c8",
  draw,
}: {
  exhibit: Pick<Exhibit, "at" | "yaw" | "pitch" | "size">;
  scale?: number;
  paper?: string;
  draw: Draw;
}) {
  const [width, height] = size;
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const c = canvas.getContext("2d")!;
    c.fillStyle = paper;
    c.fillRect(0, 0, canvas.width, canvas.height);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  }, [width, height, scale, paper]);
  useEffect(() => {
    let current = true;
    const canvas = texture.image as HTMLCanvasElement;
    const c = canvas.getContext("2d")!;
    void Promise.all([
      document.fonts.load(`300 64px ${face}`),
      document.fonts.load(`600 64px ${face}`),
    ])
      .then(async () => {
        if (!current) return;
        c.fillStyle = paper;
        c.fillRect(0, 0, canvas.width, canvas.height);
        // The fibres of the paper, and shade where the frame meets it.
        for (let i = 0; i < 900; i++) {
          c.fillStyle = `rgb(90 55 25 / ${0.015 + ((i * 7) % 10) * 0.003})`;
          const x = ((i * 7919) % 1000) / 1000;
          const y = ((i * 104729) % 997) / 997;
          c.fillRect(x * canvas.width, y * canvas.height, 2 + (i % 14), 1.5);
        }
        c.fillStyle = ink;
        c.textBaseline = "alphabetic";
        await draw(c, canvas.width, canvas.height);
      })
      // A picture that does not load leaves its paper empty.
      .catch(() => {})
      .finally(() => {
        if (current) texture.needsUpdate = true;
      });
    return () => {
      current = false;
    };
  }, [texture, draw, paper]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group position={[...at]} rotation={[0, yaw, 0]}>
      <mesh rotation={[-pitch, 0, 0]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          map={texture}
          color="#e6b98c"
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </group>
  );
}
/** Frames keep their paper a little behind the wood. */
const behind = (exhibit: Exhibit, by: number): Exhibit => ({
  ...exhibit,
  at: [
    exhibit.at[0] - Math.sin(exhibit.yaw) * by,
    exhibit.at[1],
    exhibit.at[2] - Math.cos(exhibit.yaw) * by,
  ],
});

const line = (
  c: CanvasRenderingContext2D,
  width: number,
  height: number,
  tone: string
) => {
  c.strokeStyle = tone;
  c.lineWidth = width * 0.003;
  const edge = width * 0.035;
  c.strokeRect(edge, edge, width - 2 * edge, height - 2 * edge);
};
const title = (
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  weight = 300
) => {
  c.font = `${weight} ${size}px ${face}`;
  c.letterSpacing = `${-size * 0.04}px`;
  c.fillText(text, x, y);
  c.letterSpacing = "0px";
};

/** What hangs in the house of About: only what is true, one thing a frame. */
const drawings: Record<string, Draw> = {
  anas(c, w, h) {
    line(c, w, h, "#b4602c");
    title(c, "Anas Masti", w * 0.085, h * 0.42, w * 0.152);
    c.font = `600 ${w * 0.041}px ${face}`;
    c.fillText("Full-stack JavaScript engineer", w * 0.092, h * 0.62);
    c.font = `400 ${w * 0.033}px ${face}`;
    c.fillText("Casablanca, Morocco", w * 0.092, h * 0.83);
    c.textAlign = "right";
    c.fillText("Web, mobile, developer tools", w * 0.91, h * 0.83);
    c.textAlign = "left";
  },
  angular(c, w, h) {
    line(c, w, h, "#b02a5c");
    const at = (points: number[][], k: number) => {
      c.beginPath();
      points.forEach(([x, y], i) =>
        c[i ? "lineTo" : "moveTo"](w * 0.22 + x * k, h * 0.46 - y * k)
      );
      c.closePath();
      c.fill();
    };
    const k = h * 0.25;
    const shield = c.createLinearGradient(0, h * 0.2, w * 0.4, h * 0.8);
    shield.addColorStop(0, "#e8285f");
    shield.addColorStop(1, "#8a25c9");
    c.fillStyle = shield;
    at(
      [
        [0, 1],
        [0.9, 0.66],
        [0.76, -0.55],
        [0, -1],
        [-0.76, -0.55],
        [-0.9, 0.66],
      ],
      k
    );
    c.fillStyle = "#efe2c8";
    at(
      [
        [0, 0.64],
        [0.5, -0.54],
        [0.25, -0.54],
        [0.15, -0.27],
        [-0.15, -0.27],
        [-0.25, -0.54],
        [-0.5, -0.54],
      ],
      k
    );
    c.fillStyle = "#b6267e";
    at(
      [
        [0, 0.24],
        [0.08, -0.05],
        [-0.08, -0.05],
      ],
      k
    );
    c.fillStyle = ink;
    title(c, "Angular", w * 0.42, h * 0.42, w * 0.128);
    title(c, "contributor", w * 0.42, h * 0.62, w * 0.084);
    c.font = `600 ${w * 0.036}px ${face}`;
    c.fillText("Anas Masti", w * 0.075, h * 0.87);
    c.textAlign = "right";
    c.fillText("github.com/muzvn00", w * 0.925, h * 0.87);
    c.textAlign = "left";
  },
  yovi(c, w, h) {
    line(c, w, h, "#12705f");
    title(c, "Yovi Labs", w * 0.08, h * 0.36, w * 0.135);
    c.font = `400 ${w * 0.048}px ${face}`;
    write(
      c,
      "Open-source libraries and tools that make the next build better",
      w * 0.085,
      h * 0.55,
      w * 0.8,
      w * 0.065
    );
    c.font = `600 ${w * 0.036}px ${face}`;
    c.fillText("github.com/yovi-labs", w * 0.085, h * 0.87);
  },
  casablanca(c, w, h) {
    // The Atlantic on the left, the coast running up to the north east.
    c.fillStyle = "#1c5a6b";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w * 0.86, 0);
    c.bezierCurveTo(w * 0.66, h * 0.26, w * 0.6, h * 0.34, w * 0.46, h * 0.46);
    c.bezierCurveTo(w * 0.36, h * 0.56, w * 0.2, h * 0.7, w * 0.12, h);
    c.lineTo(0, h);
    c.fill();
    c.strokeStyle = "rgb(239 226 200 / 0.28)";
    c.lineWidth = w * 0.002;
    for (let i = 1; i < 6; i++) {
      const by = i * w * 0.035;
      c.beginPath();
      c.moveTo(w * 0.86 - by * 1.3, 0);
      c.bezierCurveTo(
        w * 0.66 - by,
        h * 0.26 - by * 0.4,
        w * 0.6 - by,
        h * 0.34 - by * 0.4,
        w * 0.46 - by,
        h * 0.46 - by * 0.5
      );
      c.bezierCurveTo(
        w * 0.36 - by,
        h * 0.56 - by * 0.5,
        w * 0.2 - by,
        h * 0.7 - by * 0.4,
        w * 0.12 - by,
        h
      );
      c.stroke();
    }
    c.fillStyle = "#c8431c";
    c.beginPath();
    c.arc(w * 0.485, h * 0.47, w * 0.016, 0, 7);
    c.fill();
    c.fillStyle = ink;
    title(c, "Casablanca", w * 0.42, h * 0.7, w * 0.098);
    c.font = `600 ${w * 0.036}px ${face}`;
    c.fillText("33.57° N, 7.59° W", w * 0.425, h * 0.83);
  },
  muzvn00(c, w, h) {
    c.fillStyle = "#07131c";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      c.fillStyle = `rgb(110 190 225 / ${0.08 + (i % 5) * 0.04})`;
      const x = ((i * 613) % 997) / 997;
      c.fillRect(x * w, (((i * 271) % 983) / 983) * h, 2, h * 0.09);
    }
    c.fillStyle = "#dff3fb";
    title(c, "Muzvn00", w * 0.08, h * 0.48, w * 0.165, 600);
    c.font = `400 ${w * 0.048}px ${face}`;
    c.fillText("The same person, after hours", w * 0.085, h * 0.66);
    c.font = `600 ${w * 0.036}px ${face}`;
    c.fillText("Games, rain and a warm TV", w * 0.085, h * 0.87);
  },
};
export const Plaques = () =>
  plaques.map((plaque) => (
    <Sheet
      key={plaque.id}
      exhibit={behind(plaque, 0.055)}
      draw={drawings[plaque.id]}
    />
  ));

const captions: Record<string, string> = {
  Career: "Career, a company I worked with",
  Portfolio: "An earlier portfolio of mine",
};
const gallery = [...projects, ...archivedPortfolios].map(
  ({ image, name, category }): Draw =>
    async (c, w, h) => {
      c.font = `600 ${w * 0.062}px ${face}`;
      write(c, name, w * 0.09, h * 0.86, w * 0.82, w * 0.07);
      c.font = `400 ${w * 0.042}px ${face}`;
      c.fillText(captions[category] ?? category, w * 0.09, h * 0.93);
      fit(c, await load(image), [w * 0.14, h * 0.1, w * 0.72, h * 0.62]);
    }
);
export const Gallery = () => (
  <>
    {rooms.projects.exhibits.map((frame, index) => (
      <Sheet
        key={frame.id}
        exhibit={behind(frame, 0.055)}
        draw={gallery[index]}
      />
    ))}
    {easels.map((at) => (
      <Easel key={at[0]} at={at} />
    ))}
  </>
);
/** Three legs, a ledge and a frame, in the dark wood of the room's doors. */
function Easel({ at: [x, y, z] }: { at: Exhibit["at"] }) {
  const wood = <meshStandardMaterial color="#4a2616" roughness={0.75} />;
  return (
    <group position={[x, 0, z]}>
      {[-0.38, 0.38].map((side) => (
        <mesh
          key={side}
          position={[side, 1.05, -0.15]}
          rotation={[-0.08, 0, -side * 0.18]}
          castShadow
        >
          <boxGeometry args={[0.06, 2.15, 0.06]} />
          {wood}
        </mesh>
      ))}
      <mesh position={[0, 0.9, -0.5]} rotation={[0.42, 0, 0]} castShadow>
        <boxGeometry args={[0.06, 1.95, 0.06]} />
        {wood}
      </mesh>
      <mesh position={[0, y - 0.57, 0.02]} castShadow>
        <boxGeometry args={[1.18, 0.07, 0.16]} />
        {wood}
      </mesh>
      <mesh position={[0, y, -0.12]} castShadow>
        <boxGeometry args={[1.12, 1.12, 0.05]} />
        {wood}
      </mesh>
    </group>
  );
}

/** An open book: the story's name on the left, its first page on the right. */
const story =
  (post: MediumPost | undefined, page: number): Draw =>
  async (c, w, h) => {
    const fold = c.createLinearGradient(w * 0.4, 0, w * 0.6, 0);
    fold.addColorStop(0, "rgb(70 40 20 / 0)");
    fold.addColorStop(0.5, "rgb(70 40 20 / 0.55)");
    fold.addColorStop(1, "rgb(70 40 20 / 0)");
    c.fillStyle = fold;
    c.fillRect(w * 0.4, 0, w * 0.2, h);
    c.fillStyle = ink;
    c.font = `600 ${w * 0.036}px ${face}`;
    const next = write(
      c,
      post?.title ?? "Stories by Anas",
      w * 0.055,
      h * 0.17,
      w * 0.37,
      w * 0.047
    );
    c.font = `400 ${w * 0.022}px ${face}`;
    if (post?.date) c.fillText(post.date, w * 0.055, next + h * 0.01);
    c.fillStyle = "rgb(43 26 18 / 0.28)";
    for (let y = h * 0.64; y < h * 0.92; y += h * 0.05)
      c.fillRect(w * 0.055, y, w * (0.36 - ((y * 7) % 9) * 0.01), h * 0.009);
    for (let y = h * 0.1; y < h * 0.92; y += h * 0.05)
      c.fillRect(w * 0.57, y, w * (0.36 - ((y * 5) % 11) * 0.01), h * 0.009);
    c.fillStyle = ink;
    c.font = `400 ${w * 0.02}px ${face}`;
    c.fillText(String(page * 2 + 2), w * 0.92, h * 0.97);
  };
export function Books({ posts }: { posts: MediumPost[] }) {
  const pages = useMemo(
    () => lecterns.map((_, index) => story(posts[index], index)),
    [posts]
  );
  return lecterns.map((lectern, index) => (
    <Sheet
      key={lectern.id}
      exhibit={{
        ...lectern,
        at: [lectern.at[0], lectern.at[1] + 0.036, lectern.at[2]],
        pitch: 1.0123,
        size: [0.86, 0.55],
      }}
      scale={1100}
      draw={pages[index]}
    />
  ));
}
