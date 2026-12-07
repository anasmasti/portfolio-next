export function randomSource(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export const samples = 256;
const wrap = samples - 1;
function terrainMap() {
  const random = randomSource(19720);
  const noise = Float32Array.from({ length: samples * samples }, random);
  const height = new Float32Array(noise.length);
  const light = new Float32Array(noise.length);
  const index = (x: number, z: number) => (z & wrap) * samples + (x & wrap);
  function smooth(x: number, z: number, step: number) {
    const a = Math.floor(x / step) * step,
      b = Math.floor(z / step) * step;
    let u = (x - a) / step,
      v = (z - b) / step;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return (
      (noise[index(a, b)] * (1 - u) + noise[index(a + step, b)] * u) * (1 - v) +
      (noise[index(a, b + step)] * (1 - u) +
        noise[index(a + step, b + step)] * u) *
        v
    );
  }
  for (let z = 0; z < samples; z++)
    for (let x = 0; x < samples; x++) {
      height[index(x, z)] =
        smooth(x, z, 64) * 5.5 +
        smooth(x, z, 32) * 2.3 +
        smooth(x, z, 8) * 0.88 +
        smooth(x, z, 4) * 0.34 +
        noise[index(x, z)] * 0.2;
    }
  // Excavated bowls, raised rims and a soft apron of ejecta.
  for (let i = 0; i < 210; i++) {
    const cx = random() * samples,
      cz = random() * samples;
    const radius = 2 + 17 * random() ** 3;
    for (let dz = -Math.ceil(radius * 1.55); dz <= radius * 1.55; dz++)
      for (let dx = -Math.ceil(radius * 1.55); dx <= radius * 1.55; dx++) {
        const r = Math.hypot(dx, dz) / radius;
        height[index(Math.floor(cx) + dx, Math.floor(cz) + dz)] +=
          radius *
          (0.11 * Math.exp(-((r - 0.99) ** 2) / 0.023) -
            0.13 * Math.max(0, 1 - r * r) ** 1.6);
      }
  }
  for (let z = 0; z < samples; z++)
    for (let x = 0; x < samples; x++) {
      const i = index(x, z),
        h = height[i];
      const dx = height[index(x + 1, z)] - height[index(x - 1, z)],
        dz = height[index(x, z + 1)] - height[index(x, z - 1)];
      let shade = 0;
      for (const step of [2, 5, 10, 20]) {
        shade = Math.max(
          shade,
          (height[index(x - step, z + step)] - h) / step - 0.18
        );
      }
      light[i] = Math.max(
        0.12,
        Math.min(
          1.23,
          0.56 + dx * 0.38 - dz * 0.29 - shade * 0.55 + (noise[i] - 0.5) * 0.26
        )
      );
    }
  return { height, light };
}

let cached: ReturnType<typeof terrainMap> | undefined;
export function getLunarRelief() {
  return (cached ??= terrainMap());
}
