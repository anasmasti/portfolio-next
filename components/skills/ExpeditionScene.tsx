"use client";
import type { MoonApproach } from "../galaxy/moon-approach";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type PointLight,
  type DirectionalLight,
  type Group,
  MathUtils,
  Matrix4,
  type PerspectiveCamera,
  PMREMGenerator,
  Quaternion,
  Vector3,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { signalColors, type SkillId, type Expedition } from "./useExpedition";
import { moonSize, siteScale, sunlight } from "./expedition-ground";
import { landingNormal, focusedOrbitCamera } from "../galaxy/galaxy-layout";
import { createSite } from "./expedition-site";
import { loadEquipment } from "./expedition-model";

type Coordinates = [number, number, number];
const flightSeconds = 1.8;
const vertical = new Vector3(0, 1, 0);

function localFrame(center: Coordinates, parent: Coordinates) {
  const toward = new Vector3(...parent).sub(new Vector3(...center)).normalize();
  const up = landingNormal(center, parent);
  const back = toward
    .clone()
    .negate()
    .addScaledVector(up, toward.dot(up))
    .normalize();
  const right = up.clone().cross(back);
  const q = new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(right, up, back)
  );
  q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.49));
  const origin = new Vector3(...center).addScaledVector(up, moonSize);
  const toWorld = (p: Vector3, out: Vector3) =>
    out.copy(p).multiplyScalar(siteScale).applyQuaternion(q).add(origin);
  const entry = toWorld(new Vector3(-3.7, 7.3, 20), new Vector3());
  const entryAim = toWorld(new Vector3(-1, 0.4, -4), new Vector3());
  return { q, origin, toWorld, up, entry, entryAim };
}

