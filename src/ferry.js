// Bến đò dây kéo. Trục +Z của đò hướng từ bến thứ nhất sang bến thứ hai.
import { sizeOf } from './worldScale.js';
import * as THREE from 'three';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { farmAt, heightAt, masksAt, mulberry } from './world.js';

export const CELL = 64;
export const LAND = { heightAt, masksAt, farmAt };
const WET = 0.45, MIN_WIDTH = 8, MAX_WIDTH = 40;
const DOCK_BACK = 0.85, RAMP_TIP = 1.05, HULL_HALF = 1.40;
const DECK = 0.29;
const stopDistance = hullSize => RAMP_TIP + HULL_HALF * hullSize + 0.06;
const ROPE_SIDE = 1.32, TIE_HEIGHT = 0.58, LINKS = 12;
const onboard = ['ferryBoat', 'ferryman', 'puntingPole', 'basketCarrier', 'passenger', 'goat'];

const perCrossing = {
  ferryDock: 2, gangplank: 2, pierPiles: 2, shelter: 2, lanternPost: 2, bollard: 2,
  cable: LINKS, buoy: 3, ferrySign: 1, crate: 3, basket: 2, sleepingDog: 1,
  ferryBoat: 1, ferryman: 1, puntingPole: 1, basketCarrier: 1, passenger: 1, goat: 1, wake: 1,
};
export const CAPS = Object.fromEntries(Object.entries(perCrossing).map(([type, n]) => [type, 16 * n]));

const WOOD = 0x935635, PLANK = 0xce8c50, PALE = 0xf1c579, BAMBOO = 0xa6ba5d;
const LEAF = 0xbac866, TEAL = 0x26898a, RED = 0xe45845, INK = 0x3c3940, SKIN = 0xf1b38c;
const board = (w, h, d, color, x, y, z) => part(box(w, h, d), color, { x, y, z });
const oval = (w, h, d, color, x, y, z) => part(ball(1, w, h, d, 0), color, { x, y, z });

function basketModel() {
  const parts = [part(cyl(0.23, 0.16, 0.28, 10), PLANK, { y: 0.14 })];
  for (const [y, r] of [[0.055, 0.18], [0.16, 0.207], [0.28, 0.24]]) {
    parts.push(part(cyl(r, r, 0.025, 10), PALE, { y }));
  }
  for (const [x, z, color] of [[0.08, 0, RED], [-0.07, -0.06, 0xf4af3a], [-0.04, 0.09, LEAF]]) {
    parts.push(oval(0.09, 0.10, 0.085, color, x, 0.29, z));
  }
  return merge(parts);
}

function signModel() {
  const parts = [
    board(0.10, 1.16, 0.11, WOOD, 0, 0.58, 0),
    board(1.45, 0.55, 0.09, WOOD, 0, 1.03, 0),
    board(1.38, 0.48, 0.02, PALE, 0, 1.03, 0.05),
  ];
  // Chữ 「渡し場」 sơn bằng điểm ảnh, dựng từ phông Hiragino 20 hàng.
  const rows = [
    '00100000000111000000000000000000000000000000011000000000000000',
    '01110011111111111110000001110000000000000000011000111111111100',
    '00111111111111111110000001110000000000000000011000111111111100',
    '00011111111111111110000001110000000000000000011000110000011100',
    '00000011001100011000000001110000000000000000011000111111111100',
    '00000011111111111110000001110000000000000001111110110000001100',
    '01100011111111111110000001110000000000000011111110111111111100',
    '11110011001100011000000001110000000000000001111110111111111100',
    '00111011001111111000000001110000000000000000011000000000000001',
    '00010011001111111000000001110000000000000000011011111111111111',
    '00000111000000000000000001100000000011100000011001111111111111',
    '00000111111111111100000001100000000011100000011000111111111110',
    '00110111111111111100000001100000000011100000011111111111111111',
    '00110111011100011100000001110000000111000001111111101110110110',
    '00110110001110111000000001110000001111000011111011011101110110',
    '01110110000111110000000001110000011110000001100001111011100110',
    '01101110000111110000000001111111111110000000000011110111000110',
    '11101111111111111111000000111111111000000000000001001111111110',
    '01101101111100011110000000001111100000000000000000011101111110',
    '00000100100000000010000000000000000000000000000000011000111100',
  ];
  const px = 0.02, left = -rows[0].length * px / 2;
  rows.forEach((row, i) => {
    for (const run of row.matchAll(/1+/g)) {
      const w = run[0].length;
      parts.push(board(w * px, px, 0.008, INK, left + (run.index + w / 2) * px, 1.22 - i * px, 0.064));
    }
  });
  return merge(parts);
}

