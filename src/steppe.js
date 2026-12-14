import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, RING8, TAU } from './scatter.js';
import { around, ball, box, cyl, limb } from './wonderkit.js';
import { farmAt, heightAt, masksAt, mulberry } from './world.js';

export const CELL = 44;
export const LAND = { heightAt, masksAt, farmAt };
// Tầm 76 đơn vị phủ tối đa 25 ô, kể cả khi cả 25 ô đều trúng seed.
const perCamp = {
  yurt: 4, smoke: 12, sheep: 16, sheepHead: 16, goat: 3, horse: 3, horseTail: 3,
  hitchingPost: 3, dog: 1, ovoo: 1, flag: 5, dryingLine: 1, cart: 1, milkPail: 1, haystack: 1, shepherd: 1,
};
export const CAPS = Object.fromEntries(Object.entries(perCamp).map(([type, count]) => [type, 25 * count]));

const CREAM = 0xfff0cf, WOOL = 0xfff7e5, INK = 0x332d37, WOOD = 0x8f5338, CEDAR = 0xd68a4e;
const BLUE = 0x3482b8, RED = 0xd95151, GOLD = 0xf3bf58, CORD = 0xe3bf82;
const FLAG_COLORS = [BLUE, 0xfff7df, RED, GOLD, 0x51af77];
const COATS = [0xad613c, 0x403946, 0xf5ecde];
const PIPE_TOP = 2.41, ARM_Y = 2.63;
const NECK = [0, 0.51, 0.27], TAIL = [0, 0.90, -0.52];

function yurtModel() {
  const parts = [
    part(cyl(1.49, 1.53, 1.20, 16), CREAM, { y: 0.60 }),
    part(cyl(0.27, 1.64, 0.72, 16), 0xffe7bc, { y: 1.54 }),
    part(cyl(0.30, 0.32, 0.08, 16), RED, { y: 1.91 }),
    part(cyl(0.10, 0.12, 0.48), 0x655761, { y: PIPE_TOP - 0.24 }),
    part(cyl(0.125, 0.12, 0.045), INK, { y: PIPE_TOP - 0.0225 }),
  ];
  for (const [y, r, h, color] of [[0.09, 1.54, 0.11, BLUE], [0.91, 1.52, 0.07, RED],
    [1.07, 1.51, 0.055, BLUE], [1.20, 1.64, 0.08, RED]]) {
    parts.push(part(cyl(r, r, h, 16), color, { y }));
  }
  for (let i = 0; i < 16; i++) {
    const a = (i + 0.5) * TAU / 16;
    parts.push(part(box(0.12, 0.12, 0.024).rotateZ(Math.PI / 4), BLUE,
      { x: 1.483 * Math.sin(a), y: 0.76, z: 1.483 * Math.cos(a), ry: a }));
  }
  parts.push(part(box(0.80, 1.05, 0.18), WOOD, { y: 0.525, z: 1.46 }),
    part(box(0.63, 0.94, 0.10), 0xe89444, { y: 0.47, z: 1.55 }),
    part(box(0.57, 0.065, 0.04), RED, { y: 0.75, z: 1.61 }),
    part(ball(0.045), GOLD, { x: 0.21, y: 0.48, z: 1.61 }));
  return merge(parts);
}

const feet = (w, l) => [[-w, -l], [-w, l], [w, -l], [w, l]];
const FEET = { sheep: feet(0.145, 0.24), goat: feet(0.105, 0.20), horse: feet(0.155, 0.35), dog: feet(0.092, 0.17) };

function legs(positions, height, radius, color, extra = {}) {
  const parts = [];
  for (const [x, z] of positions) {
    parts.push(part(cyl(radius, radius * 0.72, height, 6), color, { x, y: height / 2, z, ...extra }),
      part(cyl(radius * 0.78, radius * 0.89, 0.07, 6), INK, { x, y: 0.035, z }));
  }
  return parts;
}

