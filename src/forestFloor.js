// Trong main.js, import { ForestFloor } from './forestFloor.js'; sau khi tạo thác, dùng const forestFloor = new ForestFloor(settlements); forestFloor.inStream = waterfalls.inStream; scene.add(forestFloor.group); trong updateScene gọi forestFloor.update(camera, time).
import * as THREE from 'three';
import { heightAt, masksAt, mulberry, regionAt, H_SCALE } from './world.js';
import { part, merge, instancedMaterial, swapBlend } from './models.js';
import { inField } from './settlements.js';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const CELL = 20, FADE_END = 72, MAX_SCALE = 1.5;
const MODELS = {
  windthrow: [windthrow, 90], hollowStump: [hollowStump, 80], sapling: [sapling, 440],
  hazel: [hazel, 350], nestFern: [nestFern, 320], funnels: [funnels, 220],
  bramble: [bramble, 240], mossSlab: [mossSlab, 200], leafDrift: [leafDrift, 800],
  driftwood: [driftwood, 100], beeTree: [beeTree, 30], splitSnag: [splitSnag, 35],
};

function limb(a, b, base, tip, color, sides = 5) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const axis = end.clone().sub(start);
  const g = new THREE.CylinderGeometry(tip, base, axis.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, axis.normalize()));
  const mid = start.lerp(end, 0.5);
  return part(g, color, { x: mid.x, y: mid.y, z: mid.z, tint: 1 });
}

function lobe(x, y, z, rx, ry, rz, color) {
  return part(new THREE.IcosahedronGeometry(1).scale(rx, ry, rz), color, { x, y, z, tint: 1 });
}

function facets(points, color, pose = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  return part(g, color, { ...pose, tint: 1 });
}

// Một nếp gấp dọc gân chia phiến lá thành hai mặt bắt sáng.
function leaf(x, y, z, length, width, lift, yaw, color) {
  const root = [0, 0, 0], tip = [length, lift, 0];
  const ridge = [length * 0.43, lift * 0.6 + width * 0.32, 0];
  const left = [length * 0.4, lift * 0.45, -width], right = [left[0], left[1], width];
  return facets([root, left, ridge, ridge, left, tip, root, ridge, right, ridge, tip, right], color, { x, y, z, ry: yaw });
}

// Nối các vành từ ngoài vào trong để miệng hốc và lòng nấm có chiều sâu.
function rim(lower, upper, color) {
  const points = [];
  for (let i = 0; i < lower.length; i++) {
    const j = (i + 1) % lower.length;
    points.push(lower[i], upper[i], lower[j], lower[j], upper[i], upper[j]);
  }
  return facets(points, color);
}

function windthrow() {
  const p = [
    limb([-1.2, 0.32, 0], [1.85, 0.15, 0.13], 0.34, 0.19, 0x604736, 8),
    lobe(-1.28, 0.47, 0, 0.27, 0.76, 0.67, 0x584333),
    limb([0.65, 0.24, 0.12], [0.92, 0.63, 0.35], 0.12, 0.052, 0x72523a),
  ];
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7, y = 0.51 + 0.46 * Math.cos(a), z = 0.46 * Math.sin(a);
    p.push(limb([-1.28, y, z], [-1.66 - 0.13 * (i % 2), y + 0.32 * Math.cos(a), z * 1.65], 0.12, 0.018, 0x856548));
  }
  for (let i = 0; i < 5; i++) {
    p.push(lobe(-0.93 + 0.47 * i, 0.58 - 0.044 * i, 0.065 * Math.sin(i), 0.41, 0.105, 0.24, i % 2 ? 0x71874a : 0x58723c));
  }
  return merge(p);
}

function hollowStump() {
  const ring = (radius, y, jagged) => Array.from({ length: 10 }, (_, i) => {
    const a = i * TAU / 10, r = radius * (1 + 0.1 * Math.cos(3 * a));
    return [r * Math.cos(a), y + jagged * Math.sin(4 * a + 0.7), r * Math.sin(a)];
  });
  const base = ring(0.60, -0.12, 0), waist = ring(0.37, 0.35, 0.035);
  const crown = ring(0.34, 0.84, 0.19), lip = ring(0.25, 0.81, 0.19), hollow = ring(0.19, 0.30, 0);
  return merge([rim(base, waist, 0x584735), rim(waist, crown, 0x76533c), rim(crown, lip, 0xc59a69),
    rim(lip, hollow, 0x493528), lobe(0, 0.29, 0, 0.25, 0.04, 0.25, 0x382f26)]);
}

