import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Plane, Raycaster, Vector3, type PerspectiveCamera } from "three";
import type { World } from "../../../lib/catalog/world";
import { air, lights } from "../core/air";
import { rig } from "../core/rig";
import {
  doors,
  leaves,
  outdoors,
  roam,
  rooms,
  type Door,
  type Exhibit,
} from "../model/rooms";
import type { Secret } from "../model/secrets";
import { portalAt } from "./Sky";
import { heightAt } from "../model/terrain";
import { rift, villages, type Spot } from "../model/villages";
import {
  nearVillage,
  push,
  solids,
  steer,
  villageAt,
  walk,
} from "../model/walking";

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
const shortest = (angle: number) =>
  Math.atan2(Math.sin(angle), Math.cos(angle));
const ease = (rate: number, delta: number) => 1 - Math.exp(-rate * delta);

/** What the visitor can do from here. */
export type Near = { door: Door } | { exhibit: Exhibit } | null;

/**
 * The visitor's body and eyes: walking anywhere, looking anywhere, and a
 * camera that never enters a wall. Runs before anything else in the frame.
 */
export default function Explorer({
  world,
  place,
  focus,
  found,
  motion,
  onNear,
  onTalk,
  onArea,
  onLeave,
  onRift,
}: {
  world: World;
  /** The room the visitor is in, or null outdoors. */
  place: string | null;
  /** The thing being looked at, which then owns the camera. */
  focus: Exhibit | null;
  found: Secret[];
  motion: boolean;
  onNear: (near: Near) => void;
  onTalk: (village: number) => void;
  onArea: (village: number) => void;
  onLeave: () => void;
  onRift: () => void;
}) {
  const told = useRef({ near: "", talk: -1, area: -1, gone: false });
  const eye = useMemo(
    () => ({
      anchor: new Vector3(),
      ahead: new Vector3(),
      aside: new Vector3(),
      at: new Vector3(),
      to: new Vector3(),
      hit: new Vector3(),
      near: new Vector3(),
      look: new Vector3(),
      ray: new Raycaster(),
      floor: new Plane(new Vector3(0, 1, 0), 0),
      far: 6,
      side: 0,
      close: 0,
      yaw: 0,
      pitch: 0,
      height: 0,
      where: "" as string | null,
      last: null as Exhibit | null,
    }),
    []
  );

  useFrame((state, rawDelta) => {
    const camera = state.camera as PerspectiveCamera;
    state.gl.toneMappingExposure = lights[world].exposure;
    // The spot and the room can arrive a frame apart: wait for both.
    if (!!place !== rig.indoors) return;
    const { width, height } = state.size;
    const tall = width < height;
    const delta = Math.min(rawDelta, 0.05);
    const { player, keys, stick } = rig;
    const room = place ? rooms[place] : null;
    const jumped = eye.where !== place;
    eye.where = place;
    if (motion) air.uTime.value += delta;
    const t = air.uTime.value;

    // Where the visitor wants to go, as seen from the camera.
    const held = focus || rig.fall > 0 || rig.lift > 0.25;
    rig.posing = focus?.id === "look";
    const ask = [
      +keys.has("right") - +keys.has("left") + stick.x,
      +keys.has("up") - +keys.has("down") + stick.y,
    ];
    let pace = keys.has("run") || stick.length() > 0.92 ? 6.6 : 3;
    let dx = 0;
    let dz = 0;
    let guided = false;
    if (ask[0] || ask[1]) {
      rig.goal = null;
      const sin = Math.sin(rig.yaw);
      const cos = Math.cos(rig.yaw);
      dx = cos * ask[0] + sin * ask[1];
      dz = sin * ask[0] - cos * ask[1];
    } else if (rig.goal) {
      guided = true;
      const [goalX, goalZ] = rig.goal;
      const left = Math.hypot(goalX - player.x, goalZ - player.z);
      [dx, dz] = room
        ? [goalX - player.x, goalZ - player.z]
        : steer(world, [player.x, player.z], rig.goal);
      // Runs between villages and walks the last steps.
      pace = Math.min(room ? 3.4 : 7.6, 0.9 + left * 1.1);
      if (left < 0.15) {
        rig.goal = null;
        dx = dz = 0;
      }
    }
    const length = Math.hypot(dx, dz);
    const wanted = length && !held ? pace : 0;
    rig.speed += (wanted - rig.speed) * ease(wanted ? 6 : 9, delta);
    if (wanted) {
      const step = (rig.speed * delta) / length;
      const from: Spot = [player.x, player.z];
      const [x, z] = room
        ? roam(room, from, dx * step, dz * step)
        : walk(world, from, dx * step, dz * step);
      // Stop pushing against a wall on a guided walk.
      const gone = Math.hypot(x - player.x, z - player.z);
      if (rig.goal && rig.speed > 1 && gone < rig.speed * delta * 0.05)
        rig.goal = null;
      player.x = x;
      player.z = z;
      const turn = shortest(Math.atan2(dx, dz) - rig.facing);
      rig.facing += turn * ease(10, delta);
    }
    const ground = room ? 0 : heightAt(world, player.x, player.z);
    player.y = jumped
      ? ground
      : player.y + (ground - player.y) * ease(14, delta);
    air.uPlayer.value.copy(player);

    // The camera swings behind a walking visitor, unless they just looked.
    rig.looked += delta;
    if (rig.looked > 1.1 && !focus) {
      const behind = shortest(Math.PI - rig.facing - rig.yaw);
      if (guided || rig.petting > 0) {
        const near = rig.goal
          ? Math.hypot(rig.goal[0] - player.x, rig.goal[1] - player.z) < 6
          : true;
        const want = near || room ? shortest(rig.goalYaw - rig.yaw) : behind;
        rig.yaw += want * ease(1.5, delta);
      } else if (wanted)
        rig.yaw +=
          Math.sin(behind) *
          ease(0.32 * rig.speed * Math.abs(ask[1]) + 0.2, delta);
      if (wanted) rig.pitch += (0.06 - rig.pitch) * ease(0.7, delta);
    }

    // Third person: a little above and beside the shoulder.
    const free = rig.pointer.x < 5 && !tall && !document.pointerLockElement;
    // A mouse speaks less often than a fast screen draws: fill the gaps.
    const soon = jumped || !motion ? 1 : ease(26, delta);
    eye.yaw += (rig.yaw - eye.yaw) * soon;
    eye.pitch += (rig.pitch - eye.pitch) * soon;
    const yaw = eye.yaw + (free ? rig.pointer.x * 0.07 : 0);
    const pitch =
      eye.pitch - (free ? rig.pointer.y * 0.035 : 0) + rig.intro * 0.35;
    const { ahead, aside, anchor, at, to } = eye;
    ahead.set(
      Math.sin(yaw) * Math.cos(pitch),
      -Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch)
    );
    aside.set(Math.cos(yaw), 0, Math.sin(yaw));
    if (jumped || !motion) anchor.copy(player);
    else anchor.lerp(player, ease(11, delta));
    to.copy(anchor).add(
      eye.hit.set(0, (room ? 1.55 : 1.75) + Math.sin(t * 0.43) * 0.02, 0)
    );
    const ideal =
      (room ? 3.3 : tall ? 7.2 : 6.2) +
      rig.speed * 0.12 +
      rig.intro * 17 -
      rig.stroke * 2.6;
    to.y -= rig.stroke * 0.55;
    /** Whether a wall, a floor or a house stands this far behind. */
    const blocked = (back: number, side = 0) => {
      const x = to.x - ahead.x * back + aside.x * side;
      const y = to.y - ahead.y * back;
      const z = to.z - ahead.z * back + aside.z * side;
      if (room?.box)
        return (
          Math.abs(x) > room.box[0] - 0.25 ||
          z > -0.2 ||
          z < 0.3 - room.box[1] ||
          y > room.high
        );
      if (room?.round)
        return (
          Math.hypot(x, z - room.round[0]) > room.round[1] - 0.2 ||
          y > room.high
        );
      return (
        y < 14 &&
        solids[world].some(
          (thing) => y < (thing[5] ?? 0) && push(thing, x, z, 0.3)
        )
      );
    };
    // The shoulder gives way first: next to a wall the eye stays on this side.
    let side = tall ? 0.15 : room ? 0.55 : 0.95;
    while (side > 0 && blocked(0, side)) side = Math.max(0, side - 0.06);
    eye.side +=
      (side - eye.side) * (side < eye.side ? ease(22, delta) : ease(3, delta));
    if (jumped) eye.side = side;
    to.addScaledVector(aside, eye.side);
    // Walk the line backwards until something is in the way, then find its
    // exact edge, or the camera would climb along it in steps.
    let clear = ideal;
    for (let i = 1; i <= 14; i++) {
      if (!blocked((ideal * i) / 14)) continue;
      clear = (ideal * (i - 1)) / 14;
      for (let half = ideal / 28; half > 0.01; half /= 2)
        if (!blocked(clear + half)) clear += half;
      clear = Math.max(0.3, clear);
      break;
    }
    eye.far +=
      (clear - eye.far) * (clear < eye.far ? ease(22, delta) : ease(3, delta));
    if (jumped || rig.intro > 0.01) eye.far = clear;
    at.copy(to).addScaledVector(ahead, -eye.far);
    at.y += rig.lift * rig.lift * 16;
    at.y = Math.max(at.y, (room ? 0 : heightAt(world, at.x, at.z)) + 0.4);
    to.copy(at).add(ahead);

    // Something on show takes the camera and leaves room for its words.
    if (focus) eye.last = focus;
    eye.close += (+!!focus - eye.close) * (motion ? ease(4.2, delta) : 1);
    if (jumped && !focus) eye.close = 0;
    let fov = (tall ? (room ? 68 : 54) : room ? 52 : 44) + rig.speed * 0.5;
    let shiftX = 0;
    let shiftY = 0;
    if (eye.last && eye.close > 0.002) {
      const { at: face, pitch: lean = 0, slant = 0, size, id } = eye.last;
      const turn = eye.last.yaw + slant;
      const k = smooth(clamp(eye.close, 0, 1));
      const alone = id === "tv";
      // The share of the screen the thing may fill beside its panel.
      const shareX = alone ? 0.82 : tall ? 0.84 : 0.46;
      const shareY = alone ? 0.74 : tall ? 0.36 : 0.7;
      const half = Math.tan((40 * Math.PI) / 360);
      const ideally = Math.max(
        size[1] / (2 * half * shareY),
        size[0] / (2 * half * (width / height) * shareX)
      );
      // A narrow screen would step back through the wall: it looks wider there.
      const far = Math.min(ideally, room?.box ? room.box[1] - 1.4 : 99);
      const wide = (Math.atan((half * ideally) / far) * 360) / Math.PI;
      eye.near.set(...face);
      eye.look
        .set(
          Math.sin(turn) * Math.cos(lean),
          Math.sin(lean),
          Math.cos(turn) * Math.cos(lean)
        )
        .multiplyScalar(far);
      if (free && motion)
        eye.look.add(
          eye.hit.set(
            Math.cos(turn) * rig.pointer.x * 0.12,
            rig.pointer.y * 0.07,
            -Math.sin(turn) * rig.pointer.x * 0.12
          )
        );
      eye.look.add(eye.near);
      to.copy(at).addScaledVector(ahead, 4).lerp(eye.near, k);
      at.lerp(eye.look, k);
      fov += (wide - fov) * k;
      if (!alone) {
        if (tall) shiftY = 0.23 * k;
        else shiftX = 0.19 * k;
      }
    }

    // Scrolling back lifts the eye toward the wormhole; taking it goes inside.
    const toward = Math.max(
      smooth(Math.min(1, rig.fall * 1.8)),
      smooth(rig.lift) * 0.85
    );
    if (toward > 0) {
      eye.look.subVectors(to, at).normalize();
      if (rig.byRift) {
        const [x, z] = rift[world];
        eye.hit.set(x, heightAt(world, x, z) + 1.75, z);
        at.lerp(eye.hit, smooth(rig.fall) * 0.97);
        eye.hit.sub(at).normalize();
      } else {
        portalAt(eye.hit, tall).normalize();
        fov += (2.5 - fov) * rig.fall ** 2;
      }
      to.copy(at).add(eye.look.lerp(eye.hit, toward));
    }
    camera.position.copy(at);
    camera.lookAt(to);
    camera.rotateZ(Math.sin(t * 0.27) * 0.003 + rig.fall ** 2 * 0.9);
    camera.fov = fov;
    if (shiftX || shiftY)
      camera.setViewOffset(
        width,
        height,
        width * shiftX,
        height * shiftY,
        width,
        height
      );
    else if (camera.view) camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // The pointer's light on the ground.
    const touch = air.uTouch.value;
    let felt = 0;
    if (rig.pointer.x < 5 && !tall && !held) {
      eye.floor.constant = -player.y;
      eye.ray.setFromCamera(rig.pointer, camera);
      const hit = eye.ray.ray.intersectPlane(eye.floor, eye.hit);
      if (hit && hit.distanceTo(camera.position) < 60) {
        touch.x += (hit.x - touch.x) * ease(7, delta);
        touch.y += (hit.z - touch.y) * ease(7, delta);
        felt = 1;
      }
    }
    touch.z += (felt - touch.z) * ease(4, delta);

    // Where things are on screen, for what is drawn over the canvas.
    const pin = (target: Vector3, x: number, y: number, z: number) => {
      eye.hit.set(x, y, z).project(camera);
      target.set(
        ((eye.hit.x + 1) / 2) * width,
        ((1 - eye.hit.y) / 2) * height,
        eye.hit.z < 1 ? 1 : -1
      );
    };
    const here: Spot = [player.x, player.z];
    const talk = room ? -1 : nearVillage(world, here);
    if (talk >= 0) {
      const [x, z] = villages[world][talk].guide;
      pin(rig.guideAt, x, heightAt(world, x, z) + 2.15, z);
    }
    pin(rig.selfAt, player.x, player.y + 1.95, player.z);
    if (focus?.id === "tv") {
      const [x, y, z] = focus.at;
      const [w, h] = [focus.size[0] - 0.16, focus.size[1] - 0.12];
      pin(eye.look, x - w / 2, y + h / 2, z);
      const { x: left, y: top } = eye.look;
      pin(eye.look, x + w / 2, y - h / 2, z);
      Object.assign(rig.screen, {
        left,
        top,
        width: eye.look.x - left,
        height: eye.look.y - top,
      });
    }

    // Tell React only when an answer changes.
    const tell = told.current;
    if (jumped) tell.gone = false;
    if (talk !== tell.talk) onTalk((tell.talk = talk));
    const area = room ? tell.area : villageAt(world, player.z);
    if (area !== tell.area) onArea((tell.area = area));
    let near: Near = null;
    let name = "";
    const things = room ? room.exhibits : outdoors[world];
    let best = 99;
    for (const exhibit of things) {
      if (exhibit.secret && found.includes(exhibit.secret)) continue;
      let away = Math.hypot(
        exhibit.stand[0] - player.x,
        exhibit.stand[1] - player.z
      );
      if (away > exhibit.reach) continue;
      // A cat at one's heels never stands in the way of a door.
      if (exhibit.id === "cat") away += 1.2;
      if (away > best) continue;
      best = away;
      near = { exhibit };
      name = exhibit.id;
    }
    if (!room)
      doors[world].forEach((door, index) => {
        const away = Math.hypot(door.at[0] - player.x, door.at[1] - player.z);
        if (away > 1.7 || away > best) return;
        best = away;
        near = { door };
        name = `door ${index}`;
      });
    if (name !== tell.near) {
      tell.near = name;
      onNear(near);
    }
    if (!tell.gone && rig.fall === 0) {
      const out = room && wanted && dz > 0 && leaves(here);
      const through =
        !room &&
        Math.hypot(player.x - rift[world][0], player.z - rift[world][1]) < 1.2;
      if (out || through) {
        tell.gone = true;
        if (out) onLeave();
        else onRift();
      }
    }
  });
  return null;
}
