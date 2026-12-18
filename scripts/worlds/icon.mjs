// Draws the site's icon: two threads of matter, violet and teal, wound into
// each other like the streams between the entrance's two black holes.
// node scripts/worlds/icon.mjs
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const violet = ["#c9a2ec", "#9a69c9", "#6f3f9e"];
const teal = ["#a6dde2", "#5fa3ad", "#3a7480"];
// One thread hooks in from the edge and curls round the empty middle.
const hook = "M70 380 C30 210 170 64 316 92 C430 114 444 262 338 300";

function svg(width, scales) {
  const threads = (colours, turn) =>
    scales
      .map(
        (scale, i) =>
          `<path d="${hook}" stroke="${colours[i]}" stroke-width="${width}" transform="rotate(${turn} 256 256) translate(256 256) scale(${scale}) translate(-256 -256)"/>`
      )
      .join("");
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g fill="none" stroke-linecap="round" transform="translate(256 256) scale(1.2) translate(-256 -244)">${threads(violet, 0)}${threads(teal, 180)}</g></svg>`
  );
}
// Fine threads where there is room; two bold ones for the 16 px tab.
const large = svg(15, [1, 0.88, 0.76]);
const small = svg(44, [1, 0.74]);

const png = (from, size) =>
  sharp(from, { density: 300 })
    .resize(size, size, { kernel: "lanczos3" })
    .ensureAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();
await writeFile("app/icon.png", await png(large, 192));
// Apple draws its icons on white, so this one gets its own night.
await writeFile(
  "app/apple-icon.png",
  await sharp({
    create: { width: 180, height: 180, channels: 4, background: "#0c0812" },
  })
    .composite([{ input: await png(large, 150), left: 15, top: 15 }])
    .png({ compressionLevel: 9 })
    .toBuffer()
);
// An .ico is a list of sizes in front of ordinary PNG files.
const sizes = [16, 32, 48];
const files = await Promise.all(sizes.map((size) => png(small, size)));
const head = Buffer.alloc(6 + 16 * files.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(files.length, 4);
let at = head.length;
files.forEach((file, i) => {
  const entry = 6 + 16 * i;
  head[entry] = head[entry + 1] = sizes[i];
  head.writeUInt16LE(1, entry + 4);
  head.writeUInt16LE(32, entry + 6);
  head.writeUInt32LE(file.length, entry + 8);
  head.writeUInt32LE(at, entry + 12);
  at += file.length;
});
await writeFile("app/favicon.ico", Buffer.concat([head, ...files]));
