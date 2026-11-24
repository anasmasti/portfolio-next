import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
const root = "C:/Users/anasm/Documents/Codex";
await fs.mkdir("public/images", { recursive: true });
await fs.mkdir("public/fonts", { recursive: true });
const sources = [
  [
    "ilm-learning",
    "ILM/mobile/mobile/branding/play-store/2026-11-v3/captures/path-en.png",
  ],
  ["qeblah", "Qeblah/assets/brand/preview.png"],
  [
    "sunny",
    "Wait is it sunny/source/assets/store/skill-v2/captures/timeline-day.png",
  ],
  ["just-black", "Just Black 3/assets/screenshots/react-tsx.jpg"],
  ["screenloom", "Screenloom/artifacts/examples/preview-en.png"],
];
const manifest = [];
for (const [id, file] of sources) {
  const input = await fs.readFile(path.join(root, file));
  const out = `public/images/${id}.webp`;
  await sharp(input)
    .resize({
      width: id.startsWith("ilm") || id === "sunny" ? 420 : 1000,
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toFile(out);
  manifest.push({
    file: out,
    source: file,
    sha256: createHash("sha256")
      .update(await fs.readFile(out))
      .digest("hex"),
  });
}
for (const [id, video] of [
  ["stray", "WwVmcxc1zX4"],
  ["limbo", "PfG8N4WXiDs"],
]) {
  const url = `https://i.ytimg.com/vi/${video}/hqdefault.jpg`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Thumbnail unavailable");
  const input = Buffer.from(await response.arrayBuffer());
  await sharp(input)
    .resize(480, 270, { fit: "cover" })
    .jpeg({ quality: 85 })
    .toFile(`public/images/${id}.jpg`);
  manifest.push({ file: `public/images/${id}.jpg`, source: url });
}
for (const [family, id, license] of [
  ["Manrope", "manrope", "manrope"],
  ["Cinzel", "cinzel", "cinzel"],
]) {
  const url = `https://raw.githubusercontent.com/google/fonts/main/ofl/${id}/${family}%5Bwght%5D.ttf`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Font unavailable");
  await fs.writeFile(
    `public/fonts/${id}.ttf`,
    Buffer.from(await response.arrayBuffer())
  );
  const notice = await (
    await fetch(
      `https://raw.githubusercontent.com/google/fonts/main/ofl/${license}/OFL.txt`
    )
  ).text();
  await fs.writeFile(`public/fonts/${id}-OFL.txt`, notice);
  const css = await (
    await fetch(
      `https://fonts.googleapis.com/css2?family=${family}:wght@${id === "manrope" ? "200..800" : "400..900"}&display=swap`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        },
      }
    )
  ).text();
  const woffUrl = [...css.matchAll(/url\((https:[^)]+\.woff2)\)/g)].at(-1)?.[1];
  if (!woffUrl) throw new Error("Compressed font unavailable");
  const compressed = await fetch(woffUrl);
  if (!compressed.ok) throw new Error("Compressed font download failed");
  await fs.writeFile(
    `public/fonts/${id}.woff2`,
    Buffer.from(await compressed.arrayBuffer())
  );
  manifest.push({
    file: `public/fonts/${id}.woff2`,
    source: woffUrl,
    license: `public/fonts/${id}-OFL.txt`,
  });
  manifest.push({
    file: `public/fonts/${id}.ttf`,
    source: url,
    license: `public/fonts/${id}-OFL.txt`,
  });
}
await fs.writeFile(
  "public/asset-provenance.json",
  JSON.stringify(manifest, null, 2) + "\n"
);
console.log(
  "Prepared optimized real project captures, video thumbnails and licensed fonts."
);