function sapling() {
  const p = [limb([0, -0.08, 0], [0.05, 1.28, -0.03], 0.043, 0.012, 0x856448)];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, y = 0.38 + 0.18 * i, r = 0.30 - 0.037 * i;
    const x = r * Math.cos(a), z = -r * Math.sin(a);
    p.push(limb([0.03, y, -0.015], [x, y + 0.17, z], 0.023, 0.009, 0x896d47));
    for (const offset of [-0.85, 0.1, 0.95]) {
      p.push(leaf(x, y + 0.17, z, 0.31, 0.10, i * 0.027 - 0.02, a + offset, i < 2 ? 0x598044 : 0x8fa952));
    }
  }
  return merge(p);
}

function hazel() {
  const p = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, r = 0.64 - 0.105 * i, h = 0.61 + 0.14 * i;
    const x = r * Math.cos(a), z = r * Math.sin(a);
    p.push(limb([0, -0.08, 0], [x, h, z], 0.053, 0.018, 0x70573d));
    p.push(lobe(x, h, z, 0.47, 0.34, 0.43, i < 2 ? 0x426543 : 0x587b47));
    p.push(lobe(x + 0.09, h + 0.24, z, 0.31, 0.17, 0.29, 0x789450));
  }
  return merge(p);
}

function nestFern() {
  const p = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, length = 0.65 + (i % 3) * 0.14, h = 0.73 + 0.1 * (i % 2);
    const left = [], right = [];
    let prev;
    for (let j = 0; j <= 6; j++) {
      const t = j / 6, width = (0.005 + 0.125 * Math.sin(t * Math.PI)) * (j % 2 ? 1.2 : 0.85);
      const x = length * t ** 1.45, y = h * Math.sin(t * 2.38) - 0.035;
      const row = [[x, y - width * 0.27, -width], [x, y + width * 0.22, 0], [x, y - width * 0.27, width]];
      if (prev) {
        for (const [k, face] of [[0, left], [1, right]]) {
          face.push(prev[k], prev[k + 1], row[k], prev[k + 1], row[k + 1], row[k]);
        }
      }
      prev = row;
    }
    p.push(facets(left, 0x49814b, { ry: a }), facets(right, i % 2 ? 0x79a355 : 0x64984c, { ry: a }));
  }
  return merge(p);
}

function funnels() {
  const p = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, x = 0.19 * Math.sqrt(i) * Math.cos(a), z = 0.16 * Math.sqrt(i) * Math.sin(a);
    const h = 0.21 + 0.07 * (i % 3), radius = h * 0.61;
    const ring = (r, y, fold) => Array.from({ length: 8 }, (_, k) => {
      const b = k * TAU / 8 + a;
      return [x + r * Math.cos(b), y + (k % 2) * fold, z + r * Math.sin(b)];
    });
    const stem = ring(0.028, h * 0.51, 0), lip = ring(radius, h, 0.038);
    p.push(limb([x, -0.06, z], [x, h * 0.52, z], 0.035, 0.028, 0xe5c088));
    p.push(rim(stem, lip, 0xe4b96d), rim(lip, ring(0.012, h * 0.68, 0), i % 2 ? 0xcb883e : 0xe4a349));
  }
  return merge(p);
}

function bramble() {
  const p = [];
  for (let k = 0; k < 2; k++) {
    let prev = [-0.88, -0.09, 0.24 - 0.48 * k];
    for (let i = 1; i <= 6; i++) {
      const t = i / 6, x = -0.88 + t * 1.76;
      const y = (0.54 + k * 0.18) * Math.sin(t * Math.PI) - 0.09;
      const z = (0.24 - k * 0.48) * Math.cos(t * Math.PI);
      p.push(limb(prev, [x, y, z], 0.031, 0.028, k ? 0x735045 : 0x596043, 4));
      if (i < 6) {
        p.push(limb([x, y, z], [x - 0.066, y + 0.09, z], 0.02, 0.002, 0xa18058, 4));
        p.push(leaf(x, y, z, 0.26, 0.096, 0.08, i * 2.4 + k, i % 2 ? 0x546f42 : 0x70844b));
        if (i % 2) p.push(lobe(x, y - 0.05, z, 0.054, 0.067, 0.054, 0x573b4d));
      }
      prev = [x, y, z];
    }
  }
  return merge(p);
}

