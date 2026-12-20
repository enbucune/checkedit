// Chợ quê. Trong hệ trục của chợ, +Z đi từ cổng vào cuối chợ, X đi ngang hai dãy.
import { sizeOf } from './worldScale.js';
import * as THREE from 'three';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { GATE_R, villageGate } from './banyan.js';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { farmAt, heightAt, masksAt, mulberry } from './world.js';

export const CELL = 48;
export const LAND = { heightAt, masksAt, farmAt };
const stalls = ['fruitStall', 'vegetableStall', 'fishStall', 'riceStall', 'potteryStall', 'flowerStall', 'phoStall'];
const walkers = ['basketShopper', 'shoulderCarrier', 'mother', 'runningChild', 'bikePusher'];
const perMarket = {
  ...Object.fromEntries(stalls.map(type => [type, 2])),
  basketShopper: 3, shoulderCarrier: 3, mother: 1, runningChild: 1, bikePusher: 1,
  choppingArm: 2, ladlingArm: 2, stoveSteam: 2, marketGate: 1, aisleAwning: 1,
  handBasket: 2, crate: 2, cargoTricycle: 1, roosterCage: 1, sleepingDog: 1,
};
export const CAPS = Object.fromEntries(Object.entries(perMarket).map(([type, count]) => [type, 16 * count]));

const WOOD = 0x965f43, BAMBOO = 0xc7ac64, STRAW = 0xf3d18b, CORD = 0x92673b;
const INK = 0x343b4b, SKIN = 0xf4bd97, CREAM = 0xffefce, METAL = 0xa9c5c8;
const RED = 0xe96050, JADE = 0x328e79, BLUE = 0x418db6, GOLD = 0xf0b341;
const ROW = 4, PITCH = 3.25, FRONT = 0.80, EAVE = 1.78;
const block = (x, y, z, w, h, d, color) => part(box(w, h, d), color, { x, y, z });
const oval = (x, y, z, w, h, d, color) => part(ball(1, w, h, d, 0), color, { x, y, z });
const pot = (x, y, z, top, base, h, color) => part(cyl(top, base, h, 10), color, { x, y: y + h / 2, z });
const stick = (a, b, r, color) => limb(a, b, r, r, color, {}, 6);
const hoop = (x, y, z, radius, tube, color) =>
  part(new THREE.TorusGeometry(radius, tube, 4, 12).rotateX(Math.PI / 2), color, { x, y, z });

function basket(handle = false) {
  const parts = [pot(0, 0, 0, 0.24, 0.16, 0.25, BAMBOO), pot(0, 0.25, 0, 0.214, 0.214, 0.004, WOOD)];
  for (const [y, r] of [[0.08, 0.19], [0.18, 0.22], [0.255, 0.24]]) parts.push(hoop(0, y, 0, r, 0.014, STRAW));
  if (handle) parts.push(part(new THREE.TorusGeometry(0.23, 0.019, 4, 12, Math.PI), CORD, { y: 0.25 }));
  return merge(parts);
}

function crate() {
  const parts = [block(0, 0.04, 0, 0.72, 0.08, 0.54, WOOD)];
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) parts.push(block(s * 0.32, 0.24, t * 0.22, 0.06, 0.48, 0.06, WOOD));
    for (const y of [0.14, 0.32, 0.45]) {
      parts.push(block(0, y, s * 0.255, 0.72, 0.10, 0.04, BAMBOO), block(s * 0.345, y, 0, 0.04, 0.10, 0.50, BAMBOO));
    }
  }
  return merge(parts);
}

function stool() {
  return merge([block(0, 0.27, 0, 0.34, 0.065, 0.32, WOOD),
    ...[-1, 1].flatMap(x => [-1, 1].map(z => stick([x * 0.14, 0, z * 0.13], [x * 0.11, 0.26, z * 0.10], 0.026, BAMBOO))),
  ]);
}

