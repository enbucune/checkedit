// Cánh đồng hướng dương anime low-poly trên đất thoải ấm gần làng (cách làng 30-150 đơn vị):
// thửa hình chữ nhật xoay ngẫu nhiên với 80-160 cây xếp hàng thẳng có lối đi giữa, xen vài bông nhỏ và nụ xanh,
// hoa xoay mặt theo hướng mặt trời (sáng đông, chiều tây, đêm cúi gục) và đung đưa nhẹ theo gió,
// ong bướm bay lượn, cô gái đội mũ rơm vành rộng xách giỏ hoa đi dọc lối, ghế gỗ, hàng rào thấp, bù nhìn nhỏ và giỏ hạt.
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, RING8, TAU } from './scatter.js';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { farmAt, heightAt, masksAt, mulberry, world } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt, farmAt };

const perField = {
  sunflowerStalk: 160,
  sunflowerHead: 140,
  sunflowerSmall: 20,
  sunflowerBud: 16,
  bee: 6,
  butterfly: 6,
  sunHatGirl: 1,
  woodenBench: 1,
  fencePost: 30,
  woodenFence: 28,
  scarecrow: 1,
  seedBasket: 4,
};
export const CAPS = Object.fromEntries(
  Object.entries(perField).map(([type, count]) => [type, 16 * count]),
);

const MIN_VILLAGE = 30;
const MAX_VILLAGE = 150;
const MAX_GRADE = 0.24;
const FIT = 0.09;

const STALK_TOP = 1.44;
const PATH_HALF = 0.78;
const ROW_GAP = 0.56;
const PLANT_GAP = 0.50;
const FENCE_BASE_LEN = 1.30;
const GIRL_OMEGA = 0.54;
const GOLDEN_ANGLE = 2.399963229728653;

const UP = new THREE.Vector3(0, 1, 0);

// Bảng màu anime low-poly tươi sáng
const STEM_GREEN = 0x4ca838;
const STEM_LIGHT = 0x66c449;
const LEAF_GREEN = 0x429e34;
const LEAF_BRIGHT = 0x5cb844;
const CALYX_GREEN = 0x3b8c2e;

const PETAL_GOLD = 0xffcf18;
const PETAL_BRIGHT = 0xffe036;
const PETAL_WARM = 0xffad0a;
const PETAL_SMALL = 0xffdc3c;
const POLLEN_RING = 0xc46414;
const DISK_BROWN = 0x472615;
const SEED_DARK = 0x261309;
const SEED_STRIPE = 0x6e4226;
const SEED_PALE = 0xcbb693;

const WOOD = 0x8d5837;
const WOOD_LIGHT = 0xc78b52;
const WOOD_CAP = 0xa96f44;
const RATTAN = 0xdfa85a;
const STRAW = 0xf4d36e;
const STRAW_DARK = 0xdfb74c;
const BURLAP = 0xe3bf8c;
const RIBBON_RED = 0xe84a42;

const SKIN = 0xf1b287;
const HAIR = 0x382622;
const CREAM = 0xfaf5ea;
const DRESS_PALETTE = [0x66b8f0, 0xff8a7a, 0xffd166, 0x76d49e];
const BUTTERFLY_PALETTE = [0xff6fae, 0x52c8ff, 0xff9f38, 0xc07cff, 0x6ae8b0, 0xffe055];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

// Hình lá to hình tim có khe cuống rõ, gân giữa gấp chữ V nhẹ và đầu lá nhọn uốn rủ mềm
function heartLeafGeo(width = 0.25, length = 0.31, arch = 0.065) {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.04 * length);
  shape.bezierCurveTo(-hw * 0.48, -0.26 * length, -hw * 1.18, 0.10 * length, -hw * 0.92, 0.46 * length);
  shape.bezierCurveTo(-hw * 0.68, 0.76 * length, -hw * 0.20, 0.90 * length, 0, length);
  shape.bezierCurveTo(hw * 0.20, 0.90 * length, hw * 0.68, 0.76 * length, hw * 0.92, 0.46 * length);
  shape.bezierCurveTo(hw * 1.18, 0.10 * length, hw * 0.48, -0.26 * length, 0, 0.04 * length);

  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.013, bevelEnabled: false, curveSegments: 3 });
  g.rotateX(Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = Math.max(0, z / length);
    const fold = Math.abs(x / hw) * 0.022;
    const droop = -arch * t * t + 0.024 * Math.sin(t * Math.PI);
    pos.setY(i, y + droop + fold);
  }
  return g;
}

function petalBlade(w, len, thick, zOff, tiltX) {
  return new THREE.OctahedronGeometry(1, 0)
    .scale(w, len * 0.5, thick)
    .translate(0, len * 0.5, 0)
    .rotateX(tiltX)
    .translate(0, 0, zOff);
}

