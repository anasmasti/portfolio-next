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
import { relayTone, type Relay } from "./useRelay";
import Comet from "./Comet";
import {
  focusedOrbitCamera,
  lightDirection,
  relayOffset,
  relayRotation,
  relayScale,
} from "../galaxy/galaxy-layout";

const flightLength = 1.6;
// How long the dish holds its transmitting pose after a delivery.
const pulseLength = 1.6;
const up = new Vector3(0, 1, 0);
// Where the camera rests once docked.
function dockedPose(
  dock: Vector3,
  narrow: boolean,
  aspect: number,
  eye: Vector3,
  aim: Vector3
) {
  const distance = narrow ? 0.77 : 0.55;
  eye.set(-0.052, narrow ? 0.038 : 0.087, distance).add(dock);
  aim
    .set(
      narrow ? 0 : distance * aspect * 0.183,
      narrow ? -distance * 0.248 : 0.025,
      0
    )
    .add(dock);
}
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
  const rest = useMemo(() => {
    const eye = new Vector3();
    const aim = new Vector3();
    dockedPose(
      rig.dock,
      narrow,
      size.width / Math.max(size.height, 1),
      eye,
      aim
    );
    return { eye, aim };
  }, [rig, narrow, size]);
  const working = useRef({
    eye: new Vector3(),
    aim: new Vector3(),
    bend: new Vector3(),
    rotation: new Quaternion(),
    matrix: new Matrix4(),
    ray: new Vector3(),
  });

  useLayoutEffect(hidePreview, [hidePreview]);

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
    gl.compileAsync(rig.model, camera, scene).then(done, done);
    return () => {
      current = false;
    };
  }, [compiled, get, rig]);

  useLayoutEffect(() => {
    const { camera: raw, size } = get();
    const camera = raw as PerspectiveCamera;
    const state = flight.current;
    state.age = direct ? flightLength : 0;
    state.previousDirection = null;
    state.origin.copy(camera.position);
    state.rotation.copy(camera.quaternion);
    if (direct) {
      const { lift, back } = focusedOrbitCamera(size.width, size.height);
      state.origin.set(parent[0], parent[1] + lift, parent[2] + back);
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
    dockedPose(
      rig.dock,
      narrow,
      size.width / Math.max(size.height, 1),
      eye,
      aim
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
          ? relayTone[world]
          : "#283837"
      );
    });
    const tilt = transmitting ? -0.32 : -0.095 - flash * 0.06;
    tx.heading = motion ? MathUtils.damp(tx.heading, heading, 7, dt) : heading;
    tx.tilt = motion ? MathUtils.damp(tx.tilt, tilt, 7, dt) : tilt;
    rig.dish.rotation.set(tx.tilt, tx.heading, 0.025);
    if (u === 1 && !returning && compiled) {
      rig.origin.getWorldPosition(eye).project(camera);
      relay.project((eye.x + 1) / 2, (1 - eye.y) / 2, get().gl.domElement);
      if (!state.docked) {
        state.docked = true;
        reportFlight(world, "docked");
      }
    } else {
      state.docked = false;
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
        {compiled && <primitive object={rig.model} dispose={null} />}
        {compiled &&
          [0, 1, 2].map((i) => (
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
      <Comet
        source={rig.origin}
        eye={rest.eye}
        aim={rest.aim}
        tone={relayTone[world]}
        receipt={receipt}
        motion={motion}
      />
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
