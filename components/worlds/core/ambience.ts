// What the worlds sound like. Places, footsteps and most answers were drawn by
// MMAudio and cut by scripts/worlds/sounds.py; the few notes are played here.
// Beds follow the rig, cues answer the visitor.
import { audio, play, seeded, Take, type Mixer } from "../../audio/synth";
import { asset } from "../../../lib/asset";
import type { World } from "../../../lib/catalog/world";
import { rig } from "./rig";
import { pets } from "../model/rooms";
import { rift } from "../model/villages";

type Stage = "gate" | World;
type Bed = { out: GainNode; tick: (now: number) => void; stop: () => void };
type Spot = {
  loop: Loop;
  at: readonly [x: number, z: number];
  reach: number;
  level: number;
  /** Louder under a hand. */
  warm: boolean;
};
type Desk = {
  m: Mixer;
  /** Walls between the visitor and the weather. */
  walls: BiquadFilterNode;
  /** The wormhole, when one is inside it and when one stands beside it. */
  throat?: Loop;
  mouth?: Loop;
  bed?: Bed;
  /** Things that can be heard from where they stand. */
  spots: Spot[];
  stage?: Stage;
  place: string | null;
  hushed: boolean;
};
let desk: Desk | undefined;

/** Seconds until a loop begins again. Its file is half a second longer on both
 * sides, so no player adds a gap. */
const turns = {
  gate: 6.5,
  wormhole: 12,
  desert: 24,
  sea: 12,
  rain: 12,
  fountain: 6.5,
  kitchen: 6.5,
  purr: 6.5,
};

/** Files that hold many short sounds. */
type Cuts = "steps" | "cues" | "meows";

const files = new Map<string, Promise<AudioBuffer | null>>();
/** A recording, fetched once. Without it that one thing stays silent. */
function recording(name: keyof typeof turns | Cuts) {
  const { ctx } = desk!.m;
  let file = files.get(name);
  if (!file) {
    file = fetch(asset(`/audio/${name}.mp3`))
      .then((answer) => answer.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => {
        files.delete(name);
        return null;
      });
    files.set(name, file);
  }
  return file;
}

const set = (param: AudioParam, value: number, slow = 0.12) =>
  param.setTargetAtTime(value, desk!.m.ctx.currentTime, slow);

type Loop = {
  source: AudioBufferSourceNode;
  soft: BiquadFilterNode;
  side: StereoPannerNode;
  gain: GainNode;
};
/** A place that never ends, silent until somebody turns it up. */
function loop(name: keyof typeof turns, to: AudioNode, at = 0): Loop {
  const { ctx } = desk!.m;
  const source = ctx.createBufferSource();
  const soft = ctx.createBiquadFilter();
  const side = ctx.createStereoPanner();
  const gain = ctx.createGain();
  source.loop = true;
  source.loopStart = 0.5;
  source.loopEnd = 0.5 + turns[name];
  soft.type = "lowpass";
  soft.frequency.value = 20000;
  gain.gain.value = 0;
  source.connect(soft).connect(side).connect(gain).connect(to);
  void recording(name).then((sound) => {
    if (!sound || !source.loop) return;
    source.buffer = sound;
    source.start(0, 0.5 + at);
  });
  return { source, soft, side, gain };
}
const end = (...loops: Loop[]) =>
  loops.forEach(({ source, gain }) => {
    // One that is still waiting for its file must not start any more.
    source.loop = false;
    if (source.buffer) source.stop();
    gain.disconnect();
  });

/** Two masses far away, each with its own slow voice. */
function gateBed(d: Desk): Bed {
  const out = d.m.ctx.createGain();
  const holes = [0, 3].map((at) => loop("gate", out, at));
  return {
    out,
    tick: (now) => {
      holes.forEach(({ source, soft, side, gain }, i) => {
        const chosen = rig.aim === (i ? 1 : -1);
        const breath = 0.85 + 0.15 * Math.sin(now * (0.31 + i * 0.06));
        // The one you lean toward comes closer. Anas Masti is the heavier one.
        set(gain.gain, (chosen ? 0.6 : 0.26) * breath, 0.7);
        set(side.pan, (i ? 0.45 : -0.45) * (1 - rig.dive), 0.3);
        set(soft.frequency, (chosen ? 900 : 420) + rig.dive * 1500, 0.4);
        set(source.playbackRate, (i ? 0.84 : 0.63) + rig.dive * 0.4, 0.3);
      });
    },
    stop: () => end(...holes),
  };
}