function buildFlowerHead({
  outerCount,
  innerCount,
  coreCount,
  diskR,
  petalLen,
  petalW,
  outerCol,
  midCol,
  innerCol,
  seedCount,
}) {
  const parts = [
    // Cổ cuống và đài hoa xanh nhiều lá bắc phía sau đĩa hoa (mặt hoa hướng về +Z)
    part(cyl(0.032, 0.036, 0.06, 6).rotateX(Math.PI / 2), STEM_GREEN, { z: 0.01 }),
    part(cyl(diskR * 1.04, diskR * 0.42, 0.052, 10).rotateX(Math.PI / 2), CALYX_GREEN, { z: 0.038 }),
  ];

  // Lá bắc xanh nhọn ôm mặt sau bông
  const bractCount = Math.max(8, Math.round(outerCount * 0.7));
  for (let i = 0; i < bractCount; i++) {
    const a = (i / bractCount) * TAU;
    const g = petalBlade(petalW * 0.72, petalLen * 0.62, 0.010, 0.042, -0.22)
      .translate(0, diskR * 0.74, 0)
      .rotateZ(a);
    parts.push(part(g, i % 2 ? CALYX_GREEN : LEAF_GREEN));
  }

  // Lớp cánh ngoài vàng tươi
  for (let i = 0; i < outerCount; i++) {
    const a = (i / outerCount) * TAU;
    const g = petalBlade(petalW, petalLen, 0.013, 0.054, 0.08)
      .translate(0, diskR * 0.84, 0)
      .rotateZ(a);
    parts.push(part(g, i % 2 ? outerCol : PETAL_BRIGHT));
  }

  // Lớp cánh giữa xếp so le
  for (let i = 0; i < innerCount; i++) {
    const a = ((i + 0.5) / innerCount) * TAU;
    const g = petalBlade(petalW * 0.88, petalLen * 0.86, 0.012, 0.063, 0.19)
      .translate(0, diskR * 0.80, 0)
      .rotateZ(a);
    parts.push(part(g, midCol));
  }

  // Lớp cánh con sát nhụy tạo độ dày nhiều tầng
  if (coreCount > 0) {
    for (let i = 0; i < coreCount; i++) {
      const a = ((i + 0.25) / coreCount) * TAU;
      const g = petalBlade(petalW * 0.70, petalLen * 0.62, 0.010, 0.071, 0.30)
        .translate(0, diskR * 0.74, 0)
        .rotateZ(a);
      parts.push(part(g, innerCol));
    }
  }

  // Vành phấn cam ấm và nhụy nâu sẫm vồng nhẹ
  parts.push(
    part(cyl(diskR * 0.96, diskR * 1.00, 0.028, 12).rotateX(Math.PI / 2), POLLEN_RING, { z: 0.068 }),
    part(ball(diskR * 0.90, 1, 1, 0.34, 1), DISK_BROWN, { z: 0.078 }),
  );

  // Các hạt hướng dương xếp xoắn ốc góc vàng trên mặt nhụy
  for (let k = 0; k < seedCount; k++) {
    const r = diskR * 0.74 * Math.sqrt((k + 0.5) / seedCount);
    const a = k * GOLDEN_ANGLE;
    const sx = Math.cos(a) * r;
    const sy = Math.sin(a) * r;
    const domeZ = 0.106 + Math.sqrt(Math.max(0, 1 - (r / (diskR * 0.88)) ** 2)) * 0.016;
    const pip = new THREE.OctahedronGeometry(diskR * 0.125, 0).scale(0.82, 0.82, 1.18);
    parts.push(part(pip, k % 3 === 0 ? SEED_STRIPE : SEED_DARK, { x: sx, y: sy, z: domeZ }));
  }

  return merge(parts);
}

function plantModels() {
  // Thân xanh cao chuẩn STALK_TOP = 1.44 (nhân hệ số s -> cây cao 1.2 - 1.8) kèm 4 lá to hình tim
  const stalkParts = [
    part(cyl(0.038, 0.048, 0.50, 6), STEM_GREEN, { y: 0.25 }),
    limb([0, 0.48, 0], [0.016, 0.98, 0.010], 0.038, 0.032, STEM_GREEN, {}, 6),
    limb([0.016, 0.98, 0.010], [0, STALK_TOP, 0], 0.032, 0.026, STEM_LIGHT, {}, 6),
    part(cyl(0.038, 0.026, 0.05, 6), CALYX_GREEN, { y: STALK_TOP - 0.02 }),
  ];

  const leafSpecs = [
    { y: 0.34, ry: 0.35, w: 0.28, len: 0.34, color: LEAF_GREEN, tilt: 0.18 },
    { y: 0.63, ry: 2.55, w: 0.30, len: 0.36, color: LEAF_BRIGHT, tilt: 0.14 },
    { y: 0.92, ry: 4.55, w: 0.26, len: 0.31, color: LEAF_GREEN, tilt: 0.12 },
    { y: 1.18, ry: 1.35, w: 0.21, len: 0.25, color: LEAF_BRIGHT, tilt: 0.10 },
  ];
  for (const lf of leafSpecs) {
    const px = Math.sin(lf.ry) * 0.095;
    const pz = Math.cos(lf.ry) * 0.095;
    stalkParts.push(
      limb([0, lf.y - 0.03, 0], [px, lf.y + 0.015, pz], 0.016, 0.013, STEM_LIGHT, {}, 5),
      part(heartLeafGeo(lf.w, lf.len, 0.07), lf.color, {
        x: px,
        y: lf.y + 0.015,
        z: pz,
        rx: lf.tilt,
        ry: lf.ry,
      }),
    );
  }

  // Bông hướng dương to cánh vàng tươi 3 lớp và nhụy nâu sẫm có hạt
  const sunflowerHead = buildFlowerHead({
    outerCount: 14,
    innerCount: 14,
    coreCount: 10,
    diskR: 0.135,
    petalLen: 0.195,
    petalW: 0.054,
    outerCol: PETAL_GOLD,
    midCol: PETAL_WARM,
    innerCol: 0xff9800,
    seedCount: 15,
  });

  // Bông nhỏ hơn xen lẫn trong hàng
  const sunflowerSmall = buildFlowerHead({
    outerCount: 11,
    innerCount: 11,
    coreCount: 0,
    diskR: 0.094,
    petalLen: 0.138,
    petalW: 0.042,
    outerCol: PETAL_SMALL,
    midCol: PETAL_GOLD,
    innerCol: PETAL_WARM,
    seedCount: 9,
  });

  // Nụ hướng dương xanh chúm chím hé chóp vàng
  const budParts = [
    part(cyl(0.036, 0.026, 0.045, 6), STEM_GREEN, { y: 0.022 }),
    part(ball(0.076, 1.05, 0.84, 1.05, 1), CALYX_GREEN, { y: 0.068 }),
    part(cone(0.046, 0.078, 7), PETAL_BRIGHT, { y: 0.115 }),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const bract = petalBlade(0.034, 0.105, 0.011, 0, -0.44)
      .translate(0, 0.045, 0.062)
      .rotateY(a);
    budParts.push(part(bract, i % 2 ? LEAF_BRIGHT : LEAF_GREEN));
  }

  return {
    sunflowerStalk: merge(stalkParts),
    sunflowerHead,
    sunflowerSmall,
    sunflowerBud: merge(budParts),
  };
}