function livestock() {
  const sheep = merge([
    ...legs(FEET.sheep, 0.47, 0.054, INK),
    part(ball(1, 0.276, 0.28, 0.41), WOOL, { y: 0.52 }),
    ...around(8, (a, i) => part(ball(1, 0.145, 0.153, 0.17, 0), i % 2 ? WOOL : CREAM,
      { x: 0.17 * Math.cos(a), y: 0.53 + 0.035 * (i % 2), z: 0.28 * Math.sin(a) })),
    part(ball(1, 0.105, 0.13, 0.10), CREAM, { y: 0.48, z: -0.37 }),
  ]);
  // Gốc ngay khớp cổ, trục +Z hướng tới mõm.
  const sheepHead = merge([
    part(ball(1, 0.125, 0.14, 0.23), INK, { z: 0.18 }),
    part(ball(1, 0.095, 0.083, 0.11), 0x4b4044, { y: -0.025, z: 0.36 }),
    part(ball(1, 0.143, 0.095, 0.14, 0), WOOL, { y: 0.102, z: 0.14 }),
    ...[-1, 1].flatMap(side => [
      part(ball(1, 0.104, 0.042, 0.065, 0).rotateZ(side * -0.28), INK, { x: side * 0.14, y: 0.045, z: 0.14 }),
      part(ball(0.018), GOLD, { x: side * 0.107, y: 0.035, z: 0.266 }),
    ]),
  ]);
  const goat = merge([
    ...legs(FEET.goat, 0.42, 0.041, WOOD),
    part(ball(1, 0.175, 0.20, 0.33), 0xb37949, { y: 0.46 }),
    limb([0, 0.46, 0.20], [0, 0.70, 0.34], 0.13, 0.09, WOOD),
    part(ball(1, 0.105, 0.12, 0.166), 0xbf8254, { y: 0.70, z: 0.37 }),
    limb([0, 0.64, 0.43], [0, 0.46, 0.41], 0.05, 0.008, INK),
    limb([0, 0.47, -0.26], [0, 0.62, -0.36], 0.062, 0.023, WOOD),
    ...[-1, 1].flatMap(s => [
      limb([s * 0.062, 0.78, 0.33], [s * 0.105, 0.90, 0.27], 0.034, 0.023, CREAM),
      limb([s * 0.105, 0.90, 0.27], [s * 0.11, 0.925, 0.18], 0.023, 0.005, CREAM),
      part(ball(1, 0.09, 0.038, 0.052, 0), WOOD, { x: s * 0.114, y: 0.73, z: 0.32 }),
    ]),
  ]);
  const coat = { tint: 1 };
  const horse = merge([
    ...legs(FEET.horse, 0.75, 0.066, 0xffffff, coat),
    part(ball(1, 0.246, 0.296, 0.575), 0xffffff, { y: 0.78, ...coat }),
    limb([0, 0.84, 0.31], [0, 1.33, 0.50], 0.20, 0.11, 0xffffff, coat),
    limb([0, 1.00, 0.24], [0, 1.40, 0.44], 0.098, 0.075, INK),
    part(ball(1, 0.125, 0.148, 0.255), 0xffffff, { y: 1.29, z: 0.64, rx: 0.30, ...coat }),
    part(cyl(0.122, 0.119, 0.046).rotateX(Math.PI / 2).scale(1, 0.95, 1), CEDAR, { y: 1.25, z: 0.76 }),
    ...[-1, 1].flatMap(s => [
      part(ball(1, 0.048, 0.105, 0.04, 0), 0xffffff, { x: 0.079 * s, y: 1.45, z: 0.52, ...coat }),
      part(ball(0.022), INK, { x: 0.116 * s, y: 1.31, z: 0.64 }),
    ]),
  ]);
  const horseTail = merge([limb([0, 0, 0], [0, -0.26, -0.12], 0.072, 0.09, INK),
    limb([0, -0.26, -0.12], [0.02, -0.58, -0.17], 0.09, 0.021, 0x493a40)]);
  // Cọc và dây buộc cùng mặt tựa với ngựa. Dây võng từ dây cương tới nút trên cọc.
  const hitchingPost = merge([
    part(cyl(0.056, 0.067, 0.86), CEDAR, { x: 0.25, y: 0.43, z: 1.52 }),
    limb([0.10, 1.25, 0.76], [0.18, 0.75, 1.10], 0.016, 0.015, CORD),
    limb([0.18, 0.75, 1.10], [0.25, 0.75, 1.52], 0.015, 0.016, CORD),
  ]);
  const dog = merge([
    ...legs(FEET.dog, 0.32, 0.041, CREAM),
    part(ball(1, 0.157, 0.15, 0.30), INK, { y: 0.34 }),
    part(ball(1, 0.137, 0.153, 0.128), WOOL, { y: 0.42, z: 0.21 }),
    part(ball(0.126), INK, { y: 0.54, z: 0.27 }),
    part(ball(1, 0.085, 0.067, 0.107), CREAM, { y: 0.51, z: 0.365 }),
    part(ball(0.037), INK, { y: 0.52, z: 0.455 }),
    ...[-1, 1].map(s => part(cyl(0, 0.064, 0.145, 4), INK, { x: s * 0.083, y: 0.65, z: 0.26 })),
    limb([0, 0.36, -0.23], [0, 0.52, -0.42], 0.066, 0.055, INK),
    limb([0, 0.52, -0.42], [0.01, 0.64, -0.43], 0.055, 0.014, WOOL),
  ]);
  return { sheep, sheepHead, goat, horse, horseTail, hitchingPost, dog };
}

