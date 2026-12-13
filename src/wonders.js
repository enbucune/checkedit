// Kỳ cảnh: sáu địa danh dựng tay theo ảnh ý tưởng, để làm bối cảnh phim.
//  1. Phế tích Thánh Điện Lục Lâm  2. Làng biên ải Phong Tàn  3. Cảng Vân Nhai
//  4. Kim Liên Tự (bay vào cửa là vào chính điện)  5. Cao nguyên Thiên Bộc  6. Cổ Thụ Vân Đỉnh
import * as THREE from 'three';
import { heightAt, mulberry } from './world.js';
import { WONDERS } from './sculpt.js';
import { part, instancedMaterial, buildingModels } from './models.js';
import { createSiteKit, dry } from './sitekit.js';
import {
  TAU, hash, merge, box, cyl, cone, ball, around, limb, tilt, gable, pagodaRoof, leafBall, bigTree, mesa, rockArch,
  fallsMesh, lakeMesh, puffMesh, shaftsMesh, rainbowMesh, glowDisk,
} from './wonderkit.js';

const STONE = 0xc4bea8, STONE2 = 0xa8a290, MOSS = 0x5d7a34, WOOD = 0x6a4e34;
const THATCH = 0xb0904e, RED = 0x9a2a22, GOLD = 0xd8a838, MARBLE = 0xe8e2d4;

