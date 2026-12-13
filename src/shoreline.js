// Bờ biển và bờ hồ khi bay thấp: đá bãi, vỏ ốc, sao biển, cỏ cát, gỗ trôi, thuyền úp, giàn phơi lưới, chòi chài.
// main.js: const shore = new Shoreline(settlements, shoreModels); scene.add(shore.group); trong vòng lặp shore.update(camera).
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';
import { part, merge } from './models.js';
import { inField } from './settlements.js';
import { CellScatter, relief, RING8, TAU } from './scatter.js';

const CELL = 18;

function models() {
  const rock = (r, c) => part(new THREE.DodecahedronGeometry(r, 0).scale(1, 0.55, 0.8), c, { y: r * 0.25, tint: 1 });
  const shell = merge([
    part(new THREE.ConeGeometry(0.06, 0.05, 7).rotateX(Math.PI / 2), 0xf4e4d0, { y: 0.02, tint: 1 }),
    part(new THREE.ConeGeometry(0.035, 0.09, 6), 0xe8c8b0, { x: 0.12, y: 0.03, z: 0.05, rx: 1.3, tint: 1 }),
    part(new THREE.SphereGeometry(0.03, 6, 4).scale(1, 0.5, 1), 0xf8f0e4, { x: -0.1, y: 0.01, z: 0.08 }),
  ]);
  // sao biển: năm cánh dẹt
  const star = merge(Array.from({ length: 5 }, (_, i) => part(new THREE.ConeGeometry(0.03, 0.13, 4).rotateZ(-Math.PI / 2).translate(0.065, 0, 0), 0xe86a3a, { y: 0.015, ry: (i * TAU) / 5, tint: 1 })));
  // cỏ cát: lá mảnh ngả gió
  const blade = (a, h, c) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.03, 0, 0, 0.03, 0, 0, 0.12, h, 0], 3));
    return part(g, c, { ry: a });
  };
  const dunegrass = merge(Array.from({ length: 11 }, (_, i) => blade(i * 2.3, 0.45 + (i % 4) * 0.1, i % 2 ? 0xb8b070 : 0x9aa060)));
  dunegrass.userData.sway = true;
  // gỗ trôi đơn giản (bản Blender thay khi có)
  const drift = merge([part(new THREE.CylinderGeometry(0.08, 0.11, 2, 6).rotateZ(Math.PI / 2), 0xc8b8a0, { y: 0.08 })]);
  const boat = merge([part(new THREE.SphereGeometry(0.4, 8, 4, 0, TAU, 0, Math.PI / 2).scale(2, 0.6, 0.8), 0x5a7a8a, { y: 0.05, tint: 1 })]);
  const rack = merge([
    part(new THREE.BoxGeometry(0.05, 1.1, 0.05), 0x7a5232, { x: -0.8, y: 0.55 }),
    part(new THREE.BoxGeometry(0.05, 1.1, 0.05), 0x7a5232, { x: 0.8, y: 0.55 }),
    part(new THREE.BoxGeometry(1.6, 0.7, 0.02), 0x6a7a68, { y: 0.65 }),
  ]);
  const hut = merge([part(new THREE.BoxGeometry(1, 0.6, 0.9), 0xb89a68, { y: 1 }), part(new THREE.ConeGeometry(0.85, 0.6, 4), 0xc8a050, { y: 1.6, ry: Math.PI / 4 })]);
  // vũng nước triều: đĩa nước nông viền đá
  const pool = merge([
    part(new THREE.CircleGeometry(0.7, 10).rotateX(-Math.PI / 2), 0x4aa8b8, { y: 0.03 }),
    ...Array.from({ length: 7 }, (_, i) => part(new THREE.DodecahedronGeometry(0.16, 0).scale(1, 0.6, 1), 0x8a8478, { x: Math.cos(i * 0.9) * 0.75, z: Math.sin(i * 0.9) * 0.75, y: 0.05, tint: 1 })),
  ]);
  return { rock: rock(0.35, 0x9a948a), pebbles: merge([rock(0.12, 0xa8a090), part(new THREE.DodecahedronGeometry(0.08, 0).scale(1, 0.6, 1), 0x8a8478, { x: 0.18, y: 0.02, z: 0.1, tint: 1 })]), shell, star, dunegrass, drift, boat, rack, hut, pool };
}

const CAPS = { rock: 600, pebbles: 900, shell: 900, star: 300, dunegrass: 2400, drift: 160, boat: 60, rack: 50, hut: 30, pool: 120 };
const STONES = [0xffffff, 0xe8e4dc, 0xd8d0c4, 0xf0e8d8];
const HULLS = [0x5a7a8a, 0x9a4a3a, 0x4a6a4a, 0x8a7a5a, 0x3a5a8a];