function ovooModels() {
  const stones = [0x88979f, 0xa8b4b0, 0xc6c5b6, 0x72818b];
  const mound = [
    part(cyl(0.20, 0.84, 0.99, 9), stones[0], { y: 0.495 }),
    part(cyl(0.046, 0.068, 2.75), CEDAR, { y: 1.375 }),
    limb([-0.96, ARM_Y, 0], [0.96, ARM_Y, 0], 0.032, 0.032, WOOD),
    part(ball(0.084, 0.84, 1.2, 0.84), GOLD, { y: 2.78 }),
  ];
  for (let row = 0; row < 4; row++) {
    const r = 0.72 - 0.18 * row;
    mound.push(...around(10 - 2 * row, (angle, i) => {
      const a = angle + 0.49 * row, size = 0.30 - 0.036 * row;
      return part(ball(1, size * 1.18, 0.162, size, 0), stones[(i + row) % stones.length],
        { x: r * Math.sin(a), y: 0.145 + row * 0.235, z: r * Math.cos(a), ry: a });
    }));
  }
  // Nếp vải cong dần về phía đuôi. Mép trên nằm đúng trên trục phấp phới.
  const cloth = new THREE.PlaneGeometry(0.32, 0.50, 2, 3).translate(0, -0.25, 0);
  const pos = cloth.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setXYZ(i, x - y * 0.12, y, -y * (0.42 + 0.21 * Math.cos(16 * x + 5 * y)));
  }
  const front = part(cloth, 0xffffff, { tint: 1 });
  // Vật liệu chung chỉ vẽ mặt trước. Đảo thứ tự đỉnh để nhìn được cả mặt sau của vải.
  const back = cloth.clone();
  const indices = back.index.array;
  for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
  return { ovoo: merge(mound), flag: merge([front, part(back, 0xf7f1e1, { tint: 1 })]) };
}

