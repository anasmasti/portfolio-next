import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Lightformer, useTexture } from "@react-three/drei";
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
  type InstancedMesh,
  type Mesh,
} from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { air, hazeGLSL, noiseGLSL, skyGLSL } from "../core/air";
import Baked, { useModel } from "./Baked";
import { Petals } from "./Hidden";
import { Dust, Rain, scatter, Steam, Steps, Stream } from "./Life";
import { isWeak } from "../core/power";
import Cat from "./Cat";
import { rig } from "../core/rig";
import { pathX } from "../model/villages";
import Shader from "./Shader";

/** The flood: a mirror broken by rain rings, wind and the visitor's steps. */
const waterShader = {
  name: "Flood",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uRain: { value: 1 },
  },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
void main() { vUv = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uRain; uniform vec3 uTouch, uPlayer, uTouchColor; uniform float uPace;
varying vec4 vUv; varying vec3 vWorld;
${noiseGLSL}${skyGLSL}${hazeGLSL}
// One drop per cell and per second, spreading as a ring. Returns the slope.
vec2 drops(vec2 p, float seed) {
  vec2 sum = vec2(0.), cell = floor(p);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 id = cell + vec2(x, y); float r = hash21(id + seed);
    float beat = uTime * (.75 + r * .4) + r * 9., age = fract(beat);
    vec2 at = id + .2 + .6 * vec2(hash21(id + floor(beat) + seed), hash21(id.yx + floor(beat) * 1.7 + seed));
    vec2 d = p - at; float l = length(d), front = age * 1.05;
    float ring = sin((l - front) * 34.) * smoothstep(.16, 0., abs(l - front)) * (1. - age) * (1. - age);
    sum += d / (l + .001) * ring;
  }
  return sum;
}
void main() {
  vec2 p = vWorld.xz; vec3 eye = cameraPosition - vWorld; float far = length(eye);
  float calm = 1. / (1. + far * far * .0022);
  float e = .08; vec2 q = p * .55 + vec2(uTime * .16, uTime * .05);
#ifdef WEAK
  vec2 slope = far < 16. ? uRain * drops(p * 1.6, 3.) * .7 * calm : vec2(0.);
  slope += (vec2(noise2(q + vec2(e, 0.)), noise2(q + vec2(0., e))) - noise2(q)) / e * .065;
#else
  vec2 slope = uRain * (drops(p * 1.35, 3.) * .55 + drops(p * 2.6 + 4., 17.) * .35) * calm;
  slope += (vec2(fbm2(q + vec2(e, 0.)), fbm2(q + vec2(0., e))) - fbm2(q)) / e * .085;
#endif
  // Rings around whoever wades here, and around the pointer.
  vec2 d = p - uPlayer.xz; float l = length(d);
  slope += d / (l + .01) * sin(l * 11. - uTime * 9.) * exp(-l * 1.15) * (.10 + uPace * .22);
  d = p - uTouch.xy; l = length(d);
  slope += d / (l + .01) * sin(l * 9. - uTime * 7.) * exp(-l * 1.1) * uTouch.z * .30;
  vec4 uv = vUv; uv.xy += slope * .10 * uv.w * vec2(1., 1.6) / (1. + far * .03);
  vec3 c = texture2DProj(tDiffuse, uv).rgb;
  float face = clamp(normalize(eye).y + slope.x * .2, 0., 1.);
  float mirror = .16 + .84 * pow(1. - face, 3.);
  vec3 deep = vec3(.004, .014, .022) + uTouchColor * uTouch.z * exp(-l * l * .35) * .10;
  c = mix(deep, c * vec3(.86, .95, 1.), mirror) + skyAt(.5) * max(0., slope.y) * .7;
  gl_FragColor = vec4(hazed(c, vWorld), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
};

function Water({ motion }: { motion: boolean }) {
  const pace = useMemo(() => ({ value: 0 }), []);
  const water = useMemo(() => {
    const small = isWeak();
    const mirror = new Reflector(new PlaneGeometry(240, 240), {
      textureWidth: small ? 512 : 1280,
      textureHeight: small ? 288 : 720,
      clipBias: 0.002,
      multisample: small ? 0 : 4,
      shader: waterShader,
    });
    const material = mirror.material as unknown as {
      uniforms: Record<string, { value: unknown }>;
      defines: Record<string, string>;
    };
    if (small) {
      material.defines = { WEAK: "" };
      // The mirror is drawn every other frame, which rippled water hides.
      const draw = mirror.onBeforeRender;
      let turn = 0;
      mirror.onBeforeRender = (...scene) => {
        if (turn++ % 2 === 0) draw.apply(mirror, scene);
      };
    }
    // The reflector copies the uniforms, so the shared ones are put back.
    Object.assign(material.uniforms, air, {
      uPace: pace,
      uRain: { value: +motion },
    });
    return mirror;
  }, [motion, pace]);
  useEffect(() => () => water.dispose(), [water]);
  useFrame(() => {
    pace.value = Math.min(1, rig.speed / 4);
  });
  return (
    <primitive
      object={water}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, -40]}
    />
  );
}

