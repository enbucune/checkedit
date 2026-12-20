// Ruộng bậc thang lúa trên sườn đồi thoải ấm áp quanh làng: bậc cong theo đường đồng mức,
// ba mùa (nước đổ, lúa non, lúa chín), người cấy đội nón lá, trâu kéo bừa, ống tre dẫn nước, chòi canh, bù nhìn và cò trắng.
import { sizeOf } from './worldScale.js';
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, RING8, TAU } from './scatter.js';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { around, ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt };

const perCluster = {
  terraceBank: 8,
  paddySurface: 8,
  riceClump: 100,
  planter: 4,
  planterTorso: 4,
  buffalo: 1,
  harrow: 1,
  bambooPipe: 7,
  waterJet: 7,
  watchHut: 1,
  scarecrow: 1,
  scarecrowCloth: 1,
  egretStanding: 2,
  egretFlying: 2,
};
export const CAPS = Object.fromEntries(
  Object.entries(perCluster).map(([type, count]) => [type, 20 * count]),
);

const HALF_W = 4.2;
const BULGE = 0.56;
const STEP = 1.88;
const ARC_SEG = 14;
const MIN_GRADE = 0.08;
const MAX_GRADE = 0.36;
const MIN_VILLAGE = 60;
const MAX_VILLAGE = 200;

const HIP_Y = 0.42;
const CLOTH_ANCHOR = [0.52, 1.04, 0];
const BUFFALO_U0 = 0.46;
const HARROW_GAP = 0.92;
const EGRET_ORBIT = 3.2;

const EARTH = 0x8d5a3b;
const EARTH_DARK = 0x72462c;
const GRASS_RIM = 0x6ecb48;
const GRASS_TOP = 0x84dd5a;
const BAMBOO = 0x9cc252;
const BAMBOO_NODE = 0xd9df78;
const RATTAN = 0xeac777;
const STRAW = 0xf2cf76;
const THATCH_A = 0xe5bc5f;
const THATCH_B = 0xd4a548;
const WOOD = 0x8f5636;
const SKIN = 0xe8a87c;
const WHITE = 0xf9fcff;
const BEAK = 0xf29f35;

const SEASONS = [
  { paddy: 0x68caf8, rice: 0x6ee055, riceScale: 0.78 }, // mùa nước đổ phản chiếu trời xanh
  { paddy: 0x52c468, rice: 0x56d63b, riceScale: 0.96 }, // mùa lúa non xanh mướt
  { paddy: 0xe0af3e, rice: 0xfad03c, riceScale: 1.06 }, // mùa lúa chín vàng
];
const SHIRTS = [0x3d74ad, 0xb86b43, 0x3e968c, 0xb85268];

const vMid = (u) => BULGE * (0.35 - (u / HALF_W) ** 2);
const vBack = (u) => vMid(u) - 1.00;
const vFront = (u) => vMid(u) + 0.94;

