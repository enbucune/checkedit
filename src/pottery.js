// Xưởng gốm làng nghề ven sông: lò rồng bậc thang 4-6 khoang vòm gạch đỏ leo sườn dốc nhẹ,
// cửa lò rực cam, ống khói cuối lò bốc khói xám, sân đất nện phơi hàng chục chum vại bình chậu,
// lán tre mái rạ có thợ ngồi bàn xoay quay bình, kệ phơi, đống củi, đất sét, xe cút kít và người gánh gốm.
import { sizeOf } from './worldScale.js';
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, RING8, TAU } from './scatter.js';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { farmAt, heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt, farmAt };

const perWorkshop = {
  kilnMouth: 1,
  kilnChamber: 6,
  kilnChimney: 1,
  kilnSmoke: 4,
  dryingYard: 1,
  potJar: 10,
  potVat: 10,
  potVase: 10,
  potBasin: 10,
  bambooShed: 1,
  potter: 1,
  potterWheel: 1,
  wheelPot: 1,
  dryingShelf: 1,
  woodPile: 1,
  clayMound: 1,
  wheelbarrow: 1,
  carrier: 1,
};
export const CAPS = Object.fromEntries(
  Object.entries(perWorkshop).map(([type, count]) => [type, 20 * count]),
);

const RIVER_WET = 0.45;
const MIN_RIVER_BANK = 8;
const MAX_RIVER_BANK = 40;
const MIN_VILLAGE = 40;
const MAX_VILLAGE = 160;
const MIN_GRADE = 0.04;
const MAX_GRADE = 0.30;
const FIT = 0.09;

const CHAMBER_STEP = 1.00;
const CHIMNEY_TOP = 1.96;
const WHEEL_TOP = 0.50;
const WHEEL_OMEGA = 2.85;
const WALK_AMP = 1.20;
const WALK_OMEGA = 0.56;

const DIRS32 = Array.from({ length: 32 }, (_, i) => [
  Math.cos((i * TAU) / 32),
  Math.sin((i * TAU) / 32),
]);
const UP = new THREE.Vector3(0, 1, 0);

// Bảng màu anime low-poly tươi sáng
const BRICK = 0xc94e36;
const BRICK_DARK = 0xa63c28;
const BRICK_LIGHT = 0xdf6a4e;
const MORTAR = 0xe8c9b0;
const SOOT = 0x42383a;
const FIRE_ORANGE = 0xff6b1a;
const FIRE_CORE = 0xffc23b;
const SMOKE_GREY = 0xc2c8cf;

const YARD_EARTH = 0xc99c6e;
const YARD_RIM = 0xa87c52;
const BISQUE = 0xc7926a;
const COBALT_BAND = 0x4a82e8;
const RAW_CLAY = 0xc49a76;
const WET_CLAY = 0xb4845f;
const CLAY_DARK = 0x976b4c;

// Ba dòng gốm trên sân phơi: nâu đất, men xanh ngọc, men lam trắng
const GLAZE_TERRACOTTA = 0xc8643b;
const GLAZE_CELADON = 0x5fd6b4;
const GLAZE_BLUE_WHITE = 0xf6faff;
const GLAZES = [GLAZE_TERRACOTTA, GLAZE_CELADON, GLAZE_BLUE_WHITE];

const BAMBOO = 0x9bc452;
const BAMBOO_NODE = 0xd9e079;
const RATTAN = 0xebc878;
const THATCH_A = 0xe8bf5e;
const THATCH_B = 0xd5a646;
const STRAW = 0xf5d47a;
const WOOD = 0x8f5636;
const WOOD_LIGHT = 0xc88a52;
const WOOD_CUT = 0xf0c47d;
const BARK = 0x76452a;
const IRON = 0x586373;
const STONE = 0x8c9098;

const SKIN = 0xeca97d;
const HAIR = 0x302933;
const PANTS = 0x363e4d;
const APRON = 0xd97a4a;
const SHIRTS = [0x3d7ab8, 0x43a193, 0xc85a48, 0xd49b38];

// Bán cầu đáy phẳng nằm trên y = 0
const dome = (r) => new THREE.SphereGeometry(r, 12, 5, 0, TAU, 0, Math.PI / 2);

