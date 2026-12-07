import { useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, Line, useTexture } from "@react-three/drei";
import { Color, AdditiveBlending, type Group, type Vector3 } from "three";
import { OrbitalMoon } from "./OrbitalMoon";
import { worldLight, locations, planetRadius } from "./galaxy-layout";
import type { makeOrbits } from "./moon-orbits";
import type { UniverseProps as Props } from "./scene-types";
import type { World } from "../../lib/catalog/world";
import type { Destination } from "../../lib/destinations";
import SatelliteBeacon from "./SatelliteBeacon";
import OrbitRelay from "./OrbitRelay";
const moonMaps: Record<World, Record<string, string>> = {
  anas: {
    projects: "/images/moon-projects.webp",
    skills: "/images/moon-skills.webp",
    contact: "/images/moon-contact.webp",
    writing: "/images/moon-writing.webp",
  },
  muzvn00: {
    contact: "/images/moon-icy-contact.webp",
    youtube: "/images/moon-youtube.webp",
  },
};
// Skills stays neutral grey to match the surface you land on.
const moonTints: Record<World, Record<string, string>> = {
  anas: {
    projects: "#fdeedb",
    skills: "#ffffff",
    contact: "#ddf3f6",
    writing: "#f8e2e8",
  },
  muzvn00: { contact: "#e3f2ff", youtube: "#e5e2ff" },
};
const trailColors = Array.from({ length: 33 }, (_, i) =>
  new Color().setScalar((i / 32) ** 1.6)
);
export default function Satellites({
  aperture,
  world,
  bodies,
  scene,
  relayPreview,
  relayDockActive,
  moving,
  onOpen,
}: {
  world: World;
  bodies: ReturnType<typeof makeOrbits>;
  aperture: Vector3 | null;
  scene: Props["destination"];
  relayPreview: RefObject<Group | null>;
  relayDockActive: boolean;
  moving: boolean;
  onOpen: Props["onOpen"];
}) {
  const tiles = useTexture(moonMaps[world]);
  const [hovered, setHovered] = useState<Destination | null>(null);
  const [keyboard, setKeyboard] = useState<Destination | null>(null);
  useFrame((_, delta) => {
    if (moving)
      bodies.forEach((body) => {
        if (hovered !== body.id) body.advance(Math.min(delta, 0.16));
      });
  }, -1);
  return (
    <group position={locations[world]}>
      {bodies.map(({ id, label, radius, group, surface, track, trail }) => (
        <group key={id}>
          {!scene && (hovered === id || keyboard === id) && (
            <primitive object={trail}>
              <Line
                points={track}
                vertexColors={trailColors}
                color={worldLight[world]}
                transparent
                opacity={0.28}
                depthWrite={false}
                blending={AdditiveBlending}
                lineWidth={1}
              />
            </primitive>
          )}
          <primitive object={group}>
            <primitive object={surface}>
              <OrbitalMoon
                tile={tiles[id]}
                tint={moonTints[world][id]}
                radius={radius}
                aperture={id === "skills" ? aperture : null}
                parent={locations[world]}
                planetColor={worldLight[world]}
                parentRadius={planetRadius}
                low
              />
            </primitive>
            {id === "contact" && (
              <OrbitRelay
                previewRef={relayPreview}
                visible={!relayDockActive}
              />
            )}
            <Html center zIndexRange={[15, 0]} wrapperClass="orbital-beacon">
              <div
                onPointerEnter={() => {
                  setHovered(id);
                }}
                onPointerLeave={() => {
                  setHovered(null);
                }}
                onFocus={() => setKeyboard(id)}
                onBlur={() => {
                  setKeyboard(null);
                }}
              >
                <SatelliteBeacon
                  modeled
                  id={id}
                  label={label}
                  onOpen={(dest) => {
                    setHovered(null);
                    setKeyboard(null);
                    onOpen(dest);
                  }}
                />
              </div>
            </Html>
          </primitive>
        </group>
      ))}
    </group>
  );
}
