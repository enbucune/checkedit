// Vùng núi cao khi bay thấp: đá vụn, mỏm đá, hoa núi, đụn tuyết, thông chết, mô đá, dây cờ phướn, am ẩn sĩ.
// main.js: const highlands = new Highlands(settlements, shoreModels); scene.add(highlands.group); trong vòng lặp highlands.update(camera).
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';
import { part, merge } from './models.js';
import { CellScatter, relief, TAU } from './scatter.js';

const CELL = 22;
export const HIGH = 20; // ~1200 m: bắt đầu vùng núi
export const SNOW = 44; // ~2600 m: bắt đầu có tuyết đọng

function models() {
  const stone = (r, c, o = {}) => part(new THREE.DodecahedronGeometry(r, 0).scale(1, 0.7, 0.85), c, { tint: 1, ...o });
  // đá vụn: cụm 5 viên dẹt
  const scree = merge(Array.from({ length: 5 }, (_, i) => stone(0.12 + (i % 3) * 0.05, 0x8a8478, { x: Math.cos(i * 1.7) * 0.3, z: Math.sin(i * 1.7) * 0.3, y: 0.05, ry: i })));
  // mỏm đá: khối nghiêng nhiều tầng
  const crag = merge([
    part(new THREE.DodecahedronGeometry(0.9, 0).scale(1, 1.4, 0.8), 0x7a766c, { y: 0.7, tint: 1 }),
    part(new THREE.DodecahedronGeometry(0.6, 0).scale(1.2, 0.9, 0.9), 0x8e887c, { x: 0.7, y: 0.35, z: 0.2, tint: 1 }),
    part(new THREE.DodecahedronGeometry(0.4, 0).scale(1, 0.7, 1), 0x6e6a62, { x: -0.6, y: 0.2, z: -0.3, tint: 1 }),
  ]);
  // hoa núi: búi lá thấp với chấm hoa nhỏ (màu theo instance)
  const tuft = merge([
    part(new THREE.IcosahedronGeometry(0.16, 0).scale(1.4, 0.45, 1.4), 0x6a8a48, { y: 0.05 }),
    ...Array.from({ length: 6 }, (_, i) => part(new THREE.OctahedronGeometry(0.045, 0), 0xffffff, { x: Math.cos(i * 1.1) * 0.15, z: Math.sin(i * 1.1) * 0.15, y: 0.12, tint: 1 })),
  ]);
  tuft.userData.sway = true;
  // đụn tuyết: vòm trắng dẹt, mép xanh nhạt
  const drift = merge([
    part(new THREE.SphereGeometry(1, 10, 5, 0, TAU, 0, Math.PI / 2).scale(1.6, 0.35, 1), 0xf2f6fa, { y: -0.05 }),
    part(new THREE.SphereGeometry(0.7, 8, 4, 0, TAU, 0, Math.PI / 2).scale(1.3, 0.3, 1), 0xe0eaf4, { x: 1.1, y: -0.04, z: 0.3 }),
  ]);
  // cỏ khô núi
  const blade = (a, h) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.03, 0, 0, 0.03, 0, 0, 0.05, h, 0], 3));
    return part(g, a % 2 ? 0xb8a870 : 0x9a8a58, { ry: a });
  };
  const grass = merge(Array.from({ length: 9 }, (_, i) => blade(i * 2.4, 0.3 + (i % 3) * 0.08)));
  grass.userData.sway = true;
  const pine = merge([part(new THREE.CylinderGeometry(0.02, 0.09, 3, 5), 0x8a7a68, { y: 1.5 })]);
  const cairn = merge([stone(0.3, 0x9a948a, { y: 0.15 }), stone(0.22, 0x8a8478, { y: 0.4 }), stone(0.15, 0xa8a296, { y: 0.6 })]);
  const flags = merge([part(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), 0x4a3020, { x: -1.4, y: 0.75 }), part(new THREE.BoxGeometry(2.8, 0.15, 0.01), 0xd03a30, { y: 1.2 })]);
  const hermit = merge([part(new THREE.CylinderGeometry(0.6, 0.65, 0.8, 8), 0x9a948a, { y: 0.4 }), part(new THREE.ConeGeometry(0.85, 0.6, 8), 0x5a5a60, { y: 1.1 })]);
  return { scree, crag, tuft, drift, grass, pine, cairn, flags, hermit };
}