// Áo bà ba cài khuy trước, quần sẫm, vành nón hai lớp. Người nhìn theo +Z.
function person(shirt, seated, hands, working = false) {
  const hip = seated ? 0.35 : 0.48, shoulder = hip + 0.29;
  const parts = [
    part(cyl(0.138, 0.158, 0.36, 8).scale(1, 1, 0.77), shirt, { y: hip + 0.14 }),
    oval(0, hip + 0.45, 0.015, 0.115, 0.14, 0.115, SKIN),
    oval(0, hip + 0.46, -0.045, 0.12, 0.13, 0.10, INK),
    part(cone(0.29, 0.19, 12), STRAW, { y: hip + 0.61 }),
    hoop(0, hip + 0.52, 0, 0.273, 0.012, BAMBOO),
    stick([-0.105, hip + 0.52, 0.04], [0, hip + 0.34, 0.06], 0.009, RED),
    stick([0, hip + 0.34, 0.06], [0.105, hip + 0.52, 0.04], 0.009, RED),
  ];
  for (const y of [0.12, 0.20, 0.28]) parts.push(oval(0, hip + y, 0.11, 0.012, 0.012, 0.008, CREAM));
  for (const s of [-1, 1]) {
    const knee = [s * 0.105, seated ? 0.30 : 0.23, seated ? 0.20 : s * 0.075];
    const foot = [s * 0.105, 0.045, seated ? 0.23 : s * 0.135];
    parts.push(stick([s * 0.075, hip, 0], knee, 0.066, INK), stick(knee, foot, 0.054, INK),
      oval(foot[0], 0.045, foot[2] + 0.04, 0.064, 0.048, 0.105, WOOD));
    const elbow = [s * 0.18, shoulder + (s === 1 && working === 'ladle' ? 0.055 : -0.11), 0.11];
    parts.push(stick([s * 0.11, shoulder, 0], elbow, 0.052, shirt));
    if (working && s === 1) continue;
    const hand = hands[s === -1 ? 0 : 1];
    parts.push(stick(elbow, hand, 0.034, SKIN), oval(...hand, 0.04, 0.042, 0.04, SKIN));
  }
  if (seated) parts.push(stool());
  return merge(parts);
}

// Khung xe ghép tam giác. Xe ba gác có trục sau rộng đỡ thùng hàng.
function cycle(tricycle) {
  const parts = [];
  const r = tricycle ? 0.34 : 0.31, axle = r + 0.024;
  const wheel = (x, z) => {
    parts.push(part(new THREE.TorusGeometry(r, 0.025, 5, 16).rotateY(Math.PI / 2), INK, { x, y: axle, z }));
    for (let k = 0; k < 4; k++) {
      const dy = r * Math.cos(k * Math.PI / 4), dz = r * Math.sin(k * Math.PI / 4);
      parts.push(stick([x, axle - dy, z - dz], [x, axle + dy, z + dz], 0.01, METAL));
    }
  };
  wheel(0, 0.58);
  if (tricycle) { wheel(-0.48, -0.56); wheel(0.48, -0.56); }
  else wheel(0, -0.56);
  const rear = [0, axle, -0.56], crank = [0, 0.28, -0.04], seat = [0, 0.73, -0.13], fork = [0, 0.77, 0.40];
  for (const [a, b] of [[rear, seat], [rear, crank], [seat, crank], [crank, fork], [seat, fork], [fork, [0, axle, 0.58]]]) {
    parts.push(stick(a, b, 0.027, JADE));
  }
  parts.push(block(0, 0.76, -0.13, 0.17, 0.05, 0.24, INK),
    stick(fork, [0, 0.91, 0.37], 0.021, METAL), stick([-0.23, 0.91, 0.37], [0.23, 0.91, 0.37], 0.023, INK));
  if (tricycle) {
    parts.push(stick([-0.48, axle, -0.56], [0.48, axle, -0.56], 0.052, METAL),
      crate().scale(1.45, 0.85, 1.95).translate(0, 0.56, -0.65));
  } else parts.push(block(0, 0.65, -0.58, 0.36, 0.045, 0.44, METAL),
    basket().translate(0, 0.67, -0.58), oval(0, 0.93, -0.58, 0.17, 0.12, 0.15, JADE));
  return merge(parts);
}

function shoppers() {
  const carrying = [[-0.19, 0.39, 0.12], [0.22, 0.52, 0.12]];
  const shopper = shirt => merge([person(shirt, false, carrying), basket(true).scale(0.72, 0.72, 0.72).translate(0.30, 0.18, 0.12)]);
  const yoke = [person(BLUE, false, [[-0.19, 0.42, 0.13], [0.15, 0.80, 0.23]])];
  for (const s of [-1, 1]) {
    yoke.push(stick([0.15, 0.81, 0], [0.15, 0.74, s * 0.70], 0.027, BAMBOO));
    for (const x of [-0.15, 0.15]) yoke.push(stick([0.15, 0.74, s * 0.70], [0.15 + x, 0.32, s * 0.70], 0.011, CORD));
    yoke.push(basket().scale(0.8, 0.8, 0.8).translate(0.15, 0.12, s * 0.70),
      oval(0.15, 0.33, s * 0.70, 0.15, 0.10, 0.15, s > 0 ? JADE : GOLD));
  }
  return {
    basketShopper: shopper(0x9d70a8), mother: shopper(RED),
    runningChild: person(GOLD, false, [[-0.16, 0.67, 0.25], [0.19, 0.56, -0.14]]).scale(0.69, 0.69, 0.69),
    shoulderCarrier: merge(yoke),
    bikePusher: merge([person(JADE, false, [[-0.25, 0.91, 0.37], [0.16, 0.42, 0.07]]).translate(0.47, 0, 0), cycle(false)]),
  };
}

