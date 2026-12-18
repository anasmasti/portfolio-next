import { Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import {
  BufferAttribute,
  BufferGeometry,
  FileLoader,
  type DirectionalLight,
  type Mesh,
  type PointLight,
} from "three";
import type { World } from "../../lib/catalog/world";
import type { MediumPost } from "../../lib/feeds/medium";
import { air, lights, setAir } from "./air";
import Baked, { useModel } from "./Baked";
import Explorer, { type Near } from "./Explorer";
import { Dust, Flock, Fountain, Signal, Steps, Stream } from "./Life";
import Cat from "./Cat";
import Doorways from "./Doorways";
import Trinkets from "./Trinkets";
import { Guide, Visitor } from "./People";
import Flooded, { NightLights } from "./Muzvn00";
import { isWeak } from "./power";
import { rig } from "./rig";
import Room from "./Room";
import type { Exhibit } from "./rooms";
import Rugs from "./Rugs";
import { Garden, Knocker, Mask } from "./Hidden";
import type { Look } from "./look";
import type { Secret } from "./secrets";
import { Sky } from "./Sky";
import { heightAt, loadDunes } from "./terrain";
import { villages, type Spot } from "./villages";
import Warm from "./Warm";
import { Mouth } from "./Wormhole";

/** Lanterns close to the path. Two lamps light whoever passes them. */
const lanterns: Record<World, Spot[]> = {
  anas: [
    [3.6, -3.4],
    [-1.15, -10.7],
    [3.15, -10.7],
    [3, -36.6],
    [-1.8, -44],
    [-4.9, -41.7],
    [5.3, -63.3],
    [-6.2, -100.9],
    [2.9, -66.4],
    [-1.7, -76],
    [2.4, -94.3],
    [2.6, -118.2],
    [-12.4, -24.4],
    [-12.3, -19.2],
  ],
  muzvn00: [
    [4, -10.8],
    [-5.2, -13],
    [1, -19],
    [-6.2, -26.7],
    [4.3, -32.9],
    [7.4, -3.6],
    [4.6, -50.5],
  ],
};
const robes = ["#ffffff", "#ff9a7a", "#b9d6a0", "#c99be8", "#ffd58a"];

/** The sand itself takes the shadows of those who walk on it. */
function Dunes() {
  const data = useLoader(FileLoader, "/models/worlds/heights.bin", (loader) =>
    loader.setResponseType("arraybuffer")
  );
  useMemo(() => loadDunes(data as ArrayBuffer), [data]);
  const { scene } = useModel("ground");
  const { strip, depths } = useMemo(() => {
    let found: Mesh | undefined;
    scene.traverse((object) => {
      if ((object as Mesh).isMesh) found ??= object as Mesh;
    });
    // Only the strip around the visitor is drawn, so triangles lie in order.
    const { index, attributes } = found!.geometry;
    const { position } = attributes;
    const faces = index!.count / 3;
    const depth = Float32Array.from({ length: faces }, (_, i) =>
      position.getZ(index!.getX(i * 3))
    );
    const order = Uint32Array.from({ length: faces }, (_, i) => i).sort(
      (a, b) => depth[a] - depth[b]
    );
    const sorted = new Uint32Array(faces * 3);
    order.forEach((face, i) => {
      for (let k = 0; k < 3; k++) sorted[i * 3 + k] = index!.getX(face * 3 + k);
    });
    const strip = new BufferGeometry();
    strip.setAttribute("position", position);
    strip.setAttribute("normal", attributes.normal);
    strip.setIndex(new BufferAttribute(sorted, 1));
    return { strip, depths: depth.sort() };
  }, [scene]);
  useEffect(() => () => strip.dispose(), [strip]);
  useFrame(() => {
    /** The first triangle beyond a depth. */
    const first = (z: number) => {
      let low = 0;
      let high = depths.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (depths[middle] < z) low = middle + 1;
        else high = middle;
      }
      return low * 3;
    };
    const from = first(rig.player.z - 11);
    strip.setDrawRange(from, first(rig.player.z + 11) - from);
  });
  return (
    <mesh geometry={strip} receiveShadow renderOrder={2}>
      <shadowMaterial
        color="#2a0f3a"
        opacity={lights.anas.shadow}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-2}
        polygonOffsetUnits={-2}
      />
    </mesh>
  );
}

function Desert({ motion, found }: { motion: boolean; found: Secret[] }) {
  const rest = isWeak();
  return (
    <>
      <Baked name="ground" ground />
      <Dunes />
      <Baked name="far" />
      <Baked name="about" />
      <Baked name="doors" />
      <Baked name="tiles" tiles />
      <Suspense fallback={null}>
        <Baked name="wind" sway={motion} />
        <Baked name="projects" />
      </Suspense>
      <Suspense fallback={null}>
        <Baked name="souk" />
        <Baked name="skills" />
        <Baked name="writing" />
        <Baked name="contact" />
        <Doorways />
        <Cat world="anas" at={[-3.83, 0, -41.74]} facing={0.75} />
        <Garden taken={found.includes("sword")} />
        <Knocker opened={found.includes("box")} />
        <Trinkets world="anas" found={found} />
      </Suspense>
      <Rugs />
      <Fountain at={[5.2, 0, -19.5]} />
      <Flock at={[6, 17, -46]} count={rest ? 9 : 18} color="#e9ded6" />
      <Flock at={[-6, 12, -14]} count={5} color="#e9ded6" />
      <Flock
        at={[5.6, 9.3, -98.5]}
        count={rest ? 12 : 26}
        color="#fff3dc"
        pages
      />
      <Signal
        at={[4.9, 6.1, -123.6]}
        toward={[-0.52, 0.74, 0.42]}
        color="#ffb070"
      />
      <Stream from="#ff9a62" to="#69c9ff" />
      <Dust count={rest ? 260 : 800} color="#ffb98a" wind={[1.3, 0.06, 0.45]} />
      <Steps color="#c98a72" />
    </>
  );
}

