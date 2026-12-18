// Original chest sounds, synthesized in the browser: no audio files.
// Each hit is modal synthesis: the decaying resonances of a real object
// (a wooden box, a metal latch, a coin, a glockenspiel bar) excited by a
// short click. A sound is rendered once per chest kind, then replayed.
import { audio, play, seeded, Take, type Mode } from "../audio/synth";
import type { ChestKind } from "./chest-kinds";

// A wooden chest body: low, quickly damped box resonances.
const box: Mode[] = [
  [128, 0.09, 1],
  [262, 0.06, 0.7],
  [455, 0.045, 0.45],
  [790, 0.03, 0.3],
  [1340, 0.02, 0.18],
];
// Metal fittings, from bright brass to heavy iron.
const fittings: Record<ChestKind, Mode[]> = {
  moon: [
    [1850, 0.09, 1],
    [4410, 0.06, 0.5],
    [7250, 0.04, 0.25],
  ],
  star: [
    [980, 0.16, 1],
    [2620, 0.12, 0.7],
    [4870, 0.08, 0.4],
    [7900, 0.05, 0.2],
  ],
  astral: [
    [2240, 0.14, 1],
    [5210, 0.09, 0.55],
    [8830, 0.05, 0.25],
  ],
  nebula: [
    [2480, 0.2, 1],
    [5980, 0.12, 0.5],
    [10100, 0.06, 0.2],
  ],
  pirate: [
    [760, 0.1, 1],
    [1980, 0.07, 0.6],
    [3620, 0.05, 0.3],
  ],
};
// The reward chime, an arpeggio in each chest's own key.
const reward: Record<ChestKind, number[]> = {
  moon: [1046.5, 1318.51, 1567.98, 2093],
  star: [1174.66, 1479.98, 1760, 2349.32],
  astral: [1318.51, 1661.22, 1975.53, 2637.02, 3322.44],
  nebula: [880, 1108.73, 1318.51, 1661.22, 2217.46],
  pirate: [783.99, 987.77, 1174.66, 1567.98],
};

function openTake(kind: ChestKind, rate: number) {
  const take = new Take(
    rate,
    2.6,
    seeded(kind.length * 7919 + kind.charCodeAt(0))
  );
  const r = take.random;
  const burst = 0.27;
  const metal = fittings[kind];

  // Anticipation: the chest rattles in place, knocks speeding up.
  for (let i = 0, at = 0.01; at < burst - 0.03; i++) {
    const pan = i % 2 ? 0.25 : -0.25;
    take.strike(at, box, 0.5 + i * 0.08, pan);
    take.strike(at + 0.004, metal, 0.12, -pan, 0.06);
    at += 0.075 - i * 0.008;
  }

  // The latch snaps, then the lid swings up on a stiff hinge.
  take.strike(burst, metal, 1);
  take.strike(
    burst + 0.012,
    metal.map(([hz, d, a]) => [hz * 1.31, d * 0.6, a] as Mode),
    0.6,
    0.1
  );
  take.strike(burst, box, 0.8);
  take.creak(
    burst + 0.03,
    0.36,
    55,
    140,
    kind === "star" || kind === "pirate"
      ? [
          [640, 0.012, 1],
          [1180, 0.01, 0.6],
          [2050, 0.008, 0.3],
        ]
      : [
          [520, 0.014, 1],
          [930, 0.011, 0.6],
          [1610, 0.008, 0.35],
        ],
    0.16
  );
  // The lid lands against its stop.
  take.strike(
    burst + 0.42,
    box.map(([hz, d, a]) => [hz * 0.82, d * 1.4, a] as Mode),
    0.7
  );
  take.strike(burst + 0.425, metal, 0.18, 0.2);

  // Light escaping: a soft rush of air that opens up.
  take.noise(
    burst + 0.05,
    1.1,
    0.5,
    5200,
    260,
    0,
    (t) => Math.sin(Math.PI * Math.min(1, t * 1.6)) * Math.pow(1 - t, 1.5)
  );

  // The reward rings out.
  reward[kind].forEach((hz, i) =>
    take.chime(burst + 0.12 + i * 0.075, hz, 0.34, 0.75, (i / 4) * 0.8 - 0.4)
  );
  // A high sparkle trailing after it.
  for (let i = 0; i < 10; i++)
    take.chime(
      burst + 0.45 + r() * 0.9,
      reward[kind][reward[kind].length - 1] * (1.5 + r()),
      0.05,
      0.35,
      r() * 1.6 - 0.8
    );

  if (kind === "astral" || kind === "pirate") {
    const count = kind === "pirate" ? 16 : 9;
    for (let i = 0; i < count; i++)
      take.coin(
        burst + 0.08 + Math.pow(r(), 1.6) * 0.8,
        0.12 + r() * 0.1,
        r() * 1.4 - 0.7
      );
  }
  if (kind === "star") take.mode(burst + 0.42, 196, 0.5, 0.35); // the heavy frame hums
  if (kind === "nebula") {
    // A deep swell under a shimmering choir of detuned partials.
    take.mode(burst, 55, 0.6, 0.9);
    take.mode(burst, 82.4, 0.5, 0.35);
    for (const hz of [440, 659.25, 880, 1318.51])
      for (const d of [-0.004, 0.004])
        take.mode(burst + 0.1, hz * (1 + d), 0.7, 0.05, d * 150);
  }
  return take;
}

function hoverTake(kind: ChestKind, rate: number) {
  const take = new Take(rate, 1, seeded(kind.charCodeAt(1)));
  const notes = reward[kind];
  take.chime(0, notes[notes.length - 2], 0.5, 0.45, -0.2);
  take.chime(0.07, notes[notes.length - 1], 0.4, 0.5, 0.2);
  return take;
}

/** The chest rattles, the latch snaps, the lid creaks open and the reward rings out. */
export function playChestOpen(kind: ChestKind) {
  const m = audio(true);
  if (m) play(m, "open:" + kind, () => openTake(kind, m.ctx.sampleRate));
}

/** A soft chime when a chest is pointed at. Silent until the visitor has clicked once. */
export function playChestHover(kind: ChestKind) {
  const m = audio(false);
  if (m)
    play(m, "hover:" + kind, () => hoverTake(kind, m.ctx.sampleRate), 0.18);
}