function campGear() {
  const line = [limb([-1.31, 1.41, 0], [0, 1.29, 0], 0.018, 0.018, CORD),
    limb([0, 1.29, 0], [1.31, 1.41, 0], 0.018, 0.018, CORD)];
  for (const x of [-1.31, 1.31]) line.push(part(cyl(0.048, 0.068, 1.48), WOOD, { x, y: 0.74 }));
  for (const [i, x] of [-0.83, 0, 0.83].entries()) {
    const top = 1.30 + Math.abs(x) * 0.09;
    const rug = [part(box(0.59, 0.80, 0.046), [RED, BLUE, 0x50a288][i], { y: -0.4 }),
      part(box(0.19, 0.19, 0.054).rotateZ(Math.PI / 4), CREAM, { y: -0.40 })];
    for (const y of [-0.13, -0.68]) rug.push(part(box(0.591, 0.071, 0.054), GOLD, { y }));
    for (let j = -2; j <= 2; j++) rug.push(part(box(0.045, 0.10, 0.033), CORD, { x: j * 0.111, y: -0.82 }));
    line.push(merge(rug).rotateZ(-Math.sign(x) * 0.089).translate(x, top, 0));
  }
  const cart = [limb([-0.63, 0.42, 0], [0.63, 0.42, 0], 0.066, 0.066, WOOD)];
  for (const side of [-1, 1]) {
    const x = side * 0.58;
    cart.push(part(new THREE.TorusGeometry(0.375, 0.045, 5, 16).rotateY(Math.PI / 2), WOOD, { x, y: 0.42 }),
      limb([side * 0.32, 0.52, 0.47], [side * 0.32, 0.05, 1.52], 0.042, 0.035, CEDAR));
    for (let j = 0; j < 4; j++) {
      const a = j * Math.PI / 4, dy = 0.37 * Math.sin(a), dz = 0.37 * Math.cos(a);
      cart.push(limb([x, 0.42 - dy, -dz], [x, 0.42 + dy, dz], 0.025, 0.025, CEDAR));
    }
    cart.push(part(box(0.066, 0.29, 1.22), CEDAR, { x: side * 0.44, y: 0.68 }));
  }
  for (let j = -2; j <= 2; j++) cart.push(part(box(0.17, 0.077, 1.22), j % 2 ? CEDAR : WOOD,
    { x: j * 0.174, y: 0.50 }));
  cart.push(part(box(0.87, 0.29, 0.065), WOOD, { y: 0.68, z: -0.58 }));
  const milkPail = merge([
    part(cyl(0.223, 0.17, 0.35, 10), CEDAR, { y: 0.175 }),
    part(cyl(0.227, 0.226, 0.031, 10), 0x677e88, { y: 0.348 }),
    part(cyl(0.207, 0.207, 0.01, 10), WOOL, { y: 0.364 }),
    part(new THREE.TorusGeometry(0.215, 0.017, 5, 12, Math.PI), WOOD, { y: 0.335 }),
  ]);
  const haystack = merge([
    part(cyl(0.47, 0.70, 0.52, 9), 0xe0ad55, { y: 0.26 }),
    part(cyl(0.08, 0.51, 0.51, 9), 0xf3cb6a, { y: 0.76 }),
    ...around(11, a => limb([0.68 * Math.cos(a), 0.055, 0.68 * Math.sin(a)],
      [0.13 * Math.cos(a), 0.95, 0.13 * Math.sin(a)], 0.033, 0.016, GOLD)),
  ]);
  return { dryingLine: merge(line), cart: merge(cart), milkPail, haystack };
}

function shepherdModel() {
  const teal = 0x388c94, skin = 0xe7a579;
  const parts = [
    part(cyl(0.115, 0.185, 0.43).scale(1, 1, 0.82), teal, { y: 0.44 }),
    part(cyl(0.152, 0.119, 0.26).scale(1, 1, 0.83), teal, { y: 0.71 }),
    part(cyl(0.137, 0.138, 0.066).scale(1, 1, 0.85), RED, { y: 0.60 }),
    limb([-0.077, 0.81, 0.09], [0.097, 0.65, 0.068], 0.019, 0.014, GOLD),
    part(ball(0.125, 1, 1.09, 1), skin, { y: 0.938 }),
    part(cyl(0.19, 0.19, 0.043, 12), WOOD, { y: 1.042 }),
    part(cyl(0.079, 0.143, 0.14, 10), 0xe8b868, { y: 1.121 }),
    limb([-0.115, 0.78, 0], [-0.175, 0.54, 0.06], 0.069, 0.051, teal),
    part(ball(0.049), skin, { x: -0.176, y: 0.51, z: 0.065 }),
    limb([0.118, 0.78, 0], [0.203, 0.64, 0.06], 0.067, 0.055, teal),
    limb([0.203, 0.64, 0.06], [0.267, 0.77, 0.13], 0.055, 0.044, teal),
    part(ball(0.053), skin, { x: 0.269, y: 0.77, z: 0.13 }),
    limb([0.32, 0.009, 0.145], [0.245, 1.27, 0.12], 0.025, 0.021, WOOD),
  ];
  for (const x of [-0.078, 0.078]) {
    parts.push(part(cyl(0.056, 0.047, 0.27, 6), INK, { x, y: 0.17 }),
      part(box(0.101, 0.089, 0.154), WOOD, { x, y: 0.0445, z: 0.023 }));
  }
  return merge(parts);
}

