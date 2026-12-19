// Sinh vật nhỏ kiểu anime low-poly sống động quanh camera (bán kính 60 đơn vị, ô lưới 24 đơn vị):
// (1) Bướm nhiều màu bay lượn lách trên đồng cỏ hoa (forest < 0.5, không sa mạc, không lạnh), cánh vỗ đập nhanh xoay quanh thân, ban ngày 7h–18h.
// (2) Chuồn chuồn cánh trong suốt bay vút rồi đứng lơ lửng trên mặt sông và bờ hồ, ban ngày.
// (3) Cá nhảy lên khỏi mặt sông/hồ theo vòng cung rồi rơi xuống, có vòng sóng tròn loang ra và tia nước trắng khi chạm nước, ngẫu nhiên mỗi vài giây (cả ngày lẫn đêm).
// (4) Vịt bơi trên hồ và sông chậm, có vệt sóng chữ V phía sau, đàn vịt con nối đuôi theo sau mẹ, ban ngày.
// (5) Ong vàng bay vo ve quanh các khóm hoa trên đất khô, ban ngày.
// (6) Ban đêm chỉ còn cá nhảy.
import * as THREE from 'three';
import { world, heightAt, masksAt, mulberry } from './world.js';
import { part, merge, instancedMaterial } from './models.js';
import { shared, atmosphereGLSL } from './shaders.js';

export const TAU = Math.PI * 2;
export const CELL = 24;
export const RANGE = 60;
export const WATER_LEVEL = 0.4;
export const RIVER_THRESHOLD = 0.46;
export const MIN_LAND_HEIGHT = 0.5;

const RING8 = Array.from({ length: 8 }, (_, i) => [
  Math.cos((i * TAU) / 8),
  Math.sin((i * TAU) / 8),
]);

const BUTTERFLY_COLORS = [0xff6fae, 0xffb830, 0x4ec8ff, 0xb678ff, 0xff6b52, 0x6ce8b0, 0xffe055];
const DRAGONFLY_COLORS = [0x30d4f0, 0x3ce08a, 0xf24b5a, 0x528cff, 0xff9f38];
const FISH_COLORS = [0xff7844, 0xf4b630, 0x62c4e8, 0xf05868, 0xf5ece0];
const DUCK_COLORS = [0xf8f3e6, 0xdcc6a8, 0xfff0d2];
const DUCKLING_COLORS = [0xffdf4a, 0xffd238, 0xffe666];
const BEE_COLORS = [0xffcb28, 0xffbe1e, 0xffd640];

const EMPTY_MASKS = { forest: 0, desert: 0, red: 0, flat: 0, cold: 0, road: 0, river: 0 };

