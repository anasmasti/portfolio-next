"use client";
import type { MoonApproach } from "../galaxy/moon-approach";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type Group,
  MathUtils,
  Matrix4,
  type PerspectiveCamera,
  Quaternion,
  Vector3,
  type MeshBasicMaterial,
} from "three";
import { loadRelay } from "./relay-model";
import type { Coordinates } from "../galaxy/scene-types";
import type { World } from "../../lib/catalog/world";
import { relayChannels, type Relay } from "./useRelay";
import {
  focusedOrbitDistance,
  lightDirection,
  relayOffset,
  relayRotation,
  relayScale,
} from "../galaxy/galaxy-layout";

const flightLength = 1.6;
const pulseLength = 1.05;
const up = new Vector3(0, 1, 0);
type RelaySceneProps = {
  world: World;
  center: Coordinates;
  parent: Coordinates;
  relay: Relay;
  hidePreview: () => () => void;
  direct: boolean;
  approachCamera: MoonApproach;
  reportReturn: (remaining: number) => void;
  returning: boolean;
  motion: boolean;
  low: boolean;
};

function Dock({
  asset,
  center,
  parent,
  world,
  relay,
  hidePreview,
  direct,
  approachCamera,
  reportReturn,
  returning,
  motion,
  low,
}: RelaySceneProps & { asset: Group }) {
  const { get, invalidate, size } = useThree();
  const { reportFlight, reset, signal } = relay;
  const { phase, receipt } = signal;
  const narrow = size.width <= 740;
  const rig = useMemo(() => {
    const model = asset.clone(true);
    const moon = new Vector3(...center);
    return {
      model,
      moon,
      dish: model.getObjectByName("DishPivot")!,
      origin: model.getObjectByName("SignalOrigin")!,
      aim: model.getObjectByName("SignalAim")!,
      dock: moon.clone().add(new Vector3(...relayOffset)),
    };
  }, [asset, center]);
  const flight = useRef({
    age: 0,
    previousDirection: null as boolean | null,
    origin: new Vector3(),
    rotation: new Quaternion(),
    docked: false,
  });
  const transmission = useRef({
    receipt,
    age: pulseLength,
    burst: relay.burst,
    reception: 0,
    heading: -0.56,
    tilt: -0.095,
  });
  const mount = useRef<Group>(null);
  const indicators = useRef<Array<MeshBasicMaterial | null>>([]);
  const pulse = useRef<Group>(null);
  const flare = useRef<MeshBasicMaterial>(null);
  const glow = useRef<MeshBasicMaterial>(null);
  const working = useRef({
    eye: new Vector3(),
    aim: new Vector3(),
    bend: new Vector3(),
    rotation: new Quaternion(),
    matrix: new Matrix4(),
    ray: new Vector3(),
  });

  useLayoutEffect(hidePreview, [hidePreview]);

  useLayoutEffect(() => {
    const { camera: raw, size } = get();
    const camera = raw as PerspectiveCamera;
    const state = flight.current;
    state.age = direct ? flightLength : 0;
    state.previousDirection = null;
    state.origin.copy(camera.position);
    state.rotation.copy(camera.quaternion);
    if (direct) {
      state.origin.set(
        parent[0],
        parent[1] + 3.8,
        parent[2] + focusedOrbitDistance(size.width, size.height)
      );
      state.rotation.setFromRotationMatrix(
        new Matrix4().lookAt(state.origin, new Vector3(...parent), up)
      );
    }
    const near = camera.near;
    camera.near = 0.001;
    camera.updateProjectionMatrix();
    approachCamera.claim();
    invalidate();
    return () => {
      camera.near = near;
      camera.position.copy(state.origin);
      camera.quaternion.copy(state.rotation);
      approachCamera.restore(camera);
      camera.updateProjectionMatrix();
      invalidate();
    };
  }, [get, direct, parent, invalidate, approachCamera]);

  useEffect(() => {
    if (!returning && !flight.current.docked)
      reportFlight(world, "approaching");
    invalidate();
  }, [reportFlight, world, direct, returning, invalidate]);

  useEffect(() => {
    invalidate();
  }, [
    invalidate,
    phase,
    receipt,
    motion,
    narrow,
    relay.bearing,
    relay.burst,
    signal.channel,
    signal.completedChannels,
  ]);

  useFrame((_, delta) => {
    const camera = get().camera as PerspectiveCamera;
    const dt = Math.min(delta, 0.065);
    const state = flight.current;
    // Demand rendering can leave an idle gap before the first frame of a flight.
    const elapsed = state.previousDirection === returning ? delta : 0;
    state.previousDirection = returning;
    const turn = returning ? -elapsed : elapsed;
    state.age = motion
      ? MathUtils.clamp(state.age + turn, 0, flightLength)
      : flightLength;
    const u = state.age / flightLength;
    if (returning) reportReturn(u);
    const { eye, aim, bend, matrix, rotation, ray } = working.current;
    const distance = narrow ? 0.77 : 0.55;
    const aspect = size.width / Math.max(size.height, 1);
    eye.copy(rig.dock).add(ray.set(-0.052, narrow ? 0.038 : 0.087, distance));
    aim
      .copy(rig.dock)
      .add(
        ray.set(
          narrow ? 0 : distance * aspect * 0.183,
          narrow ? -distance * 0.248 : 0.025,
          0
        )
      );

    const t = MathUtils.smootherstep(u, 0, 1);
    const drift = (Math.exp(4 * (1 - t)) - 1) / (Math.exp(4) - 1);
    bend.copy(rig.dock).add(ray.set(0.6, 0.58, 1.65));
    camera.position
      .copy(eye)
      .lerp(bend, (2 * drift) / (1 + drift))
      .lerp(state.origin, drift * drift);
    aim.lerp(rig.moon, 1 - MathUtils.smoothstep(u, 0.27, 0.9));
    matrix.lookAt(camera.position, aim, up);
    rotation.setFromRotationMatrix(matrix);
    camera.quaternion
      .copy(state.rotation)
      .slerp(rotation, MathUtils.smootherstep(u, 0, 0.61));
    camera.rotateZ(-0.04 * Math.sin(Math.PI * u));
    if (returning) approachCamera.restore(camera, u);
    camera.updateMatrixWorld();

    if (returning && u === 0) {
      reset();
      return;
    }
    const tx = transmission.current;
    if (tx.receipt !== receipt) {
      tx.age =
        motion && !returning && phase === "sent" && receipt > tx.receipt
          ? 0
          : pulseLength;
      tx.receipt = receipt;
    }
    tx.age =
      motion && !returning ? Math.min(pulseLength, tx.age + dt) : pulseLength;
    const transmitting =
      !returning && (phase === "sending" || tx.age < pulseLength);
    if (tx.burst !== relay.burst) {
      tx.burst = relay.burst;
      tx.reception = motion ? 0.52 : 0;
    }
    tx.reception = Math.max(0, tx.reception - dt);
    const flash = Math.sin((Math.PI * tx.reception) / 0.52);
    const heading = transmitting
      ? -1.02
      : -0.56 +
        signal.channel * 0.26 +
        (motion ? 0.45 * Math.sin(Math.PI * u) : 0);
    const targetBearing = returning ? -0.13 : -0.13 + relay.bearing;
    let rotating = false;
    if (mount.current) {
      const turn = Math.atan2(
        Math.sin(targetBearing - mount.current.rotation.y),
        Math.cos(targetBearing - mount.current.rotation.y)
      );
      mount.current.rotation.y += motion
        ? turn * (1 - Math.exp(-dt * 10))
        : turn;
      rotating = Math.abs(turn) > 0.002;
    }
    indicators.current.forEach((material, i) => {
      material?.color.set(
        (signal.completedChannels & (1 << i)) !== 0 ||
          (flash > 0.25 && i === signal.channel)
          ? relayChannels[i].color
          : "#283837"
      );
    });
    const tilt = transmitting ? -0.32 : -0.095 - flash * 0.06;
    tx.heading = motion ? MathUtils.damp(tx.heading, heading, 7, dt) : heading;
    tx.tilt = motion ? MathUtils.damp(tx.tilt, tilt, 7, dt) : tilt;
    rig.dish.rotation.set(tx.tilt, tx.heading, 0.025);
    if (u === 1 && !returning) {
      rig.origin.getWorldPosition(eye).project(camera);
      relay.project((eye.x + 1) / 2, (1 - eye.y) / 2, get().gl.domElement);
      if (!state.docked) {
        state.docked = true;
        reportFlight(world, "docked");
      }
    } else {
      state.docked = false;
    }
    if (pulse.current) {
      const travel = MathUtils.clamp(
        (tx.age - 0.19) / (pulseLength - 0.19),
        0,
        1
      );
      pulse.current.visible = tx.age > 0.19 && tx.age < pulseLength;
      if (pulse.current.visible) {
        rig.origin.getWorldPosition(eye);
        rig.aim.getWorldPosition(ray).sub(eye).normalize();
        pulse.current.position.copy(eye).addScaledVector(ray, 0.25 * travel);
        pulse.current.quaternion.setFromUnitVectors(up, ray);
        pulse.current.scale.setScalar(1 + travel * 0.38);
      }
      const opacity =
        (1 - travel) ** 0.8 * MathUtils.smoothstep(travel, 0, 0.12);
      if (flare.current) flare.current.opacity = opacity;
      if (glow.current) glow.current.opacity = opacity * 0.38;
    }
    if (
      u < 1 ||
      returning ||
      rotating ||
      tx.reception > 0 ||
      tx.age < pulseLength ||
      Math.abs(tx.heading - heading) + Math.abs(tx.tilt - tilt) > 0.002
    )
      invalidate();
  });
  return (
    <>
      <group
        ref={mount}
        position={rig.dock}
        rotation={relayRotation}
        scale={relayScale}
      >
        <primitive object={rig.model} dispose={null} />
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[-0.42 + 0.17 * i, -0.05, 0.69]}>
            <boxGeometry args={[0.09, 0.14, 0.026]} />
            <meshBasicMaterial
              ref={(m) => {
                indicators.current[i] = m;
              }}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
      <hemisphereLight args={["#c7dcdf", "#253134", 1.34]} />
      <directionalLight
        position={lightDirection.clone().multiplyScalar(10)}
        intensity={3.4}
        color="#ffefd8"
      />
      <directionalLight position={[3, 1, -5]} intensity={1.7} color="#62bfbb" />
      <group ref={pulse} visible={false}>
        <mesh>
          <cylinderGeometry args={[0.0015, 0.0008, 0.052, 8]} />
          <meshBasicMaterial
            ref={flare}
            color="#ddfff5"
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {!low && (
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.007, 0.0008, 8, 26]} />
            <meshBasicMaterial
              ref={glow}
              color="#5fffdb"
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        )}
      </group>
    </>
  );
}

export function RelayScene(props: RelaySceneProps) {
  const [asset, setAsset] = useState<Group | null>(null);
  const { reportFlight } = props.relay;
  const { world } = props;
  useEffect(() => {
    let mounted = true;
    loadRelay()
      .then((model) => {
        if (mounted) setAsset(model);
      })
      .catch(() => {
        if (mounted) reportFlight(world, "unavailable");
      });
    return () => {
      mounted = false;
    };
  }, [reportFlight, world]);
  return asset ? <Dock {...props} asset={asset} /> : null;
}