function critterAndGirlModels() {
  // Ong mật tròn trịa sọc vàng nâu cánh trắng xanh
  const bee = merge([
    part(ball(0.058, 0.88, 0.86, 1.38, 1), 0xffcc26),
    part(cyl(0.053, 0.053, 0.026, 8).rotateX(Math.PI / 2), 0x3b261c, { z: -0.018 }),
    part(cyl(0.047, 0.047, 0.022, 8).rotateX(Math.PI / 2), 0x3b261c, { z: -0.052 }),
    part(ball(0.042, 1, 0.96, 0.95, 0), 0x3b261c, { z: 0.072 }),
    ...[-1, 1].map((s) =>
      part(ball(0.048, 1.25, 0.22, 0.76, 0), 0xe9fbff, { x: s * 0.046, y: 0.044, z: -0.006 }),
    ),
  ]);

  // Bướm cánh xòe nhận màu riêng từng cá thể qua tint
  const butterfly = merge([
    part(cyl(0.014, 0.012, 0.15, 5).rotateX(Math.PI / 2), 0x352831),
    part(ball(0.022, 1, 1, 1, 0), 0x352831, { z: 0.078 }),
    ...[-1, 1].flatMap((s) => [
      part(
        ball(0.082, 1.22, 0.14, 0.95, 0).rotateZ(s * 0.28),
        0xffffff,
        { x: s * 0.078, y: 0.018, z: 0.024, tint: 1 },
      ),
      part(
        ball(0.058, 1.12, 0.14, 0.88, 0).rotateZ(s * 0.22),
        0xffffff,
        { x: s * 0.058, y: 0.012, z: -0.048, tint: 1 },
      ),
      part(ball(0.022, 1.1, 0.18, 0.9, 0), CREAM, { x: s * 0.095, y: 0.024, z: 0.032 }),
    ]),
  ]);

  // Cô gái đội mũ rơm vành rộng mặc váy mùa hè xách giỏ hoa hướng dương
  const girlParts = [
    ...[-1, 1].flatMap((s) => [
      part(box(0.072, 0.044, 0.135), WOOD, { x: s * 0.072, y: 0.022, z: s * 0.03 }),
      limb([s * 0.072, 0.044, s * 0.02], [s * 0.068, 0.34, 0], 0.036, 0.042, SKIN),
    ]),
    // Chân váy chữ A cùng tạp dề kem sáng
    part(cyl(0.225, 0.236, 0.036, 10), CREAM, { y: 0.31 }),
    part(cyl(0.098, 0.224, 0.38, 10), 0xffffff, { y: 0.50, tint: 1 }),
    part(box(0.18, 0.30, 0.045), CREAM, { y: 0.49, z: 0.13, rx: -0.22 }),
    part(cyl(0.096, 0.106, 0.23, 8).scale(1, 1, 0.86), 0xffffff, { y: 0.72, tint: 1 }),
    part(cyl(0.104, 0.112, 0.038, 8), CREAM, { y: 0.81 }),
    // Đầu, tóc tết hai bên và mũ rơm vành rộng có dải ruy-băng đỏ
    part(ball(0.102, 0.96, 1.05, 0.96, 1), SKIN, { y: 0.92 }),
    part(ball(0.106, 1.00, 0.92, 1.02, 1), HAIR, { y: 0.94, z: -0.022 }),
    ...[-1, 1].map((s) => limb([s * 0.088, 0.90, -0.02], [s * 0.104, 0.74, -0.03], 0.024, 0.016, HAIR)),
    part(cyl(0.285, 0.305, 0.020, 14), STRAW, { y: 1.00, z: -0.01, rx: -0.08 }),
    part(ball(0.118, 1.02, 0.68, 1.02, 1), STRAW_DARK, { y: 1.045, z: -0.01, rx: -0.08 }),
    part(cyl(0.122, 0.125, 0.028, 12), RIBBON_RED, { y: 1.018, z: -0.01, rx: -0.08 }),
    ...[-0.04, 0.04].map((x) =>
      limb([x, 1.00, -0.13], [x * 1.6, 0.88, -0.20], 0.016, 0.010, RIBBON_RED),
    ),
    // Tay trái buông nhẹ, tay phải co xách giỏ hoa
    limb([-0.108, 0.80, 0], [-0.165, 0.56, 0.05], 0.034, 0.028, SKIN),
    limb([0.108, 0.80, 0], [0.20, 0.65, 0.04], 0.034, 0.028, SKIN),
    limb([0.20, 0.65, 0.04], [0.245, 0.57, 0.08], 0.028, 0.026, SKIN),
    // Giỏ mây đan đầy hoa hướng dương bên tay phải
    part(cyl(0.118, 0.084, 0.13, 9), RATTAN, { x: 0.25, y: 0.41, z: 0.07 }),
    part(cyl(0.124, 0.124, 0.022, 9), WOOD, { x: 0.25, y: 0.47, z: 0.07 }),
    part(
      new THREE.TorusGeometry(0.095, 0.013, 5, 10, Math.PI).rotateY(Math.PI / 2),
      WOOD_LIGHT,
      { x: 0.25, y: 0.48, z: 0.07 },
    ),
    part(ball(0.088, 1.1, 0.65, 1.1, 0), LEAF_BRIGHT, { x: 0.25, y: 0.48, z: 0.07 }),
  ];

  for (const [dx, dy, dz] of [[-0.045, 0.52, 0.04], [0.048, 0.53, 0.09], [0.00, 0.54, 0.01]]) {
    girlParts.push(
      part(cyl(0.048, 0.048, 0.018, 8), PETAL_GOLD, { x: 0.25 + dx, y: dy, z: 0.07 + dz }),
      part(ball(0.024, 1, 0.7, 1, 0), DISK_BROWN, { x: 0.25 + dx, y: dy + 0.012, z: 0.07 + dz }),
    );
  }

  return {
    bee,
    butterfly,
    sunHatGirl: merge(girlParts),
  };
}