// ---------------------------------------------------------------- mô hình dùng chung
function sharedModels() {
  const fern = merge(around(7, (a, i) => part(cone(0.13, 0.9, 3).scale(1, 1, 0.25).rotateX(-0.9).rotateY(-a), 0x4e8a3a, { y: 0.3 + (i % 2) * 0.05 })));
  const grass = merge(around(6, (a, i) => part(cone(0.035, 0.45 + (i % 3) * 0.12, 3), 0xffffff, { x: Math.cos(a) * 0.08, y: 0.22, z: Math.sin(a) * 0.08, tint: 1 })));
  const starflower = merge([
    limb([0, 0, 0], [0, 0.32, 0], 0.012, 0.01, 0x4a8a3a),
    ...around(6, (a) => part(cone(0.05, 0.16, 3).rotateZ(-Math.PI / 2).rotateY(-a).scale(1, 0.35, 1), 0xffffff, { x: Math.cos(a) * 0.07, y: 0.34, z: Math.sin(a) * 0.07, tint: 1, glow: 0.25 })),
    part(ball(0.03, 1, 1, 1, 0), 0xfff4c0, { y: 0.35, glow: 0.4 }),
  ]);
  const bloom = merge(around(5, (a, i) => [
    limb([0, 0, 0], [Math.cos(a) * 0.12, 0.25 + (i % 3) * 0.08, Math.sin(a) * 0.12], 0.01, 0.008, 0x4a7a32),
    part(ball(0.055, 1, 0.8, 1, 0), 0xffffff, { x: Math.cos(a) * 0.12, y: 0.27 + (i % 3) * 0.08, z: Math.sin(a) * 0.12, tint: 1 }),
  ]).flat());
  const lavender = merge(around(7, (a, i) => [
    limb([0, 0, 0], [Math.cos(a) * 0.16, 0.5 + (i % 3) * 0.1, Math.sin(a) * 0.16], 0.012, 0.008, 0x5a7a48),
    part(cyl(0.035, 0.02, 0.2, 5), 0xffffff, { x: Math.cos(a) * 0.17, y: 0.56 + (i % 3) * 0.1, z: Math.sin(a) * 0.17, tint: 1 }),
  ]).flat());
  const rock = merge([part(ball(0.5, 1.2, 0.7, 1, 0), 0xffffff, { y: 0.15, tint: 1 }), part(ball(0.3, 1, 0.8, 1.1, 0), 0xffffff, { x: 0.4, y: 0.08, z: 0.2, tint: 1 })]);
  const lily = part(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 11, 1, false, 0, 5.8), 0x3a8a38, { y: 0.012 });
  const lotus = merge([
    part(cyl(0.34, 0.34, 0.02, 10), 0x2e7a34, { x: 0.25, y: 0.01, z: 0.1 }),
    ...around(9, (a) => limb([0, 0.18, 0], [Math.cos(a) * 0.17, 0.27, Math.sin(a) * 0.17], 0.045, 0.004, 0xffffff, { tint: 1 }, 4)),
    ...around(6, (a) => limb([0, 0.18, 0], [Math.cos(a + 0.5) * 0.08, 0.35, Math.sin(a + 0.5) * 0.08], 0.032, 0.003, 0xfff0f4, {}, 4)),
    part(ball(0.04), 0xffd830, { y: 0.24, glow: 0.3 }),
  ]);
  const reed = merge(around(8, (a, i) => limb([Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1], [Math.cos(a) * 0.2, 0.55 + (i % 3) * 0.14, Math.sin(a) * 0.2], 0.014, 0.006, 0x7a8a3a)));
  // cây hoa (tán tròn nhuộm màu theo instance) và cây xanh thường
  const blossom = merge([
    limb([0, 0, 0], [0.1, 0.9, 0], 0.15, 0.09, 0x5a3a30, {}, 7),
    ...[[0.6, 1.4, 0.2], [-0.55, 1.45, 0.3], [-0.2, 1.6, -0.55], [0.15, 1.9, 0.05]].map((p) => limb([0.1, 0.85, 0], p, 0.06, 0.02, 0x5a3a30)),
    ...[[0.65, 1.55, 0.2, 0.55], [-0.6, 1.6, 0.3, 0.52], [-0.2, 1.75, -0.6, 0.5], [0.2, 2.05, 0.05, 0.62], [0.3, 1.6, -0.3, 0.45]].map(([x, y, z, r], i) => part(ball(r, 1.15, 0.72, 1.15), 0xffffff, { x, y, z, tint: 1 })),
  ]);
  const tree = merge([
    limb([0, 0, 0], [0, 1.2, 0], 0.16, 0.1, 0x5a4432, {}, 6),
    leafBall(0.8, 0x3e7a32, 0, 1.6, 0, 0.8),
    leafBall(0.55, 0x4a8a3a, 0.4, 2.0, 0.2, 0.8),
    leafBall(0.5, 0x356a2c, -0.35, 1.9, -0.25, 0.8),
  ]);
  const pine = merge([limb([0, 0, 0], [0, 0.7, 0], 0.12, 0.08, 0x4a3828), ...[0, 1, 2, 3].map((i) => part(cone(0.85 - i * 0.17, 0.9, 7), 0x2f5a34, { y: 0.9 + i * 0.5 }))]);
  // vật chuyển động
  const wing = (s) => {
    const sh = new THREE.Shape([[0, 0], [0.07, 0.5], [-0.05, 0.62], [-0.16, 0.42], [-0.12, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    return part(new THREE.ShapeGeometry(sh).rotateX(s * (Math.PI / 2 - 0.4)), 0xffffff, { x: 0.02, tint: 1 });
  };
  const bird = merge([
    part(ball(0.07, 2.4, 0.75, 0.75), 0xffffff, { tint: 1 }),
    wing(1),
    wing(-1),
    part(cone(0.04, 0.12, 3).rotateZ(Math.PI / 2).scale(1, 0.4, 1), 0xffffff, { x: -0.2, tint: 1 }),
    part(cone(0.02, 0.06, 4).rotateZ(-Math.PI / 2), 0xe8a030, { x: 0.19 }),
  ]);
  const wisp = merge([part(ball(0.07), 0xffffff, { tint: 1, glow: 0.45 }), part(cone(0.045, 0.2, 5).rotateZ(Math.PI / 2), 0xffffff, { x: -0.13, tint: 1, glow: 0.3 })]);
  const butterfly = merge([
    part(box(0.12, 0.02, 0.02), 0x201810),
    part(ball(0.07, 1, 0.12, 1.3, 0), 0xffffff, { x: 0.02, z: 0.08, tint: 1, glow: 0.2 }),
    part(ball(0.07, 1, 0.12, 1.3, 0), 0xffffff, { x: 0.02, z: -0.08, tint: 1, glow: 0.2 }),
  ]);
  const koi = merge([part(ball(0.12, 1.7, 0.6, 0.5), 0xffffff, { tint: 1 }), part(cone(0.08, 0.14, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.3), 0xffffff, { x: -0.24, tint: 1 })]);
  return { fern, grass, starflower, bloom, lavender, rock, lily, lotus, reed, blossom, tree, pine, bird, wisp, butterfly, koi };
}

// ---------------------------------------------------------------- 1. phế tích trong rừng
function ruinModels() {
  const S = STONE;
  const temple = [
    part(box(17, 1, 11), STONE2, { y: 0.5, z: -0.5 }),
    part(box(14, 1, 9), S, { y: 1.5, z: -0.8 }),
    part(box(11, 1, 7), S, { y: 2.5, z: -1 }),
    part(box(8.5, 7, 5), S, { y: 6.5, z: -1.5 }),
    // cổng vòm lớn
    part(box(0.8, 5, 0.9), S, { x: -2.3, y: 5.5, z: 1.4 }),
    part(box(0.8, 5, 0.9), S, { x: 2.3, y: 5.5, z: 1.4 }),
    part(new THREE.TorusGeometry(2.3, 0.45, 8, 20, Math.PI), S, { y: 8, z: 1.4 }),
    part(box(3.8, 5.8, 0.3), 0x1e2a26, { y: 5.9, z: 1.0 }),
    part(new THREE.CircleGeometry(1.95, 20, 0, Math.PI), 0x1e2a26, { y: 8, z: 1.16 }),
    // vòm và chóp
    part(cyl(3.2, 3.4, 3, 14), S, { y: 11.5, z: -1.8 }),
    part(new THREE.SphereGeometry(3.1, 16, 8, 0, TAU, 0, Math.PI / 2), STONE2, { y: 13, z: -1.8 }),
    part(cone(0.7, 4, 8), S, { y: 18, z: -1.8 }),
    part(ball(0.4), GOLD, { y: 20.2, z: -1.8 }),
    ...around(8, (a) => part(cone(0.35, 1.8, 6), S, { x: Math.cos(a) * 3.3, y: 13.9, z: -1.8 + Math.sin(a) * 3.3 })),
    // tháp hai bên
    ...[-1, 1].map((s) => [
      part(box(2.2, 9, 2.2), S, { x: s * 5.6, y: 7.5, z: 0.2 }),
      part(box(2.6, 0.5, 2.6), STONE2, { x: s * 5.6, y: 12.2, z: 0.2 }),
      part(cyl(0.9, 1.1, 2, 8), S, { x: s * 5.6, y: 13.4, z: 0.2 }),
      part(cone(1.0, 3.8, 8), S, { x: s * 5.6, y: 16.3, z: 0.2 }),
      part(box(0.5, 1.2, 0.1), 0x1e2a26, { x: s * 5.6, y: 9, z: 1.32 }),
    ]).flat(),
    // bậc thềm
    ...Array.from({ length: 6 }, (_, i) => part(box(4.6, 0.5, 0.7), STONE2, { y: 2.75 - i * 0.5, z: 2.9 + i * 0.7 })),
  ];
  // rêu phủ trên các tầng và vòm
  // rêu bám trên phần gờ lộ ra của từng tầng nền (không nằm lơ lửng hay chui vào tường)
  const tiers = [[17, 1, 11, -0.5], [14, 2, 9, -0.8], [11, 3, 7, -1], [8.5, 0, 5, -1.5]];
  for (let i = 0, n = 0; n < 40 && i < 400; i++) {
    const tr = i % 3, [w, y, d, z0] = tiers[tr], [nw, , nd, nz] = tiers[tr + 1];
    const x = (hash(i, 3) - 0.5) * (w - 0.6), z = z0 + (hash(i, 4) - 0.5) * (d - 0.6);
    if (Math.abs(x) < nw / 2 + 0.3 && Math.abs(z - nz) < nd / 2 + 0.3) continue;
    if (Math.abs(x) < 2.6 && z > 1.2) continue; // bậc thềm
    temple.push(part(ball(0.35 + hash(i, 5) * 0.4, 1.3, 0.16, 1, 0), i % 3 ? MOSS : 0x4a6a2c, { x, y: y + 0.02, z }));
    n++;
  }
  for (let i = 0; i < 26; i++) {
    const x = (hash(i, 8) - 0.5) * 9, len = 1 + hash(i, 9) * 3.5;
    temple.push(part(cone(0.08, len, 4).rotateX(Math.PI), 0x5d8a3a, { x, y: 10 - len / 2, z: 1.05 }));
  }
  const arch = merge([
    part(box(0.9, 6, 0.9), S, { x: -2.1, y: 3 }), part(box(0.9, 6, 0.9), S, { x: 2.1, y: 3 }),
    part(new THREE.TorusGeometry(2.1, 0.45, 6, 14, Math.PI), S, { y: 6 }),
    part(ball(0.7, 1.5, 0.22, 0.75, 0), MOSS, { y: 8.5 }),
    ...[-1.6, 0.3, 1.4].map((x, i) => part(cone(0.07, 1.5 + i, 4).rotateX(Math.PI), 0x5d8a3a, { x, y: 7.6 - (1.5 + i) / 2 })),
  ]);
  const archBroken = merge([
    part(box(0.9, 6, 0.9), S, { x: -2.1, y: 3 }), part(box(0.9, 2.6, 0.9), S, { x: 2.1, y: 1.3 }),
    part(new THREE.TorusGeometry(2.1, 0.45, 6, 8, Math.PI * 0.45), S, { y: 6, ry: Math.PI }),
    part(ball(0.45, 1.2, 0.2, 1, 0), MOSS, { x: -2.1, y: 6.05 }),
    part(box(0.9, 1.2, 0.9).rotateZ(0.5), S, { x: 3.2, y: 0.4 }),
  ]);
  const column = merge([
    part(box(1.1, 0.4, 1.1), STONE2, { y: 0.2 }),
    part(cyl(0.38, 0.44, 4.6, 10), S, { y: 2.7 }),
    part(box(1.0, 0.35, 1.0), STONE2, { y: 5.15 }),
    part(ball(0.32, 1.2, 0.14, 1.1, 0), MOSS, { x: 0.15, y: 5.33 }),
  ]);
  // cột gãy: chân cột, thân cụt có mặt gãy xiên, mảnh vỡ dưới chân
  const broken = merge([
    part(box(1.1, 0.4, 1.1), STONE2, { y: 0.2 }),
    part(cyl(0.4, 0.44, 2.2, 10), S, { y: 1.5 }),
    part(cone(0.42, 0.9, 10).rotateZ(0.35), S, { x: 0.12, y: 2.8 }),
    part(ball(0.28, 1.3, 0.7, 1, 0), STONE2, { x: 0.9, y: 0.12, z: 0.4 }),
    part(ball(0.2, 1, 0.8, 1.2, 0), STONE2, { x: -0.7, y: 0.1, z: -0.6 }),
  ]);
  const fallen = merge([part(cyl(0.4, 0.4, 3.4, 10).rotateZ(Math.PI / 2), S, { y: 0.35 }), part(cyl(0.42, 0.4, 1.4, 10).rotateZ(1.2), S, { x: 2.4, y: 0.4, z: 0.6 }), part(ball(0.4, 1.6, 0.3, 1, 0), MOSS, { y: 0.72 })]);
  const redplant = merge(around(6, (a, i) => part(cone(0.05, 0.6 + (i % 2) * 0.2, 3).rotateX(0.35).rotateY(-a), 0xc84a3a, { y: 0.3 })));
  return { ruinTemple: merge(temple), ruinArch: arch, ruinArchBroken: archBroken, ruinColumn: column, ruinColumnBroken: broken, ruinFallen: fallen, redplant };
}

// ---------------------------------------------------------------- 2. làng bị đốt phá
function villageModels() {
  const hut = (ruined) => {
    const W = 2.4, D = 1.8, H = ruined ? 1.1 : 1.5;
    const wall = ruined ? 0x8a7a62 : 0xcdb895, beam = ruined ? 0x2a1e14 : 0x4a3424;
    const P = [part(box(W, H, D), wall, { y: H / 2 })];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(part(box(0.14, H + 0.1, 0.14), beam, { x: (sx * W) / 2, y: H / 2, z: (sz * D) / 2 }));
    P.push(part(box(W + 0.1, 0.12, 0.14), beam, { y: H * 0.55, z: D / 2 }), part(box(W + 0.1, 0.12, 0.14), beam, { y: H * 0.55, z: -D / 2 }));
    P.push(limb([-W / 2, 0.1, D / 2 + 0.02], [-W / 2 + 0.7, H, D / 2 + 0.02], 0.05, 0.05, beam, {}, 4));
    P.push(part(box(0.6, 1.0, 0.05), 0x2e2016, { x: -0.4, y: 0.5, z: D / 2 + 0.03 }), part(box(0.45, 0.35, 0.05), 0x161008, { x: 0.6, y: Math.min(0.95, H - 0.3), z: D / 2 + 0.03 }));
    const rw = W + 0.6, rh = 1.35, slope = Math.atan2(rh, rw / 2);
    if (!ruined) {
      P.push(part(gable(rw, rh, D + 0.7), THATCH, { y: H }));
      P.push(part(box(0.3, 0.6, 0.3), 0x6a5a4a, { x: 0.6, y: H + rh * 0.75, z: -0.4 }));
    } else {
      // mái sụp lệch một bên, xà cháy đen
      P.push(part(tilt(gable(rw, rh * 0.8, D + 0.5), 0.32), 0x5a4a32, { x: 0.25, y: H - 0.35 }));
      P.push(limb([-W / 2, H, -D / 2], [W / 2 + 0.4, 0.2, D / 2 + 0.3], 0.07, 0.06, 0x1e1610, {}, 5));
      P.push(limb([-W / 2 - 0.2, 0.1, D / 2], [0.4, H + 0.5, 0], 0.06, 0.05, 0x1e1610, {}, 5));
    }
    return merge(P);
  };
  const stake = merge([part(cyl(0.13, 0.15, 2.2, 6), 0x6a5038, { y: 1.1 }), part(cone(0.15, 0.5, 6), 0x5a4230, { y: 2.45 })]);
  const gate = merge([
    part(cyl(0.2, 0.22, 3.8, 7), WOOD, { x: -1.6, y: 1.9 }), part(cyl(0.2, 0.22, 3.8, 7), WOOD, { x: 1.6, y: 1.9 }),
    part(box(4.2, 0.3, 0.3), WOOD, { y: 3.5 }), part(box(3.6, 0.2, 0.25), WOOD, { y: 3.0 }),
    part(box(1.5, 2.6, 0.15).translate(0.75, 0, 0).rotateY(-1.1), 0x8a6844, { x: -1.45, y: 1.35, z: 0.1 }),
    part(box(1.5, 2.6, 0.13).rotateY(0.35).rotateZ(-0.3), 0x7a5a3a, { x: 2.15, y: 1.15, z: 0.7 }),
    part(box(0.12, 0.2, 1.2), 0x3a2a1c, { x: 1.6, y: 1.4, z: 0.15 }),
  ]);
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const tower = merge([
    ...legs.map(([x, z]) => limb([x * 1.1, 0, z * 1.1], [x * 0.85, 5, z * 0.85], 0.12, 0.1, WOOD, {}, 6)),
    ...legs.map(([x, z], i) => { const [nx, nz] = legs[(i + 1) % 4]; return [limb([x * 1.05, 0.5, z * 1.05], [nx * 0.9, 4.2, nz * 0.9], 0.05, 0.05, 0x5a4230, {}, 4), limb([nx * 1.05, 0.5, nz * 1.05], [x * 0.9, 4.2, z * 0.9], 0.05, 0.05, 0x5a4230, {}, 4)]; }).flat(),
    part(box(2.4, 0.2, 2.4), 0x7a5a3c, { y: 5 }),
    ...legs.map(([x, z]) => part(box(0.1, 1.6, 0.1), WOOD, { x: x * 1.1, y: 5.9, z: z * 1.1 })),
    part(box(2.3, 0.08, 0.08), WOOD, { y: 5.7, z: 1.12 }), part(box(2.3, 0.08, 0.08), WOOD, { y: 5.7, z: -1.12 }), part(box(0.08, 0.08, 2.3), WOOD, { x: 1.12, y: 5.7 }),
    part(cone(2.0, 1.3, 4).rotateY(Math.PI / 4), 0x6a5a3e, { y: 7.3 }),
    part(cyl(0.04, 0.05, 3, 5), 0x3a2a1c, { x: 0.9, y: 8.8, z: 0.9 }),
  ]);
  const flagShape = new THREE.Shape([[0, 0], [1.5, 0.06], [1.15, -0.2], [1.6, -0.36], [1.05, -0.48], [1.35, -0.72], [0.62, -0.8], [0.3, -0.62], [0, -0.85]].map(([x, y]) => new THREE.Vector2(x, y)));
  const flag = part(new THREE.ShapeGeometry(flagShape), 0xffffff, { tint: 1 });
  const wheel = (x, y, z, rx, ry) => [
    part(new THREE.TorusGeometry(0.45, 0.06, 5, 14), 0x4a3424, { x, y, z, rx, ry }),
    ...around(6, (a) => part(box(0.04, 0.85, 0.04).rotateZ(a), 0x5a4230, { x, y, z, rx, ry })),
  ];
  const cart = merge([part(tilt(box(2.2, 0.5, 1.2), 0.45), 0x6a4e34, { y: 0.7 }), part(tilt(box(2.4, 0.08, 0.08), 0.45), 0x4a3424, { x: 1.5, y: 1.25 }), ...wheel(-0.6, 0.45, 0.66, 0, 0), ...wheel(0.9, 0.07, -1.1, Math.PI / 2, 0)]);
  const barrel = merge([part(cyl(0.3, 0.3, 0.75, 10), 0x7a5634, { y: 0.375 }), part(cyl(0.34, 0.34, 0.07, 10), 0x3a3a3a, { y: 0.15 }), part(cyl(0.34, 0.34, 0.07, 10), 0x3a3a3a, { y: 0.6 })]);
  const barrelTipped = merge([part(cyl(0.3, 0.3, 0.75, 10).rotateZ(Math.PI / 2), 0x7a5634, { y: 0.3 }), part(cyl(0.34, 0.34, 0.07, 10).rotateZ(Math.PI / 2), 0x3a3a3a, { x: 0.22, y: 0.3 }), part(cyl(0.34, 0.34, 0.07, 10).rotateZ(Math.PI / 2), 0x3a3a3a, { x: -0.22, y: 0.3 })]);
  const crate = merge([part(box(0.7, 0.6, 0.7), 0x8a6a44, { y: 0.3 }), part(box(0.72, 0.08, 0.72), 0x5a4230, { y: 0.58 }), part(box(0.08, 0.6, 0.72), 0x5a4230, { y: 0.3 })]);
  const arrow = merge([part(cyl(0.008, 0.008, 0.5, 4).rotateZ(0.4), 0x5a4a34, { y: 0.18 }), part(box(0.012, 0.07, 0.05).rotateZ(0.4), 0xd8d0c0, { x: -0.09, y: 0.4 })]);
  const cloth = (c, w, h) => part(new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [w, 0], [w * 0.9, -h * 0.7], [w * 0.6, -h], [w * 0.35, -h * 0.75], [0.05, -h * 0.9]].map(([x, y]) => new THREE.Vector2(x, y)))), c);
  const line = merge([
    part(cyl(0.05, 0.06, 2.2, 5), WOOD, { x: -2, y: 1.1 }), part(cyl(0.05, 0.06, 2.2, 5), WOOD, { x: 2, y: 1.1 }),
    part(box(4, 0.02, 0.02), 0xc8b898, { y: 2.05 }),
    cloth(0xb03a2e, 0.9, 1.1).translate(-1.6, 2.05, 0), cloth(0xe8e0d0, 1.0, 0.9).translate(-0.4, 2.05, 0), cloth(0x9a3a30, 0.8, 1.2).translate(0.8, 2.05, 0),
  ]);
  const stonewall = merge(Array.from({ length: 14 }, (_, i) => part(ball(0.32 + hash(i, 2) * 0.1, 1.2, 0.8, 1, 0), 0xffffff, { x: (i % 7) * 0.6 - 1.8 + (i > 6 ? 0.3 : 0), y: i > 6 ? 0.72 : 0.25, tint: 1 })));
  const scorch = part(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), 0x2a221a, { y: 0.03 });
  return { hut: hut(false), hutRuin: hut(true), stake, gate, watchtower: tower, flagTorn: flag, cart, barrel, barrelTipped, crate, arrow, clothline: line, stonewall, scorch };
}

