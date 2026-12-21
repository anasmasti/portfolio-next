// Bakes become web images: node scripts/worlds/optimize.mjs <bake folder>
// Each group also gets a half-size copy for phones. Previews are left out, and
// the maps seen from above stay small.
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { join, parse } from "node:path";
import sharp from "sharp";

const from = process.argv[2];
const to = new URL("../../public/models/worlds/", import.meta.url);
await mkdir(to, { recursive: true });
for (const file of await readdir(from)) {
  const { name, ext } = parse(file);
  if (ext === ".glb" || ext === ".bin")
    await copyFile(join(from, file), new URL(file, to));
  // Where every open door is: components/worlds/scene/Doorways.tsx draws the rooms.
  if (file === "doorways.json")
    await copyFile(
      join(from, file),
      new URL("../../components/worlds/model/doorways.json", import.meta.url)
    );
  if (ext !== ".png" || /^back-|-[01]$/.test(name)) continue;
  const image = sharp(join(from, file)).removeAlpha();
  if (name.startsWith("map-")) {
    // Night is too dark to read at the size of a coin.
    await image
      .modulate({ brightness: name === "map-muzvn00" ? 2.4 : 1.15 })
      .webp({ quality: 80, effort: 6 })
      .toFile(new URL(`${name}.webp`, to).pathname.replace(/^\/(\w:)/, "$1"));
    continue;
  }
  const { width } = await image.metadata();
  const options = { quality: 82, effort: 6, smartSubsample: true };
  await image
    .clone()
    .webp(options)
    .toFile(new URL(`${name}.webp`, to).pathname.replace(/^\/(\w:)/, "$1"));
  await image
    .resize(width / 2)
    .webp(options)
    .toFile(
      new URL(`${name}-small.webp`, to).pathname.replace(/^\/(\w:)/, "$1")
    );
}
