import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { World } from "../../../lib/catalog/world";
import { meow } from "../core/ambience";
import { ease, shortest, turn, useFigure } from "./People";
import { rig } from "../core/rig";
import { pets } from "../model/rooms";
import { heightAt } from "../model/terrain";
import { walk } from "../model/walking";

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
/** Seconds a cat stays with whoever was kind to it. */
const patience = 70;
/** A cat that followed somebody to a door still waits there afterwards. */
const waiting: Partial<Record<World, { x: number; z: number; left: number }>> =
  {};

/**
 * A cat. It sits at home and greets whoever comes by. Once petted it jumps
 * down, follows for a while, sits when the visitor stops and finally goes home.
 */
export default function Cat({
  world,
  at: [homeX, high, homeZ],
  facing: homeward,
}: {
  world: World;
  /** The height counts from the ground. */
  at: [number, number, number];
  facing: number;
}) {
  const { body, joints } = useFigure(`cat-${world}`);
  const group = useRef<Group>(null);
  const cat = useMemo(() => {
    const met = waiting[world];
    return {
      state: (met ? "rest" : "home") as "home" | "rest" | "walk" | "hop",
      x: met?.x ?? homeX,
      z: met?.z ?? homeZ,
      up: met ? 0 : high,
      facing: homeward,
      /** Seconds of company left. */
      left: met?.left ?? 0,
      speed: 0,
      phase: 0,
      still: 0,
      /** The jump: where from, where to and how far along. */
      hop: [0, 0, 0, 0, 0, 0],
      along: 1,
      squash: 0,
      look: 0,
      tilt: 0,
      tail: 0,
      next: 0,
      call: 9,
      shy: 0,
      wait: 0,
    };
  }, [world, homeX, homeZ, high, homeward]);

  useEffect(() => {
    const { stand, head } = joints;
    if (!stand || !head) return;
    // The standing body was built beside the sitting one and shares its head.
    stand.position.set(0, 0, 0);
    stand.visible = false;
    const second = head.clone(true);
    second.name = "face";
    second.position.set(0, 0.3, -0.15);
    stand.add(second);
    joints.face = second;
    joints.lids2 = second.getObjectByName("lids")!;
    return () => void stand.remove(second);
  }, [joints]);
  useEffect(
    () => () => {
      // Seen again at the same door if there was still time to spend together.
      if (cat.left > 5 && cat.state !== "home")
        waiting[world] = {
          x: rig.indoors ? cat.x : homeX,
          z: rig.indoors ? cat.z : homeZ,
          left: cat.left,
        };
      else delete waiting[world];
      if (!rig.indoors) delete waiting[world];
      rig.petting = rig.stroke = 0;
    },
    [cat, world, homeX, homeZ]
  );

  useFrame(({ clock }, rawDelta) => {
    if (!group.current || !joints.face) return;
    const delta = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const { player } = rig;
    const pet = pets[world];
    const dx = player.x - cat.x;
    const dz = player.z - cat.z;
    const away = Math.hypot(dx, dz);
    const toYou = Math.atan2(dx, dz);
    const jump = (x: number, z: number, up: number) => {
      cat.hop = [cat.x, cat.z, cat.up, x, z, up];
      cat.along = 0;
      cat.state = "hop";
      cat.facing = Math.atan2(x - cat.x, z - cat.z);
    };
    const say = (voice = 1) => {
      cat.call = 0;
      cat.next = t + 6 + Math.random() * 7;
      meow(cat.x, cat.z, voice * (world === "anas" ? 1 : 0.9));
    };

    // A hand reaches out, unless the visitor walks off first.
    const sitting = cat.state === "home" || cat.state === "rest";
    if (rig.petting > 0) {
      // Close enough, or something is in the way: the arm is long.
      cat.wait += delta;
      if (rig.goal && (away < 0.9 || cat.wait > 1.6)) rig.goal = null;
      // The first moments are the last steps of the walk over.
      const left = rig.petting < 3 && rig.speed > 0.6;
      if (left || away > 2.4 || !sitting) rig.petting = 0;
      else if (!rig.goal) {
        rig.facing +=
          shortest(Math.atan2(-dx, -dz) - rig.facing) * ease(7, delta);
        const before = rig.petting;
        rig.petting = Math.max(0, before - delta);
        if (before > 2.6 && rig.petting <= 2.6) say(1.12);
        if (!rig.petting) {
          cat.left = patience;
          if (cat.state === "home") {
            // Down beside the visitor, not onto their feet.
            const side = toYou + 0.9;
            const [x, z] = walk(
              world,
              [cat.x + Math.sin(side) * 0.75, cat.z + Math.cos(side) * 0.75],
              0,
              0
            );
            jump(x, z, 0);
          }
        }
      }
    } else cat.wait = 0;
    const petted = rig.petting > 0 && !rig.goal && sitting;
    rig.stroke += (+petted - rig.stroke) * ease(4.5, delta);
    rig.strokeUp = cat.up;

    if (cat.state !== "home") cat.left -= delta;
    const friend = cat.left > 0;
    const homeFar = Math.hypot(homeX - cat.x, homeZ - cat.z);
    if (!friend && cat.state !== "home" && cat.state !== "hop") {
      if (cat.state === "rest") {
        cat.state = "walk";
        say();
      }
      // Nobody is there to see the rest of the way.
      if (away > 31) {
        Object.assign(cat, { state: "home", x: homeX, z: homeZ, up: high });
        Object.assign(cat, { facing: homeward, speed: 0 });
      } else if (homeFar < 0.95) jump(homeX, homeZ, high);
    }

    if (cat.state === "hop") {
      cat.along = Math.min(1, cat.along + delta / 0.46);
      const [x0, z0, up0, x1, z1, up1] = cat.hop;
      const k = cat.along;
      cat.x = x0 + (x1 - x0) * k;
      cat.z = z0 + (z1 - z0) * k;
      cat.up = up0 + (up1 - up0) * k + 1.15 * k * (1 - k);
      if (k === 1) {
        cat.up = up1;
        cat.squash = 1;
        cat.state = friend ? "walk" : "home";
        if (!friend) cat.facing = homeward;
      }
    } else if (cat.state === "walk") {
      // At heel: a step to the side of the visitor, so nobody trips.
      const goalX = friend
        ? player.x + Math.cos(rig.facing) * 0.8 - Math.sin(rig.facing) * 0.25
        : homeX;
      const goalZ = friend
        ? player.z - Math.sin(rig.facing) * 0.8 - Math.cos(rig.facing) * 0.25
        : homeZ;
      const gx = goalX - cat.x;
      const gz = goalZ - cat.z;
      const left = Math.hypot(gx, gz);
      const want = left < 0.22 ? 0 : friend ? Math.min(7.4, left * 2.6) : 2.6;
      cat.speed += (want - cat.speed) * ease(7, delta);
      if (cat.speed > 0.1 && left > 0.05) {
        const step = Math.min(left, cat.speed * delta) / left;
        [cat.x, cat.z] = walk(world, [cat.x, cat.z], gx * step, gz * step);
        cat.facing +=
          shortest(Math.atan2(gx, gz) - cat.facing) * ease(9, delta);
      }
      cat.still = cat.speed < 0.35 && rig.speed < 0.3 ? cat.still + delta : 0;
      if (friend && cat.still > 0.5) {
        cat.state = "rest";
        cat.squash = 1;
        cat.next = t + 2;
      }
      // Lost sight of each other.
      if (friend && away > 22) cat.left = 0;
    } else if (cat.state === "rest") {
      cat.speed = 0;
      cat.facing += shortest(toYou - cat.facing) * ease(3, delta);
      if (away > 2.1 || rig.speed > 2.5) {
        cat.state = "walk";
        cat.squash = 0.6;
        cat.still = 0;
      }
    }

    // What the prompt, the purring and the hand need to know.
    pet.stand[0] = cat.x;
    pet.stand[1] = cat.z;
    pet.reach = sitting && !rig.petting && rig.speed < 1 ? 1.75 : 0;

    group.current.visible = away < 32;
    if (away >= 32) return;
    const floor = heightAt(world, cat.x, cat.z) + cat.up;
    const sits = cat.state === "home" || cat.state === "rest";
    joints.body.visible = sits;
    joints.stand.visible = !sits;

    // Greets whoever walks past, and jumps a little when somebody runs at it.
    cat.call += delta;
    if (away > 7 || rig.indoors) cat.next = t + 0.25;
    else if (away < 6 && t > cat.next && !petted) say();
    if (cat.state === "home" && away < 1.7 && rig.speed > 5 && !cat.shy) {
      cat.shy = 1;
      say(1.2);
    }
    if (cat.shy) cat.shy = Math.max(0, cat.shy - delta * (away < 2 ? 0 : 0.6));
    const fright = cat.shy > 0 && cat.call < 0.3 ? cat.call / 0.3 : 0;
    cat.squash = Math.max(0, cat.squash - delta * 4.5);
    const squash = Math.sin(cat.squash * Math.PI) * 0.13;
    const { stroke } = rig;

    const call = Math.sin(Math.PI * Math.min(1, cat.call / 0.8));
    const watched = away < 9;
    const want = watched
      ? shortest(toYou - cat.facing)
      : 0.7 * Math.sin(t * 0.23) * Math.sin(t * 0.11);
    cat.look += (clamp(want, -1.25, 1.25) - cat.look) * ease(5, delta);
    const tilt = watched
      ? Math.atan2(player.y + 1.5 - floor - 0.4, Math.max(0.8, away))
      : 0;
    cat.tilt += (Math.min(0.7, tilt) - cat.tilt) * ease(4, delta);
    cat.tail += delta * (petted ? 3 : watched ? 2.1 : 0.9);
    // The eyes close under a hand, and for a blink now and then.
    const closed = stroke > 0.45 || (t + homeX) % 4.3 < 0.13;
    joints.lids.visible = joints.lids2.visible = closed;
    const rub = Math.sin(t * 2.6) * stroke;

    group.current.position.set(
      cat.x,
      floor + Math.sin(fright * Math.PI) * 0.16,
      cat.z
    );
    group.current.rotation.y = cat.facing + Math.PI;
    group.current.scale.set(1 + squash, 1 - squash * 1.4, 1 + squash);

    if (sits) {
      const breath = Math.sin(t * 2.2);
      turn(
        joints.body,
        breath * 0.012 + call * 0.04 - stroke * 0.05,
        0,
        rub * 0.07
      );
      turn(
        joints.head,
        cat.tilt * (1 - stroke * 0.5) + call * 0.28 + stroke * 0.16,
        cat.look * (1 - stroke * 0.6) + rub * 0.3,
        0.1 * Math.sin(t * 0.5) + rub * 0.34
      );
      for (let i = 0; i < 5; i++)
        turn(
          joints[`tail${i}`],
          i > 1 ? 0.1 * Math.sin(cat.tail * 1.3 - i * 0.7) : 0,
          (0.05 + i * 0.055) * (1 + stroke) * Math.sin(cat.tail - i * 0.75)
        );
      return;
    }
    const hopping = cat.state === "hop";
    const pace = Math.min(1, cat.speed / 1.1);
    const run = clamp((cat.speed - 2.4) / 3, 0, 1);
    cat.phase += ((cat.speed * delta) / (0.46 + 0.42 * run)) * Math.PI * 2;
    const p = cat.phase;
    joints.stand.position.y =
      Math.abs(Math.sin(p)) * (0.012 + 0.035 * run) * pace;
    turn(
      joints.stand,
      hopping ? (0.5 - cat.along) * 0.95 : Math.sin(p * 2) * 0.05 * run,
      0,
      Math.sin(p) * 0.04 * pace
    );
    for (const [leg, shift] of [
      ["FL", 0],
      ["BR", 0.35],
      ["FR", Math.PI],
      ["BL", Math.PI + 0.35],
    ] as const) {
      const a = p + shift;
      const back = leg[0] === "B";
      turn(
        joints[`leg${leg}`],
        hopping
          ? (back ? -0.8 : 0.8) * Math.cos(cat.along * Math.PI)
          : Math.sin(a) * (0.5 + 0.35 * run) * pace
      );
      turn(
        joints[`shin${leg}`],
        hopping ? -0.35 : -Math.max(0, Math.cos(a + 0.35)) * 0.95 * pace
      );
    }
    turn(
      joints.face,
      cat.tilt * 0.6 + call * 0.28 - 0.06 * pace,
      clamp(cat.look, -0.8, 0.8)
    );
    // A tail held high: the cat is glad to come along.
    for (let i = 0; i < 5; i++)
      turn(
        joints[`flag${i}`],
        (i ? 0.03 : 0.1) - 0.22 * run,
        0,
        (0.06 + i * 0.05) * Math.sin(cat.tail * 1.6 - i * 0.7)
      );
  });
  return (
    <group ref={group}>
      <primitive object={body} />
    </group>
  );
}