export function steppeModels() {
  return { yurt: yurtModel(), smoke: part(ball(1, 0.135, 0.10, 0.12, 0), 0xe4dbd3),
    ...livestock(), ...ovooModels(), ...campGear(), shepherd: shepherdModel() };
}

const CAMP_RADIUS = 16, VILLAGE_GAP = 50, MAX_SLOPE = 0.15, FIT = 0.05;
const SUPPORTS = { ...FEET, yurt: RING8.map(([x, z]) => [1.53 * x, 1.53 * z]),
  horse: [...FEET.horse, [0.25, 1.52]], dryingLine: [[-1.31, 0], [1.31, 0]],
  cart: [[-0.58, 0], [0.58, 0]], shepherd: [[-0.078, 0], [0.078, 0], [0.32, 0.145]] };

function layout(rnd) {
  const plots = [];
  function reserve(type, u, v, r, yaw, s = 1, color) {
    if (plots.some(p => Math.hypot(u - p.u, v - p.v) < r * s + p.radius + 0.30)) return false;
    plots.push({ type, u, v, radius: r * s, yaw, s, color });
    return true;
  }
  const tents = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < tents; i++) {
    const a = Math.PI * i / (tents - 1), r = 5.4 + rnd() * 0.42;
    const u = r * Math.cos(a), v = -r * Math.sin(a);
    reserve('yurt', u, v, 1.69, Math.atan2(-u, 0.8 - v) + (rnd() - 0.5) * 0.24, 0.94 + rnd() * 0.12);
  }
  reserve('ovoo', 0, 5.8, 1.07, 0);
  reserve('dryingLine', -3.7, 3.7, 1.41, -0.34);
  reserve('cart', 3.4, 3.6, 1.61, 0.57);
  reserve('milkPail', 0.95, -1.30, 0.24, rnd() * TAU);
  reserve('haystack', -1.8, -0.82, 0.74, rnd() * TAU);
  reserve('dog', 6.2, 5.5, 0.52, 0.4);
  reserve('shepherd', 6.7, 7.2, 0.40, 0.7);
  const horses = 2 + Math.floor(rnd() * 2), firstCoat = Math.floor(rnd() * COATS.length);
  for (let i = 0; i < horses; i++) {
    reserve('horse', -9.7, (i - (horses - 1) / 2) * 4.1, 1.63, Math.PI / 2 + (rnd() - 0.5) * 0.36,
      1, COATS[(i + firstCoat) % COATS.length]);
  }
  // Cừu và dê chia khoảng cỏ phía ngoài, chừa lối giữa các lều và tránh cả dây buộc ngựa.
  const sheep = 8 + Math.floor(rnd() * 9), goats = 2 + Math.floor(rnd() * 2);
  for (let i = 0; i < sheep + goats; i++) {
    let placed = false;
    for (let attempt = 0; attempt < 48 && !placed; attempt++) {
      const a = rnd() * TAU, r = 8 + rnd() * 6.8;
      placed = reserve(i < sheep ? 'sheep' : 'goat', Math.sin(a) * r, Math.cos(a) * r,
        i < sheep ? 0.77 : 0.55, rnd() * TAU, 0.86 + 0.17 * rnd());
    }
    if (!placed) return [];
  }
  return plots;
}

