// Lũy tre làng: vòng bụi tre cao vút bao quanh xóm, thân tre có đốt cong vươn ra ngoài, tán lá xanh mướt đung đưa,
// bụi tre non thấp xen giữa, măng nhú dưới gốc, lá tre khô rụng; vòng tre để hở lối vào đúng chỗ có đường.
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { hasRole, isVillage } from './plan.js';
import { ball, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt };
export const RING = [19, 25]; // bán kính lũy tre quanh tâm làng
const SPACING = 2.8; // khoảng cách giữa hai bụi dọc vòng
const GATES = 2; // số lối hở tối thiểu

export const CAPS = { bambooClump: 600, bambooYoung: 500, bambooShoot: 900, bambooLitter: 600 };

const CULM = [0x7fae3e, 0x6c9c34, 0x92bc4c, 0x5e8a2e];
const NODE = 0xc8d080;
const LEAF = [0x6cbc3e, 0x58a834, 0x84cc4a, 0x4e9a30];

// một thân tre: các đốt nối nhau cong dần ra ngoài theo hướng a, có vòng đốt sáng
function culm(parts, rnd, a, h, lean, r0, color) {
  const n = 6;
  let prev = [Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18];
  for (let i = 1; i <= n; i++) {
    const u = i / n, out = 0.18 + lean * u * u;
    const p = [Math.cos(a) * out, h * u - lean * 0.25 * u * u * u, Math.sin(a) * out];
    const r = r0 * (1 - u * 0.55);
    parts.push(limb(prev, p, r * 1.05, r, color, {}, 6));
    parts.push(part(cyl(r * 1.25, r * 1.25, 0.05, 6), NODE, { x: p[0], y: p[1], z: p[2] }));
    prev = p;
  }
  // tán lá: nhiều nhánh lá mảnh rủ xuống dọc nửa trên thân, xoè ra ngoài như lông chim
  for (let k = 0; k < 9; k++) {
    const u = 0.42 + k * 0.07, out = 0.18 + lean * u * u;
    const y = h * u - lean * 0.25 * u * u * u;
    const side = (k % 2 ? 1 : -1) * (0.5 + rnd() * 0.6);
    const ry = -(a + side), len = 0.75 + rnd() * 0.35 - k * 0.03;
    const droop = 0.25 + k * 0.06;
    const spray = ball(1, len, 0.09, 0.26, 1).translate(len * 0.85, 0, 0).rotateZ(-droop).rotateY(ry);
    parts.push(part(spray, LEAF[(k + Math.floor(rnd() * 4)) % 4], { x: Math.cos(a) * out, y, z: Math.sin(a) * out }));
  }
  // ngọn rủ cong
  const ut = 1, outT = 0.18 + lean;
  const tip = ball(1, 0.7, 0.1, 0.22, 1).translate(0.6, 0, 0).rotateZ(-0.7).rotateY(-a);
  parts.push(part(tip, LEAF[0], { x: Math.cos(a) * outT, y: h * ut - lean * 0.25, z: Math.sin(a) * outT }));
}

export function bambooModels() {
  const rnd = mulberry(4417);
  const clump = [];
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996 + rnd() * 0.4;
    culm(clump, rnd, a, 7.2 + rnd() * 2.4, 1.8 + rnd() * 1.6, 0.075 + rnd() * 0.02, CULM[i % 4]);
  }
  clump.push(part(ball(0.9, 1.2, 0.45, 1.2, 1), 0x4e7a2e, { y: 0.25 }));
  const young = [];
  for (let i = 0; i < 6; i++) culm(young, rnd, i * 2.39996, 3.2 + rnd() * 1.4, 0.6 + rnd() * 0.6, 0.045, CULM[(i + 2) % 4]);
  young.push(part(ball(0.6, 1.2, 0.5, 1.2, 1), 0x5a8a32, { y: 0.2 }));
  // măng: búp nhọn nâu vàng có bẹ
  const shoot = merge([0, 1, 2].flatMap((i) => {
    const x = (i - 1) * 0.22, z = (i % 2) * 0.15, h = 0.32 + i * 0.09;
    return [
      part(cone(0.07, h, 7), 0xb88a48, { x, y: h / 2, z }),
      part(cone(0.085, h * 0.45, 7), 0x8a6a34, { x, y: h * 0.22, z }),
      part(cone(0.03, 0.1, 5), 0x9ac050, { x, y: h + 0.04, z }),
    ];
  }));
  // lá tre khô rụng thành thảm dưới gốc
  const litter = merge(Array.from({ length: 14 }, (_, i) => {
    const a = i * 2.39996, d = 0.25 + (i % 5) * 0.28;
    return part(new THREE.PlaneGeometry(0.34, 0.07).rotateX(-Math.PI / 2), i % 3 ? 0xd8b868 : 0xc09a50,
      { x: Math.cos(a) * d, y: 0.02 + (i % 3) * 0.004, z: Math.sin(a) * d, ry: a * 1.7 });
  }));
  const bambooClump = merge(clump), bambooYoung = merge(young);
  bambooClump.userData.sway = true;
  bambooYoung.userData.sway = true;
  return { bambooClump, bambooYoung, bambooShoot: shoot, bambooLitter: litter };
}