function kilnModels() {
  // Cửa lò ở chân dốc (-Z): vòm gạch đỏ và họng lửa rực cam phát sáng nhẹ
  const kilnMouth = merge([
    part(box(1.04, 0.10, 0.56), BRICK_DARK, { y: 0.05 }),
    part(cyl(0.46, 0.46, 0.50, 10).rotateX(Math.PI / 2).scale(1.04, 0.86, 1), BRICK, { y: 0.44 }),
    part(box(1.02, 0.66, 0.10), BRICK_DARK, { y: 0.38, z: -0.24 }),
    part(box(1.10, 0.07, 0.14), BRICK_LIGHT, { y: 0.74, z: -0.24 }),
    part(box(0.92, 0.05, 0.12), MORTAR, { y: 0.79, z: -0.24 }),
    part(cyl(0.27, 0.27, 0.08, 8).rotateX(Math.PI / 2), SOOT, { y: 0.31, z: -0.265 }),
    part(box(0.54, 0.22, 0.08), SOOT, { y: 0.20, z: -0.265 }),
    part(cyl(0.21, 0.21, 0.08, 8).rotateX(Math.PI / 2), FIRE_ORANGE, { y: 0.30, z: -0.275, glow: 0.45 }),
    part(box(0.42, 0.20, 0.08), FIRE_ORANGE, { y: 0.19, z: -0.275, glow: 0.45 }),
    part(cone(0.13, 0.26, 6), FIRE_CORE, { y: 0.24, z: -0.285, glow: 0.49 }),
    part(cone(0.09, 0.20, 5), FIRE_CORE, { x: -0.08, y: 0.20, z: -0.285, glow: 0.48 }),
  ]);

  // Một khoang lò rồng (đáy tại y = 0): vòm gạch thấp nửa chìm, gối lên khoang kế bên để cả lò
  // thành một sống lưng liền leo dốc; phía trên có mái rạ trên cột tre, nối thành dãy mái bậc thang.
  const kilnChamber = merge([
    part(dome(0.5).scale(1.18, 0.95, 1.12), BRICK),
    ...[-0.4, 0.4].map((z) => part(dome(0.5).scale(1.22, 0.98, 0.12), BRICK_LIGHT, { z })),
    part(ball(0.2, 1.4, 0.35, 1.6, 1), SOOT, { y: 0.47 }),
    // Lỗ tiếp củi hai bên sườn lò ánh lửa cam ấm
    ...[-1, 1].flatMap((s) => [
      part(box(0.1, 0.16, 0.18), BRICK_DARK, { x: s * 0.5, y: 0.22 }),
      part(box(0.06, 0.1, 0.11), FIRE_ORANGE, { x: s * 0.53, y: 0.22, glow: 0.42 }),
    ]),
    // cột tre và mái rạ hai mái
    ...[-0.86, 0.86].map((x) => part(cyl(0.04, 0.05, 1.3, 6), BAMBOO, { x, y: 0.65 })),
    limb([-0.88, 1.28, 0], [0.88, 1.28, 0], 0.035, 0.035, BAMBOO),
    ...[-1, 1].map((side) =>
      part(box(0.98, 0.07, 1.06), side > 0 ? THATCH_A : THATCH_B, { x: side * 0.44, y: 1.48, rz: -side * 0.5 }),
    ),
    part(box(0.12, 0.06, 1.08), THATCH_B, { y: 1.72 }),
  ]);

  // Ống khói gạch cuối lò (đỉnh tại y = CHIMNEY_TOP = 1.96)
  const kilnChimney = merge([
    part(box(0.72, 0.36, 0.72), BRICK_DARK, { y: 0.18 }),
    part(box(0.58, 0.44, 0.28), BRICK, { y: 0.26, z: -0.32 }),
    part(cyl(0.22, 0.34, 1.48, 4).rotateY(Math.PI / 4), BRICK, { y: 1.08 }),
    part(box(0.50, 0.06, 0.50), MORTAR, { y: 0.82 }),
    part(box(0.44, 0.06, 0.44), MORTAR, { y: 1.36 }),
    part(box(0.44, 0.08, 0.44), BRICK_LIGHT, { y: 1.84 }),
    part(box(0.50, 0.08, 0.50), BRICK_DARK, { y: 1.92 }),
    part(box(0.28, 0.03, 0.28), SOOT, { y: 1.945 }),
  ]);

  const kilnSmoke = merge([
    part(ball(0.18, 1.15, 0.88, 1.08, 1), SMOKE_GREY),
    part(ball(0.13, 1.02, 0.90, 1.00, 1), 0xd7dce2, { x: 0.09, y: 0.06, z: -0.04 }),
    part(ball(0.11, 0.95, 0.86, 0.98, 1), 0xb1b8c0, { x: -0.08, y: -0.03, z: 0.05 }),
  ]);

  return { kilnMouth, kilnChamber, kilnChimney, kilnSmoke };
}

