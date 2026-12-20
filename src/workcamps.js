// Trại thợ ở vòng ngoài làng. Các mẫu ghép cùng một điểm tựa dùng chung vị trí và hướng.
import { sizeOf } from './worldScale.js';
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, RING8, TAU } from './scatter.js';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { atmosphereGLSL } from './shaders.js';
import { around, ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 32;
// Tối đa 7 × 7 ô quanh camera, mỗi ô có nhiều nhất một trại.
export const CAPS = {
  cutFace: 49, stoneStack: 49, stoneCart: 49, crane: 49, hangingStone: 49, stoneTools: 49, stoneDust: 49,
  logPile: 49, ringedStump: 98, sawbuck: 49, axe: 49, buffaloCart: 49, bambooShelter: 49, campfire: 49, smoke: 147,
};

const WOOD = 0x995735, HONEY = 0xe0aa61, ROPE = 0xe2bc78, IRON = 0x59677a;
const STONE = [0xc9c6bc, 0xe7d7ba, 0xc4ccd2];
const PULLEY_Y = 2.36;

// Phiến đẽo có góc sứt, mặt cắt phẳng. Đáy nằm ở y = 0.
function slab(w, h, d, color, x, y, z) {
  const a = w / 2, b = d / 2, c = Math.min(w, d) * 0.11;
  const shape = new THREE.Shape();
  shape.moveTo(-a + c, -b);
  for (const [u, v] of [[a - c, -b], [a, -b + c], [a, b - c], [a - c, b],
    [-a + c, b], [-a, b - c], [-a, -b + c]]) shape.lineTo(u, v);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
  return part(g, color, { x, y, z, tint: 1 });
}

function wagon() {
  const parts = [-0.24, 0, 0.24].map(z => part(box(1.31, 0.13, 0.23), HONEY, { y: 0.51, z }));
  parts.push(part(cyl(0.055, 0.055, 1.03).rotateX(Math.PI / 2), IRON, { y: 0.38 }));
  for (const z of [-0.46, 0.46]) {
    parts.push(part(new THREE.TorusGeometry(0.32, 0.058, 5, 12), WOOD, { y: 0.38, z }),
      part(cyl(0.086, 0.086, 0.13).rotateX(Math.PI / 2), HONEY, { y: 0.38, z }));
    for (let i = 0; i < 4; i++) {
      parts.push(part(box(0.62, 0.037, 0.044).rotateZ(i * Math.PI / 4), HONEY, { y: 0.38, z }));
    }
  }
  return parts;
}

function quarryModels() {
  const face = [];
  for (let tier = 0; tier < 3; tier++) {
    const width = 1.35 - tier * 0.09;
    for (let i = -1; i <= 1; i++) {
      const x = i * (width + 0.018) + tier * 0.12, z = tier * 0.27;
      const depth = 2.05 - tier * 0.47, base = tier === 0 ? -0.65 : 0.48 * tier;
      face.push(slab(width, 0.48 * (tier + 1) - base, depth, STONE[(i + tier + 1) % 3], x, base, z));
      // Dấu nêm còn lại trên mặt đá mới tách.
      for (const offset of [-0.28, 0, 0.28]) {
        face.push(part(box(0.032, 0.13, 0.018), 0x9e998e, { x: x + offset, y: tier * 0.48 + 0.39, z: z - depth / 2 }));
      }
    }
  }
  const stack = merge([
    slab(0.77, 0.67, 0.78, STONE[0], -0.4, -0.16, 0), slab(0.77, 0.67, 0.78, STONE[2], 0.4, -0.16, 0),
    slab(0.85, 0.48, 0.74, STONE[1], 0.05, 0.51, 0.03),
  ]);
  const stoneTools = merge([
    limb([-0.46, -0.08, -0.66], [-0.33, 0.51, -0.38], 0.035, 0.029, HONEY),
    part(box(0.26, 0.13, 0.14).rotateZ(-0.17), IRON, { x: -0.33, y: 0.52, z: -0.38 }),
    limb([0.28, -0.09, -0.71], [0.18, 0.26, -0.54], 0.023, 0.041, IRON),
    limb([0.18, 0.26, -0.54], [0.10, 0.57, -0.38], 0.047, 0.055, 0xb76d3e),
  ]);
  const stoneCart = merge([...wagon(),
    ...[-0.31, 0.31].map(z => limb([0.48, 0.44, z], [1.38, 0.29, z], 0.051, 0.039, WOOD)),
    part(box(0.12, 0.38, 0.14), WOOD, { x: 0.77, y: 0.18 }),
    slab(0.68, 0.34, 0.59, STONE[2], -0.23, 0.575, 0), slab(0.41, 0.27, 0.51, STONE[1], 0.33, 0.575, 0),
  ]);

  // Gốc của cả khung và tải là điểm dây rời ròng rọc. Hai phần co theo khoảng cách cùng nhau.
  const mast = -1.05;
  const crane = merge([
    slab(0.67, 0.65, 0.78, STONE[0], mast, -0.35, 0),
    part(box(0.23, 2.20, 0.23), WOOD, { x: mast, y: 1.38 }),
    limb([mast, 2.20, 0], [0.09, PULLEY_Y + 0.17, 0], 0.105, 0.085, HONEY),
    limb([mast, 1.29, 0], [-0.14, PULLEY_Y + 0.09, 0], 0.07, 0.06, WOOD),
    ...[-0.46, 0.46].map(z => limb([mast, -0.22, z], [mast, 0.91, 0], 0.073, 0.056, HONEY)),
    part(cyl(0.15, 0.15, 0.12).rotateX(Math.PI / 2), IRON, { x: -0.14, y: PULLEY_Y }),
    part(cyl(0.065, 0.065, 0.16).rotateX(Math.PI / 2), ROPE, { x: -0.14, y: PULLEY_Y }),
    part(cyl(0.17, 0.17, 0.36).rotateX(Math.PI / 2), ROPE, { x: mast, y: 0.92 }),
    limb([mast - 0.13, 0.97, 0], [-0.26, PULLEY_Y + 0.075, 0], 0.023, 0.023, ROPE),
  ]).translate(0, -PULLEY_Y, 0);
  const hangingStone = merge([
    limb([0, 0, 0], [0, -0.98, 0], 0.023, 0.023, ROPE),
    ...[-0.26, 0.26].map(x => limb([0, -0.98, 0], [x, -1.24, 0], 0.022, 0.022, ROPE)),
    slab(0.70, 0.39, 0.54, STONE[1], 0, -1.63, 0),
    ...[-0.26, 0.26].map(x => part(box(0.044, 0.401, 0.55), ROPE, { x, y: -1.435 })),
  ]);
  return { cutFace: merge(face), stoneStack: stack, stoneTools, stoneCart, crane, hangingStone };
}

// Thân nằm dọc X. Hai đầu cắt sáng để nhìn rõ từng khúc trong đống gỗ và trên xe.
function log(x, y, z, length, r) {
  return [
    part(cyl(r, r, length, 9).rotateZ(Math.PI / 2), WOOD, { x, y, z }),
    ...[-1, 1].map(side => part(cyl(r * 0.88, r * 0.88, 0.012, 9).rotateZ(Math.PI / 2), HONEY,
      { x: x + side * length / 2, y, z })),
  ];
}

function buffaloCart() {
  const parts = [...wagon(), ...log(-0.04, 0.71, -0.14, 1.55, 0.145),
    ...log(0.04, 0.71, 0.14, 1.59, 0.145), ...log(0.02, 0.95, 0, 1.51, 0.14)];
  const hide = 0x615963, neck = 1.93;
  parts.push(part(ball(0.49, 1.35, 0.79, 0.75), hide, { x: 1.53, y: 0.69 }),
    part(ball(0.29, 1.09, 1.04, 0.85), 0x544c55, { x: 2.13, y: 0.8 }),
    part(ball(0.17, 1.08, 0.75, 1.16, 0), 0xafa29e, { x: 2.36, y: 0.69 }),
    limb([0.97, 0.84, 0], [0.87, 0.32, 0.1], 0.042, 0.027, hide),
    part(box(0.095, 0.1, 1.02), HONEY, { x: neck, y: 0.98 }));
  for (const side of [-1, 1]) {
    for (const x of [1.18, 1.83]) {
      parts.push(limb([x + 0.03 * side, 0.62, 0.20 * side], [x, -0.04, 0.23 * side], 0.095, 0.068, hide),
        part(ball(0.085, 1.15, 0.75, 1, 0), 0x443e45, { x, y: 0.031, z: 0.23 * side }));
    }
    parts.push(limb([0.47, 0.44, side * 0.32], [neck, 0.98, side * 0.46], 0.047, 0.04, WOOD),
      limb([2.09, 0.98, side * 0.15], [2.02, 1.07, side * 0.37], 0.072, 0.05, 0xd9c995),
      limb([2.02, 1.07, side * 0.37], [1.88, 1.22, side * 0.43], 0.053, 0.009, 0xffe7ba),
      part(ball(0.034, 1, 1, 0.7, 0), 0x332f36, { x: 2.26, y: 0.88, z: side * 0.195 }));
  }
  return merge(parts);
}

function bambooShelter() {
  const parts = [];
  for (const x of [-0.86, 0.86]) {
    for (const z of [-0.60, 0.60]) {
      parts.push(part(cyl(0.058, 0.072, 1.61), 0x9ca651, { x, y: 0.71, z }));
      for (const y of [0.41, 0.92, 1.42]) parts.push(part(cyl(0.073, 0.074, 0.038), ROPE, { x, y, z }));
    }
    parts.push(limb([x, 1.43, -0.65], [x, 1.91, 0], 0.053, 0.05, HONEY),
      limb([x, 1.91, 0], [x, 1.43, 0.65], 0.05, 0.053, HONEY));
  }
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.17, color = [0xb5c771, 0xcadb83, 0xa1b967][i % 3];
    for (const side of [-1, 1]) {
      parts.push(part(box(0.18, 0.063, 1.05), color, { x, y: 1.65, z: 0.41 * side, rx: side * 0.60 }));
    }
  }
  parts.push(limb([-1.13, 1.96, 0], [1.13, 1.96, 0], 0.071, 0.071, HONEY),
    part(box(1.32, 0.12, 0.45), HONEY, { y: 0.37 }),
    ...[-0.48, 0.48].map(x => part(box(0.13, 0.39, 0.39), WOOD, { x, y: 0.13 })));
  return merge(parts);
}

