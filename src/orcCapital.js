// Kinh đô Orc 石州 (vùng 7 石原): bản sơ bộ dựng theo ảnh tham khảo của anh.
// Chỉ khối thô, nhưng đúng bố cục: vách đá phía bắc có thác, pháo đài chúa trên gò đông bắc,
// đại doanh tây bắc (army.js) với cổng ngà, đấu trường giữa phía bắc vây bởi nhà dài,
// chợ lều ở giữa với đoàn voi ma mút, sảnh yến đỏ lửa phía đông, vòng đá dựng trên gò đông,
// suối nóng bậc thang đông nam, khu lò rèn – mỏ – đường ray – bánh xe nước phía tây,
// cầu gỗ có mái qua sông phía nam, kho tròn – ruộng rào – đàn voi đông nam.
// Tọa độ cục bộ tính từ tâm kinh đô, -z là hướng bắc.
import * as THREE from 'three';
import { heightAt, masksAt, world, srcToWorld } from './world.js';
import { layout, distance, orcCliffZ } from './atlas.js';
import { part, merge, instancedMaterial } from './models.js';

const TAU = Math.PI * 2;
const VIEW_DIST = 1500;
const ANIM_DIST = 600;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const ball = (r, sx = 1, sy = 1, sz = 1, d = 1) => new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz);
const hipRoof = (w, h, d) => cyl(0.28, 0.72, h, 4).rotateY(Math.PI / 4).scale(w, 1, d);
const yawOf = (dx, dz) => Math.atan2(dx, dz);

const C = {
  timber: 0x4a3424,
  darkTimber: 0x35251a,
  hide: 0x9a6a44,
  hideDark: 0x7a5236,
  red: 0xa8281c,
  bone: 0xe8dcc0,
  rock: 0x4f4a45,
  stone: 0x7b736a,
  sand: 0xcfb487,
  fire: 0xff7a1a,
  water: 0x76d3cc,
  thatch: 0xc79a55,
};

// Ngà cong: n đoạn trụ, mọc thẳng rồi uốn dần về hướng phi (0 = +z, π/2 = +x)
function tusk(x, y, z, len, r, phi, bend = 1.9, color = C.bone) {
  const n = 6;
  const l = len / n;
  const out = [];
  let px = x, py = y, pz = z;
  for (let i = 0; i < n; i++) {
    const th = (bend * (i + 0.5)) / n;
    const dx = Math.sin(th) * Math.sin(phi), dy = Math.cos(th), dz = Math.sin(th) * Math.cos(phi);
    const rr = r * (1 - (0.8 * i) / n);
    out.push(part(cyl(rr * 0.8, rr, l * 1.08, 6), color, { x: px + (dx * l) / 2, y: py + (dy * l) / 2, z: pz + (dz * l) / 2, rx: th, ry: phi }));
    px += dx * l; py += dy * l; pz += dz * l;
  }
  return out;
}

