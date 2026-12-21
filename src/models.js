// Hình học thủ công (low-poly, màu theo đỉnh) và vật liệu instanced dùng chung.
import * as THREE from 'three';
import { mapLevels } from './lodSimplify.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shared, atmosphereGLSL } from './shaders.js';

// glow = 1: cửa sổ/đèn sáng về đêm. tint = 1: nhận màu riêng của instance.
export function part(geo, color, { x = 0, y = 0, z = 0, ry = 0, rx = 0, glow = 0, tint = 0 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  const c = new THREE.Color(color);
  const col = new Float32Array(n * 3), fx = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    col.set([c.r, c.g, c.b], i * 3);
    fx.set([glow, tint], i * 2);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('fx', new THREE.BufferAttribute(fx, 2));
  return g;
}

export const merge = (parts) => mergeGeometries(parts);

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 6) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);

// mái đầu hồi
function gable(w, h, d) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
}
// mái ngói kiểu đình: chóp cụt 4 cạnh
function hipRoof(w, h, d) {
  const g = new THREE.CylinderGeometry(0.28, 0.72, h, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w, 1, d);
  return g;
}

// băm vị trí đỉnh -> 0..1, để đỉnh trùng nhau bị đẩy giống nhau (không hở lưới)
const jitter = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

// tán lá: khối cầu sần, pháp tuyến mềm, tối dần phía dưới
function leaves(r, color, { x = 0, y = 0, z = 0, detail = 1, squash = 0.88 } = {}) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.78 + 0.44 * jitter(+(p.getX(i) + x).toFixed(3), +p.getY(i).toFixed(3), +(p.getZ(i) + z).toFixed(3));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * squash, p.getZ(i) * k);
  }
  const out = part(g, color, { x, y, z });
  shadeSoft(out, x, y, z, r);
  return out;
}

function shadeSoft(g, cx, cy, cz, r) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) - cx, p.getY(i) - cy, p.getZ(i) - cz);
    const up = v.y / r;
    v.normalize();
    // pha pháp tuyến cầu (mềm) với pháp tuyến mặt (giữ khối)
    v.multiplyScalar(0.75).add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(0.25)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    const k = THREE.MathUtils.clamp(0.9 + up * 0.32 + (jitter(i, 1, 2) - 0.5) * 0.14, 0.55, 1.3);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
}

// một tầng lá kim: nón mép răng cưa rủ xuống
function needles(r, h, color, y, seg = 7) {
  const g = new THREE.ConeGeometry(r, h, seg, 1, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) continue;
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const tooth = Math.round((a / (Math.PI * 2)) * seg + seg) % seg % 2;
    const k = tooth ? 1.16 : 0.74;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) - (tooth ? h * 0.1 : -h * 0.04), p.getZ(i) * k);
  }
  const out = part(g, color, { y });
  const pos = out.attributes.position, c = out.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const k = pos.getY(i) > y ? 1.18 : 0.82;
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return out;
}