function loggingModels() {
  const pile = [];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - row; i++) {
      pile.push(...log(0.06 * (i - row), 0.21 + row * 0.39, (i - 1 + row / 2) * 0.45, 2.28, 0.228));
    }
  }
  const ringedStump = merge([
    part(cyl(0.38, 0.47, 0.57, 11), WOOD, { y: 0.195 }),
    ...[0.35, 0.26, 0.23, 0.15, 0.12, 0.045].map((r, i) =>
      part(cyl(r, r, 0.012, 12), i % 2 ? 0xbd8551 : 0xf7ce8a, { x: i * 0.006, y: 0.483 + i * 0.005 })),
    ...around(5, a => limb([0.23 * Math.cos(a), 0.25, 0.23 * Math.sin(a)],
      [0.55 * Math.cos(a), -0.07, 0.55 * Math.sin(a)], 0.14, 0.061, WOOD)),
  ]);
  const axe = merge([
    part(cyl(0.15, 0.23, 0.079, 4).rotateX(Math.PI / 2).rotateZ(0.32), IRON, { x: -0.10, y: 0.59 }),
    limb([-0.045, 0.59, 0], [0.44, 1.15, 0.045], 0.041, 0.056, HONEY),
  ]);
  const buck = [];
  for (const x of [-0.52, 0.52]) {
    for (const side of [-1, 1]) {
      buck.push(limb([x, -0.08, side * 0.39], [x, 0.91, -side * 0.23], 0.064, 0.052, WOOD));
    }
  }
  buck.push(...log(0, 0.79, 0, 1.68, 0.14),
    limb([-0.59, 0.40, 0.19], [0.59, 0.40, 0.19], 0.05, 0.05, HONEY),
    part(box(0.046, 0.137, 1.23), 0xa9c8d2, { x: 0.17, y: 0.98 }));
  for (let i = -5; i <= 5; i++) {
    buck.push(part(cone(0.052, 0.074, 3).rotateZ(Math.PI), IRON, { x: 0.17, y: 0.889, z: i * 0.095 }));
  }
  for (const z of [-0.65, 0.65]) buck.push(part(cyl(0.041, 0.043, 0.30), 0xbc7045, { x: 0.17, y: 0.98, z }));
  const campfire = merge([
    ...around(8, (a, i) => part(ball(0.13, 1.2, 0.79, 1, 0), STONE[i % 3], { x: 0.41 * Math.cos(a), y: 0.075, z: 0.41 * Math.sin(a) })),
    ...[-0.70, 0.70].map(ry => part(cyl(0.073, 0.079, 0.70).rotateZ(Math.PI / 2), 0x694733, { y: 0.13, ry })),
    part(cone(0.26, 0.62, 7).rotateZ(0.14), 0xff7133, { y: 0.41, glow: 0.43 }),
    part(cone(0.16, 0.42, 6).rotateZ(-0.17), 0xffcd50, { y: 0.30, z: 0.12, glow: 0.49 }),
  ]);
  return { logPile: merge(pile), ringedStump, axe, sawbuck: merge(buck), buffaloCart: buffaloCart(), bambooShelter: bambooShelter(), campfire };
}