function stallFrame(color, stripe) {
  const parts = [];
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = s * 1.20, z = t * FRONT, h = EAVE + (t < 0 ? 0.27 : 0);
      parts.push(stick([x, -0.05, z], [x, h, z], 0.048, BAMBOO),
        pot(x, h - 0.11, z, 0.058, 0.058, 0.055, CORD),
        stick([s * 0.97, -0.045, 0.17 + t * 0.24], [s * 0.97, 0.53, 0.17 + t * 0.24], 0.043, WOOD));
    }
    parts.push(stick([-1.27, s > 0 ? EAVE : EAVE + 0.27, s * FRONT],
      [1.27, s > 0 ? EAVE : EAVE + 0.27, s * FRONT], 0.04, BAMBOO));
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.39, paint = stripe && i % 2 ? CREAM : color;
    parts.push(part(box(0.39, 0.038, 1.93).rotateX(0.167), paint, { x, y: EAVE + 0.17 }),
      block(x, EAVE - 0.059, 0.945, 0.39, 0.15, 0.032, paint));
  }
  for (let i = 0; i < 6; i++) parts.push(block(0, 0.535, -0.14 + i * 0.12, 2.20, 0.065, 0.115, i % 2 ? BAMBOO : STRAW));
  return parts;
}

function bowl(x, y, z, r, color, filling) {
  return [pot(x, y, z, r, r * 0.50, r * 0.75, color), pot(x, y + r * 0.75, z, r * 0.87, r * 0.87, 0.006, filling)];
}

function fish(x, y, z) {
  return [oval(x, y, z, 0.14, 0.065, 0.055, METAL),
    part(cone(0.07, 0.12, 3).rotateZ(-Math.PI / 2), 0x78a2ac, { x: x - 0.14, y, z }),
    oval(x + 0.079, y + 0.03, z + 0.03, 0.015, 0.014, 0.012, INK)];
}