// bụi tre: thân thon ngả nhẹ ra ngoài, lá mảnh mọc thành chùm rủ xuống ở nửa trên
function bambooClump() {
  let seed = 77;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const up = new THREE.Vector3(0, 1, 0);
  const parts = [];
  const culms = [[0, 0, 1.95, 0], [0.16, 0.08, 1.65, 0.6], [-0.14, 0.12, 1.8, 2.2], [0.05, -0.17, 1.5, 4.1], [-0.18, -0.1, 1.3, 5.3], [0.2, -0.12, 1.2, 3.3]];
  for (const [x, z, h, a] of culms) {
    const lean = 0.06 + rnd() * 0.1;
    const dir = new THREE.Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize();
    const g = cyl(0.02, 0.03, h, 5).translate(0, h / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    parts.push(part(g, 0x8aa646, { x, z }));
    for (const t of [0.48, 0.62, 0.74, 0.85, 0.96]) {
      const base = dir.clone().multiplyScalar(h * t).add(new THREE.Vector3(x, 0, z));
      for (let k = 0; k < 7; k++) {
        const b = rnd() * Math.PI * 2;
        const L = 0.17 + rnd() * 0.11;
        const d = new THREE.Vector3(Math.cos(b), -0.25 - rnd() * 0.3, Math.sin(b)).normalize();
        const side = new THREE.Vector3(-Math.sin(b), 0, Math.cos(b)).multiplyScalar(0.028);
        const tip = base.clone().addScaledVector(d, L);
        const leaf = new THREE.BufferGeometry();
        leaf.setAttribute('position', new THREE.Float32BufferAttribute([...base.clone().sub(side).toArray(), ...base.clone().add(side).toArray(), ...tip.toArray()], 3));
        leaf.computeVertexNormals();
        parts.push(part(leaf, [0x5c8a34, 0x6f9e3c, 0x4e7c2c][k % 3]));
      }
    }
  }
  return merge(parts);
}

export function treeModels() {
  const trunk = (h, r = 0.07) => part(cyl(r * 0.7, r, h, 5), 0x5a4030, { y: h / 2 });
  return {
    pine: merge([trunk(0.55), needles(0.56, 0.78, 0x2f5a37, 0.78), needles(0.44, 0.72, 0x376640, 1.22), needles(0.3, 0.66, 0x407248, 1.66)]),
    snowPine: merge([trunk(0.55), needles(0.56, 0.78, 0x3a574c, 0.78), needles(0.44, 0.72, 0x7b928a, 1.22), needles(0.3, 0.66, 0xdde8ee, 1.66)]),
    broad: merge([
      trunk(0.78),
      leaves(0.56, 0x497e2e, { y: 1.12, detail: 1 }),
      leaves(0.37, 0x5f9438, { x: 0.36, y: 1.34, z: 0.1, detail: 0 }),
      leaves(0.34, 0x3f702b, { x: -0.34, y: 1.2, z: -0.16, detail: 0 }),
      leaves(0.3, 0x6a9c3c, { x: -0.05, y: 1.55, z: 0.12, detail: 0 }),
    ]),
    palm: merge([
      trunk(1.45, 0.08),
      ...[0, 1, 2, 3, 4, 5].map((i) => {
        const g = cone(0.14, 0.85, 3);
        g.rotateZ(-1.9);
        g.translate(0.4, 0, 0);
        return part(g, 0x4f8a34, { y: 1.45, ry: (i / 6) * Math.PI * 2 });
      }),
    ]),
    cactus: merge([
      part(cyl(0.11, 0.13, 1.0, 6), 0x5d8247, { y: 0.5 }),
      part(cyl(0.07, 0.07, 0.4, 5), 0x5d8247, { x: 0.22, y: 0.7 }),
      part(box(0.24, 0.1, 0.1), 0x5d8247, { x: 0.12, y: 0.52 }),
      part(cyl(0.06, 0.06, 0.32, 5), 0x678d4e, { x: -0.2, y: 0.55 }),
      part(box(0.2, 0.09, 0.09), 0x678d4e, { x: -0.1, y: 0.4 }),
    ]),
    rock: merge([part(new THREE.DodecahedronGeometry(0.45, 0), 0x8d847a, { y: 0.18, tint: 1 })]),
    blossom: merge([
      trunk(0.72),
      leaves(0.45, 0xf2a7c0, { y: 1.05, squash: 0.75 }),
      leaves(0.33, 0xffcbdc, { x: 0.38, y: 1.2, detail: 0 }),
      leaves(0.3, 0xe98fb0, { x: -0.34, y: 1.14, z: 0.18, detail: 0 }),
      leaves(0.25, 0xffd9e5, { x: 0.02, y: 1.38, z: -0.2, detail: 0 }),
    ]),
    maple: merge([
      trunk(0.75),
      leaves(0.5, 0xc4502a, { y: 1.12 }),
      leaves(0.35, 0xe2902e, { x: 0.3, y: 1.4, z: 0.1, detail: 0 }),
      leaves(0.33, 0xa83a26, { x: -0.32, y: 1.24, z: -0.14, detail: 0 }),
    ]),
    bamboo: bambooClump(),
    cypress: merge([trunk(0.35), part(new THREE.ConeGeometry(0.27, 1.9, 6), 0x2c5236, { y: 1.25 })]),
    giant: merge([
      part(cyl(0.16, 0.3, 1.2, 7), 0x5a4030, { y: 0.6 }),
      ...[[0, 1.75, 0, 0.85], [0.7, 1.45, 0.2, 0.55], [-0.65, 1.5, -0.25, 0.58], [0.1, 1.45, -0.7, 0.5], [-0.15, 1.5, 0.68, 0.52], [0.15, 2.3, 0.05, 0.5]].map(([x, y, z, r], i) =>
        leaves(r, [0x3f6f2c, 0x4f8034, 0x376228][i % 3], { x, y, z, detail: i ? 0 : 1 }),
      ),
    ]),
  };
}

// bản rút gọn cho cây ở xa (~1/5 số tam giác)
export function treeModelsFar() {
  const c = (r, h, color, y) => part(new THREE.ConeGeometry(r, h, 4, 1, true), color, { y });
  const blob = (color, y, r, sy = 1) => {
    const g = new THREE.OctahedronGeometry(r, 0);
    g.scale(1, sy, 1);
    return part(g, color, { y });
  };
  return {
    pine: merge([c(0.55, 1.8, 0x34593a, 1.1)]),
    snowPine: merge([c(0.55, 1.8, 0x718780, 1.1)]),
    broad: merge([blob(0x4c7c30, 1.1, 0.7)]),
    palm: merge([c(0.07, 1.4, 0x5a4030, 0.7), blob(0x4f8a34, 1.45, 0.65, 0.3)]),
    cactus: merge([c(0.18, 1.1, 0x5d8247, 0.55)]),
    blossom: merge([blob(0xf2a7c0, 1.05, 0.62)]),
    maple: merge([blob(0xc65a2a, 1.12, 0.66)]),
    bamboo: merge([blob(0x628e36, 1.2, 0.4, 1.9)]),
    cypress: merge([c(0.27, 2.0, 0x2c5236, 1.15)]),
    giant: merge([blob(0x437230, 1.6, 1.25, 0.85)]),
    rock: merge([blob(0x8d847a, 0.18, 0.5, 0.7)].map((g) => { for (let i = 0; i < g.attributes.fx.count; i++) g.attributes.fx.setY(i, 1); return g; })),
  };
}

export function buildingModels() {
  const windows = (w, d, y) => [
    part(box(0.16, 0.2, 0.02), 0x4a3020, { x: -w * 0.24, y, z: d / 2 + 0.006, glow: 1 }),
    part(box(0.16, 0.2, 0.02), 0x4a3020, { x: w * 0.24, y, z: d / 2 + 0.006, glow: 1 }),
    part(box(0.02, 0.2, 0.16), 0x4a3020, { x: w / 2 + 0.006, y, glow: 1 }),
    part(box(0.02, 0.2, 0.16), 0x4a3020, { x: -w / 2 - 0.006, y, glow: 1 }),
  ];
  const house = merge([
    part(box(1.1, 0.62, 0.8), 0xe6d8bd, { y: 0.31 }),
    part(gable(1.0, 0.48, 1.34), 0xffffff, { y: 0.62, ry: Math.PI / 2, tint: 1 }),
    ...windows(1.1, 0.8, 0.32),
  ]);
  const hall = merge([
    part(box(1.7, 0.14, 1.2), 0x9a9286, { y: 0.07 }),
    part(box(1.4, 0.7, 0.9), 0xa8402f, { y: 0.49 }),
    part(hipRoof(1.9, 0.34, 1.4), 0xffffff, { y: 0.98, tint: 1 }),
    part(box(0.9, 0.34, 0.55), 0xe6d8bd, { y: 1.3 }),
    part(hipRoof(1.35, 0.42, 0.95), 0xffffff, { y: 1.66, tint: 1 }),
    ...windows(1.4, 0.9, 0.5),
  ]);
  const adobe = merge([
    part(box(1.0, 0.7, 0.9), 0xffffff, { y: 0.35, tint: 1 }),
    part(box(1.06, 0.09, 0.96), 0xb58a5c, { y: 0.74 }),
    part(box(0.45, 0.35, 0.45), 0xffffff, { x: 0.2, y: 0.95, z: -0.18, tint: 1 }),
    ...windows(1.0, 0.9, 0.35),
  ]);
  const pagodaParts = [part(box(2.6, 0.5, 2.6), 0x9a9286, { y: 0.25 })];
  let y = 0.5;
  for (let i = 0; i < 5; i++) {
    const w = 1.7 - i * 0.24;
    pagodaParts.push(part(box(w, 0.78, w), 0xa8402f, { y: y + 0.39 }));
    pagodaParts.push(part(box(w * 0.3, 0.3, w + 0.02), 0x4a3020, { y: y + 0.38, glow: 1 }));
    pagodaParts.push(part(box(w + 0.02, 0.3, w * 0.3), 0x4a3020, { y: y + 0.38, glow: 1 }));
    pagodaParts.push(part(hipRoof(w * 1.8, 0.34, w * 1.8), 0xffffff, { y: y + 0.94, tint: 1 }));
    y += 1.08;
  }
  pagodaParts.push(part(cone(0.14, 1.1, 6), 0xe8b84a, { y: y + 0.55 }));
  const wall = merge([
    part(box(1, 1.3, 0.55), 0xffffff, { y: 0.35, tint: 1 }),
    part(box(0.22, 0.22, 0.6), 0xffffff, { x: -0.25, y: 1.1, tint: 1 }),
    part(box(0.22, 0.22, 0.6), 0xffffff, { x: 0.25, y: 1.1, tint: 1 }),
  ]);
  const tower = merge([
    part(box(1.3, 2.0, 1.3), 0xffffff, { y: 0.7, tint: 1 }), // đá thân tháp theo màu tường thành
    part(box(1.0, 0.55, 1.0), 0xa8402f, { y: 1.97 }),
    part(box(0.4, 0.28, 1.02), 0x4a3020, { y: 1.97, glow: 1 }),
    part(hipRoof(1.8, 0.55, 1.8), 0x3d5a66, { y: 2.5 }),
  ]);
  // thân thuyền: mũi nhọn, đuôi vuông (mũi hướng +x)
  const hullShape = (len, wide) =>
    new THREE.Shape([[-len * 0.5, -wide * 0.7], [len * 0.15, -wide], [len * 0.62, 0], [len * 0.15, wide], [-len * 0.5, wide * 0.7]].map(([x, y]) => new THREE.Vector2(x, y)));
  const slab = (len, wide, h) => new THREE.ExtrudeGeometry(hullShape(len, wide), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
  // buồm cong căng gió
  const sail = (w, h) => {
    const g = new THREE.PlaneGeometry(w, h, 6, 4).rotateY(Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getZ(i) / w, v = p.getY(i) / h;
      p.setX(i, (0.25 - u * u) * (1 - v * v * 2.4) * 0.75);
    }
    return g;
  };
  // vệt rẽ sóng phía sau
  const wake = (side) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.75, 0, 0.06 * side, -2.6, 0, 0.85 * side, -2.6, 0, 0.62 * side], 3));
    return g;
  };
  const boat = merge([
    part(slab(1.25, 0.22, 0.12), 0x4e321f, { y: -0.02 }),
    part(slab(1.42, 0.29, 0.14), 0x8a5a34, { y: 0.09 }),
    part(slab(1.25, 0.22, 0.02), 0xc29a68, { y: 0.23 }),
    part(box(0.34, 0.18, 0.3), 0xd8c8a4, { x: -0.45, y: 0.33 }),
    part(box(0.4, 0.05, 0.36), 0x7a3a28, { x: -0.45, y: 0.44 }),
    part(cyl(0.022, 0.028, 1.45, 5), 0x4a3525, { x: 0.08, y: 0.95 }),
    part(sail(0.82, 0.95), 0xffffff, { x: 0.02, y: 1.07, tint: 1 }),
    part(cyl(0.016, 0.02, 0.9, 4), 0x4a3525, { x: 0.52, y: 0.68 }),
    part(sail(0.46, 0.55), 0xffffff, { x: 0.48, y: 0.74, tint: 1 }),
    part(wake(1), 0xdcecf2, { y: 0.03 }),
    part(wake(-1), 0xdcecf2, { y: 0.03 }),
  ]);
  const tent = merge([part(cone(0.7, 0.75, 6), 0xffffff, { y: 0.37, tint: 1 }), part(cyl(0.02, 0.02, 0.3, 4), 0x4a3525, { y: 0.85 })]);
  const hay = merge([part(cyl(0.34, 0.4, 0.4, 7), 0xd8b04e, { y: 0.2 }), part(cone(0.4, 0.38, 7), 0xc79c3a, { y: 0.58 })]);
  const fence = merge([
    part(box(1.0, 0.045, 0.035), 0x7a5a3a, { y: 0.24 }),
    part(box(1.0, 0.045, 0.035), 0x7a5a3a, { y: 0.12 }),
    ...[-0.45, 0, 0.45].map((x) => part(box(0.06, 0.32, 0.06), 0x6a4a2e, { x, y: 0.14 })),
  ]);
  const windmill = merge([
    part(cyl(0.42, 0.68, 2.2, 8), 0xe8ddc6, { y: 1.1 }),
    part(cone(0.58, 0.6, 8), 0xffffff, { y: 2.5, tint: 1 }),
    part(box(0.16, 0.16, 0.4), 0x4a3525, { y: 2.05, z: 0.5 }),
    part(box(0.2, 0.36, 0.04), 0x4a3020, { y: 0.45, z: 0.63, glow: 1 }),
  ]);
  const blades = merge(
    [0, 1, 2, 3].flatMap((i) => {
      const arm = box(0.05, 1.5, 0.04);
      arm.translate(0, 0.75, 0);
      arm.rotateZ((i * Math.PI) / 2);
      const sail = box(0.3, 1.05, 0.02);
      sail.translate(0.17, 0.92, 0);
      sail.rotateZ((i * Math.PI) / 2);
      return [part(arm, 0x5a4030), part(sail, 0xf3ecd8)];
    }),
  );
  // cầu: dài 1 đơn vị theo trục x, kéo giãn khi đặt
  const bridge = merge([
    part(box(1, 0.16, 1.0), 0x9a8f7e, { y: 0.5 }),
    part(box(1, 0.2, 0.08), 0xb5aa96, { y: 0.66, z: 0.5 }),
    part(box(1, 0.2, 0.08), 0xb5aa96, { y: 0.66, z: -0.5 }),
    ...[-0.3, 0, 0.3].map((x) => part(box(0.07, 0.9, 0.9), 0x83796a, { x, y: 0.05 })),
    // lan can đỏ với cột đèn
    ...[-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45].flatMap((x) => [-0.5, 0.5].map((z) => part(box(0.022, 0.34, 0.1), 0xa8402f, { x, y: 0.82, z }))),
    ...[-0.45, 0.45].flatMap((x) => [-0.5, 0.5].map((z) => part(box(0.02, 0.14, 0.14), 0x6a3020, { x, y: 1.05, z, glow: 1 }))),
    ...[-0.5, 0.5].map((z) => part(box(1, 0.05, 0.07), 0xa8402f, { y: 0.98, z })),
  ]);
  const dock = merge([
    part(box(3, 0.09, 0.55), 0x8a6840, { y: 0.24 }),
    ...[-1.35, -0.45, 0.45, 1.35].flatMap((x) => [-0.22, 0.22].map((z) => part(cyl(0.06, 0.06, 0.9, 5), 0x5a4028, { x, y: -0.1, z }))),
  ]);
  const lighthouse = merge([
    part(cyl(0.55, 0.8, 0.8, 8), 0x8d847a, { y: 0.4 }),
    part(cyl(0.3, 0.46, 2.4, 10), 0xf4f0e6, { y: 2.0 }),
    part(cyl(0.37, 0.4, 0.5, 10), 0xc0392b, { y: 1.9 }),
    part(cyl(0.28, 0.28, 0.42, 8), 0xffe9a0, { y: 3.4, glow: 1 }),
    part(cone(0.42, 0.42, 10), 0xc0392b, { y: 3.82 }),
  ]);
  const flag = merge([part(cyl(0.025, 0.025, 1.2, 4), 0x4a3525, { y: 0.6 }), part(box(0.6, 0.36, 0.015), 0xffffff, { x: 0.31, y: 1.0, tint: 1 })]);
  const stall = merge([
    part(box(0.7, 0.3, 0.45), 0x8a6840, { y: 0.15 }),
    ...[-0.33, 0.33].map((x) => part(box(0.04, 0.75, 0.04), 0x5a4028, { x, y: 0.38, z: -0.2 })),
    part(box(0.86, 0.05, 0.7), 0xffffff, { y: 0.76, tint: 1 }),
    part(box(0.12, 0.1, 0.12), 0xe0802a, { x: -0.16, y: 0.35 }),
    part(box(0.12, 0.1, 0.12), 0x6a9a34, { x: 0.12, y: 0.35 }),
  ]);
  const shop = merge([
    part(box(1.15, 0.6, 0.85), 0xd9c4a0, { y: 0.3 }),
    part(box(1.25, 0.07, 0.95), 0x6a4a30, { y: 0.62 }),
    part(box(0.95, 0.5, 0.7), 0xe6d8bd, { y: 0.9 }),
    part(gable(0.95, 0.4, 1.2), 0xffffff, { y: 1.15, ry: Math.PI / 2, tint: 1 }),
    part(box(1.1, 0.04, 0.34), 0xc0392b, { y: 0.55, z: 0.58 }),
    part(box(0.7, 0.34, 0.02), 0x4a3020, { y: 0.2, z: 0.43, glow: 1 }),
    ...[-0.24, 0.24].map((x) => part(box(0.14, 0.18, 0.02), 0x4a3020, { x, y: 0.92, z: 0.357, glow: 1 })),
    ...[-0.52, 0.52].map((x) => part(box(0.09, 0.13, 0.09), 0xe0402a, { x, y: 0.4, z: 0.62, glow: 1 })),
  ]);
  const longhouse = merge([
    part(box(2.2, 0.55, 0.75), 0xe0d0b0, { y: 0.28 }),
    part(gable(0.95, 0.44, 2.42), 0xffffff, { y: 0.55, ry: Math.PI / 2, tint: 1 }),
    ...[-0.75, -0.25, 0.25, 0.75].map((x) => part(box(0.15, 0.22, 0.02), 0x4a3020, { x, y: 0.28, z: 0.38, glow: 1 })),
    part(box(0.14, 0.4, 0.14), 0x8d847a, { x: 0.7, y: 0.95 }),
  ]);
  const well = merge([
    part(cyl(0.22, 0.24, 0.2, 9), 0x8d847a, { y: 0.1 }),
    part(cyl(0.15, 0.15, 0.02, 9), 0x2a6078, { y: 0.21 }),
    ...[-0.2, 0.2].map((x) => part(box(0.04, 0.55, 0.04), 0x5a4028, { x, y: 0.3 })),
    part(gable(0.55, 0.18, 0.34), 0x7a3a28, { y: 0.55 }),
  ]);
  const lamp = merge([part(cyl(0.02, 0.03, 0.55, 4), 0x3a2a1c, { y: 0.27 }), part(box(0.11, 0.14, 0.11), 0xffb040, { y: 0.6, glow: 1 }), part(cone(0.1, 0.07, 4), 0x3a2a1c, { y: 0.71 })]);
  const garden = merge([
    part(cyl(0.05, 0.07, 0.45, 5), 0x5a4030, { y: 0.22 }),
    part(new THREE.IcosahedronGeometry(0.36, 1).scale(1, 0.8, 1), 0xffffff, { y: 0.66, tint: 1 }),
  ]);
  // một luống cây dài 4 đơn vị: dải đất cày và hàng cây non (màu theo instance)
  const crop = merge([
    part(box(4, 0.06, 0.34), 0x7a5636, { y: 0.02 }),
    ...Array.from({ length: 13 }, (_, i) => part(new THREE.ConeGeometry(0.12, 0.24 + (i % 3) * 0.04, 4, 1, true), 0xffffff, { x: -1.8 + i * 0.3, y: 0.16, z: (i % 2) * 0.06 - 0.03, ry: i, tint: 1 })),
  ]);

  // cột treo đèn lồng đỏ
  const redlamp = merge([
    part(cyl(0.018, 0.025, 0.85, 4), 0x6a2a1c, { y: 0.42 }),
    part(box(0.2, 0.025, 0.025), 0x6a2a1c, { x: 0.09, y: 0.82 }),
    part(new THREE.IcosahedronGeometry(0.085, 1).scale(1, 0.85, 1), 0xd8241c, { x: 0.18, y: 0.71, glow: 0.35 }),
    part(box(0.07, 0.02, 0.07), 0xe0b030, { x: 0.18, y: 0.78 }),
    part(box(0.02, 0.07, 0.02), 0xe0b030, { x: 0.18, y: 0.61 }),
  ]);

  // đồ vật quanh nhà (mẫu xa thô, gần thay mẫu Blender)
  const cart = merge([part(box(0.62, 0.14, 0.36), 0x8a6840, { y: 0.26 }), part(box(0.05, 0.26, 0.42), 0x5a3c26, { y: 0.13 })]);
  const crates = merge([part(box(0.34, 0.16, 0.18), 0x9a7a4c, { x: 0.1, y: 0.08 }), part(cyl(0.08, 0.08, 0.2, 6), 0x7a5230, { x: -0.2, y: 0.1 })]);
  return { cart, crates, redlamp, crop, shop, longhouse, well, lamp, garden, house, hall, adobe, pagoda: merge(pagodaParts), wall, tower, boat, tent, hay, fence, windmill, blades, bridge, dock, lighthouse, flag, stall };
}

