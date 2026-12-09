import { skillsMoonRadius } from "../../lib/destinations";
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from "three";
import { getLunarRelief, randomSource, samples } from "./lunar-relief";
import { capabilities } from "../../lib/catalog/skills";

export const radius = 84;
export { skillsMoonRadius as moonSize } from "../../lib/destinations";
export const siteScale = skillsMoonRadius / radius;
export const sunlight = new Vector3(-0.82, 0.56, -0.38).normalize();
const craterPits = [
  [-6, 2, 2.1],
  [3.7, -1, 1.9],
  [8.4, 4.7, 2.4],
  [-2, -6.7, 1.5],
  [0.5, 6.1, 0.94],
  [5.2, -8, 3.0],
  [-8, -5, 2.4],
];

export function altitude(x: number, z: number) {
  const { height } = getLunarRelief();
  function relief(f: number) {
    const u = 103 + x * f,
      v = 178 + z * f,
      a = Math.floor(u),
      b = Math.floor(v),
      du = u - a,
      dv = v - b;
    const h = (i: number, j: number) => height[(j & 255) * samples + (i & 255)];
    return (
      (h(a, b) * (1 - du) + h(a + 1, b) * du) * (1 - dv) +
      (h(a, b + 1) * (1 - du) + h(a + 1, b + 1) * du) * dv
    );
  }
  const d = Math.hypot(x, z),
    az = Math.atan2(z, x);
  const rim = Math.exp(
    -(((d - 22 - 3.3 * Math.sin(3 * az) - 1.7 * Math.cos(7 * az)) / 4.8) ** 2)
  );
  const surface = Math.sqrt(Math.max(0, radius * radius - d * d)) - radius;
  let y =
    0.04 * (relief(3.4) - 4.4) +
    rim * (2.75 + 1.2 * Math.cos(az * 4) + 0.34 * relief(0.9));
  for (const [cx, cz, r] of craterPits) {
    const t = Math.hypot(x - cx, z - cz) / r;
    if (t < 1.7)
      y +=
        r *
        (0.12 * Math.exp(-((t - 1) ** 2) / 0.042) -
          0.2 * Math.max(0, 1 - t * t) ** 1.6);
  }
  // Sink the boundary under the orbital sphere so the landing patch has no
  // visible edge when the camera is still far above it.
  return surface + MathUtils.lerp(y, -0.32, MathUtils.smoothstep(d, 30, 41));
}

export function landingLayout(aspect: number) {
  const narrow = aspect < 0.9;
  const eye = narrow ? new Vector3(0, 3.6, 10.4) : new Vector3(0, 3.45, 9.6);
  const aim = narrow
    ? new Vector3(0, 0.7, -1.4)
    : new Vector3(0.05, 1.13, -1.1);
  const camera = new PerspectiveCamera(narrow ? 58 : 45, aspect, 0.01, 300);
  camera.position.copy(eye);
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  const slots = narrow
    ? [
        [0.22, 0.45],
        [0.73, 0.44],
        [0.39, 0.56],
        [0.79, 0.62],
        [0.18, 0.68],
        [0.35, 0.79],
        [0.74, 0.88],
      ]
    : [
        [0.18, 0.54],
        [0.335, 0.58],
        [0.49, 0.49],
        [0.62, 0.54],
        [0.78, 0.53],
        [0.32, 0.77],
        [0.655, 0.76],
      ];
  const scale = narrow ? Math.min(0.77, aspect * 1.29) : 1;
  // Who stands in each slot. Frontend takes a front-row place.
  const order = [5, 1, 2, 3, 4, 0, 6];
  const sites = slots.map(([x, y], i) => {
    const ray = new Vector3(x * 2 - 1, 1 - y * 2, 0.5)
      .unproject(camera)
      .sub(eye)
      .normalize();
    let distance = (0.37 * scale - eye.y) / ray.y;
    for (let j = 0; j < 3; j++)
      distance =
        (altitude(eye.x + ray.x * distance, eye.z + ray.z * distance) +
          0.35 * scale -
          eye.y) /
        ray.y;
    const p = eye.clone().addScaledVector(ray, distance);
    p.y = altitude(p.x, p.z);
    return {
      id: capabilities[order[i]].id,
      p,
      yaw: [-0.22, 0.26, -0.34, 0.32, -0.18, 0.23, -0.25][i],
      scale,
    };
  });
  return { eye, aim, sites, narrow, fov: camera.fov };
}

