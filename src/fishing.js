import { sizeOf } from './worldScale.js';
import * as THREE from 'three';
import { merge, part } from './models.js';
import { WET } from './riverside.js';
import { CellScatter, RING8, TAU } from './scatter.js';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { atmosphereGLSL } from './shaders.js';
import { around, ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 32;
export const LAND = { heightAt, masksAt };
// Tầm nhìn 60 phủ tối đa 25 ô. Mỗi bến có sáu cọc, hai bụi sậy và hai cụm sen.
export const CAPS = {
  dock: 25, pile: 150, stool: 25, angler: 25, bucket: 25, rod: 25, line: 25,
  dragonfly: 25, float: 25, boat: 25, fish: 25, ripple: 25, reeds: 50, lotus: 50,
  fishingHut: 25, dryingRack: 25,
};

const WOOD = 0x925d43, CEDAR = 0xd99657, BAMBOO = 0xc6ba69, TWINE = 0xf2d69a;
const SKIN = 0xf5b58a, HAT = 0xf3ce7f, NAVY = 0x384e69;
const SEAT = 0.31, ANGLER_Z = 2.05;
const GRIP = [0.12, 0.24, 0.34]; // Tay cầm, tính từ mặt ghế.
const POLE = [[0, 0, 0], [0, 0.38, 0.37], [0, 0.65, 0.83], [0, 0.72, 1.26], [0, 0.60, 1.67]];
const TIP = POLE.at(-1), PERCH = POLE[2];
const NET_Z = 3.08, JUMP_RUN = 1.22, JUMP_HEIGHT = 0.86, AIR_TIME = 0.96, RIPPLE_TIME = 1.38;

function seatedPerson(shirt, hands) {
  const parts = [
    part(ball(1, 0.16, 0.24, 0.13), shirt, { y: 0.21 }),
    part(cyl(0.151, 0.15, 0.06).scale(1, 1, 0.8), 0xe77a58, { y: 0.09 }),
    part(ball(0.134, 1, 1.1, 1), SKIN, { y: 0.52, z: 0.025 }),
    part(cone(0.257, 0.175, 12), HAT, { y: 0.686, rx: -0.09 }),
    part(cyl(0.255, 0.251, 0.018, 12), CEDAR, { y: 0.601, rx: -0.09 }),
  ];
  for (const [i, side] of [-1, 1].entries()) {
    const x = side * 0.095, knee = [x, 0.014, 0.235];
    const elbow = [side * 0.164, 0.21, 0.10];
    parts.push(limb([x, 0.04, 0], knee, 0.079, 0.069, NAVY),
      limb(knee, [x, -0.238, 0.25], 0.065, 0.05, NAVY),
      part(ball(1, 0.057, 0.04, 0.093), WOOD, { x, y: -0.271, z: 0.28 }),
      limb([side * 0.105, 0.36, 0.018], elbow, 0.087, 0.063, shirt),
      limb(elbow, hands[i], 0.046, 0.038, SKIN),
      part(ball(0.017, 0.8, 1, 0.55), NAVY, { x: side * 0.052, y: 0.532, z: 0.148 }));
  }
  return merge(parts);
}

function dockModels() {
  const dock = merge([
    ...Array.from({ length: 11 }, (_, i) => part(box(1.34, 0.095, 0.281),
      [0xe1ad73, 0xcf935e, 0xeabd80][i % 3], { y: -0.0475, z: (i - 5) * 0.296 })),
    ...[-0.49, 0.49].map(x => part(box(0.115, 0.12, 3.23), WOOD, { x, y: -0.15 })),
  ]);
  // Gốc ở dầm, kéo riêng từng cọc xuống tận đáy.
  const pile = part(cyl(0.078, 0.088, 1).translate(0, -0.5, 0), WOOD);
  const stool = merge([
    part(box(0.42, 0.067, 0.37), CEDAR, { y: SEAT - 0.0335 }),
    ...[-0.146, 0.146].flatMap(x => [-0.126, 0.126].map(z =>
      limb([x * 1.14, 0, z * 1.14], [x, SEAT - 0.052, z], 0.033, 0.038, WOOD))),
  ]);
  const bucket = merge([
    part(cyl(0.154, 0.118, 0.25, 10), 0x629ca4, { y: 0.125 }),
    part(cyl(0.155, 0.155, 0.019, 10), 0xcde4dc, { y: 0.252 }),
    part(cyl(0.135, 0.135, 0.01, 10), 0x386877, { y: 0.26 }),
    part(ball(1, 0.033, 0.023, 0.097), 0xc2e1de, { y: 0.267, ry: 0.52 }),
    part(new THREE.TorusGeometry(0.145, 0.013, 4, 12, Math.PI), WOOD, { y: 0.24 }),
  ]);
  const rod = merge(POLE.slice(1).map((p, i) => limb(POLE[i], p,
    0.030 - 0.0055 * i, 0.0245 - 0.0055 * i, i === 0 ? WOOD : BAMBOO)));
  const line = part(cyl(0.008, 0.008, 1, 4).translate(0, 0.5, 0), 0xd4e3df);
  const float = merge([
    part(cyl(0.069, 0.026, 0.094, 8), 0xfff6da, { y: -0.013 }),
    part(cyl(0.034, 0.069, 0.091, 8), 0xfc4b49, { y: 0.0795 }),
    part(cyl(0.013, 0.017, 0.086, 6), 0xfc4b49, { y: 0.157 }),
  ]);
  const dragonfly = merge([
    part(ball(1, 0.023, 0.022, 0.116), 0x119f9b, { y: 0.031 }),
    part(ball(0.032), 0x375785, { y: 0.038, z: 0.09 }),
    ...[-1, 1].flatMap(side => [-1, 1].map(pair => part(ball(1, 0.103, 0.008, 0.031, 0),
      pair > 0 ? 0xcefff4 : 0x99d9ec, { x: side * 0.09, y: 0.043, z: 0.008 + pair * 0.036, ry: side * pair * 0.33 }))),
  ]);
  return { dock, pile, stool, angler: seatedPerson(0x38aaa2, [[0.075, 0.25, 0.32], GRIP]),
    bucket, rod, line, float, dragonfly };
}

function skiff() {
  // Tiết diện từ đuôi đến mũi xuồng (z, nửa bề ngang, cao độ mạn).
  const stations = [[-1.23, 0.055, 0.37], [-0.82, 0.365, 0.24], [0, 0.45, 0.21],
    [0.79, 0.36, 0.26], [1.28, 0.023, 0.43]];
  const hull = [];
  function plank(a, b, c, d, color) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, c, d, a].flat(), 3));
    hull.push(part(g, color));
  }
  const mirror = ([x, y, z]) => [-x, y, z];
  for (const side of [-1, 1]) {
    const rim = stations.map(([z, w, h]) => [side * w, h, z]);
    const keel = stations.map(([z, w, h]) => [side * w * 0.57, h - 0.41, z * 0.97]);
    // Sàn trong cao hơn mớn nước để lớp nước không vẽ xuyên qua lòng xuồng.
    const floor = stations.map(([z, w, h]) => [side * w * 0.8925, h - 0.1025, z * 0.9925]);
    for (let i = 1; i < rim.length; i++) {
      const a = i - 1;
      plank(rim[a], rim[i], keel[i], keel[a], i % 2 ? 0xa36348 : 0xb97750);
      hull.push(limb(rim[a], rim[i], 0.036, 0.036, HAT));
      if (side > 0) {
        plank(keel[a], keel[i], mirror(keel[i]), mirror(keel[a]), WOOD);
        plank(floor[a], floor[i], mirror(floor[i]), mirror(floor[a]), CEDAR);
      }
    }
    if (side > 0) {
      for (const j of [0, rim.length - 1]) plank(rim[j], mirror(rim[j]), mirror(keel[j]), keel[j], WOOD);
    }
  }
  const rower = seatedPerson(0x5879c3, [[-0.13, 0.36, 0.25], [0.26, 0.084, 0.28]]);
  hull.push(part(box(0.78, 0.07, 0.265), HAT, { y: 0.37, z: -0.23 }),
    ...[-0.31, 0.31].map(x => part(box(0.061, 0.24, 0.19), WOOD, { x, y: 0.22, z: -0.23 })),
    rower.translate(0, 0.405, -0.23),
    limb([-0.2, 0.815, 0.015], [0.78, 0.121, 0.09], 0.033, 0.03, BAMBOO),
    limb([0.76, 0.135, 0.089], [1.025, -0.054, 0.115], 0.075, 0.104, CEDAR),
    limb([0, 0.05, 1.03], [0, 0.98, 1.06], 0.043, 0.03, WOOD),
    limb([0, 0.98, 1.06], [0, 0.98, 0.82], 0.029, 0.021, WOOD),
    limb([0, 0.98, 0.82], [0, 0.86, 0.82], 0.012, 0.012, TWINE),
    part(ball(1, 0.138, 0.146, 0.138), 0xff9562, { y: 0.71, z: 0.82, glow: 0.31 }),
    ...[0.565, 0.854].map(y => part(cyl(0.083, 0.087, 0.035), WOOD, { y, z: 0.82 })),
    part(cone(0.032, 0.087), 0xd54d51, { y: 0.515, z: 0.82 }));
  return merge(hull);
}