export function workcampModels() {
  return { ...quarryModels(), ...loggingModels(),
    stoneDust: part(new THREE.PlaneGeometry(1.15, 0.55), 0xf0dec8),
    smoke: part(new THREE.PlaneGeometry(0.76, 0.70), 0xcad0c9),
  };
}

const LAND = { heightAt, masksAt };
const QUARRY_MIN_GRADE = 0.16, QUARRY_MAX_GRADE = 0.52, LOGGING_MAX_GRADE = 0.10;
// [mẫu, ngang sườn, lên dốc, bán kính gồm cả phần nhô ra]
const QUARRY = [
  ['cutFace', 0, 2.25, 2.45], ['stoneStack', -2.6, -0.5, 1.1],
  ['crane', 1.4, 0, 1.65], ['stoneCart', 1.2, -2.35, 1.46], ['stoneDust', -2.6, -1.4, 0.65],
];
const LOGGING = [
  ['logPile', -2.45, 1.55, 1.5], ['sawbuck', -2.05, -0.77, 1.0], ['ringedStump', -0.46, -2.4, 0.62],
  ['ringedStump', 0.06, 2.13, 0.62], ['buffaloCart', 0.66, -0.68, 2.65],
  ['bambooShelter', 2.86, 2.32, 1.5], ['campfire', 2.54, -2.8, 0.56],
];