function yardAndPotModels() {
  const dryingYard = merge([
    part(box(3.92, 0.022, 2.12), YARD_EARTH, { y: 0.011 }),
    ...[-1.06, 1.06].map((z) => part(box(4.00, 0.032, 0.08), YARD_RIM, { y: 0.016, z })),
    ...[-1.96, 1.96].map((x) => part(box(0.08, 0.032, 2.04), YARD_RIM, { x, y: 0.016 })),
  ]);

  // Chum gốm bụng phình miệng khum
  const potJar = merge([
    part(cyl(0.095, 0.105, 0.03, 10), BISQUE, { y: 0.015 }),
    part(cyl(0.165, 0.095, 0.16, 10), 0xe8eff6, { y: 0.11, tint: 1 }),
    part(cyl(0.115, 0.165, 0.14, 10), 0xffffff, { y: 0.26, tint: 1 }),
    part(cyl(0.169, 0.169, 0.038, 10), COBALT_BAND, { y: 0.19, tint: 1 }),
    part(cyl(0.128, 0.115, 0.036, 10), 0xffffff, { y: 0.348, tint: 1 }),
    part(cyl(0.094, 0.094, 0.014, 9), SOOT, { y: 0.36 }),
  ]);

  // Vại gốm thân trụ miệng rộng có gờ vai
  const potVat = merge([
    part(cyl(0.115, 0.12, 0.03, 10), BISQUE, { y: 0.015 }),
    part(cyl(0.142, 0.118, 0.25, 10), 0xf8fbff, { y: 0.155, tint: 1 }),
    part(cyl(0.147, 0.147, 0.042, 10), COBALT_BAND, { y: 0.22, tint: 1 }),
    part(cyl(0.156, 0.142, 0.038, 10), 0xffffff, { y: 0.299, tint: 1 }),
    part(cyl(0.124, 0.124, 0.014, 9), SOOT, { y: 0.312 }),
  ]);

  // Bình gốm cổ thon miệng loe
  const potVase = merge([
    part(cyl(0.072, 0.082, 0.03, 10), BISQUE, { y: 0.015 }),
    part(ball(0.132, 1, 1.22, 1, 1), 0xffffff, { y: 0.19, tint: 1 }),
    part(cyl(0.135, 0.135, 0.036, 10), COBALT_BAND, { y: 0.195, tint: 1 }),
    part(cyl(0.052, 0.078, 0.12, 9), 0xf4f8fc, { y: 0.34, tint: 1 }),
    part(cyl(0.086, 0.052, 0.045, 9), 0xffffff, { y: 0.42, tint: 1 }),
  ]);

  // Chậu gốm miệng loe vành dày
  const potBasin = merge([
    part(cyl(0.095, 0.105, 0.026, 10), BISQUE, { y: 0.013 }),
    part(cyl(0.175, 0.10, 0.14, 10), 0xfafcff, { y: 0.096, tint: 1 }),
    part(cyl(0.179, 0.170, 0.03, 10), COBALT_BAND, { y: 0.145, tint: 1 }),
    part(cyl(0.195, 0.178, 0.028, 10), 0xffffff, { y: 0.18, tint: 1 }),
    part(cyl(0.154, 0.14, 0.016, 10), 0xd5e0ea, { y: 0.188, tint: 1 }),
  ]);

  return { dryingYard, potJar, potVat, potVase, potBasin };
}

function shedAndWheelModels() {
  const shedParts = [];
  for (const x of [-1.05, 1.05]) {
    for (const z of [-0.78, 0.78]) {
      shedParts.push(part(cyl(0.055, 0.068, 1.54, 7), BAMBOO, { x, y: 0.77, z }));
      for (const y of [0.64, 1.44]) {
        shedParts.push(part(cyl(0.074, 0.074, 0.04, 7), RATTAN, { x, y, z }));
      }
    }
    shedParts.push(
      limb([x, 1.48, -0.82], [x, 2.04, 0], 0.046, 0.042, BAMBOO),
      limb([x, 2.04, 0], [x, 1.48, 0.82], 0.042, 0.046, BAMBOO),
      limb([x, 1.48, -0.78], [x, 1.48, 0.78], 0.040, 0.040, BAMBOO),
    );
  }
  for (const z of [-0.78, 0.78]) {
    shedParts.push(limb([-1.08, 1.48, z], [1.08, 1.48, z], 0.042, 0.042, BAMBOO));
  }
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      shedParts.push(
        part(box(0.24, 0.08, 1.18), i % 2 ? THATCH_A : THATCH_B, {
          x: i * 0.215,
          y: 1.77,
          z: side * 0.46,
          rx: side * 0.56,
        }),
      );
    }
  }
  shedParts.push(
    part(box(2.44, 0.11, 0.22), STRAW, { y: 2.05 }),
    limb([-1.26, 2.11, 0], [1.26, 2.11, 0], 0.056, 0.056, BAMBOO_NODE),
  );

  // Thợ gốm ngồi ghế đẩu gỗ, hai tay vươn tới chuốt bình trên bàn xoay (+Z)
  const potterParts = [
    part(box(0.36, 0.055, 0.30), WOOD_LIGHT, { y: 0.255 }),
    ...[-0.13, 0.13].flatMap((x) =>
      [-0.10, 0.10].map((z) => part(cyl(0.026, 0.030, 0.23, 6), WOOD, { x, y: 0.115, z })),
    ),
    part(ball(0.145, 1.04, 0.78, 0.92, 0), PANTS, { y: 0.33 }),
    part(cyl(0.125, 0.14, 0.32, 8).scale(1, 1, 0.86), 0x3b84a8, { y: 0.51, z: 0.03, rx: 0.18 }),
    part(box(0.23, 0.27, 0.05), APRON, { y: 0.48, z: 0.13, rx: 0.18 }),
    part(ball(0.112, 0.96, 1.06, 0.96, 0), SKIN, { y: 0.75, z: 0.09 }),
    part(cyl(0.116, 0.116, 0.038, 10), 0xf4efe4, { y: 0.80, z: 0.09, rx: 0.1 }),
    part(ball(0.06, 1, 0.9, 1, 0), HAIR, { y: 0.83, z: 0.01 }),
  ];
  for (const s of [-1, 1]) {
    potterParts.push(
      limb([s * 0.095, 0.32, 0.02], [s * 0.11, 0.23, 0.21], 0.062, 0.054, PANTS),
      limb([s * 0.11, 0.23, 0.21], [s * 0.11, 0.04, 0.23], 0.050, 0.040, PANTS),
      part(box(0.08, 0.04, 0.14), WOOD, { x: s * 0.11, y: 0.02, z: 0.25 }),
      limb([s * 0.12, 0.61, 0.05], [s * 0.14, 0.54, 0.21], 0.048, 0.040, 0x3b84a8),
      limb([s * 0.14, 0.54, 0.21], [s * 0.085, 0.57, 0.35], 0.038, 0.030, SKIN),
    );
  }

  // Bàn xoay gốm: cối đá chân trục y = 0, bánh đà nan gỗ dưới và mặt bàn xoay tại y = WHEEL_TOP = 0.50
  const potterWheel = merge([
    part(cyl(0.14, 0.17, 0.06, 10), STONE, { y: 0.03 }),
    part(cyl(0.30, 0.30, 0.042, 12), WOOD, { y: 0.12 }),
    part(cyl(0.23, 0.23, 0.046, 12), WOOD_LIGHT, { y: 0.12 }),
    part(box(0.58, 0.048, 0.055), WOOD_CUT, { y: 0.12 }),
    part(box(0.055, 0.048, 0.58), WOOD_CUT, { y: 0.12 }),
    part(cyl(0.042, 0.048, 0.42, 8), WOOD, { y: 0.26 }),
    part(cyl(0.24, 0.22, 0.04, 12), WOOD_LIGHT, { y: 0.48 }),
    ...[-0.21, 0.21].flatMap((d) => [
      part(box(0.05, 0.042, 0.04), WOOD, { x: d, y: 0.479 }),
      part(box(0.04, 0.042, 0.05), WOOD, { y: 0.479, z: d }),
    ]),
  ]);

  // Chiếc bình đất sét ướt đang chuốt trên mặt bàn xoay (đáy tại y = 0, đặt ở y = WHEEL_TOP)
  const wheelPot = merge([
    part(cyl(0.078, 0.070, 0.04, 8), WET_CLAY, { y: 0.02 }),
    part(ball(0.112, 1.04, 1.15, 0.96, 1), RAW_CLAY, { y: 0.155 }),
    part(cyl(0.116, 0.116, 0.024, 8), CLAY_DARK, { y: 0.16 }),
    part(cyl(0.082, 0.054, 0.08, 8), RAW_CLAY, { y: 0.285 }),
    ...[-0.105, 0.105].map((x) => part(box(0.035, 0.07, 0.03), WET_CLAY, { x, y: 0.21 })),
  ]);

  // Kệ gỗ 2 tầng bày bình mộc đang phơi ráo
  const shelfParts = [];
  for (const x of [-0.62, 0.62]) {
    for (const z of [-0.21, 0.21]) {
      shelfParts.push(part(box(0.06, 1.16, 0.06), WOOD, { x, y: 0.58, z }));
    }
  }
  for (const y of [0.44, 0.92]) {
    shelfParts.push(part(box(1.38, 0.046, 0.50), WOOD_LIGHT, { y }));
  }
  for (const [i, x] of [-0.44, -0.15, 0.15, 0.44].entries()) {
    const c1 = i % 2 ? RAW_CLAY : WET_CLAY;
    const c2 = i % 2 ? WET_CLAY : RAW_CLAY;
    shelfParts.push(
      part(cyl(0.095, 0.075, 0.18, 8), c1, { x, y: 0.553 }),
      part(cyl(0.075, 0.095, 0.06, 8), CLAY_DARK, { x, y: 0.66 }),
      part(ball(0.088, 1, 1.25, 1, 0), c2, { x, y: 1.053 }),
      part(cyl(0.052, 0.038, 0.07, 8), c1, { x, y: 1.175 }),
    );
  }

  return {
    bambooShed: merge(shedParts),
    potter: merge(potterParts),
    potterWheel,
    wheelPot,
    dryingShelf: merge(shelfParts),
  };
}