function desertBed(d: Desk): Bed {
  const out = d.m.ctx.createGain();
  const air = loop("desert", out);
  return {
    out,
    // The gusts are in the recording. A filter that sweeps over it would whistle.
    tick: () => set(air.gain.gain, 0.2, 0.6),
    stop: () => end(air),
  };
}

function seaBed(d: Desk): Bed {
  const out = d.m.ctx.createGain();
  const water = loop("sea", out);
  const rain = loop("rain", out, 3);
  return {
    out,
    tick: (now) => {
      set(water.gain.gain, 0.22 + 0.05 * Math.sin(now * 0.31), 0.4);
      set(rain.gain.gain, 0.08 + 0.02 * Math.sin(now * 0.19 + 1), 0.6);
      set(rain.soft.frequency, 5200, 0.5);
    },
    stop: () => end(water, rain),
  };
}

/** What can be heard from where it stands, and from how far. */
const around: Record<
  World,
  [
    name: keyof typeof turns,
    x: number,
    z: number,
    reach: number,
    level: number,
  ][]
> = {
  anas: [
    ["fountain", 5.2, -19.5, 11, 0.5],
    ["purr", -3.83, -41.74, 4, 0.5],
  ],
  muzvn00: [
    ["kitchen", -7.3, -27.4, 9, 0.5],
    ["purr", -5.36, -27.18, 3, 0.5],
  ],
};

const beds = { gate: gateBed, anas: desertBed, muzvn00: seaBed };

/** Starts the sound. Browsers only allow it inside a click or a key. */
export function wake() {
  const m = audio(true);
  if (!m || desk) return;
  const { ctx } = m;
  const walls = ctx.createBiquadFilter();
  walls.type = "lowpass";
  walls.frequency.value = 20000;
  walls.connect(m.bus);
  desk = { m, walls, place: null, hushed: false, spots: [] };
  desk.throat = loop("wormhole", m.bus);
  desk.mouth = loop("wormhole", walls, 7);
  void recording("steps");
  void recording("cues");
  void recording("meows");
}

/** Where the visitor is. Beds change slowly, so one place melts into the next. */
export function settle(stage: Stage, place: string | null, hushed: boolean) {
  if (!desk) return;
  desk.place = place;
  desk.hushed = hushed;
  if (desk.stage === stage) return;
  const { bed: old, spots, walls } = desk;
  if (old) {
    set(old.out.gain, 0, 0.6);
    for (const { loop } of spots) set(loop.gain.gain, 0, 0.6);
    setTimeout(() => {
      old.stop();
      old.out.disconnect();
      end(...spots.map(({ loop }) => loop));
    }, 4000);
  }
  desk.spots =
    stage === "gate"
      ? []
      : around[stage].map(([name, x, z, reach, level]) => ({
          loop: loop(name, walls),
          // A purr goes wherever its cat goes.
          at: name === "purr" ? pets[stage].stand : [x, z],
          warm: name === "purr",
          reach,
          level,
        }));
  const bed = beds[stage](desk);
  bed.out.gain.value = 0;
  bed.out.connect(desk.walls);
  desk.bed = bed;
  desk.stage = stage;
}

/** How close something outdoors is, from 0 to 1, and on which side. */
function ear(x: number, z: number, reach: number) {
  if (!desk || desk.stage === "gate" || desk.place || desk.hushed)
    return { near: 0, pan: 0 };
  const { player } = rig;
  const near = Math.max(0, 1 - Math.hypot(player.x - x, player.z - z) / reach);
  const turn = Math.atan2(x - player.x, player.z - z) - rig.yaw;
  return { near, pan: Math.sin(turn) * 0.7 };
}

