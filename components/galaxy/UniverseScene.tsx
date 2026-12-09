"use client";
import { Canvas, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  PerformanceMonitor,
  useTexture,
} from "@react-three/drei";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  useSyncExternalStore,
} from "react";
import type { OrbitControls as Controls } from "three-stdlib";
import type { Group } from "three";
import CameraFlight from "./CameraFlight";
import Planet from "./Planet";
import Satellites from "./Satellites";
import GalaxyBackdrop from "./GalaxyBackdrop";
import { locations, landingNormal } from "./galaxy-layout";
import { makeOrbits } from "./moon-orbits";
import { createMoonApproach } from "./moon-approach";
import type { UniverseProps as Props } from "./scene-types";
import { isLimitedDevice } from "./device-performance";
const ExpeditionScene = lazy(() =>
  import("../skills/ExpeditionScene").then((m) => ({
    default: m.ExpeditionScene,
  }))
);
const RelayScene = lazy(() =>
  import("../contact/RelayScene").then((m) => ({ default: m.RelayScene }))
);
const galaxyFov = 45;
const activeRenderMs = 4000;
const ambientFrameMs = 1000 / 24;
const galaxyTextures = {
  anas: "/images/surface-anas.webp",
  muzvn00: "/images/surface-muzvn00.webp",
  nebula: "/images/galaxy-nebula.webp",
};
function AmbientFrames({ low }: { low: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const timer = window.setInterval(
      () => invalidate(),
      low ? 100 : ambientFrameMs
    );
    return () => window.clearInterval(timer);
  }, [invalidate, low]);
  return null;
}