function meadowHeight(x, z, land) {
  const m = land.masksAt(x, z);
  if (m.forest > 0.15 || (m.red ?? 0) > 0.4 || m.desert > 0.12 || m.cold > 0.5
    || m.road > 0.12 || m.river > 0.09 || (land.farmAt?.(x, z, m) ?? 0) > 0.08) return NaN;
  const y = land.heightAt(x, z);
  return y > 0.45 ? y : NaN;
}

const UP = new THREE.Vector3(0, 1, 0);

// Mặt phẳng tựa qua tâm và độ dốc đo từ bốn phía. Bỏ vị trí nếu có bục hoặc hõm ở mép.
function groundFrame(x, z, r, yaw, land) {
  const y = meadowHeight(x, z, land);
  if (!Number.isFinite(y)) return null;
  const heights = RING8.map(([dx, dz]) => meadowHeight(x + dx * r, z + dz * r, land));
  const gx = (heights[2] - heights[6]) / (2 * r), gz = (heights[0] - heights[4]) / (2 * r);
  if (!(Math.hypot(gx, gz) <= MAX_SLOPE)) return null;
  for (const [i, [dx, dz]] of RING8.entries()) {
    if (!(Math.abs(heights[i] - y - (dx * gx + dz * gz) * r) < FIT)) return null;
  }
  const normal = new THREE.Vector3(-gx, 1, -gz).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, normal)
    .multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  return { y, q };
}

function seatPlot(p, x, z, land) {
  const base = groundFrame(x, z, p.radius, p.yaw, land);
  if (!base) return null;
  const offset = new THREE.Vector3();
  for (const [u, v] of SUPPORTS[p.type] ?? []) {
    offset.set(u * p.s, 0, v * p.s).applyQuaternion(base.q);
    const h = meadowHeight(x + offset.x, z + offset.z, land);
    if (!(Math.abs(h - base.y - offset.y) < FIT)) return null;
  }
  return { p, x, z, ...base };
}

// flat tập trung quanh nền thành phố. Ở ô sát rìa, tìm một khoảnh cỏ liền nhau
// bên ngoài tiếp tuyến của nền nhà, để cả trại nằm cùng phía với đồng trống.
function fitPasture(plots, cx, cz, sites, clearings, land, rnd) {
  const side = 32, step = CELL / side, grid = new Map();
  const boundaries = sites.map(c => {
    const dx = (cx + 0.5) * CELL - c.wx, dz = (cz + 0.5) * CELL - c.wz;
    const d = Math.hypot(dx, dz) || 1;
    return { ...c, nx: dx / d, nz: dz / d };
  });
  for (let i = 0; i < side * side; i++) {
    const col = i % side, row = Math.floor(i / side);
    const u = (col + 0.5 + (rnd() - 0.5) * 0.42) * step, v = (row + 0.5 + (rnd() - 0.5) * 0.42) * step;
    const x = cx * CELL + u, z = cz * CELL + v;
    let room = Math.min(u, v, CELL - u, CELL - v) - 0.30;
    for (const c of boundaries) room = Math.min(room, (x - c.wx) * c.nx + (z - c.wz) * c.nz - (c.radius ?? 0));
    if (room < 0.24) continue;
    const h = meadowHeight(x, z, land);
    if (!Number.isFinite(h)) continue;
    for (const c of clearings) room = Math.min(room, Math.hypot(c.x - x, c.z - z) - (c.r ?? 0) - VILLAGE_GAP);
    if (room >= 0.24) grid.set(i, { x, z, h, room });
  }
  // Các cụm liên thông bốn hướng ngăn đàn cừu bị tách sang bờ sông hoặc bên kia đường.
  let pasture = [];
  for (const [start, point] of grid) {
    const keys = [start], patch = [point];
    grid.delete(start);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i], col = k % side;
      for (const next of [col > 0 ? k - 1 : -1, col + 1 < side ? k + 1 : -1, k - side, k + side]) {
        const neighbor = grid.get(next);
        if (!neighbor || Math.abs(neighbor.h - patch[i].h) > MAX_SLOPE * Math.hypot(neighbor.x - patch[i].x, neighbor.z - patch[i].z)) continue;
        keys.push(next);
        patch.push(neighbor);
        grid.delete(next);
      }
    }
    if (patch.length > pasture.length) pasture = patch;
  }
  if (pasture.length < plots.length) return [];
  const seats = [];
  // Giữ chỗ cho vật lớn trước, ưu tiên điểm gần bố cục ban đầu của trại.
  for (const p of [...plots].sort((a, b) => b.radius - a.radius)) {
    const distance = v => (v.x - p.x) ** 2 + (v.z - p.z) ** 2;
    pasture.sort((a, b) => distance(a) - distance(b));
    let seat;
    for (const v of pasture) {
      if (v.room < p.radius || seats.some(s => {
        const gap = p.type === 'yurt' && s.p.type === 'yurt' ? 1.35 : 0.30;
        return Math.hypot(s.x - v.x, s.z - v.z) < s.p.radius + p.radius + gap;
      })) continue;
      seat = seatPlot(p, v.x, v.z, land);
      if (seat) break;
    }
    if (!seat) return [];
    seats.push(seat);
  }
  return seats;
}

