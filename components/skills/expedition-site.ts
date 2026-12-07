import {
  CanvasTexture,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Group,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Material,
  type Texture,
  type BufferGeometry,
} from "three";
import { signalColors, type SkillId } from "./useExpedition";
import {
  altitude,
  furnishings,
  landingLayout,
  regolithTexture,
  terrainGeometry,
} from "./expedition-ground";
const caseMarks: Record<SkillId, string> = {
  frontend: "FRONTEND",
  backend: "DATA",
  mobile: "MOBILE",
  tools: "TOOLS",
  quality: "TEST",
  design: "DESIGN",
  ai: "AI",
};

function casePlate(id: SkillId) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 144;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#222b32";
  ctx.fillRect(0, 0, 384, 144);
  ctx.fillStyle = signalColors[id];
  ctx.fillRect(14, 16, 356, 8);
  ctx.font = "bold 62px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f1eedf";
  ctx.fillText(caseMarks[id], 192, 85, 346);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshBasicMaterial({ map, toneMapped: false });
}

export function createSite(asset: Group, aspect: number, low: boolean) {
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
  const plateGeometry = new PlaneGeometry(1, 1);
  disposable.add(plateGeometry);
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
    const tints = new Map<Material, Material>();
    const tint = (mat: Material) => {
      if (
        mat.name !== "Safety enamel" ||
        !(mat instanceof MeshStandardMaterial)
      )
        return mat;
      if (!tints.has(mat)) {
        const painted = mat.clone();
        painted.color.set(signalColors[site.id]);
        painted.emissive.set(signalColors[site.id]);
        painted.emissiveIntensity = 0.045;
        disposable.add(painted);
        tints.set(mat, painted);
      }
      return tints.get(mat)!;
    };
    const parts = [
      "Chassis",
      "HingedLid",
      "LatchLeft",
      "LatchRight",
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
    const plate = casePlate(site.id);
    disposable.add(plate);
    disposable.add(plate.map!);
    const outer = new Mesh(plateGeometry, plate);
    outer.position.set(0.435, 0.143, 0.435);
    outer.scale.set(0.34, 0.128, 1);
    outer.rotation.x = -Math.PI / 2;
    const inner = new Mesh(plateGeometry, plate);
    inner.position.set(0, -0.049, 0.438);
    inner.scale.set(0.56, 0.21, 1);
    inner.rotation.x = Math.PI / 2;
    parts[1].add(outer, inner);
    group.add(body);
    return {
      ...site,
      body,
      lid: parts[1],
      payload: parts[4],
      stowedHeight: parts[4].position.y,
      latches: parts.slice(2, 4),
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