function propModels() {
  // Ghế gỗ dài nghỉ chân đầu lối
  const benchParts = [
    ...[-0.40, 0.40].flatMap((x) =>
      [-0.15, 0.15].map((z) => part(box(0.056, 0.34, 0.056), WOOD, { x, y: 0.17, z })),
    ),
    ...[-0.40, 0.40].map((x) => part(box(0.052, 0.045, 0.36), WOOD, { x, y: 0.33 })),
    ...[-0.12, 0, 0.12].map((z) => part(box(0.96, 0.036, 0.102), WOOD_LIGHT, { y: 0.36, z })),
    ...[-0.40, 0.40].map((x) => part(box(0.050, 0.38, 0.050), WOOD, { x, y: 0.53, z: -0.16 })),
    ...[0.53, 0.66].map((y) => part(box(0.94, 0.064, 0.032), WOOD_LIGHT, { y, z: -0.16 })),
  ];

  // Cọc gỗ đầu rào và nhịp hàng rào gỗ thấp hai thanh ngang (dài chuẩn FENCE_BASE_LEN = 1.30 theo trục X)
  const fencePost = merge([
    part(cyl(0.056, 0.066, 0.46, 6), WOOD, { y: 0.23 }),
    part(cone(0.064, 0.07, 6), WOOD_CAP, { y: 0.495 }),
  ]);

  const woodenFence = merge([
    part(cyl(0.034, 0.042, 0.38, 6), WOOD, { y: 0.19 }),
    part(box(FENCE_BASE_LEN + 0.04, 0.052, 0.042), WOOD_LIGHT, { y: 0.17 }),
    part(box(FENCE_BASE_LEN + 0.04, 0.052, 0.042), WOOD_LIGHT, { y: 0.33 }),
  ]);

  // Bù nhìn rơm nhỏ đội nón lá rơm nghiêng ngộ nghĩnh
  const scarecrow = merge([
    part(cyl(0.034, 0.044, 1.24, 6), WOOD, { y: 0.62 }),
    part(cyl(0.024, 0.024, 0.82, 6).rotateZ(Math.PI / 2), WOOD, { y: 0.87 }),
    ...[-0.41, 0.41].map((x) =>
      part(cone(0.062, 0.14, 6).rotateZ(x > 0 ? -Math.PI / 2 : Math.PI / 2), STRAW, { x, y: 0.87 }),
    ),
    part(cone(0.17, 0.14, 7), STRAW, { y: 0.46 }),
    part(cyl(0.115, 0.165, 0.42, 7), 0xd9683c, { y: 0.69 }),
    ...[-0.23, 0.23].map((x) => part(box(0.24, 0.105, 0.105), 0xd9683c, { x, y: 0.87 })),
    part(cyl(0.108, 0.125, 0.055, 7), 0x3d7cb8, { y: 0.90 }),
    part(ball(0.102, 0.98, 1.04, 0.96, 1), BURLAP, { y: 1.02 }),
    ...[-0.036, 0.036].map((x) => part(ball(0.015, 1, 1, 0.6, 0), SEED_DARK, { x, y: 1.03, z: 0.092 })),
    part(cyl(0.225, 0.245, 0.022, 10), STRAW_DARK, { y: 1.10, rx: -0.10, ry: 0.15 }),
    part(cone(0.135, 0.21, 9), STRAW, { y: 1.21, rx: -0.10, ry: 0.15 }),
    part(cyl(0.122, 0.128, 0.024, 9), RIBBON_RED, { y: 1.12, rx: -0.10, ry: 0.15 }),
  ]);

  // Giỏ mây đựng đầy hạt hướng dương rang sẫm có vệt sọc sáng và một bông hoa đặt trên miệng
  const basketParts = [
    part(cyl(0.185, 0.135, 0.22, 10), RATTAN, { y: 0.11 }),
    part(cyl(0.166, 0.166, 0.022, 10), WOOD, { y: 0.11 }),
    part(cyl(0.194, 0.194, 0.026, 10), WOOD, { y: 0.21 }),
    ...[-0.19, 0.19].map((x) =>
      part(new THREE.TorusGeometry(0.036, 0.010, 4, 8), WOOD_LIGHT, { x, y: 0.21 }),
    ),
    part(ball(0.166, 1, 0.44, 1, 1), SEED_DARK, { y: 0.215 }),
  ];
  for (let i = 0; i < 7; i++) {
    const a = i * GOLDEN_ANGLE;
    const r = 0.04 + (i % 3) * 0.038;
    basketParts.push(
      part(ball(0.024, 1.35, 0.55, 0.85, 0), i % 2 ? SEED_PALE : SEED_STRIPE, {
        x: Math.cos(a) * r,
        y: 0.258,
        z: Math.sin(a) * r,
        ry: a,
      }),
    );
  }
  basketParts.push(
    part(cyl(0.058, 0.058, 0.018, 9), PETAL_GOLD, { x: 0.075, y: 0.268, z: 0.055, rx: 0.28 }),
    part(ball(0.030, 1, 0.65, 1, 0), DISK_BROWN, { x: 0.075, y: 0.280, z: 0.060 }),
  );

  return {
    woodenBench: merge(benchParts),
    fencePost,
    woodenFence,
    scarecrow,
    seedBasket: merge(basketParts),
  };
}

export function sunflowerModels() {
  return {
    ...plantModels(),
    ...critterAndGirlModels(),
    ...propModels(),
  };
}

function gradient(x, z, land) {
  return [
    (land.heightAt(x + 1, z) - land.heightAt(x - 1, z)) / 2,
    (land.heightAt(x, z + 1) - land.heightAt(x, z - 1)) / 2,
  ];
}

function farmValueAt(x, z, m, land) {
  if (!land.farmAt) return 0;
  if (land.farmAt === farmAt && (!world.mask1 || !world.noise)) return 0;
  return land.farmAt(x, z, m) ?? 0;
}

function validGround(x, z, h, land) {
  if (!Number.isFinite(h) || h <= 0.45 || h > 42) return false;
  const m = land.masksAt(x, z) ?? {};
  return !(
    (m.river ?? 0) >= 0.14 ||
    (m.road ?? 0) > 0.15 ||
    (m.forest ?? 0) > 0.40 ||
    (m.desert ?? 0) > 0.25 ||
    (m.cold ?? 0) > 0.35 ||
    farmValueAt(x, z, m, land) > 0.08
  );
}