function silverFish() {
  return merge([
    part(ball(1, 0.087, 0.128, 0.259), 0xbed6dc),
    part(ball(1, 0.065, 0.04, 0.19), 0x7ca9bb, { y: 0.096 }),
    ...[-1, 1].map(side => part(ball(1, 0.03, 0.063, 0.124, 0), 0x9dc2c9,
      { y: side * 0.048, z: -0.277, rx: side * 0.48 })),
    ...[-1, 1].map(side => part(ball(0.019), NAVY, { x: side * 0.063, y: 0.032, z: 0.155 })),
  ]);
}

function bankModels(fish) {
  const hut = [];
  for (const x of [-0.64, 0.64]) {
    for (const z of [-0.49, 0.49]) hut.push(limb([x, -0.24, z], [x, 1.58, z], 0.067, 0.059, BAMBOO));
    hut.push(limb([x, 0.27, -0.55], [x, 0.27, 0.55], 0.059, 0.059, WOOD));
  }
  for (let i = -3; i <= 3; i++) {
    hut.push(part(box(0.196, 0.069, 1.15), CEDAR, { x: i * 0.205, y: 0.33 }));
    for (const side of [-1, 1]) hut.push(part(box(0.26, 0.1, 0.92), i % 2 ? HAT : 0xdbb764,
      { x: i * 0.24, y: 1.66, z: side * 0.36, rx: side * 0.36 }));
  }
  // Vó tre có bốn gọng cong, nút buộc ở đỉnh và lưới võng ở giữa.
  const netPoint = (x, z) => [x, 0.38 + 0.22 * (x * x + z * z), NET_Z + z];
  hut.push(limb([0.43, 0.32, 0.5], [0, 1.93, NET_Z], 0.061, 0.029, BAMBOO),
    limb([0, 1.93, NET_Z], [0, 1.55, NET_Z], 0.015, 0.015, TWINE));
  for (const x of [-0.68, 0.68]) {
    for (const z of [-0.68, 0.68]) {
      const bend = [x * 0.75, 1.23, NET_Z + z * 0.75];
      hut.push(limb([0, 1.55, NET_Z], bend, 0.024, 0.019, BAMBOO),
        limb(bend, netPoint(x, z), 0.019, 0.013, BAMBOO));
    }
  }
  for (const u of [-0.68, -0.34, 0, 0.34, 0.68]) {
    for (const v of [-0.68, -0.34, 0, 0.34]) {
      hut.push(limb(netPoint(u, v), netPoint(u, v + 0.34), 0.009, 0.009, TWINE, {}, 4),
        limb(netPoint(v, u), netPoint(v + 0.34, u), 0.009, 0.009, TWINE, {}, 4));
    }
  }
  const rack = [limb([-0.97, 1.08, 0], [0.97, 1.08, 0], 0.044, 0.044, BAMBOO)];
  for (const x of [-0.8, 0.8]) {
    for (const z of [-0.31, 0.31]) rack.push(limb([x, -0.18, z], [x, 1.19, 0], 0.049, 0.039, WOOD));
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.22, y = 0.99 - (i % 2) ** 2 * 0.05;
    rack.push(limb([x, 1.09, 0], [x, y, 0], 0.008, 0.008, TWINE),
      fish.clone().scale(0.5, 0.5, 0.5).rotateX(-Math.PI / 2).rotateY(i * 0.65).translate(x, y - 0.11, 0));
  }
  const reeds = merge(around(7, (a, i) => {
    const x = Math.sin(a) * 0.14, z = Math.cos(a) * 0.14, h = 0.59 + (i % 3) * 0.14;
    return [limb([x, -0.17, z], [1.3 * x, h, 1.3 * z], 0.016, 0.012, 0x7fa153),
      part(ball(1, 0.033, 0.118, 0.033), 0xa56b44, { x: 1.3 * x, y: h, z: 1.3 * z }),
      part(ball(1, 0.04, 0.27, 0.021, 0), 0x9bc659, { x, y: 0.21, z, rx: 0.29, ry: a })];
  }).flat());
  const lotus = merge([
    ...[[0.015, 0, 0.23], [-0.25, 0.17, 0.156], [0.21, 0.19, 0.128]].map(([x, z, r], i) =>
      part(new THREE.CircleGeometry(r, 12, 0.16, TAU - 0.34).rotateX(-Math.PI / 2),
        i % 2 ? 0x67ba83 : 0x51a476, { x, z, ry: i * 2.1 })),
    ...around(6, a => part(ball(1, 0.032, 0.065, 0.035, 0), 0xffa9c2,
      { x: 0.044 * Math.sin(a), y: 0.064, z: 0.044 * Math.cos(a), rx: 0.59, ry: a })),
    part(ball(0.029), 0xffdc6e, { y: 0.065 }),
  ]);
  return { fishingHut: merge(hut), dryingRack: merge(rack), reeds, lotus };
}