function quadsToGeo(quads) {
  const pos = [];
  for (const [a, b, c, d] of quads) {
    pos.push(...a, ...b, ...c, ...c, ...b, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function terraceGeometries() {
  const paddyQuads = [];
  const shimmerQuads = [];
  const earthUpper = [];
  const earthLower = [];
  const grassTop = [];
  const grassSide = [];

  const uAt = (i) => -HALF_W + (2 * HALF_W * i) / ARC_SEG;

  for (let i = 0; i < ARC_SEG; i++) {
    const u0 = uAt(i), u1 = uAt(i + 1);
    const b0 = vBack(u0), b1 = vBack(u1);
    const f0 = vFront(u0), f1 = vFront(u1);

    // Mặt ruộng phẳng ngang tại y = 0 (pháp tuyến hướng +Y)
    paddyQuads.push([
      [u0, 0, b0], [u0, 0, f0], [u1, 0, b1], [u1, 0, f1],
    ]);

    if (i >= 2 && i <= 4 || i >= 9 && i <= 11) {
      const m0 = vMid(u0) + (i < 6 ? -0.18 : 0.22);
      const m1 = vMid(u1) + (i < 6 ? -0.18 : 0.22);
      shimmerQuads.push([
        [u0, 0.005, m0 - 0.09], [u0, 0.005, m0 + 0.09],
        [u1, 0.005, m1 - 0.09], [u1, 0.005, m1 + 0.09],
      ]);
    }

    // Bờ cỏ viền mép trước dải cong (y = 0 .. 0.07)
    const rIn0 = f0 - 0.05, rIn1 = f1 - 0.05;
    const rOut0 = f0 + 0.17, rOut1 = f1 + 0.17;
    grassTop.push([
      [u0, 0.07, rIn0], [u0, 0.07, rOut0], [u1, 0.07, rIn1], [u1, 0.07, rOut1],
    ]);
    grassSide.push(
      [[u0, -0.01, rIn0], [u1, -0.01, rIn1], [u0, 0.07, rIn0], [u1, 0.07, rIn1]],
      [[u0, 0.07, rOut0], [u0, -0.01, rOut0], [u1, 0.07, rOut1], [u1, -0.01, rOut1]],
    );

    // Thân bờ đất nâu hơi loe xuống chân để bám sườn đồi không hở đáy
    const eTop0 = rOut0, eTop1 = rOut1;
    const eMid0 = rOut0 + 0.08, eMid1 = rOut1 + 0.08;
    const eBot0 = rOut0 + 0.19, eBot1 = rOut1 + 0.19;
    earthUpper.push(
      [[u0, -0.01, eTop0], [u0, -0.45, eMid0], [u1, -0.01, eTop1], [u1, -0.45, eMid1]],
      [[u0, -0.02, b0 - 0.04], [u0, -0.02, eTop0], [u1, -0.02, b1 - 0.04], [u1, -0.02, eTop1]],
    );
    earthLower.push(
      [[u0, -0.45, eMid0], [u0, -1.0, eBot0], [u1, -0.45, eMid1], [u1, -1.0, eBot1]],
      [[u0, -1.0, b0 - 0.08], [u1, -1.0, b1 - 0.08], [u0, -0.02, b0 - 0.04], [u1, -0.02, b1 - 0.04]],
    );
  }

  // Đóng kín hai đầu trái/phải và viền cỏ hai bên
  for (const side of [-1, 1]) {
    const u = side * HALF_W;
    const uIn = u - side * 0.20;
    const b = vBack(u), f = vFront(u) + 0.17;
    const bIn = vBack(uIn), fIn = vFront(uIn) - 0.05;
    if (side < 0) {
      grassTop.push([[u, 0.068, b], [u, 0.068, f], [uIn, 0.068, bIn], [uIn, 0.068, fIn]]);
      grassSide.push([[uIn, 0.068, bIn], [uIn, -0.01, bIn], [uIn, 0.068, fIn], [uIn, -0.01, fIn]]);
      earthUpper.push([[u, 0.068, b - 0.04], [u, -0.45, b - 0.06], [u, 0.068, f], [u, -0.45, f + 0.08]]);
      earthLower.push([[u, -0.45, b - 0.06], [u, -1.0, b - 0.08], [u, -0.45, f + 0.08], [u, -1.0, f + 0.19]]);
    } else {
      grassTop.push([[uIn, 0.068, bIn], [uIn, 0.068, fIn], [u, 0.068, b], [u, 0.068, f]]);
      grassSide.push([[uIn, -0.01, bIn], [uIn, 0.068, bIn], [uIn, -0.01, fIn], [uIn, 0.068, fIn]]);
      earthUpper.push([[u, -0.45, b - 0.06], [u, 0.068, b - 0.04], [u, -0.45, f + 0.08], [u, 0.068, f]]);
      earthLower.push([[u, -1.0, b - 0.08], [u, -0.45, b - 0.06], [u, -1.0, f + 0.19], [u, -0.45, f + 0.08]]);
    }
  }

  const paddySurface = merge([
    part(quadsToGeo(paddyQuads), 0xf0f7ff, { tint: 1 }),
    part(quadsToGeo(shimmerQuads), 0xffffff, { tint: 1 }),
  ]);
  const terraceBank = merge([
    part(quadsToGeo(earthUpper), EARTH),
    part(quadsToGeo(earthLower), EARTH_DARK),
    part(quadsToGeo(grassTop), GRASS_TOP),
    part(quadsToGeo(grassSide), GRASS_RIM),
  ]);
  return { terraceBank, paddySurface };
}

function riceClumpModel() {
  const parts = [
    part(cyl(0.045, 0.03, 0.09, 5), 0xb8cfa8, { y: 0.045, tint: 1 }),
    ...around(6, (a, i) => {
      const r1 = 0.09 + (i % 2) * 0.025, r2 = 0.18 + (i % 3) * 0.02;
      const h1 = 0.23 + (i % 2) * 0.04, h2 = 0.27 + (i % 3) * 0.03;
      return [
        limb([0, 0.02, 0], [r1 * Math.cos(a), h1, r1 * Math.sin(a)], 0.022, 0.014, 0xe8f5e0, { tint: 1 }, 4),
        limb([r1 * Math.cos(a), h1, r1 * Math.sin(a)], [r2 * Math.cos(a + 0.12), h2, r2 * Math.sin(a + 0.12)],
          0.014, 0.005, 0xffffff, { tint: 1 }, 4),
      ];
    }).flat(),
    ...around(3, (a) =>
      part(ball(0.036, 0.7, 1.5, 0.7, 0), 0xfffef0, {
        x: 0.13 * Math.cos(a + 0.4), y: 0.30, z: 0.13 * Math.sin(a + 0.4), tint: 1,
      })),
  ];
  const geo = merge(parts);
  geo.userData.sway = true;
  return geo;
}

function planterModels() {
  const pants = 0x353c4a;
  const planter = merge([
    ...[-0.082, 0.082].flatMap((x) => [
      part(cyl(0.042, 0.036, 0.18, 6), SKIN, { x, y: 0.09 }),
      part(cyl(0.058, 0.048, 0.25, 6), pants, { x, y: 0.295 }),
    ]),
    part(ball(0.125, 1.05, 0.72, 0.88, 0), pants, { y: HIP_Y - 0.01 }),
    // Giỏ mạ nhỏ đeo bên hông
    part(cyl(0.085, 0.062, 0.13, 7), RATTAN, { x: -0.155, y: 0.38, z: -0.04 }),
    part(cone(0.072, 0.11, 6), 0x5fd648, { x: -0.155, y: 0.47, z: -0.04 }),
  ]);

  // Gốc tại khớp hông (y = HIP_Y), cúi lên xuống quanh trục X
  const planterTorso = merge([
    part(cyl(0.118, 0.132, 0.32, 7).scale(1, 1, 0.84), 0xffffff, { y: 0.16, tint: 1 }),
    part(ball(0.105, 0.96, 1.06, 0.96, 0), SKIN, { y: 0.39, z: 0.04 }),
    // Nón lá truyền thống
    part(cone(0.31, 0.18, 12), STRAW, { y: 0.49, z: 0.05, rx: 0.14 }),
    part(cyl(0.312, 0.312, 0.016, 12), RATTAN, { y: 0.405, z: 0.062, rx: 0.14 }),
    // Hai tay vươn xuống cấy khóm mạ non
    limb([-0.115, 0.27, 0.02], [-0.09, 0.10, 0.22], 0.048, 0.038, 0xffffff, { tint: 1 }, 5),
    limb([-0.09, 0.10, 0.22], [-0.05, -0.04, 0.36], 0.036, 0.028, SKIN, {}, 5),
    limb([0.115, 0.27, 0.02], [0.09, 0.08, 0.24], 0.048, 0.038, 0xffffff, { tint: 1 }, 5),
    limb([0.09, 0.08, 0.24], [0.04, -0.06, 0.39], 0.036, 0.028, SKIN, {}, 5),
    part(cone(0.048, 0.13, 5), 0x5ee048, { x: 0.04, y: -0.07, z: 0.41, rx: 0.5 }),
  ]);
  return { planter, planterTorso };
}

function buffaloAndHarrow() {
  const hide = 0x56535e, dark = 0x413e48, horn = 0xe6dcb8;
  const buffalo = merge([
    ...[-0.17, 0.17].flatMap((x) =>
      [-0.34, 0.33].flatMap((z) => [
        part(cyl(0.074, 0.056, 0.48, 6), hide, { x, y: 0.24, z }),
        part(cyl(0.058, 0.066, 0.06, 6), dark, { x, y: 0.03, z }),
      ]),
    ),
    part(ball(0.41, 0.92, 0.86, 1.38), hide, { y: 0.60 }),
    part(ball(0.32, 0.88, 0.86, 0.92), 0x5e5b67, { y: 0.65, z: 0.34 }),
    limb([0, 0.64, 0.38], [0, 0.63, 0.68], 0.21, 0.15, hide),
    part(ball(0.18, 0.95, 0.90, 1.15), dark, { y: 0.62, z: 0.74 }),
    part(ball(0.12, 1.08, 0.74, 0.95, 0), 0x9b9094, { y: 0.56, z: 0.90 }),
    limb([0, 0.63, -0.53], [0, 0.30, -0.66], 0.038, 0.018, dark),
    // Ách gỗ trên vai trâu
    part(box(0.68, 0.075, 0.085), 0xd89d56, { y: 0.84, z: 0.42 }),
    ...[-1, 1].flatMap((s) => [
      limb([s * 0.12, 0.70, 0.72], [s * 0.34, 0.76, 0.66], 0.056, 0.040, horn),
      limb([s * 0.34, 0.76, 0.66], [s * 0.40, 0.88, 0.49], 0.040, 0.012, 0xf7efd2),
      part(ball(0.075, 1.1, 0.45, 0.55, 0), hide, { x: s * 0.20, y: 0.64, z: 0.69 }),
      part(ball(0.024, 1, 1, 1, 0), 0x232026, { x: s * 0.14, y: 0.66, z: 0.80 }),
    ]),
  ]);

  const harrowParts = [
    part(box(0.88, 0.075, 0.095), WOOD, { y: 0.14 }),
    part(box(0.64, 0.06, 0.065), WOOD, { y: 0.48, z: -0.04 }),
    ...[-0.28, 0.28].map((x) => limb([x, 0.14, 0], [x * 0.9, 0.50, -0.04], 0.036, 0.032, WOOD)),
    // Răng bừa cắm xuống mặt bùn nước ở y = 0
    ...[-3, -2, -1, 0, 1, 2, 3].map((i) =>
      part(cyl(0.018, 0.010, 0.14, 4), 0x606875, { x: i * 0.12, y: 0.07 }),
    ),
    // Gợn bọt nước trắng sau răng bừa
    part(box(0.84, 0.016, 0.15), 0xe4f7ff, { y: 0.012, z: -0.10 }),
    // Hai càng dây kéo nối lên ách trâu phía trước (+Z)
    ...[-1, 1].map((s) =>
      limb([s * 0.30, 0.16, 0.04], [s * 0.26, 0.76, 0.92], 0.022, 0.018, RATTAN),
    ),
  ];
  return { buffalo, harrow: merge(harrowParts) };
}

function waterModels() {
  const inlet = [0, -0.01, -0.32], mouth = [0, -0.10, 0.44];
  const along = (t) => inlet.map((v, i) => v + (mouth[i] - v) * t);
  const bambooPipe = merge([
    limb(inlet, mouth, 0.078, 0.074, BAMBOO, {}, 8),
    ...[0.2, 0.55, 0.9].map((t) =>
      limb(along(t - 0.02), along(t), 0.088, 0.088, BAMBOO_NODE, {}, 8),
    ),
    limb(mouth, along(1.01), 0.055, 0.055, 0x495628, {}, 8),
    ...[-0.09, 0.09].map((x) => limb([x, -0.32, 0.12], [x * 0.5, -0.05, 0.16], 0.034, 0.030, WOOD)),
  ]);

  // Gốc tại mặt nước bậc dưới (y = 0), đỉnh tại miệng ống tre (y = 1), co giãn theo độ chênh bậc (sy)
  const waterJet = merge([
    limb([0, 0.99, -0.10], [0, 0.54, -0.03], 0.046, 0.038, 0x9cf0ff, { glow: 0.14 }, 7),
    limb([0, 0.54, -0.03], [0, 0.02, 0], 0.038, 0.030, 0xdffbff, { glow: 0.16 }, 7),
    part(new THREE.TorusGeometry(0.12, 0.016, 4, 12).rotateX(-Math.PI / 2), 0xecfcff, { y: 0.016 }),
    part(cyl(0.07, 0.07, 0.018, 10), 0xffffff, { y: 0.009 }),
  ]);
  return { bambooPipe, waterJet };
}

function hutAndScarecrow() {
  const hut = [];
  for (const x of [-0.72, 0.72]) {
    for (const z of [-0.56, 0.56]) {
      hut.push(part(cyl(0.055, 0.068, 1.48, 7), BAMBOO, { x, y: 0.74, z }));
      for (const y of [0.56, 1.38]) hut.push(part(cyl(0.074, 0.074, 0.04, 7), RATTAN, { x, y, z }));
    }
  }
  // Sàn tre trên cọc và lan can ba phía
  for (let i = -3; i <= 3; i++) {
    hut.push(part(box(1.54, 0.055, 0.16), RATTAN, { y: 0.56, z: i * 0.18 }));
  }
  hut.push(
    limb([-0.72, 0.88, -0.56], [0.72, 0.88, -0.56], 0.036, 0.036, BAMBOO),
    limb([-0.72, 0.88, -0.56], [-0.72, 0.88, 0.56], 0.036, 0.036, BAMBOO),
    limb([0.72, 0.88, -0.56], [0.72, 0.88, 0.56], 0.036, 0.036, BAMBOO),
  );
  // Thang tre nhỏ phía trước (+Z) chạm đúng mặt bậc y = 0
  for (const x of [-0.18, 0.18]) hut.push(limb([x, 0.014, 0.86], [x, 0.58, 0.62], 0.03, 0.026, BAMBOO));
  for (const t of [0.25, 0.55, 0.85]) {
    hut.push(part(box(0.38, 0.034, 0.05), RATTAN, { y: t * 0.58, z: 0.86 - t * 0.24 }));
  }
  // Mái rạ 2 tầng màu rơm vàng tươi
  for (const side of [-1, 1]) {
    for (let i = -4; i <= 4; i++) {
      hut.push(part(box(0.24, 0.085, 1.08), i % 2 ? THATCH_A : THATCH_B, {
        x: i * 0.215, y: 1.66, z: side * 0.42, rx: side * 0.58,
      }));
    }
  }
  hut.push(
    part(cone(0.92, 0.36, 4).rotateY(Math.PI / 4).scale(1.18, 1, 0.88), STRAW, { y: 1.90 }),
    limb([-1.04, 1.97, 0], [1.04, 1.97, 0], 0.058, 0.058, BAMBOO_NODE),
  );

  const scarecrow = merge([
    part(cyl(0.036, 0.046, 1.38, 6), BAMBOO, { y: 0.69 }),
    limb([-0.54, 1.04, 0], [0.54, 1.04, 0], 0.030, 0.030, BAMBOO),
    part(cone(0.24, 0.38, 7), THATCH_A, { y: 0.58 }),
    part(cyl(0.14, 0.18, 0.42, 7), 0x4b87ba, { y: 0.88 }),
    part(box(0.72, 0.14, 0.13), 0xd16349, { y: 1.03 }),
    ...[-0.54, 0.54].map((x) => part(cone(0.075, 0.18, 5).rotateZ(Math.sign(x) * 1.4), STRAW, { x, y: 1.02 })),
    part(ball(0.115, 1, 1.06, 1, 0), 0xf2d99b, { y: 1.21 }),
    part(cone(0.29, 0.17, 10).rotateZ(0.12), STRAW, { y: 1.34, rx: -0.1 }),
  ]);

  // Dải vải buộc đầu tay bù nhìn: vẽ hai mặt để nhìn từ mọi phía
  const cloth = new THREE.PlaneGeometry(0.15, 0.48, 2, 4).translate(0, -0.24, 0);
  const pos = cloth.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setXYZ(i, x - y * 0.18, y, -y * (0.38 + 0.16 * Math.sin(8 * y)));
  }
  const back = cloth.clone();
  const idx = back.index.array;
  for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  const scarecrowCloth = merge([
    part(cloth, 0xf24b4b, { tint: 1 }),
    part(back, 0xd83b3b, { tint: 1 }),
  ]);

  return { watchHut: merge(hut), scarecrow, scarecrowCloth };
}

function egretModels() {
  const egretStanding = merge([
    ...[-0.042, 0.042].map((x) => part(cyl(0.014, 0.017, 0.34, 5), BEAK, { x, y: 0.17 })),
    part(ball(0.13, 0.74, 0.78, 1.32), WHITE, { y: 0.38, rx: -0.15 }),
    part(cone(0.08, 0.22, 5).rotateX(-1.35), WHITE, { y: 0.35, z: -0.16 }),
    limb([0, 0.42, 0.10], [0, 0.56, 0.06], 0.034, 0.026, WHITE, {}, 5),
    limb([0, 0.56, 0.06], [0, 0.67, 0.13], 0.026, 0.022, WHITE, {}, 5),
    part(ball(0.048, 0.88, 0.92, 1.15, 0), WHITE, { y: 0.69, z: 0.15 }),
    part(cone(0.020, 0.16, 4).rotateX(Math.PI / 2 + 0.18), BEAK, { y: 0.68, z: 0.25 }),
  ]);

  const egretFlying = merge([
    part(ball(0.125, 0.72, 0.68, 1.48), WHITE, {}),
    limb([0, 0.02, 0.15], [0, 0.07, 0.31], 0.032, 0.024, WHITE, {}, 5),
    part(ball(0.046, 0.88, 0.88, 1.15, 0), WHITE, { y: 0.08, z: 0.34 }),
    part(cone(0.018, 0.15, 4).rotateX(Math.PI / 2), BEAK, { y: 0.08, z: 0.45 }),
    ...[-0.035, 0.035].map((x) => limb([x, -0.03, -0.14], [x, -0.06, -0.40], 0.014, 0.011, BEAK, {}, 4)),
    ...[-1, 1].flatMap((s) => [
      part(box(0.32, 0.024, 0.19).rotateZ(s * 0.16), WHITE, { x: s * 0.19, y: 0.03, z: 0.01 }),
      part(box(0.28, 0.018, 0.14).rotateZ(s * -0.12).rotateY(s * -0.16), 0xeef3f8,
        { x: s * 0.46, y: 0.04, z: -0.03 }),
      part(cone(0.055, 0.14, 4).rotateZ(s * -Math.PI / 2), 0x525d6b, { x: s * 0.63, y: 0.02, z: -0.06 }),
    ]),
  ]);

  return { egretStanding, egretFlying };
}

export function terraceModels() {
  return {
    ...terraceGeometries(),
    riceClump: riceClumpModel(),
    ...planterModels(),
    ...buffaloAndHarrow(),
    ...waterModels(),
    ...hutAndScarecrow(),
    ...egretModels(),
  };
}

function gradient(x, z, land) {
  return [
    (land.heightAt(x + 1, z) - land.heightAt(x - 1, z)) / 2,
    (land.heightAt(x, z + 1) - land.heightAt(x, z - 1)) / 2,
  ];
}

function warmHillside(x, z, h, land) {
  if (!Number.isFinite(h) || h < 0.8 || h > 45) return false;
  const m = land.masksAt(x, z);
  return !(
    (m.cold ?? 0) > 0.35 ||
    (m.desert ?? 0) > 0.25 ||
    (m.forest ?? 0) > 0.40 ||
    (m.road ?? 0) > 0.15 ||
    (m.river ?? 0) > 0.12 ||
    (m.flat ?? 0) > 0.45
  );
}

const buffaloTrack = (theta) => {
  const u = 1.55 * Math.sin(theta);
  return [u, vMid(u) + 0.13 * Math.cos(theta)];
};

function trailAngle(theta, gap) {
  const [ub, vb] = buffaloTrack(theta);
  let hi = theta, lo = theta - 0.08;
  while (lo > theta - Math.PI) {
    const [uh, vh] = buffaloTrack(lo);
    if (Math.hypot(ub - uh, vb - vh) >= gap) break;
    hi = lo;
    lo -= 0.08;
  }
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) * 0.5;
    const [uh, vh] = buffaloTrack(mid);
    if (Math.hypot(ub - uh, vb - vh) > gap) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

export function planTerraceCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x7e44ac ^ (ctx.seed ?? 0));
  if (rnd() >= 1 / 6) return [];

  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  const cellRadius = CELL * Math.SQRT1_2;
  const clearings = (ctx.clearings ?? []).filter(
    (c) => Math.hypot(c.x - mx, c.z - mz) <= MAX_VILLAGE + cellRadius + (c.r ?? 0),
  );
  // Chỉ dựng ruộng bậc thang ở làng có nghề 'terraces'
  const terraceVillages = clearings.filter((c) => isVillage(c) && hasRole(c, 'terraces'));
  if (!terraceVillages.length) return [];
  const sites = (ctx.sites ?? []).filter(
    (s) => Math.hypot(s.wx - mx, s.wz - mz) <= (s.radius ?? 0) + cellRadius,
  );

  function inVillageBand(x, z, r = 0) {
    if (x < cx * CELL + r + 0.4 || x >= (cx + 1) * CELL - r - 0.4 ||
        z < cz * CELL + r + 0.4 || z >= (cz + 1) * CELL - r - 0.4) return false;
    for (const c of clearings) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < Math.max(MIN_VILLAGE, (c.r ?? 0) + r) || inField(c, x, z, r)) return false;
    }
    let nearest = Infinity;
    for (const c of terraceVillages) {
      nearest = Math.min(nearest, Math.hypot(x - c.x, z - c.z));
    }
    if (nearest + r > MAX_VILLAGE) return false;
    return !sites.some((s) => Math.hypot(x - s.wx, z - s.wz) <= (s.radius ?? 0) + r);
  }

  const count = 4 + Math.floor(rnd() * 5); // 4..8 bậc ruộng
  const season = SEASONS[Math.floor(rnd() * SEASONS.length)];
  const nPlanters = 2 + Math.floor(rnd() * 3); // 2..4 người cấy
  const nStandingEgrets = 1 + Math.floor(rnd() * 2);
  const nFlyingEgrets = 1 + Math.floor(rnd() * 2);
  const clothColor = [0xf24b4b, 0xff7b47, 0xf5b83d][Math.floor(rnd() * 3)];

  function tryBuild(ax, az) {
    if (!inVillageBand(ax, az, 5.5)) return null;
    // Ruộng bậc thang leo sườn dốc phía sau làng (theo hướng c.hill.a nếu có)
    let nearV = null, nearD = Infinity;
    for (const c of terraceVillages) {
      const d = Math.hypot(ax - c.x, az - c.z);
      if (d < nearD) { nearD = d; nearV = c; }
    }
    if (nearV?.hill) {
      const dot = (ax - nearV.x) * Math.cos(nearV.hill.a) + (az - nearV.z) * Math.sin(nearV.hill.a);
      if (dot <= 0) return null;
    }
    const hCenter = land.heightAt(ax, az);
    if (!warmHillside(ax, az, hCenter, land)) return null;
    const [gx0, gz0] = gradient(ax, az, land);
    const grade0 = Math.hypot(gx0, gz0);
    if (grade0 < MIN_GRADE || grade0 > MAX_GRADE) return null;

    // Lần theo hướng dốc từ bậc cao nhất (i = 0) xuống bậc thấp nhất (i = count - 1)
    let yaw0 = Math.atan2(-gx0, -gz0);
    const halfSpan = ((count - 1) * STEP) / 2;
    let curX = ax - Math.sin(yaw0) * halfSpan;
    let curZ = az - Math.cos(yaw0) * halfSpan;

    const steps = [];
    for (let i = 0; i < count; i++) {
      const sx = curX, sz = curZ;
      const h = land.heightAt(sx, sz);
      if (!warmHillside(sx, sz, h, land)) return null;
      const [gx, gz] = gradient(sx, sz, land);
      const grade = Math.hypot(gx, gz);
      if (grade < MIN_GRADE || grade > MAX_GRADE) return null;
      const yaw = Math.atan2(-gx, -gz);
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const toWorld = (u, v) => ({ x: sx + cs * u + sn * v, z: sz - sn * u + cs * v });

      const s = 0.96 + ((i * 7 + count) % 3) * 0.02;
      if (!inVillageBand(sx, sz, (HALF_W + 0.4) * s)) return null;

      let lo = h, hiExposed = h;
      const backCheck = i === 0 ? -1.02 : -0.82;
      for (const uFrac of [-1, -0.5, 0, 0.5, 1]) {
        const u = uFrac * HALF_W;
        const hMid = land.heightAt(toWorld(u, vMid(u) * s).x, toWorld(u, vMid(u) * s).z);
        // Đường đồng mức không lệch quá nhiều dọc theo bậc ruộng
        if (Math.abs(hMid - h) > 0.42) return null;
        for (const vLocal of [vMid(u) + backCheck, vMid(u), vFront(u) + 0.24]) {
          const p = toWorld(u * s, vLocal * s);
          const ph = land.heightAt(p.x, p.z);
          if (!warmHillside(p.x, p.z, ph, land) || !inVillageBand(p.x, p.z, 0.2)) return null;
          lo = Math.min(lo, ph);
          if (vLocal >= vMid(u) + backCheck) hiExposed = Math.max(hiExposed, ph);
        }
      }

      for (const [dx, dz] of RING8) {
        const px = sx + dx * 2.2, pz = sz + dz * 2.2, ph = land.heightAt(px, pz);
        if (Math.abs(ph - h) > 2.2 * (MAX_GRADE + 0.08)) return null;
      }

      if (i > 0 && !(h < steps[i - 1].h - 0.08)) return null;

      steps.push({ x: sx, z: sz, h, lo, hi: hiExposed, yaw, cs, sn, s, toWorld });
      curX = sx + sn * STEP;
      curZ = sz + cs * STEP;
    }

    // Đặt cao độ mặt ruộng bám sát địa hình và giảm nghiêm ngặt từ bậc trên xuống bậc dưới
    for (let i = 0; i < count; i++) {
      const target = steps[i].hi + 0.035;
      if (i > 0 && !(target < steps[i - 1].y - 0.07)) return null;
      steps[i].y = target;
    }

    const items = [];
    const occupied = [];
    const reserve = (step, x, z, r) => {
      occupied.push({ step, x, z, r });
    };
    const clearAt = (step, x, z, r) =>
      occupied.every((o) => o.step !== step || Math.hypot(x - o.x, z - o.z) >= o.r + r);

    // 1. Bậc ruộng: bờ đất nâu viền cỏ + mặt ruộng theo mùa
    for (const [i, st] of steps.entries()) {
      const bankDepth = Math.max(0.28, st.y - st.lo + 0.14);
      items.push(
        { type: 'terraceBank', x: st.x, y: st.y, z: st.z, yaw: st.yaw, s: st.s, sy: bankDepth / st.s, step: i },
        { type: 'paddySurface', x: st.x, y: st.y, z: st.z, yaw: st.yaw, s: st.s, color: season.paddy, step: i },
      );
    }

    // 2. Chòi canh tre mái rạ trên bậc cao nhất (i = 0)
    {
      const top = steps[0];
      const u = -2.85 * top.s, v = (vMid(-2.85) - 0.04) * top.s;
      const p = top.toWorld(u, v);
      items.push({ type: 'watchHut', x: p.x, y: top.y, z: p.z, yaw: top.yaw, s: 0.95 });
      reserve(0, p.x, p.z, 1.18);
    }

    // 3. Con trâu kéo bừa đi chậm qua lại trên bậc thứ hai (i = 1)
    {
      const plowStep = steps[1];
      const uB = BUFFALO_U0 * plowStep.s, vB = vMid(BUFFALO_U0) * plowStep.s;
      const uH = uB - HARROW_GAP * plowStep.s * sizeOf('buffalo');
      const pB = plowStep.toWorld(uB, vB);
      const pH = plowStep.toWorld(uH, vB);
      const plowYaw = plowStep.yaw + Math.PI / 2;
      items.push(
        { type: 'buffalo', x: pB.x, y: plowStep.y, z: pB.z, yaw: plowYaw, s: plowStep.s, step: 1 },
        { type: 'harrow', x: pH.x, y: plowStep.y, z: pH.z, yaw: plowYaw, s: plowStep.s, step: 1 },
      );
      for (const u of [-2.0, -1.0, 0, 1.0, 2.0]) {
        const lane = plowStep.toWorld(u * plowStep.s, vMid(u) * plowStep.s);
        reserve(1, lane.x, lane.z, 0.90);
      }
    }

    // 4. Bù nhìn có dải vải bay trên bậc 2
    {
      const st = steps[2];
      const u = 3.10 * st.s, v = vMid(3.10) * st.s;
      const p = st.toWorld(u, v);
      const scYaw = st.yaw + 0.18;
      const scScale = 0.96;
      items.push({ type: 'scarecrow', x: p.x, y: st.y, z: p.z, yaw: scYaw, s: scScale, step: 2 });
      const c = Math.cos(scYaw), s = Math.sin(scYaw);
      items.push({
        type: 'scarecrowCloth',
        x: p.x + (c * CLOTH_ANCHOR[0] + s * CLOTH_ANCHOR[2]) * scScale,
        y: st.y + CLOTH_ANCHOR[1] * scScale,
        z: p.z + (-s * CLOTH_ANCHOR[0] + c * CLOTH_ANCHOR[2]) * scScale,
        yaw: scYaw,
        s: scScale,
        color: clothColor,
      });
      reserve(2, p.x, p.z, 0.72);
    }

    // 5. Ống tre dẫn nước chảy từ bậc trên xuống bậc dưới + tia nước nhỏ
    for (let i = 0; i < count - 1; i++) {
      const upper = steps[i], lower = steps[i + 1];
      const uRaw = i % 2 === 0 ? 2.45 : -2.45;
      const pPipe = upper.toWorld(uRaw * upper.s, vFront(uRaw) * upper.s);
      const pipeScale = 0.95;
      items.push({ type: 'bambooPipe', x: pPipe.x, y: upper.y, z: pPipe.z, yaw: upper.yaw, s: pipeScale });

      const pipeSize = pipeScale * sizeOf('bambooPipe');
      const mouth = upper.toWorld(uRaw * upper.s, vFront(uRaw) * upper.s + 0.44 * pipeSize);
      const mouthY = upper.y - 0.10 * pipeSize;
      const drop = Math.max(0.08, mouthY - lower.y);
      items.push({
        type: 'waterJet',
        x: mouth.x,
        y: lower.y,
        z: mouth.z,
        yaw: upper.yaw,
        s: pipeScale,
        sy: drop / pipeScale,
      });
      reserve(i, pPipe.x, pPipe.z, 0.48);
      reserve(i + 1, mouth.x, mouth.z, 0.45);
    }

    // 6. 2-4 người cấy đội nón lá cúi lom khom trên mặt ruộng
    const planterSlots = [
      [2, -1.85, -0.10],
      [Math.min(3, count - 1), 0.75, 0.12],
      [2, 0.35, -0.14],
      [Math.min(4, count - 1), -1.25, 0.10],
    ];
    const firstShirt = Math.floor(rnd() * SHIRTS.length);
    for (let k = 0; k < nPlanters; k++) {
      const [stepIdx, uRaw, dv] = planterSlots[k];
      const st = steps[stepIdx];
      const p = st.toWorld(uRaw * st.s, (vMid(uRaw) + dv) * st.s);
      const pYaw = st.yaw + Math.PI + (rnd() - 0.5) * 0.45;
      const ps = 0.94 + rnd() * 0.10;
      const shirt = SHIRTS[(firstShirt + k) % SHIRTS.length];
      items.push(
        { type: 'planter', x: p.x, y: st.y, z: p.z, yaw: pYaw, s: ps, step: stepIdx },
        { type: 'planterTorso', x: p.x, y: st.y + HIP_Y * ps, z: p.z, yaw: pYaw, s: ps, color: shirt, step: stepIdx },
      );
      reserve(stepIdx, p.x, p.z, 0.62);
    }

    // 7. Cò trắng đứng trên mặt ruộng và bay lượn chậm quanh ruộng
    const standingSlots = [
      [1, 3.35, 0.08],
      [count - 1, -3.20, -0.06],
    ];
    for (let k = 0; k < nStandingEgrets; k++) {
      const [stepIdx, uRaw, dv] = standingSlots[k];
      const st = steps[stepIdx];
      const p = st.toWorld(uRaw * st.s, (vMid(uRaw) + dv) * st.s);
      items.push({
        type: 'egretStanding',
        x: p.x,
        y: st.y,
        z: p.z,
        yaw: st.yaw + (rnd() - 0.5) * 2.2,
        s: 0.92 + rnd() * 0.14,
        step: stepIdx,
      });
      reserve(stepIdx, p.x, p.z, 0.46);
    }

    const midStep = steps[Math.floor(count / 2)];
    for (let k = 0; k < nFlyingEgrets; k++) {
      const a = k * Math.PI + rnd() * 0.8;
      // Đặt tại mép quỹ đạo bán kính EGRET_ORBIT quanh tâm ruộng, hướng tiếp tuyến (+Z cục bộ)
      const fx = midStep.x + EGRET_ORBIT * Math.cos(a);
      const fz = midStep.z + EGRET_ORBIT * Math.sin(a);
      if (!inVillageBand(fx, fz, 0.5)) return null;
      items.push({
        type: 'egretFlying',
        x: fx,
        y: steps[0].y + 2.75 + k * 0.85,
        z: fz,
        yaw: Math.atan2(-Math.sin(a), Math.cos(a)),
        s: 0.94 + rnd() * 0.14,
      });
    }

    // 8. Hàng khóm lúa nhỏ chạy cong theo bậc ruộng (trừ bậc trâu đang bừa i = 1)
    for (let i = 0; i < count; i++) {
      if (i === 1) continue;
      const st = steps[i];
      for (const dv of [-0.34, 0.28]) {
        for (let uRaw = -3.30; uRaw <= 3.31; uRaw += 0.825) {
          const p = st.toWorld(uRaw * st.s, (vMid(uRaw) + dv) * st.s);
          if (!clearAt(i, p.x, p.z, 0.22)) continue;
          items.push({
            type: 'riceClump',
            x: p.x,
            y: st.y,
            z: p.z,
            yaw: st.yaw + ((uRaw * 3.1 + dv) % 1) * 0.5,
            s: season.riceScale * (0.92 + ((Math.abs(uRaw * 7 + i)) % 3) * 0.05),
            color: season.rice,
            step: i,
          });
        }
      }
    }

    return items;
  }

  // Thử điểm gốc gần tâm ô trước, rồi 4 góc phần tư nếu ô nằm sát rìa vùng 60-200 của làng
  const candidates = [
    [mx + (rnd() - 0.5) * 5, mz + (rnd() - 0.5) * 5],
  ];
  const q0 = Math.floor(rnd() * 4);
  for (let i = 0; i < 4; i++) {
    const q = (q0 + i) % 4;
    candidates.push([
      mx + (q % 2 ? 1 : -1) * (3 + rnd() * 4.5),
      mz + (q >= 2 ? 1 : -1) * (3 + rnd() * 4.5),
    ]);
  }
  for (const [ax, az] of candidates) {
    const items = tryBuild(ax, az);
    if (items) return items;
  }
  return [];
}