type SceneProps = {
  expedition: Expedition;
  center: Coordinates;
  parent: Coordinates;
  motion: boolean;
  direct: boolean;
  approachCamera: MoonApproach;
  reportReturn: (remaining: number) => void;
  returning?: boolean;
  low: boolean;
};
function Surface({
  asset,
  expedition,
  center,
  parent,
  motion,
  direct,
  approachCamera,
  reportReturn,
  returning = false,
  low,
}: SceneProps & { asset: Group }) {
  const { size, get, invalidate } = useThree();
  // A soft studio room, reflected only by the chests.
  const reflections = useMemo(() => {
    const pmrem = new PMREMGenerator(get().gl);
    const map = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return map;
  }, [get]);
  useEffect(() => () => reflections.dispose(), [reflections]);
  const world = useMemo(
    () =>
      createSite(
        asset,
        size.width / Math.max(size.height, 1),
        low,
        reflections
      ),
    [asset, size.width, size.height, low, reflections]
  );
  const opening = useRef(new Map<SkillId, number>());
  const frame = useMemo(() => localFrame(center, parent), [center, parent]);
  const lamp = useRef<PointLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const start = useRef({
    position: new Vector3(),
    rotation: new Quaternion(),
    age: 0,
    previousDirection: null as boolean | null,
  });
  const arrived = useRef(false);
  const idleFrame = useRef(0);
  const inspection = useRef({
    eye: new Vector3(),
    aim: new Vector3(),
    initialized: false,
  });
  const tmp = useRef({
    eye: new Vector3(),
    aim: new Vector3(),
    p: new Vector3(),
    rotation: new Quaternion(),
    matrix: new Matrix4(),
  });
  useLayoutEffect(() => {
    const { camera: raw, size } = get(),
      cam = raw as PerspectiveCamera;
    const initial = start.current;
    initial.position.copy(cam.position);
    initial.rotation.copy(cam.quaternion);
    initial.age = direct ? flightSeconds : 0;
    initial.previousDirection = null;
    if (direct) {
      const { lift, back } = focusedOrbitCamera(size.width, size.height);
      initial.position.set(parent[0], parent[1] + lift, parent[2] + back);
      initial.rotation.setFromRotationMatrix(
        new Matrix4().lookAt(
          initial.position,
          new Vector3(...parent),
          new Vector3(0, 1, 0)
        )
      );
    }
    const before = {
      near: cam.near,
      fov: cam.fov,
    };
    cam.near = 0.0002;
    cam.updateProjectionMatrix();
    approachCamera.claim();
    invalidate();
    return () => {
      cam.near = before.near;
      cam.fov = before.fov;
      cam.position.copy(initial.position);
      cam.quaternion.copy(initial.rotation);
      approachCamera.restore(cam);
      cam.updateProjectionMatrix();
      invalidate();
    };
  }, [get, direct, parent, invalidate, approachCamera]);

  useLayoutEffect(() => {
    const { shadowMap } = get().gl;
    const shadowsWereEnabled = shadowMap.enabled;
    shadowMap.enabled = !low;
    if (sun.current) {
      const c = sun.current.shadow.camera;
      c.left = -15 * siteScale;
      c.right = 15 * siteScale;
      c.top = 15 * siteScale;
      c.bottom = -15 * siteScale;
      c.near = 0.002;
      c.far = 63 * siteScale;
      c.updateProjectionMatrix();
    }
    invalidate();
    return () => {
      shadowMap.enabled = shadowsWereEnabled;
      invalidate();
    };
  }, [get, low, invalidate]);
  useEffect(() => () => world.dispose(), [world]);
  // Compile the shaders in parallel before the first frame, so the page does
  // not freeze while the driver builds them one by one.
  const [compiled, setCompiled] = useState(false);
  useEffect(() => {
    if (compiled) return;
    let current = true;
    const { gl, scene, camera } = get();
    const done = () => {
      if (current) setCompiled(true);
    };
    gl.compileAsync(world.group, camera, scene).then(done, done);
    return () => {
      current = false;
    };
  }, [compiled, get, world]);
  useEffect(() => {
    invalidate();
  }, [expedition.highlighted, expedition.selected, motion, invalidate]);
  const approach = expedition.approach;
  useEffect(() => {
    if (!returning && start.current.age < flightSeconds) {
      arrived.current = false;
      approach();
    }
    invalidate();
  }, [approach, returning, invalidate]);

  useFrame(({ clock }, delta) => {
    const cam = get().camera as PerspectiveCamera;
    const dt = Math.min(delta, 0.09);
    const flight = start.current;
    // Demand rendering can leave an idle gap before the first frame of a flight.
    const elapsed = flight.previousDirection === returning ? delta : 0;
    flight.previousDirection = returning;
    flight.age = motion
      ? MathUtils.clamp(
          flight.age + (returning ? -elapsed : elapsed),
          0,
          flightSeconds
        )
      : flightSeconds;
    const u = flight.age / flightSeconds;
    if (returning) reportReturn(u);
    const { layout } = world;
    const selected = returning
      ? undefined
      : world.cases.find((c) => c.id === expedition.selected);
    const { eye, aim, p, matrix, rotation } = tmp.current;
    eye.copy(layout.eye);
    aim.copy(layout.aim);
    if (selected) {
      const s = selected.scale,
        focus = selected.p;
      eye
        .set(0.97, layout.narrow ? 2.35 : 1.7, layout.narrow ? 3.25 : 2.85)
        .multiplyScalar(s)
        .applyAxisAngle(vertical, selected.yaw)
        .add(focus);
      aim.copy(focus).y += 0.55 * s;
      // Reserve the right hand side (or the lower half on a phone) for the instrument readout.
      p.copy(aim).sub(eye).cross(vertical).normalize();
      if (layout.narrow) {
        aim.y -= 0.53 * s;
      } else
        aim.addScaledVector(
          p,
          0.58 * s * Math.min(1.6, size.width / size.height)
        );
    }
    const pose = inspection.current;
    const follow = !motion || !pose.initialized ? 1 : 1 - Math.exp(-dt * 6.5);
    pose.eye.lerp(eye, follow);
    pose.aim.lerp(aim, follow);
    pose.initialized = true;
    let moving =
      pose.eye.distanceToSquared(eye) + pose.aim.distanceToSquared(aim) >
      0.000001;
    let bank = 0;
    if (u < 1) {
      // Exponential change of altitude brings orbit and human scale together on the same path.

      if (u < 0.6) {
        const t = MathUtils.smootherstep(u, 0, 0.6);
        cam.position
          .copy(frame.entry)
          .lerp(
            flight.position,
            (Math.exp(5 * (1 - t)) - 1) / (Math.exp(5) - 1)
          );
        aim.set(...center).lerp(frame.entryAim, t);
      } else {
        const t = MathUtils.smootherstep(u, 0.6, 1);
        eye.set(-3.7, 7.3, 20).lerp(pose.eye, t);
        eye.x -= 0.85 * Math.sin(t * Math.PI);
        frame.toWorld(eye, cam.position);
        aim.set(-1, 0.4, -4).lerp(pose.aim, t);
        frame.toWorld(aim, aim);
      }
      bank = -0.055 * Math.sin(Math.PI * u);
    } else {
      frame.toWorld(pose.eye, cam.position);
      frame.toWorld(pose.aim, aim);
    }
    matrix.lookAt(cam.position, aim, frame.up);
    rotation.setFromRotationMatrix(matrix);
    cam.quaternion
      .copy(flight.rotation)
      .slerp(rotation, MathUtils.smootherstep(u, 0, 0.55));
    cam.rotateZ(bank);
    const nextFov = MathUtils.lerp(
      45,
      layout.fov,
      MathUtils.smoothstep(u, 0.4, 1)
    );
    if (cam.fov !== nextFov) {
      cam.fov = nextFov;
      cam.updateProjectionMatrix();
    }
    if (returning) approachCamera.restore(cam, u);
    cam.updateMatrixWorld();
    if (returning && u === 0) {
      expedition.reset();
      return;
    }
    if (u === 1 && !arrived.current) {
      arrived.current = true;
      expedition.landed();
    }
    if (lamp.current) {
      const active =
        selected ?? world.cases.find((c) => c.id === expedition.highlighted);
      const progress = selected ? (opening.current.get(selected.id) ?? 0) : 0;
      lamp.current.intensity =
        siteScale *
        siteScale *
        (active ? 1.5 + 3 * MathUtils.smoothstep(progress, 0.27, 0.8) : 0);
      if (active) {
        lamp.current.color.set(signalColors[active.id]);
        lamp.current.position
          .copy(active.p)
          .add(p.set(0.12, 1.15, 0.38).multiplyScalar(active.scale));
      }
    }
    for (const c of world.cases) {
      const wanted = c === selected ? 1 : 0;
      const prev = opening.current.get(c.id) ?? 0;
      const open = motion
        ? MathUtils.clamp(
            prev + (Math.sign(wanted - prev) * dt) / (wanted ? 0.96 : 0.56),
            0,
            1
          )
        : wanted;
      opening.current.set(c.id, open);
      c.animate(
        open,
        !selected && c.id === expedition.highlighted,
        wanted === 1,
        clock.elapsedTime
      );
      if (prev !== open) moving = true;
      if (c === selected && open >= 0.83 && expedition.revealed !== c.id) {
        expedition.reveal(c.id);
      }
      const b = expedition.buttons.current[c.id];
      if (b) {
        p.copy(c.p);
        p.y += 0.32 * c.scale;
        frame.toWorld(p, p).project(cam);
        b.style.setProperty("left", ((p.x + 1) * 50).toFixed(3) + "%");
        b.style.setProperty("top", ((1 - p.y) * 50).toFixed(3) + "%");
        const distance =
          cam.position.distanceTo(frame.toWorld(c.p, p)) / siteScale;
        const hit = MathUtils.clamp(
          (size.height * 1.5 * c.scale) /
            (2 * Math.tan((cam.fov * Math.PI) / 360) * distance),
          48,
          200
        );
        b.style.setProperty("--hit", hit.toFixed(1) + "px");
      }
    }
    if (moving || returning || u < 1) invalidate();
    // The idle glow around closed chests flickers, so keep drawing at about 30 frames a second.
    else if (motion && !low && !selected && !idleFrame.current)
      idleFrame.current = window.setTimeout(() => {
        idleFrame.current = 0;
        invalidate();
      }, 33);
  });
  useEffect(() => () => window.clearTimeout(idleFrame.current), []);
  return (
    <group position={frame.origin} quaternion={frame.q} scale={siteScale}>
      <pointLight
        ref={lamp}
        color="#f5fbff"
        intensity={0}
        distance={siteScale * 3}
      />
      <hemisphereLight args={["#e0e6f6", "#87848b", 1.2]} />
      <directionalLight
        ref={sun}
        position={sunlight.clone().multiplyScalar(27)}
        target={world.group}
        intensity={3.2}
        color="#fff0da"
        castShadow={!low}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.000018}
      />
      {compiled && <primitive object={world.group} dispose={null} />}
    </group>
  );
}
export function ExpeditionScene(props: SceneProps) {
  const [asset, setAsset] = useState<Group | null>(null);
  const fail = props.expedition.fallback;
  useEffect(() => {
    let current = true;
    loadEquipment()
      .then((result) => {
        if (current) setAsset(result);
      })
      .catch(() => {
        if (current) fail();
      });
    return () => {
      current = false;
    };
  }, [fail]);
  return asset ? <Surface {...props} asset={asset} /> : null;
}