function merchandise(type) {
  const parts = [], y = 0.568;
  switch (type) {
    case 'fruitStall':
      for (const [cx, color, w] of [[-0.72, 0x9ac949, 0.15], [0.02, 0xf4ae32, 0.11]]) {
        for (const [x, z, h] of [[-0.13, 0.04, 0], [0.13, 0.04, 0], [0, 0.25, 0], [0, 0.12, 0.17]]) {
          parts.push(oval(cx + x, y + 0.13 + h, z + 0.04, w, 0.15, 0.14, color));
        }
      }
      for (let i = 0; i < 5; i++) {
        const x = 0.55 + i * 0.065;
        parts.push(stick([x - 0.04, y + 0.13, 0.03], [x, y + 0.045, 0.16], 0.038, GOLD),
          stick([x, y + 0.045, 0.16], [x + 0.03, y + 0.12, 0.28], 0.036, 0xf8d750));
      }
      break;
    case 'vegetableStall':
      for (const x of [-0.85, -0.48, -0.11]) {
        for (const s of [-1, 0, 1]) parts.push(stick([x, y + 0.05, -0.02], [x + s * 0.06, y + 0.09, 0.24], 0.032, 0x92bc61),
          oval(x + s * 0.066, y + 0.13, 0.29, 0.082, 0.09, 0.16, s ? JADE : 0x68ad54));
        parts.push(block(x, y + 0.09, 0.05, 0.12, 0.036, 0.033, STRAW));
      }
      for (const x of [0.38, 0.80]) {
        for (let k = 0; k < 6; k++) parts.push(oval(x + 0.076 * Math.cos(k * TAU / 6), y + 0.14,
          0.13 + 0.076 * Math.sin(k * TAU / 6), 0.13, 0.15, 0.13, 0xeb852f));
        parts.push(pot(x, y + 0.22, 0.13, 0.024, 0.034, 0.10, JADE));
      }
      break;
    case 'fishStall':
      parts.push(...bowl(-0.73, y, 0.14, 0.28, BLUE, 0x73b9bf), ...fish(-0.72, y + 0.23, 0.14),
        ...bowl(0.73, y, 0.15, 0.28, BAMBOO, WOOD), ...fish(0.67, y + 0.24, 0.09), ...fish(0.79, y + 0.25, 0.24),
        block(0.18, y + 0.026, 0.04, 0.56, 0.052, 0.32, WOOD), ...fish(0.18, y + 0.09, 0.04));
      break;
    case 'riceStall':
      for (const x of [-0.82, -0.36, 0.10]) {
        parts.push(oval(x, y + 0.17, 0.15, 0.23, 0.23, 0.22, STRAW),
          pot(x, y + 0.32, 0.15, 0.075, 0.045, 0.09, BAMBOO), hoop(x, y + 0.33, 0.15, 0.052, 0.014, CORD));
      }
      parts.push(...bowl(0.69, y, 0.15, 0.28, WOOD, CREAM), oval(0.69, y + 0.22, 0.15, 0.24, 0.16, 0.24, CREAM));
      break;
    case 'potteryStall':
      for (const [x, size, glaze] of [[-0.8, 0.24, WOOD], [-0.23, 0.28, 0x559b97], [0.30, 0.19, 0xbd7550]]) {
        parts.push(oval(x, y + size, 0.12, size, size * 1.18, size, glaze), ...bowl(x, y + size * 1.8, 0.12, size * 0.62, glaze, INK));
      }
      for (let i = 0; i < 3; i++) parts.push(...bowl(0.78, y + i * 0.065, 0.18, 0.17, BLUE, CREAM));
      break;
    case 'flowerStall':
      for (const [x, petal] of [[-0.73, RED], [0, GOLD], [0.72, 0xeb8bbb]]) {
        parts.push(pot(x, y, 0.13, 0.15, 0.11, 0.24, BLUE));
        for (let k = 0; k < 5; k++) {
          const a = k * TAU / 5, ex = x + Math.sin(a) * 0.17, ez = 0.14 + Math.cos(a) * 0.14, ey = y + 0.43 + (k % 2) * 0.10;
          parts.push(stick([x, y + 0.20, 0.13], [ex, ey, ez], 0.013, JADE));
          for (let j = 0; j < 4; j++) parts.push(oval(ex + 0.054 * Math.cos(j * Math.PI / 2), ey, ez + 0.054 * Math.sin(j * Math.PI / 2), 0.058, 0.045, 0.058, petal));
          parts.push(oval(ex, ey + 0.026, ez, 0.038, 0.04, 0.038, GOLD));
        }
      }
      break;
    case 'phoStall':
      parts.push(pot(0.20, y, 0.10, 0.23, 0.19, 0.10, 0x964735), pot(0.20, y + 0.10, 0.10, 0.248, 0.22, 0.23, METAL),
        hoop(0.20, y + 0.33, 0.10, 0.247, 0.02, INK), pot(0.20, y + 0.33, 0.10, 0.225, 0.225, 0.009, 0xcb904e),
        stool().translate(0.82, 0, 1.02), stool().translate(-0.78, 0, 1.02));
      for (const x of [-0.84, -0.50, 0.77]) parts.push(...bowl(x, y, 0.12, 0.135, BLUE, CREAM));
      break;
  }
  return parts;
}

function gate() {
  const parts = [block(0, 2.24, 0, 1.66, 0.55, 0.10, WOOD)];
  for (const s of [-1, 1]) {
    parts.push(stick([s * 1.80, -0.07, 0], [s * 1.80, 2.88, 0], 0.083, BAMBOO),
      stick([s * 1.80, 2.03, 0], [s * 1.25, 2.69, 0], 0.045, BAMBOO),
      stick([s * 0.60, 2.49, 0], [s * 0.60, 2.72, 0], 0.021, CORD),
      pot(s * 1.80, 2.62, 0, 0.095, 0.095, 0.12, CORD));
  }
  parts.push(stick([-2.04, 2.72, 0], [2.04, 2.72, 0], 0.077, BAMBOO));
  // Chữ 「市場」 sơn bằng điểm ảnh trên mặt bảng hướng ra đường.
  const rows = [
    '0000000011100000000000011000000000000000',
    '0000000011100000000000011000111111111100',
    '1000000011100000001000011000111111111100',
    '1111111111111111111000011000111000011100',
    '1111111111111111111000011000111111111100',
    '0000000011000000000001111110110000001100',
    '0000000011100000000001111110111111111100',
    '0011111111111111100001111110111111111100',
    '0011111111111111100000011000000000000001',
    '0011000011100001100000011001111111111111',
    '0011000011100001100000011001111111111111',
    '0011000011100001100000011110111111111110',
    '0011000011100001100000011111111111111111',
    '0011000011100001100001111111101110110110',
    '0011000011100001100001111011011101110110',
    '0011000011101111100001100001111001100110',
    '0011000011101111100000000011110111100110',
    '0111000011100111000000000001001111111110',
    '0000000011100000000000000000011100111110',
    '0000000011100000000000000000011000111100',
  ];
  const px = 0.024, left = -rows[0].length * px / 2;
  rows.forEach((row, i) => {
    for (const run of row.matchAll(/1+/g)) {
      const w = run[0].length;
      parts.push(block(left + (run.index + w / 2) * px, 2.24 + 0.24 - i * px, 0.055, w * px, px, 0.012, CREAM));
    }
  });
  return merge(parts);
}