function yardGearAndCarrierModels() {
  // Đống củi xếp gọn cạnh cửa lò
  const logs = [
    ...[-0.42, 0.42].map((x) => part(box(0.09, 0.06, 0.74), WOOD, { x, y: 0.03 })),
    ...[-0.56, 0.56].flatMap((x) =>
      [-0.31, 0.31].map((z) => part(cyl(0.032, 0.038, 0.74, 6), WOOD, { x, y: 0.37, z })),
    ),
  ];
  for (let row = 0; row < 3; row++) {
    const n = 4 - (row % 2);
    for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * 0.175;
      const y = 0.145 + row * 0.165;
      logs.push(
        part(cyl(0.082, 0.082, 1.02, 8).rotateZ(Math.PI / 2), BARK, { y, z }),
        ...[-0.512, 0.512].map((x) =>
          part(cyl(0.070, 0.070, 0.014, 8).rotateZ(Math.PI / 2), WOOD_CUT, { x, y, z }),
        ),
      );
    }
  }

  // Đống đất sét sông trên phên tre kèm xẻng gỗ
  const clayMound = merge([
    part(cyl(0.56, 0.58, 0.024, 10), RATTAN, { y: 0.012 }),
    part(ball(0.28, 1.14, 0.76, 1.05, 1), RAW_CLAY, { x: -0.07, y: 0.22, z: 0.04 }),
    part(ball(0.22, 1.05, 0.74, 1.08, 1), WET_CLAY, { x: 0.19, y: 0.17, z: -0.08 }),
    part(ball(0.17, 1.00, 0.72, 1.00, 1), CLAY_DARK, { x: -0.02, y: 0.14, z: -0.22 }),
    part(box(0.14, 0.18, 0.024).rotateX(-0.28), IRON, { x: 0.16, y: 0.24, z: 0.14 }),
    limb([0.16, 0.28, 0.14], [0.28, 0.84, 0.26], 0.024, 0.022, WOOD_LIGHT),
    part(box(0.11, 0.032, 0.032), WOOD, { x: 0.28, y: 0.85, z: 0.26 }),
  ]);

  // Xe cút kít một bánh chở đất sét (bánh trước và hai chân sau cùng chạm y = 0)
  const wheelbarrow = merge([
    part(new THREE.TorusGeometry(0.18, 0.035, 5, 12).rotateY(Math.PI / 2), WOOD, { y: 0.215, z: 0.44 }),
    part(cyl(0.045, 0.045, 0.10, 8).rotateZ(Math.PI / 2), IRON, { y: 0.215, z: 0.44 }),
    part(box(0.03, 0.34, 0.04), WOOD_LIGHT, { y: 0.215, z: 0.44 }),
    part(box(0.03, 0.04, 0.34), WOOD_LIGHT, { y: 0.215, z: 0.44 }),
    ...[-0.22, 0.22].map((x) => part(box(0.055, 0.24, 0.055), WOOD, { x, y: 0.12, z: -0.32 })),
    ...[-1, 1].map((s) => limb([s * 0.24, 0.34, -0.64], [s * 0.08, 0.215, 0.44], 0.030, 0.026, WOOD)),
    part(box(0.50, 0.05, 0.66), WOOD_LIGHT, { y: 0.28, z: -0.02 }),
    part(box(0.50, 0.18, 0.045), WOOD_LIGHT, { y: 0.37, z: 0.29, rx: 0.22 }),
    part(box(0.50, 0.16, 0.045), WOOD_LIGHT, { y: 0.36, z: -0.33, rx: -0.18 }),
    ...[-0.24, 0.24].map((x) => part(box(0.045, 0.17, 0.64), WOOD, { x, y: 0.365, z: -0.02 })),
    part(ball(0.18, 1.15, 0.72, 1.25, 1), RAW_CLAY, { x: -0.04, y: 0.41, z: 0.02 }),
    part(ball(0.14, 1.05, 0.70, 1.05, 1), WET_CLAY, { x: 0.09, y: 0.40, z: -0.12 }),
  ]);

  // Người đội nón lá gánh đôi quang gánh đầy chum bình bằng đòn gánh tre
  const carrierParts = [
    ...[-1, 1].flatMap((s) => [
      part(box(0.084, 0.044, 0.155), WOOD, { x: s * 0.085, y: 0.022, z: s * 0.05 }),
      limb([s * 0.085, 0.044, s * 0.04], [s * 0.085, 0.42, 0], 0.052, 0.058, PANTS),
    ]),
    part(ball(0.13, 1.04, 0.78, 0.88, 0), PANTS, { y: 0.43 }),
    part(cyl(0.118, 0.135, 0.34, 8).scale(1, 1, 0.85), 0xffffff, { y: 0.60, tint: 1 }),
    part(ball(0.106, 0.96, 1.06, 0.96, 0), SKIN, { y: 0.86 }),
    part(cone(0.28, 0.17, 12), STRAW, { y: 1.01, rx: -0.05 }),
    part(cyl(0.282, 0.282, 0.016, 12), RATTAN, { y: 0.925, rx: -0.05 }),
    // Hai tay giữ đòn gánh trên vai
    ...[-1, 1].flatMap((s) => [
      limb([s * 0.12, 0.73, 0], [s * 0.23, 0.66, 0.08], 0.044, 0.038, 0xffffff, { tint: 1 }),
      limb([s * 0.23, 0.66, 0.08], [s * 0.28, 0.77, 0.02], 0.036, 0.028, SKIN),
    ]),
    // Đòn gánh tre hơi võng hai đầu
    limb([-0.58, 0.74, 0], [0, 0.79, 0], 0.024, 0.030, BAMBOO_NODE),
    limb([0, 0.79, 0], [0.58, 0.74, 0], 0.030, 0.024, BAMBOO_NODE),
  ];
  for (const s of [-1, 1]) {
    const bx = s * 0.55;
    for (const [dx, dz] of [[-0.14, -0.10], [0.14, -0.10], [0, 0.16]]) {
      carrierParts.push(limb([bx, 0.74, 0], [bx + dx, 0.30, dz], 0.011, 0.011, RATTAN));
    }
    carrierParts.push(
      part(cyl(0.20, 0.15, 0.075, 9), RATTAN, { x: bx, y: 0.27 }),
      part(cyl(0.075, 0.058, 0.14, 8), s < 0 ? GLAZE_CELADON : GLAZE_TERRACOTTA, { x: bx - 0.055, y: 0.37, z: -0.03 }),
      part(ball(0.068, 1, 1.2, 1, 0), GLAZE_BLUE_WHITE, { x: bx + 0.06, y: 0.37, z: 0.04 }),
      part(cyl(0.070, 0.070, 0.022, 8), COBALT_BAND, { x: bx + 0.06, y: 0.37, z: 0.04 }),
    );
  }

  return {
    woodPile: merge(logs),
    clayMound,
    wheelbarrow,
    carrier: merge(carrierParts),
  };
}

