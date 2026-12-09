// Original chest sounds, synthesized in the browser: no audio files.
// Each hit is modal synthesis: the decaying resonances of a real object
// (a wooden box, a metal latch, a coin, a glockenspiel bar) excited by a
// short click. A sound is rendered once per chest kind, then replayed.
import type { ChestKind } from "./chest-kinds";

type Mixer = { ctx: AudioContext; bus: AudioNode };
let mixer: Mixer | undefined;
const rendered = new Map<string, AudioBuffer>();

/** A short stereo room, so every layer sits in the same space. */
function room(ctx: AudioContext, seconds = 1.6) {
  const length = Math.ceil(ctx.sampleRate * seconds);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = impulse.getChannelData(c);
    for (let i = 0; i < length; i++)
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 4);
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  return convolver;
}

function audio(resume: boolean) {
  if (typeof window === "undefined" || !window.AudioContext) return;
  if (!mixer) {
    if (!resume) return;
    const ctx = new AudioContext();
    const master = ctx.createGain(),
      bus = ctx.createGain(),
      wet = ctx.createGain(),
      reverb = room(ctx);
    master.gain.value = 0.32;
    wet.gain.value = 0.22;
    bus.connect(master);
    bus.connect(reverb).connect(wet).connect(master);
    master.connect(ctx.destination);
    mixer = { ctx, bus };
  }
  if (resume && mixer.ctx.state === "suspended") void mixer.ctx.resume();
  return mixer.ctx.state === "running" || resume ? mixer : undefined;
}

/** Seeded random numbers, so a chest sounds the same on every open. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Mode = [hz: number, decay: number, amp: number];

class Take {
  readonly l: Float32Array;
  readonly r: Float32Array;
  constructor(
    readonly rate: number,
    seconds: number,
    readonly random: () => number
  ) {
    this.l = new Float32Array(Math.ceil(rate * seconds));
    this.r = new Float32Array(this.l.length);
  }

  /** One resonance: a sine that rings out exponentially. */
  mode(at: number, hz: number, decay: number, amp: number, pan = 0) {
    if (hz >= this.rate / 2) return;
    const start = Math.floor(at * this.rate),
      end = Math.min(this.l.length, start + Math.ceil(decay * 7 * this.rate)),
      w = (2 * Math.PI * hz) / this.rate,
      fall = Math.exp(-1 / (decay * this.rate)),
      phase = this.random() * Math.PI * 2,
      gl = amp * Math.cos((pan + 1) * Math.PI * 0.25),
      gr = amp * Math.sin((pan + 1) * Math.PI * 0.25);
    let env = 1;
    for (let i = Math.max(start, 0), n = 0; i < end; i++, n++) {
      const attack = n < 24 ? n / 24 : 1;
      const v = Math.sin(w * n + phase) * env * attack;
      this.l[i] += v * gl;
      this.r[i] += v * gr;
      env *= fall;
    }
  }

  /** Filtered noise, for scrapes, clicks and rushing air. */
  noise(
    at: number,
    length: number,
    level: number,
    top: number,
    bottom: number,
    pan = 0,
    shape: (t: number) => number = (t) => Math.pow(1 - t, 3)
  ) {
    const start = Math.floor(at * this.rate),
      n = Math.ceil(length * this.rate),
      a = Math.exp((-2 * Math.PI * top) / this.rate),
      b = Math.exp((-2 * Math.PI * bottom) / this.rate);
    let lp = 0,
      hp = 0;
    for (let k = 0; k < n && start + k < this.l.length; k++) {
      const x = this.random() * 2 - 1;
      lp = lp * a + x * (1 - a); // band top
      hp = hp * b + lp * (1 - b); // band bottom
      const v = (lp - hp) * level * shape(k / n);
      if (start + k < 0) continue;
      this.l[start + k] += v * (1 - pan) * 0.7;
      this.r[start + k] += v * (1 + pan) * 0.7;
    }
  }

  /** An object struck once: its resonances, plus the click of contact. */
  strike(at: number, modes: Mode[], level: number, pan = 0, spread = 0.03) {
    for (const [hz, decay, amp] of modes)
      this.mode(
        at,
        hz * (1 + (this.random() - 0.5) * spread),
        decay,
        amp * level,
        pan
      );
    this.noise(at, 0.012, level * 0.5, 6000, 300, pan);
  }

  /** A stiff hinge: stick-slip friction, a train of tiny strikes speeding up. */
  creak(
    at: number,
    length: number,
    from: number,
    to: number,
    modes: Mode[],
    level: number
  ) {
    for (let t = 0; t < length; ) {
      const k = t / length,
        rate = from + (to - from) * k;
      this.strike(
        at + t,
        modes,
        level * Math.sin(Math.PI * k) * (0.6 + this.random() * 0.4),
        0.15,
        0.08
      );
      t += (1 / rate) * (0.8 + this.random() * 0.4);
    }
  }

  /** A glockenspiel bar: the inharmonic modes of a free bar. */
  chime(at: number, hz: number, level: number, length: number, pan = 0) {
    this.mode(at, hz, length, level, pan);
    this.mode(at, hz * 1.0035, length * 0.9, level * 0.35, -pan);
    this.mode(at, hz * 2.756, length * 0.4, level * 0.28, pan);
    this.mode(at, hz * 5.404, length * 0.16, level * 0.12, pan);
    this.noise(at, 0.006, level * 0.6, 9000, 2500, pan);
  }

  /** A coin landing: thin plate modes, bright and long. */
  coin(at: number, level: number, pan: number) {
    const base = 2600 + this.random() * 1900;
    this.strike(
      at,
      [
        [base, 0.32, 1],
        [base * 1.47, 0.26, 0.7],
        [base * 2.09, 0.2, 0.5],
        [base * 2.56, 0.14, 0.35],
        [base * 3.21, 0.1, 0.25],
      ],
      level,
      pan,
      0.01
    );
  }

  buffer(ctx: BaseAudioContext) {
    let peak = 0;
    for (let i = 0; i < this.l.length; i++)
      peak = Math.max(peak, Math.abs(this.l[i]), Math.abs(this.r[i]));
    const gain = peak ? 0.9 / peak : 1;
    const out = ctx.createBuffer(2, this.l.length, this.rate);
    out.getChannelData(0).set(this.l.map((v) => v * gain));
    out.getChannelData(1).set(this.r.map((v) => v * gain));
    return out;
  }
}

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

function play(m: Mixer, key: string, make: () => Take, level = 1) {
  let buffer = rendered.get(key);
  if (!buffer) {
    buffer = make().buffer(m.ctx);
    rendered.set(key, buffer);
  }
  const source = m.ctx.createBufferSource(),
    gain = m.ctx.createGain();
  source.buffer = buffer;
  gain.gain.value = level;
  source.connect(gain).connect(m.bus);
  source.start(m.ctx.currentTime + 0.01);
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