function cage() {
  const parts = [pot(0, 0, 0, 0.50, 0.49, 0.075, BAMBOO), hoop(0, 0.40, 0, 0.43, 0.018, CORD),
    oval(0, 0.32, 0, 0.13, 0.15, 0.22, 0xb66537), oval(0, 0.49, 0.15, 0.085, 0.11, 0.09, GOLD),
    oval(0, 0.60, 0.15, 0.035, 0.064, 0.08, RED),
    part(cone(0.037, 0.10, 4).rotateX(Math.PI / 2), GOLD, { y: 0.49, z: 0.25 })];
  for (const s of [-1, 1]) {
    parts.push(stick([s * 0.056, 0.08, 0.03], [s * 0.056, 0.24, 0], 0.018, GOLD),
      part(ball(1, 0.047, 0.17, 0.075, 0).rotateX(-0.55), JADE, { x: s * 0.05, y: 0.44, z: -0.18 }));
  }
  for (let k = 0; k < 12; k++) {
    const a = k * TAU / 12, x = Math.cos(a), z = Math.sin(a);
    parts.push(stick([0.49 * x, 0.07, 0.49 * z], [0.43 * x, 0.4, 0.43 * z], 0.015, STRAW),
      stick([0.43 * x, 0.4, 0.43 * z], [0.14 * x, 0.74, 0.14 * z], 0.015, STRAW));
  }
  parts.push(hoop(0, 0.74, 0, 0.14, 0.025, CORD));
  return merge(parts);
}

function awning() {
  const span = ROW / sizeOf('aisleAwning') - FRONT, sag = 0.26;
  const parts = [];
  // Hai nửa võng xuống giữa lối đi, bốn góc buộc vào đầu cột của cặp sạp.
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      parts.push(part(box(Math.hypot(span, sag), 0.026, 0.48).rotateZ(s * Math.atan2(sag, span)),
        i % 2 ? 0xffd890 : 0xf2a265, { x: s * span / 2, y: -sag / 2, z: i * 0.48 }));
    }
  }
  return merge(parts);
}

const SELLER_Z = -0.40;
export function marketModels() {
  const geos = {
    ...shoppers(), marketGate: gate(), aisleAwning: awning(), roosterCage: cage(),
    handBasket: basket(true), crate: crate(), cargoTricycle: cycle(true),
    sleepingDog: merge([
      oval(0, 0.18, 0, 0.23, 0.18, 0.38, 0xca955c), oval(0.14, 0.18, 0.29, 0.16, 0.14, 0.16, BAMBOO),
      oval(0.14, 0.115, 0.40, 0.095, 0.072, 0.10, INK), oval(0.30, 0.13, 0.21, 0.07, 0.11, 0.07, WOOD),
      oval(-0.01, 0.14, 0.24, 0.065, 0.10, 0.075, WOOD),
      oval(0.26, 0.068, 0.22, 0.09, 0.055, 0.22, 0xca955c),
      stick([-0.04, 0.15, -0.28], [-0.24, 0.10, -0.24], 0.067, WOOD),
      stick([-0.24, 0.10, -0.24], [-0.27, 0.095, -0.06], 0.052, WOOD),
    ]),
    choppingArm: merge([stick([0, 0, 0], [0, 0.17, 0.22], 0.034, SKIN),
      stick([0, 0.17, 0.21], [0, 0.18, 0.34], 0.022, WOOD), block(0, 0.145, 0.40, 0.023, 0.10, 0.17, METAL)]),
    ladlingArm: merge([stick([0, 0, 0], [0, 0.22, 0.18], 0.034, SKIN),
      stick([0, 0.27, 0.13], [0, 0.18, 0.40], 0.018, METAL), ...bowl(0, 0.15, 0.41, 0.066, METAL, WOOD)]),
    stoveSteam: merge([oval(0, 0, 0, 0.07, 0.10, 0.07, 0xfff7dd), oval(0.045, 0.18, 0, 0.09, 0.12, 0.08, 0xffefdb),
      oval(0.10, 0.36, 0.02, 0.12, 0.11, 0.09, 0xf4e8db)]),
  };
  const cloth = [RED, JADE, BLUE, GOLD, 0xb26a96, RED, BLUE];
  const shirts = [JADE, RED, 0x5175a7, 0x965e91, GOLD, BLUE, 0xe29055];
  stalls.forEach((type, i) => {
    const role = type === 'fishStall' ? 'chop' : type === 'phoStall' ? 'ladle' : null;
    const vendor = person(shirts[i], true, [[-0.18, 0.61, 0.29], [0.15, 0.57, 0.31]], role);
    geos[type] = merge([...stallFrame(cloth[i], i % 2 === 0), ...merchandise(type), vendor.translate(0, 0, SELLER_Z)]);
  });
  return geos;
}