export function orcModels() {
  // Pháo đài chúa: nền đá hai bậc, cầu thang lớn, đại sảnh với sọ sừng khổng lồ và hai ngà, tháp lửa hai bên
  const fortress = merge([
    part(box(30, 5, 22), C.rock, { y: 1.5 }),
    part(box(22, 4, 15), C.stone, { y: 6, z: -2 }),
    ...Array.from({ length: 8 }, (_, k) => part(box(6, k + 1, 1.6), 0x8a8278, { y: (k + 1) / 2 - 1, z: 18 - k * 1.5 })),
    part(box(14, 6, 9), C.darkTimber, { y: 11, z: -3 }),
    part(hipRoof(16, 3.4, 11), C.red, { y: 15.7, z: -3 }),
    part(ball(2.6, 1, 0.85, 1.2), C.bone, { y: 16.2, z: 2.4 }),
    ...[-1, 1].map((s) => part(box(0.8, 0.7, 0.3), 0x1a0d08, { x: s * 1.1, y: 16.6, z: 5.3, glow: 1 })),
    ...tusk(-2.3, 16.4, 2, 7, 0.65, -Math.PI / 2, 2.2),
    ...tusk(2.3, 16.4, 2, 7, 0.65, Math.PI / 2, 2.2),
    ...tusk(-5.5, 0, 17, 11, 0.9, Math.PI / 2, 1.7),
    ...tusk(5.5, 0, 17, 11, 0.9, -Math.PI / 2, 1.7),
    ...[-1, 1].flatMap((s) => [
      part(box(4.2, 10, 4.2), C.stone, { x: s * 13, y: 13, z: -4 }),
      part(cone(3.4, 3.2, 4), C.red, { x: s * 13, y: 19.6, z: -4, ry: Math.PI / 4 }),
      part(box(1.4, 1.2, 1.4), C.fire, { x: s * 13, y: 21.8, z: -4, glow: 1 }),
      part(box(1.2, 5, 0.15), C.red, { x: s * 13, y: 13, z: -1.8 }),
    ]),
    ...[-10, -4, 4, 10].map((x) => part(box(1.6, 4.4, 0.15), C.red, { x, y: 1.6, z: 11.1 })),
    ...[-4, 4].map((x) => part(box(1.4, 3.6, 0.15), C.red, { x, y: 11, z: 1.6 })),
    part(box(3, 4, 0.2), 0x2a120a, { y: 10, z: 1.6, glow: 1 }),
    ...[-4, 4].flatMap((x) => [
      part(cyl(0.5, 0.3, 1.2, 6), 0x3a3430, { x, y: 8.6, z: 5.5 }),
      part(cone(0.5, 1, 6), C.fire, { x, y: 9.6, z: 5.5, glow: 1 }),
    ]),
  ]);

  // Đấu trường bầu dục: tường gỗ tối, khán đài, sân cát, cổng nam, vòng ngà và cờ đỏ
  const arenaParts = [part(cyl(1, 1, 0.35, 28).scale(8, 1, 6), C.sand, { y: 0.15 })];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    if (Math.abs(a - Math.PI) < 0.2) continue; // cổng phía nam (+z)
    const ry = Math.atan2(Math.sin(a) * 10, Math.cos(a) * 8);
    for (const [rx, rz, h, w, col] of [
      [9, 7, 1.8, 2.2, 0x6b5440],
      [10, 8, 2.8, 2.5, 0x5a4532],
      [11.2, 9.2, 4.2, 2.8, C.darkTimber],
    ]) {
      arenaParts.push(part(box(w, h, 1.1), col, { x: Math.sin(a) * rx, y: h / 2, z: -Math.cos(a) * rz, ry: -ry }));
    }
    if (i % 4 === 0) arenaParts.push(part(box(1.1, 2.6, 0.12), C.red, { x: Math.sin(a) * 11.9, y: 2.6, z: -Math.cos(a) * 9.9, ry: -ry }));
    if (i % 3 === 1) arenaParts.push(...tusk(Math.sin(a) * 12.6, 0, -Math.cos(a) * 10.6, 7.5, 0.55, Math.atan2(Math.sin(a), -Math.cos(a)), 1.5));
  }
  const arena = merge(arenaParts);

  // Nhà dài da thú mái cong cao, ngà ở cửa, lỗ khói
  const longRoof = new THREE.CylinderGeometry(3, 3, 10, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 1.5, 1);
  const longhouse = merge([
    part(box(9.2, 0.5, 5.2), C.stone, { y: 0.25 }),
    part(box(8.6, 2, 4.4), C.hideDark, { y: 1.4 }),
    part(longRoof, 0xffffff, { y: 2.3, tint: 1 }),
    part(box(1.4, 1.6, 0.15), 0x2a120a, { y: 1.1, z: 2.25, glow: 1 }),
    part(box(1, 0.6, 1), C.darkTimber, { y: 6.8 }),
    ...tusk(-1.6, 0, 3.2, 4.6, 0.32, Math.PI / 2, 1.6),
    ...tusk(1.6, 0, 3.2, 4.6, 0.32, -Math.PI / 2, 1.6),
    part(box(0.9, 2.2, 0.1), C.red, { x: -3, y: 2.2, z: 2.3 }),
    part(box(0.9, 2.2, 0.1), C.red, { x: 3, y: 2.2, z: 2.3 }),
  ]);

  // Lều da và sạp chợ
  const tent = merge([
    part(cone(1.7, 2.8, 6), 0xffffff, { y: 1.4, tint: 1 }),
    part(cyl(0.05, 0.05, 1, 4), C.darkTimber, { y: 3.1 }),
    part(box(0.7, 0.9, 0.1), 0x2a1a10, { y: 0.45, z: 1.2 }),
  ]);
  const stall = merge([
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(cyl(0.06, 0.06, 1.8, 4), C.timber, { x: x * 1.1, y: 0.9, z: z * 0.7 }))),
    part(box(2.2, 0.6, 0.8), C.timber, { y: 0.4, z: 0.5 }),
    part(box(2.6, 0.12, 1.9), 0xffffff, { y: 1.9, rx: 0.25, tint: 1 }),
    part(ball(0.3, 1.4, 0.6, 1), 0xb0783c, { x: -0.5, y: 0.85, z: 0.5 }),
    part(ball(0.28, 1.2, 0.6, 1), 0x6f8a3a, { x: 0.5, y: 0.85, z: 0.5 }),
  ]);

  // Sảnh yến: tường gỗ tối, mái đỏ hai tầng, cửa rực lửa
  const feastHall = merge([
    part(box(13, 0.6, 8), C.stone, { y: 0.3 }),
    part(box(12, 3.8, 7), C.darkTimber, { y: 2.5 }),
    part(hipRoof(14, 2.4, 9), C.red, { y: 5.6 }),
    part(box(7, 1.6, 4), C.darkTimber, { y: 7.6 }),
    part(hipRoof(8.4, 1.8, 5.4), C.red, { y: 9.3 }),
    ...[-3.6, 0, 3.6].map((x) => part(box(1.8, 2.2, 0.15), 0xff6a20, { x, y: 1.7, z: 3.55, glow: 1 })),
    ...[-5.6, 5.6].map((x) => part(box(1.2, 3, 0.12), C.red, { x, y: 3, z: 3.6 })),
    ...[-6.5, 6.5].flatMap((x) => [part(cyl(0.4, 0.25, 1, 6), 0x3a3430, { x, y: 0.5, z: 4.6 }), part(cone(0.4, 0.8, 6), C.fire, { x, y: 1.4, z: 4.6, glow: 1 })]),
  ]);

  const standingStone = merge([
    part(cyl(0.45, 0.75, 7, 5).scale(1.3, 1, 0.8), 0x8f8a84, { y: 3.3 }),
    part(box(0.9, 0.12, 0.05), 0x5a2d1a, { y: 4.2, z: 0.62 }),
    part(box(0.6, 0.12, 0.05), 0x5a2d1a, { y: 3.6, z: 0.62 }),
  ]);
  const bonfire = merge([
    part(cyl(1.2, 1.4, 0.4, 8), 0x3a3430, { y: 0.2 }),
    part(cone(0.9, 2.2, 6), C.fire, { y: 1.4, glow: 1 }),
  ]);

  // Hồ suối nóng: bờ đá + mặt nước xanh ngọc
  const pool = merge([
    part(cyl(4, 4.2, 0.9, 12), 0x8a8278, { y: 0.1 }),
    part(cyl(3.4, 3.4, 0.95, 12), C.water, { y: 0.15, glow: 0.15 }),
  ]);

  // Lò luyện hình nón, ống khói cao, miệng lò sáng
  const furnace = merge([
    part(cyl(1.3, 2.6, 4.5, 8), 0x5d5650, { y: 2.25 }),
    part(cyl(0.55, 0.7, 4.5, 8), 0x4a4440, { y: 6.7 }),
    part(box(1.2, 1.2, 0.3), 0xff5a10, { y: 1, z: 2.1, glow: 1 }),
  ]);
  const smithy = merge([
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(cyl(0.12, 0.14, 2.8, 5), C.timber, { x: x * 2.2, y: 1.4, z: z * 1.5 }))),
    part(box(5.2, 0.25, 3.8), 0x6b4a32, { y: 2.9, rx: 0.12 }),
    part(box(1.6, 1, 1.2), 0x5d5650, { x: -1, y: 0.5 }),
    part(box(1, 0.3, 0.8), 0xff6a10, { x: -1, y: 1.05, glow: 1 }),
    part(box(0.7, 0.6, 0.4), 0x2e2e30, { x: 1, y: 0.3 }),
    part(box(1.4, 0.8, 0.8), C.timber, { x: 1.6, y: 0.4, z: -1.2 }),
  ]);
  const oreHeap = part(ball(1.3, 1, 0.55, 1), 0x2f2c2a);
  const mine = merge([
    part(ball(5, 1.2, 0.8, 1), C.rock, { y: 1.4, z: -2.5 }),
    part(box(3, 3, 1.5), 0x120a06, { y: 1.5, z: 1.4 }),
    ...[-1.6, 1.6].map((x) => part(box(0.4, 3.6, 0.4), C.timber, { x, y: 1.8, z: 2.2 })),
    part(box(4, 0.5, 0.5), C.timber, { y: 3.7, z: 2.2 }),
    part(box(0.6, 0.6, 0.2), C.fire, { x: -1.6, y: 2.6, z: 2.5, glow: 1 }),
  ]);
  const rail = merge([
    ...[-0.5, 0.5].map((x) => part(box(0.1, 0.12, 2.05), 0x3a3634, { x, y: 0.2 })),
    ...[-0.65, 0, 0.65].map((z) => part(box(1.5, 0.1, 0.25), C.timber, { y: 0.08, z })),
  ]);
  const cart = merge([
    part(box(1.2, 0.7, 1.6), C.timber, { y: 0.65 }),
    part(ball(0.6, 1, 0.5, 1.2), 0x2f2c2a, { y: 1.05 }),
    ...[-0.65, 0.65].flatMap((x) => [-0.5, 0.5].map((z) => part(cyl(0.25, 0.25, 0.12, 8).rotateZ(Math.PI / 2), 0x2e2e30, { x, y: 0.28, z }))),
  ]);
  // Bánh xe nước: trục theo X, quay quanh X
  const wheelParts = [part(cyl(0.5, 0.5, 1.8, 8).rotateZ(Math.PI / 2), C.darkTimber)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    wheelParts.push(part(box(1.4, 0.15, 1.3), C.timber, { y: Math.cos(a) * 3.6, z: Math.sin(a) * 3.6, rx: a }));
    wheelParts.push(part(box(0.25, 3.6, 0.2), C.darkTimber, { y: Math.cos(a) * 1.8, z: Math.sin(a) * 1.8, rx: a }));
  }
  const waterwheel = merge(wheelParts);
  const wheelFrame = merge([
    ...[-1.2, 1.2].map((x) => part(box(0.4, 4.6, 0.6), C.darkTimber, { x, y: 2.3 })),
    part(box(1, 0.6, 8), C.timber, { x: -2, y: 4.4, z: -3 }),
    part(box(4, 3, 4), 0x5d5650, { x: -4.2, y: 1.5 }),
    part(hipRoof(5, 1.4, 5), 0x6b4a32, { x: -4.2, y: 3.7 }),
  ]);
  // Cầu đá vòm cho đường ray (đoạn dài 6, trụ cắm xuống lòng sông)
  const archSpan = merge([
    part(box(3.4, 0.8, 6.05), 0x8a8278, { y: 0 }),
    part(box(3.4, 6, 1.4), 0x7b736a, { y: -3.4 }),
    part(box(3.6, 0.5, 0.4), 0x6b645c, { y: 0.6, x: 0, z: 2.9 }),
  ]);
  // Cầu gỗ có mái (đoạn dài 4)
  const coveredSpan = merge([
    part(box(4.6, 0.45, 4.05), C.timber, { y: 0 }),
    ...[-2.1, 2.1].flatMap((x) => [
      part(box(0.25, 2.6, 0.25), C.darkTimber, { x, y: 1.5, z: 0 }),
      part(box(0.15, 0.9, 4.05), C.darkTimber, { x, y: 0.7 }),
    ]),
    part(hipRoof(5.6, 1.4, 4.4), 0x8a3424, { y: 3.4 }),
    part(box(4.6, 2.6, 0.5), C.darkTimber, { y: -1.6 }),
  ]);
  const granary = merge([
    part(cyl(2.3, 2.5, 2.6, 12), C.thatch, { y: 1.3 }),
    part(cone(2.9, 1.9, 12), 0xb98a48, { y: 3.55 }),
    part(cyl(2.52, 2.52, 0.25, 12), 0x6b4a32, { y: 1.6 }),
    part(box(0.9, 1.4, 0.1), 0x3a2414, { y: 0.7, z: 2.45 }),
  ]);
  const fence = merge([
    ...[-2, 0, 2].map((x) => part(box(0.16, 1.1, 0.16), C.timber, { x, y: 0.55 })),
    part(box(4.1, 0.1, 0.1), C.timber, { y: 0.8 }),
    part(box(4.1, 0.1, 0.1), C.timber, { y: 0.4 }),
  ]);
  const field = merge([
    part(box(7.6, 0.18, 5.6), 0xffffff, { y: 0.09, tint: 1 }),
    ...[-2, -1, 0, 1, 2].map((z) => part(box(7.4, 0.32, 0.4), 0xffffff, { y: 0.2, z: z * 1.05, tint: 1 })),
  ]);
  const mammothParts = (pack) => [
    part(ball(1.6, 1.05, 1, 1.5), 0x5a3a24, { y: 2.6 }),
    part(ball(1.1, 1, 1, 1), 0x4e3220, { y: 3.2, z: 2.3 }),
    part(cyl(0.22, 0.32, 2, 6), 0x4e3220, { y: 1.9, z: 3.2, rx: 0.3 }),
    ...tusk(-0.55, 2.4, 2.9, 2.4, 0.16, 0, 2.2),
    ...tusk(0.55, 2.4, 2.9, 2.4, 0.16, 0, 2.2),
    ...[-0.8, 0.8].flatMap((x) => [-1.2, 1.2].map((z) => part(cyl(0.38, 0.34, 1.6, 6), 0x4e3220, { x, y: 0.8, z }))),
    ...(pack
      ? [
          part(box(2.4, 1.2, 2.2), 0x8a5a30, { y: 4.1 }),
          part(box(2.6, 0.2, 2.6), C.red, { y: 3.55 }),
          part(ball(0.6, 1, 1, 1), 0xc89a50, { x: 1.3, y: 3.4, z: 0.4 }),
          part(ball(0.6, 1, 1, 1), 0xc89a50, { x: -1.3, y: 3.4, z: -0.4 }),
        ]
      : []),
  ];
  const mammoth = merge(mammothParts(false));
  const packMammoth = merge(mammothParts(true));
  const banner = merge([
    part(cyl(0.07, 0.09, 6, 5), C.darkTimber, { y: 3 }),
    part(box(1.1, 3, 0.08), C.red, { x: 0.6, y: 4.3 }),
    part(box(0.12, 0.6, 0.6), C.bone, { y: 6.2 }),
  ]);
  const brazier = merge([
    part(cyl(0.08, 0.08, 2.2, 4), C.darkTimber, { y: 1.1 }),
    part(cyl(0.55, 0.3, 0.5, 6), 0x3a3430, { y: 2.3 }),
    part(cone(0.45, 1, 6), C.fire, { y: 3, glow: 1 }),
  ]);
  const tuskGate = merge([...tusk(-3.6, 0, 0, 9, 0.75, Math.PI / 2, 1.7), ...tusk(3.6, 0, 0, 9, 0.75, -Math.PI / 2, 1.7)]);
  const waterfall = merge([part(box(2.6, 1, 0.5), 0xdff2f6, { y: 0.5, glow: 0.12 })]);
  const foam = part(ball(1.6, 1.4, 0.5, 1), 0xf2fbff);
  const puff = part(ball(1, 1, 1, 1, 1), 0xffffff, { tint: 1 });

  return {
    fortress, arena, longhouse, tent, stall, feastHall, standingStone, bonfire, pool, furnace, smithy, oreHeap, mine,
    rail, cart, waterwheel, wheelFrame, archSpan, coveredSpan, granary, fence, field,
    mammoth, packMammoth, banner, brazier, tuskGate, waterfall, foam, puff,
  };
}