const defaultLand = {
  heightAt: (x, z) => (world.heights ? heightAt(x, z) : -20),
  masksAt: (x, z) => (world.mask0 && world.mask1 ? masksAt(x, z) : EMPTY_MASKS),
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function normalizeHour(hour = 12) {
  const h = Number(hour);
  if (!Number.isFinite(h)) return 12;
  return ((h % 24) + 24) % 24;
}

// Bướm hoạt động ban ngày đúng khung 7h–18h
export function butterflyDayFactor(hour) {
  const h = normalizeHour(hour);
  if (h < 7 || h > 18) return 0;
  return 0.35 + 0.65 * smoothstep(7, 7.6, h) * (1 - smoothstep(17.4, 18, h));
}

// Khung ban ngày chung cho chuồn chuồn, vịt, ong (mặt trời mọc ~6h, lặn ~18h); ban đêm = 0
export function critterDayFactor(hour) {
  const h = normalizeHour(hour);
  if (h < 6 || h > 18.2) return 0;
  return 0.35 + 0.65 * smoothstep(6, 6.7, h) * (1 - smoothstep(17.5, 18.2, h));
}

function getMasks(land, x, z) {
  return (land?.masksAt ? land.masksAt(x, z) : null) || EMPTY_MASKS;
}

export function isWaterAt(x, z, land = defaultLand) {
  if (land.heightAt(x, z) < WATER_LEVEL) return true;
  return (getMasks(land, x, z).river ?? 0) > RIVER_THRESHOLD;
}

export function waterSurfaceAt(x, z, land = defaultLand) {
  const h = land.heightAt(x, z);
  return h < WATER_LEVEL ? WATER_LEVEL : h;
}

export function isDryLandAt(x, z, land = defaultLand) {
  const h = land.heightAt(x, z);
  if (h < MIN_LAND_HEIGHT) return false;
  return (getMasks(land, x, z).river ?? 0) <= RIVER_THRESHOLD;
}

// Trường mật độ hoa dại đồng bộ với groundcover.js để ong/bướm quây quần quanh khóm hoa
function flowerField(x, z) {
  return Math.sin(x * 0.19 + Math.sin(z * 0.11) * 2) * Math.sin(z * 0.17 + Math.sin(x * 0.07) * 2);
}

function waterDiskValid(x, z, r, land) {
  if (!isWaterAt(x, z, land)) return false;
  for (const [dx, dz] of RING8) {
    if (!isWaterAt(x + dx * r, z + dz * r, land)) return false;
  }
  return true;
}

function dryDiskValid(x, z, r, land) {
  if (!isDryLandAt(x, z, land)) return false;
  for (const [dx, dz] of RING8) {
    if (!isDryLandAt(x + dx * r, z + dz * r, land)) return false;
  }
  return true;
}

function waterRelief(x, z, r, land) {
  let lo = waterSurfaceAt(x, z, land);
  let hi = lo;
  for (const [dx, dz] of RING8) {
    const wy = waterSurfaceAt(x + dx * r, z + dz * r, land);
    lo = Math.min(lo, wy);
    hi = Math.max(hi, wy);
  }
  return hi - lo;
}

function nearWaterShore(x, z, land) {
  for (const r of [1.6, 3.4]) {
    for (const [dx, dz] of RING8) {
      if (isWaterAt(x + dx * r, z + dz * r, land)) return true;
    }
  }
  return false;
}

// Vùng cấm côn trùng {x, z, r} (toạ độ thế giới): module khác đăng ký trước khi ô được dựng
export const critterAvoid = [];

// ---------------------------------------------------------------- Quy hoạch thuần túy theo ô 24 đơn vị (tất định với mulberry)

export function planCritters(cx, cz, land = defaultLand) {
  const ix = Math.trunc(cx);
  const iz = Math.trunc(cz);
  const cellSeed = (
    Math.imul(ix, 668265263) ^
    Math.imul(iz, 374761393) ^
    0x4c91a7d3
  ) | 0;
  const rnd = mulberry(cellSeed);

  const x0 = ix * CELL;
  const z0 = iz * CELL;
  const margin = 1.6;
  const span = CELL - margin * 2;
  const inCell = (x, z) => x >= x0 && x < x0 + CELL && z >= z0 && z < z0 + CELL;

  const items = [];

  // (1) Bướm nhiều màu trên đồng cỏ hoa: forest < 0.5, không sa mạc, không lạnh, chỉ trên đất khô (heightAt >= 0.5)
  const butterflyTarget = 6;
  let nButterfly = 0;
  for (let tries = 0; tries < 36 && nButterfly < butterflyTarget; tries++) {
    const x = x0 + margin + rnd() * span;
    const z = z0 + margin + rnd() * span;
    if (!inCell(x, z)) continue;
    const h = land.heightAt(x, z);
    if (h < MIN_LAND_HEIGHT || h > 34) continue;
    const m = getMasks(land, x, z);
    if (m.river > 0.3 || m.forest >= 0.5 || m.desert >= 0.12 || m.cold >= 0.2 || m.road > 0.35) continue;

    const wanderR = 0.65 + rnd() * 0.65;
    if (!dryDiskValid(x, z, wanderR + 0.25, land)) continue;
    let meadowOk = true;
    for (let k = 0; k < 8; k += 2) {
      const pm = getMasks(land, x + RING8[k][0] * wanderR, z + RING8[k][1] * wanderR);
      if (pm.forest >= 0.5 || pm.desert >= 0.12 || pm.cold >= 0.2) {
        meadowOk = false;
        break;
      }
    }
    if (!meadowOk) continue;

    const hoverAlt = 0.42 + rnd() * 0.72;
    items.push({
      type: 'butterfly',
      x,
      y: h + hoverAlt,
      z,
      groundY: h,
      hoverAlt,
      wanderR,
      yaw: rnd() * TAU,
      s: 0.85 + rnd() * 0.35,
      color: BUTTERFLY_COLORS[Math.floor(rnd() * BUTTERFLY_COLORS.length)],
      phase: rnd() * TAU,
      speed: 1.05 + rnd() * 0.75,
      flapSpeed: 23 + rnd() * 8,
    });
    nButterfly++;
  }

  // (5) Ong vàng bay vo ve quanh các khóm hoa (chỉ trên đất khô heightAt >= 0.5)
  const beeCandidates = [];
  for (let tries = 0; tries < 32; tries++) {
    const x = x0 + margin + rnd() * span;
    const z = z0 + margin + rnd() * span;
    const h = land.heightAt(x, z);
    if (h < MIN_LAND_HEIGHT || h > 32) continue;
    const m = getMasks(land, x, z);
    if (m.river > 0.3 || m.desert >= 0.16 || m.cold >= 0.25 || m.forest > 0.72 || m.road > 0.3) continue;
    const orbitR = 0.26 + rnd() * 0.24;
    if (!dryDiskValid(x, z, orbitR + 0.28, land)) continue;
    beeCandidates.push({ x, z, h, orbitR, score: flowerField(x, z) + rnd() * 0.15 });
  }
  beeCandidates.sort((a, b) => b.score - a.score);
  const patches = beeCandidates.slice(0, 3);
  for (const patch of patches) {
    const beesInPatch = 2 + Math.floor(rnd() * 2); // 2..3 con ong mỗi khóm hoa
    for (let b = 0; b < beesInPatch; b++) {
      const a = (b / beesInPatch) * TAU + rnd() * 0.8;
      const r = patch.orbitR * (0.45 + rnd() * 0.55);
      const bx = patch.x + Math.cos(a) * r * 0.35;
      const bz = patch.z + Math.sin(a) * r * 0.35;
      const bh = land.heightAt(bx, bz);
      if (!inCell(bx, bz) || bh < MIN_LAND_HEIGHT || isWaterAt(bx, bz, land)) continue;
      const hoverAlt = 0.22 + rnd() * 0.22;
      items.push({
        type: 'bee',
        x: bx,
        y: bh + hoverAlt,
        z: bz,
        groundY: patch.h,
        flowerX: patch.x,
        flowerZ: patch.z,
        hoverAlt,
        orbitR: patch.orbitR,
        orbitSpeed: 2.3 + rnd() * 1.4,
        dir: rnd() < 0.5 ? 1 : -1,
        yaw: rnd() * TAU,
        s: 0.88 + rnd() * 0.28,
        color: BEE_COLORS[Math.floor(rnd() * BEE_COLORS.length)],
        phase: rnd() * TAU,
        flapSpeed: 48 + rnd() * 10,
      });
    }
  }

  // (2) Chuồn chuồn cánh trong suốt trên mặt sông và bờ hồ
  const dragonflyTarget = 4;
  let nDragonfly = 0;
  for (let tries = 0; tries < 36 && nDragonfly < dragonflyTarget; tries++) {
    const x = x0 + margin + rnd() * span;
    const z = z0 + margin + rnd() * span;
    if (!inCell(x, z)) continue;
    const h = land.heightAt(x, z);
    const m = getMasks(land, x, z);
    if (m.cold >= 0.35 || h < -2.2) continue;

    const onRiver = m.river > RIVER_THRESHOLD;
    const onLakeShallow = h < WATER_LEVEL && h > -1.4 && nearWaterShore(x, z, land);
    const onShore = h >= WATER_LEVEL && h <= 1.65 && (m.river > 0.22 || nearWaterShore(x, z, land));
    if (!onRiver && !onLakeShallow && !onShore) continue;

    const baseY = Math.max(WATER_LEVEL, h);
    const waypoints = [];
    for (let w = 0; w < 4; w++) {
      const wa = (w / 4) * TAU + rnd() * 0.9;
      const wr = 0.45 + rnd() * 0.85;
      const wx = clamp(x + Math.cos(wa) * wr, x0 + 0.4, x0 + CELL - 0.4);
      const wz = clamp(z + Math.sin(wa) * wr, z0 + 0.4, z0 + CELL - 0.4);
      const wy = Math.max(WATER_LEVEL, land.heightAt(wx, wz)) + 0.28 + rnd() * 0.52;
      waypoints.push([wx, wy, wz]);
    }

    items.push({
      type: 'dragonfly',
      x,
      y: waypoints[0][1],
      z,
      surfaceY: baseY,
      waypoints,
      yaw: rnd() * TAU,
      s: 0.88 + rnd() * 0.3,
      color: DRAGONFLY_COLORS[Math.floor(rnd() * DRAGONFLY_COLORS.length)],
      phase: rnd() * 4,
      cycleRate: 0.46 + rnd() * 0.24,
      flapSpeed: 46 + rnd() * 12,
    });
    nDragonfly++;
  }

  // (3) Cá nhảy trên mặt sông/hồ theo vòng cung, ngẫu nhiên mỗi vài giây (chỉ ở nơi là nước)
  const fishTarget = 5;
  const placedFish = [];
  for (let tries = 0; tries < 44 && placedFish.length < fishTarget; tries++) {
    const x = x0 + margin + rnd() * span;
    const z = z0 + margin + rnd() * span;
    if (!inCell(x, z) || !isWaterAt(x, z, land)) continue;
    const arcHalfLen = 0.34 + rnd() * 0.22;
    if (!waterDiskValid(x, z, arcHalfLen + 0.22, land)) continue;
    if (waterRelief(x, z, arcHalfLen + 0.22, land) > 0.85) continue;
    if (placedFish.some((f) => Math.hypot(f.x - x, f.z - z) < 2.2)) continue;

    const wy = waterSurfaceAt(x, z, land);
    const period = 3.2 + rnd() * 2.4;
    const fish = {
      type: 'fish',
      x,
      y: wy,
      z,
      waterY: wy,
      arcHalfLen,
      jumpHeight: 0.45 + rnd() * 0.35,
      jumpDur: 0.78 + rnd() * 0.2,
      period,
      // Phân bố pha đều cộng nhiễu nhỏ để quanh vùng nước luôn có cá vọt lên tự nhiên
      phaseOffset: ((placedFish.length / fishTarget) + rnd() * 0.18) * period,
      yaw: rnd() * TAU,
      s: 0.85 + rnd() * 0.35,
      color: FISH_COLORS[Math.floor(rnd() * FISH_COLORS.length)],
      seed: Math.floor(rnd() * 100000),
    };
    placedFish.push(fish);
    items.push(fish);
  }

  // (4) Vịt mẹ dẫn đàn vịt con bơi trên hồ và sông chậm (chỉ ở nơi là nước)
  const duckTarget = 2;
  const placedDucks = [];
  for (let tries = 0; tries < 44 && placedDucks.length < duckTarget; tries++) {
    const x = x0 + 2.4 + rnd() * (CELL - 4.8);
    const z = z0 + 2.4 + rnd() * (CELL - 4.8);
    if (!inCell(x, z) || !isWaterAt(x, z, land)) continue;
    const m = getMasks(land, x, z);
    if (m.cold >= 0.65) continue;

    const swimR = 0.95 + rnd() * 0.75;
    if (!waterDiskValid(x, z, swimR + 0.32, land)) continue;
    // Chỉ chọn hồ hoặc sông chảy chậm (độ dốc mặt nước nhỏ)
    if (waterRelief(x, z, swimR + 0.32, land) > 0.45) continue;
    if (placedDucks.some((d) => Math.hypot(d.x - x, d.z - z) < swimR + d.swimR + 1.5)) continue;

    const wy = waterSurfaceAt(x, z, land);
    const ducklingCount = 2 + Math.floor(rnd() * 3); // 2..4 vịt con nối đuôi theo mẹ
    const duck = {
      type: 'duck',
      x,
      y: wy,
      z,
      waterY: wy,
      swimR,
      aspect: 0.68 + rnd() * 0.26,
      speed: 0.24 + rnd() * 0.1,
      dir: rnd() < 0.5 ? 1 : -1,
      yaw: rnd() * TAU,
      s: 0.92 + rnd() * 0.22,
      color: DUCK_COLORS[Math.floor(rnd() * DUCK_COLORS.length)],
      ducklingColor: DUCKLING_COLORS[Math.floor(rnd() * DUCKLING_COLORS.length)],
      ducklings: ducklingCount,
      phase: rnd() * TAU,
    };
    placedDucks.push(duck);
    items.push(duck);
  }

  // bỏ côn trùng trong vùng cấm (vd. sân đấu trường kinh đô Orc)
  return critterAvoid.length ? items.filter((it) => !critterAvoid.some((a) => Math.hypot(it.x - a.x, it.z - a.z) < a.r)) : items;
}

// ---------------------------------------------------------------- Quỹ đạo chuyển động tất định

export function duckOrbitState(duck, angle, land = defaultLand) {
  const rx = duck.swimR * 0.9;
  const rz = duck.swimR * duck.aspect * 0.9;
  const wobble = duck.swimR * 0.07;

  const lx = Math.cos(angle) * rx;
  const lz = Math.sin(angle) * rz + Math.sin(angle * 2) * wobble;
  const dlx = -Math.sin(angle) * rx * duck.dir;
  const dlz = (Math.cos(angle) * rz + 2 * Math.cos(angle * 2) * wobble) * duck.dir;

  const ca = Math.cos(duck.yaw);
  const sa = Math.sin(duck.yaw);
  const x = duck.x + lx * ca - lz * sa;
  const z = duck.z + lx * sa + lz * ca;
  const vx = dlx * ca - dlz * sa;
  const vz = dlx * sa + dlz * ca;
  const heading = Math.atan2(vx, vz);
  const y = waterSurfaceAt(x, z, land);
  return { x, y, z, heading };
}

// ---------------------------------------------------------------- Hình học low-poly phong cách anime dễ thương (mặt hướng +Z)

function triGeo(verts) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

function buildButterflyBodyGeo() {
  const thorax = new THREE.IcosahedronGeometry(0.028, 0);
  thorax.scale(0.85, 0.9, 1.45);
  const abdomen = new THREE.IcosahedronGeometry(0.024, 0);
  abdomen.scale(0.75, 0.78, 1.9);
  const head = new THREE.IcosahedronGeometry(0.022, 0);
  const antL = new THREE.BoxGeometry(0.006, 0.006, 0.055);
  antL.rotateY(0.38);
  antL.rotateX(-0.42);
  const antR = new THREE.BoxGeometry(0.006, 0.006, 0.055);
  antR.rotateY(-0.38);
  antR.rotateX(-0.42);

  return merge([
    part(thorax, 0x3b2a26, { z: 0.01 }),
    part(abdomen, 0x2e201d, { y: -0.004, z: -0.055 }),
    part(head, 0x45312c, { y: 0.006, z: 0.052 }),
    part(antL, 0x2e201d, { x: -0.014, y: 0.026, z: 0.075 }),
    part(antR, 0x2e201d, { x: 0.014, y: 0.026, z: 0.075 }),
  ]);
}

function buildButterflyWingGeo(side) {
  // Gốc bản lề tại x = 0 dọc thân (+Z), sải cánh mở sang trái (side = -1) hoặc phải (side = +1)
  const s = side;
  const fore = triGeo([
    0, 0, 0.055,
    0.185 * s, 0.014, 0.115,
    0.155 * s, 0.006, -0.02,
    0, 0, 0.055,
    0.155 * s, 0.006, -0.02,
    0, 0, -0.015,
  ]);
  const hind = triGeo([
    0, 0, -0.008,
    0.135 * s, 0.004, -0.018,
    0.105 * s, -0.004, -0.13,
    0, 0, -0.008,
    0.105 * s, -0.004, -0.13,
    0.018 * s, -0.004, -0.095,
  ]);
  const spot = new THREE.OctahedronGeometry(0.032, 0);
  spot.scale(1.15, 0.18, 1.15);

  return merge([
    part(fore, 0xffffff, { tint: 1 }),
    part(hind, 0xf0f0f0, { tint: 1 }),
    part(spot, 0xfff8e2, { x: 0.095 * s, y: 0.01, z: 0.042 }),
  ]);
}

function buildDragonflyBodyGeo() {
  const thorax = new THREE.IcosahedronGeometry(0.034, 0);
  thorax.scale(0.88, 0.95, 1.35);
  const head = new THREE.IcosahedronGeometry(0.03, 0);
  const eye = new THREE.IcosahedronGeometry(0.02, 0);
  const tail1 = new THREE.CylinderGeometry(0.014, 0.011, 0.15, 5);
  tail1.rotateX(Math.PI / 2);
  const tail2 = new THREE.CylinderGeometry(0.011, 0.007, 0.14, 5);
  tail2.rotateX(Math.PI / 2);

  return merge([
    part(thorax, 0xffffff, { z: 0.02, tint: 1 }),
    part(head, 0xffffff, { y: 0.006, z: 0.072, tint: 1 }),
    part(eye, 0x1b2b38, { x: -0.02, y: 0.012, z: 0.082 }),
    part(eye, 0x1b2b38, { x: 0.02, y: 0.012, z: 0.082 }),
    part(tail1, 0xffffff, { z: -0.095, tint: 1 }),
    part(tail2, 0x26323c, { z: -0.23 }),
  ]);
}

function buildDragonflyWingGeo(side) {
  const s = side;
  const fore = new THREE.PlaneGeometry(0.22, 0.036, 1, 1);
  fore.rotateX(-Math.PI / 2);
  fore.rotateY(-0.14 * s);
  fore.translate(0.112 * s, 0, 0.028);

  const hind = new THREE.PlaneGeometry(0.195, 0.042, 1, 1);
  hind.rotateX(-Math.PI / 2);
  hind.rotateY(0.16 * s);
  hind.translate(0.098 * s, 0, -0.022);

  return merge([
    part(fore, 0xe8f9ff, { tint: 1 }),
    part(hind, 0xdaf4ff, { tint: 1 }),
  ]);
}

function buildFishGeo() {
  const body = new THREE.IcosahedronGeometry(0.085, 1);
  body.scale(0.62, 0.85, 1.95);
  const belly = new THREE.IcosahedronGeometry(0.068, 0);
  belly.scale(0.55, 0.55, 1.55);
  const tail = triGeo([
    0, 0, -0.14,
    0, 0.078, -0.25,
    0, -0.072, -0.24,
  ]);
  const dorsal = triGeo([
    0, 0.062, 0.03,
    0, 0.115, -0.04,
    0, 0.055, -0.07,
  ]);
  const eye = new THREE.OctahedronGeometry(0.015, 0);

  return merge([
    part(body, 0xffffff, { tint: 1 }),
    part(belly, 0xfff7ea, { y: -0.022, z: 0.01 }),
    part(tail, 0xfff0dc, { tint: 1 }),
    part(dorsal, 0xffffff, { tint: 1 }),
    part(eye, 0x1e1c24, { x: -0.042, y: 0.018, z: 0.095 }),
    part(eye, 0x1e1c24, { x: 0.042, y: 0.018, z: 0.095 }),
  ]);
}

function buildRippleGeo() {
  const ring = new THREE.RingGeometry(0.82, 1.0, 20);
  ring.rotateX(-Math.PI / 2);
  return merge([part(ring, 0xeefbff)]);
}

function buildSplashGeo() {
  const drop = new THREE.OctahedronGeometry(0.038, 0);
  drop.scale(0.75, 1.45, 0.75);
  return merge([part(drop, 0xf7fdff)]);
}

function buildDuckGeo() {
  // Vịt mẹ mũm mĩm kiểu anime, mặt hướng +Z
  const body = new THREE.IcosahedronGeometry(0.115, 1);
  body.scale(0.92, 0.72, 1.38);
  const neck = new THREE.CylinderGeometry(0.036, 0.046, 0.085, 6);
  const head = new THREE.IcosahedronGeometry(0.062, 1);
  const bill = new THREE.BoxGeometry(0.052, 0.022, 0.062);
  const tail = new THREE.ConeGeometry(0.048, 0.11, 5);
  tail.rotateX(-Math.PI / 2 + 0.48);
  const wing = new THREE.IcosahedronGeometry(0.075, 0);
  wing.scale(0.32, 0.55, 1.15);
  const eye = new THREE.OctahedronGeometry(0.013, 0);

  return merge([
    part(body, 0xffffff, { y: 0.055, tint: 1 }),
    part(wing, 0xf0eadc, { x: -0.095, y: 0.068, z: -0.01, tint: 1 }),
    part(wing, 0xf0eadc, { x: 0.095, y: 0.068, z: -0.01, tint: 1 }),
    part(neck, 0xffffff, { y: 0.115, z: 0.095, tint: 1 }),
    part(head, 0xffffff, { y: 0.168, z: 0.115, tint: 1 }),
    part(bill, 0xf59b23, { y: 0.156, z: 0.182 }),
    part(tail, 0xffffff, { y: 0.092, z: -0.155, tint: 1 }),
    part(eye, 0x1f1916, { x: -0.046, y: 0.178, z: 0.138 }),
    part(eye, 0x1f1916, { x: 0.046, y: 0.178, z: 0.138 }),
  ]);
}

function buildDucklingGeo() {
  // Vịt con tròn xoe đầu to mỏ nhỏ dễ thương
  const body = new THREE.IcosahedronGeometry(0.062, 1);
  body.scale(0.98, 0.84, 1.22);
  const head = new THREE.IcosahedronGeometry(0.048, 1);
  const bill = new THREE.BoxGeometry(0.034, 0.016, 0.038);
  const eye = new THREE.OctahedronGeometry(0.01, 0);

  return merge([
    part(body, 0xffffff, { y: 0.038, tint: 1 }),
    part(head, 0xffffff, { y: 0.098, z: 0.048, tint: 1 }),
    part(bill, 0xff9224, { y: 0.09, z: 0.095 }),
    part(eye, 0x1f1916, { x: -0.035, y: 0.106, z: 0.066 }),
    part(eye, 0x1f1916, { x: 0.035, y: 0.106, z: 0.066 }),
  ]);
}

function buildDuckWakeGeo() {
  // Vệt sóng chữ V mở rộng về phía sau (-Z), mũi chữ V ngay sau đuôi vịt
  const armL = triGeo([
    -0.02, 0, 0.02,
    -0.32, 0, -0.58,
    -0.23, 0, -0.61,
  ]);
  const armR = triGeo([
    0.02, 0, 0.02,
    0.23, 0, -0.61,
    0.32, 0, -0.58,
  ]);
  return merge([
    part(armL, 0xe8f9ff),
    part(armR, 0xe8f9ff),
  ]);
}

function buildBeeBodyGeo() {
  // Ong vàng tròn mập có hai sọc nâu đen kiểu anime
  const body = new THREE.IcosahedronGeometry(0.044, 1);
  body.scale(0.92, 0.9, 1.32);
  const stripe1 = new THREE.CylinderGeometry(0.042, 0.042, 0.022, 8);
  stripe1.rotateX(Math.PI / 2);
  const stripe2 = new THREE.CylinderGeometry(0.037, 0.037, 0.02, 8);
  stripe2.rotateX(Math.PI / 2);
  const stinger = new THREE.ConeGeometry(0.012, 0.028, 5);
  stinger.rotateX(-Math.PI / 2);
  const eye = new THREE.OctahedronGeometry(0.011, 0);

  return merge([
    part(body, 0xffffff, { tint: 1 }),
    part(stripe1, 0x2b1e17, { z: 0.008 }),
    part(stripe2, 0x2b1e17, { z: -0.026 }),
    part(stinger, 0x2b1e17, { z: -0.066 }),
    part(eye, 0x1c1512, { x: -0.025, y: 0.01, z: 0.044 }),
    part(eye, 0x1c1512, { x: 0.025, y: 0.01, z: 0.044 }),
  ]);
}

function buildBeeWingGeo(side) {
  const s = side;
  const wing = new THREE.CircleGeometry(0.038, 7);
  wing.scale(1.45, 0.82, 1);
  wing.rotateX(-Math.PI / 2);
  wing.translate(0.052 * s, 0, -0.004);
  return merge([part(wing, 0xf2fbff, { tint: 1 })]);
}

// ---------------------------------------------------------------- Vật liệu cánh trong suốt & bọt sóng mặt nước

function createTranslucentWingMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uFade: { value: new THREE.Vector2(45, RANGE) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 fx;
      uniform vec2 uFade;
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying float vFade;
      void main() {
        mat4 im = modelMatrix * instanceMatrix;
        vec3 origin = im[3].xyz;
        float d = distance(cameraPosition, origin);
        vFade = 1.0 - smoothstep(uFade.x, uFade.y, d);
        vec4 w = im * vec4(position * vFade, 1.0);
        vec3 tint = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          tint = instanceColor;
        #endif
        vColor = color * mix(vec3(1.0), tint, fx.y);
        vNormalW = normalize(mat3(im) * normal);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying float vFade;
      ${atmosphereGLSL}
      void main() {
        if (vFade < 0.01) discard;
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        float glint = pow(max(dot(N, uSunDir), 0.0), 4.0) * 0.55;
        vec3 col = vColor * (uSunColor * (0.65 + glint) + uAmbient * 0.85);
        gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), 0.48 * vFade);
      }`,
  });
}

function createWaterFoamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uFade: { value: new THREE.Vector2(45, RANGE) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 color;
      uniform vec2 uFade;
      varying vec3 vColor;
      varying vec3 vWorld;
      varying float vAlpha;
      void main() {
        mat4 im = modelMatrix * instanceMatrix;
        vec3 origin = im[3].xyz;
        float d = distance(cameraPosition, origin);
        float fade = 1.0 - smoothstep(uFade.x, uFade.y, d);
        vec4 w = im * vec4(position, 1.0);
        vec3 inst = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          inst = instanceColor;
        #endif
        vColor = color;
        vWorld = w.xyz;
        vAlpha = inst.r * fade;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vWorld;
      varying float vAlpha;
      ${atmosphereGLSL}
      void main() {
        if (vAlpha < 0.01) discard;
        vec3 light = uSunColor * 0.52 + uAmbient * 0.9 + vec3(0.16, 0.2, 0.26);
        vec3 col = vColor * light;
        gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), clamp(vAlpha, 0.0, 0.92));
      }`,
  });
}