function mossSlab() {
  const rock = part(new THREE.DodecahedronGeometry(1).scale(0.89, 0.52, 0.64).rotateZ(-0.17), 0x666761, { y: 0.15, tint: 1 });
  const { position, normal, color } = rock.attributes;
  const moss = new THREE.Color();
  for (let i = 0; i < position.count; i += 3) {
    if (normal.getY(i) < 0.48) continue;
    moss.setHex(position.getX(i) < 0 ? 0x75874e : 0x5c7149);
    for (let j = i; j < i + 3; j++) color.setXYZ(j, moss.r, moss.g, moss.b);
  }
  return merge([rock, lobe(-0.66, 0.10, 0.22, 0.39, 0.26, 0.29, 0x757962)]);
}

function leafDrift() {
  const rnd = mulberry(891), p = [];
  const ochre = [0xb99761, 0x9a7950, 0xc4a16a, 0x896c4d];
  for (let i = 0; i < 25; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd());
    p.push(leaf(Math.cos(a) * r * 0.93, -0.004, Math.sin(a) * r * 0.66,
      0.17 + rnd() * 0.17, 0.06 + rnd() * 0.044, 0.018 + rnd() * 0.055, rnd() * TAU, ochre[i % 4]));
  }
  return merge(p);
}

function driftwood() {
  return merge([
    limb([-1.63, 0.15, 0.10], [1.53, 0.12, -0.15], 0.19, 0.13, 0x927d60, 7),
    limb([-1.12, 0.09, -0.61], [1.09, 0.30, 0.30], 0.085, 0.12, 0x71614f),
    limb([0.42, 0.27, 0.01], [0.77, 0.57, 0.35], 0.09, 0.044, 0xa28d70),
    limb([-0.38, 0.11, 0.71], [0.20, 0.32, -0.45], 0.06, 0.047, 0xbba17e),
    lobe(-1.12, 0.08, -0.31, 0.35, 0.24, 0.40, 0x73746b),
  ]);
}

function beeTree() {
  const p = [
    limb([0, -0.16, 0], [0.08, 1.73, 0], 0.26, 0.16, 0x71543e, 8),
    limb([0.05, 1.18, 0], [-0.36, 2.05, 0.06], 0.14, 0.063, 0x664a38),
    limb([0.07, 1.48, 0], [0.59, 1.92, 0.04], 0.12, 0.055, 0x886749),
    limb([0.59, 1.92, 0.04], [0.63, 1.76, 0.04], 0.048, 0.028, 0x795a3e),
    lobe(0.03, 0.83, 0.19, 0.085, 0.16, 0.035, 0x372e26),
  ];
  for (let i = 0; i < 5; i++) {
    const r = 0.105 + 0.079 * Math.sin(i * Math.PI / 4);
    p.push(lobe(0.63, 1.73 - i * 0.072, 0.04, r, 0.084, r, i % 2 ? 0xb38b52 : 0xca9f66));
  }
  p.push(lobe(0.63, 1.51, 0.18, 0.032, 0.026, 0.019, 0x54432e));
  return merge(p);
}

function splitSnag() {
  return merge([
    limb([0, -0.20, 0], [0.05, 1.16, 0], 0.32, 0.23, 0x4a433a, 7),
    limb([-0.07, 0.92, 0], [-0.17, 2.08, 0.03], 0.165, 0.105, 0x514a41),
    limb([-0.17, 2.08, 0.03], [-0.09, 2.93, -0.03], 0.105, 0.006, 0x958371),
    limb([0.14, 0.96, 0], [0.32, 2.50, 0.07], 0.126, 0.006, 0x383633),
    limb([-0.13, 1.67, 0.01], [-0.59, 1.93, -0.08], 0.091, 0.05, 0x49443f),
    limb([-0.59, 1.93, -0.08], [-0.76, 2.24, -0.04], 0.051, 0.009, 0x78716a),
    facets([[0.10, 1.43, 0.16], [-0.035, 0.89, 0.24], [0.057, 0.95, 0.24],
      [-0.035, 0.89, 0.24], [0.053, 0.46, 0.28], [0.057, 0.95, 0.24]], 0x302e29),
  ]);
}

function forestType(roll, patch) {
  if (roll < 0.31) return 'leafDrift';
  if (roll < 0.47) return 'sapling';
  if (roll < 0.62) return patch < -0.12 ? 'bramble' : 'hazel';
  if (roll < 0.78) return patch > 0.23 ? 'funnels' : 'nestFern';
  if (roll < 0.83) return 'bramble';
  if (roll < 0.91) return 'mossSlab';
  if (roll < 0.956) return 'windthrow';
  if (roll < 0.987) return 'hollowStump';
  return roll < 0.993 ? 'beeTree' : 'splitSnag';
}

