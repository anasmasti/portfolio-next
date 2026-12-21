import { useEffect, useMemo, useRef } from "react";
import {
  InstancedBufferAttribute,
  Object3D,
  Shape,
  ShapeGeometry,
  type InstancedMesh,
} from "three";
import { air, hazeGLSL, noiseGLSL, skyGLSL } from "../core/air";
import openings from "../model/doorways.json";
import Shader from "./Shader";

/**
 * The pointed horseshoe of scripts/worlds/medina.py, half as wide as one. Its
 * arch springs at one too, and every door lifts it as high as its own does.
 */
function arch() {
  const spring = 1;
  const r = 1.14;
  const drop = Math.sqrt(r * r - 1);
  const start = -Math.asin(drop / r);
  const shape = new Shape();
  shape.moveTo(-1, 0);
  shape.lineTo(1, 0);
  shape.lineTo(1, spring);
  for (let i = 1; i < 24; i++) {
    const a = start + ((Math.PI - 2 * start) * i) / 24;
    const point = 1 + 0.14 * Math.max(0, Math.sin(a)) ** 6;
    shape.lineTo(r * Math.cos(a), spring + drop + r * Math.sin(a) * point);
  }
  shape.lineTo(-1, spring);
  return shape;
}

/**
 * What an open door shows. There is no room behind the wall: each pixel of the
 * opening follows its own ray into one, so it has depth from every side.
 */