export function fishingModels() {
  const fish = silverFish();
  return { ...dockModels(), boat: skiff(), fish, ...bankModels(fish),
    ripple: part(new THREE.RingGeometry(0.93, 1, 28).rotateX(-Math.PI / 2), 0xdaf8ef) };
}

const VILLAGE_REACH = 105, SITE_RADIUS = 6;
const wetAt = (x, z, land) => land.heightAt(x, z) <= 0 || land.masksAt(x, z).river > WET;

// Hồ thấp và biển dùng chung mặt phẳng y=0. Loại bờ hướng ra vùng nước sâu
// rộng ở cả ba hướng, giữ lại hồ có bờ đối diện và những khoảnh nước nông.
function facesOpenSea(point, land) {
  const tip = point(0, 2.5);
  if (land.heightAt(tip.x, tip.z) > 0 || land.masksAt(tip.x, tip.z).river > WET) return false;
  for (const side of [-0.6, 0, 0.6]) {
    let deep = false;
    for (const d of [8, 16, 32, 64, 128, 256]) {
      const { x, z } = point(side * d, d), h = land.heightAt(x, z);
      if (h > 0 || land.masksAt(x, z).river > WET) return false;
      if (h < -4) deep = true;
    }
    if (!deep) return false;
  }
  return true;
}