function gradient(x, z, land) {
  // Sai phân trung tâm trên hai trục để đo cả sườn chéo.
  return [(land.heightAt(x + 1, z) - land.heightAt(x - 1, z)) / 2,
    (land.heightAt(x, z + 1) - land.heightAt(x, z - 1)) / 2];
}

function dryGround(y, m) {
  return y > 0.4 && y < 58 - 18 * (m.cold ?? 0) && !(m.cold > 0.6 || m.desert > 0.35 || m.river > 0.15 || m.road > 0.25);
}

// Cho cả hai bánh chạm đất. Trục dọc xe (X) và trục ngang đều nằm trong mặt phẳng tiếp tuyến.
function alignCart(base, gx, gz) {
  const dx = Math.cos(base.yaw), dz = -Math.sin(base.yaw);
  const along = new THREE.Vector3(dx, gx * dx + gz * dz, dz).normalize();
  const up = new THREE.Vector3(-gx, 1, -gz).normalize();
  const across = new THREE.Vector3().crossVectors(along, up);
  const rot = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, up, across));
  Object.assign(base, { rx: rot.x, yaw: rot.y, rz: rot.z });
}

export function planWorkcampCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x57ca63 ^ (ctx.seed ?? 0));
  if (rnd() >= 1 / 5) return [];
  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  const cellRadius = CELL / Math.SQRT2;
  const villages = (ctx.clearings ?? []).filter(c => Math.hypot(c.x - mx, c.z - mz) <= 160 + cellRadius);
  if (!villages.length) return [];
  const quarryVillages = villages.filter(c => isVillage(c) && hasRole(c, 'quarry'));
  const forestryVillages = villages.filter(c => isVillage(c) && hasRole(c, 'forestry'));
  if (!quarryVillages.length && !forestryVillages.length) return [];
  // sites.x/y là pixel ảnh nguồn; wx/wz là tọa độ thế giới.
  const towns = (ctx.sites ?? []).filter(s => Math.hypot(s.wx - mx, s.wz - mz) <= (s.radius ?? 0) + cellRadius);

  function nearVillage(x, z, r) {
    let nearest = Infinity;
    for (const c of villages) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < Math.max(40, c.r ?? 0) + r || inField(c, x, z, r)) return false;
      nearest = Math.min(nearest, d);
    }
    return nearest + r <= 160 && !towns.some(s => Math.hypot(x - s.wx, z - s.wz) <= (s.radius ?? 0) + r);
  }

  function tryCamp(ax, az) {
    if (!nearVillage(ax, az, 0)) return null;
    const m = land.masksAt(ax, az), h = land.heightAt(ax, az);
    if (!dryGround(h, m)) return null;
    const [gx, gz] = gradient(ax, az, land), grade = Math.hypot(gx, gz);
    const forest = m.forest ?? 0;
    const quarry = grade >= QUARRY_MIN_GRADE && grade <= QUARRY_MAX_GRADE && forest <= 0.35;
    // Mỏ đá chỉ dựng ở làng nghề 'quarry' (hướng lên dốc c.hill.a nếu có); trại gỗ chỉ dựng ở làng nghề 'forestry'
    if (quarry) {
      if (!quarryVillages.length) return null;
      let nearQ = null, nearD = Infinity;
      for (const c of quarryVillages) {
        const d = Math.hypot(ax - c.x, az - c.z);
        if (d < nearD) { nearD = d; nearQ = c; }
      }
      if (nearQ?.hill && (ax - nearQ.x) * Math.cos(nearQ.hill.a) + (az - nearQ.z) * Math.sin(nearQ.hill.a) <= 0) return null;
    } else {
      if (!forestryVillages.length) return null;
      if (grade > LOGGING_MAX_GRADE || forest < 0.55) return null;
      // Tâm ở phía có rừng; phải nhìn thấy phía thưa cây trong một quãng kéo gỗ ngắn.
      if (!RING8.some(([dx, dz]) => land.masksAt(ax + dx * 14, az + dz * 14).forest < 0.5)) return null;
    }
    const yaw = quarry ? Math.atan2(gx, gz) : rnd() * TAU;
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const layout = quarry ? QUARRY : LOGGING, maxGrade = quarry ? QUARRY_MAX_GRADE : LOGGING_MAX_GRADE;
    const items = [], color = rnd() < 0.5 ? 0xfff5e8 : 0xf0f7ff;
    for (const [type, u, v, radius] of layout) {
      const x = ax + cs * u + sn * v, z = az - sn * u + cs * v;
      if (!nearVillage(x, z, radius)) return null;
      const ground = land.heightAt(x, z);
      const suitable = (px, pz, y) => {
        const mask = land.masksAt(px, pz), cover = mask.forest ?? 0;
        return dryGround(y, mask) && (quarry ? cover <= 0.35 : cover >= 0.5);
      };
      const [lx, lz] = gradient(x, z, land), localGrade = Math.hypot(lx, lz);
      if (!suitable(x, z, ground) || localGrade > maxGrade || (quarry && localGrade < QUARRY_MIN_GRADE)) return null;
      for (const [dx, dz] of RING8) {
        const px = x + dx * radius, pz = z + dz * radius, y = land.heightAt(px, pz);
        if (!suitable(px, pz, y) || Math.abs(y - ground) > radius * maxGrade) return null;
      }
      const base = { x, y: ground, z, yaw, color };
      if (type === 'stoneCart' || type === 'buffaloCart') alignCart(base, lx, lz);
      if (type === 'crane') base.y += PULLEY_Y * sizeOf(type);
      if (type === 'stoneDust') base.y += 0.34;
      items.push({ type, ...base });
      if (type === 'crane') items.push({ type: 'hangingStone', ...base });
      if (type === 'stoneStack') items.push({ type: 'stoneTools', ...base });
      if (type === 'ringedStump' && v < 0) items.push({ type: 'axe', ...base });
      if (type === 'campfire') {
        for (let i = 0; i < 3; i++) items.push({ type: 'smoke', ...base, y: ground + 0.69 * sizeOf(type), yaw: yaw + i * TAU / 3 });
      }
    }
    return items;
  }

  // Thử lần lượt bốn góc phần tư, chừa lề để cả trại nằm gọn trong ô.
  const start = Math.floor(rnd() * 4);
  for (let i = 0; i < 4; i++) {
    const quadrant = (start + i) % 4;
    const ax = mx + (quadrant % 2 ? 1 : -1) * (2 + rnd() * 7);
    const az = mz + (quadrant >= 2 ? 1 : -1) * (2 + rnd() * 7);
    const items = tryCamp(ax, az);
    if (items) return items;
  }
  return [];
}

