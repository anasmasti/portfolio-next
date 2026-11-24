import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { AdditiveBlending, Color } from "three";

const vertex = `
  attribute float aSize;
  attribute float aTone;
  varying float vTone;
  uniform float uScale;
  void main() {
    vTone = aTone;
    vec4 view = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(aSize * uScale * (18. / -view.z), 1., 100.);
  }
`;

const fragment = `
  varying float vTone;
  uniform vec3 uOutside;
  uniform vec3 uInside;
  uniform float uMist;
  void main() {
    vec2 pixel = gl_PointCoord - .5;
    float distanceFromCenter = dot(pixel, pixel) * 4.;
    float fade = 1. - smoothstep(.1, 1., distanceFromCenter);
    vec3 tint = mix(uInside, uOutside, smoothstep(.04, .88, vTone));
    float alpha = mix(.15, .73, 1. - vTone * .6);
    if (uMist > .5) alpha = .013;
    else tint = mix(tint, vec3(1.), .53);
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
    const radius = Math.pow(next(), 1.45) * 8;
    const arm = ((i % 4) * Math.PI) / 2;
    const angle = arm + radius * 0.56 + spread() * (0.65 + radius * 0.047);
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
    sizes[i] = mist ? 35 + next() * 56 : 0.9 + Math.pow(next(), 7) * 5.2;
    tones[i] = field ? 0.95 : radius / 8;
  }
  return { positions, sizes, tones };
}

export function StarLayer({ mist }: { mist: boolean }) {
  const data = useMemo(
    () => makeStars(mist ? 1500 : 10500, mist, mist ? 88 : 41),
    [mist]
  );
  const pixelRatio = useThree((state) => state.viewport.dpr);
  const uniforms = useMemo(
    () => ({
      uInside: { value: new Color("#ffd9a2") },
      uOutside: { value: new Color("#858cff") },
      uScale: { value: pixelRatio },
      uMist: { value: mist ? 1 : 0 },
    }),
    [mist, pixelRatio]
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