// Tìm thành phố vùng 7 là kinh đô và quy hoạch atlas của nó
function orcSite() {
  const cities = world.meta?.cities ?? [];
  for (let i = 0; i < cities.length; i++) {
    const c = cities[i];
    if (c.region !== 7) continue;
    const L = layout(c, i);
    if (!L.cap) continue;
    const [cx, cz] = srcToWorld(c.x, c.y);
    return { c, i, L, cx, cz };
  }
  return null;
}

/** Bố trí thuần (không tạo mesh) để kiểm thử: trả về danh sách vật tĩnh và đường động. */
export function layoutOrcCapital(realm) {
  const site = orcSite();
  if (!site) return null;
  const { L, cx, cz } = site;
  const { seat, army, works, routes, bank } = L;
  const statics = [];
  const zones = {};
  const blocked = [];
  const H = (x, z) => heightAt(cx + x, cz + z);
  const dry = (x, z) => H(x, z) > 0.45 && masksAt(cx + x, cz + z).river < 0.12;
  const roadGap = (x, z) => {
    let d = 1e9;
    routes.forEach((p, j) => {
      for (let q = 1; q < p.length; q++) d = Math.min(d, distance(x, z, p[q - 1], p[q]) - (j === 0 ? 1.25 : 0.75));
    });
    return d;
  };
  const free = (x, z, r) => blocked.every((b) => Math.hypot(x - b.x, z - b.z) > r + b.r);
  const ok = (x, z, r, road = true) => dry(x, z) && free(x, z, r) && (!road || roadGap(x, z) > r);
  const spot = (x, z, r, reach = 22, road = true) => {
    for (let k = 0; k < 400; k++) {
      const a = k * 2.399, d = Math.sqrt(k) * (reach / 20);
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (ok(px, pz, r, road)) return [px, pz];
    }
    return null;
  };
  const foot = (x, z, r) => Math.min(H(x, z), H(x + r * 0.7, z), H(x - r * 0.7, z), H(x, z + r * 0.7), H(x, z - r * 0.7));
  const put = (type, x, z, yaw = 0, s = 1, color = 0xffffff, y = null) => {
    const sc = Array.isArray(s) ? s : [s, s, s];
    statics.push({ type, x: cx + x, z: cz + z, y: y ?? foot(x, z, 1.2 * sc[0]) - 0.08, yaw, s: sc, color });
  };
  const reserve = (x, z, r, zone) => {
    blocked.push({ x, z, r });
    if (zone) (zones[zone] ||= []).push([x, z]);
  };
  const face = (x, z, tx, tz) => yawOf(tx - x, tz - z);
  const riverMid = (x) => {
    let a = null, b = null;
    for (let z = -10; z <= 90; z += 0.5) {
      const wet = !dry(x, z);
      if (wet && a === null) a = z;
      if (wet) b = z;
      else if (a !== null && z - b > 3) break;
    }
    return a === null ? bank(x) : { mid: (a + b) / 2, half: (b - a) / 2 };
  };
  const rnd = (() => {
    let s = 7177;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  })();

  // 0. Vùng đã có chủ: đại doanh (army.js), pháo đài
  reserve(army[0], army[1], 30);
  // 1. Pháo đài chúa trên gò đông bắc, mặt nhìn xuống đường dẫn vào
  const [sx, sz] = seat;
  const fy = face(sx, sz, 19, -24);
  reserve(sx, sz, 19, 'fortress');
  put('fortress', sx, sz, fy, 1, 0xffffff, foot(sx, sz, 14) - 1.2);
  // 2. Đấu trường giữa phía bắc, cổng hướng nam về chợ
  const ar = spot(-2, -46, 16, 10, true) ?? [-2, -46];
  reserve(ar[0], ar[1], 16, 'arena');
  put('arena', ar[0], ar[1], 0, 1.3, 0xffffff, foot(ar[0], ar[1], 12) - 0.1);
  for (const s of [-1, 1]) put('banner', ar[0] + s * 4.5, ar[1] + 14, 0, 1.1);
  // nhà dài vây quanh đấu trường
  const hideRoofs = [0x8e4a2c, 0x9a6a44, 0x7c3a24, 0xa8743f];
  for (const [x, z] of [[-22, -52], [18, -54], [24, -40], [-20, -12], [16, -8], [-30, -2]]) {
    const p = spot(x, z, 5.6, 10);
    if (!p) continue;
    reserve(p[0], p[1], 5.6, 'longhouse');
    put('longhouse', p[0], p[1], face(p[0], p[1], 0, -20), 1, hideRoofs[Math.floor(rnd() * 4)]);
  }
  // 3. Sảnh yến đỏ lửa phía đông trung tâm
  const fh = spot(38, 2, 7.5, 14);
  if (fh) {
    reserve(fh[0], fh[1], 7.5, 'feastHall');
    put('feastHall', fh[0], fh[1], face(fh[0], fh[1], 0, 0));
  }
  // 4. Vòng đá dựng trên gò đông, lửa và cờ
  const ring = [90, -16];
  reserve(ring[0], ring[1], 11, 'stones');
  put('bonfire', ring[0], ring[1]);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    const x = ring[0] + Math.cos(a) * 8, z = ring[1] + Math.sin(a) * 8;
    put('standingStone', x, z, face(x, z, ...ring), 1 + 0.25 * Math.sin(k * 3.1));
    if (k % 3 === 0) put('banner', ring[0] + Math.cos(a + 0.35) * 10, ring[1] + Math.sin(a + 0.35) * 10, a);
  }
  // 5. Suối nóng bậc thang dưới gò (đông nam)
  const steams = [];
  [[86, 4], [95, 9], [88, 14]].forEach(([x, z], k) => {
    const p = spot(x, z, 4.3, 8, false);
    if (!p) return;
    reserve(p[0], p[1], 4.3, 'springs');
    const y = foot(p[0], p[1], 4) - 0.2 - k * 0.3;
    put('pool', p[0], p[1], 0, 1, 0xffffff, y);
    steams.push({ x: cx + p[0], z: cz + p[1], y: y + 0.6, c: 0xf4f6f8 });
  });
  // 6. Khu lò rèn – mỏ – đường ray – bánh xe nước phía tây
  const smokes = [];
  const [wx, wz] = works;
  for (const [x, z] of [[wx - 4, wz - 8], [wx + 6, wz - 10], [wx - 10, wz + 1]]) {
    const p = spot(x, z, 3, 8);
    if (!p) continue;
    reserve(p[0], p[1], 3, 'forge');
    const y = foot(p[0], p[1], 2.4) - 0.1;
    put('furnace', p[0], p[1], face(p[0], p[1], 0, 0), 1, 0xffffff, y);
    smokes.push({ x: cx + p[0], z: cz + p[1], y: y + 9, c: 0x2c2a2a });
  }
  for (const [x, z] of [[wx + 8, wz + 1], [wx + 2, wz + 4], [wx + 12, wz - 3], [wx - 4, wz + 8]]) {
    const p = spot(x, z, 3, 8);
    if (!p) continue;
    reserve(p[0], p[1], 3, 'forge');
    put('smithy', p[0], p[1], face(p[0], p[1], 0, 0));
    put('oreHeap', p[0] + 3.2, p[1] - 1.5, rnd() * TAU);
  }
  // mỏ trong sườn đá phía tây, mặt quay về đông
  const mineAt = [-91, 4];
  reserve(mineAt[0], mineAt[1], 4, 'mine');
  put('mine', mineAt[0], mineAt[1], Math.PI / 2, 1, 0xffffff, H(mineAt[0] + 3, mineAt[1]) - 0.2);
  // đường ray: mỏ → lò → bến bánh xe → cầu đá qua sông về phía nam
  const bx = -72;
  const rr = riverMid(bx);
  const riverZ = rr.mid ?? rr;
  const rh = Math.max(7, (rr.half ?? 6) + 3);
  const railPath = [[mineAt[0] + 4, mineAt[1]], [wx - 2, wz - 6], [bx, riverZ - rh - 4], [bx, riverZ - rh], [bx, riverZ + rh], [bx, riverZ + rh + 6]];
  const railPts = [];
  let bridgeY = null;
  for (let q = 1; q < railPath.length; q++) {
    const [ax, az] = railPath[q - 1], [bx2, bz2] = railPath[q];
    const len = Math.hypot(bx2 - ax, bz2 - az);
    const yaw = yawOf(bx2 - ax, bz2 - az);
    const bridge = q === 4;
    if (bridge) bridgeY = Math.max(H(ax, az), H(bx2, bz2)) + 0.3;
    const step = bridge ? 6 : 2;
    for (let t = step / 2; t < len; t += step) {
      const x = ax + ((bx2 - ax) * t) / len, z = az + ((bz2 - az) * t) / len;
      if (bridge) {
        put('archSpan', x, z, yaw, 1, 0xffffff, bridgeY - 0.4);
        put('rail', x, z - 2, yaw, 1, 0xffffff, bridgeY);
        put('rail', x, z, yaw, 1, 0xffffff, bridgeY);
        put('rail', x, z + 2, yaw, 1, 0xffffff, bridgeY);
      } else if (dry(x, z)) put('rail', x, z, yaw, 1, 0xffffff, H(x, z) - 0.02);
      railPts.push([cx + x, cz + z, bridge ? bridgeY : H(x, z), yaw]);
    }
  }
  zones.rail = railPath;
  // bánh xe nước trên bờ bắc, đầu kênh dẫn từ sông
  const wr = riverMid(-52);
  const ww = [-52, (wr.mid ?? wr) - (wr.half ?? 6) - 2.5];
  reserve(ww[0], ww[1], 4, 'waterwheel');
  const wheelY = H(ww[0], ww[1]) + 2.6;
  put('wheelFrame', ww[0], ww[1], 0, 1, 0xffffff, H(ww[0], ww[1]) - 0.2);
  // 7. Cầu gỗ có mái trên đường chính qua sông (phía nam)
  const brX = -12;
  const rv = riverMid(brX);
  const brZ = rv.mid ?? rv;
  const brHalf = Math.max(8, Math.ceil(((rv.half ?? 7) + 3) / 4) * 4);
  const brY = Math.max(H(brX, brZ - brHalf - 1), H(brX, brZ + brHalf + 1)) + 0.3;
  for (let t = -brHalf + 2; t <= brHalf - 2; t += 4) put('coveredSpan', brX, brZ + t, 0, 1, 0xffffff, brY);
  for (const s of [-1, 1]) for (const e of [-brHalf - 1, brHalf + 1]) put('banner', brX + s * 3, brZ + e, 0, 1.15);
  zones.bridge = [[brX, brZ]];
  // 8. Kho tròn, ruộng rào và đàn voi ma mút (đông nam, hai bờ sông)
  for (const [x, z] of [[50, 16], [58, 12], [66, 15], [74, 19]]) {
    const p = spot(x, z, 2.9, 7);
    if (!p) continue;
    reserve(p[0], p[1], 2.9, 'granary');
    put('granary', p[0], p[1], rnd() * TAU);
  }
  const crops = [0x9cab3c, 0xc7ad46, 0x6f9a36, 0xd2b65a];
  for (let gx = 18; gx <= 100; gx += 10) {
    for (const gz of [bank(gx) + 17, bank(gx) + 25]) {
      if (!ok(gx, gz, 4.5)) continue;
      reserve(gx, gz, 4.5, 'field');
      put('field', gx, gz, 0, 1, crops[Math.floor(rnd() * 4)]);
      put('fence', gx, gz - 3.4, Math.PI / 2 + Math.PI / 2, 1);
      put('fence', gx + 4.2, gz, Math.PI / 2, [1.4, 1, 1]);
    }
  }
  for (let k = 0; k < 9; k++) {
    const p = spot(40 + rnd() * 60, bank(70) + 30 + rnd() * 14, 2.4, 12, true);
    if (!p) continue;
    reserve(p[0], p[1], 2.4, 'mammoth');
    put('mammoth', p[0], p[1], rnd() * TAU, 0.95 + rnd() * 0.2);
  }
  // 9. Vách đá bắc: thác nước đổ xuống, đàn voi trên cao nguyên
  for (const x of [-84, -18, 96]) {
    const toe = orcCliffZ(x);
    const top = H(x, toe - 14), bot = H(x, toe + 1);
    put('waterfall', x, toe - 4.5, 0, [1, Math.max(2, top - bot), 1], 0xffffff, bot);
    put('foam', x, toe + 0.5, 0, 1, 0xffffff, bot - 0.3);
    zones.waterfall ||= [];
    zones.waterfall.push([x, toe]);
  }
  for (let k = 0; k < 12; k++) {
    const x = -100 + rnd() * 200, z = orcCliffZ(x) - 22 - rnd() * 30;
    put('mammoth', x, z, rnd() * TAU, 0.9 + rnd() * 0.2);
  }
  // 10. Đại doanh: cổng ngà, cờ đỏ, chậu lửa (vùng 7)
  const k7 = realm?.kingdoms?.find((k) => k.region === 7);
  if (k7?.camp) {
    const { yaw = 0 } = k7.camp;
    const fx = Math.cos(yaw), fz = Math.sin(yaw), rx = -fz, rz = fx;
    const lx0 = k7.camp.x - cx, lz0 = k7.camp.z - cz;
    const cp = (lx, lz) => [lx0 + rx * lx + fx * lz, lz0 + rz * lx + fz * lz];
    put('tuskGate', ...cp(0, 23.5), yawOf(fx, fz), 1);
    for (const s of [-1, 1]) {
      put('brazier', ...cp(s * 5.5, 24.5), 0, 1.2);
      put('banner', ...cp(s * 8, 25), yawOf(fx, fz), 1.2);
    }
    for (const [lx, lz] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) put('brazier', ...cp(lx * 1.08, lz * 1.08), 0, 1.4);
  }
  // 11. Chợ lều dày đặc hai bên đường chính quanh trung tâm
  const awnings = [0xa8281c, 0xc8a066, 0x8e4a2c, 0xb85a2a, 0xd8c090];
  const tentHides = [0x9a6a44, 0x7c5a3a, 0xa87c4c, 0x8e4a2c];
  for (let k = 0, n = 0; k < 5000 && n < 220; k++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * 40;
    const x = Math.cos(a) * d - 4, z = Math.sin(a) * d * 0.8 - 4;
    const r = 1.25;
    if (!ok(x, z, r)) continue;
    reserve(x, z, r, 'market');
    n++;
    // quay mặt về đoạn đường gần nhất
    let best = 1e9, tx = 0, tz = 0;
    for (const p of routes)
      for (let q = 1; q < p.length; q++) {
        const [ax, az] = p[q - 1], [bx2, bz2] = p[q];
        const vx = bx2 - ax, vz = bz2 - az, L2 = vx * vx + vz * vz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
        const qx = ax + vx * t, qz = az + vz * t, dd = Math.hypot(x - qx, z - qz);
        if (dd < best) (best = dd), (tx = qx), (tz = qz);
      }
    const near = best < 3.2;
    put(near ? 'stall' : 'tent', x, z, face(x, z, tx, tz), 0.9 + rnd() * 0.3, near ? awnings[Math.floor(rnd() * 5)] : tentHides[Math.floor(rnd() * 4)]);
  }
  zones.market = [[-4, -4]];
  // cờ đỏ dọc đường chính
  const main = routes[0];
  for (let q = 1; q < main.length; q++) {
    const [ax, az] = main[q - 1], [bx2, bz2] = main[q];
    const len = Math.hypot(bx2 - ax, bz2 - az);
    for (let t = 6; t < len; t += 12) {
      const ux = (bx2 - ax) / len, uz = (bz2 - az) / len;
      for (const s of [-1, 1]) {
        const x = ax + ux * t - uz * 2.4 * s, z = az + uz * t + ux * 2.4 * s;
        if (dry(x, z) && free(x, z, 0.3)) put('banner', x, z, yawOf(ux, uz), 1);
      }
    }
  }
  // đoàn voi chở hàng đi trên đường chính (động)
  const caravanPath = main.map(([x, z]) => [cx + x, cz + z]);

  return { center: [cx, cz], statics, zones, smokes, steams, railPts, caravanPath, wheel: { x: cx + ww[0], z: cz + ww[1], y: wheelY } };
}