export function instancedMaterial({ fadeStart = 1e6, fadeEnd = 2e6, sway = 0, build = false, swap = null, roofLines = true, swim = null } = {}) {
  return new THREE.ShaderMaterial({
    defines: swim === 'fish' ? { FISH_TAIL: 1 } : swim === 'turtle' ? { TURTLE_FINS: 1 } : {},
    // uSwap: chỉ vẽ instance có gốc cách camera trong [x, y) — đổi qua lại giữa mẫu đơn giản và mẫu chi tiết
    uniforms: { ...shared, uSwap: swap || { value: new THREE.Vector2(0, 1e9) }, uFade: { value: new THREE.Vector2(fadeStart, fadeEnd) }, uSway: { value: sway }, uFoliage: { value: sway > 2 ? 1 : 0 }, uTree: { value: sway === 1 ? 1 : 0 }, uBuild: { value: build ? 1 : 0 }, uRoofLines: { value: roofLines ? 1 : 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 fx;
      uniform vec2 uFade;
      uniform vec2 uSwap;
      uniform float uSway;
      uniform float uTime;
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying float vGlow;
      varying float vTint;
      varying vec3 vLocal;
      varying vec3 vLocalN;
      varying float vLit;
      void main() {
        vLocal = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vLocalN = normal;
        mat4 im = modelMatrix * instanceMatrix;
        vec3 origin = im[3].xyz;
        float d = distance(cameraPosition, origin);
        float k = 1.0 - smoothstep(uFade.x, uFade.y, d);
        if (d < uSwap.x || d >= uSwap.y) k = 0.0;
        vec3 p = position * k;
        #ifdef FISH_TAIL
          float bend = smoothstep(.035, .30, -position.x);
          p.z += .088 * bend * sin(uTime * 13.0 + length(instanceMatrix[0].xyz) * 29.0 + position.x * 7.) * k;
        #endif
        #ifdef TURTLE_FINS
          float reach = smoothstep(.19,.39,abs(position.z)) * smoothstep(-.07,.04,position.x);
          float phase = uTime * 3.1 + length(instanceMatrix[0].xyz) * 29.0;
          p.y += reach * .091 * sin(phase) * k;
          p.x += reach * .065 * cos(phase) * k;
        #endif
        // cờ e ≥ 1 (lửa, vGlow ≤ -2): lưỡi lửa uốn lượn, phập phồng theo thời gian; pha lệch theo vị trí nên đỉnh và gốc lắc khác nhau
        if (fx.x < -1.95) {
          float ph = uTime + origin.x * 0.37 + origin.z * 0.23;
          vec3 q = position;
          p.x += (sin(ph * 9.0 + q.y * 7.0 + q.z * 3.0) * 0.06 + sin(ph * 15.0 + q.y * 13.0) * 0.025) * k;
          p.z += (cos(ph * 8.0 + q.y * 6.0 + q.x * 3.0) * 0.06 + cos(ph * 17.0 + q.x * 11.0) * 0.025) * k;
          p.y += (sin(ph * 12.0 + q.x * 11.0 + q.z * 9.0) * 0.09 + 0.03) * k;
        }
        float gust = 0.6 + 0.8 * smoothstep(0.2, 1.0, sin(uTime * 0.55 - (origin.x + origin.z * 0.4) * 0.045));
        p.x += sin(uTime * 1.7 + origin.x * 0.7 + origin.z * 0.9) * 0.035 * uSway * position.y * gust * k;
        p.z += cos(uTime * 1.3 + origin.x * 0.5) * 0.018 * uSway * position.y * gust * k;
        vec4 w = im * vec4(p, 1.0);
        vec3 tint = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          tint = instanceColor;
        #endif
        vColor = color * mix(vec3(1.0), tint, fx.y);
        if (uSway > 0.0) vColor = color * tint;
        vNormalW = normalize(mat3(im) * normal);
        vWorld = w.xyz;
        vGlow = fx.x;
        vTint = fx.y;
        // thời trung cổ không có điện: chỉ khoảng một nửa nhà còn thắp đèn dầu, nến; mỗi nhà một độ sáng, lay lắt
        float hsh = fract(sin(dot(floor(origin.xz * 3.0), vec2(12.9898, 78.233))) * 43758.5453);
        vLit = step(hsh, 0.5) * (0.45 + 0.35 * fract(hsh * 7.31)) * (0.85 + 0.15 * sin(uTime * (5.0 + hsh * 6.0) + hsh * 40.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying float vLit;
      varying float vGlow;
      varying float vTint;
      uniform float uFoliage;
      uniform float uSway;
      uniform float uTree;
      uniform float uBuild;
      uniform float uRoofLines;
      varying vec3 vLocal;
      varying vec3 vLocalN;
      ${atmosphereGLSL}
      float leafNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec4 a = i.x + i.y * 57.0 + i.z * 113.0 + vec4(0.0, 1.0, 57.0, 58.0);
        vec4 h0 = fract(sin(a) * 43758.5453), h1 = fract(sin(a + 113.0) * 43758.5453);
        vec4 h = mix(h0, h1, f.z);
        return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
      }
      void main() {
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        float diff = uFoliage > 0.5 ? 0.35 + 0.45 * abs(dot(N, uSunDir)) : max(dot(N, uSunDir), 0.0);
        if (uTree > 0.5) {
          N = normalize(vNormalW); // pháp tuyến mềm của tán, không lật theo mặt
          diff = clamp(dot(N, uSunDir) * 0.7 + 0.3, 0.0, 1.0);
          diff += pow(max(dot(normalize(vWorld - cameraPosition), uSunDir), 0.0), 4.0) * 0.35;
        }
        diff = max(diff, min(-vGlow, 1.0)); // cờ f: mặt khuất nắng vẫn nhận tối thiểu -vGlow phần nắng
        vec3 albedo = vColor;
        if (uTree > 0.5) {
          // đốm lá sáng tối, nhạt dần theo khoảng cách để không nhiễu
          float nearK = (1.0 - smoothstep(25.0, 110.0, distance(cameraPosition, vWorld))) * (1.0 - uAnime * 0.6);
          float n = leafNoise(vWorld * 9.0) * 0.6 + leafNoise(vWorld * 23.0) * 0.4;
          albedo *= mix(0.9, 0.35 + n * 1.2, nearK);
          albedo *= 0.86;
        }
        // anime: kẻ nét hàng ngói và đường ống ngói trên mái nhuộm màu (mẫu Blender)
        if (uAnime > 0.5 && uRoofLines > 0.5 && uBuild < 0.5 && uSway == 0.0 && vTint > 0.5) {
          vec3 an = abs(normalize(vLocalN));
          if (an.y > 0.3 && an.y < 0.97) {
            float along = an.x > an.z ? vLocal.z : vLocal.x;
            float ry = vLocal.y * 10.0, cx = along * 8.0;
            float dr = min(fract(ry), 1.0 - fract(ry)), dc = min(fract(cx), 1.0 - fract(cx));
            float lr = 1.0 - smoothstep(0.6, 1.6, dr / max(fwidth(ry), 1e-4));
            float lc = 1.0 - smoothstep(0.6, 1.6, dc / max(fwidth(cx), 1e-4));
            float nearK = 1.0 - smoothstep(18.0, 55.0, distance(cameraPosition, vWorld));
            albedo *= 1.0 - max(lr, lc * 0.75) * 0.42 * nearK;
          }
        }
        if (uBuild > 0.5 && vGlow < 0.5 && vGlow > -1.0) {
          float nearK = 1.0 - smoothstep(30.0, 90.0, distance(cameraPosition, vWorld));
          vec3 an = abs(normalize(vLocalN));
          float along = an.x > an.z ? vLocal.z : vLocal.x;
          float k = 1.0;
          if (an.y > 0.25 && an.y < 0.93) {
            // mái ngói: hàng ngói chồng và sống ngói
            float row = fract(vLocal.y * 13.0);
            float rib = abs(fract(along * 11.0 + step(0.5, fract(vLocal.y * 6.5)) * 0.5) - 0.5);
            k = (0.78 + row * 0.36) * (0.86 + smoothstep(0.05, 0.3, rib) * 0.18);
          } else if (an.y <= 0.25) {
            // tường: mạch gạch, vết ố và chân tường sẫm
            vec2 g = vec2(along * 5.0 + step(0.5, fract(vLocal.y * 4.0)) * 0.5, vLocal.y * 8.0);
            vec2 f = fract(g);
            float joint = smoothstep(0.02, 0.12, min(f.y, 1.0 - f.y)) * smoothstep(0.01, 0.07, min(f.x, 1.0 - f.x));
            k = 0.86 + joint * 0.14 + (leafNoise(vLocal * 7.0) - 0.5) * 0.2;
            k *= 0.8 + 0.2 * smoothstep(0.0, 0.22, vLocal.y);
          } else {
            k = 0.9 + leafNoise(vLocal * 9.0) * 0.2;
          }
          albedo *= mix(1.0, k, nearK);
        }
        #ifdef ORC_CITADEL
          // Weathering is local to the new exterior. Fine detail fades before it aliases.
          if (vGlow > -1.0) {
            float distanceToEye = length(cameraPosition - vWorld);
            float grain = leafNoise(vLocal * 3.7) - .5;
            float coarse = leafNoise(vLocal * .84) - .5;
            float stain = leafNoise(vLocal * .29) - .5;
            float detail = 1.0 - smoothstep(70.,205.,distanceToEye);
            float rock = max(smoothstep(19.,26.,abs(vLocal.x)) * (1.-smoothstep(9.3,12.,vLocal.z)),1.-smoothstep(-3.,0.,vLocal.y));
            rock *= 1.-smoothstep(.4,.96,N.y);
            float stratum = fract(vLocal.y*.58+vLocal.x*.14+vLocal.z*.08+stain*.23+coarse*.13);
            float split = 1.-smoothstep(.025,.069,abs(stratum-.5));
            albedo *= (.69 + .28*stain + .29*coarse + .38*grain*detail);
            albedo *= 1. + rock*(.41*coarse+.27*stain-.45*split*detail);
            albedo = mix(albedo,albedo*vec3(.81,1.12,.42),rock*smoothstep(.15,.38,stain+.52*coarse));
          }
        #endif
        vec3 col = albedo * (uSunColor * (cel(min(diff, 1.0)) + max(diff - 1.0, 0.0)) + uAmbient * (0.65 + 0.35 * N.y));
        // glow < 0.5: vật tự phát đúng màu của nó (đèn lồng đỏ); còn lại: ánh vàng của cửa sổ, đèn
        col += (vGlow > 0.5 ? vec3(1.5, 0.72, 0.24) * vGlow * vLit : vColor * max(vGlow, 0.0) * 4.0) * uNight;
        // cờ e (vGlow < -1): lửa tự phát sáng đều, ban đêm rực hơn
        if (vGlow < -1.0) {
          float flick = vGlow < -1.95 ? 0.9 + 0.18 * sin(uTime * 19.0 + vWorld.x * 3.0 + vWorld.y * 5.0) : 1.0;
          col = albedo * flick * (1.1 + uNight * min(-vGlow - 1.0, 1.0) * 2.2);
        }
        // kênh alpha 0.5 = vật có viền nét chi tiết (nhà, đá, người, thú); lớp viền nét đọc lại
        vec3 fogged = applyFog(col,vWorld);
        #ifdef ORC_CITADEL
          fogged = mix(col,fogged,.21+.79*smoothstep(145.,390.,distance(vWorld,cameraPosition)));
        #endif
        gl_FragColor = vec4(finalColor(fogged), uAnime > 0.5 && uSway == 0.0 ? 0.5 : 1.0);
      }`,
    side: THREE.DoubleSide,
  });
}

// Thay hình dựng bằng mã bằng mẫu Blender (props.glb) cùng loại: co giãn đều cho cao bằng bản cũ, đáy chạm đất.
// native: giữ nguyên kích thước Blender (mẫu dựng sẵn theo đơn vị thế giới, gốc ở mặt đất).
export function swapBlend(geos, blend, map, native = false) {
  const out = { ...geos };
  for (const [key, name] of Object.entries(map)) {
    const src = blend?.[name], ref = geos[key];
    if (!src || !ref) continue;
    if (native) {
      out[key] = mapLevels(src, (x) => {
        const g = x.index ? x.toNonIndexed() : x.clone();
        g.computeBoundingSphere();
        return g;
      });
      continue;
    }
    // co dãn theo bản gốc (mốc Sát) rồi áp đúng phép ấy cho các bản xa hơn
    src.computeBoundingBox();
    ref.computeBoundingBox();
    const h = src.boundingBox.max.y - src.boundingBox.min.y, rh = ref.boundingBox.max.y - ref.boundingBox.min.y;
    const s = h > 0 && rh > 0 ? rh / h : 1, y0 = src.boundingBox.min.y;
    out[key] = mapLevels(src, (x) => {
      const g = x.index ? x.toNonIndexed() : x.clone();
      g.translate(0, -y0, 0).scale(s, s, s).translate(0, ref.boundingBox.min.y, 0);
      g.computeBoundingBox();
      g.computeBoundingSphere();
      return g;
    });
  }
  return out;
}