let last = 0;
/** Called every frame, works twenty times a second. */
export function follow() {
  if (!desk?.bed || desk.m.ctx.state !== "running") return;
  const { m, bed, walls, stage, place, hushed } = desk;
  const now = m.ctx.currentTime;
  if (now - last < 0.05 && now >= last) return;
  last = now;
  bed.tick(now);
  // Gravity first, then the walls rushing past, then air again at the end.
  const falling = Math.max(
    rig.dive ** 2 * 0.7,
    rig.fall * 0.8,
    rig.tunnel * (1 - rig.exit)
  );
  const haste = rig.pull * rig.tunnel;
  if (desk.throat) {
    const { source, soft, gain } = desk.throat;
    set(gain.gain, Math.min(1, falling) ** 1.5 * (0.95 + haste * 0.3), 0.18);
    set(soft.frequency, 180 + falling ** 2 * 5200 + haste * 5000, 0.2);
    set(source.playbackRate, 0.62 + falling * 0.4 + haste * 0.5, 0.25);
  }
  set(
    bed.out.gain,
    hushed
      ? 0
      : // Thick walls: what is left of the weather is low and far away.
        (place ? 0.45 : stage === "gate" ? 1 : 1.5) * (1 - rig.tunnel * 0.7),
    0.5
  );
  set(walls.frequency, place ? 340 : 20000, 0.25);
  // The same for a loop, which turns toward it.
  const hear = ({ side }: Loop, [x, z]: readonly number[], reach: number) => {
    const { near, pan } = ear(x, z, reach);
    if (near) set(side.pan, pan, 0.2);
    return near;
  };
  const open = 1 - rig.tunnel;
  for (const { loop, at, reach, level, warm } of desk.spots)
    set(
      loop.gain.gain,
      hear(loop, at, reach) ** 2 *
        level *
        (warm ? 0.7 + rig.stroke * 1.1 : 1) *
        open,
      0.3
    );
  if (desk.mouth && stage) {
    const { source, soft, gain } = desk.mouth;
    const near = stage === "gate" ? 0 : hear(desk.mouth, rift[stage], 7);
    set(gain.gain, near ** 2 * 0.55, 0.3);
    set(soft.frequency, 160 + near * 700, 0.3);
    set(source.playbackRate, 0.55 + near * 0.12, 0.5);
  }
}

/** Lets go of everything when the page is left. */
export function silence() {
  if (!desk) return;
  const { m, walls, bed, spots, throat, mouth } = desk;
  set(walls.frequency, 60, 0.1);
  bed?.stop();
  walls.disconnect();
  end(throat!, mouth!, ...spots.map(({ loop }) => loop));
  desk = undefined;
  void m.ctx.suspend();
}
export const hold = (held: boolean) => {
  if (desk) void (held ? desk.m.ctx.suspend() : desk.m.ctx.resume());
};

/** A wooden bar under a soft mallet. */
const bar = (take: Take, at: number, hz: number, level: number) => {
  take.mode(at, hz, 0.28, level);
  take.mode(at, hz * 3.93, 0.06, level * 0.25);
  take.noise(at, 0.008, level * 0.2, 2500, 200);
};

type Cue = { long: number; level: number; make: (take: Take) => void };
const cues = {
  /** Somebody starts to speak. */
  hello: {
    long: 1.2,
    level: 0.14,
    make: (take) => {
      bar(take, 0.01, 440, 0.8);
      bar(take, 0.13, 587.33, 1);
    },
  },
  /** The visitor answers. */
  reply: {
    long: 0.9,
    level: 0.13,
    make: (take) => bar(take, 0.01, 440, 1),
  },
  look: {
    long: 1.6,
    level: 0.16,
    make: (take) => {
      take.chime(0.01, 587.33, 0.7, 0.8, -0.2);
      take.chime(0.08, 880, 0.5, 0.7, 0.2);
    },
  },
  back: {
    long: 1.4,
    level: 0.14,
    make: (take) => take.chime(0.01, 440, 0.7, 0.7),
  },
  /** Something hidden was found. */
  found: {
    long: 3.4,
    level: 0.2,
    make: (take) =>
      [440, 587.33, 659.25, 880, 1174.66].forEach((hz, i) =>
        take.chime(0.02 + i * 0.11, hz, 0.4, 1.3, i * 0.2 - 0.4)
      ),
  },
  /** A letter leaves the house. */
  sent: {
    long: 3,
    level: 0.3,
    make: (take) =>
      [587.33, 739.99, 880, 1174.66].forEach((hz, i) =>
        take.chime(0.5 + i * 0.13, hz, 0.22, 1, i * 0.2 - 0.3)
      ),
  },
} satisfies Record<string, Cue>;