export function createOrcCapital(realm, _ctx = {}) {
  const group = new THREE.Group();
  group.name = 'orcCapital';
  const plan = layoutOrcCapital(realm);
  if (!plan) return { group, places: [], plan: null, update() {} };
  const geos = orcModels();
  const mat = instancedMaterial({ build: true });
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const byType = {};
  for (const it of plan.statics) (byType[it.type] ||= []).push(it);
  for (const [type, list] of Object.entries(byType)) {
    const mesh = new THREE.InstancedMesh(geos[type], mat, list.length);
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.yaw, 0);
      dummy.scale.set(...it.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(it.color));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }

  // Phần động: khói lò, hơi suối nóng, bánh xe nước, xe quặng, đoàn voi
  const puffsPer = 7;
  const sources = [...plan.smokes, ...plan.steams];
  const puffs = new THREE.InstancedMesh(geos.puff, mat, Math.max(1, sources.length * puffsPer));
  sources.forEach((s, i) => {
    for (let k = 0; k < puffsPer; k++) puffs.setColorAt(i * puffsPer + k, color.set(s.c));
  });
  const wheel = new THREE.InstancedMesh(geos.waterwheel, mat, 1);
  wheel.setColorAt(0, color.set(0xffffff));
  const carts = new THREE.InstancedMesh(geos.cart, mat, 5);
  const caravan = new THREE.InstancedMesh(geos.packMammoth, mat, 5);
  for (let i = 0; i < 5; i++) {
    carts.setColorAt(i, color.set(0xffffff));
    caravan.setColorAt(i, color.set(0xffffff));
  }
  for (const m of [puffs, wheel, carts, caravan]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }

  // đường đi theo độ dài cung
  const along = (pts, t) => {
    const segs = [];
    let total = 0;
    for (let q = 1; q < pts.length; q++) {
      const l = Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]);
      segs.push(l);
      total += l;
    }
    let d = (((t % 1) + 1) % 1) * total;
    for (let q = 0; q < segs.length; q++) {
      if (d <= segs[q]) {
        const k = d / segs[q];
        const [ax, az] = pts[q], [bx, bz] = pts[q + 1];
        return [ax + (bx - ax) * k, az + (bz - az) * k, yawOf(bx - ax, bz - az)];
      }
      d -= segs[q];
    }
    const e = pts.at(-1);
    return [e[0], e[1], 0];
  };
  const railLine = plan.railPts.map(([x, z]) => [x, z]);
  const railY = (x, z) => {
    let best = null, bd = 1e9;
    for (const p of plan.railPts) {
      const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
      if (d < bd) (bd = d), (best = p);
    }
    return best ? best[2] : heightAt(x, z);
  };
  // đoàn voi: đi tới rồi quay lại (ping-pong) trên đường chính
  const caravanLine = [...plan.caravanPath, ...plan.caravanPath.slice(0, -1).reverse()];

  let animated = false;
  function update(camera, time = 0) {
    const [cx, cz] = plan.center;
    const d = Math.hypot(camera.position.x - cx, camera.position.z - cz);
    group.visible = d < VIEW_DIST;
    if (!group.visible) return;
    const near = d < ANIM_DIST + 200;
    if (!near && animated) return;
    animated = true;
    sources.forEach((s, i) => {
      for (let k = 0; k < puffsPer; k++) {
        const t = (time * 0.12 + k / puffsPer + i * 0.37) % 1;
        const big = s.c === 0x2c2a2a ? 1 : 0.4;
        dummy.position.set(s.x + t * 3 * big, s.y + t * 12 * big, s.z - t * 1.5);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar((0.7 + t * 2.2) * big * (t > 0.92 ? (1 - t) / 0.08 : 1));
        dummy.updateMatrix();
        puffs.setMatrixAt(i * puffsPer + k, dummy.matrix);
      }
    });
    puffs.instanceMatrix.needsUpdate = true;
    dummy.position.set(plan.wheel.x, plan.wheel.y, plan.wheel.z);
    dummy.rotation.set(time * 0.8, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    wheel.setMatrixAt(0, dummy.matrix);
    wheel.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 5; i++) {
      const [x, z, yaw] = along(railLine, time * 0.008 + i * 0.2);
      dummy.position.set(x, railY(x, z) + 0.1, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      carts.setMatrixAt(i, dummy.matrix);
      const [mx, mz, my] = along(caravanLine, time * 0.004 + i * 0.035);
      dummy.position.set(mx, heightAt(mx, mz) - 0.05, mz);
      dummy.rotation.set(0, my, 0);
      dummy.updateMatrix();
      caravan.setMatrixAt(i, dummy.matrix);
    }
    carts.instanceMatrix.needsUpdate = true;
    caravan.instanceMatrix.needsUpdate = true;
  }

  return { group, plan, places: [], update };
}
