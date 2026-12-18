import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
} from "react";
import { Canvas } from "@react-three/fiber";
import { AgXToneMapping, ShaderChunk } from "three";
import type { World } from "../../lib/catalog/world";
import { preloadWorld } from "./Baked";
import BlackHoles from "./BlackHoles";
import Film from "./Film";
import { isWeak } from "./power";
import Pulse from "./Pulse";
import { Tunnel, type End } from "./Wormhole";
import WorldScene from "./WorldScene";

export type Stage = "gate" | World;

// One pixel that is not a number would spread through the glare and turn the
// whole picture black, so no material here may write one.
const guard = "\ngl_FragColor = clamp(gl_FragColor, 0., 64.);";
if (!ShaderChunk.tonemapping_fragment.endsWith(guard))
  ShaderChunk.tonemapping_fragment += guard;

export default function WorldsCanvas({
  stage,
  from,
  to,
  active,
  aim,
  ...world
}: {
  stage: Stage;
  /** Both ends of the wormhole being travelled. */
  from: End;
  to: End;
  active: boolean;
  aim: World | null;
} & Omit<ComponentProps<typeof WorldScene>, "world" | "children">) {
  // Lowered step by step on machines that cannot hold the frame rate.
  // Each place costs something else, so each keeps its own.
  const [lowered, setLowered] = useState<Partial<Record<Stage, number>>>({});
  const quality = lowered[stage] ?? 1;
  const [lives, setLives] = useState(0);
  const revive = useCallback(() => setLives((count) => count + 1), []);
  useEffect(() => {
    if (aim) preloadWorld(aim);
  }, [aim]);
  const weak = isWeak();
  // A large sharp screen has more pixels than anybody can see in motion.
  const room = Math.sqrt(4.5e6 / (window.innerWidth * window.innerHeight));
  // The gate lowers its own picture and leaves the canvas alone.
  const dpr =
    stage === "gate"
      ? Math.min(window.devicePixelRatio, weak ? 1 : 1.5)
      : Math.min(window.devicePixelRatio, weak ? 1 : 1.75, room) * quality;
  return (
    <Canvas
      key={lives}
      dpr={dpr}
      shadows="percentage"
      frameloop="never"
      camera={{ near: 0.1, far: 400, fov: 40 }}
      onCreated={({ gl }) => {
        // Asking whether a shader compiled makes the page wait for it.
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
      }}
      gl={{
        toneMapping: AgXToneMapping,
        toneMappingExposure: 0.82,
        powerPreference: "high-performance",
        // The film smooths its own edges, so only the light version needs this.
        antialias: weak,
      }}
    >
      <Pulse
        active={active}
        onLost={revive}
        onLate={(fps) =>
          setLowered((old) => ({
            ...old,
            [stage]: Math.max(
              // Below 50 sharpness no longer matters, above it it does.
              fps < 50 ? 0.45 : 0.65,
              (old[stage] ?? 1) * (fps < 50 ? 0.75 : 0.87)
            ),
          }))
        }
      />
      <Suspense fallback={null}>
        {stage === "gate" ? (
          <BlackHoles
            quality={quality}
            still={!world.motion}
            onReady={world.onReady}
          />
        ) : (
          <WorldScene key={stage} world={stage} {...world}>
            {!weak && <Film />}
          </WorldScene>
        )}
      </Suspense>
      <Tunnel from={from} to={to} />
    </Canvas>
  );
}