// ---------------------------------------------------------------- 3 + 4. cảng và chùa
function templeModels() {
  const pillar = (x, z, h, r = 0.22, c = RED) => [part(cyl(r, r * 1.1, h, 10), c, { x, y: h / 2, z }), part(cyl(r * 1.5, r * 1.5, 0.25, 10), STONE, { x, y: 0.12, z })];
  const W = 14, D = 10;
  const hall = [
    part(box(W + 3, 2.2, D + 3), STONE, { y: 1.1 }),
    part(box(W + 3.4, 0.25, D + 3.4), 0xd8d0bc, { y: 2.25 }),
    ...Array.from({ length: 6 }, (_, i) => part(box(5, 0.36, 0.6), 0xd8d0bc, { y: 2.0 - i * 0.36, z: (D + 3) / 2 + 0.3 + i * 0.55 })),
    part(box(W - 1.5, 6, D - 1.5), 0x5a1a16, { y: 2.3 + 3 }),
    ...[-1, 1].map((s) => around(1, () => part(box(3, 4, 0.1), 0xc8a050, { x: s * 4, y: 5.3, z: (D - 1.5) / 2 + 0.06 }))).flat(),
    ...[-1, 1].flatMap((s) => Array.from({ length: 5 }, (_, i) => part(box(0.08, 3.8, 0.12), 0x5a1a16, { x: s * (3 + i * 0.4) - s * 0.8, y: 5.3, z: (D - 1.5) / 2 + 0.12 }))),
    part(box(3.6, 5, 0.2), 0x2a1408, { y: 4.8, z: (D - 1.5) / 2 + 0.02 }),
    ...[-6.3, -4.2, -2.1, 2.1, 4.2, 6.3].flatMap((x) => pillar(x, D / 2, 6.3).map((g) => g.translate(0, 2.3, 0))),
    ...[-4.6, -1.5, 1.5, 4.6].flatMap((z) => [-1, 1].flatMap((s) => pillar(s * W / 2, z, 6.3).map((g) => g.translate(0, 2.3, 0)))),
    part(box(W + 0.6, 0.5, D + 0.6), GOLD, { y: 8.6 }),
    ...pagodaRoof(W * 1.65, 2.4, D * 1.75, GOLD, 8.8, { tip: 0xf0c860 }),
    part(box(W * 0.6, 1.4, D * 0.6), 0x5a1a16, { y: 11.9 }),
    ...pagodaRoof(W * 1.05, 2.0, D * 1.1, GOLD, 12.6, { tip: 0xf0c860 }),
    part(cone(0.35, 1.8, 8), 0xf0c860, { y: 15.6 }),
    ...[-1, 1].map((s) => part(ball(0.45, 1, 1.2, 0.6), 0xf0c860, { x: s * W * 0.32, y: 14.9 })),
  ];
  const gateHall = merge([
    part(box(9, 0.4, 3), STONE, { y: 0.2 }),
    ...[-3.6, -1.3, 1.3, 3.6].flatMap((x) => [part(cyl(0.22, 0.25, 4.6, 10), RED, { x, y: 2.7, z: 0.8 }), part(cyl(0.22, 0.25, 4.6, 10), RED, { x, y: 2.7, z: -0.8 })]),
    part(box(9.2, 0.5, 2.4), GOLD, { y: 5.1 }),
    ...pagodaRoof(13, 1.7, 5, 0x3a5a6a, 5.3, { tip: GOLD }),
    ...[-1, 1].map((s) => pagodaRoof(5.5, 1.2, 4, 0x3a5a6a, 3.9, { tip: GOLD }).map((g) => g.translate(s * 5.4, 0, 0))).flat(),
    part(box(2.2, 0.8, 0.12), 0x1a1a40, { y: 4.4, z: 1.25 }),
    part(box(1.8, 0.4, 0.13), GOLD, { y: 4.4, z: 1.26 }),
  ]);
  const pavilion = merge([
    part(box(4.4, 0.6, 4.4), STONE, { y: 0.3 }),
    ...[[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]].map(([x, z]) => part(cyl(0.18, 0.2, 6, 8), RED, { x, y: 3.6, z })),
    part(box(3.9, 0.3, 3.9), 0x5a1a16, { y: 3.6 }),
    ...pagodaRoof(5.6, 1.3, 5.6, 0x3a5a6a, 4, { tip: GOLD }),
    part(box(3.6, 0.25, 3.6), RED, { y: 6.4 }),
    ...pagodaRoof(5.0, 1.3, 5.0, 0x3a5a6a, 6.5, { tip: GOLD }),
    new THREE.LatheGeometry([[0.0, 0], [0.75, 0], [0.7, 0.2], [0.55, 1.1], [0.35, 1.4], [0.0, 1.45]].map(([x, y]) => new THREE.Vector2(x, y)), 12),
  ].map((g, i, arr) => (i === arr.length - 1 ? part(g, 0x8a6a3a, { y: 4.4 }) : g)));
  const stoneLantern = merge([
    part(box(0.6, 0.2, 0.6), STONE, { y: 0.1 }), part(cyl(0.12, 0.16, 0.9, 6), STONE, { y: 0.65 }),
    part(box(0.55, 0.12, 0.55), STONE, { y: 1.15 }), part(box(0.42, 0.42, 0.42), 0xffe0a0, { y: 1.42, glow: 1.5 }),
    part(cone(0.55, 0.4, 4).rotateY(Math.PI / 4), STONE, { y: 1.85 }), part(ball(0.08), STONE, { y: 2.1 }),
  ]);
  const LS = 0xb8b2a4, LD = 0x9a948a;
  const lion = merge([
    part(box(1.3, 1.1, 1.8), STONE2, { y: 0.55 }),
    part(box(1.45, 0.14, 1.95), LD, { y: 1.12 }),
    // thân ngồi: mông thấp phía sau, ngực ưỡn phía trước
    part(ball(0.5, 1.05, 0.8, 1.1), LS, { y: 1.55, z: -0.35 }),
    part(ball(0.42, 1, 1.25, 0.9), LS, { y: 1.95, z: 0.15 }),
    ...[-1, 1].flatMap((s) => [
      part(cyl(0.1, 0.13, 0.78, 8), LS, { x: s * 0.24, y: 1.55, z: 0.5 }),
      part(ball(0.14, 1, 0.6, 1.3, 0), LS, { x: s * 0.24, y: 1.24, z: 0.6 }),
      part(ball(0.24, 1, 0.65, 1.2, 0), LS, { x: s * 0.42, y: 1.35, z: -0.4 }),
    ]),
    part(ball(0.16), LD, { x: 0.24, y: 1.38, z: 0.82 }),
    // bờm: khối tròn lớn sau gáy phủ lọn xoăn, đầu tròn nhô ra trước, mõm, mũi, mắt, mày
    part(ball(0.56, 1.1, 1.05, 0.85), LD, { y: 2.5, z: 0.1 }),
    ...Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * TAU * 1.0, ring = i % 2 ? 0.5 : 0.36;
      return part(ball(0.13, 1, 1, 0.8, 0), LD, { x: Math.cos(a) * ring * 1.15, y: 2.5 + Math.sin(a) * ring, z: -0.05 - (i % 3) * 0.08 });
    }),
    part(ball(0.36, 1.08, 0.98, 0.95), LS, { y: 2.48, z: 0.45 }),
    part(ball(0.2, 1.3, 0.8, 1), LS, { y: 2.36, z: 0.76 }),
    part(ball(0.07, 1.3, 0.8, 1, 0), 0x6a6258, { y: 2.42, z: 0.95 }),
    part(box(0.26, 0.05, 0.1), 0x5a5046, { y: 2.24, z: 0.88 }),
    ...[-1, 1].flatMap((s) => [
      part(ball(0.06, 1, 1, 0.7, 0), 0x4a4440, { x: s * 0.14, y: 2.58, z: 0.76 }),
      part(ball(0.09, 1.5, 0.5, 0.8, 0), LS, { x: s * 0.15, y: 2.68, z: 0.72 }),
      part(ball(0.09, 0.8, 1, 0.6, 0), LS, { x: s * 0.3, y: 2.78, z: 0.35 }),
    ]),
  ]);
  const cauldron = merge([
    part(new THREE.SphereGeometry(1, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2), 0x6a5a3a, { y: 1.6 }),
    part(new THREE.TorusGeometry(1, 0.08, 6, 16).rotateX(Math.PI / 2), GOLD, { y: 1.6 }),
    ...around(3, (a) => limb([Math.cos(a) * 0.7, 1.0, Math.sin(a) * 0.7], [Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95], 0.1, 0.08, 0x5a4a2a)),
    ...[-1, 1].map((s) => part(new THREE.TorusGeometry(0.25, 0.05, 5, 10), GOLD, { x: s * 1.05, y: 1.8, ry: Math.PI / 2 })),
    part(ball(0.6, 1, 0.3, 1), 0x8a7a68, { y: 1.62 }),
  ]);
  const hallInterior = merge(hall);
  return { goldHall: hallInterior, gateHall, pavilion, stoneLantern, lion, cauldron };
}

