// Địa danh đặc biệt: đền chùa, pháo đài quân sự, phong hỏa đài, cửa hang động.
import * as THREE from 'three';
import { heightAt, masksAt, srcToWorld, mulberry } from './world.js';
import { part, merge, instancedMaterial, buildingModels } from './models.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const ball = (r, sx = 1, sy = 1, sz = 1, d = 1) => new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz);
const roofGeo = (w, h, d) => cyl(0.28, 0.72, h, 4).rotateY(Math.PI / 4).scale(w, 1, d);

// ---- mô hình, mặt trước quay về +z
function models() {
  // tam quan: ba lối vào, ba mái
  const gate = merge([
    ...[-1.7, -0.6, 0.6, 1.7].map((x) => part(box(0.22, 1.5, 0.3), 0xa8402f, { x, y: 0.75 })),
    part(box(3.7, 0.2, 0.36), 0xa8402f, { y: 1.42 }),
    part(roofGeo(1.9, 0.4, 0.8), 0xffffff, { y: 2.1, tint: 1 }),
    part(box(1.2, 0.42, 0.3), 0xe6d8bd, { y: 1.72 }),
    ...[-1.2, 1.2].map((x) => part(roofGeo(1.3, 0.3, 0.7), 0xffffff, { x, y: 1.65, tint: 1 })),
    part(box(0.7, 0.2, 0.34), 0xe0b030, { y: 1.7, glow: 0.2 }),
  ]);
  // chính điện hai tầng mái, đầu đao
  const sanctum = merge([
    part(box(4.6, 0.35, 3.2), 0x9a9286, { y: 0.17 }),
    part(box(1.6, 0.18, 0.5), 0x8a8276, { y: 0.09, z: 1.8 }),
    part(box(3.2, 1.1, 1.9), 0xb04a34, { y: 0.9 }),
    ...[-1.8, -1.08, -0.36, 0.36, 1.08, 1.8].map((x) => part(cyl(0.1, 0.1, 1.2, 7), 0x7a2418, { x, y: 0.95, z: 1.28 })),
    ...[-0.72, 0, 0.72].map((x) => part(box(0.42, 0.7, 0.03), 0x4a3020, { x, y: 0.72, z: 0.97, glow: 1 })),
    part(roofGeo(4.2, 0.65, 2.9), 0xffffff, { y: 1.82, tint: 1 }),
    part(box(2.1, 0.55, 1.1), 0xe6d8bd, { y: 2.35 }),
    part(roofGeo(2.9, 0.75, 1.9), 0xffffff, { y: 2.98, tint: 1 }),
    part(box(1.5, 0.1, 0.12), 0xe0b030, { y: 3.4 }),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => part(cone(0.1, 0.55, 5), 0xe0b030, { x: sx * 1.55, y: 1.72, z: sz * 1.08 }))),
  ]);
  const belltower = merge([
    part(box(1.2, 0.3, 1.2), 0x9a9286, { y: 0.15 }),
    ...[-0.45, 0.45].flatMap((x) => [-0.45, 0.45].map((z) => part(cyl(0.07, 0.07, 1.3, 6), 0x7a2418, { x, y: 0.95, z }))),
    part(cyl(0.22, 0.34, 0.55, 10), 0x8a6a2a, { y: 1.05 }),
    part(box(0.9, 0.08, 0.08), 0x5a3a20, { y: 1.45 }),
    part(roofGeo(1.7, 0.55, 1.7), 0xffffff, { y: 1.85, tint: 1 }),
    part(cone(0.08, 0.4, 6), 0xe0b030, { y: 2.3 }),
  ]);
  const stupa = merge([
    part(box(0.7, 0.25, 0.7), 0xb8b0a0, { y: 0.12 }),
    part(ball(0.3, 1, 0.9, 1), 0xeae4d6, { y: 0.48 }),
    part(cone(0.16, 0.6, 8), 0xe0b030, { y: 1.0 }),
  ]);
  const burner = merge([
    part(cyl(0.26, 0.18, 0.3, 8), 0x6a5a30, { y: 0.4 }),
    ...[-0.14, 0.14].map((x) => part(box(0.05, 0.28, 0.05), 0x4a3c20, { x, y: 0.14 })),
    part(box(0.02, 0.24, 0.02), 0xff8030, { y: 0.65, glow: 0.4 }),
  ]);
  // đại tượng Phật ngồi trên đài sen
  const buddha = merge([
    part(cyl(2.5, 2.9, 0.6, 12), 0x9a9286, { y: 0.3 }),
    ...Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return part(ball(0.42, 0.8, 1.2, 0.8, 0), 0xf0a8bc, { x: Math.cos(a) * 1.95, y: 0.85, z: Math.sin(a) * 1.95 });
    }),
    part(cyl(1.9, 1.7, 0.45, 12), 0xe8c860, { y: 0.95 }),
    part(ball(1, 1.75, 0.5, 1.15), 0xe0b43a, { y: 1.5, z: 0.15 }),
    part(ball(1, 0.95, 1.35, 0.72), 0xe8bc40, { y: 2.55, z: -0.1 }),
    ...[-0.95, 0.95].map((x) => part(ball(0.4, 0.75, 2.1, 0.8), 0xe0b43a, { x, y: 2.3 })),
    ...[-0.35, 0.35].map((x) => part(ball(0.3, 1.5, 0.65, 0.9), 0xf0cc60, { x, y: 1.85, z: 0.85 })),
    part(ball(0.56, 0.95, 1.08, 0.95, 2), 0xf0cc60, { y: 4.1 }),
    part(ball(0.28, 1, 0.9, 1), 0x8a6a28, { y: 4.72 }),
    part(ball(0.58, 1, 0.62, 0.98), 0x8a6a28, { y: 4.38, z: -0.1 }),
    ...[-0.56, 0.56].map((x) => part(box(0.1, 0.5, 0.14), 0xf0cc60, { x, y: 3.95 })),
    part(new THREE.TorusGeometry(1.15, 0.07, 6, 28), 0xffd860, { y: 4.1, z: -0.65, glow: 0.35 }),
  ]);
  // đền sa mạc: kim tự tháp bậc và cột đá
  const ziggurat = merge([
    ...[5.2, 4.1, 3.0, 1.9].map((w, i) => part(box(w, 0.7, w), i % 2 ? 0xd8b078 : 0xc89c64, { y: 0.35 + i * 0.7 })),
    part(box(1.0, 3.0, 0.5), 0xb08650, { y: 1.5, z: 2.45, rx: -0.55 }),
    part(box(1.1, 0.8, 1.1), 0xe8c890, { y: 3.2 }),
    part(cone(0.9, 0.7, 4), 0xe0b030, { y: 3.95, ry: Math.PI / 4, glow: 0.2 }),
  ]);
  const obelisk = merge([
    part(box(0.45, 0.25, 0.45), 0xb08650, { y: 0.12 }),
    part(cyl(0.12, 0.22, 2.4, 4), 0xd8b078, { y: 1.45 }),
    part(cone(0.14, 0.3, 4), 0xe0b030, { y: 2.8 }),
  ]);
  const court = merge([part(box(1, 1, 1), 0xffffff, { y: -0.5, tint: 1 })]);

  // ---- quân sự
  const barrack = merge([
    part(box(2.4, 0.6, 0.9), 0x8a6a48, { y: 0.3 }),
    part(roofGeo(2.9, 0.45, 1.35), 0xffffff, { y: 0.82, tint: 1 }),
    ...[-0.8, 0, 0.8].map((x) => part(box(0.24, 0.34, 0.03), 0x4a3020, { x, y: 0.28, z: 0.46, glow: 1 })),
  ]);
  const tent = merge([
    part(cone(0.75, 0.85, 6), 0xffffff, { y: 0.42, tint: 1 }),
    part(box(0.26, 0.38, 0.04), 0x3a2a1c, { y: 0.19, z: 0.6 }),
    part(cyl(0.02, 0.02, 0.35, 4), 0x4a3525, { y: 0.98 }),
    part(box(0.22, 0.13, 0.02), 0xc0392b, { x: 0.12, y: 1.08 }),
  ]);
  const banner = merge([
    part(cyl(0.035, 0.045, 2.2, 5), 0x4a3525, { y: 1.1 }),
    part(box(0.5, 1.05, 0.03), 0xffffff, { x: 0.28, y: 1.55, tint: 1 }),
    part(box(0.24, 0.24, 0.05), 0xe0b030, { x: 0.28, y: 1.65 }),
    part(cone(0.07, 0.2, 4), 0xc8ccd2, { y: 2.3 }),
  ]);
  const catapult = merge([
    part(box(1.3, 0.14, 0.7), 0x7a5232, { y: 0.28 }),
    ...[-0.5, 0.5].flatMap((x) => [-0.42, 0.42].map((z) => part(cyl(0.2, 0.2, 0.09, 8), 0x4a3020, { x, y: 0.2, z, rx: Math.PI / 2 }))),
    ...[-0.25, 0.25].map((z) => part(box(0.1, 0.7, 0.1), 0x6a4428, { x: 0.1, y: 0.68, z })),
    part(new THREE.BoxGeometry(1.5, 0.1, 0.1).rotateZ(0.6), 0x8a6038, { y: 0.85 }),
    part(ball(0.17), 0x77726a, { x: 0.62, y: 1.3 }),
  ]);
  const target = merge([
    ...[-0.18, 0.18].map((x) => part(box(0.05, 0.5, 0.05), 0x5a3c24, { x, y: 0.25 })),
    part(cyl(0.34, 0.34, 0.08, 12), 0xeadcb8, { y: 0.65, rx: Math.PI / 2 }),
    part(cyl(0.2, 0.2, 0.1, 10), 0xc0392b, { y: 0.65, rx: Math.PI / 2 }),
    part(cyl(0.07, 0.07, 0.12, 8), 0xe0b030, { y: 0.65, rx: Math.PI / 2 }),
  ]);
  const rack = merge([
    part(box(1.1, 0.07, 0.07), 0x5a3c24, { y: 0.55 }),
    ...[-0.5, 0.5].map((x) => part(box(0.07, 0.55, 0.07), 0x5a3c24, { x, y: 0.27 })),
    ...[-0.36, -0.18, 0, 0.18, 0.36].flatMap((x) => [part(box(0.03, 0.95, 0.03), 0x7a5a3a, { x, y: 0.5, z: 0.07 }), part(cone(0.045, 0.16, 4), 0xc8ccd2, { x, y: 1.05, z: 0.07 })]),
  ]);
  const beacon = merge([
    part(cyl(0.65, 0.95, 2.2, 8), 0x9a9286, { y: 1.1 }),
    part(cyl(0.85, 0.75, 0.3, 8), 0x8a8276, { y: 2.35 }),
    ...Array.from({ length: 8 }, (_, i) => part(box(0.22, 0.24, 0.16), 0x8a8276, { x: Math.cos((i / 8) * 6.2832) * 0.75, y: 2.6, z: Math.sin((i / 8) * 6.2832) * 0.75 })),
    part(cone(0.3, 0.6, 6), 0xff7a20, { y: 2.8, glow: 1 }),
  ]);
  const warship = merge([
    part(box(3.2, 0.5, 1.0), 0x5a3a24, { y: 0.28 }),
    part(cone(0.5, 0.9, 4).rotateZ(-Math.PI / 2).scale(1, 0.55, 1.4), 0x4a2e1c, { x: 2.0, y: 0.3 }),
    part(box(0.8, 0.45, 0.9), 0x6a4428, { x: -1.25, y: 0.74 }),
    part(roofGeo(1.1, 0.25, 1.1), 0x7c3422, { x: -1.25, y: 1.1 }),
    ...[-0.55, 0.35, 1.15].flatMap((x, i) => [
      part(cyl(0.035, 0.045, 1.9 - i * 0.2, 5), 0x3a2618, { x, y: 1.45 - i * 0.1 }),
      part(box(0.05, 1.05 - i * 0.12, 0.95), 0xffffff, { x: x + 0.05, y: 1.5 - i * 0.12, tint: 1 }),
    ]),
    ...[-0.9, -0.3, 0.3, 0.9].flatMap((x) => [-0.52, 0.52].map((z) => part(cyl(0.16, 0.16, 0.05, 8), 0xc8a040, { x, y: 0.45, z, rx: Math.PI / 2 }))),
  ]);

  // ---- người (mặt quay về +x như mọi sinh vật chuyển động)
  const legs = (color) => [-0.04, 0.04].map((z) => part(cyl(0.028, 0.022, 0.18, 5), color, { y: 0.09, z }));
  const monk = merge([
    part(cyl(0.05, 0.11, 0.3, 7), 0xe8862a, { y: 0.24 }),
    part(box(0.03, 0.26, 0.15), 0xa8402f, { x: 0.05, y: 0.27 }),
    part(ball(0.06), 0xe8b98c, { y: 0.45 }),
    ...legs(0x6a4a30),
  ]);
  const soldier = merge([
    part(cyl(0.065, 0.08, 0.2, 7), 0xffffff, { y: 0.28, tint: 1 }),
    part(box(0.12, 0.12, 0.17), 0x6a6e76, { y: 0.31 }),
    part(ball(0.05), 0xe8b98c, { y: 0.43 }),
    part(cone(0.085, 0.09, 8), 0x8a9098, { y: 0.5 }),
    part(box(0.02, 0.8, 0.02), 0x5a3c24, { x: 0.03, y: 0.45, z: 0.12 }),
    part(cone(0.03, 0.12, 4), 0xd8dce2, { x: 0.03, y: 0.9, z: 0.12 }),
    part(cyl(0.09, 0.09, 0.03, 8), 0xa8402f, { x: 0.02, y: 0.28, z: -0.12, rx: Math.PI / 2 }),
    ...legs(0x33363e),
  ]);

  // ---- cửa hang: vòm đá sần, lòng tối, thạch nhũ và đuốc
  const rock = (r, x, y, z, seed, color) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = Math.sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7 + seed) * 43758.5;
      p.setXYZ(i, p.getX(i) * (0.72 + 0.56 * (s - Math.floor(s))), p.getY(i) * (0.72 + 0.56 * ((s * 7) % 1 + 1) % 1), p.getZ(i) * (0.75 + 0.5 * (s - Math.floor(s))));
    }
    return part(g, color, { x, y, z });
  };
  const arch = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    arch.push(rock(0.68, Math.cos(a) * 2.95, Math.sin(a) * 2.75 + 0.15, 0, i * 3.1, i % 2 ? 0x8a8074 : 0x736b60));
    arch.push(rock(1.1, Math.cos(a) * 3.4, Math.sin(a) * 3.0, -1.2, i * 5.7, 0x625b52));
  }
  const cavemouth = merge([
    ...arch,
    rock(2.6, 0, 1.4, -3.6, 41, 0x565048),
    part(new THREE.CircleGeometry(2.8, 24, 0, Math.PI), 0x020203, { y: 0.15, z: -0.35 }),
    part(box(5.6, 0.5, 0.1), 0x020203, { y: -0.05, z: -0.35 }),
    ...[-1.1, -0.4, 0.5, 1.2].map((x, i) => part(cone(0.14, 0.55 + (i % 2) * 0.25, 5).rotateX(Math.PI), 0x8a8276, { x, y: 2.45 - Math.abs(x) * 0.35, z: 0.1 })),
    ...[-2.35, 2.35].flatMap((x) => [part(cyl(0.05, 0.05, 0.9, 5), 0x4a3020, { x, y: 0.45, z: 1.15 }), part(cone(0.13, 0.3, 6), 0xff8a20, { x, y: 1.02, z: 1.15, glow: 1 })]),
  ]);

  const b = buildingModels();
  return { gate, sanctum, belltower, stupa, burner, buddha, ziggurat, obelisk, court, barrack, tent, banner, catapult, target, rack, beacon, warship, monk, soldier, cavemouth, pagoda: b.pagoda, wall: b.wall, tower: b.tower, lamp: b.lamp };
}

