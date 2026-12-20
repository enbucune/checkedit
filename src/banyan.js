// Cây đa đầu làng: ở chỗ đường đất đi vào xóm, một cây đa cổ thụ thân nhiều gốc xoắn, rễ phụ buông thõng, tán rộng
// xanh thẫm; dưới gốc miếu nhỏ mái cong có bát hương khói nghi ngút; bên kia đường là quán nước lá dừa với chõng tre,
// ấm trà, chum nước, cụ già ngồi uống trà và người dắt xe đạp dừng chân.
import { sizeOf } from './worldScale.js';
import * as THREE from 'three';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt };
export const GATE_R = 30; // khoảng cách từ tâm làng ra đầu làng

const SEAT_Y = 0.42;
export const CAPS = { banyanTree: 60, banyanShrine: 60, teaStall: 60, teaBench: 120, elder: 120, cyclist: 60, incense: 60 };

const BARK = 0x7a6450, BARK_DARK = 0x5e4a3a, ROOT = 0x8a7458, LEAF = [0x3e7a32, 0x4a8a38, 0x56983e, 0x336a2c];
const RED = 0xb8402e, GOLD = 0xe0b040, PLASTER = 0xe8dcc0, ROOF = 0x9a4a32, THATCH = 0xb89a5a, BAMBOO = 0xb8b060;
const SKIN = 0xf0c49c, PANTS = 0x4a4a5a;