const ANIMATED = ['riceClump', 'planterTorso', 'waterJet', 'scarecrowCloth', 'egretFlying', 'buffalo', 'harrow'];
const THETA0 = Math.asin(BUFFALO_U0 / 1.55);

export class Terraces extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({
      name: 'Terraces',
      geos: terraceModels(),
      blend,
      swap: Object.fromEntries(Object.keys(CAPS).map((t) => [t, t])),
      cell: CELL,
      caps: CAPS, moving: ANIMATED,
      range: 84,
      fade: 60,
      sway: 0.65,
    });
    this.ctx = settlements;
    this.motion = new THREE.Matrix4();
  }

  plan(cx, cz) {
    return planTerraceCell(cx, cz, this.ctx);
  }

  update(camera, time = performance.now() / 1000) {
    super.update(camera, time);
    if (!this.group.visible) return;

    const motion = this.motion;
    for (const type of ANIMATED) {
      const mesh = this.meshes[type];
      if (!mesh?.count) continue;
      let index = 0;
      for (const key of this.wanted) {
        const cell = this.cache.get(key);
        const batch = cell?.[type];
        if (!batch) continue;
        for (let j = 0; j < batch.n && index < mesh.count; j++, index++) {
          const m = this._m.fromArray(batch.mats, j * 16);
          const px = m.elements[12], py = m.elements[13], pz = m.elements[14];
          const phase = px * 0.73 + pz * 1.19;

          if (type === 'riceClump') {
            motion.makeRotationZ(0.11 * Math.sin(2.1 * time + phase));
            mesh.setMatrixAt(index, m.multiply(motion));
          } else if (type === 'planterTorso') {
            motion.makeRotationX(0.48 + 0.33 * Math.sin(2.25 * time + phase));
            mesh.setMatrixAt(index, m.multiply(motion));
          } else if (type === 'waterJet') {
            const sx = 0.82 + 0.25 * Math.sin(11.5 * time + phase);
            const sz = 0.82 + 0.25 * Math.cos(13.3 * time + phase);
            motion.makeScale(sx, 1, sz);
            mesh.setMatrixAt(index, m.multiply(motion));
          } else if (type === 'scarecrowCloth') {
            motion.makeRotationX(-0.34 + 0.34 * Math.sin(3.9 * time + phase) + 0.14 * Math.sin(7.3 * time + phase * 2));
            mesh.setMatrixAt(index, m.multiply(motion));
          } else if (type === 'egretFlying') {
            const omega = 0.38;
            const theta = omega * time;
            const lx = -EGRET_ORBIT + EGRET_ORBIT * Math.cos(theta);
            const ly = 0.22 * Math.sin(1.85 * time + phase);
            const lz = EGRET_ORBIT * Math.sin(theta);
            this._e.set(0.05 * Math.cos(1.85 * time + phase), -theta, 0.16);
            motion.compose(this._v.set(lx, ly, lz).divideScalar(this.sizes[type]), this._q.setFromEuler(this._e), this._s.set(1, 1, 1));
            mesh.setMatrixAt(index, m.multiply(motion));
          } else {
            // Trâu và bừa đi chậm qua lại dọc đường cong bậc ruộng thứ hai ở đúng độ cao mặt ruộng py
            const root = cell.buffalo.mats;
            const restYaw = Math.atan2(root[8], root[10]);
            const stepYaw = restYaw - Math.PI / 2;
            const cs = Math.cos(stepYaw), sn = Math.sin(stepYaw);
            const s = m.elements[5];
            // Quỹ đạo nằm trên mặt ruộng; chỉ khoảng cách từ bừa đến trâu co theo ách.
            const fieldScale = root[5] / this.sizes.buffalo;
            const gap = HARROW_GAP * this.sizes.buffalo;
            const u0 = BUFFALO_U0 * fieldScale;
            const v0 = vMid(BUFFALO_U0) * fieldScale;
            const tx = root[12] - (cs * u0 + sn * v0);
            const tz = root[14] - (-sn * u0 + cs * v0);
            const stepPhase = tx * 0.41 + tz * 0.67;
            const theta = THETA0 + stepPhase + 0.34 * time;
            const [ub, vb] = buffaloTrack(theta);
            let u, v, heading, bob = 0;
            if (type === 'buffalo') {
              u = ub * fieldScale;
              v = vb * fieldScale;
              const [ub2, vb2] = buffaloTrack(theta + 0.02);
              const du = ub2 - ub, dv = vb2 - vb;
              heading = Math.atan2(cs * du + sn * dv, -sn * du + cs * dv);
              bob = 0.018 * Math.abs(Math.sin(4.2 * time + stepPhase));
            } else {
              const thetaH = trailAngle(theta, gap);
              const [uh, vh] = buffaloTrack(thetaH);
              u = uh * fieldScale;
              v = vh * fieldScale;
              const du = ub - uh, dv = vb - vh;
              heading = Math.atan2(cs * du + sn * dv, -sn * du + cs * dv);
            }
            this._v.set(tx + cs * u + sn * v, py + bob, tz - sn * u + cs * v);
            this._q.setFromEuler(this._e.set(0, heading, 0));
            mesh.setMatrixAt(index, m.compose(this._v, this._q, this._s.setScalar(s)));
          }
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