const mossy = new Color("#34502f");
const soaked = new Color("#12181e");
const firstStone = 8.6;
const onPath = 56;
/** Off the path, stones belong to the cells of a grid that follows the visitor. */
const cells = 11;
const cell = 1.06;
const stones = onPath + cells * cells;
/** Stones rise out of the water under the next step and sink behind. */
function Stones() {
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const heights = useMemo(() => new Float32Array(stones).fill(-0.4), []);
  const owners = useMemo(() => new Float64Array(cells * cells), []);
  const geometry = useMemo(() => {
    // The corners are shared, or every face would catch the light on its own.
    const ball = new IcosahedronGeometry(1, isWeak() ? 4 : 7);
    ball.deleteAttribute("normal");
    ball.deleteAttribute("uv");
    const stone = mergeVertices(ball);
    ball.dispose();
    const points = stone.attributes.position;
    const p = new Vector3();
    const tone = new Color();
    const tones = new Float32Array(points.count * 3);
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(points, i);
      const bump =
        1 +
        0.1 * Math.sin(p.x * 3.1 + p.z * 2.3) +
        0.07 * Math.sin(p.z * 5.2 - p.x * 2) +
        0.03 * Math.sin(p.x * 11 + p.y * 9 + p.z * 7) +
        // Cut in layers, like slate.
        0.018 * Math.sin(p.x * 23 - p.z * 17) * Math.sin(p.z * 19 + 2);
      points.setXYZ(
        i,
        p.x * bump,
        Math.sign(p.y) * Math.abs(p.y) ** 0.55 * bump,
        p.z * bump
      );
      // Wet and dark at the waterline, moss in the hollows, worn pale on top.
      const moss =
        Math.sin(p.x * 4.3 + 1) * Math.sin(p.z * 5.1 + p.x * 2) +
        0.5 * Math.sin(p.x * 13 + p.z * 9);
      tone
        .set("#3f4952")
        .lerp(mossy, Math.min(1, Math.max(0, moss * 1.3 - 0.1)) * 0.85)
        .lerp(soaked, Math.min(1, Math.max(0, 1.15 - p.y * 2.2)));
      tone.toArray(tones, i * 3);
    }
    stone.setAttribute("color", new BufferAttribute(tones, 3));
    stone.computeVertexNormals();
    return stone;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ clock }, delta) => {
    const { player } = rig;
    const settle = (
      i: number,
      id: number,
      x: number,
      z: number,
      up: boolean
    ) => {
      heights[i] +=
        ((up ? 0 : -0.36) - heights[i]) *
        (1 - Math.exp(-delta * (up ? 6 : 1.8)));
      dummy.position.set(
        x,
        heights[i] - 0.045 + Math.sin(clock.elapsedTime + i) * 0.006,
        z
      );
      dummy.rotation.y = scatter(id) * 6.3;
      const wide = 0.43 + scatter(id + 40) * 0.12;
      dummy.scale.set(wide * 1.15, 0.12, wide * 0.92);
      dummy.updateMatrix();
      mesh.current?.setMatrixAt(i, dummy.matrix);
    };
    for (let i = 0; i < onPath; i++) {
      const z = firstStone - i * 1.02;
      const x = pathX(z, "muzvn00") + (scatter(i + 3) - 0.5) * 0.34;
      const ahead = player.z - z;
      const near = ahead > -5 && ahead < 5.5 && Math.abs(player.x - x) < 4;
      settle(i, i, x, z, near);
    }
    const middle = (cells - 1) / 2;
    const column = Math.round(player.x / cell) - middle;
    const row = Math.round(player.z / cell) - middle;
    for (let i = 0; i < cells * cells; i++) {
      // Each stone keeps its cell until the visitor is far enough away.
      const a = column + (((((i % cells) - column) % cells) + cells) % cells);
      const b =
        row + ((((Math.floor(i / cells) - row) % cells) + cells) % cells);
      const id = a * 31 + b * 57 + 4000;
      const slot = onPath + i;
      if (owners[i] !== id) {
        owners[i] = id;
        heights[slot] = -0.4;
      }
      const x = (a + (scatter(id) - 0.5) * 0.4) * cell;
      const z = (b + (scatter(id + 9) - 0.5) * 0.4) * cell;
      const away = Math.hypot(x - player.x, z - player.z);
      const free =
        z > firstStone + 0.6 ||
        z < firstStone - onPath * 1.02 ||
        Math.abs(x - pathX(z, "muzvn00")) > 0.95;
      settle(slot, id, x, z, free && away < 1.9 + rig.speed * 0.22);
    }
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, stones]}
      receiveShadow
      castShadow
      frustumCulled={false}
    >
      <meshStandardMaterial vertexColors roughness={0.42} metalness={0.04} />
    </instancedMesh>
  );
}