function Universe({
  lowDetail,
  animate,
  requestFullRate,
  ...props
}: Props & {
  lowDetail: boolean;
  animate: boolean;
  requestFullRate: () => void;
}) {
  const controls = useRef<Controls>(null);
  const relayPreview = useRef<Group>(null);
  const hideRelayPreview = useCallback(() => {
    const preview = relayPreview.current;
    if (preview) preview.visible = false;
    return () => {
      if (preview) preview.visible = true;
    };
  }, []);
  const restoredWorld = useRef<Props["focus"]>(null);
  const consumeReturn = useCallback(() => {
    const world = restoredWorld.current;
    restoredWorld.current = null;
    return world;
  }, []);
  const canvas = useThree((state) => state.gl.domElement);
  const flightLayer = useMemo(
    () => canvas.closest<HTMLElement>(".flight-layer"),
    [canvas]
  );
  const reportReturn = useCallback(
    (remaining: number) => {
      const t = Math.min(1, Math.max(0, 1 - remaining / 0.27));
      flightLayer?.style.setProperty(
        "--orbit-reveal",
        String(t * t * (3 - 2 * t))
      );
      if (remaining === 0 && props.focus) {
        restoredWorld.current = props.focus;
        if (props.direct)
          controls.current?.target.set(...locations[props.focus]);
      }
    },
    [flightLayer, props.focus, props.direct]
  );
  useEffect(() => {
    if (!props.returning) flightLayer?.style.removeProperty("--orbit-reveal");
  }, [flightLayer, props.returning]);
  const sizeNarrow = useThree((s) => s.size.width < 680);
  const onMoon = props.destination === "skills" && !!props.expedition;
  const onRelay = props.destination === "contact" && !!props.relay;
  const owner = props.focus ?? "anas";
  const moonApproach = useMemo(
    () => (props.focus && props.destination ? createMoonApproach() : undefined),
    [props.destination, props.focus]
  );
  const orbits = useMemo(
    () => ({ anas: makeOrbits("anas"), muzvn00: makeOrbits("muzvn00") }),
    []
  );
  const moonCenter = orbits.anas.find((body) => body.id === "skills")!.center;
  const surfaceReady =
    onMoon &&
    (props.expedition?.status === "approaching" ||
      props.expedition?.status === "landed");
  const aperture = useMemo(
    () => (surfaceReady ? landingNormal(moonCenter, locations.anas) : null),
    [surfaceReady, moonCenter]
  );
  const contactCenter = orbits[owner].find(
    (body) => body.id === "contact"
  )!.center;
  const { anas, muzvn00, nebula } = useTexture(galaxyTextures);
  useEffect(() => {
    requestFullRate();
  }, [requestFullRate]);
  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    []
  );
  return (
    <>
      <GalaxyBackdrop nebula={nebula} lowDetail={lowDetail} animate={animate} />
      <Planet
        world="anas"
        texture={anas}
        focus={props.focus}
        onFocus={props.onFocus}
        lowDetail={lowDetail}
        animate={animate}
      />
      <Planet
        world="muzvn00"
        texture={muzvn00}
        focus={props.focus}
        onFocus={props.onFocus}
        lowDetail={lowDetail}
        animate={animate}
      />
      <Suspense fallback={null}>
        {onMoon && props.expedition && moonApproach && (
          <ExpeditionScene
            expedition={props.expedition}
            center={moonCenter}
            parent={locations.anas}
            direct={!!props.direct}
            approachCamera={moonApproach}
            reportReturn={reportReturn}
            returning={props.returning}
            low={lowDetail || sizeNarrow}
            motion={props.motion}
          />
        )}
        {onRelay && props.relay && moonApproach && (
          <RelayScene
            key={`relay-${owner}`}
            world={owner}
            center={contactCenter}
            parent={locations[owner]}
            relay={props.relay}
            hidePreview={hideRelayPreview}
            direct={!!props.direct}
            approachCamera={moonApproach}
            reportReturn={reportReturn}
            returning={!!props.returning}
            motion={props.motion}
            low={lowDetail || sizeNarrow}
          />
        )}
      </Suspense>
      <Suspense fallback={null}>
        {props.focus && (
          <Satellites
            aperture={aperture}
            key={`satellites-${props.focus}`}
            world={props.focus}
            bodies={orbits[props.focus]}
            scene={props.destination}
            relayPreview={relayPreview}
            relayDockActive={
              onRelay &&
              (props.relay?.flight?.phase === "approaching" ||
                props.relay?.flight?.phase === "docked")
            }
            moving={props.active && props.motion && !props.destination}
            motion={props.active && props.motion}
            onOpen={props.onOpen}
          />
        )}
      </Suspense>
      <OrbitControls
        ref={controls}
        onStart={requestFullRate}
        enabled={!props.destination}
        enablePan={false}
        minDistance={
          props.destination === "skills" ||
          props.destination === "projects" ||
          props.destination === "about"
            ? 0.5
            : 5
        }
        maxDistance={55}
        enableDamping
        dampingFactor={0.07}
        rotateSpeed={0.45}
        zoomSpeed={0.65}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI * 0.8}
      />
      <CameraFlight
        consumeReturn={consumeReturn}
        closeUpMoon={
          orbits.anas.find(
            (body) =>
              body.id === (props.destination === "about" ? "about" : "projects")
          )!.center
        }
        focus={props.focus}
        moonApproach={moonApproach}
        approachCenter={
          props.direct || props.returning
            ? undefined
            : onMoon
              ? moonCenter
              : onRelay
                ? contactCenter
                : undefined
        }
        controls={controls}
        motion={props.motion}
        scene={props.destination}
      />
    </>
  );
}
const narrowViewport = "(max-width: 700px)";
function subscribeToViewport(notify: () => void) {
  const query = window.matchMedia(narrowViewport);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

export default function UniverseScene(props: Props) {
  const narrow = useSyncExternalStore(
    subscribeToViewport,
    () => window.matchMedia(narrowViewport).matches,
    () => false
  );
  const [limitedDevice] = useState(isLimitedDevice);
  const [slowRendering, setSlowRendering] = useState(false);
  const [recentActivity, setRecentActivity] = useState(false);
  const activityTimer = useRef<number | undefined>(undefined);
  const lowDetail = limitedDevice || slowRendering;
  const animate =
    props.active && props.motion && !props.destination && !lowDetail;
  const fullRate = animate && recentActivity;
  const requestFullRate = useCallback(() => {
    setRecentActivity(true);
    window.clearTimeout(activityTimer.current);
    activityTimer.current = window.setTimeout(
      () => setRecentActivity(false),
      activeRenderMs
    );
  }, []);
  useEffect(() => () => window.clearTimeout(activityTimer.current), []);

  return (
    <Canvas
      data-scene-quality={lowDetail ? "low" : "full"}
      resize={{ offsetSize: true }}
      style={{ overflow: "clip" }}
      camera={{ position: [0, 8, 24], fov: galaxyFov, far: 250 }}
      dpr={lowDetail ? 1 : [1, narrow ? 1.25 : 1.5]}
      frameloop={!props.active ? "never" : fullRate ? "always" : "demand"}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: limitedDevice ? "low-power" : "default",
      }}
      onCreated={({ gl }) => {
        gl.setClearColor("#02040b");
        gl.domElement.dataset.sceneReady = "true";
        props.onReady();
      }}
    >
      {fullRate && (
        <PerformanceMonitor
          iterations={6}
          ms={300}
          onDecline={() => setSlowRendering(true)}
        />
      )}
      {props.active &&
        props.motion &&
        !props.destination &&
        !fullRate &&
        (!lowDetail || !!props.focus) && <AmbientFrames low={lowDetail} />}
      <Universe
        {...props}
        lowDetail={lowDetail}
        animate={animate}
        requestFullRate={requestFullRate}
      />
    </Canvas>
  );
}
