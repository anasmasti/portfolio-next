import sharp from "sharp";

// Rasterize two lit spheres with seeded terrain so the same worlds appear
// immediately on phones and in reduced-motion mode.
const size = 600;
const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
const blend = (a, b, t) =>
  a.map((channel, i) => channel + (b[i] - channel) * t);
function hash(x, y, z) {
  let n =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(z, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise(x, y, z) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z);
  const smooth = (t) => t * t * (3 - 2 * t);
  const tx = smooth(x - ix),
    ty = smooth(y - iy),
    tz = smooth(z - iz);
  let value = 0;
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++)
      for (let c = 0; c < 2; c++) {
        value +=
          hash(ix + a, iy + b, iz + c) *
          (a ? tx : 1 - tx) *
          (b ? ty : 1 - ty) *
          (c ? tz : 1 - tz);
      }
  return value;
}
function terrain(x, y, z) {
  let value = 0;
  for (let f = 1; f <= 16; f *= 2)
    value += noise(x * f, y * f, z * f) * (0.53 / f);
  return value;
}
// Bake the surface once. The live shader only samples this atlas and lights it.
function surface(x, y, z, ice) {
  const swirl = terrain(x * 3 + 7, y * 4 + 11, z * 3 + 5);
  const fine = terrain(x * 19, y * 23, z * 19);
  if (ice) {
    const ridge = Math.abs(swirl + fine * 0.11 - 0.55);
    const shelf = clamp((swirl - 0.46) * 6);
    const current = clamp(1 - ridge * 36);
    return blend(
      blend([10, 19, 32], [45, 66, 86], shelf),
      [137, 159, 176],
      current * 0.87 + clamp((fine - 0.52) * 2) * 0.12
    );
  }
  const latitude = y * 19 + swirl * 10 + Math.sin(z * 4 + x * 2) * 0.8;
  const band = 0.5 + 0.5 * Math.sin(latitude);
  const base = blend([27, 12, 49], [80, 44, 117], band * 0.72 + fine * 0.26);
  return blend(
    base,
    [151, 105, 182],
    clamp((band - 0.64) * 2 + (swirl - 0.4) * 1.6)
  );
}

for (const world of ["anas", "muzvn00"]) {
  const ice = world === "muzvn00";
  const width = 1024,
    height = 512;
  const pixels = Buffer.alloc(width * height * 3);
  for (let row = 0; row < height; row++) {
    const lat = ((row + 0.5) / height) * Math.PI;
    for (let col = 0; col < width; col++) {
      const lon = ((col + 0.5) / width) * Math.PI * 2;
      const color = surface(
        -Math.cos(lon) * Math.sin(lat),
        Math.cos(lat),
        Math.sin(lon) * Math.sin(lat),
        ice
      );
      pixels.set(color, (row * width + col) * 3);
    }
  }
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ quality: 87 })
    .toFile(`public/images/surface-${world}.webp`);
  const rgba = Buffer.alloc(size * size * 4);
  for (let row = 0; row < size; row++)
    for (let col = 0; col < size; col++) {
      const x = (col / size - 0.5) * 2.11,
        y = (0.5 - row / size) * 2.11;
      const radius = Math.hypot(x, y);
      const index = (row * size + col) * 4;
      if (radius > 1) continue;
      const z = Math.sqrt(1 - radius * radius);
      const px = x * 0.92 + z * 0.39,
        pz = z * 0.92 - x * 0.39;
      let rgb = surface(px, y, pz, ice);
      const light = clamp(x * -0.52 + y * 0.56 + z * 0.63);
      const rim = Math.pow(1 - z, 3.6) * (0.4 + light * 0.6);
      rgb = blend(
        rgb.map((v) => v * (0.2 + light * 1.05)),
        ice ? [140, 170, 193] : [173, 126, 213],
        rim * 0.88
      );
      rgba[index] = clamp(rgb[0], 0, 255);
      rgba[index + 1] = clamp(rgb[1], 0, 255);
      rgba[index + 2] = clamp(rgb[2], 0, 255);
      rgba[index + 3] = clamp((1 - radius) * size) * 255;
    }
  await sharp(rgba, { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: 91 })
    .toFile(`public/images/planet-${world}.webp`);
}