function planAtBank(ox, oz, yaw, ctx, land, rnd) {
  const villages = ctx.clearings ?? [];
  const fishingVillages = villages.filter(c => isVillage(c) && hasRole(c, 'fishing'));
  const distance = c => Math.hypot(c.x - ox, c.z - oz) - (c.r ?? 0);
  if (!fishingVillages.some(c => distance(c) <= VILLAGE_REACH)
    || villages.some(c => distance(c) < SITE_RADIUS || inField(c, ox, oz, SITE_RADIUS))
    || ctx.sites?.some(s => Math.hypot(s.wx - ox, s.wz - oz) < (s.radius ?? 0) + SITE_RADIUS)) return [];

  const sn = Math.sin(yaw), cs = Math.cos(yaw);
  const point = (u, v) => ({ x: ox + cs * u + sn * v, z: oz - sn * u + cs * v });
  function sample(u, v) {
    const { x, z } = point(u, v), h = land.heightAt(x, z), mask = land.masksAt(x, z);
    return { h, y: Math.max(0, h), wet: h <= 0 || mask.river > WET, road: mask.road ?? 0 };
  }
  // Tâm, bốn góc và trung điểm các cạnh phải cùng thuộc bờ hoặc nước yên.
  function patch(u, v, ru, rv, wet, tolerance) {
    const center = sample(u, v);
    if (center.wet !== wet || center.road > 0.3) return null;
    for (const du of [-ru, 0, ru]) {
      for (const dv of [-rv, 0, rv]) {
        if (!du && !dv) continue;
        const edge = sample(u + du, v + dv);
        if (edge.wet !== wet || edge.road > 0.3 || Math.abs(edge.y - center.y) > tolerance) return null;
      }
    }
    return center.y;
  }

  const landing = patch(0, -0.58, 0.67, 0.06, false, 0.12);
  const water = patch(0, 1.46, 0.67, 1.15, true, 0.13);
  const hutY = patch(3.25, -1.36, 0.71, 0.57, false, 0.16);
  const rackY = patch(-2.48, -1.52, 0.85, 0.34, false, 0.13);
  const netY = patch(3.25, NET_Z - 1.36, 0.68, 0.68, true, 0.11);
  if ([landing, water, hutY, rackY, netY].includes(null)
    || Math.abs(landing - water) > 0.55 || Math.abs(hutY - netY) > 0.34) return [];
  if (facesOpenSea(point, land)) return [];

  const boatY = patch(-2.72, 2.72, 1.37, 1.10, true, 0.064);
  const rodSize = sizeOf('rod'), anglerSize = sizeOf('angler');
  const gripU = GRIP[0] * anglerSize, gripV = ANGLER_Z + GRIP[2] * anglerSize;
  const floatU = gripU + TIP[0] * rodSize, floatV = gripV + TIP[2] * rodSize;
  const floatY = patch(floatU, floatV, 0.08, 0.08, true, 0.022);
  const impactU = 2.10, impactV = 3.95;
  const impactY = patch(impactU, impactV, 0.79, 0.79, true, 0.022);
  const jumpY = patch(impactU - JUMP_RUN / 2, impactV, JUMP_RUN / 2 + 0.38, 0.14, true, 0.035);
  if ([boatY, floatY, impactY, jumpY].includes(null) || Math.abs(jumpY - impactY) > 0.025) return [];

  const items = [];
  function put(type, u, v, y, extra) {
    items.push({ type, ...point(u, v), y, yaw, ...extra });
  }
  const deckY = Math.max(landing, water) + 0.23;
  for (const u of [-0.49, 0.49]) {
    for (const v of [-0.49, 1, 2.48]) {
      const ground = sample(u, v);
      if (ground.h > deckY - 0.10 || ground.h < deckY - 3.5) return [];
      put('pile', u, v, deckY - 0.10, { sy: deckY - ground.h + 0.05 });
    }
  }
  put('dock', 0, 1, deckY);
  put('stool', 0, ANGLER_Z, deckY);
  const seatY = deckY + SEAT * sizeOf('stool');
  put('angler', 0, ANGLER_Z, seatY);
  put('bucket', -0.43, ANGLER_Z - 0.12, deckY);
  const gripY = seatY + GRIP[1] * anglerSize;
  put('rod', gripU, gripV, gripY);
  put('dragonfly', gripU + PERCH[0] * rodSize, gripV + PERCH[2] * rodSize, gripY + PERCH[1] * rodSize + 0.015);
  put('line', floatU, floatV, floatY - 0.055, { sy: gripY + TIP[1] * rodSize - floatY + 0.055 });
  put('float', floatU, floatV, floatY);
  put('boat', -2.72, 2.72, boatY, { yaw: yaw + (rnd() < 0.5 ? 1 : -1) * Math.PI / 2 });
  put('fishingHut', 3.25, -1.36, hutY);
  put('dryingRack', -2.48, -1.52, rackY);
  // Cả cá và vòng sóng lấy điểm chạm nước làm gốc, cùng một đồng hồ khi ô được nạp lại.
  const heading = { yaw: yaw + Math.PI / 2 };
  put('fish', impactU, impactV, impactY, heading);
  put('ripple', impactU, impactV, impactY, heading);
  for (const [type, u, v, radius] of [['reeds', -1.35, -0.48, 0.25], ['reeds', 1.78, -0.76, 0.25],
    ['lotus', -1.36, 0.98, 0.44], ['lotus', 1.43, 2.29, 0.44]]) {
    const floating = type === 'lotus', h = patch(u, v, radius, radius, floating, floating ? 0.022 : 0.13);
    if (h === null) return [];
    put(type, u, v, h + (floating ? 0.026 : 0), { yaw: rnd() * TAU });
  }
  return items;
}