function harborModels() {
  const seaArch = merge([
    rockArch(11, 4.2, 1.6, 0xa89a86),
    part(ball(2.2, 1.1, 1.8, 1.2, 1), 0x9a8e7a, { x: -4.2, y: 0.8 }),
    part(ball(2.0, 1.1, 1.6, 1.1, 1), 0x9a8e7a, { x: 4.2, y: 0.6 }),
    leafBall(1.6, 0x4a8a3a, 0, 5.6, 0, 0.4), leafBall(1.1, 0x3e7a32, -2.5, 4.9, 0.3, 0.5),
  ]);
  const stack = merge([part(ball(1.2, 1, 3.2, 1, 1), 0x9a8e7a, { y: 1.5 }), leafBall(0.9, 0x4a8a3a, 0, 4.9, 0, 0.5)]);
  const block = part(box(1, 1, 1), 0xffffff, { y: 0, tint: 1 });
  // mặt tường có vòm cuốn trang trí (nhìn ra biển)
  // y = 0 là mặt thềm dưới: kho hàng khoét vào chân tường, cửa gỗ, cửa sổ nhỏ, gờ đá
  const arcadeFace = merge([
    ...[-2, -1, 0, 1, 2].flatMap((i) => [
      part(box(0.9, 1.15, 0.1), 0x4a3020, { x: i * 2, y: 0.58, z: 0.05 }),
      part(new THREE.CircleGeometry(0.45, 10, 0, Math.PI), 0x4a3020, { x: i * 2, y: 1.15, z: 0.06 }),
      part(new THREE.TorusGeometry(0.5, 0.08, 4, 10, Math.PI), 0xd8d0bc, { x: i * 2, y: 1.15, z: 0.08 }),
      part(box(0.08, 1.15, 0.12), 0xd8d0bc, { x: i * 2 - 0.5, y: 0.58, z: 0.06 }),
      part(box(0.08, 1.15, 0.12), 0xd8d0bc, { x: i * 2 + 0.5, y: 0.58, z: 0.06 }),
      part(box(0.36, 0.3, 0.08), 0x2a2420, { x: i * 2 + 1, y: 2.2, z: 0.04 }),
    ]),
    part(box(10.4, 0.18, 0.25), 0xd8d0bc, { y: 1.85, z: 0.1 }),
  ]);
  const lightTop = merge([
    part(cyl(1.0, 1.25, 4.5, 12), 0xe8e2d4, { y: 2.25 }),
    part(cyl(1.1, 1.1, 0.25, 12), 0x8a8478, { y: 2.6 }),
    part(cyl(0.8, 0.8, 1.2, 8), 0xfff0b0, { y: 5.1, glow: 1.6 }),
    ...pagodaRoof(2.6, 1.2, 2.6, 0x3a4a5a, 5.7, { tip: GOLD }),
    part(box(2.4, 0.25, 2.4), STONE, { y: 4.5 }),
  ]);
  return { seaArch, stack, block, arcadeFace, lightTop };
}

// ---------------------------------------------------------------- tạo kỳ cảnh
// vùng đất của từng kỳ cảnh đã được nắn sẵn trong sculpt.js (núi, hồ, suối, đường, rừng)
const SIZE = { ruin: 12, village: 9, harbor: 10, temple: 10, plateau: 13, tree: 13 };

/** Chỗ dành riêng cho kỳ cảnh: gọi trước khi đặt đền chùa, làng, sinh cảnh để chúng tránh ra. */
export function reserveWonders(clearings) {
  for (const s of WONDERS) for (const c of s.clearings) {
    const [x, z] = s.W(c.lx, c.lz);
    clearings.push({ x, z, r: c.r, noFarm: true });
  }
  for (const s of WONDERS) clearings.push({ x: s.x, z: s.z, r: s.R * 0.75, noFarm: true, reserve: true });
}