function campItems(seats) {
  const items = [], offset = new THREE.Vector3(), e = new THREE.Euler();
  for (const { p, x, y, z, q } of seats) {
    e.setFromQuaternion(q);
    function put(type, local = [0, 0, 0], color) {
      offset.fromArray(local).multiplyScalar(p.s).applyQuaternion(q);
      const it = { type, x: x + offset.x, y: y + offset.y, z: z + offset.z,
        rx: e.x, yaw: e.y, rz: e.z, s: p.s };
      if (color !== undefined) it.color = color;
      items.push(it);
    }
    put(p.type, undefined, p.color);
    if (p.type === 'yurt') {
      for (let i = 0; i < 3; i++) put('smoke', [0, PIPE_TOP, 0]);
    } else if (p.type === 'sheep') {
      put('sheepHead', NECK);
    } else if (p.type === 'horse') {
      put('horseTail', TAIL);
      put('hitchingPost');
    } else if (p.type === 'ovoo') {
      FLAG_COLORS.forEach((color, i) => put('flag', [(i - 2) * 0.37, ARM_Y, 0], color));
    }
  }
  return items;
}

export function planSteppeCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(Math.imul(cx, 668265263) ^ Math.imul(cz, 2246822519) ^ 0x5e771e ^ (ctx.seed ?? 0));
  if (rnd() >= 1 / 8) return [];
  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  const ox = mx + (rnd() - 0.5) * 4, oz = mz + (rnd() - 0.5) * 4;
  const villages = (ctx.clearings ?? []).filter(c =>
    Math.hypot(c.x - mx, c.z - mz) < (c.r ?? 0) + VILLAGE_GAP + CELL * Math.SQRT1_2);
  if (villages.some(c => Math.hypot(c.x - ox, c.z - oz) < (c.r ?? 0) + VILLAGE_GAP + CAMP_RADIUS)) return [];
  const towns = (ctx.sites ?? []).filter(c => Math.hypot(c.wx - mx, c.wz - mz) < (c.radius ?? 0) + CELL * Math.SQRT1_2);
  const center = meadowHeight(ox, oz, land);
  const open = Number.isFinite(center) && RING8.every(([dx, dz]) =>
    Math.abs(meadowHeight(ox + dx * CAMP_RADIUS, oz + dz * CAMP_RADIUS, land) - center) <= CAMP_RADIUS * MAX_SLOPE);
  if (!open && !towns.length) return [];
  const yaw = rnd() * TAU, cs = Math.cos(yaw), sn = Math.sin(yaw);
  const plots = layout(rnd).map(p => ({ ...p, yaw: yaw + p.yaw,
    x: ox + cs * p.u + sn * p.v, z: oz - sn * p.u + cs * p.v }));
  if (!plots.length) return [];
  if (open && towns.every(c => Math.hypot(c.wx - ox, c.wz - oz) >= (c.radius ?? 0) + CAMP_RADIUS)) {
    // Lều phải đứng vững; gia súc hay đồ lặt vặt không có chỗ thì bỏ riêng món đó.
    const seats = plots.map(p => [p, seatPlot(p, p.x, p.z, land)]);
    if (seats.every(([p, seat]) => seat || p.type !== 'yurt')) {
      return campItems(seats.map(([, seat]) => seat).filter(Boolean));
    }
  }
  return towns.length ? campItems(fitPasture(plots, cx, cz, towns, villages, land, rnd)) : [];
}

