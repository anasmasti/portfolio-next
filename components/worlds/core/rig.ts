import { Vector2, Vector3 } from "three";
import { start, type Spot } from "../model/villages";

/**
 * Values that change every frame. GSAP and the input handlers write them, the
 * scene reads them, and React never re-renders for them.
 */
export const rig = {
  /** 0 in front of the two black holes, 1 inside the chosen one. */
  dive: 0,
  /** How deep the wheel asks to go, or null while a transition decides. */
  sink: null as number | null,
  /** How fast the fall is going, so nothing that takes over starts from rest. */
  plunge: 0,
  /** Where both holes are on screen, in pixels. */
  holes: [new Vector2(), new Vector2()],
  /** Which hole the pointer favours: -1 Anas Masti, 1 Muzvn00. */
  aim: 0,
  /** How hard the wheel was just turned: feeds the holes and the wormhole. */
  pull: 0,
  /** How much of the screen the wormhole covers, and how near its end is. */
  tunnel: 0,
  exit: 0,
  /** 1 when a world opens high above the ground, 0 behind the player. */
  intro: 0,
  /** How far the visitor has scrolled back out of a world, up to 1. */
  lift: 0,
  /** 0 on the ground, 1 inside the wormhole. */
  fall: 0,
  /** The wormhole that was taken: the one on the ground, or the sky's. */
  byRift: false,
  player: new Vector3(start[0], 0, start[1]),
  /** Whether those numbers are measured inside a room. */
  indoors: false,
  facing: Math.PI,
  speed: 0,
  /** True while the visitor stands in front of the camera to change clothes. */
  posing: false,
  /** How far the body rises and sinks with each step. */
  bob: 0,
  /** The camera: yaw 0 looks down the valley, and grows to the right. */
  yaw: 0,
  pitch: 0.06,
  /** Seconds left of petting a cat, how far down the hand is, and how high the cat sits. */
  petting: 0,
  stroke: 0,
  strokeUp: 0,
  /** 1 when the sword is raised, 0 once it has come down. */
  cut: 0,
  /** Seconds since the visitor last turned the camera by hand. */
  looked: 99,
  /** The village a guided walk is heading for. */
  goal: null as Spot | null,
  /** Where the camera ends up once the goal is reached. */
  goalYaw: 0,
  keys: new Set<string>(),
  /** The thumb on glass: right and forward, up to 1. */
  stick: new Vector2(),
  /** Pointer in clip space, kept far away until the mouse moves. */
  pointer: new Vector2(9, 9),
  /** Where the speech bubbles belong on screen, in pixels. */
  guideAt: new Vector3(0, 0, -1),
  selfAt: new Vector3(0, 0, -1),
  /** The corners of the television on screen, while somebody watches it. */
  screen: { left: 0, top: 0, width: 0, height: 0 },
};

export function placePlayer(
  [x, z]: Spot = start,
  facing = Math.PI,
  yaw = Math.PI - facing,
  indoors = false
) {
  rig.player.set(x, 0, z);
  Object.assign(rig, {
    facing,
    yaw,
    indoors,
    pitch: 0.06,
    speed: 0,
    goal: null,
  });
  rig.looked = 99;
}
