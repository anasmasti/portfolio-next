import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import {
  AdditiveBlending,
  BackSide,
  Euler,
  ExtrudeGeometry,
  Path,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector3,
  type Group,
  type Mesh,
  type Texture,
} from "three";

const latitude = (33.57 * Math.PI) / 180;
const longitude = (-7.59 * Math.PI) / 180;
// Casablanca on three's sphere, as its equirectangular texture maps it.
const casablanca = new Vector3(
  Math.cos(latitude) * Math.cos(longitude),
  Math.sin(latitude),
  -Math.cos(latitude) * Math.sin(longitude)
);
const facingOut = new Quaternion().setFromUnitVectors(
  new Vector3(0, 0, 1),
  casablanca
);
const orbitTilt = new Euler(0.38, 0, 0.3);
const orbiters = [
  { name: "Angular contributor", angle: 1.15, tone: "#f0528c" },
  { name: "Muzvn00", angle: 3, tone: "#90cfdf" },
];

const vertexShader = `varying vec3 vNormal; varying vec2 vUv;
void main() { vUv = uv; vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// Lit from the upper left of the screen whichever way the globe is turned.
const surfaceShader = `uniform sampler2D map; varying vec3 vNormal; varying vec2 vUv;
void main() {
  float light = .38 + .82 * max(dot(vNormal, normalize(vec3(-.5, .45, .74))), 0.);
  float rim = pow(1. - max(vNormal.z, 0.), 3.);
  gl_FragColor = vec4(texture2D(map, vUv).rgb * light + vec3(.59, .49, 1.) * rim * .8, 1.);
}`;
const airShader = `varying vec3 vNormal;
void main() { gl_FragColor = vec4(.55, .46, 1., 1.) * smoothstep(0., .42, -vNormal.z) * .6; }`;

function shield() {
  const shape = new Shape();
  [
    [0, 1],
    [0.9, 0.66],
    [0.76, -0.55],
    [0, -1],
    [-0.76, -0.55],
    [-0.9, 0.66],
  ].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 2,
  });
  geometry.center();
  return geometry;
}

// The "A" on the face of the shield.
function letter() {
  const shape = new Shape();
  [
    [0, 0.64],
    [0.5, -0.54],
    [0.25, -0.54],
    [0.15, -0.27],
    [-0.15, -0.27],
    [-0.25, -0.54],
    [-0.5, -0.54],
  ].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const counter = new Path();
  counter.moveTo(0, 0.24);
  counter.lineTo(-0.08, -0.05);
  counter.lineTo(0.08, -0.05);
  shape.holes.push(counter);
  return new ShapeGeometry(shape);
}

/** The About moon is home: a small Earth that turns to Casablanca when visited. */
export default function HomeGlobe({
  map,
  radius,
  open,
  motion,
}: {
  map: Texture;
  radius: number;
  open: boolean;
  motion: boolean;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const narrow = useThree((s) => s.size.width < 700);
  const body = useRef<Group>(null),
    earth = useRef<Group>(null),
    ring = useRef<Group>(null),
    pulse = useRef<Mesh>(null),
    moons = useRef<(Group | null)[]>([]),
    tags = useRef<(HTMLSpanElement | null)[]>([]);
  const state = useRef({ open: false, idle: 0, turn: 0, age: 0 });
  const uniforms = useMemo(() => ({ map: { value: map } }), [map]);
  const badge = useMemo(() => shield(), []);
  const initial = useMemo(() => letter(), []);
  useEffect(
    () => () => {
      badge.dispose();
      initial.dispose();
    },
    [badge, initial]
  );
  const track = useMemo(
    () =>
      Array.from({ length: 97 }, (_, i): [number, number, number] => {
        const a = (i / 96) * Math.PI * 2;
        return [Math.cos(a), 0, Math.sin(a)];
      }),
    []
  );
  const clockText = open
    ? new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Casablanca",
      }).format(new Date())
    : "";
  // The galaxy renders on demand while a destination is open.
  useEffect(() => {
    invalidate();
    if (!open || !motion) return;
    const timer = window.setInterval(() => invalidate(), 33);
    return () => window.clearInterval(timer);
  }, [open, motion, invalidate]);
  const work = useMemo(
    () => ({
      position: new Vector3(),
      view: new Quaternion(),
      facing: new Quaternion(),
      step: new Quaternion(),
    }),
    []
  );

  useFrame(({ camera }, delta) => {
    const s = state.current,
      dt = Math.min(delta, 0.08),
      ease = motion ? 1 - Math.exp(-dt * 4) : 1;
    if (!body.current || !earth.current) return;
    if (s.open !== open) {
      s.open = open;
      s.turn = open && motion ? 2.8 : 0;
      s.age = 0;
    }
    const size = open ? (narrow ? 1.08 : 1.55) : 1;
    body.current.scale.setScalar(
      body.current.scale.x + (size - body.current.scale.x) * ease
    );
    if (!open) {
      if (motion) s.idle += dt * 0.12;
      earth.current.rotation.set(0.25, s.idle, 0);
      return;
    }
    s.turn *= motion ? Math.exp(-dt * 1.5) : 0;
    if (motion) s.age += dt;
    // Turn the frame toward the camera, then Casablanca to the front of it.
    body.current.getWorldPosition(work.position);
    work.position.subVectors(camera.position, work.position).normalize();
    work.view.setFromEuler(
      new Euler(
        -Math.asin(work.position.y),
        Math.atan2(work.position.x, work.position.z),
        0,
        "YXZ"
      )
    );
    work.facing
      .copy(work.view)
      .multiply(work.step.setFromAxisAngle(new Vector3(1, 0, 0), latitude))
      .multiply(
        work.step.setFromAxisAngle(
          new Vector3(0, 1, 0),
          -Math.PI / 2 - longitude + s.turn
        )
      );
    earth.current.quaternion.slerp(work.facing, ease);
    ring.current?.quaternion.copy(work.view);
    pulse.current?.scale.setScalar(
      motion ? 1 + ((s.age * 0.7) % 1) * 1.4 : 1.6
    );
    orbiters.forEach(({ angle }, i) => {
      const moon = moons.current[i];
      if (!moon) return;
      const a = angle - s.age * 0.07,
        reach = narrow ? 1.28 : 1.42;
      moon.position
        .set(Math.cos(a), 0, Math.sin(a))
        .multiplyScalar(radius * reach);
      moon.rotation.y = Math.sin(s.age * 0.8 + i) * 0.5;
      // Dim the name while its moon passes behind the globe.
      work.position.copy(moon.position).applyEuler(orbitTilt);
      const behind =
        work.position.z < 0 &&
        Math.hypot(work.position.x, work.position.y) < radius * 1.05;
      const tag = tags.current[i];
      if (tag) tag.style.opacity = behind ? "0" : "1";
    });
  });

  return (
    <group ref={body}>
      <group ref={earth}>
        <mesh>
          <sphereGeometry args={[radius, 64, 48]} />
          <shaderMaterial
            uniforms={uniforms}
            vertexShader={vertexShader}
            fragmentShader={surfaceShader}
          />
        </mesh>
        {open && (
          <group
            position={casablanca.clone().multiplyScalar(radius * 1.006)}
            quaternion={facingOut}
          >
            <mesh>
              <circleGeometry args={[radius * 0.028, 24]} />
              <meshBasicMaterial color="#ffe3b8" toneMapped={false} />
            </mesh>
            <mesh ref={pulse}>
              <ringGeometry args={[radius * 0.052, radius * 0.064, 40]} />
              <meshBasicMaterial
                color="#f5d4a3"
                transparent
                opacity={0.7}
                toneMapped={false}
              />
            </mesh>
            <Html zIndexRange={[15, 0]} wrapperClass="globe-label">
              <span className="globe-home">
                Casablanca <time>{clockText}</time>
              </span>
            </Html>
          </group>
        )}
      </group>
      <mesh>
        <sphereGeometry args={[radius * 1.1, 48, 32]} />
        <shaderMaterial
          vertexShader={vertexShader}
          fragmentShader={airShader}
          side={BackSide}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </mesh>
      {open && (
        <group ref={ring}>
          <group rotation={orbitTilt}>
            <group scale={radius * (narrow ? 1.28 : 1.42)}>
              <Line
                points={track}
                color="#c6a0ff"
                transparent
                opacity={0.35}
                lineWidth={1}
              />
            </group>
            {orbiters.map(({ name, tone }, i) => (
              <group
                key={name}
                ref={(moon) => {
                  moons.current[i] = moon;
                }}
              >
                {i === 0 ? (
                  <group scale={radius * 0.16}>
                    <mesh geometry={badge}>
                      <meshBasicMaterial attach="material-0" color={tone} />
                      <meshBasicMaterial attach="material-1" color="#7a2458" />
                    </mesh>
                    <mesh geometry={initial} position={[0, 0, 0.27]}>
                      <meshBasicMaterial color="#fff4f8" />
                    </mesh>
                  </group>
                ) : (
                  <group rotation={[0.5, 0, 0.35]}>
                    <mesh>
                      <sphereGeometry args={[radius * 0.1, 24, 16]} />
                      <meshBasicMaterial color={tone} />
                    </mesh>
                    <mesh rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry
                        args={[radius * 0.17, radius * 0.008, 6, 48]}
                      />
                      <meshBasicMaterial color="#e2e7ff" />
                    </mesh>
                  </group>
                )}
                <Html center zIndexRange={[15, 0]} wrapperClass="globe-label">
                  <span
                    className="globe-orbiter"
                    ref={(tag) => {
                      tags.current[i] = tag;
                    }}
                  >
                    {name}
                  </span>
                </Html>
              </group>
            ))}
          </group>
        </group>
      )}
    </group>
  );
}