// ---------------------------------------------------------------- Lớp Critters

const CAPS = {
  butterflyBody: 320,
  butterflyWingL: 320,
  butterflyWingR: 320,
  dragonflyBody: 240,
  dragonflyWingL: 240,
  dragonflyWingR: 240,
  fish: 240,
  fishRipple: 480,
  fishSplash: 960,
  duck: 120,
  duckling: 360,
  duckWake: 480,
  beeBody: 360,
  beeWingL: 360,
  beeWingR: 360,
};

const AXIS_Z = new THREE.Vector3(0, 0, 1);

export class Critters {
  constructor(land = defaultLand) {
    this.land = land;
    this._usesDefaultLand = land === defaultLand;
    this._hadWorld = Boolean(world.heights);
    this.cellCache = new Map();

    this.group = new THREE.Group();
    this.group.name = 'Critters';
    this.group.visible = false;

    const solidMat = instancedMaterial({ fadeStart: 46, fadeEnd: RANGE, roofLines: false });
    const wingMat = createTranslucentWingMaterial();
    const foamMat = createWaterFoamMaterial();

    const makeMesh = (name, geo, mat, cap) => {
      const mesh = new THREE.InstancedMesh(geo, mat, cap);
      mesh.name = name;
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    };

    this.meshes = {
      butterflyBody: makeMesh('butterflyBody', buildButterflyBodyGeo(), solidMat, CAPS.butterflyBody),
      butterflyWingL: makeMesh('butterflyWingL', buildButterflyWingGeo(-1), solidMat, CAPS.butterflyWingL),
      butterflyWingR: makeMesh('butterflyWingR', buildButterflyWingGeo(1), solidMat, CAPS.butterflyWingR),
      dragonflyBody: makeMesh('dragonflyBody', buildDragonflyBodyGeo(), solidMat, CAPS.dragonflyBody),
      dragonflyWingL: makeMesh('dragonflyWingL', buildDragonflyWingGeo(-1), wingMat, CAPS.dragonflyWingL),
      dragonflyWingR: makeMesh('dragonflyWingR', buildDragonflyWingGeo(1), wingMat, CAPS.dragonflyWingR),
      fish: makeMesh('fish', buildFishGeo(), solidMat, CAPS.fish),
      fishRipple: makeMesh('fishRipple', buildRippleGeo(), foamMat, CAPS.fishRipple),
      fishSplash: makeMesh('fishSplash', buildSplashGeo(), foamMat, CAPS.fishSplash),
      duck: makeMesh('duck', buildDuckGeo(), solidMat, CAPS.duck),
      duckling: makeMesh('duckling', buildDucklingGeo(), solidMat, CAPS.duckling),
      duckWake: makeMesh('duckWake', buildDuckWakeGeo(), foamMat, CAPS.duckWake),
      beeBody: makeMesh('beeBody', buildBeeBodyGeo(), solidMat, CAPS.beeBody),
      beeWingL: makeMesh('beeWingL', buildBeeWingGeo(-1), wingMat, CAPS.beeWingL),
      beeWingR: makeMesh('beeWingR', buildBeeWingGeo(1), wingMat, CAPS.beeWingR),
    };

    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._qFlap = new THREE.Quaternion();
    this._qWing = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._pHinge = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
  }