function shoreModels() {
  const dock = [], shed = [];
  for (const side of [-1, 1]) {
    dock.push(board(0.10, 0.13, 1.5, WOOD, side * 0.51, 0.15, 0));
    for (const end of [-1, 1]) {
      dock.push(part(cyl(0.09, 0.08, 1.2), WOOD, { x: side * 0.52, y: -0.35, z: end * 0.57 }));
      shed.push(part(cyl(0.065, 0.08, 1.52), BAMBOO, { x: side * 0.78, y: 0.76, z: end * 0.60 }));
    }
    // Lá cọ phủ hai mái, thò qua mép hiên.
    for (let i = 0; i < 9; i++) {
      shed.push(part(box(1.17, 0.09, 0.20).rotateZ(-side * 0.43), i % 3 ? LEAF : 0xd7d378,
        { x: side * 0.51, y: 1.63, z: (i - 4) * 0.18 }));
    }
    shed.push(board(0.09, 0.28, 0.26, WOOD, side * 0.52, 0.14, -0.32));
  }
  for (let i = 0; i < 7; i++) dock.push(board(1.29, 0.07, 0.206, i % 3 ? PLANK : PALE, 0, 0.235, (i - 3) * 0.215));
  shed.push(board(1.48, 0.10, 0.36, PLANK, 0, 0.32, -0.32),
    limb([0, 1.90, -0.89], [0, 1.90, 0.89], 0.06, 0.06, PALE));
  // Dốc ván và dây có chiều dài mẫu 1 theo trục Y, kéo dài riêng trục này khi đặt.
  const ramp = [];
  for (const x of [-0.37, 0.37]) ramp.push(board(0.09, 1, 0.10, WOOD, x, 0.5, 0.045));
  for (let i = 0; i < 6; i++) ramp.push(board(0.94, 0.16, 0.06, i % 2 ? PLANK : PALE, 0, (i + 0.5) / 6, 0));
  const crate = [board(0.65, 0.46, 0.50, PLANK, 0, 0.23, 0)];
  for (const x of [-0.23, 0.23]) crate.push(board(0.065, 0.49, 0.52, WOOD, x, 0.245, 0));
  return {
    ferryDock: merge(dock), gangplank: merge(ramp), shelter: merge(shed),
    pierPiles: merge([-0.49, 0.49].flatMap(x => [
      part(cyl(0.073, 0.085, 1.35), WOOD, { x, y: -0.15 }),
      part(cyl(0.078, 0.078, 0.05), PALE, { x, y: 0.46 }),
    ])),
    lanternPost: merge([
      part(cyl(0.065, 0.09, 1.92), BAMBOO, { y: 0.96 }),
      limb([-0.10, 1.87, 0], [0.51, 1.87, 0], 0.052, 0.045, WOOD),
      limb([0.41, 1.88, 0], [0.41, 1.65, 0], 0.014, 0.014, INK),
      part(ball(0.20, 1, 1.18, 1), RED, { x: 0.41, y: 1.47, glow: 0.32 }),
      ...[1.27, 1.67].map(y => part(cyl(0.10, 0.10, 0.045), PALE, { x: 0.41, y })),
      part(cone(0.04, 0.12), RED, { x: 0.41, y: 1.20 }),
    ]),
    bollard: merge([part(cyl(0.12, 0.145, 0.73), WOOD, { y: 0.365 }),
      ...[0.52, TIE_HEIGHT, 0.64].map(y => part(cyl(0.14, 0.14, 0.046), PALE, { y }))]),
    cable: part(cyl(0.022, 0.022, 1, 5), PALE, { y: 0.5 }),
    buoy: merge([oval(0.14, 0.12, 0.14, RED, 0, 0, 0), part(cyl(0.13, 0.13, 0.045), 0xffefcb)]),
    ferrySign: signModel(), crate: merge(crate), basket: basketModel(),
    sleepingDog: merge([
      oval(0.36, 0.17, 0.23, 0xc67e44, 0, 0.15, 0),
      oval(0.20, 0.14, 0.15, 0xe2ad78, -0.22, 0.125, 0.13),
      oval(0.09, 0.05, 0.12, WOOD, -0.18, 0.24, 0.12),
      oval(0.05, 0.045, 0.05, INK, -0.34, 0.11, 0.19),
      board(0.05, 0.014, 0.025, INK, -0.27, 0.15, 0.247),
      limb([0.24, 0.13, 0], [0.12, 0.09, 0.21], 0.09, 0.065, 0xe2ad78),
      limb([0.12, 0.09, 0.21], [-0.09, 0.075, 0.23], 0.065, 0.025, PALE),
    ]),
  };
}

