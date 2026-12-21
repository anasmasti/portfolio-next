import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import type { World } from "../../../lib/catalog/world";
import { useModel } from "./Baked";
import { step } from "../core/ambience";
import { useThings } from "./Hidden";
import {
  clothes,
  dyes,
  glasses,
  isSpare,
  worn,
  type Dyed,
  type Look,
} from "../model/look";
import { rig } from "../core/rig";
import type { Secret } from "../model/secrets";
import type { Spot } from "../model/villages";

/** Copies a jointed figure, so several can share one file. */
export function useFigure(name: string, tint?: string) {
  const { scene } = useModel(name);
  return useMemo(() => {
    const body = scene.clone(true);
    const joints: Record<string, Object3D> = {};
    body.traverse((object) => {
      joints[object.name] = object;
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      const material = mesh.material as MeshStandardMaterial;
      material.envMapIntensity = material.name === "visor" ? 1.7 : 0.8;
      if (
        tint &&
        material.name === "plain" &&
        !object.name.startsWith("head")
      ) {
        mesh.material = material.clone();
        (mesh.material as MeshStandardMaterial).color = new Color(tint);
      }
    });
    return { body, joints };
  }, [scene, tint]);
}

export const turn = (object: Object3D | undefined, x: number, y = 0, z = 0) =>
  object?.rotation.set(x, y, z);
export const ease = (rate: number, delta: number) =>
  1 - Math.exp(-rate * delta);
export const shortest = (angle: number) =>
  Math.atan2(Math.sin(angle), Math.cos(angle));

type Parts = Record<string, Object3D>;
/** The joint of every layer that is not part of the visitor's own file. */
const hangsOn: Record<string, string> = {
  ...clothes.haori.layers,
  ...clothes.hoodie.layers,
  fez: "head",
  straw: "head",
  headset: "head",
};

/** The second file of clothes, fetched once somebody wants to wear it. */
function Spare({ onHung }: { onHung: (parts: Parts) => void }) {
  const { joints } = useFigure("wardrobe");
  useEffect(() => onHung(joints), [joints, onHung]);
  return null;
}

