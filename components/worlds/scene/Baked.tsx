import { useEffect, useMemo, useRef } from "react";
import {
  useFrame,
  useLoader,
  useThree,
  type ThreeElements,
} from "@react-three/fiber";
import {
  DoubleSide,
  FrontSide,
  ImageBitmapLoader,
  ShaderMaterial,
  type Mesh,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { World } from "../../../lib/catalog/world";
import { asset } from "../../../lib/asset";
import { createGltfLoader } from "../../../lib/gltf-loader";
import { air, hazeGLSL, noiseGLSL, skyGLSL } from "../core/air";
import { pack, queued } from "../core/pack";
import { isWeak } from "../core/power";

const folder = "/models/worlds/";
const draco = createGltfLoader();
/** Reuses the site's loader, so the Draco worker starts only once. */
const withDraco = (loader: GLTFLoader) => {
  if (draco.dracoLoader) loader.setDRACOLoader(draco.dracoLoader);
};
/** Decoded away from the main thread, with the numbers left alone. */
const asIs = (loader: ImageBitmapLoader) => {
  loader.setOptions({ premultiplyAlpha: "none", colorSpaceConversion: "none" });
};
const model = (name: string) => asset(`${folder}${name}.glb`);
const image = (name: string) =>
  asset(`${folder}${name}${isWeak() ? "-small" : ""}.webp`);

export const useModel = (name: string) =>
  useLoader(GLTFLoader, model(name), withDraco);

const opening: Record<World, string[]> = {
  anas: ["ground", "far", "about", "doors", "tiles"],
  muzvn00: ["street", "night"],
};
/** Fetches what a world needs for its first view, while the visitor still aims. */
export function preloadWorld(world: World) {
  for (const name of opening[world]) {
    useLoader.preload(GLTFLoader, model(name), withDraco);
    useLoader.preload(ImageBitmapLoader, image(name), asIs);
  }
  for (const name of ["visitor", world === "anas" ? "guide" : "keeper"])
    useLoader.preload(GLTFLoader, model(name), withDraco);
}

const fetched = new Set<string>();
/** Brings the files of a room close. Nothing is unpacked before it is entered. */
export function fetchRoom(id: string) {
  const name = `room-${id}`;
  if (fetched.has(name)) return;
  fetched.add(name);
  for (const file of [model(name), image(name)])
    fetch(file).catch(() => fetched.delete(name));
}

const vertexShader = `
attribute vec2 uv1;
uniform float uTime, uSway;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vNormalW;
void main() {
  vUv = uv; vNormalW = normal;
  vec3 p = position;
  if (uSway > 0.) {
    // uv1.x says how far the wind may push, uv1.y keeps neighbours out of step.
    float gust = .55 + .45 * sin(uTime * .5 + p.x * .15);
    float t = uTime * 1.7 + uv1.y * 40.;
    p.x += uv1.x * (sin(t) * .10 + .12) * gust + uv1.x * sin(t * 2.7 + p.y * 2.4 + p.x * 3.) * .045;
    p.z += uv1.x * (sin(t * .8 + p.y * 1.9 + p.x * 2.2) * .13 + sin(t * 3.1 + p.x * 6.) * .03) * gust;
    p.y += uv1.x * sin(t * 2.2 + p.x * 2. + p.z * 2.) * .03;
  }
  vec4 w = modelMatrix * vec4(p, 1.); vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const fragmentShader = `
uniform sampler2D uMap; uniform float uTime, uGround, uSway;
uniform vec3 uTouch, uTouchColor, uLift;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vNormalW;
${noiseGLSL}${skyGLSL}${hazeGLSL}
#ifdef TILES
float star(vec2 q, float r) { q = abs(q); return min(max(q.x, q.y) - r, (q.x + q.y) * .7071 - r); }
// The eight-pointed stars of scripts/worlds/medina.py, with a soft edge one pixel wide.
vec3 zellige(vec2 p) {
  vec2 cell = floor(p), q = fract(p) - .5;
  float w = max(fwidth(p.x), fwidth(p.y)) * .7 + .002;
  float d = star(q, .345), d2 = star(q, .22), d3 = star(q, .15), cd = star(fract(q) - .5, .115);
  vec3 cream = vec3(.72, .66, .54), ochre = vec3(.62, .30, .07);
  vec3 c = mix(mod(cell.x + cell.y, 2.) < .5 ? vec3(.02, .19, .24) : vec3(.03, .11, .30), cream, smoothstep(-w, w, d));
  c = mix(cream, c, smoothstep(-w, w, d2));
  c = mix(mod(cell.x * 2. + cell.y, 3.) < .5 ? ochre : vec3(.05, .26, .16), c, smoothstep(-w, w, d3));
  c = mix(ochre, c, smoothstep(-w, w, cd));
  c *= .9 + .2 * hash21(floor(p * 8.));
  float g = min(min(abs(d), abs(d2)), min(abs(d3), abs(cd)));
  if (d > 0.) g = min(g, min(abs(q.x), abs(q.y)));
  c = mix(vec3(.30, .27, .24), c, smoothstep(.011 - w * .5, .011 + w * .5, g));
  // Too far to tell the pieces apart: their mean.
  return mix(c, vec3(.36, .33, .27), smoothstep(.18, .5, w));
}
#endif
void main() {
  vec3 c = texture2D(uMap, vUv).rgb; c = c * c * c * 4.;
  float bright = max(c.r, max(c.g, c.b));
  // Flames breathe. Only texels brighter than sunlight belong to a flame.
  if (bright > 1.) {
    float id = hash21(floor(vWorld.xz * .9) + floor(vWorld.y * .6));
    float t = uTime * (2. + id * 2.) + id * 60.;
    c *= .86 + .2 * noise2(vec2(t, id * 9.)) + .06 * sin(t * 3.7);
  }
  // No shadow is black under an open sky.
  c += uLift * (1. - min(1., bright * 4.));
  float far = distance(vWorld, cameraPosition);
#ifdef TILES
  // The bake holds the light on grey; the stars are cut here, crisp at any distance.
  vec3 side = abs(cross(dFdx(vWorld), dFdy(vWorld)));
  vec2 s = side.y > side.x && side.y > side.z ? vWorld.xz : side.x > side.z ? vWorld.zy : vWorld.xy;
  c *= 2. * zellige(s * 3.6);
#endif
#if !defined(WEAK) && !defined(TILES)
  // Up close a texel is as big as a coin, so plaster, stone and wood get their grain here.
  if (uSway == 0. && far < 13. && bright < 1.) {
    vec3 n = abs(cross(dFdx(vWorld), dFdy(vWorld)));
    vec2 s = n.y > n.x && n.y > n.z ? vWorld.xz : n.x > n.z ? vWorld.zy : vWorld.xy;
    vec2 lean = vec2(.45, -.5);
    float relief = noise2(s * 52.) - noise2(s * 52. + lean) + 1.3 * (noise2(s * 15. + 9.) - noise2(s * 15. + 9. + lean * .6));
    c *= 1. + relief * .2 * smoothstep(13., 3., far);
  }
#endif
  // The pointer carries a small light.
  float near = length(vWorld.xz - uTouch.xy);
  float pool = uTouch.z * exp(-near * near * .16) * exp(-vWorld.y * .22);
  c *= 1. + uTouchColor * pool * 1.5;
#ifdef WEAK
  if (uGround > 0. && far < 22.) c *= 1. + (noise2(vWorld.xz * 34.) - .5) * .34 / (1. + far * far * .004);
#else
  if (uGround > 0.) {
    float close = 1. / (1. + far * far * .004);
    c *= 1. + (noise2(vWorld.xz * 34.) - .5) * .34 * close + (noise2(vWorld.xz * 9.) - .5) * .14;
    // Grains of mica flash as the eye moves past them.
    vec2 cell = floor(vWorld.xz * 46.); float grain = hash21(cell);
    vec3 eye = normalize(cameraPosition - vWorld);
    float flash = pow(max(0., sin(grain * 600. + dot(eye, vec3(37., 61., 43.)) * (4. + grain * 5.) + uTime * .25)), 60.);
    c += step(.965, grain) * flash * close * bright * vec3(5., 3.6, 2.8) * (1. + pool * 3.);
    // Sand smoking along the crests.
    vec2 q = vec2(vWorld.x * .10 + vWorld.z * .16, vWorld.z * .75 - vWorld.x * .5);
    float sheet = fbm2(q + vec2(-uTime * .85, uTime * .12)) * noise2(vWorld.xz * .06 + uTime * .05);
    c += c * smoothstep(.22, .55, sheet) * vec3(.55, .38, .34);
  }
#endif
  gl_FragColor = vec4(hazed(c, vWorld), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** How many pieces show each picture right now. */
const showing = new Map<string, number>();

/** A piece of a world with its light already inside the texture. */
export default function Baked({
  name,
  ground = false,
  sway = false,
  tiles = false,
  ...props
}: {
  name: string;
  ground?: boolean;
  sway?: boolean;
  /** Draws zellige over the light, see scripts/worlds/anas.py. */
  tiles?: boolean;
} & Omit<ThreeElements["mesh"], "name">) {
  const { scene } = useModel(name);
  const map = useLoader(ImageBitmapLoader, image(name), asIs);
  const geometry = useMemo(() => {
    let found: Mesh | undefined;
    scene.traverse((object) => {
      if ((object as Mesh).isMesh) found ??= object as Mesh;
    });
    return found!.geometry;
  }, [scene]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        defines: { ...(isWeak() && { WEAK: "" }), ...(tiles && { TILES: "" }) },
        side: sway ? DoubleSide : FrontSide,
        uniforms: {
          ...air,
          uMap: { value: null },
          uSway: { value: +sway },
          uGround: { value: +ground },
        },
      }),
    [sway, ground, tiles]
  );
  useEffect(() => () => material.dispose(), [material]);
  const mesh = useRef<Mesh>(null);
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const own = mesh.current!;
    const { uMap } = material.uniforms;
    let current = true;
    showing.set(name, (showing.get(name) ?? 0) + 1);
    own.visible = false;
    void queued(async () => {
      if (!current) return;
      // The shader undoes the picture's own curve, see scripts/worlds/bake.py.
      const picture = await pack(gl, map, isWeak() ? 2 : 8);
      if (!current) return picture.dispose();
      uMap.value = picture;
      own.visible = true;
      // The card has its own copy now.
      map.close();
    });
    return () => {
      current = false;
      uMap.value?.dispose();
      uMap.value = null;
      // Whoever comes back reads the file again. Not sooner: without its entry
      // the next render of this world would load everything a second time,
      // and hide the world while it does. React's strict mode unmounts and
      // mounts again at once, so wait and see whether anybody still shows it.
      showing.set(name, showing.get(name)! - 1);
      setTimeout(() => {
        if (!showing.get(name)) useLoader.clear(ImageBitmapLoader, image(name));
      });
    };
  }, [gl, material, map, name]);
  // Nearest first, the ground after the houses: what is hidden costs nothing.
  useFrame(({ camera }) => {
    const { boundingSphere } = geometry;
    if (!mesh.current || !boundingSphere) return;
    const away =
      camera.position.distanceTo(boundingSphere.center) / 1000 + +ground;
    mesh.current.renderOrder = name === "far" ? 3 : away;
  });
  return <mesh ref={mesh} geometry={geometry} material={material} {...props} />;
}
