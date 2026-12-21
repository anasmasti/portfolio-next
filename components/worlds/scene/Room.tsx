import { Suspense, use, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type DirectionalLight,
  type Group,
  type Material,
  type PointLight,
} from "three";
import { capabilities } from "../../../lib/catalog/skills";
import type { MediumPost } from "../../../lib/feeds/medium";
import { chestKind } from "../../skills/chest-kinds";
import { loadEquipment } from "../../skills/expedition-model";
import type { SkillId } from "../../skills/useExpedition";
import Baked from "./Baked";
import { Screen } from "./Flooded";
import { Books, Gallery, Plaques } from "./Pictures";
import { allQueued } from "../core/pack";
import { rig } from "../core/rig";
import { GreatStone } from "./Hidden";
import { chests, desk, rooms, television } from "../model/rooms";

const easeOutBack = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const unit = (t: number, from: number, to: number) =>
  MathUtils.clamp((t - from) / (to - from), 0, 1);

/** One colour, the rose clay of the town's walls, from deep to light. */
const paints: Record<SkillId, string> = {
  frontend: "#7a3524",
  backend: "#8a3d29",
  mobile: "#9a4630",
  tools: "#a95238",
  quality: "#b65f43",
  design: "#c26e51",
  ai: "#cc7e61",
};
const brass = "#c99a5b";
const glow = "#ffb45e";
/** What the moon's materials become down here: wood, brass and clay colours. */
function dye(name: string, paint: string) {
  if (/^Wood inside/.test(name)) return "#6b3a1d";
  if (/^Wood/.test(name)) return paint;
  if (/^Metal (night|iron)|graphite|elastomer/.test(name)) return "#5a3320";
  if (/^Metal|titanium|contacts/.test(name)) return brass;
  if (/^Gem|enamel/.test(name)) return paint;
  if (/^Phosphor/.test(name)) return glow;
  if (/glass/.test(name)) return "#3b1a12";
  if (/^Bone/.test(name)) return "#ead9b8";
}
/** Keeps the light and dark of a drawn texture and gives it another colour. */
function redye(material: MeshStandardMaterial, to: string) {
  if (!material.map) return void material.color.set(to);
  const uDye = { value: new Color(to) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDye = uDye;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uDye;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
  float tone = sqrt(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
  diffuseColor.rgb = uDye * (.35 + 1.3 * tone);`
      );
  };
  material.customProgramCacheKey = () => "redyed";
}

/** One chest of the moon expedition, brought indoors. */
function Chest({ index, open }: { index: number; open: boolean }) {
  const asset = use(loadEquipment());
  const { id, at, yaw } = chests[index];
  const skill = id as SkillId;
  const body = useRef<Group>(null);
  const lamp = useRef<PointLight>(null);
  const progress = useRef(0);
  const { parts, materials } = useMemo(() => {
    const painted = new Map<Material, MeshStandardMaterial>();
    const paint = (material: Material) => {
      if (!(material instanceof MeshStandardMaterial)) return material;
      if (!painted.has(material)) {
        const own = material.clone();
        own.envMapIntensity = own.name.startsWith("Metal") ? 1.1 : 0.4;
        if (own.name.startsWith("Chest glow")) {
          own.map = null;
          own.color.set("#1d0f08");
          own.emissive.set(glow);
        } else {
          const to = dye(own.name, paints[skill]);
          if (to) redye(own, to);
          own.emissive.set(to ?? "#000000");
          own.emissiveIntensity = 0.06;
        }
        painted.set(material, own);
      }
      return painted.get(material)!;
    };
    const kind = chestKind[skill];
    const parts = [
      `Chassis_${kind}`,
      `HingedLid_${kind}`,
      `Payload_${skill}`,
    ].map((name) => {
      const part = asset.getObjectByName(name)!.clone(true);
      part.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        object.material = Array.isArray(object.material)
          ? object.material.map(paint)
          : paint(object.material);
        object.castShadow = object.receiveShadow = true;
      });
      part.userData.rest = part.position.y;
      return part;
    });
    return { parts, materials: [...painted.values()] };
  }, [asset, skill]);
  useEffect(
    () => () => materials.forEach((material) => material.dispose()),
    [materials]
  );
  useFrame(({ clock }, rawDelta) => {
    if (!body.current) return;
    const delta = Math.min(rawDelta, 0.05);
    progress.current = MathUtils.clamp(
      progress.current + (open ? delta / 1.25 : -delta / 0.7),
      0,
      1
    );
    const p = progress.current;
    // It rattles and squashes before the lid bursts open.
    const shake = open && p < 0.22 ? Math.sin((Math.PI * p) / 0.22) : 0;
    body.current.rotation.z = 0.05 * shake * Math.sin(p * 120);
    body.current.scale.set(
      1 + 0.04 * shake,
      1 - 0.07 * shake,
      1 + 0.04 * shake
    );
    const [, lid, payload] = parts;
    const rise = unit(p, 0.32, 0.6);
    lid.rotation.x =
      -1.9 *
      (open
        ? easeOutBack(unit(p, 0.2, 0.4))
        : MathUtils.smootherstep(p, 0.1, 1));
    payload.position.y =
      payload.userData.rest +
      0.42 * (open ? easeOutBack(rise) : rise) +
      0.025 * rise * Math.sin(clock.elapsedTime * 1.7);
    payload.rotation.y =
      rise * Math.sin(clock.elapsedTime * 0.6) * 0.35 +
      (open ? 2 * Math.PI * (1 - rise) ** 3 : 0);
    if (lamp.current) lamp.current.intensity = 7 * rise;
    for (const material of materials)
      if (material.name.startsWith("Chest glow"))
        material.emissiveIntensity = 1.4 * rise;
  });
  return (
    <group position={[at[0], 0.42, at[2]]} rotation={[0, yaw, 0]} scale={1.12}>
      <group ref={body}>
        {parts.map((part) => (
          <primitive key={part.name} object={part} />
        ))}
      </group>
      <pointLight
        ref={lamp}
        position={[0, 1, 0.35]}
        color={glow}
        distance={4}
        decay={1.7}
      />
    </group>
  );
}

const roof = new Vector3(0, 8.5, -5);
/** The letter, once it is on its way: folded, lifted and gone through the roof. */
function Letter({ sent }: { sent: number }) {
  const group = useRef<Group>(null);
  const trail = useRef<Mesh>(null);
  const flight = useRef({ sent, age: 9 });
  useFrame((_, delta) => {
    if (!group.current || !trail.current) return;
    const state = flight.current;
    if (state.sent !== sent) Object.assign(state, { sent, age: 0 });
    state.age += Math.min(delta, 0.05);
    const t = state.age / 3.2;
    group.current.visible = t < 1;
    if (t >= 1) return;
    const lift = MathUtils.smootherstep(t, 0.12, 1) ** 1.5;
    const [x, y, z] = desk.at;
    const turn = t * 7;
    group.current.position.set(
      x + Math.sin(turn) * 0.9 * Math.sin(Math.PI * lift),
      y +
        0.15 +
        (roof.y - y) * lift +
        Math.sin(Math.min(1, t * 8) * Math.PI) * 0.1,
      z + (roof.z - z) * lift + Math.cos(turn) * 0.5 * Math.sin(Math.PI * lift)
    );
    group.current.rotation.set(
      -0.9 + lift * 0.9,
      turn,
      Math.sin(t * 15) * 0.25
    );
    trail.current.scale.setScalar(1 + lift * 1.5);
  });
  return (
    <group ref={group} visible={false}>
      <mesh>
        <boxGeometry args={[0.44, 0.28, 0.012]} />
        <meshStandardMaterial
          color="#f3e4c4"
          emissive="#ffd9a0"
          emissiveIntensity={0.7}
        />
      </mesh>
      <mesh position={[0, 0, 0.012]}>
        <circleGeometry args={[0.035, 20]} />
        <meshStandardMaterial color="#a3210f" />
      </mesh>
      <mesh ref={trail}>
        <sphereGeometry args={[0.3, 16, 12]} />
        <meshBasicMaterial
          color="#ff9a4a"
          transparent
          opacity={0.14}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
      <pointLight color="#ffc48a" intensity={5} distance={5} />
    </group>
  );
}

/** The inside of one building. The door is at the origin. */
export default function Room({
  id,
  open,
  posts,
  poster,
  sent,
  cut,
  onReady,
}: {
  id: string;
  /** The exhibit in use. */
  open: string | null;
  posts: MediumPost[];
  poster: string;
  sent: number;
  /** Whether the stone in the hidden hall is already in two. */
  cut: boolean;
  onReady: () => void;
}) {
  const room = rooms[id];
  const frames = useRef(-1);
  const sun = useRef<DirectionalLight>(null);
  useEffect(() => {
    // The walls go to the graphics card first, the frames count after that.
    void allQueued().then(() => (frames.current = 0));
  }, []);
  useFrame(() => {
    if (sun.current) {
      const { player } = rig;
      sun.current.position.set(player.x + 1.2, 8, player.z + 1.6);
      sun.current.target.position.copy(player);
      sun.current.target.updateMatrixWorld();
    }
    if (frames.current >= 0 && ++frames.current === 3) onReady();
  });
  const dim = id === "gameplay";
  return (
    <>
      <Baked name={`room-${id}`} />
      <hemisphereLight args={[room.light, room.shade, dim ? 1.1 : 2.1]} />
      <directionalLight
        ref={sun}
        color={room.light}
        intensity={dim ? 1.2 : 2.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-camera-near={1}
        shadow-camera-far={14}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, dim ? 0.055 : 0.035, -7]}
        receiveShadow
      >
        <planeGeometry args={[20, 20]} />
        <shadowMaterial color="#1a0a08" opacity={0.42} depthWrite={false} />
      </mesh>
      {id === "about" && <Plaques />}
      {id === "projects" && <Gallery />}
      {id === "writing" && <Books posts={posts} />}
      {id === "skills" && (
        <Suspense fallback={null}>
          {capabilities.map((skill, index) => (
            <Chest key={skill.id} index={index} open={open === skill.id} />
          ))}
        </Suspense>
      )}
      {id === "contact" && <Letter sent={sent} />}
      {id === "dojo" && <GreatStone cut={cut} />}
      {id === "gameplay" && (
        <Screen image={poster} at={[...television.at]} width={3.54} yaw={0} />
      )}
    </>
  );
}