export function planFishingCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(Math.imul(cx, 668265263) ^ Math.imul(cz, 374761393) ^ 0x711ca5 ^ (ctx.seed ?? 0));
  if (rnd() >= 0.2) return [];
  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  const fishingVillages = (ctx.clearings ?? []).filter(c => isVillage(c) && hasRole(c, 'fishing'));
  if (!fishingVillages.some(c => Math.hypot(c.x - mx, c.z - mz) <= VILLAGE_REACH + (c.r ?? 0) + CELL * 0.71)) return [];

  // Dò cả hai trục để bắt được bờ song song với đường quét đầu tiên.
  const first = rnd() < 0.5, shift = rnd();
  for (const alongX of [first, !first]) {
    for (const lane of [2, 1, 3, 0, 4]) {
      const cross = (lane + shift) * CELL / 5;
      const x0 = cx * CELL + (alongX ? 0 : cross), z0 = cz * CELL + (alongX ? cross : 0);
      const dx = alongX ? 1 : 0, dz = alongX ? 0 : 1;
      const wet = d => wetAt(x0 + dx * d, z0 + dz * d, land);
      let prev = wet(0);
      for (let step = 1; step <= 8; step++) {
        let lo = (step - 1) * CELL / 8, hi = step * CELL / 8;
        const next = wet(hi);
        if (prev === next) continue;
        for (let j = 0; j < 8; j++) {
          const mid = (lo + hi) / 2;
          if (wet(mid) === prev) lo = mid;
          else hi = mid;
        }
        prev = next;
        const x = x0 + dx * (lo + hi) / 2, z = z0 + dz * (lo + hi) / 2;
        let nx = 0, nz = 0;
        for (const [ux, vz] of RING8) {
          const px = x + ux * 0.8, pz = z + vz * 0.8;
          const shore = Math.max(-land.heightAt(px, pz), (land.masksAt(px, pz).river ?? 0) - WET);
          nx += ux * shore;
          nz += vz * shore;
        }
        if (Math.hypot(nx, nz) < 1e-6) continue;
        const items = planAtBank(x, z, Math.atan2(nx, nz), ctx, land, rnd);
        if (items.length) return items;
      }
    }
  }
  return [];
}

function rippleMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `
      uniform vec2 uFade;
      varying float vAlpha;
      varying vec3 vWorld;
      void main() {
        mat4 im = modelMatrix * instanceMatrix;
        vWorld = (im * vec4(position, 1.0)).xyz;
        vAlpha = instanceColor.r * (1.0 - smoothstep(uFade.x, uFade.y, distance(cameraPosition, im[3].xyz)));
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `
      varying float vAlpha;
      varying vec3 vWorld;
      ${atmosphereGLSL}
      void main() {
        vec3 foam = vec3(0.78, 0.96, 0.91) * (uAmbient + 0.65 * uSunColor);
        gl_FragColor = vec4(finalColor(applyFog(foam, vWorld)), vAlpha);
      }`,
  });
}

export class Fishing extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({ name: 'Fishing', geos: fishingModels(), blend, swap: Object.fromEntries(Object.keys(CAPS).map(t => [t, t])),
      cell: CELL, caps: CAPS, range: 60, fade: 43, anim: { boat: {}, float: {}, fish: {}, ripple: {} } });
    this.ctx = settlements;
    const ripple = this.meshes.ripple;
    ripple.material = rippleMaterial(ripple.material.uniforms);
    ripple.renderOrder = 2;
  }

  plan(cx, cz) {
    return planFishingCell(cx, cz, this.ctx);
  }

  update(camera, time) {
    super.update(camera, time);
  }

  animate(time) {
    for (const type of Object.keys(this.anim)) {
      const mesh = this.meshes[type];
      if (!mesh.count) continue;
      let index = 0;
      for (const batch of this.live[type]) {
        for (let k = 0; k < batch.length; k += 5, index++) {
          let x = batch[k], y = batch[k + 1], z = batch[k + 2], s = batch[k + 4];
          const yaw = batch[k + 3], phase = x * 0.37 + z * 0.61;
          let pitch = 0, roll = 0;
          if (type === 'boat') {
            y += 0.041 * Math.sin(1.59 * time + phase);
            roll = 0.043 * Math.sin(time * 1.31 + phase);
            pitch = 0.023 * Math.cos(time * 1.13 + phase);
            const drift = 0.05 * Math.sin(time * 0.67 + phase);
            x += Math.sin(yaw) * drift;
            z += Math.cos(yaw) * drift;
          } else if (type === 'float') {
            y += 0.034 * Math.sin(2.9 * time + phase);
          } else {
            const period = 8.9 + 1.7 * Math.sin(phase);
            const t = time + phase, age = t - Math.floor(t / period) * period;
            if (type === 'fish') {
              const u = Math.min(age / AIR_TIME, 1);
              x += Math.sin(yaw) * JUMP_RUN * (u - 1);
              z += Math.cos(yaw) * JUMP_RUN * (u - 1);
              y += 4 * JUMP_HEIGHT * u * (1 - u) - 0.09;
              pitch = -Math.atan2(4 * JUMP_HEIGHT * (1 - 2 * u), JUMP_RUN);
              if (age >= AIR_TIME) s = 0;
            } else {
              const u = THREE.MathUtils.clamp((age - AIR_TIME) / RIPPLE_TIME, 0, 1);
              const visible = age >= AIR_TIME && u < 1;
              s *= visible ? 0.105 + 0.67 * u : 0;
              y += 0.027;
              mesh.instanceColor.setX(index, visible ? 0.83 * (1 - u) ** 2 : 0);
            }
          }
          this._m.compose(this._v.set(x, y, z), this._q.setFromEuler(this._e.set(pitch, yaw, roll, 'YXZ')),
            this._s.setScalar(s));
          mesh.setMatrixAt(index, this._m);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (type === 'ripple') mesh.instanceColor.needsUpdate = true;
    }
  }
}
