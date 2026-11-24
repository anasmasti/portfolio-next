"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Html,
  OrbitControls,
  Stars,
  Line,
  Float,
  useTexture,
} from "@react-three/drei";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { AdditiveBlending, Color, Mesh, Vector3 } from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import { StarLayer } from "./StarLayer";
import type { World } from "../../../lib/portfolio";
import { orbitLabel, satellites, type Destination } from "../../../lib/destinations";
type Props = {
  focus: World | null;
  onFocus: (world: World) => void;
  onOpen: (destination: Destination) => void;
  onReady: () => void;
  active: boolean;
  motion: boolean;
  destination: Destination | null;
};
const locations: Record<World, [number, number, number]> = {
  anas: [-4.7, 0, 1],
  muzvn00: [5.4, 0.5, -2.5],
};
const surfaceVertex = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vEye;
void main() {
  vUv = uv;
  vN = normalMatrix * normal;
  vec4 view = modelViewMatrix * vec4(position, 1.);
  vEye = -view.xyz;
  gl_Position = projectionMatrix * view;
}`;
const surfaceFragment = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vEye;
uniform sampler2D uSurface;
uniform vec3 uColor;
uniform float uIce;
void main() {
  vec3 normal = normalize(vN), eye = normalize(vEye);
  vec3 sun = normalize(vec3(-.72, .48, .67));
  float side = dot(normal, sun);
  float rim = pow(1. - max(dot(normal, eye), 0.), 3.);
  vec3 albedo = texture2D(uSurface, vUv).rgb;
  vec3 color = albedo * (.12 + .96 * max(side, 0.));
  float glint = pow(max(dot(normal, normalize(eye + sun)), 0.), 42.);
  color += vec3(.71,.94,1.) * glint * uIce * (.5 - .35 * albedo.r);
  color += uColor * rim * (.22 + .55 * smoothstep(-.42,.8,side));
  gl_FragColor = vec4(color, 1.);
}`;
const ringVertex = `
varying float vRadius;
void main(){
  vRadius = length(position.xy);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;
const ringFragment = `
varying float vRadius;
void main(){
  float grain = .5 + .5 * sin(vRadius * 72.) * (1. - smoothstep(.018,.075,fwidth(vRadius)));
  float gap = smoothstep(.012,.032,abs(vRadius - 2.27));
  float edge = smoothstep(1.9,1.99,vRadius) * (1. - smoothstep(2.54,2.65,vRadius));
  gl_FragColor = vec4(mix(vec3(.20,.28,.38),vec3(.65,.73,.81),grain), edge * gap * (.12 + .4 * grain));
}`;
const atmosphereFragment = `varying vec3 vN;varying vec3 vEye;uniform vec3 uColor;void main(){float f=pow(1.-max(dot(normalize(vN),normalize(vEye)),0.),4.);gl_FragColor=vec4(uColor,f*.33);}`;
const nebulaVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const nebulaFragment = `varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=(vUv-.5)*2.;float r=length(p);float a=atan(p.y,p.x);float n=noise(p*30.)*.5+noise(p*75.)*.25+noise(p*160.)*.125;
float spiral=pow(.5+.5*sin(a*4.-r*17.+n*3.),3.);float fade=pow(max(0.,1.-r),2.);float core=exp(-r*19.);float dust=spiral*fade*(.2+n)*.48;
vec3 cold=mix(vec3(.22,.31,.8),vec3(.64,.64,.9),n);vec3 warm=vec3(1.,.79,.52);vec3 col=cold*dust+warm*core*.9;
gl_FragColor=vec4(col,1.);}`;
function Planet({
  world,
  focus,
  onFocus,
}: Pick<Props, "focus" | "onFocus"> & { world: World }) {
  const mesh = useRef<Mesh>(null);
  const texture = useTexture(`/images/surface-${world}.webp`);
  const color = world === "anas" ? "#b487dc" : "#96adc2";
  const uniforms = useMemo(
    () => ({
      uColor: { value: new Color(color) },
      uSurface: { value: texture },
      uIce: { value: world === "muzvn00" ? 1 : 0 },
    }),
    [color, world, texture]
  );
  useFrame((_, delta) => {
    if (mesh.current) mesh.current.rotation.y += Math.min(delta, 0.05) * 0.035;
  });
  return (
    <group position={locations[world]}>
      <mesh
        ref={mesh}
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta <= 5) onFocus(world);
        }}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      >
        <sphereGeometry args={[1.45, 64, 48]} />
        <shaderMaterial
          vertexShader={surfaceVertex}
          fragmentShader={surfaceFragment}
          uniforms={uniforms}
        />
      </mesh>
      <mesh scale={1.035}>
        <sphereGeometry args={[1.45, 48, 32]} />
        <shaderMaterial
          vertexShader={surfaceVertex}
          fragmentShader={atmosphereFragment}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
      {world === "muzvn00" && (
        <mesh rotation={[-1.13, 0.2, 0.3]}>
          <ringGeometry args={[1.9, 2.65, 128]} />
          <shaderMaterial
            vertexShader={ringVertex}
            fragmentShader={ringFragment}
            transparent
            side={2}
            depthWrite={false}
          />
        </mesh>
      )}
      <Html center position={[0, -1.95, 0]} zIndexRange={[10, 0]}>
        <button
          onPointerDown={(event) => event.stopPropagation()}
          className={`world-beacon ${focus === world ? "is-selected" : ""}`}
          onClick={() => onFocus(world)}
          aria-label={`Select ${world === "anas" ? "Anas Masti" : "Muzvn00"} planet`}
          aria-pressed={focus === world}
        >
          <span>{orbitLabel[world]}</span>
          <strong>{world === "anas" ? "Anas Masti" : "Muzvn00"}</strong>
          {!focus && <i>Enter orbit ↗</i>}
        </button>
      </Html>
    </group>
  );
}
function Satellites({
  focus,
  onOpen,
}: {
  focus: World;
  onOpen: Props["onOpen"];
}) {
  const origin = locations[focus];
  return (
    <group position={origin}>
      <Line
        points={Array.from({ length: 129 }, (_, i) => {
          const t = (i / 128) * Math.PI * 2;
          return [Math.cos(t) * 3.25, Math.sin(t) * 0.9, Math.sin(t) * 2.5] as [
            number,
            number,
            number,
          ];
        })}
        color="#91c9e0"
        opacity={0.18}
        transparent
        lineWidth={0.7}
      />
      {satellites[focus].map(({ id, label, offset }, i) => (
        <group position={offset} key={id}>
          <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.35}>
            <mesh onClick={() => onOpen(id)} rotation={[0.6, 0.3, 0.4]}>
              <octahedronGeometry args={[0.17, 0]} />
              <meshBasicMaterial
                color={focus === "anas" ? "#c8c2ff" : "#8af3f3"}
              />
            </mesh>
          </Float>
          <Html center position={[0, -0.45, 0]} zIndexRange={[15, 0]}>
            <button className="satellite-beacon" onClick={() => onOpen(id)}>
              <span>0{i + 1}</span>
              {label}
              <b>↗</b>
            </button>
          </Html>
        </group>
      ))}
    </group>
  );
}
function CameraFlight({
  focus,
  controls,
  motion,
  scene,
}: {
  focus: World | null;
  controls: React.RefObject<Controls | null>;
  motion: boolean;
  scene: Destination | null;
}) {
  const { camera, size, invalidate } = useThree();
  const flying = useRef(true);
  const destination = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector3(), []);
  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const takeControl = () => {
      flying.current = false;
    };
    orbit.addEventListener("start", takeControl);
    return () => orbit.removeEventListener("start", takeControl);
  }, [controls]);
  useEffect(() => {
    const p = focus ? locations[focus] : [0, 0, 0];
    target.set(...(p as [number, number, number]));
    destination.set(
      p[0],
      p[1] + (focus ? 3.8 : 8),
      p[2] + (size.width < 700 ? (focus ? 22 : 42) : focus ? 11 : 24)
    );
    if (scene && focus) {
      const shift = scene === "contact" ? -2.4 : scene === "skills" ? 0 : 2.2;
      target.set(p[0] + (size.width < 700 ? 0 : shift), p[1], p[2]);
      destination.set(
        target.x,
        p[1] + 1.2,
        p[2] + (size.width < 700 ? 10 : 6.7)
      );
    }
    flying.current = true;
    if (!motion && controls.current) {
      camera.position.copy(destination);
      controls.current.target.copy(target);
      controls.current.update();
      flying.current = false;
    }
    invalidate();
  }, [
    focus,
    size.width,
    destination,
    target,
    motion,
    scene,
    camera,
    controls,
    invalidate,
  ]);
  useFrame((_, delta) => {
    if (!controls.current || !flying.current) return;
    const t = 1 - Math.exp(-Math.min(delta, 0.05) * 3);
    camera.position.lerp(destination, t);
    controls.current.target.lerp(target, t);
    controls.current.update();
    if (camera.position.distanceTo(destination) < 0.02) flying.current = false;
  });
  return null;
}
function Universe(props: Props) {
  const controls = useRef<Controls>(null);
  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    []
  );
  return (
    <>
      <group position={[0, -5, -8]} rotation={[0.16, 0, -0.23]} scale={3.4}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]}>
          <planeGeometry args={[21, 21]} />
          <shaderMaterial
            vertexShader={nebulaVertex}
            fragmentShader={nebulaFragment}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            side={2}
          />
        </mesh>
        <StarLayer mist />
        <StarLayer mist={false} />
      </group>
      <Stars
        radius={90}
        depth={70}
        count={3500}
        factor={3}
        saturation={0.2}
        fade
        speed={0.15}
      />
      <Planet world="anas" focus={props.focus} onFocus={props.onFocus} />
      <Planet world="muzvn00" focus={props.focus} onFocus={props.onFocus} />
      {props.focus && (
        <group visible={!props.destination}>
          <Satellites focus={props.focus} onOpen={props.onOpen} />
        </group>
      )}
      <OrbitControls
        ref={controls}
        enabled={!props.destination}
        enablePan={false}
        minDistance={5}
        maxDistance={55}
        enableDamping
        dampingFactor={0.07}
        rotateSpeed={0.45}
        zoomSpeed={0.65}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI * 0.8}
      />
      <CameraFlight
        focus={props.focus}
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
  return (
    <Canvas
      camera={{ position: [0, 8, 24], fov: 45, far: 250 }}
      dpr={[1, narrow ? 1.25 : 1.5]}
      frameloop={!props.active ? "never" : props.motion ? "always" : "demand"}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl }) => {
        gl.setClearColor("#02040b");
        gl.domElement.dataset.sceneReady = "true";
        props.onReady();
      }}
    >
      <Universe {...props} />
    </Canvas>
  );
}