function litterTint(x, z, cold, tone) {
  if (regionAt(x, z)?.id === 4) return new THREE.Color(1.32 * tone, 0.62 * tone, 0.35 * tone);
  if (cold > 0.45) return new THREE.Color(0.70 * tone, 0.74 * tone, 0.76 * tone);
  return new THREE.Color(0.86 * tone, 0.72 * tone, 0.54 * tone);
}

function reserved(c, x, z, pad) {
  const dx = Math.abs(c.x - x), dz = Math.abs(c.z - z), r = c.r + pad;
  return inField(c, x, z, pad) || (dx <= r && dz <= r && (c.noFarm || dx * dx + dz * dz <= r * r));
}

// Hướng gỗ dạt ngang dòng; cả cụm vẫn phải nằm trên bờ khô.
function bankDirection(x, z, yaw, inStream) {
  let best = 0.15, direction;
  for (let i = 0; i < 8; i++) {
    const a = yaw + i * TAU / 8, px = x + 4.5 * Math.cos(a), pz = z - 4.5 * Math.sin(a);
    const water = inStream?.(px, pz) ? 1 : masksAt(px, pz).river;
    if (water > best) {
      best = water;
      direction = a;
    }
  }
  return direction;
}

const blocked = m => m.road >= 0.2 || m.river >= 0.15;

// Bám mặt phẳng địa hình theo hai trục của mẫu, giữ thân cây thẳng đứng.
function groundMatrix(x, z, h, yaw, scale, footprint, isLitter, inStream) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const rx = footprint.x * scale, rz = footprint.z * scale;
  const slopeX = (heightAt(x + c * rx, z - s * rx) - heightAt(x - c * rx, z + s * rx)) / (2 * rx);
  const slopeZ = (heightAt(x + s * rz, z + c * rz) - heightAt(x - s * rz, z - c * rz)) / (2 * rz);
  if (Math.hypot(slopeX, slopeZ) > 0.66) return null;

  // Kiểm tra cả hai đầu thân đổ và mép thảm lá, kể cả chỗ địa hình gồ lên.
  const nx = Math.ceil(rx), nz = Math.ceil(rz), tolerance = (isLitter ? 0.023 : 0.085) * scale;
  for (let j = -nz; j <= nz; j++) {
    for (let i = -nx; i <= nx; i++) {
      if (i === 0 && j === 0) continue;
      const u = rx * i / nx, v = rz * j / nz;
      const px = x + c * u + s * v, pz = z - s * u + c * v;
      if (blocked(masksAt(px, pz)) || inStream?.(px, pz)) return null;
      const ground = heightAt(px, pz);
      if (ground <= 0.4 || Math.abs(ground - (h + slopeX * u + slopeZ * v)) > tolerance) return null;
    }
  }
  return new THREE.Matrix4().set(
    c * scale, 0, s * scale, x,
    slopeX * scale, scale, slopeZ * scale, h,
    -s * scale, 0, c * scale, z,
    0, 0, 0, 1,
  );
}

// Tính từ mép ô để lớp phủ kín tầm nhìn cả khi máy ảnh đứng ở góc.
const offsets = [];
const reach = Math.ceil(FADE_END / CELL) + 1;
for (let dz = -reach; dz <= reach; dz++) {
  for (let dx = -reach; dx <= reach; dx++) {
    const gap = Math.hypot(Math.max(0, Math.abs(dx) - 1), Math.max(0, Math.abs(dz) - 1)) * CELL;
    if (gap <= FADE_END) offsets.push({ dx, dz, distance: dx * dx + dz * dz });
  }
}
offsets.sort((a, b) => a.distance - b.distance);

export class ForestFloor {
  constructor(settlements, blend = {}) {
    this.clearings = settlements.clearings;
    this.inStream = null;
    this.group = new THREE.Group();
    this.group.name = 'ForestFloor';
    this.meshes = {};
    this.footprints = {};
    this.maxRadius = 0;
    const solid = instancedMaterial({ fadeStart: 46, fadeEnd: FADE_END, roofLines: false });
    const foliage = instancedMaterial({ fadeStart: 46, fadeEnd: FADE_END, sway: 2.15, roofLines: false });
    const swaying = new Set(['sapling', 'hazel', 'nestFern', 'bramble']);
    for (const [type, [makeGeometry, capacity]] of Object.entries(MODELS)) {
      const g = type === 'windthrow' && blend.pLog ? swapBlend({ windthrow: makeGeometry() }, blend, { windthrow: 'pLog' }).windthrow : makeGeometry();
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      const x = Math.max(-min.x, max.x), z = Math.max(-min.z, max.z);
      this.footprints[type] = { x, z, radius: Math.hypot(x, z) };
      this.maxRadius = Math.max(this.maxRadius, this.footprints[type].radius);
      const mesh = new THREE.InstancedMesh(g, swaying.has(type) ? foliage : solid, capacity);
      mesh.name = type;
      mesh.frustumCulled = false;
      mesh.setColorAt(0, new THREE.Color());
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      this.group.add(mesh);
      this.meshes[type] = mesh;
    }
    this.cache = new Map();
    this.pending = [];
    this.wanted = [];
  }