const fragmentShader = `
varying vec3 vAt, vRay, vWorld; varying float vOwn;
${noiseGLSL}${skyGLSL}${hazeGLSL}
const vec3 room = vec3(1.35, 2.75, 3.1);
const vec3 lamp = vec3(0., 1.98, -1.7);
// Eight-pointed stars on a lime ground.
vec3 tiles(vec2 p) {
  vec2 q = abs(fract(p * 4.6) - .5), o = abs(fract(p * 4.6 + .5) - .5);
  float star = min(max(q.x, q.y), (q.x + q.y) * .7071), cross = min(max(o.x, o.y), (o.x + o.y) * .7071);
  vec3 c = mix(vec3(.02, .15, .20), vec3(.60, .50, .38), smoothstep(.27, .31, star));
  c = mix(vec3(.45, .17, .03), c, smoothstep(.10, .13, cross));
  return mix(vec3(.62, .55, .44), c, smoothstep(.07, .10, star));
}
void main() {
  vec3 p = vAt, v = normalize(vRay);
  vec3 wall = vec3(v.x > 0. ? room.x : -room.x, v.y > 0. ? room.y : 0., -room.z);
  vec3 t3 = (wall - p) / v; float t = min(t3.x, min(t3.y, t3.z));
  vec3 q = p + v * t, n, c;
  vec2 s;
  vec3 tint = .82 + .3 * vec3(hash21(vec2(vOwn, 1.)), hash21(vec2(vOwn, 2.)) * .8, hash21(vec2(vOwn, 3.)) * .7);
  if (t == t3.y) {
    n = vec3(0., v.y > 0. ? -1. : 1., 0.);
    if (v.y > 0.) {
      // Cedar beams.
      float beam = smoothstep(.16, .20, abs(fract(q.z * 2.2) - .5));
      c = mix(vec3(.16, .065, .025), vec3(.045, .018, .010), beam);
    } else {
      // Bricks, and a rug that leads in.
      vec2 b = q.xz * vec2(3.2, 6.4); b.x += .5 * step(1., mod(b.y, 2.)); vec2 g = abs(fract(b) - .5);
      c = mix(vec3(.34, .13, .055), vec3(.15, .06, .03), smoothstep(.44, .48, max(g.x, g.y * .97)));
      c *= .8 + .4 * hash21(floor(b) + vOwn);
      vec2 r = vec2(q.x, q.z + 1.75);
      if (abs(r.x) < .62 && abs(r.y) < 1.2) {
        float edge = min(.62 - abs(r.x), 1.2 - abs(r.y));
        float knot = abs(fract(r.x * 2.4 + .5) - .5) + abs(fract(r.y * 2.4) - .5);
        vec3 base = mix(vec3(.42, .035, .025), vec3(.03, .07, .22), step(.5, hash21(vec2(vOwn, 7.))));
        c = mix(base, vec3(.72, .55, .34), smoothstep(.05, .03, abs(knot - .5)) + smoothstep(.09, .07, abs(knot - .22)) * .6);
        c = mix(vec3(.65, .28, .05), c, smoothstep(.07, .09, edge));
      }
    }
  } else {
    bool back = t == t3.z;
    n = back ? vec3(0., 0., 1.) : vec3(v.x > 0. ? -1. : 1., 0., 0.);
    s = back ? q.xy : q.zy;
    c = vec3(.62, .36, .17) * tint * (.86 + .28 * fbm2(s * 2.6 + vOwn));
    if (s.y < .92) c = tiles(s + vec2(.11, .03));
    c = mix(vec3(.16, .055, .025), c, smoothstep(.035, .045, abs(s.y - .95)));
    if (back) {
      // A niche in the far wall, with shelves and jars.
      vec2 k = vec2(s.x, s.y - 1.16); float round = k.y > .62 ? length(vec2(k.x, k.y - .62)) : abs(k.x);
      if (k.y > 0. && round < .42) {
        c = vec3(.20, .075, .035);
        float shelf = fract(k.y / .36), own = hash21(vec2(floor(k.y / .36), floor(k.x * 6.) + vOwn));
        float jar = abs(fract(k.x * 6.) - .5);
        if (shelf < .42 + own * .28 && jar < .36 - .3 * shelf * shelf) c = mix(vec3(.02, .17, .20), vec3(.55, .20, .04), step(.5, own));
        if (shelf < .09) c = vec3(.30, .12, .04);
      } else c = mix(vec3(.34, .22, .12), c, k.y > 0. ? smoothstep(.47, .49, round) : 1.);
    }
  }
  // One lamp lights it all, and corners keep their shade.
  vec3 l = lamp - q; float d = dot(l, l);
  float corner = smoothstep(0., .5, room.x - abs(q.x) + (n.x != 0. ? .5 : 0.)) * smoothstep(-.25, .45, q.y + (n.y != 0. ? 1. : 0.));
  c *= vec3(1., .66, .36) * (.16 + 2.5 * max(0., dot(n, l) / sqrt(d)) / (1. + d * .9)) * (.45 + .55 * corner) * 3.1;
  // The evening reaches a little way in.
  c += c * vec3(.5, .34, .5) * smoothstep(-1.1, 0., q.z) * .6;
  // The lantern itself: brass ribs around a flame.
  float near = dot(lamp - p, v);
  vec3 m = p + v * near - lamp; float off = length(m * vec3(1., .78, 1.));
  if (near > 0. && near < t) {
    float body = smoothstep(.155, .145, off);
    float rib = smoothstep(.10, .25, abs(fract(atan(m.x, .12) * 2.6) - .5)) * step(.02, abs(abs(m.y) - .07));
    c = mix(c, mix(vec3(.25, .09, .02), vec3(5.4, 3.1, 1.15) * (1.1 - off * 3.), rib), body);
    c += vec3(1., .50, .17) * (exp(-off * 5.2) * .8 + exp(-off * 1.7) * .16);
    if (m.y > .1 && abs(m.x) < .008) c = vec3(.05, .02, .01);
  }
  gl_FragColor = vec4(hazed(c, vWorld), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The rooms seen through the open doors of the Anas world. */
export default function Doorways() {
  const mesh = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => {
    const shape = new ShapeGeometry(arch(), 1);
    // What makes each room its own, and how tall its door is.
    const own = openings.flatMap(([, , , wide, spring], i) => [
      i * 3.7 + 1,
      spring / wide - 1,
    ]);
    shape.setAttribute(
      "aOwn",
      new InstancedBufferAttribute(Float32Array.from(own), 2)
    );
    return shape;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => {
    const at = new Object3D();
    openings.forEach(([x, y, z, wide, , turn], i) => {
      at.position.set(x, y, z);
      at.rotation.y = turn;
      at.scale.setScalar(wide);
      at.updateMatrix();
      mesh.current!.setMatrixAt(i, at.matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, openings.length]}
      frustumCulled={false}
    >
      <Shader
        uniforms={air}
        vertexShader={`attribute vec2 aOwn;
varying vec3 vAt, vRay, vWorld; varying float vOwn;
void main() {
  mat4 m = modelMatrix * instanceMatrix; float size = length(m[0].xyz);
  vec3 p = position; p.y += step(.5, p.y) * aOwn.y;
  vec4 w = m * vec4(p, 1.);
  vWorld = w.xyz; vOwn = aOwn.x;
  // Metres inside the room, with the sill as zero.
  vAt = p * size; vRay = transpose(mat3(m)) * (w.xyz - cameraPosition) / size;
  gl_Position = projectionMatrix * viewMatrix * w;
}`}
        fragmentShader={fragmentShader}
      />
    </instancedMesh>
  );
}