const TEMPLES = [
  { name: 'Chùa Tuyết Sơn', at: [372, 300], roof: 0x44627a },
  { name: 'Chùa Trúc Lâm', at: [672, 235], roof: 0x2f6b4a },
  { name: 'Đền Mặt Trời', at: [1128, 272], roof: 0xd2a468, desert: true },
  { name: 'Chùa Hồng Diệp', at: [215, 505], roof: 0xa8442c },
  { name: 'Đại Phật Tự', at: [712, 462], roof: 0xc8862a, buddha: true },
  { name: 'Đền Hải Thần', at: [1138, 548], roof: 0x2d7e94 },
  { name: 'Thiền viện Thạch Nham', at: [660, 735], roof: 0x5d6368, buddha: true },
];
const FORTS = [
  { name: 'Ải Bắc Môn', at: [405, 345], color: 0x2e6da4 },
  { name: 'Đại doanh Lục Thịnh', at: [748, 305], color: 0x3f8f5a },
  { name: 'Đồn Sa Mạc', at: [1055, 330], color: 0xd9a030 },
  { name: 'Quan ải Hòa Dương', at: [290, 495], color: 0xc0392b },
  { name: 'Đại doanh Trung Hòa', at: [640, 512], color: 0x7a4a9a },
  { name: 'Thủy trại Hải Lam', at: [1090, 610], color: 0x2d9ab0, navy: true },
  { name: 'Pháo đài Thạch Quan', at: [740, 725], color: 0x8a8f96 },
];
const CAVES = [
  { name: 'Động Băng Tinh', at: [300, 270], theme: 'ice' },
  { name: 'Hang Hỏa Diệm', at: [235, 450], theme: 'fire' },
  { name: 'Động Thạch Nhũ', at: [560, 725], theme: 'amber' },
  { name: 'Hang Ngọc Bích', at: [840, 750], theme: 'jade' },
  { name: 'Động Tử Tinh', at: [470, 620], theme: 'violet' },
  { name: 'Hang Mộc Linh', at: [590, 170], theme: 'jade' },
];