/** Everything in one world: the valley, its people and the rooms they keep. */
export default function WorldScene({
  world,
  place,
  focus,
  found,
  look,
  posts,
  poster,
  sent,
  motion,
  onReady,
  onSettled,
  onNear,
  onTalk,
  onArea,
  onAim,
  onLeave,
  onRift,
  children,
}: {
  world: World;
  place: string | null;
  focus: Exhibit | null;
  found: Secret[];
  look: Look;
  posts: MediumPost[];
  /** What the television shows until somebody turns it on. */
  poster: string;
  /** How many letters have left the desk. */
  sent: number;
  motion: boolean;
  onReady: () => void;
  /** The room has drawn its first frames. */
  onSettled: () => void;
  onNear: (near: Near) => void;
  onTalk: (village: number) => void;
  onArea: (village: number) => void;
  onAim: (aimed: boolean) => void;
  onLeave: () => void;
  onRift: () => void;
  children?: ReactNode;
}) {
  const light = lights[world];
  const anas = world === "anas";
  const sun = useRef<DirectionalLight>(null);
  const lamp = useRef<PointLight>(null);
  const torch = useRef<PointLight>(null);
  const frames = useRef(0);
  const warm = useRef(false);
  useMemo(() => setAir(world), [world]);

  useFrame((state) => {
    const { player } = rig;
    const t = air.uTime.value;
    // Moving reflections, the way the channel's metal letters are lit.
    state.scene.environmentRotation.y = Math.sin(t * 0.35) * 0.45;
    const touch = air.uTouch.value;
    if (torch.current) {
      torch.current.position.set(touch.x, player.y + 1.1, touch.y);
      torch.current.intensity = touch.z * 7;
    }
    if (sun.current) {
      const { position, target } = sun.current;
      target.position.copy(player);
      position.copy(light.from).multiplyScalar(30).add(target.position);
      target.updateMatrixWorld();
    }
    if (lamp.current) {
      let best = 99;
      for (const [x, z] of lanterns[world]) {
        const away = Math.hypot(x - player.x, z - player.z);
        if (away >= best) continue;
        best = away;
        lamp.current.position.set(x, 0.55, z);
      }
      lamp.current.intensity =
        Math.max(0, 1 - best / 5) * (13 + Math.sin(t * 9) * 1.2);
    }
    if (warm.current && ++frames.current === 4) onReady();
  });

  return (
    <Warm filmed={!isWeak()} onWarm={() => (warm.current = true)}>
      <Explorer
        world={world}
        place={place}
        focus={focus}
        found={found}
        motion={motion}
        onNear={onNear}
        onTalk={onTalk}
        onArea={onArea}
        onLeave={onLeave}
        onRift={onRift}
      />
      <Sky world={world} />
      <Environment resolution={128} frames={1}>
        <Sky world={world} />
        {!anas && <NightLights />}
      </Environment>
      <pointLight
        ref={torch}
        color={anas ? "#ffb070" : "#58c8ff"}
        distance={9}
        decay={1.6}
      />
      {/* The valley stays loaded while somebody is indoors, only unseen. */}
      <group visible={!place}>
        <Mouth world={world} sky onAim={onAim} />
        <Mouth world={world} />
        <hemisphereLight args={[light.sky, light.bounce, light.fill]} />
        <directionalLight
          ref={sun}
          color={light.sun}
          intensity={light.power}
          castShadow
          shadow-mapSize={isWeak() ? [1024, 1024] : [2048, 2048]}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={9}
          shadow-camera-bottom={-9}
          shadow-camera-near={5}
          shadow-camera-far={60}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        />
        <pointLight ref={lamp} color="#ff8a3c" distance={8} decay={1.6} />
        {anas ? (
          <Desert motion={motion} found={found} />
        ) : (
          <>
            <Flooded motion={motion} />
            <Suspense fallback={null}>
              <Mask taken={found.includes("mask")} />
              <Trinkets world="muzvn00" found={found} />
            </Suspense>
          </>
        )}
        {villages[world].map(({ id, guide }, index) => (
          <Guide
            key={id}
            world={world}
            at={guide}
            height={heightAt(world, ...guide)}
            index={index}
            tint={anas && index ? robes[index] : undefined}
          />
        ))}
      </group>
      {place && (
        <Suspense fallback={null}>
          <Room
            key={place}
            id={place}
            open={focus?.id ?? null}
            posts={posts}
            poster={poster}
            sent={sent}
            cut={found.includes("stone")}
            onReady={onSettled}
          />
        </Suspense>
      )}
      <Visitor
        hidden={!!focus && focus.id !== "look"}
        found={found}
        look={look}
      />
      {children}
    </Warm>
  );
}
