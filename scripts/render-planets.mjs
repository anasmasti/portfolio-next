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
      blend([18, 33, 55], [62, 95, 112], shelf),
      [162, 200, 211],
      current * 0.87 + clamp((fine - 0.52) * 2) * 0.12
    );
  }
  const latitude = y * 13 + (swirl - 0.5) * 4.8 + 0.55 * Math.sin(z * 3 + x);
  const jet = 0.5 + 0.5 * Math.sin(latitude);
  const wisps = 0.5 + 0.5 * Math.sin(latitude * 5 + fine * 7);
  const haze = clamp(0.15 + jet * 0.48 + 0.24 * wisps + 0.35 * (fine - 0.45));
  const contrast = clamp((haze - 0.5) * 1.4 + 0.5);
  const violet = blend([28, 14, 56], [148, 92, 196], contrast);
  // Hot pink belts and pale cloud tops break up the violet.
  const belt = clamp((swirl - 0.5) * 5) * (1 - jet * 0.5);
  const cloud = blend(
    blend(violet, [192, 94, 150], belt * 0.5),
    [220, 196, 232],
    clamp((contrast - 0.72) * 3) * 0.5
  );
  const storm = Math.hypot((x + 0.23) * 1.4, (y - 0.18) * 3.8);
  const eye = Math.exp(-9 * storm * storm) * Math.max(z, 0);
  return blend(
    cloud,
    [212, 144, 136],
    eye * (0.45 + 0.55 * Math.cos(storm * 33 + fine * 4))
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
        ice ? [140, 170, 193] : [125, 91, 161],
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

// Bake the static additive glow with the galaxy shader's original colors.
const nebulaSize = 512;
const nebula = Buffer.alloc(nebulaSize * nebulaSize * 3);
const fraction = (value) => value - Math.floor(value);
const nebulaHash = (x, y) =>
  fraction(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const mix = (a, b, t) => a + (b - a) * t;
function nebulaNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fraction(x);
  const fy = fraction(y);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  return mix(
    mix(nebulaHash(ix, iy), nebulaHash(ix + 1, iy), sx),
    mix(nebulaHash(ix, iy + 1), nebulaHash(ix + 1, iy + 1), sx),
    sy
  );
}

const cool = [0.24, 0.29, 0.69];
const bright = [0.77, 0.61, 0.83];
const warm = [1, 0.79, 0.52];
for (let row = 0; row < nebulaSize; row++) {
  for (let col = 0; col < nebulaSize; col++) {
    const x = ((col + 0.5) / nebulaSize) * 2 - 1;
    const y = 1 - ((row + 0.5) / nebulaSize) * 2;
    const radius = Math.hypot(x, y);
    const angle = Math.atan2(y, x);
    const noise =
      nebulaNoise(x * 30, y * 30) * 0.5 +
      nebulaNoise(x * 75, y * 75) * 0.25 +
      nebulaNoise(x * 160, y * 160) * 0.125;
    const spiral =
      (0.5 + 0.5 * Math.sin(angle * 3 - radius * 15 + noise * 3.7)) ** 3;
    const lane = nebulaNoise(x * 16 + noise, y * 16 - noise);
    const dust =
      (0.12 + 0.88 * spiral) *
      Math.max(0, 1 - radius) ** 1.7 *
      (0.2 + noise) *
      (0.3 + lane * 0.75);
    const core = Math.exp(-radius * 19) * 0.9;
    const index = (row * nebulaSize + col) * 3;
    for (let channel = 0; channel < 3; channel++) {
      nebula[index + channel] = Math.round(
        clamp(
          mix(cool[channel], bright[channel], noise) * dust +
            warm[channel] * core
        ) * 255
      );
    }
  }
}
await sharp(nebula, {
  raw: { width: nebulaSize, height: nebulaSize, channels: 3 },
})
  .webp({ quality: 94, smartSubsample: true })
  .toFile("public/images/galaxy-nebula.webp");