// Đường đi khép kín gồm hai đoạn thẳng và hai nửa đường tròn. Mọi người đi cùng
// chiều trên vòng, nên đổi đầu êm và không đi xuyên nhau kể cả ở chỗ quay xe.
const STRAIGHT = 8.2, TURN = 1.12, ARC = Math.PI * TURN, LAP = 2 * (STRAIGHT + ARC);
function walkPose(cx, cz, yaw, phase, time, child) {
  const speed = 1.15;
  // Bé lúc rảo bước, lúc chạy bắt kịp mẹ, luôn ở sau mẹ trên cùng một vòng.
  const distance = phase + speed * time + (child ? 0.25 * Math.sin(2.4 * time) : 0);
  let d = THREE.MathUtils.euclideanModulo(distance, LAP);
  let u = TURN, v, turn = 0;
  if (d < STRAIGHT) v = d - STRAIGHT / 2;
  else if ((d -= STRAIGHT) < ARC) {
    turn = -d / TURN;
    u = TURN * Math.cos(turn);
    v = STRAIGHT / 2 - TURN * Math.sin(turn);
  } else if ((d -= ARC) < STRAIGHT) {
    u = -TURN; v = STRAIGHT / 2 - d; turn = Math.PI;
  } else {
    turn = -Math.PI - (d - STRAIGHT) / TURN;
    u = TURN * Math.cos(turn);
    v = -STRAIGHT / 2 - TURN * Math.sin(turn);
  }
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  return { x: cx + cos * u + sin * v, z: cz - sin * u + cos * v, yaw: yaw + turn };
}

// Bám dải đường từ đầu làng ra ngoài. Nếu đường cụt, dừng ngay ở vòng dò đó.
function roadsideStations(c, land) {
  let angle = villageGate(c, land);
  if (angle === null) return [];
  const stations = [];
  let px = c.x + GATE_R * Math.cos(angle), pz = c.z + GATE_R * Math.sin(angle);
  for (let r = GATE_R + 8; r <= 78; r += 8) {
    let best = 0.05, next = null;
    for (let i = 0; i <= 24; i++) {
      const a = angle + (i % 2 ? 1 : -1) * Math.ceil(i / 2) / r;
      const x = c.x + r * Math.cos(a), z = c.z + r * Math.sin(a);
      const strength = land.masksAt(x, z).road;
      if (strength > best) { best = strength; next = { x, z, angle: a }; }
      if (best === 1) break;
    }
    if (!next) break;
    if (r >= 46) stations.push({ x: next.x, z: next.z, yaw: Math.atan2(next.x - px, next.z - pz) + Math.PI / 2 });
    angle = next.angle; px = next.x; pz = next.z;
  }
  return stations;
}

function shuffle(list, rnd) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function makePlot(c, station, yaw, types, ctx, land) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  let verge = 0;
  while (c.axis == null && verge < 14 && land.masksAt(station.x + sin * verge, station.z + cos * verge).road >= 0.05) verge++;
  if (verge === 14) return null;
  const lastBay = (Math.ceil(types.length / 2) - 1) * PITCH / 2;
  const end = lastBay + 2.8, offset = verge + 2 + end;
  const x = station.x + sin * offset, z = station.z + cos * offset;
  const point = (u, v) => ({ x: x + cos * u + sin * v, z: z - sin * u + cos * v });
  const nearFields = ctx.clearings.filter(v => (v.fields?.length || v.field) && inField(v, x, z, end + ROW + 3));
  const validGround = (px, pz) => {
    const m = land.masksAt(px, pz);
    if (!c.roles && (m.forest >= 0.4 || m.desert >= 0.2 || m.cold >= 0.3)) return false;
    return !(m.road >= 0.05 || m.river >= 0.04 || land.farmAt?.(px, pz, m) > 0.08)
      && !nearFields.some(v => inField(v, px, pz, 0.7)) && !ctx.avoid?.(px, pz);
  };
  const width = ROW + 1.1, depth = end + 1.2, radius = Math.hypot(width, depth);
  if ((ctx.sites ?? []).some(s => Math.hypot(s.wx - x, s.wz - z) < (s.radius ?? 0) + radius)) return null;
  // Chợ không lấn vào làng khác.
  const corners = [-width, width].flatMap(u => [-depth, depth].map(v => point(u, v)));
  for (const other of ctx.clearings) {
    if (other === c) continue;
    if (Math.hypot(other.x - x, other.z - z) < (other.r ?? 0) + radius) return null;
  }
  if (c.axis == null && (corners.some(p => Math.hypot(p.x - c.x, p.z - c.z) > 90)
    || Math.hypot(x - c.x, z - c.z) - radius < Math.max(35, c.r ?? 0))) return null;
  // Kiểm tra cả lối khách đi và mép mái. Đo dốc theo hai trục trên lưới cách nhau tối đa một đơn vị.
  const nx = Math.ceil(2 * width), nz = Math.ceil(2 * depth);
  const prev = new Float64Array(nx + 1);
  for (let j = 0; j <= nz; j++) {
    let left;
    for (let i = 0; i <= nx; i++) {
      const p = point(width * (2 * i / nx - 1), depth * (2 * j / nz - 1));
      if (!validGround(p.x, p.z)) return null;
      const h = land.heightAt(p.x, p.z);
      if (!(h > 0.4) || (i && Math.abs(h - left) > 0.2 * 2 * width / nx)
        || (j && Math.abs(h - prev[i]) > 0.2 * 2 * depth / nz)) return null;
      left = prev[i] = h;
    }
  }
  return { x, z, yaw, point, validGround, lastBay, end };
}

