// Paints the About globe in the galaxy palette from Natural Earth's public-domain land polygons:
// https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson
//
// node scripts/render-globe.mjs path/to/ne_110m_land.geojson
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const { features } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const asset = (name) =>
  fileURLToPath(new URL("../public/images/" + name, import.meta.url));
const width = 2048,
  height = 1024;
const point = ([lon, lat]) =>
  `${(((lon + 180) / 360) * width).toFixed(1)} ${(((90 - lat) / 180) * height).toFixed(1)}`;
const land = features
  .flatMap(({ geometry }) => geometry.coordinates)
  .map((ring) => `M${ring.map(point).join("L")}Z`)
  .join("");
const graticule = Array.from({ length: 12 }, (_, i) => {
  const x = (i / 12) * width;
  return `M${x} 0V${height}`;
})
  .concat([1, 2, 3, 4, 5].map((i) => `M0 ${(i / 6) * height}H${width}`))
  .join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
<rect width="100%" height="100%" fill="#121a42"/>
<path d="${graticule}" fill="none" stroke="#90cfdf" stroke-opacity=".16" stroke-width="1.5"/>
<path d="${land}" fill="#6a56a8" fill-rule="evenodd" stroke="#d9c4ff" stroke-width="2" stroke-linejoin="round"/>
</svg>`;
const map = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
await sharp(map, { raw: { width, height, channels: 3 } })
  .webp({ quality: 90 })
  .toFile(asset("moon-about.webp"));

// Still views of the globe, turned to Casablanca.
const rad = Math.PI / 180,
  lat0 = 33.57 * rad,
  lon0 = -7.59 * rad;
async function still(size, name, beacon) {
  const pixels = Buffer.alloc(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) * (2 / size) - 1,
        y = 1 - (j + 0.5) * (2 / size),
        rho = Math.hypot(x, y);
      if (rho >= 1) continue;
      const z = Math.sqrt(1 - rho * rho);
      const lat = Math.asin(y * Math.cos(lat0) + z * Math.sin(lat0));
      const lon = lon0 + Math.atan2(x, z * Math.cos(lat0) - y * Math.sin(lat0));
      const u = Math.floor(((lon / rad + 540) % 360) * (width / 360)),
        v = Math.min(height - 1, Math.floor((90 - lat / rad) * (height / 180)));
      const light = 0.3 + 0.85 * Math.max(0, -0.5 * x + 0.45 * y + 0.74 * z);
      const rim = (1 - z) ** 3;
      const spot = beacon ? Math.hypot(x, y) : 9;
      const home = spot < 0.022 ? 1 : Math.abs(spot - 0.07) < 0.006 ? 0.8 : 0;
      const color = [0, 1, 2].map((c) => {
        const base =
          map[(v * width + u) * 3 + c] * light + [150, 125, 255][c] * rim;
        return Math.min(255, base * (1 - home) + [245, 212, 163][c] * home);
      });
      const edge = Math.min(1, (1 - rho) * size * 0.5);
      pixels.set([...color, 255 * edge], 4 * (j * size + i));
    }
  await sharp(pixels, { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: 88 })
    .toFile(asset(name));
}
await still(80, "moon-about-disc.webp", false);
await still(640, "about-globe.webp", true);