function groundFrame(x, z, r, yaw, land) {
  const y = land.heightAt(x, z);
  if (!validGround(x, z, y, land)) return null;
  const probeR = Math.max(0.32, r);
  const heights = [];
  for (const [dx, dz] of RING8) {
    const px = x + dx * probeR, pz = z + dz * probeR;
    const ph = land.heightAt(px, pz);
    if (!validGround(px, pz, ph, land)) return null;
    heights.push(ph);
  }
  const gx = (heights[2] - heights[6]) / (2 * probeR);
  const gz = (heights[0] - heights[4]) / (2 * probeR);
  if (Math.hypot(gx, gz) > MAX_GRADE + 0.04) return null;
  for (const [i, [dx, dz]] of RING8.entries()) {
    if (Math.abs(heights[i] - (y + (dx * gx + dz * gz) * probeR)) > FIT) return null;
  }
  const normal = new THREE.Vector3(-gx, 1, -gz).normalize();
  const qTilt = new THREE.Quaternion().setFromUnitVectors(UP, normal);
  const q = qTilt.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  const e = new THREE.Euler().setFromQuaternion(q);
  return { y, normal, qTilt, q, rx: e.x, yaw: e.y, rz: e.z };
}

function normalizeHour(hour = 12) {
  const h = Number(hour);
  if (!Number.isFinite(h)) return 12;
  return ((h % 24) + 24) % 24;
}

// Góc hướng mặt trời theo giờ trong ngày: sáng quay đông (+X), trưa ngước cao (+Z/+Y), chiều quay tây (-X), đêm cúi gục (-Y)
function sunTrackAngles(hour) {
  const h = normalizeHour(hour);
  const theta = ((h - 6) / 24) * TAU;
  const elev = Math.sin(theta);
  const day = smoothstep(-0.10, 0.16, elev);
  const sunYaw = Math.atan2(Math.cos(theta), 0.22 * Math.max(0.15, elev));
  const dayPitch = -0.16 - 0.34 * Math.max(0, elev);
  const nightPitch = 0.78 + 0.12 * Math.max(0, -elev);
  const pitch = nightPitch * (1 - day) + dayPitch * day;
  return { sunYaw, pitch, day };
}

