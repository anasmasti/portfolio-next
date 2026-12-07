import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, Detailed } from "@react-three/drei";
import { Mesh, Color, AdditiveBlending, type Texture, type LOD } from "three";
import type { UniverseProps as Props } from "./scene-types";
import {
  locations,
  worldLight,
  planetRadius,
  lightDirection,
} from "./galaxy-layout";
import type { World } from "../../lib/catalog/world";
import { orbitLabel } from "../../lib/destinations";
const planetDistances = [0, 20, 34];
const surfaceSegments = {
  full: [
    [64, 48],
    [48, 36],
    [32, 24],
  ],
  low: [
    [48, 36],
    [40, 28],
    [28, 20],
  ],
};

// Three.js raycasting traverses hidden LOD meshes as well.
const raycastVisibleSurface: Mesh["raycast"] = function (
  this: Mesh,
  raycaster,
  intersections
) {
  if (this.visible) Mesh.prototype.raycast.call(this, raycaster, intersections);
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
uniform vec3 uSun;
void main() {
  vec3 normal = normalize(vN), eye = normalize(vEye);
  vec3 sun = normalize(mat3(viewMatrix) * uSun);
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
varying vec3 vOffset;
void main(){
  vOffset = mat3(modelMatrix) * position;
  vRadius = length(position.xy);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;
const ringFragment = `
varying float vRadius;
varying vec3 vOffset;
uniform vec3 uSun;
void main(){
  float along = dot(vOffset,uSun);
  float light = mix(.31,1.,max(step(0.,along),smoothstep(1.35,1.53,length(vOffset-uSun*along))));
  float grain = .5 + .5 * sin(vRadius * 72.) * (1. - smoothstep(.018,.075,fwidth(vRadius)));
  float gap = smoothstep(.012,.032,abs(vRadius - 2.27));
  float edge = smoothstep(1.9,1.99,vRadius) * (1. - smoothstep(2.54,2.65,vRadius));
  gl_FragColor = vec4(mix(vec3(.20,.28,.38),vec3(.73,.81,.87),grain)*light, edge * gap * (.12 + .4 * grain));
}`;
const atmosphereFragment = `varying vec3 vN;varying vec3 vEye;uniform vec3 uColor;void main(){float f=pow(1.-max(dot(normalize(vN),normalize(vEye)),0.),4.);gl_FragColor=vec4(uColor,f*.33);}`;
export default function Planet({
  world,
  focus,
  onFocus,
  lowDetail,
  animate,
  texture,
}: Pick<Props, "focus" | "onFocus"> & {
  world: World;
  lowDetail: boolean;
  animate: boolean;
  texture: Texture;
}) {
  const surface = useRef<LOD>(null);
  const color = worldLight[world];
  const uniforms = useMemo(
    () => ({
      uColor: { value: new Color(color) },
      uSurface: { value: texture },
      uSun: { value: lightDirection },
      uIce: { value: world === "muzvn00" ? 1 : 0 },
    }),
    [color, world, texture]
  );
  useFrame((_, delta) => {
    if (animate && surface.current) {
      surface.current.rotation.y += Math.min(delta, 0.05) * 0.035;
    }
  });
  return (
    <group position={locations[world]}>
      <Detailed
        ref={surface}
        distances={planetDistances}
        hysteresis={0.1}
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
        {surfaceSegments[lowDetail ? "low" : "full"].map(([width, height]) => (
          <mesh key={width} raycast={raycastVisibleSurface}>
            <sphereGeometry args={[planetRadius, width, height]} />
            <shaderMaterial
              vertexShader={surfaceVertex}
              fragmentShader={surfaceFragment}
              uniforms={uniforms}
            />
          </mesh>
        ))}
      </Detailed>
      <mesh scale={1.035}>
        <sphereGeometry
          args={[planetRadius, lowDetail ? 32 : 48, lowDetail ? 24 : 32]}
        />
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
          <ringGeometry args={[1.9, 2.65, lowDetail ? 96 : 128]} />
          <shaderMaterial
            vertexShader={ringVertex}
            fragmentShader={ringFragment}
            uniforms={uniforms}
            transparent
            side={2}
            depthWrite={false}
          />
        </mesh>
      )}
      <Html center position={[0, -2.12, 0]} zIndexRange={[10, 0]}>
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