export function regolithTexture(orbital = false) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!,
    data = ctx.createImageData(512, 512);
  const { light, height } = getLunarRelief(),
    random = randomSource(87516);
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      const t = (y >> 1) * 256 + (x >> 1),
        v = orbital
          ? 65 + light[t] * 88 + height[t] * 6
          : 113 + light[t] * 12 + (height[t] - 4) * 2.3 + (random() - 0.5) * 40;
      const k = (y * 512 + x) * 4;
      data.data[k] = v * 0.995;
      data.data[k + 1] = v;
      data.data[k + 2] = v * 1.045;
      data.data[k + 3] = 255;
    }
  ctx.putImageData(data, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function terrainGeometry(low: boolean) {
  const n = low ? 110 : 188,
    positions: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const coord = (i: number) => {
    const u = (i / n) * 2 - 1;
    return Math.sign(u) * (Math.abs(u) * 10 + 48 * Math.abs(u) ** 2.25);
  };
  for (let row = 0; row <= n; row++)
    for (let col = 0; col <= n; col++) {
      const x = coord(col),
        z = coord(row),
        y = altitude(x, z);
      positions.push(x, y, z);
      uv.push(x * 0.17, z * 0.17);
      let occlusion = 0;
      for (const dist of [0.7, 2.3, 6, 12])
        occlusion = Math.max(
          occlusion,
          (altitude(x + sunlight.x * dist, z + sunlight.z * dist) - y) / dist -
            0.36
        );
      const shade = Math.max(0.43, 0.95 - occlusion * 0.62);
      colors.push(shade, shade * 0.975, shade * 0.96);
      // Stop the patch just past its sunk edge; farther out it flickers against the moon.
      if (row && col && Math.hypot(x, z) < 44) {
        const b = row * (n + 1) + col;
        indices.push(b - n - 2, b - 1, b, b - n - 2, b, b - n - 1);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function furnishings(
  layout: ReturnType<typeof landingLayout>,
  low: boolean
) {
  const group = new Group(),
    random = randomSource(66032);
  const alloy = new MeshStandardMaterial({
    color: 0xa6a398,
    metalness: 0.43,
    roughness: 0.54,
  });
  const orange = new MeshStandardMaterial({ color: 0xbc542c, roughness: 0.7 });
  const dark = new MeshStandardMaterial({ color: 0x292d36, roughness: 0.9 });
  const rockMat = new MeshStandardMaterial({
    color: 0x827e81,
    vertexColors: true,
    roughness: 1,
  });
  function pole(a: Vector3, b: Vector3, r: number, mat = alloy) {
    const delta = b.clone().sub(a),
      mesh = new Mesh(new CylinderGeometry(r, r, delta.length(), 6), mat);
    mesh.position.copy(a).lerp(b, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize());
    group.add(mesh);
  }
  const pos = (x: number, z: number, dy = 0) =>
    new Vector3(x, altitude(x, z) + dy, z);
  for (const [station, i] of [0, 2, 4].entries()) {
    const p = layout.sites[i].p;
    const x = p.x - 0.66,
      z = p.z - 1.5;
    const head = pos(x, z, station === 0 ? 1.63 : 0.94);
    for (let j = 0; j < 3; j++) {
      const a = (j * 2 * Math.PI) / 3;
      pole(pos(x + 0.34 * Math.cos(a), z + 0.34 * Math.sin(a)), head, 0.022);
    }
    pole(head, head.clone().add(new Vector3(0, 0.49, 0)), 0.039, dark);
    if (station === 0) {
      const dish = new Mesh(new ConeGeometry(0.27, 0.095, 22, 1, true), alloy);
      dish.material.side = DoubleSide;
      dish.position.copy(head).y += 0.5;
      dish.rotation.z = -0.64;
      group.add(dish);
      pole(
        head.clone().add(new Vector3(0, 0.34, 0)),
        head.clone().add(new Vector3(0.21, 0.77, 0)),
        0.013
      );
    } else {
      const cap = new Mesh(new BoxGeometry(0.12, 0.19, 0.1), orange);
      cap.position.copy(head).y += 0.48;
      group.add(cap);
    }
  }
  const rock = new DodecahedronGeometry(1, 1),
    attr = rock.getAttribute("position");
  for (let i = 0; i < attr.count; i++) {
    const x = attr.getX(i),
      y = attr.getY(i),
      z = attr.getZ(i);
    const r = 0.83 + 0.24 * Math.sin(x * 12 + y * 8 + z * 6);
    attr.setXYZ(i, x * r + y * 0.16, y * r, z * r);
  }
  rock.computeVertexNormals();
  const normals = rock.getAttribute("normal");
  const tint = [];
  const face = new Vector3(),
    radial = new Vector3();
  for (let i = 0; i < attr.count; i++) {
    radial.fromBufferAttribute(attr, i).normalize();
    face.fromBufferAttribute(normals, i).lerp(radial, 0.62).normalize();
    normals.setXYZ(i, face.x, face.y, face.z);
    const fleck = 0.77 + 0.16 * Math.sin(radial.x * 22 + radial.z * 8);
    tint.push(fleck * 0.98, fleck, fleck * 1.04);
  }
  rock.setAttribute("color", new Float32BufferAttribute(tint, 3));
  const count = low ? 360 : 950,
    stones = new InstancedMesh(rock, rockMat, count),
    dummy = new Object3D(),
    color = new Color();
  let placed = 0;
  for (let i = 0; i < count * 2 && placed < count; i++) {
    const x = (random() - 0.5) * 48,
      z = (random() - 0.54) * 47;
    if (
      layout.sites.some(
        (s) => Math.abs(s.p.x - x) < 1.05 && Math.abs(s.p.z - z) < 0.85
      )
    )
      continue;
    const radius = 0.036 + random() ** 5 * (Math.abs(z) > 11 ? 0.8 : 0.32);
    dummy.position.copy(pos(x, z, radius * 0.17));
    dummy.rotation.set(random() * 0.7, random() * 6.28, random() * 0.4);
    dummy.scale.set(radius * (1 + random() * 0.8), radius * 0.71, radius);
    dummy.updateMatrix();
    stones.setMatrixAt(placed, dummy.matrix);
    stones.setColorAt(placed++, color.setScalar(0.74 + random() * 0.25));
  }
  stones.count = placed;
  group.add(stones);
  // Paired survey lights follow the terrain between the instrument stations.
  const markers = new InstancedMesh(
    new CylinderGeometry(0.046, 0.068, 0.14, 6),
    new MeshBasicMaterial({ color: 0xffcd89 }),
    layout.sites.length * 2
  );
  layout.sites.forEach((site, index) => {
    for (let side = 0; side < 2; side++) {
      const x = site.p.x + (side ? 1 : -1) * site.scale;
      const z = site.p.z + 0.68 * site.scale;
      dummy.position.copy(pos(x, z, 0.07));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(site.scale);
      dummy.updateMatrix();
      markers.setMatrixAt(index * 2 + side, dummy.matrix);
    }
  });
  group.add(markers);
  // A low-cost contact shadow for every case also anchors it on low-spec GPUs.
  const tile = document.createElement("canvas");
  tile.width = tile.height = 96;
  const ctx = tile.getContext("2d")!;
  const grad = ctx.createRadialGradient(48, 48, 10, 48, 48, 48);
  grad.addColorStop(0, "rgba(8,9,14,.87)");
  grad.addColorStop(0.66, "rgba(8,9,14,.56)");
  grad.addColorStop(1, "rgba(8,9,14,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);
  const shade = new MeshBasicMaterial({
    map: new CanvasTexture(tile),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (const site of layout.sites) {
    const shadow = new Mesh(
      new PlaneGeometry(2.58 * site.scale, 1.68 * site.scale, 10, 8),
      shade
    );
    shadow.geometry.rotateX(-Math.PI / 2);
    shadow.geometry.rotateY(site.yaw);
    const a = shadow.geometry.getAttribute("position");
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i) + site.p.x + 0.19 * site.scale,
        z = a.getZ(i) + site.p.z + 0.1 * site.scale;
      a.setXYZ(i, x, altitude(x, z) + 0.025, z);
    }
    group.add(shadow);
  }
  return group;
}