export function banyanModels() {
  const rnd = mulberry(9133);
  const tree = [];
  // thân: nhiều gốc xoắn chụm lại, bạnh rễ to
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rnd() * 0.3;
    tree.push(limb([Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], [Math.cos(a + 0.6) * 0.45, 3.2, Math.sin(a + 0.6) * 0.45], 0.55, 0.42, i % 2 ? BARK : BARK_DARK, {}, 7));
    tree.push(limb([Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9], [Math.cos(a) * 2.1, -0.05, Math.sin(a) * 2.1], 0.35, 0.12, BARK_DARK, {}, 6));
  }
  tree.push(part(cyl(0.95, 1.25, 3.6, 12), BARK, { y: 1.8 }));
  // múi thân xoắn nổi gân, hốc cây tối, mảng rêu xanh và rễ bạnh trườn trên mặt đất
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU, b = a + 0.5;
    tree.push(limb([Math.cos(a) * 1.25, 0.05, Math.sin(a) * 1.25], [Math.cos(b) * 0.95, 3.5, Math.sin(b) * 0.95], 0.22, 0.14, i % 3 ? BARK_DARK : 0x8a7460, {}, 6));
  }
  tree.push(part(ball(0.35, 0.8, 1.3, 0.4, 1), 0x2a2018, { x: 0, y: 1.3, z: 1.2 }));
  for (const [a, y] of [[0.8, 0.9], [2.6, 2.1], [4.4, 1.4], [5.5, 2.8]]) {
    tree.push(part(ball(0.45, 1.1, 0.8, 0.45, 1), 0x6a9a3a, { x: Math.cos(a) * 1.18, y, z: Math.sin(a) * 1.18, ry: -a }));
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3, len = 3 + rnd() * 1.8;
    tree.push(limb([Math.cos(a) * 1.1, 0.35, Math.sin(a) * 1.1], [Math.cos(a + 0.15) * len * 0.6, 0.12, Math.sin(a + 0.15) * len * 0.6], 0.3, 0.18, BARK_DARK, {}, 6));
    tree.push(limb([Math.cos(a + 0.15) * len * 0.6, 0.12, Math.sin(a + 0.15) * len * 0.6], [Math.cos(a + 0.25) * len, 0.02, Math.sin(a + 0.25) * len], 0.18, 0.05, BARK_DARK, {}, 5));
  }
  // cành lớn toả ngang, rễ phụ buông thõng từ cành
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rnd() * 0.4, len = 4.5 + rnd() * 2;
    const tip = [Math.cos(a) * len, 5.2 + rnd() * 1.6, Math.sin(a) * len];
    tree.push(limb([0, 3.4, 0], tip, 0.42, 0.16, BARK, {}, 6));
    for (let k = 0; k < 5; k++) {
      const u = 0.35 + k * 0.14, x = tip[0] * u + (rnd() - 0.5) * 0.4, z = tip[2] * u + (rnd() - 0.5) * 0.4;
      const y = 3.4 + (tip[1] - 3.4) * u;
      const reach = rnd() < 0.35 ? 0 : 0.8 + rnd() * 1.8; // có rễ chạm đất thành cột
      tree.push(limb([x, y, z], [x + (rnd() - 0.5) * 0.2, reach, z + (rnd() - 0.5) * 0.2], 0.05, 0.03 + (reach ? 0 : 0.05), ROOT, {}, 4));
    }
  }
  // tán rộng: nhiều chùm lá dẹt chồng lớp
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * 6.2, y = 6.2 + rnd() * 2.6 - d * 0.25;
    const r = 1.5 + rnd() * 1.1;
    tree.push(part(ball(r, 1.25, 0.6, 1.15, 1), LEAF[i % 4], { x: Math.cos(a) * d, y, z: Math.sin(a) * d, ry: a }));
  }
  const banyanTree = merge(tree);
  banyanTree.userData.sway = true;

  // miếu nhỏ: bệ gạch, thân tường vôi, mái ngói đỏ cong, cửa đỏ, bát hương
  const banyanShrine = merge([
    part(box(1.5, 0.35, 1.3), 0x9a8a78, { y: 0.17 }),
    part(box(1.1, 0.9, 0.9), PLASTER, { y: 0.8 }),
    part(box(0.5, 0.6, 0.05), RED, { y: 0.72, z: 0.46 }),
    part(box(0.56, 0.08, 0.07), GOLD, { y: 1.06, z: 0.47 }),
    part(cone(1.05, 0.55, 4), ROOF, { y: 1.52, ry: Math.PI / 4 }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => part(cone(0.07, 0.28, 5).rotateZ(-sx * 0.9), ROOF, { x: sx * 0.72, y: 1.38, z: sz * 0.72 })),
    part(ball(0.1, 1, 1, 1, 1), GOLD, { y: 1.86 }),
    part(cyl(0.16, 0.12, 0.14, 10), 0x8a5a2a, { y: 0.42, z: 0.72 }),
    ...[-0.05, 0, 0.05].map((x) => part(cyl(0.008, 0.008, 0.28, 4), 0xc04030, { x, y: 0.6, z: 0.72 })),
  ]);
  // khói hương: vài cuộn mờ cao dần
  const incense = merge([0, 1, 2].map((k) => part(ball(0.06 + k * 0.04, 1, 1.4, 1, 1), 0xe8e8f0, { x: Math.sin(k * 1.7) * 0.05, y: 0.82 + k * 0.22, z: 0.72 })));

  // quán nước: mái lá dừa trên cột tre, chõng tre, ấm trà, chén, chum nước, nải chuối treo
  const stall = [
    ...[[-1.2, -0.8, 1.9], [1.2, -0.8, 1.9], [-1.2, 0.8, 1.4], [1.2, 0.8, 1.4]].map(([x, z, h]) => limb([x, 0, z], [x, h, z], 0.05, 0.045, BAMBOO)),
    part(box(2.8, 0.1, 2.1).rotateX(0.24), THATCH, { y: 1.72 }),
    ...Array.from({ length: 9 }, (_, i) => part(box(0.06, 0.04, 2.2).rotateX(0.24), 0x9a7a44, { x: -1.25 + i * 0.31, y: 1.78 })),
    part(box(1.4, 0.06, 0.7), 0xc8a868, { y: 0.55, z: -0.2 }),
    ...[[-0.6, -0.45], [0.6, -0.45], [-0.6, 0.05], [0.6, 0.05]].map(([x, z]) => limb([x, 0, z], [x, 0.53, z], 0.03, 0.03, BAMBOO)),
    part(ball(0.11, 1, 0.8, 1, 1), 0x6a8ab0, { x: -0.2, y: 0.66, z: -0.2 }),
    part(cyl(0.015, 0.02, 0.1, 4).rotateZ(-0.9), 0x6a8ab0, { x: -0.08, y: 0.69, z: -0.2 }),
    ...[0.1, 0.25, 0.4].map((x) => part(cyl(0.04, 0.03, 0.05, 8), 0xf0f0e8, { x, y: 0.61, z: -0.25 })),
    part(cyl(0.32, 0.26, 0.6, 10), 0x6a4a32, { x: 1.0, y: 0.3, z: 0.6 }),
    part(cyl(0.3, 0.3, 0.03, 10), 0x3a7ab0, { x: 1.0, y: 0.59, z: 0.6 }),
    ...Array.from({ length: 6 }, (_, i) => part(cyl(0.025, 0.02, 0.18, 5).rotateZ(0.5 - i * 0.2), 0xf0d040, { x: -0.9 + i * 0.04, y: 1.25 - Math.abs(i - 2.5) * 0.02, z: 0.7 })),
  ];
  const teaStall = merge(stall);
  const teaBench = merge([
    part(box(1.6, 0.05, 0.4), 0xc8a868, { y: SEAT_Y }),
    ...[[-0.7, -0.15], [0.7, -0.15], [-0.7, 0.15], [0.7, 0.15]].map(([x, z]) => limb([x, 0, z], [x, 0.4, z], 0.025, 0.025, BAMBOO)),
  ]);
  // cụ già ngồi uống trà: áo nâu, khăn xếp, râu bạc, tay cầm chén
  const elder = merge([
    ...[-1, 1].flatMap((s) => [
      limb([s * 0.09, 0.46, 0], [s * 0.1, 0.46, 0.32], 0.055, 0.05, PANTS),
      limb([s * 0.1, 0.46, 0.32], [s * 0.1, 0.02, 0.36], 0.05, 0.045, PANTS),
    ]),
    part(ball(0.14, 1.04, 0.7, 0.9, 0), PANTS, { y: 0.5 }),
    part(cyl(0.12, 0.15, 0.38, 8).scale(1, 1, 0.85), 0x7a5a3a, { y: 0.68 }),
    part(ball(0.105, 0.96, 1.06, 0.96, 0), SKIN, { y: 0.96 }),
    part(cyl(0.11, 0.11, 0.07, 10), 0x2a2a2a, { y: 1.05 }),
    part(cone(0.05, 0.12, 5).rotateX(Math.PI), 0xf4f4f4, { y: 0.86, z: 0.08 }),
    ...[-1, 1].map((s) => limb([s * 0.13, 0.8, 0], [s * 0.06, 0.74, 0.24], 0.04, 0.032, 0x7a5a3a)),
    part(cyl(0.035, 0.028, 0.045, 8), 0xf0f0e8, { y: 0.77, z: 0.27 }),
  ]);
  // người dắt xe đạp dừng chân
  const wheel = (z) => part(new THREE.TorusGeometry(0.32, 0.025, 4, 16).rotateY(Math.PI / 2), 0x2a2a2a, { y: 0.33, z });
  const cyclist = merge([
    wheel(-0.52), wheel(0.52),
    limb([0, 0.33, -0.52], [0, 0.72, -0.05], 0.022, 0.022, 0x3a6a4a),
    limb([0, 0.33, 0.52], [0, 0.78, 0.4], 0.022, 0.022, 0x3a6a4a),
    limb([0, 0.72, -0.05], [0, 0.78, 0.4], 0.022, 0.022, 0x3a6a4a),
    part(box(0.12, 0.05, 0.25), 0x2a2a2a, { y: 0.78, z: -0.1 }),
    part(box(0.5, 0.03, 0.03), 0x888888, { y: 0.92, z: 0.42 }),
    part(box(0.36, 0.22, 0.4), 0xb88a4a, { y: 0.55, z: -0.62 }),
    ...[-1, 1].map((s) => limb([0.5 + s * 0.085, 0.02, 0.1], [0.5 + s * 0.085, 0.42, 0.1], 0.05, 0.056, PANTS)),
    part(ball(0.13, 1.04, 0.78, 0.88, 0), PANTS, { x: 0.5, y: 0.43, z: 0.1 }),
    part(cyl(0.118, 0.135, 0.34, 8).scale(1, 1, 0.85), 0xf4f4f0, { x: 0.5, y: 0.6, z: 0.1 }),
    part(ball(0.106, 0.96, 1.06, 0.96, 0), SKIN, { x: 0.5, y: 0.86, z: 0.1 }),
    part(cone(0.28, 0.17, 12), 0xe2c27a, { x: 0.5, y: 1.01, z: 0.1 }),
    limb([0.38, 0.72, 0.1], [0.18, 0.88, 0.4], 0.04, 0.03, SKIN),
  ]);
  return { banyanTree, banyanShrine, teaStall, teaBench, elder, cyclist, incense };
}