export function potteryModels() {
  return {
    ...kilnModels(),
    ...yardAndPotModels(),
    ...shedAndWheelModels(),
    ...yardGearAndCarrierModels(),
  };
}

function gradient(x, z, land) {
  return [
    (land.heightAt(x + 1, z) - land.heightAt(x - 1, z)) / 2,
    (land.heightAt(x, z + 1) - land.heightAt(x, z - 1)) / 2,
  ];
}

function validGround(x, z, h, land) {
  if (!Number.isFinite(h) || h <= 0.45 || h > 48) return false;
  const m = land.masksAt(x, z) ?? {};
  return !(
    (m.river ?? 0) >= 0.14 ||
    (m.road ?? 0) > 0.15 ||
    (m.forest ?? 0) > 0.40 ||
    (m.desert ?? 0) > 0.25 ||
    (m.cold ?? 0) > 0.35 ||
    (land.farmAt?.(x, z, m) ?? 0) > 0.08 // không dựng xưởng đè lên ruộng
  );
}

// Khoảng cách từ điểm khô (x, z) tới bờ sông gần nhất (ranh giới masksAt.river >= RIVER_WET)
function riverBankDist(x, z, land = LAND) {
  if ((land.masksAt(x, z)?.river ?? 0) >= RIVER_WET) return 0;
  let best = Infinity;
  for (let r = 1.5; r <= 42; r += 1.5) {
    if (r - 1.5 >= best) break;
    for (const [dx, dz] of DIRS32) {
      if ((land.masksAt(x + dx * r, z + dz * r)?.river ?? 0) >= RIVER_WET) {
        let lo = r - 1.5, hi = r;
        for (let k = 0; k < 6; k++) {
          const mid = (lo + hi) * 0.5;
          if ((land.masksAt(x + dx * mid, z + dz * mid)?.river ?? 0) >= RIVER_WET) hi = mid;
          else lo = mid;
        }
        best = Math.min(best, (lo + hi) * 0.5);
      }
    }
  }
  return best;
}