// Các bụi tre quanh một làng (xác định theo toạ độ làng): [{type, x, z, yaw, s}]
export function villageRing(c, land = LAND) {
  const rnd = mulberry(Math.imul(Math.round(c.x * 7), 2654435761) ^ Math.imul(Math.round(c.z * 7), 2246822519) ^ 0xb4b0);
  const m0 = land.masksAt(c.x, c.z);
  if (m0.desert > 0.2 || m0.cold > 0.3 || (m0.red ?? 0) > 0.5 || rnd() < 0.15) return [];
  const R = RING[0] + rnd() * (RING[1] - RING[0]);
  const n = Math.floor((TAU * R) / SPACING);
  // lối vào: hở vòng ở các góc có đường, thêm vài lối ngẫu nhiên cho đủ
  const gates = [];
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    if ((land.masksAt(c.x + Math.cos(a) * R, c.z + Math.sin(a) * R).road ?? 0) > 0.05) gates.push(a);
  }
  while (gates.length < GATES) gates.push(rnd() * TAU);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (rnd() - 0.5) * 0.06;
    if (gates.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.22)) continue;
    const r = R + (rnd() - 0.5) * 2.4;
    const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
    const h = land.heightAt(x, z);
    const m = land.masksAt(x, z);
    if (h < 0.4 || m.river > 0.04 || (m.road ?? 0) > 0.05) continue;
    if (Math.abs(land.heightAt(x + 1.5, z) - h) > 1.1 || Math.abs(land.heightAt(x, z + 1.5) - h) > 1.1) continue;
    const young = rnd() < 0.3;
    out.push({ type: young ? 'bambooYoung' : 'bambooClump', x, z, yaw: rnd() * TAU, s: 0.85 + rnd() * 0.35 });
    out.push({ type: 'bambooLitter', x: x + (rnd() - 0.5), z: z + (rnd() - 0.5), yaw: rnd() * TAU, s: 1 + rnd() * 0.6 });
    if (rnd() < 0.45) {
      const sa = a + (rnd() - 0.5) * 0.3, sr = r - 1.6 - rnd();
      out.push({ type: 'bambooShoot', x: c.x + Math.cos(sa) * sr, z: c.z + Math.sin(sa) * sr, yaw: rnd() * TAU, s: 0.8 + rnd() * 0.5 });
    }
  }
  return out;
}

const WARM_REGIONS = new Set([3, 4, 5, 6]);

export function planBambooCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const reach = RING[1] + 3 + CELL;
  const out = [];
  for (const c of ctx.clearings ?? []) {
    // Chỉ trồng lũy tre ở làng nghề 'forestry' thuộc vùng ấm (3, 4, 5, 6)
    if (!isVillage(c) || !hasRole(c, 'forestry')) continue;
    if (c.region !== undefined && !WARM_REGIONS.has(c.region)) continue;
    if (Math.abs(c.x - (x0 + CELL / 2)) > reach || Math.abs(c.z - (z0 + CELL / 2)) > reach) continue;
    if ((ctx.sites ?? []).some((s) => Math.hypot(s.wx - c.x, s.wz - c.z) < (s.radius ?? 0) + RING[1] + 4)) continue;
    for (const it of villageRing(c, land)) {
      if (it.x < x0 || it.x >= x0 + CELL || it.z < z0 || it.z >= z0 + CELL) continue;
      out.push({ ...it, y: land.heightAt(it.x, it.z) - (it.type === 'bambooLitter' ? 0 : 0.05) });
    }
  }
  return out;
}

export class Bamboo extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({ name: 'Bamboo', geos: bambooModels(), blend, caps: CAPS, cell: CELL, range: 170, fade: 130, sway: 0.9 });
    this.ctx = settlements;
  }

  plan(cx, cz) {
    return planBambooCell(cx, cz, this.ctx);
  }

  // cây không mọc chen vào giữa vòng tre: chỉ chặn dải vòng tre, không chặn cả làng
  occupiedAt(x, z) {
    if (!this.index) {
      this.index = new Map();
      for (const c of this.ctx.clearings ?? []) {
        const key = `${Math.floor(c.x / 64)},${Math.floor(c.z / 64)}`;
        if (!this.index.has(key)) this.index.set(key, []);
        this.index.get(key).push(c);
      }
      this.villageRings = new Map();
    }
    const gx = Math.floor(x / 64), gz = Math.floor(z / 64);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const c of this.index.get(`${gx + dx},${gz + dz}`) ?? []) {
          const d = Math.hypot(c.x - x, c.z - z);
          if (d < RING[0] - 3 || d > RING[1] + 3) continue;
          if (!this.villageRings.has(c)) this.villageRings.set(c, villageRing(c).length > 0);
          if (this.villageRings.get(c)) return true;
        }
      }
    }
    return false;
  }
}