// Đầu làng: góc của đường đất đi vào làng (null nếu làng không có đường hoặc ở vùng không hợp)
export function villageGate(c, land = LAND, road = c.road) {
  const m0 = land.masksAt(c.x, c.z);
  if (m0.desert > 0.2 || m0.cold > 0.3) return null;
  if (c.axis != null) {
    const ux = Math.cos(c.axis), uz = Math.sin(c.axis);
    if (road) return (road.x - c.x) * ux + (road.z - c.z) * uz < 0 ? c.axis + Math.PI : c.axis;
    // Khi chỉ có lớp mặt đường, dò hai đầu phố theo khoảng cách tăng dần.
    const end = (c.r ?? 0) + 8;
    for (let r = 0; r <= GATE_R; r += 2) {
      for (const sign of [1, -1]) {
        const x = c.x + sign * end * ux, z = c.z + sign * end * uz;
        for (let i = 0; i < (r ? 16 : 1); i++) {
          const a = i * TAU / 16;
          if (land.masksAt(x + r * Math.cos(a), z + r * Math.sin(a)).road > 0.05) return sign > 0 ? c.axis : c.axis + Math.PI;
        }
      }
    }
    return null;
  }
  let best = null;
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * TAU;
    const road = land.masksAt(c.x + Math.cos(a) * GATE_R, c.z + Math.sin(a) * GATE_R).road ?? 0;
    if (road > 0.05 && (!best || road > best.road)) best = { a, road };
  }
  return best ? best.a : null;
}