  buildCell(cx, cz) {
    const rnd = mulberry(Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ 0x31c9b);
    const pad = CELL * Math.SQRT1_2 + this.maxRadius * MAX_SCALE;
    const nearby = this.clearings.filter(c => reserved(c, (cx + 0.5) * CELL, (cz + 0.5) * CELL, pad));
    const items = [];
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 5; i++) {
        const x = (cx + (i + rnd()) / 5) * CELL, z = (cz + (j + rnd()) / 5) * CELL;
        const density = rnd(), roll = rnd(), size = rnd(), angle = rnd() * TAU, tone = 0.78 + rnd() * 0.40;
        const mask = masksAt(x, z);
        if (mask.forest < 0.48 || mask.flat > 0.25 || mask.desert > 0.35 || blocked(mask) || this.inStream?.(x, z)) continue;
        const patch = Math.sin(x * 0.13 + Math.sin(z * 0.07)) * Math.cos(z * 0.11 - x * 0.035);
        if (density > 0.20 + 0.62 * mask.forest + 0.15 * patch) continue;
        const h = heightAt(x, z);
        if (h <= 0.4 || h >= 3600 * H_SCALE) continue;
        let type = forestType(roll, patch), yaw = angle;
        if (roll > 0.85) {
          const bank = bankDirection(x, z, angle, this.inStream);
          if (bank !== undefined) {
            type = 'driftwood';
            yaw = bank;
          }
        }
        const scale = type === 'sapling' ? THREE.MathUtils.lerp(0.42, MAX_SCALE, size) : 0.72 + size * 0.64;
        const footprint = this.footprints[type];
        if (nearby.some(c => reserved(c, x, z, footprint.radius * scale))) continue;
        const matrix = groundMatrix(x, z, h, yaw, scale, footprint, type === 'leafDrift', this.inStream);
        if (!matrix) continue;
        const color = type === 'leafDrift' ? litterTint(x, z, mask.cold, tone)
          : new THREE.Color(tone * (1 + patch * 0.09), tone, tone * (0.92 - patch * 0.08));
        items.push({ type, matrix, color });
      }
    }
    return items;
  }

  update(camera, time) {
    const { x, y, z } = camera.position;
    this.group.visible = y - Math.max(heightAt(x, z), 0) < FADE_END + CELL;
    if (!this.group.visible) return;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const moved = cx !== this.cx || cz !== this.cz;
    if (moved) {
      this.cx = cx;
      this.cz = cz;
      const keep = new Map();
      this.wanted = offsets.map(({ dx, dz }) => {
        const col = cx + dx, row = cz + dz, key = col + ',' + row;
        if (this.cache.has(key)) keep.set(key, this.cache.get(key));
        return { col, row, key };
      });
      this.cache = keep;
      this.pending = this.wanted.filter(cell => !keep.has(cell.key)).reverse();
    }
    if (!moved && !this.pending.length) return;
    const start = performance.now();
    for (let n = 0; n < 4 && this.pending.length; n++) {
      const { col, row, key } = this.pending.pop();
      this.cache.set(key, this.buildCell(col, row));
      if (performance.now() - start >= 2) break;
    }

    // Ô gần được ưu tiên nếu một loại chạm giới hạn.
    const midX = (cx + 0.5) * CELL, midZ = (cz + 0.5) * CELL;
    for (const mesh of this.group.children) mesh.count = 0;
    for (const { key } of this.wanted) {
      const items = this.cache.get(key);
      if (!items) continue;
      for (const { type, matrix, color } of items) {
        const dx = Math.max(0, Math.abs(matrix.elements[12] - midX) - CELL / 2);
        const dz = Math.max(0, Math.abs(matrix.elements[14] - midZ) - CELL / 2);
        if (dx * dx + dz * dz > FADE_END * FADE_END) continue;
        const mesh = this.meshes[type];
        if (mesh.count === mesh.instanceMatrix.count) continue;
        const index = mesh.count++;
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color);
      }
    }
    for (const mesh of this.group.children) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
}