export function createLandmarks(settlements, grotto = {}) {
  const geos = models();
  if (grotto.karstGate) geos.cavemouth = grotto.karstGate;
  const rnd = mulberry(8888);
  const { clearings, chimneys } = settlements;
  const mat = instancedMaterial({ build: true });
  const rawMat = instancedMaterial(); // đá tự nhiên: không phủ vân gạch
  const group = new THREE.Group();
  const places = { temple: [], fort: [], cave: [] };
  const holders = []; // nhóm theo địa điểm để ẩn khi ở xa
  const dummy = new THREE.Object3D();

  const dry = (x, z) => heightAt(x, z) > 0.4 && masksAt(x, z).river < 0.15 && masksAt(x, z).road < 0.2;
  const away = (x, z, r) =>
    settlements.sites.every((s) => Math.hypot(s.wx - x, s.wz - z) > s.radius * 1.2 + r) &&
    clearings.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r + 2);
  const ring = (x, z, r) => Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 12) * 6.2832) * r, z + Math.sin((i / 12) * 6.2832) * r]);

  // tìm bãi đất bằng gần điểm mong muốn (xoắn ốc từ trong ra)
  function flatSite(at, r) {
    const [ox, oz] = srcToWorld(...at);
    let best = null;
    for (let i = 0; i < 1600; i++) {
      const d = Math.sqrt(i) * 3.2, a = i * 2.39996;
      const x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d;
      if (!dry(x, z) || !away(x, z, r)) continue;
      const pts = [...ring(x, z, r), ...ring(x, z, r * 0.5)];
      if (!pts.every(([px, pz]) => dry(px, pz))) continue;
      const hs = pts.map(([px, pz]) => heightAt(px, pz));
      const spread = Math.max(...hs) - Math.min(...hs);
      const score = spread + d * 0.004;
      if (!best || score < best.score) best = { x, z, score, spread, top: Math.max(...hs), low: Math.min(...hs) };
      if (spread < 0.8) break;
    }
    return best;
  }

  function holder(x, z) {
    const list = {};
    const g = new THREE.Group();
    group.add(g);
    holders.push({ g, x, z });
    return {
      add(type, px, py, pz, rot = 0, s = 1, color = 0xffffff, sy = s, sz = s) {
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, rot, 0);
        dummy.scale.set(s, sy, sz);
        dummy.updateMatrix();
        (list[type] ||= []).push({ m: dummy.matrix.clone(), c: new THREE.Color(color) });
      },
      build() {
        for (const [type, items] of Object.entries(list)) {
          const mesh = new THREE.InstancedMesh(geos[type], type === 'cavemouth' ? rawMat : mat, items.length);
          items.forEach((it, i) => {
            mesh.setMatrixAt(i, it.m);
            mesh.setColorAt(i, it.c);
          });
          mesh.computeBoundingSphere();
          g.add(mesh);
        }
      },
    };
  }

  // ---- đền chùa
  const monks = [];
  for (const t of TEMPLES) {
    const site = flatSite(t.at, 9);
    if (!site) continue;
    const { x, z } = site;
    const y = site.top + 0.12;
    const h = holder(x, z);
    clearings.push({ x, z, r: 10.5, noFarm: true });
    h.add('court', x, y, z, 0, 13, t.desert ? 0xcfa970 : 0xaaa292, y - site.low + 1.5, 15);
    h.add('gate', x, y, z + 6.8, 0, 1.15, t.roof);
    if (t.desert) {
      h.add('ziggurat', x, y, z - 2.5, 0, 1.15);
      for (const sx of [-3, 3]) for (const dz of [1.5, 4.5]) h.add('obelisk', x + sx, y, z + dz);
    } else if (t.buddha) {
      h.add('buddha', x, y, z - 3.6, 0, 1.15);
      h.add('sanctum', x - 4.1, y, z + 0.6, Math.PI / 2, 0.85, t.roof);
      h.add('sanctum', x + 4.1, y, z + 0.6, -Math.PI / 2, 0.85, t.roof);
      h.add('belltower', x - 4.6, y, z + 4.6, 0, 1, t.roof);
      h.add('pagoda', x + 4.6, y - 0.05, z - 4.6, 0, 0.85, t.roof);
    } else {
      h.add('sanctum', x, y, z - 2.8, 0, 1.35, t.roof);
      h.add('belltower', x - 4.4, y, z + 2.4, 0, 1.15, t.roof);
      h.add('belltower', x + 4.4, y, z + 2.4, 0, 1.15, t.roof);
      h.add('pagoda', x + 4.3, y - 0.05, z - 4.4, 0, 1.05, t.roof);
      for (let i = 0; i < 5; i++) h.add('stupa', x - 5.3, y, z - 5.5 + i * 1.5, 0, 0.9 + rnd() * 0.25);
    }
    h.add('burner', x, y, z + 2.2, 0, 1.3);
    for (const sx of [-1.5, 1.5]) for (const dz of [3.4, 5.4]) h.add('lamp', x + sx, y, z + dz, 0, 1.2);
    h.build();
    chimneys.push({ x, y: y + 0.9, z: z + 2.2, p: rnd() * 9 });
    for (let i = 0; i < 12; i++) monks.push({ x, z: z + 1.8, y, r: 1.2 + (i % 3) * 0.75, p: (i / 12) * 6.2832, w: i % 3 === 1 ? -0.16 : 0.16 });
    places.temple.push({ name: t.name, wx: x, wz: z, wy: y, view: [8, 17, 0] });
  }
  // miếu nhỏ bên đường làng
  const shrines = holder(0, 0);
  holders[holders.length - 1].always = true;
  let made = 0;
  for (let i = 3; i < clearings.length && made < 60; i += 5) {
    const c = clearings[i];
    if (c.noFarm) continue;
    for (let k = 0; k < 8; k++) {
      const a = rnd() * 6.2832, x = c.x + Math.cos(a) * 9.5, z = c.z + Math.sin(a) * 9.5;
      if (!dry(x, z)) continue;
      shrines.add('belltower', x, heightAt(x, z) - 0.06, z, -a, 0.6, 0x8c3a2a);
      shrines.add('burner', x - Math.cos(a) * 0.8, heightAt(x, z), z - Math.sin(a) * 0.8, 0, 0.8);
      made++;
      break;
    }
  }
  shrines.build();

  // ---- quân sự
  const squads = [];
  const ships = [];
  for (const f of FORTS) {
    const site = flatSite(f.at, 11);
    if (!site) continue;
    const { x, z } = site;
    const y = site.top + 0.12;
    const h = holder(x, z);
    clearings.push({ x, z, r: 13, noFarm: true });
    h.add('court', x, y, z, 0, 18, 0xa8906a, y - site.low + 1.5, 18);
    // tường thành vuông, cổng phía +z, tháp góc
    for (let i = 0; i < 13; i++) {
      const t = -8.4 + i * 1.4;
      h.add('wall', x + t, y - 0.05, z - 9, 0, 1.42, 0xa59c8c, 1, 1);
      if (Math.abs(t) > 1.6) h.add('wall', x + t, y - 0.05, z + 9, 0, 1.42, 0xa59c8c, 1, 1);
      h.add('wall', x - 9, y - 0.05, z + t, Math.PI / 2, 1.42, 0xa59c8c, 1, 1);
      h.add('wall', x + 9, y - 0.05, z + t, Math.PI / 2, 1.42, 0xa59c8c, 1, 1);
    }
    for (const sx of [-9, 9]) for (const sz of [-9, 9]) {
      h.add('tower', x + sx, y - 0.05, z + sz, 0, 1.1);
      h.add('banner', x + sx, y + 2.8, z + sz, 0, 0.8, f.color);
    }
    for (const sx of [-2, 2]) {
      h.add('tower', x + sx, y - 0.05, z + 9, 0, 0.9);
      h.add('banner', x + sx, y, z + 10.2, 0, 1.2, f.color);
    }
    h.add('sanctum', x, y, z - 6.2, 0, 1.05, f.color);
    for (const dz of [-3, 0, 3]) {
      h.add('barrack', x - 7, y, z + dz, Math.PI / 2, 1, 0x6a4c3c);
      h.add('tent', x + 6.2, y, z + dz, -Math.PI / 2, 1, 0xd8ccb0);
      h.add('tent', x + 7.8, y, z + dz + 1.4, -Math.PI / 2, 0.9, 0xc8b890);
    }
    for (let i = 0; i < 4; i++) h.add('target', x - 7.6 + i * 1.1, y, z + 7.4, Math.PI, 1);
    for (let i = 0; i < 3; i++) h.add('catapult', x + 3.6 + i * 2, y, z + 6.8, -Math.PI / 2, 1);
    for (const sx of [-4.6, 4.6]) h.add('rack', x + sx, y, z - 4.4, 0, 1);
    for (const sx of [-3.4, 3.4]) h.add('banner', x + sx, y, z - 3.6, 0, 1.4, f.color);
    h.build();
    chimneys.push({ x: x + 5, y: y + 0.3, z: z - 5.5, p: rnd() * 9 });
    squads.push({ x, y, z, color: f.color });
    places.fort.push({ name: f.name, wx: x, wz: z, wy: y, view: [13, 22, 0.35] });

    // thủy trại: hạm đội ngoài biển gần nhất
    if (f.navy) {
      for (let i = 1, found = 0; i < 4000 && found < 7; i++) {
        const d = 12 + Math.sqrt(i) * 3, a = i * 2.39996;
        const sx = x + Math.cos(a) * d, sz = z + Math.sin(a) * d;
        if (!ring(sx, sz, 5).every(([px, pz]) => heightAt(px, pz) < -0.5) || heightAt(sx, sz) > -0.8) continue;
        if (ships.some((o) => Math.hypot(o.x - sx, o.z - sz) < 7)) continue;
        ships.push({ x: sx, z: sz, p: rnd() * 6.3 });
        found++;
      }
    }
  }
  // phong hỏa đài trên đỉnh đồi dọc biên cương
  const towers = holder(0, 0);
  holders[holders.length - 1].always = true;
  const beacons = [];
  for (let i = 0; i < 9000 && beacons.length < 30; i++) {
    const [x, z] = srcToWorld(120 + rnd() * 1200, 130 + rnd() * 720);
    const h = heightAt(x, z);
    if (h < 6 || h > 30 || !dry(x, z) || !away(x, z, 6) || beacons.some((b) => Math.hypot(b[0] - x, b[1] - z) < 190)) continue;
    if (!ring(x, z, 4).every(([px, pz]) => heightAt(px, pz) < h + 0.15)) continue;
    towers.add('beacon', x, h - 0.5, z, rnd() * 6.3, 1.25);
    clearings.push({ x, z, r: 3, noFarm: true });
    chimneys.push({ x, y: h + 3.4, z, p: rnd() * 9 });
    beacons.push([x, z]);
  }
  towers.build();

  // ---- cửa hang trên sườn núi
  for (const c of CAVES) {
    const [ox, oz] = srcToWorld(...c.at);
    let best = null;
    for (let i = 0; i < 9000 && !best; i++) {
      const d = Math.sqrt(i) * 3, a = i * 2.39996;
      const x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d;
      if (!dry(x, z) || !away(x, z, 6)) continue;
      const h = heightAt(x, z);
      const gx = heightAt(x + 3, z) - heightAt(x - 3, z), gz = heightAt(x, z + 3) - heightAt(x, z - 3);
      const slope = Math.hypot(gx, gz) / 6;
      if (slope < (i < 4000 ? 0.35 : 0.2) || slope > 1.1) continue;
      const rot = Math.atan2(-gx, -gz); // mặt cửa quay xuống dốc
      const fx = Math.sin(rot), fz = Math.cos(rot);
      // phía trước cửa phải thoáng
      if (heightAt(x + fx * 5, z + fz * 5) > h + 0.3 || heightAt(x + fx * 11, z + fz * 11) > h) continue;
      best = { x, z, h, rot, fx, fz };
    }
    if (!best) continue;
    const { x, z, h, rot, fx, fz } = best;
    const hd = holder(x, z);
    hd.add('cavemouth', x, h - 0.25, z, rot, 1.15);
    hd.build();
    clearings.push({ x: x + fx * 2, z: z + fz * 2, r: 6.5, noFarm: true });
    places.cave.push({ name: c.name, theme: c.theme, wx: x, wz: z, wy: h, view: [3.2, 11, rot], mouth: new THREE.Vector3(x + fx * 1.2, h + 1.4, z + fz * 1.2), rot });
  }

  // ---- sư tăng, binh lính, chiến thuyền chuyển động
  const dynamic = (geo, n) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.count = 0;
    group.add(m);
    return m;
  };
  const monkMesh = dynamic(geos.monk, monks.length);
  const soldierMesh = dynamic(geos.soldier, squads.length * 50);
  const shipMesh = dynamic(geos.warship, ships.length);
  const color = new THREE.Color();
  const put = (mesh, x, y, z, yaw, s, c = 0xffffff) => {
    const i = mesh.count++;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(c));
  };

  function update(time, camera) {
    const cam = camera.position;
    const near = (x, z, r) => Math.abs(x - cam.x) < r && Math.abs(z - cam.z) < r;
    for (const h of holders) h.g.visible = h.always || near(h.x, h.z, 900);
    monkMesh.count = soldierMesh.count = shipMesh.count = 0;
    for (const m of monks) {
      if (!near(m.x, m.z, 160)) continue;
      // đi nhiễu quanh sân
      const a = m.p + time * m.w;
      const dir = Math.sign(m.w);
      put(monkMesh, m.x + Math.cos(a) * m.r, m.y + Math.abs(Math.sin(time * 4 + m.p)) * 0.02, m.z + Math.sin(a) * m.r, Math.atan2(-Math.cos(a) * dir, -Math.sin(a) * dir), 1.15);
    }
    for (const s of squads) {
      if (!near(s.x, s.z, 180)) continue;
      // đội hình duyệt binh tiến lui đều bước
      const phase = (time * 0.09) % 2;
      const forward = phase < 1;
      const march = (forward ? phase : 2 - phase) * 4 - 2;
      const step = Math.abs(Math.sin(time * 6)) * 0.045;
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 7; col++) put(soldierMesh, s.x + (col - 3) * 0.75, s.y + step, s.z + march + (row - 2) * 0.7, forward ? -Math.PI / 2 : Math.PI / 2, 1.2, s.color);
      }
      // lính tuần quanh tường thành
      for (let i = 0; i < 12; i++) {
        const u = (time * 0.012 + i / 12) % 1, side = Math.floor(u * 4), t = (u * 4 - side) * 20.4 - 10.2;
        const [px, pz, yaw] = side === 0 ? [t, 10.2, 0] : side === 1 ? [10.2, -t, Math.PI / 2] : side === 2 ? [-t, -10.2, Math.PI] : [-10.2, t, -Math.PI / 2];
        put(soldierMesh, s.x + px, Math.max(heightAt(s.x + px, s.z + pz), 0), s.z + pz, yaw, 1.2, s.color);
      }
    }
    for (const o of ships) {
      if (!near(o.x, o.z, 700)) continue;
      const a = o.p + time * 0.07;
      put(shipMesh, o.x + Math.cos(a) * 3, 0.02 + Math.sin(time * 1.2 + o.p) * 0.05, o.z + Math.sin(a) * 3, -a - Math.PI / 2, 1.25, 0xc0392b);
    }
    for (const m of [monkMesh, soldierMesh, shipMesh]) {
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }

  return { group, places, update, counts: { shrines: made, beacons: beacons.length, ships: ships.length } };
}