  _getCell(cx, cz) {
    if (this._usesDefaultLand && Boolean(world.heights) !== this._hadWorld) {
      this._hadWorld = Boolean(world.heights);
      this.cellCache.clear();
    }
    const key = `${cx},${cz}`;
    let list = this.cellCache.get(key);
    if (!list) {
      list = planCritters(cx, cz, this.land);
      this.cellCache.set(key, list);
      if (this.cellCache.size > 196) {
        const oldest = this.cellCache.keys().next().value;
        this.cellCache.delete(oldest);
      }
    }
    return list;
  }

  _writeInstance(mesh, idx, pos, quat, scale, hexOrRgb) {
    this._m.compose(pos, quat, scale);
    this._m.toArray(mesh.instanceMatrix.array, idx * 16);
    if (typeof hexOrRgb === 'number') this._c.setHex(hexOrRgb);
    else this._c.setRGB(hexOrRgb[0], hexOrRgb[1], hexOrRgb[2]);
    this._c.toArray(mesh.instanceColor.array, idx * 3);
  }

  _writeFlappingPair(meshL, idxL, meshR, idxR, bodyPos, bodyQuat, scaleVal, hingeY, hingeZ, flapAngle, color) {
    this._pHinge.set(0, hingeY * scaleVal, hingeZ * scaleVal).applyQuaternion(bodyQuat).add(bodyPos);
    this._s.setScalar(scaleVal);

    // Cánh trái (-X): quay -flapAngle quanh trục thân (+Z) để nhấc lên cùng pha với cánh phải (+X)
    this._qFlap.setFromAxisAngle(AXIS_Z, -flapAngle);
    this._qWing.multiplyQuaternions(bodyQuat, this._qFlap);
    this._writeInstance(meshL, idxL, this._pHinge, this._qWing, this._s, color);

    this._qFlap.setFromAxisAngle(AXIS_Z, flapAngle);
    this._qWing.multiplyQuaternions(bodyQuat, this._qFlap);
    this._writeInstance(meshR, idxR, this._pHinge, this._qWing, this._s, color);
  }

