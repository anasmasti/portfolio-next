"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  MathUtils,
  type Mesh,
  type Object3D,
  type PerspectiveCamera,
  QuadraticBezierCurve3,
  Vector3,
} from "three";

const seconds = 1.5;
const trail = 48;
const up = new Vector3(0, 1, 0);

/** A delivered message leaves the satellite as a comet. */
export default function Comet({
  source,
  eye,
  aim,
  tone,
  receipt,
  motion,
}: {
  source: Object3D;
  /** Camera position and target once docked. */
  eye: Vector3;
  aim: Vector3;
  tone: string;
  receipt: number;
  motion: boolean;
}) {
  const size = useThree((s) => s.size);
  const fov = useThree((s) => (s.camera as PerspectiveCamera).fov);
  const invalidate = useThree((s) => s.invalidate);
  // Leaves off the top of the screen, left of the form.
  const sky = useMemo(() => {
    const forward = aim.clone().sub(eye).normalize();
    const right = forward.clone().cross(up).normalize();
    const above = right.clone().cross(forward);
    const depth = eye.distanceTo(aim);
    const half = Math.tan(MathUtils.degToRad(fov) / 2) * depth;
    const wide = half * (size.width / size.height);
    const far = eye.clone().addScaledVector(forward, depth);
    return {
      end: far
        .clone()
        .addScaledVector(right, -0.45 * wide)
        .addScaledVector(above, 1.05 * half),
      lift: above.clone().multiplyScalar(half * 0.7),
      radius: (7 / (size.height / 2)) * half,
    };
  }, [eye, aim, fov, size]);

  const curve = useMemo(
    () =>
      new QuadraticBezierCurve3(new Vector3(), new Vector3(), new Vector3()),
    []
  );
  const parts = useRef<Array<Mesh | null>>([]);
  const state = useRef({ receipt, age: seconds });
  useEffect(() => {
    invalidate();
  }, [invalidate, receipt]);

  useFrame((_, delta) => {
    const s = state.current;
    if (s.receipt !== receipt) {
      // Waits for the light to climb the constellation line first.
      s.age = motion && receipt > s.receipt ? -0.65 : seconds;
      s.receipt = receipt;
    }
    s.age = motion
      ? Math.min(seconds, s.age + Math.min(delta, 0.065))
      : seconds;
    const flying = s.age < seconds;
    if (flying) {
      source.getWorldPosition(curve.v0);
      curve.v2.copy(sky.end);
      curve.v1.addVectors(curve.v0, curve.v2).multiplyScalar(0.5).add(sky.lift);
      invalidate();
    }
    parts.current.forEach((mesh, i) => {
      if (!mesh) return;
      const t = (Math.max(0, s.age) / seconds) ** 1.6 * 1.15 - i * 0.0055;
      mesh.visible = flying && t > 0 && t < 1;
      if (mesh.visible) curve.getPoint(t, mesh.position);
    });
  });

  return Array.from({ length: trail }, (_, i) => (
    <mesh
      key={i}
      visible={false}
      ref={(mesh) => {
        parts.current[i] = mesh;
      }}
      scale={i ? 0.8 * (1 - i / trail) : 1}
    >
      <sphereGeometry args={[sky.radius, 12, 8]} />
      <meshBasicMaterial
        color={i ? tone : "#ffffff"}
        transparent
        opacity={i ? 0.5 * (1 - i / trail) : 1}
        blending={AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  ));
}
