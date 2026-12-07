import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { AdditiveBlending, Color } from "three";

const vertex = `
  attribute float aSize;
  attribute float aTone;
  varying float vTone;
  varying float vHue;
  uniform float uScale;
  void main() {
    vTone = aTone;
    vHue = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453);
    vec4 view = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(aSize * uScale * (18. / -view.z), 1., 100.);
  }
`;

const fragment = `
  varying float vTone;
  varying float vHue;
  uniform vec3 uOutside;
  uniform vec3 uInside;
  uniform float uMist;
  void main() {
    vec2 pixel = gl_PointCoord - .5;
    float distanceFromCenter = dot(pixel, pixel) * 4.;
    float fade = 1. - smoothstep(.1, 1., distanceFromCenter);
    vec3 tint = mix(uInside, uOutside, smoothstep(.04, .88, vTone));
    float alpha = mix(.3, .85, 1. - vTone * .6);
    if (uMist > .5) alpha = .018;
    else {
      // Young blue clusters and pink star nurseries, away from the warm core.
      if (vTone > .15 && vHue > .84) tint = vec3(.45, .7, 1.);
      else if (vTone > .15 && vHue > .78) tint = vec3(1., .45, .7);
      tint = mix(tint, vec3(1.), .2);
    }
    gl_FragColor = vec4(tint, fade * fade * alpha);
  }
`;

function makeStars(count: number, mist: boolean, seed: number) {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const spread = () => next() + next() + next() - 1.5;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const tones = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const field = !mist && i % 11 === 0;
    const radius = Math.pow(next(), 1.25) * 9.5;
    const arm = ((i % 3) * Math.PI * 2) / 3;
    // Follows the baked nebula arms, sin(3a - 15r) in render-planets.mjs, on a
    // plane of half-width 10.5 where world z points down the image.
    const angle = -(
      Math.PI / 6 +
      arm +
      (radius * 5) / 10.5 +
      spread() * (mist ? 0.4 : 0.5)
    );
    positions.set(
      field
        ? [spread() * 25, spread() * 14, spread() * 22]
        : [
            Math.cos(angle) * radius + spread() * 0.55,
            spread() * (0.13 + radius * 0.07),
            Math.sin(angle) * radius + spread() * 0.55,
          ],
      i * 3
    );
    sizes[i] = mist ? 35 + next() * 56 : 2 + Math.pow(next(), 8) * 8;
    tones[i] = field ? 0.95 : radius / 9.5;
  }
  return { positions, sizes, tones };
}

export function StarLayer({
  mist,
  count,
  scale = 1,
}: {
  mist: boolean;
  count: number;
  scale?: number;
}) {
  const data = useMemo(
    () => makeStars(count, mist, mist ? 88 : 41),
    [count, mist]
  );
  const pixelRatio = useThree((state) => state.viewport.dpr);
  const uniforms = useMemo(
    () => ({
      uInside: { value: new Color("#ffe2c3") },
      uOutside: { value: new Color("#999dda") },
      uScale: { value: pixelRatio * scale },
      uMist: { value: mist ? 1 : 0 },
    }),
    [mist, pixelRatio, scale]
  );
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[data.positions, 3]}
        />
        <bufferAttribute attach="attributes-aSize" args={[data.sizes, 1]} />
        <bufferAttribute attach="attributes-aTone" args={[data.tones, 1]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}
