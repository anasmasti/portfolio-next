import { useMemo } from "react";
import { Color, Vector3, type Texture } from "three";
import type { Coordinates } from "./scene-types";
import { lightDirection } from "./galaxy-layout";
export function OrbitalMoon({
  parent,
  planetColor,
  parentRadius,
  aperture,
  radius,
  low,
  tile,
  tint,
}: {
  parent: Coordinates;
  planetColor: string;
  parentRadius: number;
  aperture: Vector3 | null;
  radius: number;
  low: boolean;
  tile: Texture;
  tint: string;
}) {
  const uniforms = useMemo(
    () => ({
      tile: { value: tile },
      tint: { value: new Color(tint) },
      relief: { value: radius * 0.09 },
      aperture: { value: aperture ?? new Vector3() },
      sun: { value: lightDirection },
      parentCenter: { value: new Vector3(...parent) },
      planetLight: { value: new Color(planetColor) },
      parentRadius: { value: parentRadius },
    }),
    [tile, tint, radius, aperture, parent, planetColor, parentRadius]
  );
  return (
    <mesh rotation={[0.17, -0.38, 0.11]}>
      <sphereGeometry args={[radius, low ? 40 : 72, low ? 28 : 48]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={`
          varying vec3 N;
          varying vec3 E;
          varying vec2 mapUV;
          varying vec3 toPlanet;
          uniform vec3 parentCenter;
          uniform vec3 aperture;
          void main() {
            mapUV = uv;
            N = mat3(modelMatrix) * normal;
            // Sink the sphere under the landing ground so the two never share depth.
            float under = smoothstep(.76, .83, dot(normalize(N), aperture));
            vec4 world = modelMatrix * vec4(position * (1. - .015 * under), 1.);
            toPlanet = parentCenter - world.xyz;
            E = cameraPosition - world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }
        `}
        fragmentShader={`
          varying vec3 N;
          varying vec3 E;
          varying vec2 mapUV;
          varying vec3 toPlanet;
          uniform sampler2D tile;
          uniform vec3 tint;
          uniform float relief;
          uniform vec3 sun;
          uniform vec3 aperture;
          uniform vec3 planetLight;
          uniform float parentRadius;
          void main() {
            vec3 n = normalize(N);
            if (dot(n, aperture) > .93) discard;
            vec3 terrain = texture2D(tile, mapUV).rgb;
            // Treat the map's brightness as height so craters catch the light.
            vec3 dx = dFdx(-E), dy = dFdy(-E);
            vec3 r1 = cross(dy, n), r2 = cross(n, dx);
            float det = dot(dx, r1);
            vec3 slope = sign(det) * (dFdx(terrain.g) * r1 + dFdy(terrain.g) * r2);
            vec3 bumped = normalize(abs(det) * n - relief * slope);
            float incidence = dot(bumped, sun);
            float brightness = max(incidence, 0.) * smoothstep(-.02, .12, dot(n, sun));
            terrain = pow(terrain, vec3(1.25)) * tint * 1.12;
            float limb = pow(1. - max(dot(normalize(E), n), 0.), 4.5);
            float alongSun = dot(toPlanet, sun);
            float miss = length(toPlanet - sun * alongSun);
            float eclipse = smoothstep(0., .3, alongSun) * (1. - smoothstep(parentRadius * .89, parentRadius * 1.11, miss));
            vec3 facingPlanet = normalize(toPlanet);
            float bounce = max(dot(n, facingPlanet), 0.) * (.3 + .7 * max(dot(-facingPlanet, sun), 0.));
            // Lunar dust scatters light back toward the observer.
            float scatter = brightness / max(.12, brightness + max(dot(n, normalize(E)), 0.));
            float daylight = mix(brightness, scatter * 1.55, .36) * smoothstep(-.02,.10,incidence);
            vec3 color = terrain * (.095 + (1. - eclipse) * 1.12 * daylight + planetLight * .38 * bounce);
            color += limb * (terrain * .055 * brightness * (1. - eclipse) + planetLight * .15 * bounce);
            gl_FragColor = vec4(color, 1.);
          }
        `}
      />
    </mesh>
  );
}