  _commitMesh(mesh, count) {
    mesh.count = count;
    mesh.visible = count > 0;
    if (!count) return;
    for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, count * attr.itemSize);
      attr.needsUpdate = true;
    }
  }

  update(camera, time = 0, hour = 12) {
    const cam = camera?.position ?? camera;
    if (!cam) return;

    const cx = cam.x ?? 0;
    const cy = cam.y ?? 0;
    const cz = cam.z ?? 0;
    const rangeSq = RANGE * RANGE;
    const bodyRangeSq = (RANGE - 0.32) * (RANGE - 0.32);

    const inRange = (x, y, z, rSq = rangeSq) => {
      const dx = x - cx;
      const dy = y - cy;
      const dz = z - cz;
      return dx * dx + dy * dy + dz * dz <= rSq;
    };

    const butterflyK = butterflyDayFactor(hour);
    const dayK = critterDayFactor(hour);

    const minCellX = Math.floor((cx - RANGE) / CELL);
    const maxCellX = Math.floor((cx + RANGE) / CELL);
    const minCellZ = Math.floor((cz - RANGE) / CELL);
    const maxCellZ = Math.floor((cz + RANGE) / CELL);

    let nBBody = 0;
    let nBWingL = 0;
    let nBWingR = 0;
    let nDBody = 0;
    let nDWingL = 0;
    let nDWingR = 0;
    let nFish = 0;
    let nRipple = 0;
    let nSplash = 0;
    let nDuck = 0;
    let nDuckling = 0;
    let nWake = 0;
    let nBeeBody = 0;
    let nBeeWingL = 0;
    let nBeeWingR = 0;

    const m = this.meshes;
    const e = this._e;
    const q = this._q;
    const p = this._p;
    const sc = this._s;

    for (let gz = minCellZ; gz <= maxCellZ; gz++) {
      const nearZ = clamp(cz, gz * CELL, (gz + 1) * CELL);
      if ((nearZ - cz) * (nearZ - cz) > rangeSq) continue;

      for (let gx = minCellX; gx <= maxCellX; gx++) {
        const nearX = clamp(cx, gx * CELL, (gx + 1) * CELL);
        if ((nearX - cx) * (nearX - cx) + (nearZ - cz) * (nearZ - cz) > rangeSq) continue;

        const cellItems = this._getCell(gx, gz);
        for (let idx = 0; idx < cellItems.length; idx++) {
          const it = cellItems[idx];

          // (1) Bướm nhiều màu bay lượn lách, cánh vỗ đập nhanh xoay quanh thân (7h–18h)
          if (it.type === 'butterfly') {
            if (butterflyK <= 0 || nBBody >= CAPS.butterflyBody) continue;
            const t = time * it.speed + it.phase;
            const ca = Math.cos(it.yaw);
            const sa = Math.sin(it.yaw);
            const lx = Math.sin(t) * it.wanderR;
            const lz = Math.sin(t * 2) * it.wanderR * 0.55;
            const dlx = Math.cos(t) * it.wanderR * it.speed;
            const dlz = Math.cos(t * 2) * 2 * it.wanderR * 0.55 * it.speed;

            const bx = it.x + lx * ca - lz * sa;
            const bz = it.z + lx * sa + lz * ca;
            const gh = this.land.heightAt(bx, bz);
            const bob = Math.sin(time * 5.2 + it.phase * 1.7) * 0.09 + Math.cos(time * 8.4 + it.phase) * 0.035;
            const by = Math.max(gh + 0.22, gh + it.hoverAlt + bob);
            if (!inRange(bx, by, bz, bodyRangeSq)) continue;

            const vx = dlx * ca - dlz * sa;
            const vz = dlx * sa + dlz * ca;
            const heading = Math.atan2(vx, vz);
            const bank = clamp(-Math.cos(t * 2) * 0.35, -0.45, 0.45);
            const pitch = -0.14 + Math.sin(time * 5.2 + it.phase) * 0.12;
            const scaleVal = it.s * butterflyK;

            e.set(pitch, heading, bank, 'YXZ');
            q.setFromEuler(e);
            p.set(bx, by, bz);
            sc.setScalar(scaleVal);
            this._writeInstance(m.butterflyBody, nBBody++, p, q, sc, 0xffffff);

            const flap = 0.16 + 0.92 * Math.sin(time * it.flapSpeed + it.phase * 2.3);
            this._writeFlappingPair(
              m.butterflyWingL,
              nBWingL++,
              m.butterflyWingR,
              nBWingR++,
              p,
              q,
              scaleVal,
              0.012,
              0.01,
              flap,
              it.color,
            );
            continue;
          }

          // (2) Chuồn chuồn cánh trong suốt bay vút rồi đứng lơ lửng (ban ngày)
          if (it.type === 'dragonfly') {
            if (dayK <= 0 || nDBody >= CAPS.dragonflyBody) continue;
            const wps = it.waypoints;
            const prog = ((time * it.cycleRate + it.phase) % wps.length + wps.length) % wps.length;
            const seg = Math.floor(prog);
            const u = prog - seg;
            const a = wps[seg];
            const b = wps[(seg + 1) % wps.length];

            // u thuộc [0, 0.24]: lao vút cực nhanh sang điểm mới; [0.24, 1]: đứng lơ lửng tại chỗ
            const dartFrac = 0.24;
            const darting = u < dartFrac;
            const k = darting ? smoothstep(0, dartFrac, u) : 1;
            const hoverBob = darting ? 0 : Math.sin(time * 9.5 + it.phase * 3.1) * 0.018;

            const dx = b[0] - a[0];
            const dy = b[1] - a[1];
            const dz = b[2] - a[2];
            const px = a[0] + dx * k + (darting ? 0 : Math.sin(time * 3.4 + it.phase) * 0.025);
            const py = a[1] + dy * k + hoverBob;
            const pz = a[2] + dz * k + (darting ? 0 : Math.cos(time * 3.1 + it.phase) * 0.025);
            if (!inRange(px, py, pz, bodyRangeSq)) continue;

            const heading = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : it.yaw;
            const pitch = darting ? 0.18 * Math.sin((u / dartFrac) * Math.PI) : Math.sin(time * 4.2 + it.phase) * 0.03;
            const roll = darting ? Math.sin((u / dartFrac) * Math.PI) * 0.16 : 0;
            const scaleVal = it.s * dayK;

            e.set(pitch, heading, roll, 'YXZ');
            q.setFromEuler(e);
            p.set(px, py, pz);
            sc.setScalar(scaleVal);
            this._writeInstance(m.dragonflyBody, nDBody++, p, q, sc, it.color);

            const flap = 0.08 + 0.34 * Math.sin(time * it.flapSpeed + it.phase * 4.1);
            this._writeFlappingPair(
              m.dragonflyWingL,
              nDWingL++,
              m.dragonflyWingR,
              nDWingR++,
              p,
              q,
              scaleVal,
              0.024,
              0.02,
              flap,
              0xe8faff,
            );
            continue;
          }

          // (3) Cá nhảy lên theo vòng cung + vòng sóng tròn loang ra + tia nước trắng (cả ngày lẫn đêm)
          if (it.type === 'fish') {
            const totalT = time + it.phaseOffset;
            const cycleIdx = Math.floor(totalT / it.period);
            const localT = totalT - cycleIdx * it.period;

            const jumpYaw = it.yaw + Math.sin(cycleIdx * 12.9898 + it.seed * 0.017) * Math.PI;
            const dirX = Math.sin(jumpYaw);
            const dirZ = Math.cos(jumpYaw);

            const x0 = it.x - dirX * it.arcHalfLen;
            const z0 = it.z - dirZ * it.arcHalfLen;
            const y0 = waterSurfaceAt(x0, z0, this.land);

            const x1 = it.x + dirX * it.arcHalfLen;
            const z1 = it.z + dirZ * it.arcHalfLen;
            const y1 = waterSurfaceAt(x1, z1, this.land);

            // Vòng sóng nhỏ lúc cá quẫy phóng khỏi mặt nước
            if (localT >= 0 && localT <= 0.72 && nRipple < CAPS.fishRipple && inRange(x0, y0 + 0.015, z0)) {
              const ru = localT / 0.72;
              const rad = (0.08 + 0.48 * ru) * it.s;
              const alpha = (1 - ru) * 0.65;
              e.set(0, 0, 0);
              q.setFromEuler(e);
              p.set(x0, y0 + 0.015, z0);
              sc.set(rad, 1, rad);
              this._writeInstance(m.fishRipple, nRipple++, p, q, sc, [alpha, alpha, alpha]);
            }

            // Cá vọt lên theo quỹ đạo parabol trên không
            if (localT >= 0 && localT <= it.jumpDur && nFish < CAPS.fish) {
              const u = localT / it.jumpDur;
              const fx = x0 + (x1 - x0) * u;
              const fz = z0 + (z1 - z0) * u;
              const fy = y0 + (y1 - y0) * u + 4 * it.jumpHeight * u * (1 - u);
              if (inRange(fx, fy, fz)) {
                const dyDu = (y1 - y0) + 4 * it.jumpHeight * (1 - 2 * u);
                const dhDu = Math.max(0.1, it.arcHalfLen * 2);
                const pitch = -Math.atan2(dyDu, dhDu);
                const wiggle = Math.sin(localT * 30 + it.phaseOffset) * 0.15;
                const roll = Math.sin(localT * 18 + it.phaseOffset) * 0.22;

                e.set(pitch, jumpYaw + wiggle, roll, 'YXZ');
                q.setFromEuler(e);
                p.set(fx, fy, fz);
                sc.setScalar(it.s);
                this._writeInstance(m.fish, nFish++, p, q, sc, it.color);
              }
            }

            // Khi cá chạm mặt nước: hai vòng sóng tròn đồng tâm loang rộng và chùm tia nước trắng bắn tung
            const st = localT - it.jumpDur;
            if (st >= 0 && st <= 1.45 && inRange(x1, y1 + 0.016, z1)) {
              if (st <= 1.32 && nRipple < CAPS.fishRipple) {
                const r1 = st / 1.32;
                const rad1 = (0.1 + 1.05 * r1) * it.s;
                const a1 = (1 - r1) * 0.9;
                e.set(0, 0, 0);
                q.setFromEuler(e);
                p.set(x1, y1 + 0.016, z1);
                sc.set(rad1, 1, rad1);
                this._writeInstance(m.fishRipple, nRipple++, p, q, sc, [a1, a1, a1]);
              }
              if (st >= 0.2 && nRipple < CAPS.fishRipple) {
                const r2 = (st - 0.2) / 1.25;
                const rad2 = (0.08 + 0.78 * r2) * it.s;
                const a2 = (1 - r2) * 0.72;
                e.set(0, 0, 0);
                q.setFromEuler(e);
                p.set(x1, y1 + 0.017, z1);
                sc.set(rad2, 1, rad2);
                this._writeInstance(m.fishRipple, nRipple++, p, q, sc, [a2, a2, a2]);
              }

              // Tia nước trắng văng lên khi cá rơi chạm mặt nước
              if (st <= 0.46) {
                const su = st / 0.46;
                const splashJets = 5;
                for (let k = 0; k < splashJets && nSplash < CAPS.fishSplash; k++) {
                  const ang = jumpYaw + (k / splashJets) * TAU + 0.37;
                  const outR = (0.04 + 0.32 * su) * it.s;
                  const lift = Math.max(0.01, (1.18 * st - 2.45 * st * st) * 1.25 * it.s);
                  const sx = x1 + Math.sin(ang) * outR;
                  const sy = y1 + lift;
                  const sz = z1 + Math.cos(ang) * outR;
                  if (!inRange(sx, sy, sz)) continue;

                  const jetPitch = 0.45 + su * 0.85;
                  const dropScale = it.s * (1.05 - su * 0.6);
                  const alpha = 1 - su * 0.82;
                  e.set(jetPitch, ang, 0, 'YXZ');
                  q.setFromEuler(e);
                  p.set(sx, sy, sz);
                  sc.setScalar(dropScale);
                  this._writeInstance(m.fishSplash, nSplash++, p, q, sc, [alpha, alpha, alpha]);
                }
              }
            }
            continue;
          }

          // (4) Vịt mẹ bơi kèm vệt sóng chữ V phía sau và đàn vịt con nối đuôi theo sau mẹ (ban ngày)
          if (it.type === 'duck') {
            if (dayK <= 0 || nDuck >= CAPS.duck) continue;
            const omega = it.speed / Math.max(0.35, it.swimR);
            const motherAngle = it.phase + time * omega * it.dir;
            const mom = duckOrbitState(it, motherAngle, this.land);
            const scaleVal = it.s * dayK;

            if (inRange(mom.x, mom.y, mom.z, bodyRangeSq)) {
              const bob = Math.sin(time * 3.1 + it.phase) * 0.008;
              const rock = Math.sin(time * 2.6 + it.phase) * 0.045;
              e.set(0, mom.heading, rock, 'YXZ');
              q.setFromEuler(e);
              p.set(mom.x, mom.y + bob, mom.z);
              sc.setScalar(scaleVal);
              this._writeInstance(m.duck, nDuck++, p, q, sc, it.color);

              // Vệt sóng chữ V sau lưng vịt mẹ
              if (nWake < CAPS.duckWake) {
                const pulse = 0.92 + 0.12 * Math.sin(time * 4.2 + it.phase);
                const wakeAlpha = 0.62 * dayK;
                e.set(0, mom.heading, 0);
                q.setFromEuler(e);
                p.set(
                  mom.x - Math.sin(mom.heading) * 0.09 * scaleVal,
                  mom.y + 0.014,
                  mom.z - Math.cos(mom.heading) * 0.09 * scaleVal,
                );
                sc.set(scaleVal * pulse, 1, scaleVal * (0.95 + 0.15 * Math.cos(time * 3.6 + it.phase)));
                this._writeInstance(m.duckWake, nWake++, p, q, sc, [wakeAlpha, wakeAlpha, wakeAlpha]);
              }
            }

            // Đàn vịt con bơi nối đuôi theo đúng quỹ đạo phía sau mẹ
            const stepLag = 0.34 / Math.max(0.4, it.swimR);
            for (let k = 1; k <= it.ducklings && nDuckling < CAPS.duckling; k++) {
              const chickAngle = motherAngle - it.dir * (0.14 / Math.max(0.4, it.swimR) + k * stepLag);
              const chick = duckOrbitState(it, chickAngle, this.land);
              if (!inRange(chick.x, chick.y, chick.z, bodyRangeSq)) continue;

              const waddle = Math.sin(time * 5.8 + k * 1.9 + it.phase) * 0.09;
              const chickBob = Math.sin(time * 4.7 + k * 1.4 + it.phase) * 0.006;
              const chickScale = scaleVal * Math.max(0.72, 0.96 - k * 0.04);

              e.set(0, chick.heading + waddle * 0.4, waddle, 'YXZ');
              q.setFromEuler(e);
              p.set(chick.x, chick.y + chickBob, chick.z);
              sc.setScalar(chickScale);
              this._writeInstance(m.duckling, nDuckling++, p, q, sc, it.ducklingColor);

              if (nWake < CAPS.duckWake) {
                const wakeAlpha = 0.42 * dayK;
                e.set(0, chick.heading, 0);
                q.setFromEuler(e);
                p.set(
                  chick.x - Math.sin(chick.heading) * 0.05 * chickScale,
                  chick.y + 0.013,
                  chick.z - Math.cos(chick.heading) * 0.05 * chickScale,
                );
                sc.set(chickScale * 0.56, 1, chickScale * 0.52);
                this._writeInstance(m.duckWake, nWake++, p, q, sc, [wakeAlpha, wakeAlpha, wakeAlpha]);
              }
            }
            continue;
          }

          // (5) Ong vàng bay vo ve quanh các khóm hoa (ban ngày)
          if (it.type === 'bee') {
            if (dayK <= 0 || nBeeBody >= CAPS.beeBody) continue;
            const ang = time * it.orbitSpeed * it.dir + it.phase;
            const rMod = 0.65 + 0.35 * Math.sin(time * 3.3 + it.phase * 1.9);
            const r = it.orbitR * rMod;
            const bx = it.flowerX + Math.cos(ang) * r;
            const bz = it.flowerZ + Math.sin(ang) * r;
            const gh = this.land.heightAt(bx, bz);
            const dip = 0.14 * Math.abs(Math.sin(time * 2.3 + it.phase));
            const buzz = Math.sin(time * 13.5 + it.phase * 2.7) * 0.022;
            const by = Math.max(gh + 0.14, gh + it.hoverAlt + dip + buzz);
            if (!inRange(bx, by, bz, bodyRangeSq)) continue;

            const vx = -Math.sin(ang) * it.dir;
            const vz = Math.cos(ang) * it.dir;
            const heading = Math.atan2(vx, vz) + Math.sin(time * 7.5 + it.phase) * 0.18;
            const pitch = 0.1 + Math.cos(time * 4.6 + it.phase) * 0.12;
            const scaleVal = it.s * dayK;

            e.set(pitch, heading, Math.sin(time * 8.2 + it.phase) * 0.14, 'YXZ');
            q.setFromEuler(e);
            p.set(bx, by, bz);
            sc.setScalar(scaleVal);
            this._writeInstance(m.beeBody, nBeeBody++, p, q, sc, it.color);

            const flap = 0.12 + 0.48 * Math.sin(time * it.flapSpeed + it.phase * 3.7);
            this._writeFlappingPair(
              m.beeWingL,
              nBeeWingL++,
              m.beeWingR,
              nBeeWingR++,
              p,
              q,
              scaleVal,
              0.036,
              0.004,
              flap,
              0xf4fcff,
            );
          }
        }
      }
    }

    this._commitMesh(m.butterflyBody, nBBody);
    this._commitMesh(m.butterflyWingL, nBWingL);
    this._commitMesh(m.butterflyWingR, nBWingR);
    this._commitMesh(m.dragonflyBody, nDBody);
    this._commitMesh(m.dragonflyWingL, nDWingL);
    this._commitMesh(m.dragonflyWingR, nDWingR);
    this._commitMesh(m.fish, nFish);
    this._commitMesh(m.fishRipple, nRipple);
    this._commitMesh(m.fishSplash, nSplash);
    this._commitMesh(m.duck, nDuck);
    this._commitMesh(m.duckling, nDuckling);
    this._commitMesh(m.duckWake, nWake);
    this._commitMesh(m.beeBody, nBeeBody);
    this._commitMesh(m.beeWingL, nBeeWingL);
    this._commitMesh(m.beeWingR, nBeeWingR);

    this.group.visible =
      nBBody + nDBody + nFish + nRipple + nSplash + nDuck + nDuckling + nBeeBody > 0;
  }
}
