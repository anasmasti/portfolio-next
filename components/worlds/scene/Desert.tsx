import { Suspense, useEffect, useMemo } from "react";
import { asset } from "../../../lib/asset";
import { useFrame, useLoader } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, FileLoader, type Mesh } from "three";
import { lights } from "../core/air";
import { isWeak } from "../core/power";
import { rig } from "../core/rig";
import type { Secret } from "../model/secrets";
import { loadDunes } from "../model/terrain";
import Badges from "./Badges";
import Baked, { useModel } from "./Baked";
import Cat from "./Cat";
import Doorways from "./Doorways";
import { Garden, Knocker } from "./Hidden";
import { Dust, Flock, Fountain, Signal, Steps, Stream } from "./Life";
import Rugs from "./Rugs";
import Trinkets from "./Trinkets";

/** The sand itself takes the shadows of those who walk on it. */
function Dunes() {
  const data = useLoader(
    FileLoader,
    asset("/models/worlds/heights.bin"),
    (loader) => loader.setResponseType("arraybuffer")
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

export default function Desert({
  motion,
  found,
}: {
  motion: boolean;
  found: Secret[];
}) {
  const rest = isWeak();
  return (
    <>
      <Baked name="ground" ground />
      <Dunes />
      {/* After the dunes, which say how high the sand is under each post. */}
      <Badges world="anas" />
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