function groundFrame(x, z, r, yaw, land) {
  const y = land.heightAt(x, z);
  if (!validGround(x, z, y, land)) return null;
  const probeR = Math.max(0.35, r);
  const heights = [];
  for (const [dx, dz] of RING8) {
    const px = x + dx * probeR, pz = z + dz * probeR;
    const ph = land.heightAt(px, pz);
    if (!validGround(px, pz, ph, land)) return null;
    heights.push(ph);
  }
  const gx = (heights[2] - heights[6]) / (2 * probeR);
  const gz = (heights[0] - heights[4]) / (2 * probeR);
  if (Math.hypot(gx, gz) > MAX_GRADE + 0.06) return null;
  for (const [i, [dx, dz]] of RING8.entries()) {
    if (Math.abs(heights[i] - (y + (dx * gx + dz * gz) * probeR)) > FIT) return null;
  }
  const normal = new THREE.Vector3(-gx, 1, -gz).normalize();
  const q = new THREE.Quaternion()
    .setFromUnitVectors(UP, normal)
    .multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  const e = new THREE.Euler().setFromQuaternion(q);
  return { y, q, rx: e.x, yaw: e.y, rz: e.z };
}

export function planPotteryCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(
    Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ Math.imul(ctx.seed ?? 0, 374761393) ^ 0x51c7a9d3,
  );
  if (rnd() >= 1 / 5) return [];

  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  const cellRadius = CELL * Math.SQRT1_2;
  const clearings = (ctx.clearings ?? []).filter(
    (c) => Math.hypot(c.x - mx, c.z - mz) <= MAX_VILLAGE + cellRadius + (c.r ?? 0),
  );
  // Chỉ dựng xưởng gốm ở làng có nghề 'pottery'
  const potteryVillages = clearings.filter((c) => isVillage(c) && hasRole(c, 'pottery'));
  if (!potteryVillages.length) return [];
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
    for (const c of potteryVillages) {
      nearest = Math.min(nearest, Math.hypot(x - c.x, z - c.z));
    }
    if (nearest + r > MAX_VILLAGE) return false;
    return !sites.some((s) => Math.hypot(x - s.wx, z - s.wz) <= (s.radius ?? 0) + r);
  }

  const nChambers = 4 + Math.floor(rnd() * 3); // 4..6 khoang lò rồng
  const nCols = 6 + Math.floor(rnd() * 3); // 6..8 cột × 4 hàng = 24..32 chum vại bình chậu
  const glazeShift = Math.floor(rnd() * GLAZES.length);
  const typeShift = Math.floor(rnd() * 4);
  const carrierShirt = SHIRTS[Math.floor(rnd() * SHIRTS.length)];
  const potScales = Array.from({ length: 32 }, () => 0.82 + rnd() * 0.36);
  const potYaws = Array.from({ length: 32 }, () => rnd() * TAU);

  const POT_TYPES = ['potJar', 'potVat', 'potVase', 'potBasin'];
  const offsetVec = new THREE.Vector3();

  function tryBuild(ax, az) {
    if (!inVillageBand(ax, az, 5.2)) return null;
    const hCenter = land.heightAt(ax, az);
    if (!validGround(ax, az, hCenter, land)) return null;

    const centerBank = riverBankDist(ax, az, land);
    if (centerBank < MIN_RIVER_BANK || centerBank > MAX_RIVER_BANK) return null;

    const [gx0, gz0] = gradient(ax, az, land);
    const grade0 = Math.hypot(gx0, gz0);
    if (grade0 < MIN_GRADE || grade0 > MAX_GRADE) return null;

    // Trục +v đi thẳng lên dốc (hướng của lò rồng), trục +u chạy ngang sườn
    const upYaw = Math.atan2(gx0, gz0);
    const cs = Math.cos(upYaw), sn = Math.sin(upYaw);
    const toWorld = (u, v) => ({ x: ax + cs * u + sn * v, z: az - sn * u + cs * v });

    const items = [];
    const checkPoints = [];

    function place(type, u, v, r, localYaw = 0, s = 1, color) {
      const p = toWorld(u, v);
      if (!inVillageBand(p.x, p.z, r * s)) return null;
      const frame = groundFrame(p.x, p.z, r * s, upYaw + localYaw, land);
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
      if (color !== undefined) it.color = color;
      items.push(it);
      checkPoints.push([p.x, p.z]);
      return { it, frame };
    }

    // 1. Lò gốm bậc thang (lò rồng) leo dốc dọc u = -3.1: cửa lò -> 4..6 khoang vòm -> ống khói + khói
    const kilnSize = sizeOf('kilnChamber');
    const halfKiln = ((nChambers - 1) * CHAMBER_STEP * kilnSize) / 2;
    const mouthPlaced = place('kilnMouth', -3.1, -halfKiln - 0.82 * kilnSize, 0.42, 0, 1);
    if (!mouthPlaced) return null;

    let prevH = mouthPlaced.it.y;
    for (let i = 0; i < nChambers; i++) {
      const v = -halfKiln + i * CHAMBER_STEP * kilnSize;
      const ch = place('kilnChamber', -3.1, v, 0.47, 0, 1);
      if (!ch || !(ch.it.y > prevH + 0.025)) return null;
      prevH = ch.it.y;
    }

    const chimneyPlaced = place('kilnChimney', -3.1, halfKiln + 0.84 * kilnSize, 0.42, 0, 1);
    if (!chimneyPlaced || !(chimneyPlaced.it.y > prevH + 0.025)) return null;

    offsetVec.set(0, CHIMNEY_TOP * kilnSize, 0).applyQuaternion(chimneyPlaced.frame.q);
    for (let k = 0; k < 4; k++) {
      items.push({
        type: 'kilnSmoke',
        x: chimneyPlaced.it.x + offsetVec.x,
        y: chimneyPlaced.it.y + offsetVec.y,
        z: chimneyPlaced.it.z + offsetVec.z,
        rx: chimneyPlaced.it.rx,
        yaw: chimneyPlaced.it.yaw,
        rz: chimneyPlaced.it.rz,
        s: 1,
      });
    }

    // 2. Sân phơi đất nện và hàng chục chum, vại, bình, chậu nhiều cỡ, 3 màu men xếp thành hàng
    const yardU = 2.05, yardV = -1.55;
    if (!place('dryingYard', yardU, yardV, 1.95, 0, 1)) return null;

    const colGap = 0.48, rowGap = 0.50;
    for (let row = 0; row < 4; row++) {
      const potType = POT_TYPES[(row + typeShift) % 4];
      for (let col = 0; col < nCols; col++) {
        const idx = row * nCols + col;
        const u = yardU + (col - (nCols - 1) / 2) * colGap;
        const v = yardV + (row - 1.5) * rowGap;
        const s = potScales[idx % potScales.length];
        const glaze = GLAZES[(row + col + glazeShift) % GLAZES.length];
        if (!place(potType, u, v, 0.16, potYaws[idx % potYaws.length], s, glaze)) return null;
      }
    }

    // 3. Lán tre mái rạ, thợ gốm ngồi bên bàn xoay có bình quay, kệ gỗ bày bình phơi
    if (!place('bambooShed', 1.85, 2.45, 1.15, 0, 1)) return null;
    const wheelV = 2.24;
    if (!place('potter', 1.55, wheelV + 0.48 * sizeOf('potter'), 0.24, Math.PI, 1)) return null;
    const wheelPlaced = place('potterWheel', 1.55, wheelV, 0.24, 0, 1);
    if (!wheelPlaced) return null;

    offsetVec.set(0, WHEEL_TOP * wheelPlaced.it.s * sizeOf('potterWheel'), 0).applyQuaternion(wheelPlaced.frame.q);
    items.push({
      type: 'wheelPot',
      x: wheelPlaced.it.x + offsetVec.x,
      y: wheelPlaced.it.y + offsetVec.y,
      z: wheelPlaced.it.z + offsetVec.z,
      rx: wheelPlaced.it.rx,
      yaw: wheelPlaced.it.yaw,
      rz: wheelPlaced.it.rz,
      s: wheelPlaced.it.s,
    });

    if (!place('dryingShelf', 3.75, 2.45, 0.72, -Math.PI / 2, 1)) return null;

    // 4. Đống củi xếp gọn, đống đất sét, xe cút kít và người gánh gốm đi chậm qua lại
    if (!place('woodPile', -1.35, -halfKiln - 0.65, 0.68, 0.14, 1)) return null;
    if (!place('clayMound', -0.35, 2.65, 0.60, 0.35, 1)) return null;
    if (!place('wheelbarrow', -0.55, 1.15, 0.66, 0.42, 1)) return null;

    // Kiểm tra toàn bộ hành lang đi bộ của người gánh gốm dọc đường đồng mức v = 0.42
    for (const du of [-WALK_AMP, 0, WALK_AMP]) {
      const wp = toWorld(2.10 + du, 0.42);
      if (!inVillageBand(wp.x, wp.z, 0.62) || !groundFrame(wp.x, wp.z, 0.55, upYaw + Math.PI / 2, land)) {
        return null;
      }
      checkPoints.push([wp.x, wp.z]);
    }
    if (!place('carrier', 2.10, 0.42, 0.58, Math.PI / 2, 1, carrierShirt)) return null;

    // Đảm bảo mọi hạng mục đều nằm trong dải đất sét 8-40 đơn vị từ bờ sông
    for (const [px, pz] of checkPoints) {
      const dBank = riverBankDist(px, pz, land);
      if (dBank < MIN_RIVER_BANK || dBank > MAX_RIVER_BANK) return null;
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
      mx + (q % 2 ? 1 : -1) * (6 + rnd() * 5),
      mz + (q >= 2 ? 1 : -1) * (6 + rnd() * 5),
    ]);
  }
  for (const [dx, dz] of [[11, 0], [-11, 0], [0, 11], [0, -11]]) {
    candidates.push([mx + dx, mz + dz]);
  }

  for (const [ax, az] of candidates) {
    const items = tryBuild(ax, az);
    if (items) return items;
  }
  return [];
}

