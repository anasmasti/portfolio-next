import { useMemo } from "react";
import {
  Bloom,
  EffectComposer,
  ToneMapping,
} from "@react-three/postprocessing";
import { Effect, ToneMappingMode } from "postprocessing";

/** Contrast, colour, darker corners and grain, in one pass after the film curve. */
class Grade extends Effect {
  constructor() {
    super(
      "Grade",
      `void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = pow(clamp(inputColor.rgb, 0., 1.), vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), .42);
  float light = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(light), c, 1.16);
  vec2 q = uv - .5; c *= 1. - dot(q, q) * .62;
  vec3 r = fract(vec3(uv.xyx * resolution.xyx * .5) * .1031 + fract(time * 7.31));
  r += dot(r, r.yzx + 33.33);
  c += (fract((r.x + r.y) * r.z) - .5) * .028 * (1. - light * .7);
  outputColor = vec4(pow(clamp(c, 0., 1.), vec3(2.2)), inputColor.a);
}`
    );
  }
}

/** The last step of the picture: glare, film curve, grade. */
export default function Film() {
  const grade = useMemo(() => new Grade(), []);
  return (
    <EffectComposer multisampling={4}>
      <Bloom
        mipmapBlur
        intensity={0.85}
        luminanceThreshold={0.95}
        luminanceSmoothing={0.35}
        radius={0.72}
      />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <primitive object={grade} />
    </EffectComposer>
  );
}
