// Sinh cảnh đặc biệt: rừng nấm khổng lồ, đầm lầy, đầm sen, đồng pha lê, rạn san hô,
// thung lũng hoa đào, suối khoáng nóng và nghĩa địa rồng.
import { StagHerd } from './stag.js';
import * as THREE from 'three';
import { heightAt, srcToWorld, mulberry } from './world.js';
import { part, merge, instancedMaterial } from './models.js';
import { createSiteKit, dry, ring } from './sitekit.js';

const cyl = (rt, rb, h, s = 6) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
const ball = (r, sx = 1, sy = 1, sz = 1, d = 1) => new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz);
const limb = (a, b, r0, r1, color, extra = {}, s = 5) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r1, r0, d.length(), s);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  return part(g, color, { x: m.x, y: m.y, z: m.z, ...extra });
};
const around = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * 6.2832, i));

function models() {
  // nấm khổng lồ: thân trắng, tán nhuộm màu theo instance, chấm sáng và phiến dưới
  const bigshroom = merge([
    limb([0, 0, 0], [0.15, 1.6, 0], 0.34, 0.2, 0xf0e8d8, {}, 8),
    limb([0.15, 1.6, 0], [0.05, 2.7, 0], 0.2, 0.17, 0xf0e8d8, {}, 8),
    part(new THREE.SphereGeometry(1.35, 12, 6, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.68, 1), 0xffffff, { x: 0.05, y: 2.55, tint: 1 }),
    part(cyl(1.3, 0.2, 0.18, 12), 0xf8e8c8, { x: 0.05, y: 2.47, glow: 0.35 }),
    part(new THREE.TorusGeometry(0.3, 0.07, 5, 10).rotateX(Math.PI / 2), 0xf8f0e0, { x: 0.12, y: 1.9 }),
    ...around(9, (a, i) => part(ball(0.12 + (i % 3) * 0.03, 1, 0.45, 1, 0), 0xfff8d0, { x: 0.05 + Math.cos(a) * (0.55 + (i % 2) * 0.45), y: 3.38 - (i % 2) * 0.32, z: Math.sin(a) * (0.55 + (i % 2) * 0.45), glow: 0.4 })),
  ]);
  // cây chết cong queo, rêu rủ
  const deadtree = merge([
    limb([0, 0, 0], [0.1, 0.8, 0.05], 0.18, 0.11, 0x4a3e34, {}, 7),
    limb([0.1, 0.8, 0.05], [-0.1, 1.55, 0], 0.11, 0.06, 0x4a3e34),
    limb([0.05, 0.9, 0], [0.7, 1.35, 0.2], 0.06, 0.015, 0x4a3e34),
    limb([-0.05, 1.3, 0], [-0.65, 1.7, -0.25], 0.045, 0.01, 0x4a3e34),
    limb([-0.1, 1.55, 0], [0.2, 2.1, -0.15], 0.05, 0.01, 0x4a3e34),
    limb([0.4, 1.12, 0.1], [0.55, 1.65, 0.35], 0.03, 0.005, 0x4a3e34),
    ...around(5, (a, i) => limb([Math.cos(a) * 0.1, 0.25, Math.sin(a) * 0.1], [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], 0.07, 0.015, 0x3e342c)),
    ...[[0.55, 1.25, 0.15], [-0.5, 1.62, -0.19], [0.1, 1.93, -0.1], [0.3, 1.1, 0.08]].map(([x, y, z]) => part(cone(0.06, 0.45, 4).rotateX(Math.PI), 0x6a7a48, { x, y: y - 0.2, z })),
  ]);
  const reed = merge(around(9, (a, i) => [
    limb([Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1], [Math.cos(a) * 0.2, 0.45 + (i % 3) * 0.12, Math.sin(a) * 0.2], 0.012, 0.006, 0x7a8a3a),
    ...(i % 3 === 0 ? [part(cyl(0.022, 0.022, 0.12, 5), 0x6a4424, { x: Math.cos(a) * 0.2, y: 0.5, z: Math.sin(a) * 0.2 })] : []),
  ]).flat());
  const lilypad = merge([part(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 11, 1, false, 0, 5.8), 0x3a8a38, { y: 0.012 })]);
  const lotus = merge([
    part(cyl(0.36, 0.36, 0.02, 10), 0x2e7a34, { x: 0.25, y: 0.01, z: 0.1 }),
    limb([0, 0, 0], [0, 0.22, 0], 0.014, 0.012, 0x4a8a3a),
    ...around(9, (a) => limb([0, 0.22, 0], [Math.cos(a) * 0.17, 0.3, Math.sin(a) * 0.17], 0.045, 0.004, 0xffffff, { tint: 1 }, 4)),
    ...around(6, (a) => limb([0, 0.22, 0], [Math.cos(a + 0.5) * 0.08, 0.38, Math.sin(a + 0.5) * 0.08], 0.032, 0.003, 0xfff0f4, {}, 4)),
    part(ball(0.04), 0xffd830, { y: 0.27, glow: 0.3 }),
  ]);
  const crystal = merge([
    ...[[0, 0, 0, 1.7, 0.22], [0.35, 0.1, 0.5, 1.05, 0.15], [-0.35, 0.15, -0.55, 0.9, 0.13], [-0.1, -0.35, 0.3, 0.75, 0.11], [0.15, -0.3, -0.25, 0.55, 0.09]].map(([x, z, tilt, h, r]) => [
      limb([x, 0, z], [x + tilt * h * 0.5, h, z + z * 0.5], r, r * 0.75, 0xffffff, { tint: 1, glow: 0.18 }, 6),
      limb([x + tilt * h * 0.5, h, z + z * 0.5], [x + tilt * h * 0.64, h * 1.28, z + z * 0.64], r * 0.75, 0.005, 0xffffff, { tint: 1, glow: 0.3 }, 6),
    ]).flat(),
    part(ball(0.4, 1.3, 0.35, 1.2, 0), 0x5a5262, { y: 0.06 }),
  ]);
  const reefcoral = merge([
    part(ball(0.34, 1, 0.65, 1), 0xffffff, { y: 0.1, tint: 1 }),
    ...around(6, (a, i) => [
      limb([Math.cos(a) * 0.2, 0.05, Math.sin(a) * 0.2], [Math.cos(a) * 0.55, 0.45 + (i % 3) * 0.14, Math.sin(a) * 0.55], 0.065, 0.03, 0xffffff, { tint: 1 }),
      part(ball(0.055, 1, 1, 1, 0), 0xfff4c8, { x: Math.cos(a) * 0.55, y: 0.45 + (i % 3) * 0.14, z: Math.sin(a) * 0.55, glow: 0.25 }),
    ]).flat(),
  ]);
  // cây hoa đào cổ thụ
  const sakura = merge([
    limb([0, 0, 0], [0.12, 0.7, 0], 0.17, 0.1, 0x5a3a30, {}, 7),
    ...[[0.65, 1.35, 0.2], [-0.55, 1.4, 0.35], [-0.2, 1.55, -0.6], [0.2, 1.8, 0.05]].map((p) => limb([0.12, 0.7, 0], p, 0.07, 0.025, 0x5a3a30)),
    ...[[0.7, 1.5, 0.2, 0.55], [-0.6, 1.55, 0.35, 0.52], [-0.2, 1.7, -0.62, 0.5], [0.2, 2.0, 0.05, 0.62], [0.35, 1.55, -0.3, 0.45], [-0.15, 1.5, 0.15, 0.48]].map(([x, y, z, r], i) => part(ball(r, 1.15, 0.7, 1.15), i % 2 ? 0xffb0cc : 0xffd0e0, { x, y, z })),
    ...around(14, (a, i) => part(ball(0.06, 1, 0.2, 1, 0), 0xffc0d8, { x: Math.cos(a) * (0.35 + (i % 4) * 0.22), y: 0.02, z: Math.sin(a) * (0.35 + (i % 4) * 0.22) })),
  ]);
  const hotrock = merge(around(11, (a, i) => part(ball(0.3 + (i % 3) * 0.08, 1.1, 0.7, 1, 0), i % 2 ? 0x8a8078 : 0x6e665e, { x: Math.cos(a) * 1.7, y: 0.08, z: Math.sin(a) * 1.7 })));
  // bộ xương rồng: sống lưng, xương sườn, sọ sừng
  const BONE = 0xece0c4;
  const skeleton = merge([
    ...Array.from({ length: 16 }, (_, i) => {
      const x = 2.8 - i * 0.55, y = Math.max(0.15, 1.35 - Math.abs(i - 4) * 0.12);
      return [
        part(ball(0.2 - i * 0.008, 1.3, 1, 1, 0), BONE, { x, y }),
        limb([x, y, 0], [x - 0.12, y + 0.4 - i * 0.018, 0], 0.07, 0.008, BONE),
        ...(i > 1 && i < 9 ? [-1, 1].map((s) => [limb([x, y, 0], [x, y * 0.85, s * 0.85], 0.065, 0.05, BONE), limb([x, y * 0.85, s * 0.85], [x - 0.1, -0.05, s * 0.7], 0.05, 0.015, BONE)]).flat() : []),
      ];
    }).flat(),
    part(ball(0.55, 1.4, 0.8, 0.95, 0), BONE, { x: 3.9, y: 0.55 }),
    part(new THREE.BoxGeometry(0.9, 0.24, 0.55), BONE, { x: 4.65, y: 0.45 }),
    part(new THREE.BoxGeometry(0.9, 0.12, 0.45), BONE, { x: 4.55, y: 0.1 }),
    ...[-1, 1].map((s) => [limb([3.6, 0.9, s * 0.3], [2.9, 1.75, s * 0.65], 0.13, 0.01, 0xd8c8a0), part(ball(0.13, 1, 1, 0.5, 0), 0x2a2018, { x: 4.2, y: 0.7, z: s * 0.46 }), limb([4.9, 0.36, s * 0.2], [4.95, 0.12, s * 0.2], 0.05, 0.005, BONE)]).flat(),
  ]);

  // ---- vật chuyển động
  const wisp = merge([part(ball(0.07), 0xffffff, { tint: 1, glow: 0.45 }), part(cone(0.045, 0.2, 5).rotateZ(Math.PI / 2), 0xffffff, { x: -0.13, tint: 1, glow: 0.3 })]);
  const fish = merge([
    part(ball(0.12, 1.6, 0.8, 0.45), 0xffffff, { tint: 1 }),
    part(cone(0.09, 0.14, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.3), 0xffffff, { x: -0.23, tint: 1 }),
    ...[-1, 1].map((s) => part(ball(0.018, 1, 1, 1, 0), 0x101010, { x: 0.13, y: 0.025, z: s * 0.045 })),
  ]);
  const turtle = merge([
    part(ball(0.24, 1.15, 0.55, 1), 0x3a6a3a, { y: 0.08 }),
    part(ball(0.15, 1.1, 0.6, 1, 0), 0x8a7a30, { y: 0.15 }),
    part(ball(0.085), 0x7aa860, { x: 0.33, y: 0.1 }),
    ...[-1, 1].map((s) => [part(ball(0.1, 1.5, 0.25, 0.7, 0), 0x7aa860, { x: 0.15, y: 0.04, z: s * 0.25, ry: s * -0.6 }), part(ball(0.07, 1.4, 0.25, 0.8, 0), 0x7aa860, { x: -0.2, y: 0.04, z: s * 0.18 }), part(ball(0.016, 1, 1, 1, 0), 0x101010, { x: 0.39, y: 0.13, z: s * 0.04 })]).flat(),
  ]);
  const deer = merge([
    part(ball(0.16, 1.5, 0.9, 0.8), 0xffffff, { y: 0.34, tint: 1 }),
    limb([0.17, 0.38, 0], [0.28, 0.56, 0], 0.06, 0.04, 0xffffff, { tint: 1 }),
    part(ball(0.065, 1.3, 0.95, 0.9), 0xffffff, { x: 0.31, y: 0.59, tint: 1 }),
    part(ball(0.022, 1, 1, 1, 0), 0x201414, { x: 0.4, y: 0.57 }),
    ...[-1, 1].map((s) => [
      limb([0.27, 0.64, s * 0.03], [0.22, 0.82, s * 0.12], 0.014, 0.006, 0xfff0b0, { glow: 0.35 }),
      limb([0.245, 0.73, s * 0.075], [0.32, 0.82, s * 0.13], 0.009, 0.004, 0xfff0b0, { glow: 0.35 }),
      limb([0.14, 0.28, s * 0.08], [0.16, 0, s * 0.085], 0.028, 0.016, 0xc8a878),
      limb([-0.15, 0.28, s * 0.08], [-0.17, 0, s * 0.085], 0.032, 0.016, 0xc8a878),
      part(cone(0.025, 0.08, 4), 0xc8a878, { x: 0.27, y: 0.66, z: s * 0.065 }),
    ]).flat(),
    part(ball(0.045, 1, 1.2, 1, 0), 0xffffff, { x: -0.25, y: 0.4 }),
  ]);
  const bather = merge([
    part(ball(0.13, 1, 0.8, 1), 0xb0784a, { y: 0.02 }),
    part(ball(0.1), 0xb0784a, { y: 0.16 }),
    part(ball(0.065, 0.55, 0.9, 1), 0xe89a8a, { x: 0.072, y: 0.15 }),
    ...[-1, 1].map((s) => [part(ball(0.032, 0.6, 1, 1, 0), 0xb0784a, { y: 0.24, z: s * 0.075 }), part(ball(0.013, 1, 1, 1, 0), 0x1a1010, { x: 0.11, y: 0.175, z: s * 0.03 })]).flat(),
    part(ball(0.05, 1, 0.5, 1, 0), 0xf8f8f8, { y: 0.27 }),
  ]);

  return { bigshroom, deadtree, reed, lilypad, lotus, crystal, reefcoral, sakura, hotrock, skeleton, wisp, fish, turtle, deer, bather };
}