const CAPS = { scree: 900, crag: 140, tuft: 1600, drift: 260, grass: 2200, pine: 160, cairn: 60, flags: 40, hermit: 12 };
const BLOOM = [0xf2f0ff, 0xc8a0f0, 0xffe070, 0x80a8ff, 0xff90b0];
const ROCK = [0xffffff, 0xe6e0d8, 0xd0c8bc, 0xf0ece4];

export function planHighCell(cx, cz, land = { heightAt, masksAt }) {
  const rnd = mulberry(Math.imul(cx, 1103515245) ^ Math.imul(cz, 12345) ^ 0x7a1d3);
  const items = [];
  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  if (land.heightAt(mx, mz) < HIGH * 0.7) return items;
  const put = (type, x, z, r, maxSlope, extra = {}) => {
    const h = land.heightAt(x, z);
    if (h < HIGH) return false;
    const m = land.masksAt(x, z);
    if (m.road > 0.2 || m.river > 0.3 || m.desert > 0.5) return false;
    const rel = relief(x, z, Math.max(r, 0.5), land);
    if (rel.d > maxSlope) return false;
    items.push({ type, x, y: rel.lo - 0.03, z, yaw: rnd() * TAU, s: 0.75 + rnd() * 0.5, tint: 0.9 + rnd() * 0.2, ...extra });
    return true;
  };
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const x = cx * CELL + (i + rnd()) * (CELL / 8), z = cz * CELL + (j + rnd()) * (CELL / 8);
      const h = land.heightAt(x, z);
      if (h < HIGH) continue;
      const snowy = h > SNOW + (rnd() - 0.5) * 8;
      const roll = rnd();
      if (roll < 0.14) put('scree', x, z, 0.4, 2.5, { color: ROCK[Math.floor(rnd() * 4)] });
      else if (roll < 0.19) put('crag', x, z, 1, 4, { color: ROCK[Math.floor(rnd() * 4)], s: 0.6 + rnd() * 1.1 });
      else if (snowy && roll < 0.3) put('drift', x, z, 1.4, 0.8, { s: 0.6 + rnd() * 0.8 });
      else if (!snowy && roll < 0.42) put('tuft', x, z, 0.3, 1.2, { color: BLOOM[Math.floor(rnd() * BLOOM.length)] });
      else if (!snowy && roll < 0.62) put('grass', x, z, 0.3, 1.5);
      else if (roll < 0.635) put('pine', x, z, 0.4, 1.5, { s: 0.7 + rnd() * 0.6 });
    }
  // điểm nhấn trên chỗ bằng: mô đá, dây cờ, am ẩn sĩ
  const f = rnd(), fx = mx + (rnd() - 0.5) * 14, fz = mz + (rnd() - 0.5) * 14;
  if (f < 0.18) put('cairn', fx, fz, 0.6, 0.6, { s: 0.9 + rnd() * 0.6 });
  else if (f < 0.3) put('flags', fx, fz, 1.5, 0.9);
  else if (f < 0.34) put('hermit', fx, fz, 1.1, 0.5, { s: 1 + rnd() * 0.2 });
  return items;
}

export class Highlands extends CellScatter {
  constructor(settlements, blend = {}) {
    super({ name: 'Highlands', geos: models(), blend, swap: { pine: 'sDeadPine', cairn: 'sCairn', flags: 'sFlags', hermit: 'sHermit' }, caps: CAPS, cell: CELL, range: 96, fade: 66, sway: 1.8 });
  }

  plan(cx, cz) {
    return planHighCell(cx, cz);
  }
}