export function planBanyanCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const out = [];
  for (const c of ctx.clearings ?? []) {
    if (!isVillage(c) || (c.kind ?? 'village') !== 'village' || !hasRole(c, 'banyan')) continue;
    const end = c.axis == null ? GATE_R : (c.r ?? 0) + 8;
    const side = c.axis == null ? 11 : 6.5, reach = end + side;
    if (c.x < x0 - reach || c.x >= x0 + CELL + reach || c.z < z0 - reach || c.z >= z0 + CELL + reach) continue;
    const road = c.road ?? ctx.plan?.villages?.find(v => v.x === c.x && v.z === c.z)?.road;
    const gate = villageGate(c, land, road);
    if (gate === null) continue;
    const ux = Math.cos(gate), uz = Math.sin(gate);
    const gx = c.x + ux * end, gz = c.z + uz * end;
    const tx = gx - uz * side, tz = gz + ux * side, qx = gx + uz * side, qz = gz - ux * side;
    if (tx < x0 || tx >= x0 + CELL || tz < z0 || tz >= z0 + CELL) continue;
    const ok = (x, z, pad = 0.5) => {
      if (ctx.clearings.some(v => Math.hypot(v.x - x, v.z - z) <= (v.r ?? 0) + pad || inField(v, x, z, pad))
        || ctx.sites?.some(s => Math.hypot(s.wx - x, s.wz - z) < (s.radius ?? 0) + pad)) return false;
      const m = land.masksAt(x, z), h = land.heightAt(x, z);
      return h > 0.4 && !(m.river > 0.04 || m.road > 0.05) && Math.abs(land.heightAt(x + 2, z) - h) < 1.2 && Math.abs(land.heightAt(x, z + 2) - h) < 1.2;
    };
    if (!ok(tx, tz, 6) || !ok(qx, qz, 2.2)) continue;
    const rnd = mulberry(Math.imul(Math.round(c.x), 73856093) ^ Math.imul(Math.round(c.z), 19349663));
    const y = (x, z) => land.heightAt(x, z);
    out.push({ type: 'banyanTree', x: tx, y: y(tx, tz) - 0.1, z: tz, yaw: rnd() * TAU, s: 0.85 + rnd() * 0.3 });
    // miếu dưới gốc, quay ra đường
    const roadYaw = Math.atan2(gx - tx, gz - tz);
    const sx = tx + Math.sin(roadYaw) * 3.4, sz = tz + Math.cos(roadYaw) * 3.4;
    if (ok(sx, sz)) {
      out.push({ type: 'banyanShrine', x: sx, y: y(sx, sz), z: sz, yaw: roadYaw });
      out.push({ type: 'incense', x: sx, y: y(sx, sz), z: sz, yaw: roadYaw });
    }
    // ghế đá dưới tán
    const bx = tx - Math.sin(roadYaw) * 3.6, bz = tz - Math.cos(roadYaw) * 3.6;
    if (ok(bx, bz)) out.push({ type: 'teaBench', x: bx, y: y(bx, bz), z: bz, yaw: roadYaw + Math.PI / 2 });
    // quán nước bên kia đường
    const qYaw = Math.atan2(gx - qx, gz - qz);
    out.push({ type: 'teaStall', x: qx, y: y(qx, qz), z: qz, yaw: qYaw });
    const ex = qx + Math.sin(qYaw) * 1.3, ez = qz + Math.cos(qYaw) * 1.3;
    if (ok(ex, ez)) {
      out.push({ type: 'teaBench', x: ex, y: y(ex, ez), z: ez, yaw: qYaw + Math.PI / 2 });
      const seatLift = SEAT_Y * (sizeOf('teaBench') - sizeOf('elder'));
      out.push({ type: 'elder', x: ex, y: y(ex, ez) + seatLift, z: ez, yaw: qYaw + Math.PI });
      if (rnd() < 0.6) {
        const vx = qx + Math.sin(qYaw + 1.2) * 2.6, vz = qz + Math.cos(qYaw + 1.2) * 2.6;
        if (ok(vx, vz)) out.push({ type: 'cyclist', x: vx, y: y(vx, vz), z: vz, yaw: qYaw + Math.PI / 2 });
      }
    }
  }
  return out;
}

export class Banyan extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({ name: 'Banyan', geos: banyanModels(), blend, caps: CAPS, cell: CELL, range: 200, fade: 150, sway: 0.5,
      anim: { incense: { pulse: 0.12 } } });
    this.ctx = settlements;
  }

  plan(cx, cz) {
    return planBanyanCell(cx, cz, this.ctx);
  }
}