/** A picture that plays quietly: slow drift, scan lines, a flicker of the tube. */
export function Screen({
  image,
  at,
  width,
  yaw,
}: {
  image: string;
  at: [number, number, number];
  width: number;
  yaw: number;
}) {
  const map = useTexture(image, (texture) => {
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
  });
  const uniforms = useMemo(() => ({ ...air, uMap: { value: map } }), [map]);
  return (
    <mesh position={at} rotation={[0, yaw, 0]}>
      <planeGeometry args={[width, (width * 9) / 16]} />
      <Shader
        uniforms={uniforms}
        vertexShader={`varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`}
        fragmentShader={`uniform sampler2D uMap; uniform float uTime; uniform vec3 uTouch; varying vec2 vUv; varying vec3 vWorld;
${noiseGLSL}${skyGLSL}${hazeGLSL}
void main() {
  float breathe = .045 + .035 * sin(uTime * .16);
  vec2 uv = (vUv - .5) * (1. - breathe) + .5 + vec2(sin(uTime * .11), cos(uTime * .13)) * .014;
  float tear = step(.985, noise2(vec2(floor(vUv.y * 24.), floor(uTime * 9.)))) * .006;
  vec3 c = vec3(texture2D(uMap, uv + vec2(tear + .0012, 0.)).r, texture2D(uMap, uv).g, texture2D(uMap, uv - vec2(tear + .0012, 0.)).b);
  c *= (.97 + .03 * sin(vUv.y * 420.)) * (.96 + .04 * noise2(vec2(uTime * 7., 1.)));
  vec2 edge = smoothstep(vec2(0.), vec2(.012, .02), vUv) * smoothstep(vec2(0.), vec2(.012, .02), 1. - vUv);
  gl_FragColor = vec4(hazed(c * 1.75 * edge.x * edge.y, vWorld), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}
      />
    </mesh>
  );
}

/**
 * The approved wordmark in polished inox. Its flat faces would mirror a single
 * point of any environment, so the metal is given a slight hammer wave and a
 * night of its own to reflect. The letters stand still, only light moves.
 */
function Wordmark() {
  const { scene } = useModel("name");
  const tall = useThree(({ size }) => size.height > size.width);
  const geometry = useMemo(() => {
    let found: BufferGeometry | undefined;
    scene.traverse((object) => {
      if ((object as Mesh).isMesh) found ??= (object as Mesh).geometry;
    });
    return found!;
  }, [scene]);
  return (
    <mesh
      geometry={geometry}
      position={tall ? [0.9, 7.7, -17.2] : [4.4, 8.3, -17.2]}
      rotation={[0, -0.1, 0]}
      scale={tall ? 5.6 : 10.5}
    >
      <Shader
        uniforms={air}
        vertexShader={`varying vec3 vWorld, vN, vAt; void main() { vAt = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`}
        fragmentShader={`uniform float uTime; varying vec3 vWorld, vN, vAt;
${noiseGLSL}${skyGLSL}${hazeGLSL}
float strip(float at, float wide, float soft, float x) { return smoothstep(wide + soft, wide, abs(x - at)); }
// What hangs around the letters: night above, a lit horizon, black water, lamps.
vec3 night(vec3 r) {
  float lean = r.y + r.x * .22;
  vec3 c = mix(vec3(.006, .012, .02), vec3(.09, .19, .28), smoothstep(-.05, .5, lean));
  c = mix(c, vec3(.012, .03, .055), smoothstep(.42, .62, lean));
  c += vec3(.95, 1.05, 1.15) * strip(.17, .045, .05, lean);
  c += vec3(.62, .84, 1.) * .55 * strip(.74, .05, .12, lean);
  c += vec3(.10, .62, .85) * .9 * strip(-.24, .03, .10, lean + r.x * .1);
  c += vec3(1., .42, .14) * .7 * strip(-.5, .05, .16, lean);
  c += vec3(1.3, 1.45, 1.6) * strip(sin(uTime * .22) * 1.1, .015, .07, r.x - r.y * .55) * smoothstep(-.4, .2, r.y);
  return c;
}
void main() {
  vec2 p = vAt.xy * vec2(9., 12.); float e = .03;
  vec2 wave = (vec2(noise2(p + vec2(e, 0.)), noise2(p + vec2(0., e))) - noise2(p)) / e;
  p *= 3.1; wave += (vec2(noise2(p + vec2(e, 0.)), noise2(p + vec2(0., e))) - noise2(p)) / e * .25;
  vec3 eye = normalize(vWorld - cameraPosition);
  vec3 n = normalize(normalize(vN) + vec3(wave * .16, 0.));
  vec3 r = reflect(eye, n);
  float edge = pow(1. - max(0., dot(-eye, n)), 4.);
  vec3 c = night(r) * mix(vec3(.80, .88, .94), vec3(1.), edge);
  gl_FragColor = vec4(hazed(c, vWorld), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}
      />
    </mesh>
  );
}

const flow = [
  [-5.6, -0.4, -12.6],
  [-5.2, 2.4, -14.2],
  [-3.4, 5.6, -15.8],
  [-0.6, 6.75, -16.6],
  [3.2, 6.55, -16.5],
  [7.2, 6.7, -17],
  [10.4, 7.5, -17.6],
  [12.6, 10.2, -19.5],
  [14.6, 15, -25],
  [13, 24, -38],
].map(([x, y, z]) => new Vector3(x, y, z));
/** Water that climbs out of the flood, runs under the name and leaves for the sky. */
function Current() {
  const geometry = useMemo(() => {
    const curve = new CatmullRomCurve3(flow);
    const along = 260;
    const around = 22;
    const frames = curve.computeFrenetFrames(along);
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= along; i++) {
      const s = i / along;
      const p = curve.getPointAt(s);
      for (let k = 0; k <= around; k++) {
        const a = (k / around) * Math.PI * 2;
        const n = new Vector3()
          .addScaledVector(frames.normals[i], Math.cos(a))
          .addScaledVector(frames.binormals[i], Math.sin(a));
        position.push(p.x, p.y, p.z);
        normal.push(n.x, n.y, n.z);
        uv.push(s, k / around);
        if (i < along && k < around) {
          const at = i * (around + 1) + k;
          index.push(
            at,
            at + around + 1,
            at + 1,
            at + 1,
            at + around + 1,
            at + around + 2
          );
        }
      }
    }
    const shape = new BufferGeometry();
    const set = (name: string, values: number[], size: number) =>
      shape.setAttribute(name, new Float32BufferAttribute(values, size));
    set("position", position, 3);
    set("normal", normal, 3);
    set("uv", uv, 2);
    shape.setIndex(index);
    return shape;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const uniforms = useMemo(
    () => ({ ...air, uCyan: { value: new Color("#1fb4dc") } }),
    []
  );
  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <Shader
        uniforms={uniforms}
        transparent
        vertexShader={`uniform float uTime; varying vec3 vWorld, vN; varying vec2 vUv;
${noiseGLSL}
float body(vec2 q) {
  float run = q.x * 26. - uTime * 2.3;
  float lobes = noise2(vec2(run, sin(q.y * 6.283) * 1.2 + 4.)) * .9 + noise2(vec2(run * 2.6, cos(q.y * 6.283) * 2.2 + 9.)) * .45;
  return (.07 + .22 * lobes) * smoothstep(0., .05, q.x) * mix(1., .25, smoothstep(.7, 1., q.x));
}
void main() {
  vUv = uv; float r = body(uv);
  vec3 p = position + normal * r;
  p.y += sin(uv.x * 22. - uTime * 1.9) * .07; p.z += cos(uv.x * 17. - uTime * 1.5) * .09;
  float a = body(uv + vec2(.004, 0.)) - r, b = body(uv + vec2(0., .04)) - r;
  vec3 side = normalize(cross(normal, vec3(.3, .2, 1.)));
  vN = normalize(normal - side * b * 9. - vec3(1., .3, 0.) * a * 7.);
  vec4 w = modelMatrix * vec4(p, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`}
        fragmentShader={`uniform float uTime; uniform vec3 uCyan; varying vec3 vWorld, vN; varying vec2 vUv;
${noiseGLSL}${skyGLSL}${hazeGLSL}
void main() {
  vec3 n = normalize(vN + (vec3(noise2(vUv * vec2(150., 12.) - vec2(uTime * 7., 0.)), noise2(vUv * vec2(120., 16.) - vec2(uTime * 6., 3.)), .5) - .5) * .7);
  vec3 e = normalize(cameraPosition - vWorld), r = reflect(-e, n);
  float rim = pow(1. - abs(dot(n, e)), 2.2);
  float light = pow(max(0., dot(r, normalize(vec3(-.35, .55, .75)))), 26.) * 3.2 + pow(max(0., dot(r, normalize(vec3(.7, .35, .5)))), 60.) * 4.;
  vec3 c = uCyan * (.16 + .30 * max(0., n.y * .5 + .5)) + skyAt(r.y) * 1.6 * rim + uCyan * rim * .75 + vec3(.8, .95, 1.) * light;
  c += vec3(1., .42, .14) * pow(max(0., -r.y), 4.) * .18;
  gl_FragColor = vec4(hazed(c, vWorld), (.50 + .45 * rim + min(.4, light)) * smoothstep(1., .82, vUv.x) * smoothstep(1., 4.5, distance(cameraPosition, vWorld)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}
      />
    </mesh>
  );
}

/** Strips of light only the metal can see. */
export function NightLights() {
  return (
    <>
      <Lightformer
        form="rect"
        intensity={0.3}
        color="#a9cdf0"
        position={[2, 5, 18]}
        scale={[34, 9, 1]}
        target={[0, 3, 0]}
      />
      <Lightformer
        form="rect"
        intensity={7}
        color="#d8ecff"
        position={[0, 9, 14]}
        scale={[26, 2, 1]}
        target={[0, 4, 0]}
      />
      <Lightformer
        form="rect"
        intensity={3.5}
        color="#39c3f2"
        position={[-14, 3, 6]}
        scale={[3, 12, 1]}
        target={[0, 2, 0]}
      />
      <Lightformer
        form="rect"
        intensity={3}
        color="#ff8a3c"
        position={[12, -3, 10]}
        scale={[10, 1.6, 1]}
        target={[0, 2, 0]}
      />
    </>
  );
}

/** The two pots of the cart, see yatai() in scripts/worlds/muzvn00.py. */
const pots: [number, number, number][] = [
  [-7.53, 1.3, -27.13],
  [-7.09, 1.3, -27.64],
];

export default function Flooded({ motion }: { motion: boolean }) {
  const rest = isWeak();
  return (
    <>
      <Water motion={motion} />
      <Baked name="street" />
      <Baked name="night" />
      <Suspense fallback={null}>
        <Baked name="booth" />
        <Baked name="bamboo" sway={motion} />
        <Baked name="corner" />
        {/* The best seat at the ramen cart is taken. */}
        <Cat world="muzvn00" at={[-5.36, 0.545, -27.18]} facing={0.5} />
      </Suspense>
      <Screen
        image="/images/stray.jpg"
        at={[6.6, 2.5, -11.6]}
        width={5}
        yaw={-0.2}
      />
      <Screen
        image="/images/limbo.jpg"
        at={[-7.6, 2.3, -14.2]}
        width={4.2}
        yaw={0.42}
      />
      <Suspense fallback={null}>
        <Wordmark />
      </Suspense>
      <Current />
      <Stones />
      <Steam at={pots} />
      <Petals
        count={rest ? 40 : 90}
        at={[5.6, 0.1, -34]}
        colors={["#d98ba0", "#f6d3da"]}
      />
      {motion && <Rain count={rest ? 500 : 1500} />}
      <Stream from="#5fb9e8" to="#ff9a5a" />
      <Dust count={rest ? 80 : 220} color="#ffb070" wind={[0.16, 0.1, 0.1]} />
      <Steps color="#a9dcf5" wet />
    </>
  );
}