// khoảng cách tới nước gần nhất (dò 8 hướng, bước 2 đơn vị), Infinity nếu không thấy trong maxR
export function waterDistance(x, z, maxR = 10, land = { heightAt }) {
  for (let r = 2; r <= maxR; r += 2) for (const [dx, dz] of RING8) if (land.heightAt(x + dx * r, z + dz * r) < 0.3) return r;
  return Infinity;
}

// hướng từ đất ra nước (để thuyền, giàn lưới quay mặt ra biển)
function seaward(x, z, land) {
  let ax = 0, az = 0;
  for (const [dx, dz] of RING8) if (land.heightAt(x + dx * 6, z + dz * 6) < 0.3) { ax += dx; az += dz; }
  return Math.atan2(ax, az);
}

export function planShoreCell(cx, cz, clearings = [], land = { heightAt, masksAt }) {
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 40503) ^ 0x51ab7e);
  const items = [];
  const ok = (x, z, r) => {
    const h = land.heightAt(x, z);
    if (h < 0.42 || h > 2.6) return null;
    const m = land.masksAt(x, z);
    if (m.road > 0.2 || m.river > 0.3) return null;
    if (clearings.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r || inField(c, x, z, r))) return null;
    if (relief(x, z, Math.max(r, 0.6), land).d > 0.35 + r * 0.25) return null;
    return h;
  };
  const put = (type, x, z, r, extra = {}) => {
    const h = ok(x, z, r);
    if (h == null) return false;
    items.push({ type, x, y: h - 0.02, z, yaw: rnd() * TAU, s: 0.8 + rnd() * 0.45, tint: 0.9 + rnd() * 0.2, ...extra });
    return true;
  };
  // ô không giáp nước thì bỏ qua sớm
  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  if (waterDistance(mx, mz, 24, land) === Infinity) return items;
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 9; i++) {
      const x = cx * CELL + (i + rnd()) * 2, z = cz * CELL + (j + rnd()) * 2;
      const d = waterDistance(x, z, 10, land);
      if (d === Infinity) continue;
      const roll = rnd();
      if (d <= 2) {
        // mép nước: đá, vỏ ốc, sao biển, vũng triều
        if (roll < 0.16) put('pebbles', x, z, 0.3, { color: STONES[Math.floor(rnd() * 4)] });
        else if (roll < 0.3) put('shell', x, z, 0.2);
        else if (roll < 0.36) put('star', x, z, 0.15, { color: [0xffffff, 0xf0a0c0, 0xffd080][Math.floor(rnd() * 3)] });
        else if (roll < 0.44) put('rock', x, z, 0.5, { color: STONES[Math.floor(rnd() * 4)], s: 0.6 + rnd() * 1.4 });
        else if (roll < 0.46) put('pool', x, z, 0.9);
      } else if (d <= 6) {
        // bãi cát: gỗ trôi, đá, vỏ ốc, cỏ cát rải
        if (roll < 0.05) put('drift', x, z, 1.2);
        else if (roll < 0.14) put('shell', x, z, 0.2);
        else if (roll < 0.2) put('rock', x, z, 0.5, { color: STONES[Math.floor(rnd() * 4)], s: 0.5 + rnd() });
        else if (roll < 0.42) put('dunegrass', x, z, 0.3);
      } else if (roll < 0.55) put('dunegrass', x, z, 0.3);
    }
  // điểm nhấn: thuyền úp, giàn lưới, chòi chài
  const focal = rnd();
  const fx = mx + (rnd() - 0.5) * 12, fz = mz + (rnd() - 0.5) * 12;
  const fd = waterDistance(fx, fz, 10, land);
  if (fd >= 2 && fd <= 8) {
    const yaw = seaward(fx, fz, land);
    if (focal < 0.3) {
      put('boat', fx, fz, 1, { yaw: yaw + Math.PI / 2 + (rnd() - 0.5) * 0.6, color: HULLS[Math.floor(rnd() * HULLS.length)], s: 0.9 + rnd() * 0.3 });
      if (rnd() < 0.5) put('boat', fx + Math.cos(yaw) * 2.2, fz - Math.sin(yaw) * 2.2, 1, { yaw: yaw + Math.PI / 2, color: HULLS[Math.floor(rnd() * HULLS.length)] });
    } else if (focal < 0.5) put('rack', fx, fz, 1, { yaw: yaw + (rnd() - 0.5) * 0.4 });
    else if (focal < 0.6 && fd >= 4) put('hut', fx, fz, 0.9, { yaw, s: 1 + rnd() * 0.2 });
  }
  return items;
}

export class Shoreline extends CellScatter {
  constructor(settlements, blend = {}) {
    super({ name: 'Shoreline', geos: models(), blend, swap: { drift: 'sDrift', boat: 'sBoat', rack: 'sNetRack', hut: 'sHut' }, caps: CAPS, cell: CELL, range: 84, fade: 58, sway: 1.6 });
    this.clearings = settlements.clearings;
  }

  plan(cx, cz) {
    return planShoreCell(cx, cz, this.clearings);
  }
}