/** Where each answer starts in its file, how long it lasts and how loud it is. */
const cuts = {
  door: [0, 1.9, 0.7],
  knock: [2, 0.9, 0.6],
  cut: [3, 2.8, 0.9],
  sent: [5.9, 1.6, 0.5],
  found: [7.6, 2, 0.12],
};
type Cut = keyof typeof cuts;

/** Plays one piece of a recording, once. */
function once(
  file: Cuts,
  [start, long, level]: number[],
  { pitch = 1, bright = 20000, pan = 0 } = {}
) {
  void recording(file).then((sound) => {
    if (!sound || !desk) return;
    const { ctx, bus } = desk.m;
    const source = ctx.createBufferSource();
    const soft = ctx.createBiquadFilter();
    const side = ctx.createStereoPanner();
    const gain = ctx.createGain();
    source.buffer = sound;
    source.playbackRate.value = pitch;
    soft.type = "lowpass";
    soft.frequency.value = bright;
    side.pan.value = pan;
    gain.gain.value = level;
    source.connect(soft).connect(side).connect(gain).connect(bus);
    source.onended = () => gain.disconnect();
    source.start(0, start, long);
  });
}

/** One short answer to something the visitor did. */
export function cue(name: keyof typeof cues | Cut) {
  if (!desk) return;
  if (name in cuts) once("cues", cuts[name as Cut]);
  if (!(name in cues)) return;
  const { long, level, make }: Cue = cues[name as keyof typeof cues];
  const draw = () => {
    const take = new Take(desk!.m.ctx.sampleRate, long, seeded(name.length));
    make(take);
    return take;
  };
  play(desk.m, `cue ${name}`, draw, level);
}

let said = -1;
/** A cat says something. Every voice has its own pitch. */
export function meow(x: number, z: number, voice: number) {
  const { near, pan } = ear(x, z, 9);
  if (!near) return;
  // Five of them, and never the same one twice in a row.
  said = (said + 1 + Math.floor(Math.random() * 4)) % 5;
  once("meows", [said * 1.2, 1.2, 0.16 + near * 0.5], {
    pitch: voice * (0.96 + Math.random() * 0.08),
    pan,
  });
}

/** Where each ground starts in the file of steps, half a second for each. */
const grounds = { sand: 0, wet: 6, stone: 12, wood: 18 };
const loud = { sand: 0.6, wet: 0.4, stone: 0.28, wood: 0.28 };
const wooden = ["gameplay", "dojo", "writing"];
let foot = 0;
let before = -1;
/** A foot lands on sand, on wet stone or on the floor of a house. */
export function step() {
  if (!desk || desk.stage === "gate") return;
  const { place, stage } = desk;
  const ground = place
    ? wooden.includes(place)
      ? "wood"
      : "stone"
    : stage === "anas"
      ? "sand"
      : "wet";
  const haste = Math.min(1, Math.max(0, (rig.speed - 2) / 4.6));
  foot++;
  // Left and right take turns, and the same recording never comes twice.
  let which = Math.floor(Math.random() * 3) * 2 + (foot % 2);
  if (which === before) which = (which + 2) % 6;
  before = which;
  const level = loud[ground] * (0.62 + haste * 0.4 + Math.random() * 0.16);
  once("steps", [(grounds[ground] + which) * 0.5, 0.5, level], {
    // A run lands harder: louder, brighter and a little quicker.
    pitch: 0.94 + Math.random() * 0.1 + haste * 0.08,
    bright: 5000 + haste * 5000,
    pan: foot % 2 ? 0.14 : -0.14,
  });
}