const ANIMATED = ['potterWheel', 'wheelPot', 'kilnSmoke', 'carrier'];

export class Pottery extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({
      name: 'Pottery',
      geos: potteryModels(),
      blend,
      swap: Object.fromEntries(Object.keys(CAPS).map((t) => [t, t])),
      cell: CELL,
      caps: CAPS, moving: ANIMATED,
      range: 84,
      fade: 60,
    });
    this.ctx = settlements;
    this.motion = new THREE.Matrix4();
    this._norm = new THREE.Vector3();
    this._qTilt = new THREE.Quaternion();
    this._qYaw = new THREE.Quaternion();
  }

  plan(cx, cz) {
    return planPotteryCell(cx, cz, this.ctx);
  }

  update(camera, time = performance.now() / 1000) {
    super.update(camera, time);
    if (!this.group.visible) return;

    const land = this.ctx?.land ?? LAND;
    const motion = this.motion;

    for (const type of ANIMATED) {
      const mesh = this.meshes[type];
      if (!mesh?.count) continue;
      let index = 0;
      for (const key of this.wanted) {
        const batch = this.cache.get(key)?.[type];
        if (!batch) continue;
        for (let j = 0; j < batch.n && index < mesh.count; j++, index++) {
          const m = this._m.fromArray(batch.mats, j * 16);
          const px = m.elements[12], pz = m.elements[14];

          if (type === 'potterWheel' || type === 'wheelPot') {
            // Bàn xoay và chiếc bình trên đó quay đồng tốc quanh trục đứng bàn xoay
            let bx = px, bz = pz;
            if (type === 'wheelPot') {
              bx -= m.elements[4] * WHEEL_TOP;
              bz -= m.elements[6] * WHEEL_TOP;
            }
            const phase = bx * 0.71 + bz * 1.13;
            motion.makeRotationY(WHEEL_OMEGA * time + phase);
            mesh.setMatrixAt(index, m.multiply(motion));
          } else if (type === 'kilnSmoke') {
            // 4 cụm khói xám bốc nối tiếp từ miệng ống khói gạch cuối lò
            const phase = px * 0.67 + pz * 1.09;
            const t = time * 0.42 + phase + (j % 4) / 4;
            const age = t - Math.floor(t);
            const scale = (0.52 + 1.15 * age) * Math.sin(Math.PI * age);
            motion
              .makeScale(scale, scale * 0.92, scale)
              .setPosition(
                0.30 * age * age,
                0.08 + age * 1.55,
                0.14 * age * Math.sin(1.8 * time + phase),
              );
            mesh.setMatrixAt(index, m.multiply(motion));
          } else {
            // Người gánh gốm đi chậm qua lại dọc sân xưởng, bám đúng độ cao địa hình heightAt
            const s = Math.hypot(m.elements[0], m.elements[1], m.elements[2]) || 1;
            const hLen = Math.hypot(m.elements[8], m.elements[10]) || 1;
            const dirX = m.elements[8] / hLen, dirZ = m.elements[10] / hLen;
            const baseYaw = Math.atan2(dirX, dirZ);

            const phase = px * 0.53 + pz * 0.79;
            const theta = WALK_OMEGA * time + phase;
            const travel = WALK_AMP * Math.sin(theta);
            const vel = Math.cos(theta);

            const wx = px + dirX * travel;
            const wz = pz + dirZ * travel;
            const wy = land.heightAt(wx, wz);

            const [gx, gz] = gradient(wx, wz, land);
            const turn = Math.PI * (0.5 - 0.5 * Math.tanh(vel * 8));
            const heading = baseYaw + turn;
            const stepBob = 0.012 * Math.abs(Math.sin(4.4 * time + phase)) * Math.abs(vel);
            const sway = 0.035 * Math.sin(4.4 * time + phase) * vel;

            this._norm.set(-gx, 1, -gz).normalize();
            this._qTilt.setFromUnitVectors(UP, this._norm);
            this._qYaw.setFromEuler(this._e.set(0, heading, sway));
            this._qTilt.multiply(this._qYaw);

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