function boatModel() {
  // Thân đáy bằng, hai mũi vát và lan can để hở lối lên xuống ở cả hai đầu.
  const outline = new THREE.Shape();
  const corners = [[-0.49,-1.4],[0.49,-1.4],[0.70,-1.03],[0.70,1.03],[0.49,1.4],[-0.49,1.4],[-0.70,1.03],[-0.70,-1.03]];
  corners.forEach(([x, z], i) => i ? outline.lineTo(x, -z) : outline.moveTo(x, -z));
  outline.closePath();
  const hull = new THREE.ExtrudeGeometry(outline, { depth: 0.29, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const parts = [part(hull, WOOD, { y: -0.065 })];
  for (let i = -5; i <= 5; i++) {
    parts.push(board(Math.abs(i) === 5 ? 1.03 : 1.34, DECK - 0.225, 0.245,
      i % 3 ? PLANK : PALE, 0, (DECK + 0.225) / 2, i * 0.251));
  }
  for (const side of [-1, 1]) {
    for (const z of [-1.0, 0, 1.0]) parts.push(board(0.065, 0.47, 0.07, WOOD, side * 0.66, DECK + 0.23, z));
    parts.push(board(0.08, 0.075, 2.17, TEAL, side * 0.66, DECK + 0.45, 0),
      board(0.05, 0.055, 2.05, PALE, side * 0.66, DECK + 0.22, 0));
  }
  return merge(parts);
}

function person(role) {
  const driver = role === 'ferryman', carrier = role === 'basketCarrier';
  const shirt = driver ? TEAL : carrier ? RED : 0x7882c8;
  const parts = [
    part(cyl(0.115, 0.145, 0.32, 7), shirt, { y: 0.49 }),
    oval(0.114, 0.13, 0.108, SKIN, 0, 0.75, 0),
    driver || carrier ? part(cone(0.255, 0.18, 12), PALE, { y: 0.89 })
      : oval(0.12, 0.095, 0.12, INK, 0, 0.83, -0.02),
  ];
  for (const side of [-1, 1]) {
    parts.push(limb([side * 0.072, 0.035, side * 0.047], [side * 0.068, 0.36, 0], 0.05, 0.06, INK),
      board(0.10, 0.045, 0.15, WOOD, side * 0.072, 0.023, side * 0.047 + 0.02));
    if (!driver) {
      const hand = [side * 0.175, carrier ? 0.58 : 0.37, 0.085];
      parts.push(limb([side * 0.10, 0.60, 0], hand, 0.042, 0.032, SKIN));
    }
  }
  if (carrier) {
    parts.push(limb([0.12, 0.65, -0.45], [0.12, 0.65, 0.45], 0.022, 0.025, BAMBOO));
    for (const z of [-0.42, 0.42]) {
      for (const x of [-0.105, 0.105]) parts.push(limb([0.12, 0.65, z], [0.12 + x, 0.22, z], 0.011, 0.011, PALE));
      parts.push(basketModel().scale(0.63, 0.68, 0.63).translate(0.12, 0.07, z));
    }
  }
  return merge(parts);
}

export function ferryModels() {
  // Hai tay và cây sào quay quanh trục qua vai, bàn tay luôn nắm đúng cán.
  const pole = merge([
    limb([-0.39, -1.0, -0.32], [-0.39, 0.87, 0.28], 0.028, 0.023, BAMBOO),
    ...[-1, 1].map(s => limb([s * 0.10, 0, 0], [-0.39, s * 0.13, s * 0.042], 0.042, 0.032, SKIN)),
  ]);
  const goat = [oval(0.14, 0.17, 0.26, 0xffeed3, 0, 0.33, 0),
    oval(0.095, 0.12, 0.12, 0xf0dbad, 0, 0.51, 0.22),
    limb([0, 0.37, -0.21], [0, 0.49, -0.29], 0.045, 0.02, PALE)];
  for (const s of [-1, 1]) {
    for (const z of [-0.15, 0.14]) goat.push(limb([s * 0.082, 0.018, z], [s * 0.09, 0.31, z], 0.03, 0.047, WOOD));
    goat.push(limb([s * 0.045, 0.59, 0.21], [s * 0.085, 0.72, 0.14], 0.03, 0.009, INK),
      oval(0.08, 0.033, 0.035, PALE, s * 0.10, 0.55, 0.22));
  }
  const wake = [];
  for (const s of [-1, 1]) {
    for (const z of [0, -0.32]) wake.push(limb([s * 0.31, 0, z], [s * 0.53, 0, z - 0.23], 0.019, 0.027, 0xc9faf1),
      limb([s * 0.53, 0, z - 0.23], [s * 0.77, 0, z - 0.33], 0.027, 0.006, 0xe2fff5));
  }
  return { ...shoreModels(), ferryBoat: boatModel(), ferryman: person('ferryman'), puntingPole: pole,
    basketCarrier: person('basketCarrier'), passenger: person('passenger'), goat: merge(goat), wake: merge(wake) };
}

const wet = (land, x, z) => land.masksAt(x, z).river >= WET;
const waterY = (land, x, z) => Math.max(0, land.heightAt(x, z));
const clear = mask => !(mask.road > 0.15 || mask.forest > 0.55);

// Từ trong nước, tìm lần đầu ra bờ khô rồi chia đôi bước cuối.
function bankDistance(land, x, z, dx, dz, limit) {
  for (let hi = 1; hi <= limit; hi++) {
    if (wet(land, x + dx * hi, z + dz * hi)) continue;
    let lo = hi - 1;
    for (let i = 0; i < 10; i++) {
      const mid = (lo + hi) / 2;
      if (wet(land, x + dx * mid, z + dz * mid)) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  return Infinity;
}

function measureCrossing(land, x, z) {
  // Dò hai trục để lấy một bờ ban đầu. Hai điểm trên đường đồng mức river=WET
  // cách nhau dọc bờ cho tiếp tuyến, kể cả khi mask là dải nhị phân không có gradient.
  const west = bankDistance(land, x, z, -1, 0, 58), east = bankDistance(land, x, z, 1, 0, 58);
  const north = bankDistance(land, x, z, 0, -1, 58), south = bankDistance(land, x, z, 0, 1, 58);
  if (!Number.isFinite(Math.min(west + east, north + south))) return null;
  const ax = west + east <= north + south ? 1 : 0, az = 1 - ax;
  const d = ax ? west : north;
  const bx = x - ax * d, bz = z - az * d;
  const edges = [];
  for (const side of [-1, 1]) {
    const px = bx + ax * 3 + side * az, pz = bz + az * 3 - side * ax;
    if (!wet(land, px, pz)) return null;
    const back = bankDistance(land, px, pz, -ax, -az, 7);
    if (!Number.isFinite(back)) return null;
    edges.push({ x: px - back * ax, z: pz - back * az });
  }
  const tx = edges[1].x - edges[0].x, tz = edges[1].z - edges[0].z;
  const len = Math.hypot(tx, tz), dx = -tz / len, dz = tx / len;
  const a = bankDistance(land, x, z, -dx, -dz, MAX_WIDTH + 1);
  const b = bankDistance(land, x, z, dx, dz, MAX_WIDTH + 1);
  const width = a + b;
  if (width < MIN_WIDTH - 0.002 || width > MAX_WIDTH + 0.002) return null;
  return { x: x - a * dx, z: z - a * dz, dx, dz, width };
}

// Trục Y của hình mẫu nối chính xác hai điểm, giữ nguyên bề ngang và bề dày.
function span(type, a, b, yaw) {
  const horizontal = Math.hypot(b.x - a.x, b.z - a.z), rise = b.y - a.y;
  const e = new THREE.Euler(Math.atan2(horizontal, rise), yaw, 0, 'YXZ').reorder('XYZ');
  return { type, ...a, yaw: e.y, rx: e.x, rz: e.z, sy: Math.hypot(horizontal, rise) };
}

function landingPlan(cross, land, village, nearby, home) {
  const { x, z, dx, dz, width } = cross;
  const yaw = Math.atan2(dx, dz);
  const point = (across, side) => ({ x: x + dx * across + dz * side, z: z + dz * across - dx * side });
  const mid = point(width / 2, 0);
  const owner = n => Math.floor(Math.round(n * 100) / (100 * CELL));
  const cx = owner(mid.x), cz = owner(mid.z);
  // Chừa chỗ dọc dòng giữa các ô kế tiếp; hai bờ có thể nằm ở hai ô khác nhau.
  const lane = Math.abs(dx) > Math.abs(dz) ? 'z' : 'x';
  const laneCell = lane === 'z' ? cz : cx;
  function usable(p) {
    if (owner(p[lane]) !== laneCell) return false;
    if (Math.hypot(village.x - p.x, village.z - p.z) > 140) return false;
    return clear(land.masksAt(p.x, p.z)) && !nearby.some(c =>
      Math.hypot(c.x - p.x, c.z - p.z) < Math.max(20, c.r ?? 0) || inField(c, p.x, p.z, 0.6));
  }
  // Kiểm tra cả bề ngang vệt chạy, tránh doi đất hoặc đường cắt giữa hai bến.
  const steps = Math.ceil(width - 1);
  for (let i = 0; i <= steps; i++) {
    for (const side of [-0.94, 0, 0.72, ROPE_SIDE]) {
      const p = point(0.5 + (width - 1) * i / steps, side);
      if (!usable(p) || !wet(land, p.x, p.z)) return null;
    }
  }
  const hullSize = sizeOf('ferryBoat'), stop = stopDistance(hullSize);
  const deck = DECK * hullSize;
  const items = [], ties = [];
  for (const end of [0, 1]) {
    const sign = end ? -1 : 1, heading = end ? yaw + Math.PI : yaw;
    const atBank = (inland, side) => point(end * width - sign * inland, side);
    function ground(type, inland, side, halfSide, halfDepth) {
      const p = atBank(inland, side), y = land.heightAt(p.x, p.z);
      for (const u of [-halfSide, 0, halfSide]) {
        for (const v of [-halfDepth, 0, halfDepth]) {
          const q = atBank(inland + v, side + u), h = land.heightAt(q.x, q.z);
          if (!usable(q) || wet(land, q.x, q.z) || !(h > 0) || Math.abs(h - y) > 0.24) return null;
        }
      }
      const item = { type, ...p, y, yaw: heading };
      // Kiện hàng, chân lán và chó nằm nghỉ theo mặt phẳng tiếp tuyến của bờ.
      if (['shelter', 'crate', 'basket', 'sleepingDog'].includes(type)) {
        const gx = land.heightAt(p.x + 0.5, p.z) - land.heightAt(p.x - 0.5, p.z);
        const gz = land.heightAt(p.x, p.z + 0.5) - land.heightAt(p.x, p.z - 0.5);
        const up = new THREE.Vector3(0, 1, 0);
        const tilt = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(-gx, 1, -gz).normalize());
        tilt.multiply(new THREE.Quaternion().setFromAxisAngle(up, heading));
        const e = new THREE.Euler().setFromQuaternion(tilt);
        Object.assign(item, { rx: e.x, yaw: e.y, rz: e.z });
      }
      items.push(item);
      return item;
    }
    const dock = ground('ferryDock', DOCK_BACK, 0, 0.65, 0.75);
    const post = ground('bollard', DOCK_BACK, ROPE_SIDE, 0.16, 0.16);
    if (!dock || !post || !ground('shelter', 3.1, 0, 1.12, 0.9)
      || !ground('lanternPost', 1.30, -1.53, 0.63, 0.25)
      || !ground('crate', 2.45, 2.04, 0.34, 0.27)
      || !ground('basket', 3.36, 1.89, 0.25, 0.25)) return null;
    if (end === home && (!ground('ferrySign', 2.65, -2.35, 0.74, 0.10)
      || !ground('crate', 2.45, 2.94, 0.34, 0.27)
      || !ground('sleepingDog', 3.86, -1.90, 0.39, 0.29))) return null;
    const lip = atBank(0.10, 0), tip = atBank(-RAMP_TIP, 0);
    for (const side of [-0.47, 0, 0.47]) {
      for (const inland of [0.10, -0.25, -0.65, -RAMP_TIP]) {
        if (!usable(atBank(inland, side))) return null;
      }
    }
    items.push(span('gangplank', { ...lip, y: dock.y + 0.27 }, { ...tip, y: waterY(land, tip.x, tip.z) + deck + 0.05 }, heading));
    const piles = atBank(-RAMP_TIP + 0.15, 0);
    items.push({ type: 'pierPiles', ...piles, y: waterY(land, piles.x, piles.z), yaw: heading });
    ties.push({ x: post.x, y: post.y + TIE_HEIGHT * sizeOf('bollard'), z: post.z });
  }
  // Dây chùng dần từ cọc đến phao, ba phao tựa sát mặt nước.
  let prev = ties[0];
  for (let i = 1; i <= LINKS; i++) {
    const t = i / LINKS, p = point(-DOCK_BACK + t * (width + 2 * DOCK_BACK), ROPE_SIDE);
    if (!usable(p)) return null;
    const surface = waterY(land, p.x, p.z) + 0.075;
    const lift = Math.max(0, 1 - 4 * Math.min(t, 1 - t)) ** 2;
    p.y = surface + lift * (ties[t < 0.5 ? 0 : 1].y - surface);
    const next = i === LINKS ? ties[1] : p;
    items.push(span('cable', prev, next, yaw));
    if (i % 3 === 0 && i < LINKS) items.push({ type: 'buoy', ...p });
    prev = next;
  }
  const start = point(stop, 0), y = waterY(land, start.x, start.z) + 0.04;
  items.push({ type: 'ferryBoat', ...start, y, yaw });
  const helm = point(stop - 0.78 * hullSize, -0.43 * hullSize);
  items.push({ type: 'ferryman', ...helm, y: y + deck, yaw },
    { type: 'puntingPole', ...helm, y: y + deck + 0.60 * sizeOf('ferryman'), yaw });
  for (const [type, across, side, turn] of [
    ['basketCarrier', 0.26, -0.27, 0], ['passenger', -0.57, 0.30, Math.PI], ['goat', 0.75, 0.32, Math.PI],
  ]) items.push({ type, ...point(stop + across * hullSize, side * hullSize), y: y + deck, yaw: yaw + turn });
  const stern = point(stop - HULL_HALF * hullSize, 0);
  items.push({ type: 'wake', ...stern, y: waterY(land, stern.x, stern.z) + 0.038, yaw });
  return { cx, cz, items };
}

function villageCrossing(c, ctx, land) {
  const rnd = mulberry(Math.imul(Math.round(c.x), 2654435761) ^ Math.imul(Math.round(c.z), 2246822519) ^ Math.imul(ctx.seed ?? 0, 374761393) ^ 0x6f38da93);
  // Giữ mật độ cũ khi làng chưa có danh sách vai trò.
  if (!c.roles && rnd() < 0.8) return null;
  const start = rnd() * TAU, home = Math.floor(rnd() * 2);
  const nearby = ctx.clearings.filter(v => Math.hypot(v.x - c.x, v.z - c.z) <= 160 + (v.r ?? 0) || inField(v, c.x, c.z, 140));
  // Từ làng dò ra sông gần nhất, bước dò nhỏ hơn bề rộng sông tối thiểu.
  for (let r = 4; r <= 140; r += 6) {
    const n = Math.ceil(TAU * r / 6);
    for (let i = 0; i < n; i++) {
      const a = start + i * TAU / n;
      const x = c.x + r * Math.cos(a), z = c.z + r * Math.sin(a);
      if (!wet(land, x, z)) continue;
      const cross = measureCrossing(land, x, z);
      if (!cross) continue;
      const layout = landingPlan(cross, land, c, nearby, home);
      if (layout) return layout;
    }
  }
  return null;
}

function crossingInCell(cx, cz, ctx, land, layouts) {
  for (const c of ctx.clearings ?? []) {
    if (!isVillage(c) || (c.kind ?? 'village') !== 'village' || !hasRole(c, 'ferry')) continue;
    if (c.x < cx * CELL - 140 || c.x > (cx + 1) * CELL + 140
      || c.z < cz * CELL - 140 || c.z > (cz + 1) * CELL + 140) continue;
    let layout = layouts?.get(c);
    if (layout === undefined) {
      layout = villageCrossing(c, ctx, land);
      layouts?.set(c, layout);
    }
    if (layout?.cx === cx && layout.cz === cz) return layout.items;
  }
  return [];
}

export function planFerryCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  return crossingInCell(cx, cz, ctx, land);
}

export class Ferry extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({ name: 'Ferry', geos: ferryModels(), blend, caps: CAPS, moving: [...onboard, 'wake'], cell: CELL, range: 104, fade: 76,
      swap: Object.fromEntries(Object.keys(CAPS).map(type => [type, type])) });
    this.ctx = settlements;
    this.layouts = new WeakMap();
    this.boatMatrix = new THREE.Matrix4();
    this.stroke = new THREE.Matrix4();
    this.heel = new THREE.Euler(0, 0, 0, 'YXZ');
  }

  plan(cx, cz) {
    return crossingInCell(cx, cz, this.ctx, this.ctx.land ?? LAND, this.layouts);
  }

  buildCell(cx, cz) {
    const batches = super.buildCell(cx, cz);
    const boat = batches.ferryBoat;
    if (!boat) return batches;
    // Giữ lộ trình và các vị trí trên boong cùng ô để CellScatter thu hồi khi bay xa.
    const docks = batches.ferryDock.mats;
    const vx = docks[28] - docks[12], vz = docks[30] - docks[14], span = Math.hypot(vx, vz);
    boat.route = { x: boat.mats[12], z: boat.mats[14], dx: vx / span, dz: vz / span,
      length: span - 2 * (DOCK_BACK + stopDistance(this.sizes.ferryBoat)), yaw: Math.atan2(vx, vz) };
    const inverse = new THREE.Matrix4().fromArray(boat.mats).invert();
    for (const type of onboard) {
      batches[type].onDeck = new THREE.Matrix4().fromArray(batches[type].mats).premultiply(inverse);
    }
    return batches;
  }

  update(camera, time = performance.now() / 1000) {
    super.update(camera, time);
    if (!this.group.visible || !this.meshes.ferryBoat.count) return;
    const land = this.ctx.land ?? LAND;
    let index = 0;
    for (const key of this.wanted) {
      const batches = this.cache.get(key), route = batches?.ferryBoat?.route;
      if (!route) continue;
      const { dx, dz, yaw, length } = route;
      const dwell = 3.5, leg = Math.max(4, length / 1.5), half = dwell + leg;
      const phase = route.x * 0.37 + route.z * 0.61;
      const clock = THREE.MathUtils.euclideanModulo(time + phase, 2 * half);
      const dir = clock < half ? 1 : -1;
      const t = Math.max(0, (clock % half - dwell) / leg);
      const eased = t * t * (3 - 2 * t);
      const d = length * (dir > 0 ? eased : 1 - eased);
      const x = route.x + dx * d, z = route.z + dz * d;
      const swell = Math.sin(time * 2.2 + phase);
      const pitch = Math.atan((waterY(land, x - dx, z - dz) - waterY(land, x + dx, z + dz)) / 2);
      const crossSlope = Math.atan(waterY(land, x + dz * 0.5, z - dx * 0.5) - waterY(land, x - dz * 0.5, z + dx * 0.5));
      this.heel.set(pitch + 0.009 * swell, yaw, crossSlope + 0.023 * Math.sin(time * 1.6 + phase));
      this.boatMatrix.compose(this._v.set(x, waterY(land, x, z) + 0.04 + 0.016 * swell, z),
        this._q.setFromEuler(this.heel), this._s.setScalar(this.sizes.ferryBoat));
      const speed = 4 * t * (1 - t);
      this.stroke.makeRotationX(dir * speed * 0.52 * Math.sin(time * 2.7 + phase));
      for (const type of onboard) {
        this._m.multiplyMatrices(this.boatMatrix, batches[type].onDeck);
        if (type === 'puntingPole') this._m.multiply(this.stroke);
        this.meshes[type].setMatrixAt(index, this._m);
      }
      // Vệt chữ V đổi đầu theo chiều chạy; nhỏ dần khi đò áp bến.
      const wx = x - dir * dx * HULL_HALF * this.sizes.ferryBoat, wz = z - dir * dz * HULL_HALF * this.sizes.ferryBoat;
      const spread = speed * (0.88 + 0.12 * swell);
      this.heel.set(dir * pitch, yaw + (dir < 0 ? Math.PI : 0), dir * crossSlope);
      this._m.compose(this._v.set(wx, waterY(land, wx, wz) + 0.035, wz),
        this._q.setFromEuler(this.heel), this._s.setScalar(spread * this.sizes.wake));
      this.meshes.wake.setMatrixAt(index, this._m);
      if (++index === this.meshes.ferryBoat.count) break;
    }
    for (const type of onboard) this.meshes[type].instanceMatrix.needsUpdate = true;
    this.meshes.wake.instanceMatrix.needsUpdate = true;
  }
}
