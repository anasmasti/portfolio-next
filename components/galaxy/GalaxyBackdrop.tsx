import { memo, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { AdditiveBlending, type Group, type Texture } from "three";
import { StarLayer } from "./StarLayer";
const nebulaCenter: [number, number, number] = [0, -5, -8];
const nebulaVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const nebulaFragment = `
varying vec2 vUv;
uniform sampler2D uNebula;
void main() {
  gl_FragColor = texture2D(uNebula, vUv);
}`;
export default memo(function GalaxyBackdrop({
  nebula,
  lowDetail,
  animate,
}: {
  nebula: Texture;
  lowDetail: boolean;
  animate: boolean;
}) {
  const disc = useRef<Group>(null);
  useFrame((_, delta) => {
    // Negative so the spiral arms trail; one turn takes about ten minutes.
    if (animate && disc.current)
      disc.current.rotation.y -= Math.min(delta, 0.05) * 0.01;
  });
  const nebulaUniforms = useMemo(
    () => ({ uNebula: { value: nebula } }),
    [nebula]
  );
  return (
    <>
      <group position={nebulaCenter} rotation={[0.16, 0, -0.23]} scale={3.4}>
        <group ref={disc}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]}>
            <planeGeometry args={[21, 21]} />
            <shaderMaterial
              vertexShader={nebulaVertex}
              fragmentShader={nebulaFragment}
              uniforms={nebulaUniforms}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
              side={2}
            />
          </mesh>
          <StarLayer mist count={lowDetail ? 1000 : 1500} scale={1} />
          <StarLayer mist={false} count={lowDetail ? 5600 : 10500} scale={1} />
        </group>
      </group>
      <Stars
        radius={90}
        depth={70}
        count={lowDetail ? 1800 : 3500}
        factor={3}
        saturation={0.2}
        fade
        speed={0.15}
      />
    </>
  );
});