const SITES = [
  { name: 'Rừng Nấm Khổng Lồ', kind: 'shroom', at: [560, 330], r: 17 },
  { name: 'Đầm Lầy U Minh', kind: 'swamp', at: [545, 655], r: 17 },
  { name: 'Đầm Sen Bách Hoa', kind: 'lotus', at: [800, 520], r: 14 },
  { name: 'Đồng Pha Lê', kind: 'crystal', at: [330, 240], r: 15 },
  { name: 'Rạn San Hô Ngũ Sắc', kind: 'reef', at: [1010, 800], r: 15, sea: true },
  { name: 'Thung Lũng Hoa Đào', kind: 'sakura', at: [700, 400], r: 17 },
  { name: 'Suối Khoáng Nóng', kind: 'spring', at: [470, 230], r: 12 },
  { name: 'Nghĩa Địa Rồng', kind: 'bones', at: [1190, 270], r: 18 },
];

// mặt nước phủ theo địa hình, mép lượn sóng
function pool(x, z, radius, color, rim, seed) {
  const seg = 64, rings = 16;
  const wob = (a) => 1 + Math.sin(a * 3 + seed) * 0.14 + Math.sin(a * 5 + seed * 2) * 0.08;
  const vert = (i, k) => {
    const a = (i / seg) * Math.PI * 2, d = (k / rings) * radius * wob(a);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    return [px - x, heightAt(px, pz) + 0.07, pz - z];
  };
  const grid = Array.from({ length: seg }, (_, i) => Array.from({ length: rings + 1 }, (_, k) => vert(i, k)));
  const inner = [], outer = [];
  for (let i = 0; i < seg; i++) {
    for (let k = 0; k < rings; k++) {
      const next = (i + 1) % seg;
      const a = grid[i][k], b = grid[next][k], c = grid[next][k + 1], d = grid[i][k + 1];
      (k === rings - 1 ? outer : inner).push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const geo = (arr, col) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    return part(g, col);
  };
  // Mép nước là đa giác bên trong bờ. Chừa cả bán kính quỹ đạo và thân con vật.
  const edge = grid.map(row => row[rings - 1]);
  function contains(px, pz, margin = 0) {
    const u = px - x, v = pz - z;
    let inside = false;
    for (let i = 0; i < seg; i++) {
      const a = edge[i], b = edge[(i + 1) % seg];
      const dx = b[0] - a[0], dz = b[2] - a[2];
      if ((a[2] > v) !== (b[2] > v) && u < a[0] + dx * (v - a[2]) / dz) inside = !inside;
      const t = THREE.MathUtils.clamp(((u - a[0]) * dx + (v - a[2]) * dz) / (dx * dx + dz * dz), 0, 1);
      if ((u - a[0] - t * dx) ** 2 + (v - a[2] - t * dz) ** 2 < margin * margin) return false;
    }
    return inside;
  }
  function surface(px, pz) {
    // Nội suy độ cao ngay trên tam giác mặt hồ, kể cả khi nền dốc.
    const u = px - x, v = pz - z;
    const i = Math.floor((Math.atan2(v, u) / (Math.PI * 2) + 1) * seg) % seg;
    const a = grid[i], b = grid[(i + 1) % seg];
    const A = a[rings], B = b[rings], det = A[0] * B[2] - A[2] * B[0];
    const l = rings * (u * B[2] - v * B[0]) / det;
    const r = rings * (v * A[0] - u * A[2]) / det;
    const j = THREE.MathUtils.clamp(Math.floor(l + r), 0, rings - 1);
    const f = l + r - j;
    if (r >= (j + 1) * f && j > 0) return a[j][1] * (l / j) + b[j][1] * (1 - f - l / j) + b[j + 1][1] * f;
    return a[j][1] * (1 - f) + b[j + 1][1] * (r / (j + 1)) + a[j + 1][1] * (f - r / (j + 1));
  }
  return { geometry: merge([geo(inner, color), geo(outer, rim)]), contains, surface, x, z, radius };
}

export function createEcosystems(settlements, taken, details = {}) {
  const geos = models();
  const group = new THREE.Group();
  const mat = instancedMaterial({ roofLines: false });
  // Giữ sắc riêng của từng cụm pha lê khi phát sáng.
  if (details.crystal) {
    const fx = details.crystal.attributes.fx;
    for (let i = 0; i < fx.count; i++) if (fx.getY(i) > 0) fx.setX(i, .22);
    fx.needsUpdate = true;
  }
  const lod = [];
  const waterRnd = mulberry(60194);
  const ponds = [];
  const kit = createSiteKit(settlements, geos, group, () => mat);
  const rnd = mulberry(8086);
  const { clearings, chimneys } = settlements;
  const places = [];
  const actors = [];

  // cách xa thị trấn, làng chủng tộc, đền ải và các sinh cảnh khác
  const apart = (x, z) =>
    settlements.sites.every((s) => Math.hypot(s.wx - x, s.wz - z) - s.radius > 120) &&
    taken.every((p) => Math.hypot(p.wx - x, p.wz - z) > 140) &&
    places.every((p) => Math.hypot(p.wx - x, p.wz - z) > 300);

  function seaSite(at, r) {
    const [ox, oz] = srcToWorld(...at);
    for (let i = 0; i < 6000; i++) {
      const d = Math.sqrt(i) * 3, a = i * 2.39996;
      const x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d;
      if (heightAt(x, z) < -0.3 && apart(x, z) && ring(x, z, r).every(([px, pz]) => heightAt(px, pz) < -0.2)) return { x, z };
    }
    return null;
  }

  for (const def of SITES) {
    const site = def.sea ? seaSite(def.at, def.r * 0.8) : kit.flatSite(def.at, def.r * 0.75, apart);
    if (!site) continue;
    const { x, z } = site;
    const v = { ...def, x, z };
    const h = kit.holder(x, z);
    if (!def.sea) clearings.push({ x, z, r: def.r, noFarm: true });
    const pick = (list) => list[(rnd() * list.length) | 0];
    const spot = (rMin = 0, rMax = def.r) => {
      const a = rnd() * 6.2832, d = Math.sqrt(rMin * rMin + rnd() * (rMax * rMax - rMin * rMin));
      return [x + Math.cos(a) * d, z + Math.sin(a) * d];
    };
    let pond;
    const fitWater = (px, pz, margin) => {
      for (let attempt = 0; attempt < 80; attempt++) {
        if (pond.contains(px, pz, margin)) return [px, pz];
        const angle = waterRnd() * Math.PI * 2;
        const d = Math.sqrt(waterRnd()) * pond.radius;
        px = pond.x + Math.cos(angle) * d;
        pz = pond.z + Math.sin(angle) * d;
      }
      return [pond.x, pond.z];
    };
    const scatter = (type, n, { rMin = 0, rMax = def.r, s = [0.8, 1.2], colors = [0xffffff], lift = 0 } = {}) => {
      for (let i = 0; i < n; i++) {
        let [px, pz] = spot(rMin, rMax);
        if (!def.sea && !dry(px, pz)) continue;
        const rot = rnd() * 6.3, scale = s[0] + rnd() * (s[1] - s[0]);
        const aquatic = type === 'lotus' || type === 'lilypad';
        if (aquatic) [px, pz] = fitWater(px, pz, scale * (type === 'lotus' ? .62 : .37));
        const y = aquatic ? pond.surface(px, pz) + .012 : def.sea ? lift : heightAt(px, pz) - .06 + lift;
        h.add(type, px, y, pz, rot, scale, pick(colors));
      }
    };
    const water = (dx, dz, radius, color, rim) => {
      const key = `pool_${Object.keys(geos).length}`;
      const body = pool(x + dx, z + dz, radius, color, rim, rnd() * 9);
      ponds.push(body);
      if (!dx && !dz) pond = body;
      geos[key] = body.geometry;
      h.add(key, x + dx, 0, z + dz);
      return body;
    };
    const roam = (type, n, { rMax = def.r - 2, rMin = 0, colors = [0xffffff], scale = 1, speed = 0.4, mode = 'walk', lift = 0, circle = [0.5, 2] } = {}) => {
      for (let i = 0; i < n; i++) {
        const [px, pz] = spot(rMin, rMax);
        actors.push({ type, v, mode, x: px, z: pz, lift, r: circle[0] + rnd() * (circle[1] - circle[0]), w: (rnd() < 0.5 ? -1 : 1) * speed * (0.6 + rnd() * 0.8), p: rnd() * 50, s: scale * (0.85 + rnd() * 0.3), c: pick(colors) });
        if (pond && (type === 'fish' || type === 'turtle')) {
          const animal = actors[actors.length - 1];
          animal.pond = pond;
          [animal.x, animal.z] = fitWater(px, pz, animal.r + .47 * animal.s);
          if (type === 'turtle') animal.mode = 'swim';
        }
      }
    };

    if (def.kind === 'shroom') {
      const caps = [0xd8384a, 0xe8802a, 0x8a48c8, 0x2e90c0, 0xd85898, 0x38a878];
      scatter('bigshroom', 14, { rMax: 7, s: [1.1, 2.4], colors: caps });
      scatter('bigshroom', 55, { rMin: 6, s: [0.45, 1.3], colors: caps });
      scatter('reed', 60, { s: [0.5, 0.9] });
      roam('wisp', 90, { mode: 'float', colors: [0x80f0ff, 0xff90e0, 0xb0ff90], lift: 4, speed: 0.25 });
      roam('deer', 6, { colors: [0x9ad8e0, 0xd0b8f0], scale: 1.4, speed: 0.2 });
    } else if (def.kind === 'swamp') {
      water(0, 0, 7, 0x2e4a3a, 0x4a5430);
      for (const [dx, dz] of [[10, 4], [-9, 7], [-5, -10], [8, -8]]) water(dx, dz, 3.2, 0x34523c, 0x4e5832);
      scatter('deadtree', 65, { rMin: 3, s: [0.7, 1.7] });
      scatter('reed', 220, { rMin: 4, s: [0.7, 1.3] });
      scatter('lilypad', 40, { rMax: 6, s: [0.6, 1.2], lift: 0.14 });
      roam('wisp', 45, { mode: 'float', colors: [0xa8ff70, 0x70ffc8], lift: 1.8, speed: 0.18 });
      roam('turtle', 9, { rMax: 8, scale: 1.3, speed: 0.08 });
    } else if (def.kind === 'lotus') {
      water(0, 0, 11, 0x2a6a8a, 0x5a8a58);
      scatter('lilypad', 150, { rMax: 10, s: [0.6, 1.4], lift: 0.15 });
      scatter('lotus', 90, { rMax: 9.5, s: [0.9, 1.6], colors: [0xff7aa8, 0xffb0d0, 0xffffff, 0xff5a8a], lift: 0.14 });
      scatter('reed', 80, { rMin: 10.5, rMax: 13 });
      roam('fish', 20, { rMax: 8, mode: 'leap', colors: [0xff7a20, 0xfff0e0, 0xffc030], scale: 1.3, speed: 0.5, lift: 0.1 });
      roam('turtle', 6, { rMax: 9, scale: 1.1, speed: 0.07, lift: 0.14 });
    } else if (def.kind === 'crystal') {
      const gem = [0x70c8ff, 0xc890ff, 0x80ffd8, 0xff90c8, 0xe8f8ff];
      scatter('crystal', 7, { rMax: 3.5, s: [1.8, 3], colors: gem });
      scatter('crystal', 80, { rMin: 3.5, s: [0.35, 1.3], colors: gem });
      roam('wisp', 40, { mode: 'float', colors: gem, lift: 3, speed: 0.3 });
    } else if (def.kind === 'reef') {
      const coral = [0xff6a60, 0xff9a40, 0xe860b0, 0x9a70e8, 0x40c8b0, 0xffd850];
      scatter('reefcoral', 130, { s: [0.6, 1.8], colors: coral, lift: -0.08 });
      roam('fish', 60, { mode: 'leap', colors: coral, speed: 0.8, circle: [1, 3] });
      roam('turtle', 10, { mode: 'swim', scale: 2, speed: 0.2, circle: [2, 5], lift: 0.03 });
    } else if (def.kind === 'sakura') {
      water(0, 0, 3.4, 0x3a7a9a, 0x8a9a70);
      scatter('sakura', 75, { rMin: 4.5, s: [0.9, 1.8] });
      scatter('lotus', 12, { rMax: 2.8, colors: [0xffb0d0], lift: 0.14 });
      roam('wisp', 80, { mode: 'petal', colors: [0xffb8d4, 0xffe0ec], lift: 3.5, speed: 0.5, circle: [0.6, 1.8] });
      roam('deer', 12, { colors: [0xc89060, 0xb87848, 0xe8d8c0], scale: 1.35, speed: 0.22 });
    } else if (def.kind === 'spring') {
      for (const [dx, dz] of [[0, 0], [5.5, 2], [-5, 3.5], [1.5, -6]]) {
        const bath = water(dx, dz, 1.75, 0x60c8c8, 0xd8e0c8);
        const px = x + dx, pz = z + dz;
        h.add('hotrock', px, heightAt(px, pz) - 0.05, pz, rnd() * 6.3, 1);
        chimneys.push({ x: px, y: heightAt(px, pz) + 0.2, z: pz, p: rnd() * 9 });
        for (let i = 0; i < 4; i++) {
          const a = rnd() * 6.3, d = rnd() * 1.1;
          actors.push({ type: 'bather', v, bath, mode: 'bathe', x: px + Math.cos(a) * d, z: pz + Math.sin(a) * d, lift: 0.08, p: rnd() * 50, s: 1.5, c: 0xffffff });
        }
      }
      scatter('sakura', 12, { rMin: 8, s: [0.7, 1.1] });
      scatter('reed', 40, { rMin: 7 });
    } else if (def.kind === 'bones') {
      for (const [dx, dz, rot, s] of [[0, 0, 0.4, 1.9], [9, 7, 2.4, 1.1], [-10, 5, -1.1, 1.25], [-4, -11, 4, 0.9]]) {
        const ground = u => heightAt(x + dx + Math.cos(rot)*u*s, z + dz - Math.sin(rot)*u*s);
        const slope = (ground(4) - ground(-2.6)) / (6.6*s);
        const y = Math.min(ground(0), ground(4) - 4*s*slope) - .055*s;
        h.add('skeleton', x + dx, y, z + dz, rot, s, 0xffffff, s, s, Math.atan(slope));
      }
      scatter('deadtree', 18, { rMin: 7, s: [0.6, 1.2] });
      scatter('crystal', 10, { rMin: 3, s: [0.3, 0.6], colors: [0xff7040, 0xffb040] });
      roam('wisp', 30, { mode: 'float', colors: [0xff9050, 0xffd070], lift: 2.5, speed: 0.15 });
    }
    for (const mesh of h.build().children) {
      const near = details[mesh.name];
      if (near) lod.push({ mesh, near, far: mesh.geometry });
    }
    places.push({ name: v.name, wx: x, wz: z, wy: def.sea ? 0 : heightAt(x, z), view: [10, 24, 0] });
  }

  const stags = new StagHerd(group, details, actors.filter(a => a.type === 'deer').length);
  const meshes = {};
  for (const type of ['wisp', 'fish', 'turtle', 'deer', 'bather']) {
    const swimming = type === 'fish' || type === 'turtle';
    const material = swimming ? instancedMaterial({ roofLines: false, swim: type }) : mat;
    meshes[type] = kit.mover(swimming && details[type] || geos[type], material, actors.filter(a => a.type === type).length);
    meshes[type].name = type;
  }

  // Vòng sóng dùng tọa độ lúc cá tiếp nước, không chạy theo cá sau khi lặn.
  const rippleMat = new THREE.MeshBasicMaterial({
    transparent: true, opacity: .62, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const rings = new THREE.InstancedMesh(new THREE.RingGeometry(.92, 1, 32).rotateX(-Math.PI / 2),
    rippleMat, Math.max(1, actors.filter(a => a.mode === 'leap').length));
  rings.frustumCulled = false;
  rings.name = 'landingRipples';
  rings.count = 0;
  group.add(rings);
  const rippleMatrix = new THREE.Matrix4(), rippleColor = new THREE.Color();
  function splash(a, t) {
    const elapsed = ((t * 1.4 + Math.PI) % (Math.PI * 2)) / 1.4;
    if (elapsed > .96) return;
    const u = (t - elapsed) * a.w / a.r;
    const x = a.x + a.r * Math.cos(u), z = a.z + a.r * Math.sin(u);
    const y = a.pond ? a.pond.surface(x, z) : 0;
    const size = a.s * (.07 + .36 * elapsed);
    rippleMatrix.makeScale(size, 1, size).setPosition(x, y + .026, z);
    const intensity = (1 - elapsed / .96) ** 2;
    rings.setMatrixAt(rings.count, rippleMatrix);
    rings.setColorAt(rings.count++, rippleColor.setRGB(.59 * intensity, .92 * intensity, intensity));
  }

  function update(time, camera) {
    const cam = camera.position;
    kit.cull(cam);
    for (const { mesh, near, far } of lod) {
      const active = mesh.geometry === near;
      const sphere = mesh.boundingSphere;
      const close = mesh.parent.visible && sphere.center.distanceTo(cam) - sphere.radius < (active ? 68 : 55);
      if (close === active) continue;
      mesh.geometry = close ? near : far;
      mesh.computeBoundingSphere();
    }
    kit.begin();
    stags.begin();
    rings.count = 0;
    for (const a of actors) {
      if (Math.abs(a.v.x - cam.x) > 170 || Math.abs(a.v.z - cam.z) > 170) continue;
      const mesh = meshes[a.type];
      const t = time + a.p;
      if (a.mode === 'bathe') {
        kit.put(mesh, a.x, a.bath.surface(a.x, a.z) + .01 + Math.sin(t * 1.3) * 0.025, a.z, a.p + Math.sin(t * 0.35) * 0.8, a.s, a.c);
        continue;
      }
      const moved = a.mode === 'walk' ? t + Math.sin(t * 0.45) * 1.9 : t;
      const ang = (moved * a.w) / a.r;
      if (a.type === 'deer' && stags.put(cam, a, ang, 1 + Math.cos(t * .45) * .855, a.c)) continue;
      const px = a.x + Math.cos(ang) * a.r, pz = a.z + Math.sin(ang) * a.r;
      const dir = Math.sign(a.w);
      const yaw = Math.atan2(-Math.cos(ang) * dir, -Math.sin(ang) * dir);
      const ground = a.pond ? a.pond.surface(px, pz) : a.v.sea ? 0 : heightAt(px, pz);
      if (a.mode === 'float') {
        kit.put(mesh, px, ground + 0.4 + (a.p % a.lift) + Math.sin(t * 1.1) * 0.3, pz, yaw, a.s, a.c);
      } else if (a.mode === 'petal') {
        const fall = (a.p + time * 0.35) % a.lift;
        kit.put(mesh, px, ground + a.lift - fall, pz, yaw, a.s * 0.55, a.c, Math.sin(t * 3), Math.cos(t * 2.3));
      } else if (a.mode === 'leap') {
        const leap = Math.sin(t * 1.4);
        if ((cam.x - px) ** 2 + (cam.y - ground) ** 2 + (cam.z - pz) ** 2 < 55 ** 2) splash(a, t);
        if (leap > 0) kit.put(mesh, px, ground - 0.05 + leap * 0.6, pz, yaw, a.s, a.c, Math.cos(t * 1.4) * 1.1);
      } else if (a.mode === 'swim') {
        kit.put(mesh, px, ground + .018 + Math.sin(t * .9) * .026, pz, yaw, a.s, a.c, Math.sin(t * 1.8) * 0.08);
      } else {
        kit.put(mesh, px, ground + a.lift + Math.abs(Math.sin(moved * 5)) * 0.03, pz, yaw, a.s, a.c);
      }
    }
    stags.end();
    kit.end();
    rings.visible = rings.count > 0;
    if (rings.visible) {
      rings.instanceMatrix.needsUpdate = true;
      rings.instanceColor.needsUpdate = true;
    }
  }

  return { group, places, update, actors, ponds };
}