const MOVING = ['sheepHead', 'horseTail', 'flag', 'smoke'];

export class Steppe extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({ name: 'Steppe', geos: steppeModels(), blend, swap: Object.fromEntries(Object.keys(CAPS).map(t => [t, t])),
      cell: CELL, caps: CAPS, range: 76, fade: 55 });
    this.ctx = settlements;
    this.camps = new Map();
    this.motion = new THREE.Matrix4();
  }

  // Vòng tròn bao trại của ô (cx, cz), hoặc null. Lớp cây dùng để chừa trống quanh trại.
  camp(cx, cz) {
    const key = `${cx},${cz}`;
    if (!this.camps.has(key)) {
      const items = this.plan(cx, cz);
      let ring = null;
      if (items.length) {
        const x = items.reduce((a, p) => a + p.x, 0) / items.length, z = items.reduce((a, p) => a + p.z, 0) / items.length;
        ring = { x, z, r: Math.max(...items.map(p => Math.hypot(p.x - x, p.z - z))) + 3 };
      }
      this.camps.set(key, ring);
    }
    return this.camps.get(key);
  }

  campAt(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ring = this.camp(cx + dx, cz + dz);
        if (ring && Math.hypot(ring.x - x, ring.z - z) < ring.r) return true;
      }
    }
    return false;
  }

  plan(cx, cz) {
    return planSteppeCell(cx, cz, this.ctx);
  }

  update(camera, time = performance.now() / 1000) {
    super.update(camera, time);
    if (!this.group.visible) return;
    // Ma trận nghỉ trong cache giữ cả độ nghiêng mặt đất. Ghép chuyển động trong hệ của
    // khớp, theo đúng thứ tự CellScatter đã chép từng ô vào instanceMatrix.
    for (const type of MOVING) {
      const mesh = this.meshes[type];
      if (!mesh.count) continue;
      let index = 0;
      for (const key of this.wanted) {
        const batch = this.cache.get(key)?.[type];
        if (!batch) continue;
        for (let j = 0; j < batch.n && index < mesh.count; j++, index++) {
          const m = this._m.fromArray(batch.mats, j * 16);
          const phase = m.elements[12] * 0.76 + m.elements[14] * 1.17;
          const motion = this.motion;
          if (type === 'sheepHead') {
            motion.makeRotationX(0.73 + 0.53 * Math.sin(1.42 * time + phase));
          } else if (type === 'horseTail') {
            motion.makeRotationZ(0.43 * Math.sin(2.55 * time + phase));
          } else if (type === 'flag') {
            motion.makeRotationX(-0.35 + 0.34 * Math.sin(3.8 * time + phase) + 0.13 * Math.sin(7.1 * time + phase * 2));
          } else {
            // Ba cụm khói chung miệng ống, cách nhau một phần ba chu kỳ.
            const t = time * 0.38 + phase + (j % 3) / 3, age = t - Math.floor(t);
            const scale = (0.55 + age) * Math.sin(Math.PI * age);
            motion.makeScale(scale, scale, scale).setPosition(0.38 * age * age, 0.09 + age * 1.12,
              age * 0.084 * Math.sin(time + phase));
          }
          mesh.setMatrixAt(index, m.multiply(motion));
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