/** The visitor. Every joint is posed here, from distance walked, never from time. */
export function Visitor({
  hidden = false,
  found,
  look,
}: {
  /** Out of the picture while something is being read. */
  hidden?: boolean;
  /** What was found can be worn. */
  found: Secret[];
  look: Look;
}) {
  const { body, joints } = useFigure("visitor");
  const [spare, setSpare] = useState<Parts | null>(null);
  // Once fetched the clothes stay: a second copy would leave the first one
  // hanging on the joints, out of reach, so two hats could show at once.
  const [dressing, setDressing] = useState(false);
  if (!dressing && isSpare(look)) setDressing(true);
  const [sheathed, sheath, mask, drawn] = useThings(
    "blade",
    "sheath",
    "mask",
    "blade"
  );
  const owned = found.includes("sword");
  useEffect(() => {
    // At the left hip, edge up, the way it is carried.
    for (const part of [sheathed, sheath]) {
      part.position.set(-0.27, 0.05, -0.1);
      part.rotation.set(-1.05, 0, -0.08);
      joints.hips?.add(part);
    }
    drawn.position.set(0.022, -0.29, -0.02);
    drawn.visible = false;
    joints.foreR?.add(drawn);
    // Carved around the middle of the helmet, so it sits on the face.
    mask.position.set(0, 0.185, 0);
    joints.head?.add(mask);
    for (const [layer, joint] of Object.entries(hangsOn))
      if (spare?.[layer]) joints[joint]?.add(spare[layer]);
  }, [joints, sheathed, sheath, mask, drawn, spare]);
  useEffect(() => {
    // Until the other clothes are here, he keeps on what he has.
    const set = worn(
      spare ? look : { ...look, clothes: "coat", hat: "none" },
      found
    );
    const show = (part: Object3D | undefined, name: string) => {
      if (part) part.visible = set.has(name);
    };
    for (const layer of Object.keys(clothes.coat.layers))
      show(joints[layer], layer);
    show(joints.gear, "gear");
    for (const layer of Object.keys(hangsOn)) show(spare?.[layer], layer);
    show(mask, "mask");
    show(mask.getObjectByName("ears"), "ears");
    show(sheath, "sheath");
    show(sheathed, "sheath");
    const dye: Record<Dyed, string> = {
      ...dyes[look.dye],
      ...glasses[look.glass],
    };
    for (const part of [body, ...Object.values(spare ?? {})])
      part.traverse((object) => {
        const material = (object as Mesh).material as
          | MeshStandardMaterial
          | undefined;
        if (material && material.name in dye)
          material.color.set(dye[material.name as Dyed]);
      });
  }, [body, joints, spare, mask, sheath, sheathed, look, found]);
  const group = useRef<Group>(null);
  const gait = useMemo(
    () => ({ phase: 0, run: 0, look: 0, tilt: 0, lean: 0, facing: 0 }),
    []
  );
  useFrame(({ clock, camera }, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const { speed, facing, player } = rig;
    // With its back to a wall the camera looks past the visitor, not into them.
    group.current.parent!.visible =
      !hidden &&
      Math.hypot(
        camera.position.x - player.x,
        camera.position.y - player.y - 1.3,
        camera.position.z - player.z
      ) > 1.5;
    const walk = Math.min(1, speed / 2.4);
    gait.run +=
      (Math.min(1, Math.max(0, (speed - 3.4) / 3.5)) - gait.run) *
      ease(6, delta);
    const { run } = gait;
    const swing = (0.52 + 0.3 * run) * walk;
    const stride = 1.75 + 1.5 * run;
    const foot = Math.floor(gait.phase / Math.PI + 0.5);
    gait.phase += ((speed * delta) / stride) * Math.PI * 2;
    if (speed > 0.8 && Math.floor(gait.phase / Math.PI + 0.5) !== foot) step();
    const p = gait.phase;
    const still = 1 - walk;
    // Down on the knees for a cat on the ground, a bow for one on a stool.
    const { stroke } = rig;
    const low = stroke * (rig.strokeUp > 0.3 ? 0.35 : 1);
    const breath = Math.sin(t * 1.7) * still;

    for (const [side, shift] of [
      ["L", 0],
      ["R", Math.PI],
    ] as const) {
      const a = p + shift;
      const thigh = Math.sin(a) * swing + 0.08 * run * walk;
      const knee =
        -(0.1 + Math.max(0, Math.cos(a + 0.35)) * (0.85 + 0.75 * run)) * walk -
        0.04;
      turn(joints[`leg${side}`], thigh + low * (side === "L" ? 1.15 : 0.85));
      turn(joints[`shin${side}`], knee - low * 2);
      turn(
        joints[`foot${side}`],
        Math.max(-0.5, Math.min(0.5, -(thigh + knee) * 0.75)) +
          0.1 * walk +
          low * (side === "L" ? 0.85 : 1.15)
      );
      const out = side === "L" ? -1 : 1;
      turn(
        joints[`arm${side}`],
        -Math.sin(a) * swing * 0.95 + breath * 0.015,
        0,
        out * (0.1 + 0.05 * run + 0.02 * breath)
      );
      turn(
        joints[`fore${side}`],
        0.22 +
          walk * (0.22 + 0.85 * run) +
          Math.max(0, -Math.sin(a)) * 0.35 * walk
      );
    }
    for (const [side, shift] of [
      ["L", 0],
      ["R", Math.PI],
    ] as const) {
      // The coat follows the leg beneath it, and the wind.
      const back = Math.min(0, Math.sin(p + shift) * swing) * 0.7;
      turn(
        joints[`tail${side}`],
        back -
          (0.1 + 0.42 * run) * walk -
          0.03 * (1 + Math.sin(t * 2.1 + shift)) -
          0.05 * run * Math.sin(t * 13 + shift),
        0,
        (side === "L" ? -1 : 1) * (0.03 + 0.06 * run)
      );
    }
    if (owned) {
      const { cut } = rig;
      sheathed.visible = look.sword && !cut;
      drawn.visible = cut > 0;
      // From over the shoulder down to the other side.
      if (cut) {
        turn(joints.armR, 0.5 + 2.3 * cut, 0, 0.5 * cut - 0.35);
        turn(joints.foreR, 0.25 + 0.5 * cut);
      }
    }
    if (stroke > 0.01) {
      // The hand goes over the head and down the back, again and again.
      const reach = Math.sin(t * 2.6);
      turn(joints.armR, stroke * (0.74 + 0.1 * reach), 0, stroke * 0.12);
      turn(joints.foreR, 0.22 + stroke * (0.35 + 0.22 * reach), 0, 0);
    }
    const bob =
      (Math.cos(2 * p) * 0.028 -
        0.03 -
        0.03 * run +
        Math.max(0, Math.cos(2 * p + 0.6)) * 0.09 * run) *
        walk +
      breath * 0.006;
    rig.bob = bob;
    const bend = shortest(facing - gait.facing) / Math.max(delta, 0.001);
    gait.facing = facing;
    gait.lean +=
      (Math.max(-0.16, Math.min(0.16, bend * 0.05)) * walk - gait.lean) *
      ease(7, delta);
    turn(joints.hips, 0, Math.sin(p) * 0.09 * walk, gait.lean);
    if (joints.hips) joints.hips.position.y = 0.93 + bob - low * 0.4;
    turn(
      joints.torso,
      -(0.05 + 0.17 * run) * walk + breath * 0.012 - stroke * 0.42,
      -Math.sin(p) * 0.16 * walk
    );

    // The helmet follows the pointer, or the way ahead.
    const pointed = rig.pointer.x < 5;
    const posing = rig.posing;
    const aside = pointed
      ? rig.pointer.x * 0.9
      : Math.sin(t * 0.4) * 0.35 * still;
    const want = posing
      ? aside * 0.6
      : Math.max(-1, Math.min(1, shortest(Math.PI - rig.yaw - aside - facing)));
    gait.look += (want - gait.look) * ease(5, delta);
    gait.tilt +=
      ((pointed ? rig.pointer.y * 0.4 : 0) - gait.tilt) * ease(5, delta);
    turn(
      joints.head,
      gait.tilt * (1 - stroke) + (0.04 + 0.14 * run) * walk - stroke * 0.2,
      gait.look * (1 - stroke),
      gait.look * -0.12
    );

    group.current.position.copy(player);
    // The model was built looking away from the camera.
    group.current.rotation.y = facing + Math.PI;
  });
  return (
    <group>
      <group ref={group}>
        <primitive object={body} />
      </group>
      {dressing && (
        <Suspense fallback={null}>
          <Spare onHung={setSpare} />
        </Suspense>
      )}
    </group>
  );
}