function populate(plot, types, rnd, land) {
  const { x, z, yaw, point, lastBay, end } = plot;
  const items = [];
  const put = (type, u, v, heading = yaw) => {
    const p = point(u, v);
    const item = { type, ...p, y: land.heightAt(p.x, p.z), yaw: heading };
    items.push(item);
    return item;
  };
  put('marketGate', 0, -end, yaw + Math.PI);
  put('roosterCage', -3.45, -end);
  put('handBasket', 3.0, -end);
  put('crate', 4.0, -end);
  put('sleepingDog', -3.3, end, yaw + 0.60);
  put('cargoTricycle', 3.25, end, yaw + Math.PI / 2);
  put('handBasket', -4.45, end);
  put('crate', 0.45, end);
  for (let i = 0; i < types.length; i++) {
    const side = i % 2 ? 1 : -1, u = side * ROW, v = Math.floor(i / 2) * PITCH - lastBay;
    const heading = yaw - side * Math.PI / 2, type = types[i];
    const stall = put(type, u, v, heading);
    if (type === 'fishStall' || type === 'phoStall') {
      // Cánh tay xoay quanh khuỷu, cùng hệ toạ độ với chõng và người bán.
      const pho = type === 'phoStall', s = sizeOf(type);
      const arm = put(pho ? 'ladlingArm' : 'choppingArm', u - side * (SELLER_Z + 0.11) * s, v + side * 0.18 * s, heading);
      arm.y = stall.y + (pho ? 0.695 : 0.53) * s;
      if (pho) {
        const steam = put('stoveSteam', u - side * 0.10 * s, v + side * 0.20 * s, heading);
        steam.y = stall.y + s;
      }
    }
  }
  const cross = put('aisleAwning', 0, -lastBay);
  const left = items.find(it => it.type === types[0]), right = items.find(it => it.type === types[1]);
  const stallSize = sizeOf(left.type);
  cross.y = EAVE * stallSize + (left.y + right.y) / 2;
  cross.rz = Math.atan2(right.y - left.y, 2 * (ROW - FRONT * stallSize));

  const crowd = ['mother', 'bikePusher', 'shoulderCarrier', 'basketShopper'];
  const extra = Math.floor(rnd() * 5);
  for (let i = 0; i < extra; i++) crowd.push(i % 2 ? 'shoulderCarrier' : 'basketShopper');
  const start = rnd() * LAP;
  const walk = (type, phase) => {
    const p = walkPose(x, z, yaw, phase, 0, type === 'runningChild');
    items.push({ type, ...p, y: land.heightAt(p.x, p.z), route: [x, z, yaw, phase] });
  };
  crowd.forEach((type, i) => walk(type, start + i * LAP / crowd.length));
  walk('runningChild', start - 1.05);
  return items.every(it => plot.validGround(it.x, it.z)) ? items : null;
}