export function planSunflowerCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(
    Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ Math.imul(ctx.seed ?? 0, 374761393) ^ 0x6a9d53c7,
  );
  if (rnd() >= 1 / 6) return [];

  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  const cellRadius = CELL * Math.SQRT1_2;
  const clearings = (ctx.clearings ?? []).filter(
    (c) => Math.hypot(c.x - mx, c.z - mz) <= MAX_VILLAGE + cellRadius + (c.r ?? 0),
  );
  // Chỉ dựng đồng hướng dương ở làng có nghề 'flowers'
  const flowerVillages = clearings.filter((c) => isVillage(c) && hasRole(c, 'flowers'));
  if (!flowerVillages.length) return [];
  const sites = (ctx.sites ?? []).filter(
    (s) => Math.hypot(s.wx - mx, s.wz - mz) <= (s.radius ?? 0) + cellRadius,
  );

  function inVillageBand(x, z, r = 0) {
    if (
      x < cx * CELL + r + 0.35 ||
      x >= (cx + 1) * CELL - r - 0.35 ||
      z < cz * CELL + r + 0.35 ||
      z >= (cz + 1) * CELL - r - 0.35
    ) {
      return false;
    }
    for (const c of clearings) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < Math.max(MIN_VILLAGE, c.r ?? 0) + r || inField(c, x, z, r)) return false;
    }
    let nearest = Infinity;
    for (const c of flowerVillages) {
      nearest = Math.min(nearest, Math.hypot(x - c.x, z - c.z));
    }
    if (nearest + r > MAX_VILLAGE) return false;
    return !sites.some((s) => Math.hypot(x - s.wx, z - s.wz) <= (s.radius ?? 0) + r);
  }

  // Số hàng hai bên lối đi giữa (3 hoặc 4 hàng mỗi bên -> tổng 6 hoặc 8 hàng thẳng, 80 - 160 cây)
  const nRowsSide = rnd() < 0.5 ? 3 : 4;
  const totalRows = nRowsSide * 2;
  const nPerRow = nRowsSide === 3
    ? 14 + Math.floor(rnd() * 9) // 6 × 14..22 = 84..132 cây
    : 10 + Math.floor(rnd() * 11); // 8 × 10..20 = 80..160 cây
  const totalPlants = totalRows * nPerRow;

  const fieldYaw = rnd() * TAU;
  const smallCount = Math.max(6, Math.round(totalPlants * (0.10 + rnd() * 0.04)));
  const budCount = Math.max(5, Math.round(totalPlants * (0.07 + rnd() * 0.03)));

  // Trộn ngẫu nhiên vị trí bông nhỏ và nụ xanh lẫn trong hàng thẳng
  const order = Array.from({ length: totalPlants }, (_, i) => i);
  for (let i = totalPlants - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const topKinds = new Array(totalPlants).fill('sunflowerHead');
  for (let i = 0; i < smallCount; i++) topKinds[order[i]] = 'sunflowerSmall';
  for (let i = 0; i < budCount; i++) topKinds[order[smallCount + i]] = 'sunflowerBud';

  // Chiều cao từng cây 1.2 - 1.8 đơn vị (thân STALK_TOP = 1.44 + đầu hoa ~0.10 -> tổng chuẩn ~1.54)
  const plantScales = Array.from({ length: totalPlants }, (_, i) => {
    const kind = topKinds[i];
    if (kind === 'sunflowerBud') return 0.80 + rnd() * 0.14;
    if (kind === 'sunflowerSmall') return 0.82 + rnd() * 0.18;
    return 0.84 + rnd() * 0.31;
  });
  const plantLeafYaws = Array.from({ length: totalPlants }, () => rnd() * TAU);

  const nBees = 4 + Math.floor(rnd() * 3);
  const nButterflies = 4 + Math.floor(rnd() * 3);
  const butterflyColors = Array.from(
    { length: nButterflies },
    () => BUTTERFLY_PALETTE[Math.floor(rnd() * BUTTERFLY_PALETTE.length)],
  );
  const girlDress = DRESS_PALETTE[Math.floor(rnd() * DRESS_PALETTE.length)];
  const nBaskets = 3 + (rnd() < 0.55 ? 1 : 0);
  const basketYaws = Array.from({ length: 4 }, () => rnd() * TAU);

  const bloomingIndices = order.slice(smallCount + budCount).concat(order.slice(0, smallCount));
  const offsetVec = new THREE.Vector3();
  const tiltEuler = new THREE.Euler();

  const outerRowU = PATH_HALF + (nRowsSide - 1) * ROW_GAP;
  const halfRowV = ((nPerRow - 1) * PLANT_GAP) / 2;
  const fenceU = outerRowU + 0.72;
  const fenceV = halfRowV + 1.25;
  const gateU = PATH_HALF;
  const walkAmp = Math.min(2.25, Math.max(1.25, halfRowV - 0.25));

  function tryBuild(ax, az) {
    const plotRadius = Math.hypot(fenceU, fenceV + 0.90) + 0.4;
    if (!inVillageBand(ax, az, plotRadius)) return null;
    const hCenter = land.heightAt(ax, az);
    if (!validGround(ax, az, hCenter, land)) return null;
    const [gx0, gz0] = gradient(ax, az, land);
    if (Math.hypot(gx0, gz0) > MAX_GRADE) return null;

    const cs = Math.cos(fieldYaw), sn = Math.sin(fieldYaw);
    const toWorld = (u, v) => ({ x: ax + cs * u + sn * v, z: az - sn * u + cs * v });

    const items = [];
    const flowerAnchors = [];

    function place(type, u, v, r, localYaw = 0, s = 1, color, sy) {
      const p = toWorld(u, v);
      if (!inVillageBand(p.x, p.z, r * s)) return null;
      const frame = groundFrame(p.x, p.z, r * s, fieldYaw + localYaw, land);
      if (!frame) return null;
      const it = {
        type,
        x: p.x,
        y: frame.y,
        z: p.z,
        rx: frame.rx,
        yaw: frame.yaw,
        rz: frame.rz,
        s,
      };
      if (sy !== undefined) it.sy = sy;
      if (color !== undefined) it.color = color;
      items.push(it);
      return { it, frame };
    }

    // 1. Các hàng hướng dương thẳng tắp hai bên lối đi giữa (|u| >= PATH_HALF, lối đi trống ở u ∈ (-0.78, +0.78))
    let idx = 0;
    for (const side of [-1, 1]) {
      for (let r = 0; r < nRowsSide; r++) {
        const u = side * (PATH_HALF + r * ROW_GAP);
        for (let col = 0; col < nPerRow; col++, idx++) {
          const v = (col - (nPerRow - 1) / 2) * PLANT_GAP;
          const s = plantScales[idx];
          const placed = place('sunflowerStalk', u, v, 0.16, plantLeafYaws[idx] - fieldYaw, s);
          if (!placed) return null;

          // Đầu hoa / nụ đặt khớp đỉnh thân; lưu góc nghiêng nền không xoay yaw để update() khôi phục chính xác gốc cây
          tiltEuler.setFromQuaternion(placed.frame.qTilt);
          offsetVec.set(0, STALK_TOP * s, 0).applyQuaternion(placed.frame.qTilt);
          const tx = placed.it.x + offsetVec.x;
          const ty = placed.it.y + offsetVec.y;
          const tz = placed.it.z + offsetVec.z;
          const kind = topKinds[idx];
          items.push({
            type: kind,
            x: tx,
            y: ty,
            z: tz,
            rx: tiltEuler.x,
            yaw: tiltEuler.y,
            rz: tiltEuler.z,
            s,
          });
          flowerAnchors.push({ idx, x: tx, y: ty, z: tz });
        }
      }
    }

    // 2. Hàng rào gỗ thấp bao quanh thửa hình chữ nhật, chừa cổng mở hai đầu lối đi giữa
    const nSide = Math.max(4, Math.round((2 * fenceV) / 1.40));
    const sideSpan = (2 * fenceV) / nSide;
    const wingLen = fenceU - gateU;
    const nWing = 2;
    const wingSpan = wingLen / nWing;

    const postCoords = [];
    const seenPosts = new Set();
    const addPost = (u, v) => {
      const key = `${u.toFixed(3)},${v.toFixed(3)}`;
      if (seenPosts.has(key)) return;
      seenPosts.add(key);
      postCoords.push([u, v]);
    };

    for (const side of [-1, 1]) {
      const u = side * fenceU;
      for (let k = 0; k <= nSide; k++) addPost(u, -fenceV + k * sideSpan);
      for (let k = 0; k < nSide; k++) {
        const midV = -fenceV + (k + 0.5) * sideSpan;
        const s = sideSpan / FENCE_BASE_LEN;
        if (!place('woodenFence', u, midV, 0.45, Math.PI / 2, s, undefined, 1 / s)) return null;
      }
    }

    for (const end of [-1, 1]) {
      const v = end * fenceV;
      for (const side of [-1, 1]) {
        const startU = side < 0 ? -fenceU : gateU;
        for (let k = 0; k <= nWing; k++) addPost(startU + k * wingSpan, v);
        for (let k = 0; k < nWing; k++) {
          const midU = startU + (k + 0.5) * wingSpan;
          const s = wingSpan / FENCE_BASE_LEN;
          if (!place('woodenFence', midU, v, 0.42, 0, s, undefined, 1 / s)) return null;
        }
      }
    }

    for (const [pu, pv] of postCoords) {
      if (!place('fencePost', pu, pv, 0.14, 0, 1)) return null;
    }

    // 3. Bù nhìn nhỏ đứng gác đầu hàng trong rào, ghế gỗ dài đầu cổng và các giỏ hạt hướng dương
    if (!place('scarecrow', PATH_HALF + ROW_GAP, -halfRowV - 0.62, 0.24, 0.12, 1)) return null;
    if (!place('woodenBench', -1.52, fenceV + 0.80, 0.48, Math.PI, 1)) return null;

    const basketSpots = [
      [-1.26, -halfRowV - 0.62],
      [1.10, fenceV + 0.68],
      [1.64, fenceV + 0.74],
      [-0.80, fenceV + 0.74],
    ];
    for (let i = 0; i < nBaskets; i++) {
      const [bu, bv] = basketSpots[i];
      if (!place('seedBasket', bu, bv, 0.22, basketYaws[i], 0.94 + (i % 2) * 0.10)) return null;
    }

    // 4. Cô gái đội mũ rơm vành rộng xách giỏ hoa đi dọc lối đi giữa (u = 0)
    for (const f of [-1, -0.5, 0, 0.5, 1]) {
      const wp = toWorld(0, f * walkAmp);
      if (!inVillageBand(wp.x, wp.z, 0.36) || !groundFrame(wp.x, wp.z, 0.32, fieldYaw, land)) {
        return null;
      }
    }
    // Mã hóa biên độ bước đi vào tỉ lệ đồng nhất rất nhỏ hoặc giữ chuẩn s = 1 và dùng WALK_AMP cố định an toàn
    if (!place('sunHatGirl', 0, 0, 0.26, 0, 1, girlDress)) return null;

    // 5. Ong và bướm bay lượn quanh các bông hướng dương
    const byIdx = new Map(flowerAnchors.map((a) => [a.idx, a]));
    for (let i = 0; i < nBees; i++) {
      const anc = byIdx.get(bloomingIndices[i % bloomingIndices.length]);
      if (!inVillageBand(anc.x, anc.z, 0.75) || !groundFrame(anc.x, anc.z, 0.65, 0, land)) return null;
      items.push({
        type: 'bee',
        x: anc.x,
        y: anc.y + 0.20,
        z: anc.z,
        rx: 0,
        yaw: (i * TAU) / nBees,
        rz: 0,
        s: 0.95 + (i % 2) * 0.12,
      });
    }

    for (let i = 0; i < nButterflies; i++) {
      const anc = byIdx.get(bloomingIndices[(nBees + i * 3) % bloomingIndices.length]);
      if (!inVillageBand(anc.x, anc.z, 1.15) || !groundFrame(anc.x, anc.z, 1.00, 0, land)) return null;
      items.push({
        type: 'butterfly',
        x: anc.x,
        y: anc.y + 0.34,
        z: anc.z,
        rx: 0,
        yaw: (i * TAU) / nButterflies,
        rz: 0,
        s: 0.92 + (i % 3) * 0.10,
        color: butterflyColors[i],
      });
    }

    return items;
  }

  const candidates = [
    [mx + (rnd() - 0.5) * 4, mz + (rnd() - 0.5) * 4],
  ];
  const q0 = Math.floor(rnd() * 4);
  for (let i = 0; i < 4; i++) {
    const q = (q0 + i) % 4;
    candidates.push([
      mx + (q % 2 ? 1 : -1) * (5 + rnd() * 4),
      mz + (q >= 2 ? 1 : -1) * (5 + rnd() * 4),
    ]);
  }
  for (const [dx, dz] of [[9.5, 0], [-9.5, 0], [0, 9.5], [0, -9.5]]) {
    candidates.push([mx + dx, mz + dz]);
  }

  for (const [ax, az] of candidates) {
    const items = tryBuild(ax, az);
    if (items) return items;
  }
  return [];
}