export function createWonders(settlements, blend = {}) {
  const geos = { ...sharedModels(), ...ruinModels(), ...villageModels(), ...templeModels(), ...harborModels() };
  const bm = buildingModels();
  for (const k of ['house', 'hall', 'pagoda', 'wall', 'tower', 'boat', 'dock', 'redlamp', 'stall', 'lamp']) geos[`bm_${k}`] = bm[k];
  const group = new THREE.Group();
  const mats = {
    plain: instancedMaterial(),
    build: instancedMaterial({ build: true }),
    leaf: instancedMaterial(),
    sway: instancedMaterial({ sway: 3 }),
  };
  mats.leaf.uniforms.uTree.value = 1;
  const matOf = {};
  for (const k of ['fern', 'grass', 'starflower', 'bloom', 'lavender', 'reed', 'redplant']) matOf[k] = mats.sway;
  for (const k of ['ruinTemple', 'ruinArch', 'ruinArchBroken', 'ruinColumn', 'ruinColumnBroken', 'hut', 'goldHall', 'gateHall', 'pavilion', 'bm_house', 'bm_hall', 'bm_pagoda', 'bm_wall', 'bm_tower']) matOf[k] = mats.build;
  // mô hình dựng trong Blender thay bản dựng bằng mã (đã nướng bóng, không cần hoạ tiết gạch ngói của shader)
  for (const [k, g] of Object.entries(blend)) {
    if (!(k in geos)) continue;
    geos[k] = g;
    matOf[k] = mats.plain;
  }
  const kit = createSiteKit(settlements, geos, group, (type) => matOf[type] || mats.plain);
  const def = (key, geo, mat = 'plain') => {
    geos[key] = blend[key] || geo;
    matOf[key] = mats[mat];
    return key;
  };
  const { clearings, chimneys } = settlements;
  const places = [];
  const actors = [];
  const specials = []; // { g, x, z } nhóm hiệu ứng ẩn khi ở xa
  let door = null;

  for (const s of WONDERS) {
    const { x, z, yaw } = s;
    s.r = SIZE[s.key];
    const rnd = mulberry(Math.round(Math.abs(x * 13 + z * 7)));
    const h = kit.holder(x, z, { range: 520 });
    const fx = new THREE.Group();
    group.add(fx);
    specials.push({ g: fx, x, z });
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    // toạ độ địa phương: +z là mặt tiền (hướng yaw), +x sang phải
    const W = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
    const G = (lx, lz) => heightAt(...W(lx, lz));
    const put = (type, lx, lz, { y = null, lift = 0, rot = 0, s = 1, c = 0xffffff, sy, sz } = {}) => {
      const [px, pz] = W(lx, lz);
      h.add(type, px, (y ?? heightAt(px, pz) - 0.05) + lift, pz, yaw + rot, s, c, sy ?? s, sz ?? s);
    };
    const pick = (list) => list[(rnd() * list.length) | 0];
    const scatter = (type, n, { rMin = 0, rMax = s.r * 1.6, sc = [0.8, 1.2], colors = [0xffffff], lift = 0, ok = null, cx = 0, cz = 0 } = {}) => {
      for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
        const a = rnd() * TAU, d = Math.sqrt(rMin * rMin + rnd() * (rMax * rMax - rMin * rMin));
        const lx = cx + Math.cos(a) * d, lz = cz + Math.sin(a) * d;
        const [px, pz] = W(lx, lz);
        if (!dry(px, pz) || (ok && !ok(lx, lz))) continue;
        put(type, lx, lz, { lift, rot: rnd() * TAU, s: sc[0] + rnd() * (sc[1] - sc[0]), c: pick(colors) });
        i++;
      }
    };
    const roam = (type, n, o = {}) => {
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU, d = (o.rMin ?? 0) + rnd() * ((o.rMax ?? s.r) - (o.rMin ?? 0));
        const [px, pz] = W((o.cx ?? 0) + Math.cos(a) * d, (o.cz ?? 0) + Math.sin(a) * d);
        actors.push({ type, mode: o.mode || 'float', x: px, z: pz, base: o.base ?? null, alt: o.alt ?? 2, r: (o.circle?.[0] ?? 0.5) + rnd() * ((o.circle?.[1] ?? 2) - (o.circle?.[0] ?? 0.5)), w: (rnd() < 0.5 ? -1 : 1) * (o.speed ?? 0.4) * (0.6 + rnd() * 0.8), p: rnd() * 60, s: (o.scale ?? 1) * (0.85 + rnd() * 0.3), c: pick(o.colors || [0xffffff]), site: { x, z } });
      }
    };
    const falls = [];
    // thác từ mép núi bàn (tâm mx,mz thế giới) theo hướng a (thế giới) xuống mức bottom
    const fallFrom = (mx, mz, R, top, a, bottom, w = 1.6) => {
      const dx = Math.cos(a), dz = Math.sin(a), e = R(a) * 0.985;
      const V = (t, y) => new THREE.Vector3(mx + dx * (e + t), y, mz + dz * (e + t));
      const drop = top - bottom;
      falls.push({ pts: [V(-2.2, top + 0.12), V(0.15, top - 0.1), V(0.8, top - drop * 0.3), V(1.3, top - drop * 0.68), V(1.6, bottom + 0.2)], side: new THREE.Vector3(-dz, 0, dx), w0: w, w1: w * 1.35 });
      return V(2.2, bottom);
    };
    const mist = [];
    const clouds = [];
    const shafts = [];
    const ground0 = heightAt(x, z);
    let view = [16, 46, yaw];

    if (s.key === 'ruin') {
      // vách đá có thác phía sau: phần đá nhô khỏi khối núi đã nắn
      s.mesas.forEach((m, i) => {
        const M = mesa(m.seed, { r: m.r, top: m.top, bottom: s.base - 4, grass: 0x4e8a3a, rocks: [0x8a9080, 0x9aa08a, 0x7a8272, 0xa4a894] });
        h.add(def(`ruin_mesa${i}`, M.geo), m.x, 0, m.z, 0, 1);
        const toward = Math.atan2(z - m.z, x - m.x);
        for (const off of [-0.35, 0.25]) {
          const a = toward + off + i * 0.05;
          mist.push(fallFrom(m.x, m.z, M.R, M.top, a, heightAt(m.x + Math.cos(a) * (M.R(a) + 3), m.z + Math.sin(a) * (M.R(a) + 3)), 1.2 + i * 0.3));
        }
        for (let k = 0; k < 10; k++) {
          const a = rnd() * TAU, d = rnd() * m.r * 0.7;
          h.add('tree', m.x + Math.cos(a) * d, M.top + 0.2, m.z + Math.sin(a) * d, rnd() * TAU, 1.6 + rnd() * 1.4, 0xffffff);
        }
      });
      const ty = s.base - 0.1;
      put('ruinTemple', 0, -5, { y: ty });
      const [gx, gz] = W(0, -5 + 1.0 + 0.22);
      const portal = glowDisk(1.9);
      portal.position.set(gx, ty + 6.2, gz);
      portal.rotation.y = yaw;
      portal.scale.set(1, 1.5, 1);
      fx.add(portal);
      // nước tràn xuống bậc vào hồ
      const pond = [s.pond.lx, s.pond.lz];
      const lvl = s.pond.level;
      fx.add(lakeMesh(s.pond.x, s.pond.z, 7.6, lvl, 3, 0x1e4a40));
      // bậc thềm của đền nằm từ z -2.1 (cao 3) tới 1.6 (sát đất)
      const V3 = (lz, y) => new THREE.Vector3(W(0, lz)[0], y, W(0, lz)[1]);
      falls.push({ pts: [V3(-2.4, ty + 3.12), V3(-0.3, ty + 1.65), V3(1.6, ty + 0.35), V3(3.0, lvl + 0.05)], side: new THREE.Vector3(cos, 0, -sin), w0: 0.9, w1: 1.15 });
      for (let k = 0; k < 26; k++) {
        const a = (k / 26) * TAU;
        put('rock', pond[0] + Math.cos(a) * 6.9, pond[1] + Math.sin(a) * 6.9, { rot: rnd() * TAU, s: 0.8 + rnd() * 0.8, c: 0x8a9080 });
      }
      for (let k = 0; k < 70; k++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * 5.8;
        put(k % 3 ? 'lily' : 'lotus', pond[0] + Math.cos(a) * d, pond[1] + Math.sin(a) * d, { y: lvl, lift: 0.02, rot: rnd() * TAU, s: 0.9 + rnd() * 0.8, c: pick([0xff7aa8, 0xffb0d0, 0xffffff]) });
      }
      // vòm đổ, cột gãy, cột đổ
      // cổng vòm đón lối vào, hai bên là vòm phụ đã sập một nửa
      put('ruinArch', 0, 17.5, { s: 1.15, lift: -0.1 });
      put('ruinArchBroken', -6.5, 17.5, { s: 1.0, lift: -0.1 });
      put('ruinArchBroken', 6.5, 17.5, { rot: Math.PI, s: 1.0, lift: -0.1 });
      // hàng cột hai bên sân: cột còn, cột gãy, cột đổ nằm cạnh chỗ nó từng đứng
      for (const side of [-1, 1]) {
        for (let k = 0, v = 13; v > -9; v -= 4.4, k++) {
          const kind = hash(k * 2 + side, 11);
          const u = side * 13.5;
          if (kind < 0.5) put('ruinColumn', u, v, { rot: 0, lift: -0.05 });
          else if (kind < 0.8) put('ruinColumnBroken', u, v, { rot: kind * 9, lift: -0.05 });
          else {
            put('ruinColumnBroken', u, v, { rot: kind * 9, lift: -0.05, sy: 0.45 });
            put('ruinFallen', u + side * 2.2, v + 0.6, { rot: side * 0.3 + Math.PI / 2 + (kind - 0.9), lift: -0.15 });
          }
        }
      }
      // đa cổ thụ rủ dây leo, một cây hoa tím
      const trees = [[-20, 10, 1.3, 0], [19, 12, 1.15, 1], [-23, -6, 1.0, 2], [22, -6, 1.05, 3], [12, 27, 0.9, 4], [-14, 25, 0.95, 5]];
      trees.forEach(([lx, lz, sc, i]) => {
        const purple = i === 1;
        if (blend[`banyanWood${i % 3}`]) {
          // cây đa dựng trong Blender: ba dáng cây, lá nhuộm xanh hoặc tím theo instance
          def(`banyanWood${i % 3}`, blend[`banyanWood${i % 3}`]);
          def(`banyanLeaf${i % 3}`, blend[`banyanLeaf${i % 3}`], 'leaf');
          put(`banyanWood${i % 3}`, lx, lz, { lift: -0.3, rot: i, s: sc });
          put(`banyanLeaf${i % 3}`, lx, lz, { lift: -0.3, rot: i, s: sc, c: purple ? 0xa070e0 : pick([0x4c8a3a, 0x569a40, 0x447e34]) });
          return;
        }
        const t = bigTree(700 + i, { h: 13 * sc, spread: 10 * sc, trunk: 1.25 * sc, vines: 46, leaf: purple ? [0x9a5ad8, 0xb478e8, 0x7a48b8] : [0x3f7a34, 0x4c8a3a, 0x356a2e, 0x5a8a3a] });
        def(`ruin_wood${i}`, t.wood);
        def(`ruin_leaf${i}`, t.leaf, 'leaf');
        put(`ruin_wood${i}`, lx, lz, { lift: -0.3, rot: i });
        put(`ruin_leaf${i}`, lx, lz, { lift: -0.3, rot: i });
      });
      scatter('fern', 260, { rMax: 28, sc: [0.9, 2.2], ok: (lx, lz) => Math.hypot(lx, lz - 9.5) > 7.5 && !(Math.abs(lx) < 9 && lz < 3 && lz > -11) && !(Math.abs(lx) < 2.5 && lz > 15) });
      scatter('starflower', 160, { rMax: 26, sc: [1, 2.2], colors: [0x5a7aff, 0x7a9aff, 0x9a6aff], ok: (lx, lz) => Math.hypot(lx, lz - 9) > 7.2 });
      scatter('redplant', 70, { rMax: 26, sc: [1, 1.8], ok: (lx, lz) => Math.hypot(lx, lz - 9) > 7.2 });
      scatter('grass', 220, { rMax: 28, sc: [1, 2], colors: [0x5a9a3a, 0x6aa848, 0x4a8a30] });
      for (let k = 0; k < 7; k++) {
        const [sx, sz] = W(-8 + k * 3.2, -2 + (k % 2) * 6);
        shafts.push({ x: sx + 6, y: ground0 + 15, z: sz - 2, dir: new THREE.Vector3(-0.42, -1, 0.18), len: 16, w: 0.8 + (k % 3) * 0.3 }); // lọt qua tán rừng
      }
      // sương sớm mỏng bám dưới tán rừng sau đền
      for (let k = 0; k < 18; k++) {
        const [cx, cz] = W((rnd() - 0.5) * 50, -12 - rnd() * 14);
        clouds.push({ x: cx, y: heightAt(cx, cz) + 1.5 + rnd() * 2, z: cz, s: 4 + rnd() * 4 });
      }
      roam('butterfly', 30, { mode: 'flutter', colors: [0x60b0ff, 0x80d8ff, 0xb090ff], rMax: 20, alt: 2.5, speed: 0.6 });
      roam('wisp', 70, { mode: 'float', colors: [0xa8ffb0, 0x80f0ff], rMax: 22, alt: 4, speed: 0.15 });
      roam('bird', 7, { mode: 'fly', colors: [0xf0f0e8], alt: 30, circle: [14, 26], speed: 2.0, scale: 0.9 });
      view = [14, 44, yaw];
    } else if (s.key === 'village') {
      const R = 11;
      // hàng rào cọc, chừa cổng phía trước và vài chỗ bị phá
      for (let k = 0; k < 120; k++) {
        const a = (k / 120) * TAU;
        if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.13) continue;
        if (hash(k, 7) > 0.92) continue;
        const lean = hash(k, 3) > 0.85 ? 0.5 : 0;
        put('stake', Math.cos(a) * R, Math.sin(a) * R, { rot: rnd(), s: 0.9 + rnd() * 0.25, lift: -0.2 - lean });
      }
      put('gate', 0, R, { lift: -0.1 });
      put('watchtower', 7.5, 6.5, { rot: 0.3 });
      put('flagTorn', 7.5 + 0.9, 6.5 + 0.9, { y: G(7.5, 6.5) + 9.9, rot: 0.3, s: 1.3, c: 0xa8302a });
      put('watchtower', -8.5, -5, { rot: -0.4, s: 0.9 });
      put('flagTorn', -8.5 + 0.8, -5 + 0.8, { y: G(-8.5, -5) + 9, rot: -0.4, s: 1.1, c: 0x9a2a24 });
      const huts = [[-4.5, 4, 0.15, 0], [-6.5, -1, 1.5, 1], [-2, -6, 0.1, 0], [3.5, -5, -0.2, 1], [5.5, 1, -1.6, 0], [1.5, 2, 0.4, 1], [-1, 8, 3.1, 0], [-7.5, 5.5, 1.2, 1]];
      huts.forEach(([lx, lz, r, ruined]) => {
        put(ruined ? 'hutRuin' : 'hut', lx, lz, { rot: r, s: 1.25 + rnd() * 0.15, lift: -0.1 });
        put('scorch', lx + 1, lz + 1.5, { rot: rnd() * TAU, s: 1.5 + rnd(), lift: 0.06 });
        if (ruined) {
          const [cx, cz] = W(lx, lz);
          chimneys.push({ x: cx, y: heightAt(cx, cz) + 0.8, z: cz, p: rnd() * 9 });
        }
      });
      put('cart', 1.5, 6, { rot: 0.7 });
      put('clothline', -3, 1, { rot: 0.4 });
      put('clothline', 4, -1.5, { rot: -1.2, s: 0.9 });
      for (const [lx, lz] of [[3, 7.5], [-1.5, 4.5], [5.5, -2.5], [-5, -3.5], [2.5, 0.5]]) {
        put(rnd() > 0.5 ? 'barrel' : 'barrelTipped', lx, lz, { rot: rnd() * TAU });
        put('crate', lx + 0.9, lz + 0.4, { rot: rnd() * TAU, s: 0.8 + rnd() * 0.4 });
      }
      for (let k = 0; k < 6; k++) put('stonewall', -10 + k * 2.4, -8.5 + Math.sin(k) * 0.6, { rot: 0.1, c: 0xa8a090 });
      // tên bắn từ ngoài vào: dày quanh cổng và chân hàng rào, cắm nghiêng về phía làng
      for (let k = 0; k < 46; k++) {
        const a = Math.PI / 2 + (rnd() - 0.5) * (k < 26 ? 1.1 : 4.5), d = k % 3 ? 11.6 + rnd() * 4 : 3 + rnd() * 7;
        const lx = Math.cos(a) * d, lz = Math.sin(a) * d;
        put('arrow', lx, lz, { rot: Math.atan2(lz, lx) + Math.PI / 2 + (rnd() - 0.5) * 0.5, lift: -0.08 });
      }
      scatter('grass', 380, { rMax: 26, sc: [1.2, 2.4], colors: [0xc8a048, 0xb89040, 0xd8b060, 0x9a8a40] });
      scatter('rock', 40, { rMax: 24, sc: [0.6, 1.5], colors: [0xa09888, 0x8a8478] });
      scatter('tree', 16, { rMin: 15, rMax: 26, sc: [1.6, 2.4] });
      roam('bird', 6, { mode: 'fly', colors: [0x1a1a1a], alt: 16, circle: [6, 12], speed: 1.3, scale: 0.8 });
      view = [10, 32, yaw];
    } else if (s.key === 'harbor') {
      // bậc thềm khoét vào sườn đồi (độ cao đã nắn trong sculpt.js); khối đá là tường chắn đất
      const levels = s.levels;
      levels.forEach(({ z0, z1, half, top }, i) => {
        if (i) {
          const n = Math.max(1, Math.floor((half * 2) / 10.4));
          for (let k = 0; k < n; k++) put('arcadeFace', (k - (n - 1) / 2) * 10.4, z1 + 0.02, { y: levels[i - 1].top - 0.02 });
        }
        put('block', 0, (z0 + z1) / 2, { y: (top - 3) / 2, s: half * 2, sy: top + 3, sz: z1 - z0, c: i ? 0xbab2a0 : 0xa8a090 });
      });
      const L = levels;
      // quầy chợ, đèn lồng, cầu tàu
      for (let u = -13; u <= 13; u += 4.3) {
        if (Math.abs(u + 4) < 2) continue;
        put('bm_stall', u, 1.5, { y: L[0].top, rot: Math.PI, s: 1.1, c: pick([0xc8a060, 0x9a3a2a, 0x4a7a9a]) });
        put('bm_redlamp', u + 2, 3.2, { y: L[0].top, s: 1.2 });
      }
      for (let v = 5.6; v < 17; v += 3.5) {
        put('bm_dock', 5, v, { y: 0.4, rot: Math.PI / 2, s: 1.2 });
        put('bm_dock', -7, v + 0.6, { y: 0.4, rot: Math.PI / 2, s: 1.2 });
      }
      for (const [u, v, r] of [[6.8, 8, 0.1], [3.2, 12, 3.2], [-5.2, 9, 0.2], [-8.8, 14, 3.0], [6.9, 15, -0.1]]) put('bm_boat', u, v, { y: 0.05, rot: r - Math.PI / 2, s: 1.6, c: pick([0xf4efe4, 0xe8dcc0, 0xb8a888]) });
      // nhà trên các bậc
      for (let i = 1; i <= 2; i++) {
        const lv = L[i];
        for (let u = -lv.half + 1.5; u <= lv.half - 1.5; u += 2.6) {
          for (const v of [lv.z1 - 1.6, lv.z0 + 1.8]) {
            if (Math.abs(u + 4) < 1.6) continue; // chừa lối bậc thang
            put(rnd() > 0.7 ? 'bm_hall' : 'bm_house', u + (rnd() - 0.5) * 0.4, v, { y: lv.top, rot: Math.PI + (rnd() - 0.5) * 0.1, s: 1.35 + rnd() * 0.25, c: pick([0x34404e, 0x3a4a5a, 0x2e3a48, 0x8a3a2a]) });
          }
        }
      }
      // bậc thang lớn từ cảng lên thành
      for (let i = 0; i < 3; i++) {
        const a = L[i], b = L[i + 1], n = 8;
        // bậc nằm trên thềm dưới, dựa vào mặt tường thềm trên; mỗi bậc cao cỡ bậc thang thật
        const m = Math.ceil((b.top - a.top) / 0.22), dz = Math.min(0.36, (a.z1 - a.z0 - 1) / m);
        for (let k = 0; k < m; k++) {
          const stepTop = a.top + ((b.top - a.top) * (k + 1)) / m;
          put('block', -4, a.z0 + dz / 2 + (m - 1 - k) * dz, { y: (a.top - 0.2 + stepTop) / 2, s: 2.2, sy: stepTop - a.top + 0.2, sz: dz + 0.01, c: 0xd8d0bc });
        }
        for (const u of [-5.25, -2.75]) put('block', u, a.z0 + (m * dz) / 2, { y: (a.top + b.top) / 2, s: 0.3, sy: b.top - a.top + 0.6, sz: m * dz, c: 0xbab2a0 });
      }
      // thành trì trên đỉnh
      const c = L[3];
      for (let u = -c.half; u <= c.half; u += 1.4) {
        put('bm_wall', u, c.z1 - 0.3, { y: c.top - 0.3, s: 1.4, c: 0xd0c8b4 });
        put('bm_wall', u, c.z0 + 0.3, { y: c.top - 0.3, s: 1.4, c: 0xd0c8b4 });
      }
      for (let v = c.z0; v <= c.z1; v += 1.4) for (const u of [-c.half, c.half]) put('bm_wall', u, v, { y: c.top - 0.3, rot: Math.PI / 2, s: 1.4, c: 0xd0c8b4 });
      for (const u of [-c.half, c.half]) for (const v of [c.z0, c.z1]) put('bm_tower', u, v, { y: c.top - 0.2, s: 1.7 });
      put('bm_hall', 0, (c.z0 + c.z1) / 2 + 1, { y: c.top, rot: Math.PI, s: 3.4, c: 0x34404e });
      put('bm_pagoda', 3.5, c.z0 + 2.5, { y: c.top, s: 1.25, c: 0x34404e });
      put('bm_pagoda', -4, c.z0 + 2, { y: c.top, s: 1.0, c: 0x34404e });
      // thác chảy từ thành xuống từng bậc rồi ra biển
      // con suối trên đồi đổ xuống theo vách mũi đất bên cạnh thành, không chảy qua nhà dân
      const pts = [];
      for (let v = -34; v <= 22; v += 2) {
        const [a1, b1] = W(19.5, v);
        const gy = heightAt(a1, b1);
        pts.push(new THREE.Vector3(a1, Math.max(gy + 0.15, 0.05), b1));
        if (gy < 0) break;
      }
      falls.push({ pts, side: new THREE.Vector3(cos, 0, -sin), w0: 0.8, w1: 1.2 });
      mist.push(pts[pts.length - 1].clone().setY(0));
      // đê chắn sóng hai bên, hải đăng ở đầu đê
      const breakwater = (u0, v0, u1, v1, bend) => {
        const n = 16;
        let last = null;
        for (let k = 0; k <= n; k++) {
          const t = k / n, u = u0 + (u1 - u0) * t + Math.sin(t * Math.PI) * bend, v = v0 + (v1 - v0) * t;
          if (last) {
            const du = u - last[0], dv = v - last[1];
            put('block', (u + last[0]) / 2, (v + last[1]) / 2, { y: -0.4, rot: Math.atan2(du, dv), s: 1.6, sy: 2.4, sz: Math.hypot(du, dv) + 0.3, c: 0xb8b0a0 });
          }
          last = [u, v];
        }
        put('lightTop', u1, v1, { y: 0.8, s: 0.85 });
      };
      breakwater(-17, 5, -9, 22, -4);
      breakwater(17, 4, 11, 20, 3);
      put('seaArch', 26, 30, { y: -0.6, rot: 0.6, s: 1.4 });
      put('stack', 33, 22, { y: -0.5, s: 1.3 });
      put('stack', 20, 38, { y: -0.5, s: 0.9 });
      scatter('blossom', 22, { rMin: 6, rMax: 26, sc: [1.1, 1.6], colors: [0xffb0cc, 0xffd0e0, 0xf090b8], ok: (lx, lz) => lz < -24 || Math.abs(lx) > 17 });
      scatter('tree', 30, { rMin: 18, rMax: 34, sc: [1.4, 2.2], ok: (lx, lz) => lz < 0 });
      scatter('bloom', 90, { rMax: 30, sc: [1.2, 2], colors: [0x8a70e0, 0xa890f0, 0x6a8af0, 0xffffff], ok: (lx, lz) => lz < 0 && Math.abs(lx) > 17 });
      roam('bm_boat', 9, { mode: 'sail', base: 0, cz: 30, rMax: 10, circle: [8, 16], speed: 1.2, scale: 1.8, colors: [0xf4efe4, 0xe8dcc0] });
      roam('bird', 9, { mode: 'fly', colors: [0xf8f8f8], alt: 12, cz: 12, circle: [5, 14], speed: 1.8, scale: 0.75 });
      view = [12, 50, yaw];
    } else if (s.key === 'temple') {
      const base = s.base;
      put('block', 0, 0, { y: base - 1.2, s: 26, sy: 2.6, sz: 34, c: 0xcac2ae });
      // bậc đá men theo sườn đồi xuống chân, đèn đá hai bên
      for (let v = s.path.from; v <= s.path.to; v += 0.8) {
        const gy = Math.min(G(-1.4, v), G(1.4, v), G(0, v));
        put('block', 0, v, { y: gy - 0.35, s: 3.2, sy: 0.8, sz: 0.85, c: 0xd0c8b4 });
        if (Math.round(v / 0.8) % 7 === 0) for (const u of [-2.4, 2.4]) put('stoneLantern', u, v, { s: 1 });
      }
      const top = base + 0.1;
      put('goldHall', 0, -7, { y: top, s: 1 });
      // cửa chính điện sáng, bay vào để vào trong
      const [dx, dz] = W(0, -7 + 4.25 + 0.15);
      const glow = glowDisk(1, { warm: true, rect: [3.4, 4.8] });
      glow.position.set(dx, top + 2.3 + 2.4, dz);
      glow.rotation.y = yaw;
      fx.add(glow);
      door = { name: s.name, x: dx, y: top + 4.3, z: dz, yaw };
      put('gateHall', 0, 15, { y: top });
      for (let v = -1; v < 13; v += 1.2) put('block', 0, v, { y: top + 0.05, s: 3, sy: 0.1, sz: 1.1, c: 0xe0d8c4 });
      for (let v = 0; v < 13; v += 3) for (const u of [-2.6, 2.6]) put('stoneLantern', u, v, { y: top, s: 1.2 });
      for (const u of [-3.4, 3.4]) put('lion', u, 4.2, { y: top, s: 1.2 });
      put('pavilion', -9.3, 7.5, { y: top, s: 1.0 });
      put('pavilion', 9.3, 7.5, { y: top, s: 1.0 });
      put('cauldron', 0, 7.5, { y: top, s: 1.2 });
      const [cx, cz] = W(0, 7.5);
      for (let k = 0; k < 3; k++) chimneys.push({ x: cx + (k - 1) * 0.3, y: top + 2.1, z: cz, p: k * 3 });
      // tường bao, mái ngói
      // tường bao: chân đá, thân trát vôi đỏ son nhạt, mái ngói xanh xám trên đỉnh
      const wallSeg = (u, v, along) => {
        const [sx, sz] = along ? [1.55, 0.5] : [0.5, 1.55];
        put('block', u, v, { y: top + 0.25, s: sx + 0.08, sy: 0.5, sz: sz + 0.08, c: 0x9a9284 });
        put('block', u, v, { y: top + 1.2, s: sx, sy: 1.5, sz, c: 0xa8503e });
        put('block', u, v, { y: top + 2.02, s: along ? sx : 0.9, sy: 0.16, sz: along ? 0.9 : sz, c: 0x3e5462 });
      };
      for (let u = -12; u <= 12; u += 1.5) for (const v of [-16.5, 16.5]) if (!(v > 0 && Math.abs(u) < 5)) wallSeg(u, v, true);
      for (let v = -16.5; v <= 16.5; v += 1.5) for (const u of [-12.5, 12.5]) wallSeg(u, v, false);
      scatter('blossom', 10, { rMax: 11, sc: [1.6, 2.4], colors: [0xffb0cc, 0xffd0e0], ok: (lx, lz) => Math.abs(lx) > 6 && lz > -1 && Math.abs(lx) < 11.5 && lz < 15 && Math.abs(Math.abs(lx) - 9) > 3 });
      const offPath = (lx, lz) => !(Math.abs(lx) < 4 && lz > 14);
      scatter('blossom', 40, { rMin: 20, rMax: 34, sc: [1.6, 2.6], colors: [0xffb0cc, 0xffd0e0, 0xf090b8], ok: offPath });
      scatter('pine', 30, { rMin: 22, rMax: 38, sc: [1.5, 2.5], ok: offPath });
      roam('wisp', 60, { mode: 'petal', colors: [0xffb8d4, 0xffe0ec], rMax: 16, alt: 6, speed: 0.4 });
      view = [14, 44, yaw];
    } else if (s.key === 'plateau' || s.key === 'tree') {
      const isTree = s.key === 'tree';
      const L = s.lake;
      const lake = [L.lx, L.lz];
      const [lx0, lz0] = [L.x, L.z];
      const lakeR = L.r;
      const lvl = L.level;
      // mặt hồ rộng hơn lòng hồ: bờ là chỗ mặt nước cắt sườn đất
      fx.add(lakeMesh(lx0, lz0, lakeR + 3, lvl, 7, 0x1a6a8a));
      const mesas = s.mesas;
      mesas.forEach((m, i) => {
        const [mx, mz] = [m.x, m.z];
        const M = mesa(m.seed, { r: m.r, top: m.top, bottom: Math.min(s.base, lvl) - 4 });
        h.add(def(`${s.key}_mesa${i}`, M.geo), mx, 0, mz, 0, 1);
        const toward = Math.atan2(lz0 - mz, lx0 - mx);
        if (!(isTree && m.main)) {
          const nf = m.main ? 3 : 1 + (i % 2);
          for (let k = 0; k < nf; k++) {
            const a = toward + (k - (nf - 1) / 2) * 0.32 + (rnd() - 0.5) * 0.1;
            const bottom = Math.max(lvl, heightAt(mx + Math.cos(a) * (M.R(a) + 2.5), mz + Math.sin(a) * (M.R(a) + 2.5)));
            mist.push(fallFrom(mx, mz, M.R, M.top, a, bottom, m.main ? 2.1 : 1.3));
          }
        }
        // cỏ hoa, cây trên đỉnh
        const onTop = (n, type, sc, colors) => {
          for (let k = 0; k < n; k++) {
            const a = rnd() * TAU, d = Math.sqrt(rnd()) * M.R(a) * 0.82;
            h.add(type, mx + Math.cos(a) * d, M.top + 0.15, mz + Math.sin(a) * d, rnd() * TAU, sc[0] + rnd() * (sc[1] - sc[0]), pick(colors));
          }
        };
        if (!m.main || !isTree) onTop(Math.round(m.r * 1.6), 'tree', [1.2, 2.1], [0xffffff]);
        onTop(Math.round(m.r * 3), 'bloom', [1.4, 2.2], [0xffffff, 0xf0d060, 0xd890f0]);
        onTop(Math.round(m.r * 5), 'grass', [1.4, 2.4], [0x6aa842, 0x7ab84a]);
        if (m.arch) {
          h.add(def(`${s.key}_arch`, rockArch(31, 4.2, 1.3, 0xb0a48e)), mx + Math.cos(toward + 1.6) * M.R(toward + 1.6) * 0.45, M.top - 0.3, mz + Math.sin(toward + 1.6) * M.R(toward + 1.6) * 0.45, toward, 1.2);
        }
        if (m.main && isTree) {
          // cổ thụ khổng lồ trên đỉnh: tán ô rộng, rễ rủ qua mép núi
          const t = blend.tree_giantWood ? { wood: null, leaf: null } : bigTree(4242, { h: 30, spread: 22, trunk: 3.3, roots: 14, vines: 90, layers: 4, leaf: [0x4a9a3a, 0x5aaa44, 0x3e8a32, 0x68b84c] });
          h.add(def('tree_giantWood', t.wood), mx, M.top - 0.4, mz, 0.4, 1);
          h.add(def('tree_giantLeaf', t.leaf, 'leaf'), mx, M.top - 0.4, mz, 0.4, 1, blend.tree_giantLeaf ? 0x5aa844 : 0xffffff);
          for (let k = 0; k < 9; k++) {
            const a = (k / 9) * TAU + 0.2, e = M.R(a);
            // rễ bò trên mặt đất tới mép vách rồi bám vách buông xuống, nhỏ dần
            const g = limb([Math.cos(a) * e * 0.3, 0.6, Math.sin(a) * e * 0.3], [Math.cos(a) * (e + 0.2), -0.25, Math.sin(a) * (e + 0.2)], 0.32, 0.2, 0x5e5040, {}, 6);
            const g2 = limb([Math.cos(a) * (e + 0.2), -0.25, Math.sin(a) * (e + 0.2)], [Math.cos(a + 0.05) * (e * 1.06 + 0.6), -m.ht * (0.25 + hash(k, 2) * 0.35), Math.sin(a + 0.05) * (e * 1.06 + 0.6)], 0.2, 0.05, 0x54483a, {}, 5);
            h.add(def(`tree_root${k}`, merge([g, g2])), mx, M.top, mz, 0, 1);
          }
          for (const off of [-1.1, 0, 1.15]) {
            const a = toward + off;
            const bottom = Math.max(lvl - 0.5, Math.min(...[2, 4, 6].map((t) => heightAt(mx + Math.cos(a) * (M.R(a) + t), mz + Math.sin(a) * (M.R(a) + t)))));
            mist.push(fallFrom(mx, mz, M.R, M.top, a, bottom, 1.8));
          }
          for (let k = 0; k < 9; k++) {
            const a = rnd() * TAU, d = 4 + rnd() * 12;
            shafts.push({ x: mx + Math.cos(a) * d, y: M.top + 18, z: mz + Math.sin(a) * d, dir: new THREE.Vector3(0.12, -1, 0.06), len: 17, w: 0.7 + rnd() * 0.6 }); // chỉ dưới tán lá
          }
          roam('wisp', 90, { mode: 'float', colors: [0xfff4a0, 0xc8ffb0, 0xffffff], cx: m.lx, cz: m.lz, rMax: 18, base: M.top + 6, alt: 18, speed: 0.12 });
          view = [M.top - ground0 + 6, 105, yaw];
        }
      });
      // suối chảy ra từ hồ là nước vẽ trên địa hình (mặt nạ sông trong sculpt.js)
      for (let k = 0; k < 30; k++) {
        const a = (k / 30) * TAU;
        put(k % 3 ? 'reed' : 'rock', lake[0] + Math.cos(a) * (lakeR + 1.6), lake[1] + Math.sin(a) * (lakeR + 1.6), { rot: rnd() * TAU, s: 1 + rnd() * 0.8, c: 0x9a9284 });
      }
      const flower = isTree ? 'lavender' : 'bloom';
      const fcol = isTree ? [0x9a6ae0, 0xb48af0, 0x8a5ad0, 0xc8a0f8] : [0xffffff, 0xf0d060, 0xffb0d0];
      // đồng hoa từng mảng
      for (let p = 0; p < (isTree ? 14 : 8); p++) {
        const a = rnd() * TAU, d = 10 + rnd() * 26;
        scatter(flower, isTree ? 160 : 70, { cx: Math.cos(a) * d, cz: Math.sin(a) * d + 8, rMax: 5 + rnd() * 4, sc: [1.6, 2.6], colors: fcol, ok: (u, v) => Math.hypot(u - lake[0], v - lake[1]) > lakeR + 1 });
      }
      scatter('blossom', isTree ? 14 : 22, { rMin: 8, rMax: 32, sc: [1.6, 2.6], colors: [0xffb0cc, 0xffd0e0, 0xf6a0c4], ok: (u, v) => Math.hypot(u - lake[0], v - lake[1]) > lakeR + 1.5 });
      scatter('tree', 60, { rMin: 12, rMax: 40, sc: [1.6, 2.8], ok: (u, v) => Math.hypot(u - lake[0], v - lake[1]) > lakeR + 1.5 });
      scatter('grass', 300, { rMax: 34, sc: [1.4, 2.4], colors: [0x6aa842, 0x7ab84a, 0x5a9a3a], ok: (u, v) => Math.hypot(u - lake[0], v - lake[1]) > lakeR + 0.5 });
      // biển mây quấn quanh chân núi
      // mây mỏng vắt ngang lưng các vách núi
      for (const m of mesas) {
        for (let k = 0; k < 5; k++) {
          const a = rnd() * TAU, e = m.R(a) + 1 + rnd() * 3;
          clouds.push({ x: m.x + Math.cos(a) * e, y: m.top - (m.top - s.base) * (0.45 + rnd() * 0.25), z: m.z + Math.sin(a) * e, s: 4 + rnd() * 4 });
        }
      }
      if (!isTree) {
        const mainFall = mist[Math.min(2, mist.length - 1)];
        const a = Math.atan2(lx0 - mainFall.x, lz0 - mainFall.z);
        fx.add(rainbowMesh(mainFall.x + Math.sin(a) * 3, lvl - 0.5, mainFall.z + Math.cos(a) * 3, 7.5, a));
        view = [30, 70, yaw];
      }
      roam('bird', 8, { mode: 'fly', colors: [0xf8f8f8], alt: isTree ? 34 : 24, circle: [10, 24], speed: 1.8, scale: 0.85 });
      roam('butterfly', 20, { mode: 'flutter', colors: isTree ? [0xc090ff, 0xffffff] : [0xffe070, 0xffffff, 0xff9ac0], cx: lake[0], cz: lake[1] + 8, rMax: 16, alt: 1.8, speed: 0.5 });
      roam('koi', 12, { mode: 'swim', base: lvl - 0.03, cx: lake[0], cz: lake[1], rMax: lakeR * 0.5, circle: [1, 3], speed: 0.4, colors: [0xff7a20, 0xfff0e0, 0xffc030] });
    }

    if (falls.length) fx.add(fallsMesh(falls));
    if (mist.length) {
      const items = [];
      mist.forEach((m, i) => {
        for (let k = 0; k < 14; k++) items.push({ x: m.x + (rnd() - 0.5) * 2, y: m.y + 0.3, z: m.z + (rnd() - 0.5) * 2, s: 1.5 + rnd() * 2, seed: k / 14 + i * 0.37 });
      });
      fx.add(puffMesh(items, { rise: true, opacity: 0.38, speed: 0.22 }));
    }
    if (clouds.length) fx.add(puffMesh(clouds, { opacity: 0.5 }));
    if (shafts.length) fx.add(shaftsMesh(shafts, 0.16));
    h.build();
    places.push({ name: s.name, wx: x, wz: z, wy: s.key === 'harbor' ? 1 : ground0, view });
  }

  const meshes = {};
  for (const type of new Set(actors.map((a) => a.type))) meshes[type] = kit.mover(geos[type], type === 'bm_boat' && !blend.bm_boat ? mats.build : mats.plain, actors.filter((a) => a.type === type).length);

  function update(time, camera) {
    const cam = camera.position;
    kit.cull(cam);
    for (const s of specials) s.g.visible = Math.abs(s.x - cam.x) < 520 && Math.abs(s.z - cam.z) < 520;
    kit.begin();
    for (const a of actors) {
      if (Math.abs(a.site.x - cam.x) > 260 || Math.abs(a.site.z - cam.z) > 260) continue;
      const mesh = meshes[a.type];
      const t = time + a.p;
      const ang = (t * a.w) / a.r;
      const px = a.x + Math.cos(ang) * a.r, pz = a.z + Math.sin(ang) * a.r;
      const dir = Math.sign(a.w);
      const yaw = Math.atan2(-Math.cos(ang) * dir, -Math.sin(ang) * dir);
      const ground = a.base ?? heightAt(px, pz);
      if (a.mode === 'fly') kit.put(mesh, px, ground + a.alt + Math.sin(t * 0.4) * 1.5, pz, yaw, a.s, a.c, 0, dir * 0.35 + Math.sin(t * 7) * 0.12);
      else if (a.mode === 'flutter') kit.put(mesh, px, ground + a.alt * (0.4 + 0.3 * Math.sin(t * 0.9)) + Math.abs(Math.sin(t * 6)) * 0.15, pz, yaw, a.s, a.c, 0, Math.sin(t * 14) * 0.5);
      else if (a.mode === 'petal') {
        const fall = (a.p + time * 0.35) % a.alt;
        kit.put(mesh, px, ground + a.alt - fall, pz, yaw, a.s * 0.55, a.c, Math.sin(t * 3), Math.cos(t * 2.3));
      } else if (a.mode === 'sail') kit.put(mesh, px, 0.02 + Math.sin(t * 0.8) * 0.04, pz, yaw, a.s, a.c, Math.sin(t * 0.7) * 0.04);
      else if (a.mode === 'swim') {
        const leap = Math.sin(t * 0.9);
        kit.put(mesh, px, ground - 0.05 + (leap > 0.93 ? (leap - 0.93) * 8 : 0), pz, yaw, a.s, a.c);
      } else kit.put(mesh, px, ground + 0.4 + (a.p % a.alt) + Math.sin(t * 1.1) * 0.3, pz, yaw, a.s, a.c);
    }
    kit.end();
  }

  return { group, places, update, door, sites: WONDERS };
}
