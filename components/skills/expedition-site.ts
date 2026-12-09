import {
  AdditiveBlending,
  BufferGeometry as Geometry,
  BufferAttribute,
  CanvasTexture,
  Color,
  CylinderGeometry,
  ShaderMaterial,
  DoubleSide,
  Points,
  PointsMaterial,
  MeshBasicMaterial,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
  type Material,
  type Texture,
  type BufferGeometry,
} from "three";
import { signalColors } from "./useExpedition";
import { chestKind, type ChestKind } from "./chest-kinds";
import {
  altitude,
  furnishings,
  landingLayout,
  regolithTexture,
  siteScale,
  terrainGeometry,
} from "./expedition-ground";
function beamTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const fade = ctx.createLinearGradient(0, 0, 0, 128);
  fade.addColorStop(0, "rgba(255,255,255,0)");
  fade.addColorStop(0.55, "rgba(255,255,255,.35)");
  fade.addColorStop(1, "rgba(255,255,255,1)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 4, 128);
  return new CanvasTexture(canvas);
}

function sparkTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  const dot = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  dot.addColorStop(0, "rgba(255,255,255,1)");
  dot.addColorStop(0.35, "rgba(255,255,255,.6)");
  dot.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = dot;
  ctx.fillRect(0, 0, 32, 32);
  return new CanvasTexture(canvas);
}

// Fixed spark directions so the burst looks the same on every open.
const sparkCount = 36;
const sparkDirections = new Float32Array(sparkCount * 3);
for (let i = 0; i < sparkCount; i++) {
  const a = i * 2.399963,
    rise = 0.35 + ((i * 7) % 11) / 11;
  sparkDirections.set(
    [Math.cos(a) * 0.55, rise * 1.3, Math.sin(a) * 0.4],
    i * 3
  );
}

// Each chest sits on a small spiral galaxy in the site's starlight palette:
// an inner and an outer colour.
const auraColors: Record<ChestKind, [string, string]> = {
  moon: ["#90cfdf", "#c6a0ff"],
  star: ["#e2e7ff", "#90cfdf"],
  astral: ["#c6a0ff", "#ffc1ed"],
  nebula: ["#c6a0ff", "#90cfdf"],
  pirate: ["#f5d4a3", "#c6a0ff"],
};

// Two slowly turning spiral arms, a soft haze and a few twinkling stars.
const galaxyShader = {
  vertexShader: `varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform float time; uniform float strength; uniform vec3 inner; uniform vec3 outer;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = (vUv - .5) * 2.;
  float r = length(p);
  float angle = atan(p.y, p.x);
  float arms = pow(.5 + .5 * sin(2. * (angle - time * .22) + log(r + .04) * 4.5), 4.);
  float band = smoothstep(1., .35, r) * smoothstep(.1, .5, r);
  float haze = smoothstep(1., 0., r);
  vec2 cell = floor(p * 30.);
  float h = hash(cell);
  float dot = smoothstep(.32, 0., length(fract(p * 30.) - .5)) * step(.965, h);
  float twinkle = dot * (.5 + .5 * sin(time * 2.2 + h * 60.)) * band;
  vec3 color = mix(inner, outer, smoothstep(.25, .95, r));
  float light = arms * band * .8 + haze * haze * .16 + twinkle;
  gl_FragColor = vec4(color * light * strength, 1.);
}`,
};

// Star motes drifting up around a closed chest: angle, radius, phase, speed.
const moteCount = 22;
const moteSeeds = Array.from({ length: moteCount }, (_, i) => [
  i * 2.399963,
  0.78 + ((i * 5) % 7) / 18,
  ((i * 37) % 100) / 100,
  0.07 + ((i * 3) % 5) / 60,
]);

const easeOutBack = (t: number) =>
  1 + 2.9 * Math.pow(t - 1, 3) + 1.9 * Math.pow(t - 1, 2);
const unit = (v: number, from: number, span: number) =>
  MathUtils.clamp((v - from) / span, 0, 1);