// Hai làn hạt luôn quay về camera, mờ ở mép và nhận cùng ánh sáng, sương, khoảng ẩn như đồ vật.
function puffMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 color;
      uniform vec2 uFade;
      varying vec2 vDisc;
      varying vec3 vColor, vWorld;
      varying float vFade;
      void main() {
        mat4 im = modelMatrix * instanceMatrix;
        vWorld = im[3].xyz;
        vFade = 1.0 - smoothstep(uFade.x, uFade.y, distance(cameraPosition, vWorld));
        vec4 view = viewMatrix * vec4(vWorld, 1.0);
        view.xy += position.xy * vec2(length(im[0].xyz), length(im[1].xyz)) * vFade;
        vDisc = sign(position.xy);
        vColor = color;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec2 vDisc;
      varying vec3 vColor, vWorld;
      varying float vFade;
      ${atmosphereGLSL}
      void main() {
        float alpha = 0.32 * (1.0 - smoothstep(0.08, 1.0, dot(vDisc, vDisc))) * vFade;
        vec3 lit = vColor * (uAmbient + uSunColor * 0.48);
        gl_FragColor = vec4(finalColor(applyFog(lit, vWorld)), alpha);
      }`,
  });
}

export class Workcamps extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({
      name: 'Workcamps', geos: workcampModels(), blend, swap: Object.fromEntries(Object.keys(CAPS).map(type => [type, type])),
      caps: CAPS, cell: CELL, fade: 52, range: 76, anim: { hangingStone: {}, smoke: {} },
    });
    this.ctx = settlements;
    const puffs = puffMaterial(this.meshes.smoke.material.uniforms);
    for (const type of ['smoke', 'stoneDust']) {
      this.meshes[type].material = puffs;
      this.meshes[type].renderOrder = 5;
    }
  }

  plan(cx, cz) {
    return planWorkcampCell(cx, cz, this.ctx);
  }

  update(camera, time) {
    super.update(camera, time);
  }

  animate(time) {
    for (const type of ['hangingStone', 'smoke']) {
      const mesh = this.meshes[type];
      if (!mesh.count) continue;
      let i = 0;
      for (const batch of this.live[type]) {
        for (let k = 0; k < batch.length; k += 5) {
          const x = batch[k], y = batch[k + 1], z = batch[k + 2], yaw = batch[k + 3], s = batch[k + 4];
          const phase = x * 0.37 + z * 0.61;
          if (type === 'hangingStone') {
            this._v.set(x, y, z);
            this._e.set(0, yaw, 0.065 * Math.sin(time * 1.45 + phase));
            this._s.setScalar(s);
          } else {
            const t = time * 0.31 + (phase + yaw) / TAU, age = t - Math.floor(t);
            this._v.set(x + age * (0.32 + 0.10 * Math.sin(phase + age * TAU)), y + age * 1.55, z + age * 0.14);
            this._e.set(0, 0, 0);
            this._s.setScalar(s * (0.58 + age) * Math.sin(age * Math.PI));
          }
          this._q.setFromEuler(this._e);
          mesh.setMatrixAt(i++, this._m.compose(this._v, this._q, this._s));
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