const FLOWER_TOPS = ['sunflowerHead', 'sunflowerSmall', 'sunflowerBud'];
const ANIMATED = ['sunflowerStalk', ...FLOWER_TOPS, 'bee', 'butterfly', 'sunHatGirl'];
const WALK_SPAN = 1.65;

export class Sunflowers extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({
      name: 'Sunflowers',
      geos: sunflowerModels(),
      blend,
      swap: Object.fromEntries(Object.keys(CAPS).map((t) => [t, t])),
      cell: CELL,
      caps: CAPS, moving: ANIMATED,
      range: 86,
      fade: 62,
    });
    this.ctx = settlements;
    this._qBase = new THREE.Quaternion();
    this._qSway = new THREE.Quaternion();
    this._qPose = new THREE.Quaternion();
    this._qTilt = new THREE.Quaternion();
    this._norm = new THREE.Vector3();
    this._off = new THREE.Vector3();
  }

  plan(cx, cz) {
    return planSunflowerCell(cx, cz, this.ctx);
  }

  update(camera, time = performance.now() / 1000, hour = 12) {
    super.update(camera, time);
    if (!this.group.visible) return;

    const land = this.ctx?.land ?? LAND;
    const { sunYaw, pitch, day } = sunTrackAngles(hour);

    for (const type of ANIMATED) {
      const mesh = this.meshes[type];
      if (!mesh?.count) continue;
      let index = 0;

      for (const key of this.wanted) {
        const batch = this.cache.get(key)?.[type];
        if (!batch) continue;

        for (let j = 0; j < batch.n && index < mesh.count; j++, index++) {
          const m = this._m.fromArray(batch.mats, j * 16);
          const px = m.elements[12], py = m.elements[13], pz = m.elements[14];
          const s = Math.hypot(m.elements[0], m.elements[1], m.elements[2]) || 1;

          if (type === 'sunflowerStalk') {
            // Thân cây hướng dương đung đưa nhẹ theo gió lệch pha, gốc bám chặt mặt đất
            const phase = px * 0.73 + pz * 1.19;
            const swayX = Math.sin(1.65 * time + phase) * 0.042 + Math.sin(3.1 * time + phase * 1.7) * 0.014;
            const swayZ = Math.cos(1.38 * time + phase * 0.85) * 0.036;

            m.decompose(this._v, this._qBase, this._s);
            this._qSway.setFromEuler(this._e.set(swayX, 0, swayZ));
            this._qSway.multiply(this._qBase);
            mesh.setMatrixAt(index, m.compose(this._v, this._qSway, this._s));
          } else if (type === 'sunflowerHead' || type === 'sunflowerSmall' || type === 'sunflowerBud') {
            // Khôi phục chính xác gốc thân cây để đầu hoa luôn khớp khít ngọn cây đang đung đưa
            this._off.set(
              m.elements[4] * STALK_TOP,
              m.elements[5] * STALK_TOP,
              m.elements[6] * STALK_TOP,
            );
            const bx = px - this._off.x, by = py - this._off.y, bz = pz - this._off.z;
            const phase = bx * 0.73 + bz * 1.19;
            const swayX = Math.sin(1.65 * time + phase) * 0.042 + Math.sin(3.1 * time + phase * 1.7) * 0.014;
            const swayZ = Math.cos(1.38 * time + phase * 0.85) * 0.036;

            this._qSway.setFromEuler(this._e.set(swayX, 0, swayZ));
            this._off.applyQuaternion(this._qSway);
            this._v.set(bx + this._off.x, by + this._off.y, bz + this._off.z);
            this._s.setScalar(s);

            if (type === 'sunflowerBud') {
              m.decompose(this._off, this._qBase, this._s);
              this._s.setScalar(s);
              const budLean = (1 - day) * 0.16;
              this._qPose.setFromEuler(this._e.set(budLean, sunYaw, 0, 'YXZ'));
              this._qSway.multiply(this._qBase).multiply(this._qPose);
              mesh.setMatrixAt(index, m.compose(this._v, this._qSway, this._s));
            } else {
              const jitterYaw = 0.065 * Math.sin(phase * 2.3);
              const breezeNod = 0.042 * Math.sin(1.85 * time + phase * 1.3);
              const breezeRoll = 0.035 * Math.cos(1.55 * time + phase);
              this._qPose.setFromEuler(
                this._e.set(pitch + breezeNod, sunYaw + jitterYaw, breezeRoll, 'YXZ'),
              );
              this._qSway.multiply(this._qPose);
              mesh.setMatrixAt(index, m.compose(this._v, this._qSway, this._s));
            }
          } else if (type === 'bee') {
            // Ong bay vo ve lượn số 8 quanh các bông hướng dương
            const phase = px * 1.13 + pz * 0.89 + j * 1.7;
            const activity = 0.45 + 0.55 * day;
            const rx = 0.52 * activity, rz = 0.36 * activity;
            const u = 1.95 * time + phase;
            const dx = rx * Math.cos(u);
            const dz = rz * Math.sin(2 * u);
            const vx = -rx * 1.95 * Math.sin(u);
            const vz = rz * 3.90 * Math.cos(2 * u);

            const wx = px + dx, wz = pz + dz;
            const groundY = land.heightAt(wx, wz);
            const wy = Math.max(groundY + 1.15, py + (groundY - land.heightAt(px, pz)))
              + 0.12 * Math.sin(3.4 * time + phase);
            const heading = Math.atan2(vx, vz);
            const buzzRoll = 0.16 * Math.sin(19 * time + phase);

            this._v.set(wx, wy, wz);
            this._qPose.setFromEuler(this._e.set(0.08, heading, buzzRoll, 'YXZ'));
            this._s.setScalar(s);
            mesh.setMatrixAt(index, m.compose(this._v, this._qPose, this._s));
          } else if (type === 'butterfly') {
            // Bướm lượn vòng mềm mại và đập cánh nhịp nhàng trên thảm hoa
            const phase = px * 0.83 + pz * 1.27 + j * 2.1;
            const activity = 0.45 + 0.55 * day;
            const r1 = 0.86 * activity, r2 = 0.62 * activity;
            const u = 0.92 * time + phase;
            const dx = r1 * Math.sin(u);
            const dz = r2 * Math.sin(2 * u + 0.6);
            const vx = r1 * 0.92 * Math.cos(u);
            const vz = r2 * 1.84 * Math.cos(2 * u + 0.6);

            const wx = px + dx, wz = pz + dz;
            const groundY = land.heightAt(wx, wz);
            const wy = Math.max(groundY + 1.25, py + (groundY - land.heightAt(px, pz)))
              + 0.20 * Math.sin(2.3 * time + phase);
            const heading = Math.atan2(vx, vz);
            const flap = 0.72 + 0.28 * Math.sin(11.5 * time + phase * 2);
            const bank = 0.20 * Math.cos(2 * u);

            this._v.set(wx, wy, wz);
            this._qPose.setFromEuler(this._e.set(-0.08, heading, bank, 'YXZ'));
            this._s.set(s * flap, s, s);
            mesh.setMatrixAt(index, m.compose(this._v, this._qPose, this._s));
          } else {
            // Cô gái đội mũ rơm xách giỏ hoa đi qua lại dọc lối đi giữa, bám đúng độ cao địa hình
            const hLen = Math.hypot(m.elements[8], m.elements[10]) || 1;
            const dirX = m.elements[8] / hLen, dirZ = m.elements[10] / hLen;
            const baseYaw = Math.atan2(dirX, dirZ);

            const phase = px * 0.57 + pz * 0.81;
            const theta = GIRL_OMEGA * time + phase;
            const travel = WALK_SPAN * Math.sin(theta);
            const vel = Math.cos(theta);

            const wx = px + dirX * travel;
            const wz = pz + dirZ * travel;
            const wy = land.heightAt(wx, wz);

            const [gx, gz] = gradient(wx, wz, land);
            const turn = Math.PI * (0.5 - 0.5 * Math.tanh(vel * 8));
            const heading = baseYaw + turn;
            const stepBob = 0.012 * Math.abs(Math.sin(4.2 * time + phase)) * Math.abs(vel);
            const sway = 0.032 * Math.sin(4.2 * time + phase) * vel;

            this._norm.set(-gx, 1, -gz).normalize();
            this._qTilt.setFromUnitVectors(UP, this._norm);
            this._qPose.setFromEuler(this._e.set(0, heading, sway));
            this._qTilt.multiply(this._qPose);

            this._v.set(wx, wy + stepBob, wz);
            this._s.setScalar(s);
            mesh.setMatrixAt(index, m.compose(this._v, this._qTilt, this._s));
          }
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