export function createSite(
  asset: Group,
  aspect: number,
  low: boolean,
  reflections?: Texture
) {
  const layout = landingLayout(aspect),
    group = new Group(),
    props = furnishings(layout, low);
  const tile = regolithTexture();
  const ground = new Mesh(
    terrainGeometry(low),
    new MeshStandardMaterial({
      map: tile,
      bumpMap: low ? null : tile,
      bumpScale: 0.000016,
      vertexColors: true,
      roughness: 0.99,
    })
  );
  ground.receiveShadow = true;
  group.add(ground, props);
  const disposable = new Set<BufferGeometry | Material | Texture>();
  const beamGeometry = new CylinderGeometry(0.5, 0.34, 2.4, 24, 1, true);
  beamGeometry.translate(0, 1.2, 0);
  const beamMap = beamTexture();
  const sparkMap = sparkTexture();
  disposable.add(sparkMap);
  const auraGeometry = new PlaneGeometry(3.3, 2.5);
  auraGeometry.rotateX(-Math.PI / 2);
  auraGeometry.translate(0, 0.04, 0);
  const time = { value: 0 };
  disposable.add(auraGeometry);
  disposable.add(beamGeometry).add(beamMap);
  const cases = layout.sites.map((site) => {
    const body = new Group();
    body.position.copy(site.p);
    body.rotation.y = site.yaw;
    body.scale.setScalar(site.scale);
    // Align to the local slope, then seat the lowest corner on the ground.
    const slopeX =
      (altitude(site.p.x + 0.4, site.p.z) -
        altitude(site.p.x - 0.4, site.p.z)) /
      0.8;
    const slopeZ =
      (altitude(site.p.x, site.p.z + 0.3) -
        altitude(site.p.x, site.p.z - 0.3)) /
      0.6;
    body.rotation.order = "ZXY";
    body.rotation.z = Math.atan(slopeX);
    body.rotation.x = -Math.atan(slopeZ);
    let lift = -Infinity;
    for (const x of [-0.56, 0.56]) {
      for (const z of [-0.32, 0.32]) {
        const foot = new Vector3(x, 0, z)
          .multiplyScalar(site.scale)
          .applyEuler(body.rotation)
          .add(site.p);
        lift = Math.max(lift, altitude(foot.x, foot.z) - foot.y);
      }
    }
    body.position.y += lift - 0.022;
    const kind = chestKind[site.id],
      [inner, outer] = auraColors[kind].map((c) => new Color(c)),
      auraColor = inner;
    const tints = new Map<Material, MeshStandardMaterial>();
    const tint = (mat: Material) => {
      if (!(mat instanceof MeshStandardMaterial)) return mat;
      if (!tints.has(mat)) {
        const painted = mat.clone();
        // Chests carry a baked, hand-painted texture; metal and gems also
        // pick up reflections, wood only a faint sheen.
        const metal = mat.name.startsWith("Metal"),
          stone = mat.name.startsWith("Gem");
        painted.envMap = reflections ?? null;
        // Settle the paint into the night: the moon's sun is strong.
        if (mat.map) painted.color.multiplyScalar(metal || stone ? 0.88 : 0.76);
        painted.envMapIntensity = metal
          ? 0.45
          : stone
            ? 0.8
            : mat.map
              ? 0.1
              : 0.35;
        if (mat.name.startsWith("Chest glow")) {
          // Only the light shows, in the skill's colour.
          painted.map = null;
          painted.color.set("#15161f");
          painted.emissive.set(signalColors[site.id]);
        } else if (metal) painted.emissive.copy(auraColor);
        else {
          // Lit from within by its own paint, so it still reads at night.
          painted.emissive.set("#ffffff");
          painted.emissiveMap = painted.map;
          if (!mat.map) painted.emissive.copy(painted.color);
        }
        disposable.add(painted);
        tints.set(mat, painted);
      }
      return tints.get(mat)!;
    };
    const parts = [
      "Chassis_" + kind,
      "HingedLid_" + kind,
      "Payload_" + site.id,
    ].map((name) => {
      const part = asset.getObjectByName(name)!.clone(true);
      part.traverse((o) => {
        if (o instanceof Mesh) {
          o.material = Array.isArray(o.material)
            ? o.material.map(tint)
            : tint(o.material);
          o.castShadow = !low;
          o.receiveShadow = !low;
        }
      });
      body.add(part);
      return part;
    });
    const glow = [...tints.values()];
    const auraMaterial = new ShaderMaterial({
      ...galaxyShader,
      uniforms: {
        time,
        strength: { value: 1 },
        inner: { value: inner },
        outer: { value: outer },
      },
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const aura = new Mesh(auraGeometry, auraMaterial);
    aura.visible = !low;
    aura.renderOrder = -1;
    const moteGeometry = new Geometry();
    moteGeometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(moteCount * 3), 3)
    );
    moteGeometry.setAttribute(
      "color",
      new BufferAttribute(new Float32Array(moteCount * 3), 3)
    );
    const moteMaterial = new PointsMaterial({
      size: 0.09 * siteScale * site.scale,
      map: sparkMap,
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const motes = new Points(moteGeometry, moteMaterial);
    motes.visible = !low;
    motes.frustumCulled = false;
    body.add(aura, motes);
    disposable.add(auraMaterial).add(moteGeometry).add(moteMaterial);
    const rest = { x: body.rotation.x, z: body.rotation.z };
    const beamMaterial = new MeshBasicMaterial({
      color: signalColors[site.id],
      map: beamMap,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    });
    const beam = new Mesh(beamGeometry, beamMaterial);
    beam.position.y = 0.45;
    beam.visible = false;
    const sparkGeometry = new Geometry();
    sparkGeometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(sparkCount * 3), 3)
    );
    const sparkMaterial = new PointsMaterial({
      color: "#e2e7ff",
      // Point size ignores object scale, so apply the site scale here.
      size: 0.07 * siteScale * site.scale,
      map: sparkMap,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const sparks = new Points(sparkGeometry, sparkMaterial);
    sparks.position.y = 0.55;
    sparks.visible = false;
    sparks.frustumCulled = false;
    body.add(beam, sparks);
    disposable.add(beamMaterial).add(sparkGeometry).add(sparkMaterial);
    parts[2].userData.rest = parts[2].position.y;
    group.add(body);
    return {
      ...site,
      body,
      /** Pose the chest for an opening progress from 0 (shut) to 1 (open). */
      animate(open: number, hovered: boolean, opening: boolean, now: number) {
        const [lid, payload] = [parts[1], parts[2]];
        // Anticipation: the chest rattles and squashes before the lid bursts.
        const shake =
          opening && open < 0.22 ? Math.sin((Math.PI * open) / 0.22) : 0;
        body.rotation.z = rest.z + 0.05 * shake * Math.sin(open * 120);
        body.rotation.x = rest.x + 0.02 * shake * Math.cos(open * 95);
        body.scale.set(
          site.scale * (1 + 0.04 * shake),
          site.scale * (1 - 0.07 * shake),
          site.scale * (1 + 0.04 * shake)
        );
        const burst = unit(open, 0.2, 0.36),
          rise = unit(open, 0.32, 0.55);
        lid.rotation.x = opening
          ? -1.9 * easeOutBack(burst)
          : -1.9 * MathUtils.smootherstep(open, 0.1, 1);
        payload.position.y =
          payload.userData.rest + 0.4 * (opening ? easeOutBack(rise) : rise);
        payload.rotation.y = opening ? 2 * Math.PI * Math.pow(1 - rise, 3) : 0;
        for (const m of glow) {
          m.emissiveIntensity = m.name.startsWith("Chest glow")
            ? 0.9 * MathUtils.smoothstep(open, 0.2, 0.6)
            : m.name.startsWith("Metal")
              ? hovered
                ? 0.12
                : 0.03
              : m.name.startsWith("Gem")
                ? hovered
                  ? 1.3
                  : 0.6
                : hovered
                  ? 0.1
                  : 0.05;
        }
        time.value = now;
        const calm = 1 - 0.6 * MathUtils.smoothstep(open, 0, 0.4);
        auraMaterial.uniforms.strength.value = (hovered ? 3.6 : 2) * calm;
        if (!low) {
          const spot = moteGeometry.getAttribute("position"),
            tone = moteGeometry.getAttribute("color");
          moteSeeds.forEach(([a, r, phase, speed], i) => {
            const t = (now * speed * (hovered ? 2 : 1) + phase) % 1,
              light = Math.sin(Math.PI * t) * calm * (hovered ? 1 : 0.6),
              c = i % 2 ? inner : outer;
            spot.setXYZ(
              i,
              Math.cos(a + t) * r,
              0.08 + t * 1.3,
              Math.sin(a + t) * r * 0.72
            );
            tone.setXYZ(i, c.r * light, c.g * light, c.b * light);
          });
          spot.needsUpdate = tone.needsUpdate = true;
        }
        beam.visible = open > 0.28;
        beamMaterial.opacity =
          0.4 * MathUtils.smoothstep(open, 0.3, 0.62) -
          0.26 * MathUtils.smoothstep(open, 0.7, 1);
        beam.scale.set(
          1,
          0.25 + 0.75 * MathUtils.smoothstep(open, 0.3, 0.75),
          1
        );
        // Sparks fly out once while the lid opens, then fade.
        const k = MathUtils.smoothstep(open, 0.35, 1);
        sparks.visible = k > 0 && k < 1;
        sparkMaterial.opacity = Math.sin(Math.PI * k);
        if (!sparks.visible) return;
        const spot = sparkGeometry.getAttribute("position");
        for (let i = 0; i < sparkCount; i++)
          spot.setXYZ(
            i,
            sparkDirections[i * 3] * k,
            sparkDirections[i * 3 + 1] * k - 0.45 * k * k,
            sparkDirections[i * 3 + 2] * k
          );
        spot.needsUpdate = true;
      },
    };
  });
  for (const obj of [ground, props])
    obj.traverse((o) => {
      if (o instanceof Mesh) {
        disposable.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          disposable.add(m);
          if (m.map) disposable.add(m.map);
        }
      }
    });
  return {
    layout,
    group,
    cases,
    dispose: () => disposable.forEach((item) => item.dispose()),
  };
}