/** Someone who lives here. Waves from afar, then turns to you and talks. */
export function Guide({
  world,
  at: [x, z],
  height,
  index,
  tint,
}: {
  world: World;
  at: Spot;
  height: number;
  index: number;
  tint?: string;
}) {
  const { body, joints } = useFigure(
    world === "anas" ? "guide" : "keeper",
    tint
  );
  const group = useRef<Group>(null);
  const mood = useMemo(() => ({ wave: 0, talk: 0, facing: 0, look: 0 }), []);
  useFrame(({ clock, camera }, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime + index * 7;
    const dx = rig.player.x - x;
    const dz = rig.player.z - z;
    const away = Math.hypot(dx, dz);
    // Nobody can tell a person from a lantern at this distance, and nobody
    // wants the back of a head between the camera and the visitor.
    const eyeX = camera.position.x - x;
    const eyeZ = camera.position.z - z;
    const alongX = rig.player.x - camera.position.x;
    const alongZ = rig.player.z - camera.position.z;
    const way = Math.max(
      0,
      Math.min(
        1,
        -(eyeX * alongX + eyeZ * alongZ) / (alongX ** 2 + alongZ ** 2 + 0.01)
      )
    );
    const beside = Math.hypot(eyeX + alongX * way, eyeZ + alongZ * way);
    const inTheWay =
      way < 0.85 &&
      Math.hypot(eyeX, eyeZ) < 5 &&
      beside < (group.current.visible ? 0.75 : 1);
    group.current.visible = away < 52 && !inTheWay;
    if (away >= 52) return;
    const soft = ease(3.5, delta);
    mood.wave += (+(away > 6.5 && away < 24) - mood.wave) * soft;
    mood.talk += (+(away <= 6.5) - mood.talk) * soft;
    const toward = away < 26 ? Math.atan2(dx, dz) : 0.5 * Math.sin(t * 0.2);
    mood.facing += shortest(toward - mood.facing) * ease(2, delta);
    mood.look +=
      (Math.max(-0.8, Math.min(0.8, shortest(toward - mood.facing))) -
        mood.look) *
      ease(6, delta);
    const { wave, talk } = mood;
    const breath = Math.sin(t * 1.5);
    const beat = Math.sin(t * 2.9) * Math.sin(t * 1.3 + 1);
    group.current.rotation.y = mood.facing + Math.PI;
    turn(
      joints.body,
      breath * 0.008 + talk * 0.03 * beat,
      talk * 0.06 * beat,
      Math.sin(t * 0.8) * 0.014
    );
    turn(
      joints.head,
      talk * (0.07 * beat - 0.02),
      mood.look,
      0.05 * Math.sin(t * 0.7) + talk * 0.05 * beat
    );
    // One arm waves or speaks, the other keeps the lantern.
    turn(
      joints.armR,
      wave * 0.35 + talk * (0.5 + 0.22 * beat),
      0,
      0.1 + wave * 2.15 + talk * 0.2
    );
    turn(
      joints.foreR,
      0.15 + talk * (0.95 + 0.4 * Math.sin(t * 3.4) * talk),
      0,
      wave * (0.55 + 0.5 * Math.sin(t * 6))
    );
    turn(joints.armL, 0.28 + 0.03 * breath, 0, -0.1);
    turn(
      joints.foreL,
      0.5 + 0.05 * Math.sin(t * 1.1),
      0,
      0.04 * Math.sin(t * 1.9)
    );
  });
  return (
    <group ref={group} position={[x, height, z]}>
      <primitive object={body} />
    </group>
  );
}
