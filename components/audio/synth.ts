// The instrument behind every sound of the site: modal synthesis and noise,
// rendered in the browser. See Take for what it can play.
export type Mixer = { ctx: AudioContext; bus: AudioNode; master: GainNode };
let mixer: Mixer | undefined;
const full = 0.32;
let volume = full;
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

/** The one mixer of the site. It can only start inside a click or a key. */
export function audio(resume: boolean) {
  if (typeof window === "undefined" || !window.AudioContext) return;
  if (!mixer) {
    if (!resume) return;
    const ctx = new AudioContext();
    const master = ctx.createGain(),
      bus = ctx.createGain(),
      wet = ctx.createGain(),
      reverb = room(ctx);
    master.gain.value = volume;
    wet.gain.value = 0.22;
    bus.connect(master);
    bus.connect(reverb).connect(wet).connect(master);
    master.connect(ctx.destination);
    mixer = { ctx, bus, master };
  }
  if (resume && mixer.ctx.state === "suspended") void mixer.ctx.resume();
  return mixer.ctx.state === "running" || resume ? mixer : undefined;
}

/** Silences everything, or lets it back in. */
export function setMuted(muted: boolean) {
  volume = muted ? 0 : full;
  mixer?.master.gain.setTargetAtTime(volume, mixer.ctx.currentTime, 0.12);
}

/** Seeded random numbers, so a chest sounds the same on every open. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Mode = [hz: number, decay: number, amp: number];

export class Take {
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

/** Renders a sound the first time it is asked for, then replays it. */
export function play(
  m: Mixer,
  key: string,
  make: () => Take,
  level = 1,
  to = m.bus,
  speed = 1
) {
  let buffer = rendered.get(key);
  if (!buffer) {
    buffer = make().buffer(m.ctx);
    rendered.set(key, buffer);
  }
  const source = m.ctx.createBufferSource(),
    gain = m.ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = speed;
  gain.gain.value = level;
  source.connect(gain).connect(to);
  source.start(m.ctx.currentTime + 0.01);
}