function villageMarket(c, ctx, land) {
  const rnd = mulberry(Math.imul(Math.round(c.x), 73856093) ^ Math.imul(Math.round(c.z), 19349663) ^ 0x43484f);
  if (!c.roles && rnd() >= 1 / 3) return null;
  const types = shuffle([...stalls], rnd);
  types.push(...types.slice(0, Math.floor(rnd() * 4)));
  const side = rnd() < 0.5 ? 0 : Math.PI;
  let stations;
  if (c.axis != null) {
    // Cổng chợ nằm ngay ngoài dãy nhà, hai dãy sạp chạy tiếp theo trục phố.
    stations = [0, Math.PI].map(turn => {
      const a = c.axis + side + turn, r = c.r ?? 0;
      return { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, yaw: Math.PI / 2 - a };
    });
  } else {
    stations = shuffle(roadsideStations(c, land), rnd).flatMap(s =>
      [0, Math.PI].map(turn => ({ ...s, yaw: s.yaw + side + turn })));
  }
  for (const station of stations) {
    const plot = makePlot(c, station, station.yaw, types, ctx, land);
    if (!plot) continue;
    const items = populate(plot, types, rnd, land);
    if (items) return { cx: Math.floor(plot.x / CELL), cz: Math.floor(plot.z / CELL), items };
  }
  return null;
}

function cellItems(cx, cz, ctx, layouts) {
  const out = [], land = ctx.land ?? LAND;
  for (const c of ctx.clearings ?? []) {
    if (!isVillage(c) || (c.kind ?? 'village') !== 'village' || !hasRole(c, 'market')) continue;
    const reach = c.axis == null ? 90 : (c.r ?? 0) + 14;
    if (c.x < cx * CELL - reach || c.x > (cx + 1) * CELL + reach
      || c.z < cz * CELL - reach || c.z > (cz + 1) * CELL + reach) continue;
    let layout = layouts?.get(c);
    if (layout === undefined) {
      layout = villageMarket(c, ctx, land);
      layouts?.set(c, layout);
    }
    if (layout?.cx === cx && layout.cz === cz) out.push(...layout.items);
  }
  return out;
}

export function planMarketCell(cx, cz, ctx = {}) {
  return cellItems(cx, cz, ctx);
}

export class Market extends CellScatter {
  constructor(settlements = {}, blend = {}, avoid = null) {
    super({ name: 'Market', geos: marketModels(), blend, caps: CAPS, cell: CELL, range: 140, fade: 104,
      anim: Object.fromEntries([...walkers, 'choppingArm', 'ladlingArm', 'stoveSteam'].map(type => [type, {}])) });
    this.ctx = { ...settlements, avoid: avoid ?? settlements.avoid };
    this.layouts = new WeakMap();
  }

  plan(cx, cz) {
    return cellItems(cx, cz, this.ctx, this.layouts);
  }

  buildCell(cx, cz) {
    const batches = super.buildCell(cx, cz);
    if (!batches.mother) return batches;
    // Ghi lộ trình vào chính lô instance để thứ tự và sức chứa luôn khớp với ma trận trong live.
    const counts = {};
    for (const item of this.plan(cx, cz)) {
      if (!item.route) continue;
      const n = counts[item.type] ?? 0;
      batches[item.type].params.set(item.route, n * 5);
      counts[item.type] = n + 1;
    }
    return batches;
  }

  // CellScatter.update(camera, time) gọi lại khi đổi lô và mỗi khung hình camera đứng yên.
  animate(time) {
    const land = this.ctx.land ?? LAND;
    for (const [type, batches] of Object.entries(this.live)) {
      const mesh = this.meshes[type];
      let index = 0;
      for (const data of batches) {
        for (let k = 0; k < data.length; k += 5) {
          let x = data[k], y = data[k + 1], z = data[k + 2], yaw = data[k + 3], pitch = 0, scale = data[k + 4];
          if (type === 'choppingArm' || type === 'ladlingArm') {
            pitch = type === 'choppingArm' ? -0.22 + 0.36 * Math.sin(time * 4.8 + x) : -0.15 + 0.30 * Math.sin(time * 2.4 + x);
          } else if (type === 'stoveSteam') {
            const age = THREE.MathUtils.euclideanModulo(time * 0.65 + x * 0.37 + z * 0.19, 1);
            y += age * 0.51;
            scale *= Math.sin(Math.PI * age);
          } else {
            const child = type === 'runningChild';
            const p = walkPose(data[k], data[k + 1], data[k + 2], data[k + 3], time, child);
            x = p.x; z = p.z; yaw = p.yaw;
            y = land.heightAt(x, z);
            if (type !== 'bikePusher') y += (child ? 0.065 : 0.024) * Math.abs(Math.sin(time * (child ? 7 : 4) + data[k + 3]));
          }
          this._m.compose(this._v.set(x, y, z), this._q.setFromEuler(this._e.set(pitch, yaw, 0, 'YXZ')), this._s.setScalar(scale));
          mesh.setMatrixAt(index++, this._m);
        }
      }
      if (index) mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
