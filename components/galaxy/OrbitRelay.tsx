import { relayOffset, relayRotation, relayScale } from "./galaxy-layout";
import type { RefObject } from "react";
import type { Group } from "three";

// The relay occupies only a few pixels in orbit. Its detailed model loads at docking.
export default function OrbitRelay({
  previewRef,
  visible,
}: {
  previewRef: RefObject<Group | null>;
  visible: boolean;
}) {
  return (
    <group
      ref={previewRef}
      name="Orbital relay preview"
      visible={visible}
      position={relayOffset}
      rotation={relayRotation}
      scale={relayScale}
    >
      <mesh>
        <boxGeometry args={[2.1, 1, 0.72]} />
        <meshBasicMaterial color="#ad9e8b" />
      </mesh>
      {[-2.45, 2.45].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <boxGeometry args={[2.5, 1.32, 0.08]} />
          <meshBasicMaterial color="#3b637b" />
        </mesh>
      ))}
      <mesh position={[-0.18, 0.55, 0.53]} rotation={[1.25, 0, -0.14]}>
        <cylinderGeometry args={[0.9, 0.28, 0.25, 14]} />
        <meshBasicMaterial color="#e2d4b9" />
      </mesh>
    </group>
  );
}
