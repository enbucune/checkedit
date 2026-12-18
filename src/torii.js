// Đền thần xã trên sườn đồi sau làng: một đường hầm cổng torii đỏ son xếp dày (千本鳥居) leo dốc từ chân đồi lên,
// đá lát bậc dưới chân; cổng lớn ở đầu đường có đôi đèn đá và đôi cáo đá giữ đền; trên đỉnh là điện thờ gỗ mái cong,
// hòm công đức, dây chuông, dây thừng thiêng shimenawa, giá treo thẻ ema, cây tuyết tùng thiêng quấn thừng; cô miko
// áo trắng váy đỏ đang quét sân, khách hành hương chắp tay trước điện.
import * as THREE from 'three';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';
import { villageGate } from './banyan.js';

export const CELL = 48;
export const LAND = { heightAt, masksAt };
export const R0 = 30, R1 = 58; // đường torii chạy từ R0 đến R1 tính từ tâm làng
export const STEP = 0.95; // khoảng cách giữa hai cổng torii nhỏ

export const CAPS = {
  torii: 3400, toriiBig: 140, pathStone: 3400, stoneLantern: 600, kitsune: 300, honden: 140, offering: 140,
  shimenawa: 140, emaRack: 140, sacredCedar: 140, miko: 140, pilgrim: 140,
};

const VERMILION = 0xe0442a, BLACK = 0x26221e, STONE = 0xa8a49a, STONE_DARK = 0x86827a, WOOD = 0x8a6440;
const ROOF = 0x4a4a52, COPPER = 0x5aa08a, ROPE = 0xe8dca8, PAPER = 0xf8f8f0, GOLD = 0xe0b040;
const SKIN = 0xf2cfa8, HAIR = 0x2a1e1a;

function toriiModel(w, h) {
  const p = [];
  for (const s of [-1, 1]) {
    p.push(part(cyl(0.085 * h / 2.3, 0.1 * h / 2.3, h, 10), VERMILION, { x: s * w / 2, y: h / 2 }));
    p.push(part(cyl(0.13 * h / 2.3, 0.13 * h / 2.3, 0.22 * h / 2.3, 10), BLACK, { x: s * w / 2, y: 0.11 * h / 2.3 }));
  }
  const t = h / 2.3;
  p.push(part(box(w + 0.2 * t, 0.11 * t, 0.12 * t), VERMILION, { y: h * 0.8 })); // nuki
  p.push(part(box(w + 0.5 * t, 0.12 * t, 0.2 * t), VERMILION, { y: h - 0.02 * t })); // shimaki
  // kasagi đen cong vểnh hai đầu
  p.push(part(box(w + 0.1 * t, 0.14 * t, 0.26 * t), BLACK, { y: h + 0.12 * t }));
  for (const s of [-1, 1]) {
    const end = box(0.5 * t, 0.14 * t, 0.26 * t).rotateZ(s * 0.22);
    p.push(part(end, BLACK, { x: s * (w / 2 + 0.27 * t), y: h + 0.17 * t }));
  }
  p.push(part(box(0.08 * t, 0.24 * t, 0.1 * t), VERMILION, { y: h * 0.9 })); // gakuzuka
  return merge(p);
}

function lanternModel() {
  return merge([
    part(cyl(0.22, 0.28, 0.12, 6), STONE_DARK, { y: 0.06 }),
    part(cyl(0.08, 0.1, 0.7, 8), STONE, { y: 0.47 }),
    part(cyl(0.2, 0.16, 0.1, 6), STONE, { y: 0.86 }),
    part(box(0.26, 0.24, 0.26), STONE, { y: 1.03 }),
    part(box(0.16, 0.14, 0.27), 0xffe08a, { y: 1.04, glow: 1 }),
    part(box(0.27, 0.14, 0.16), 0xffe08a, { y: 1.04, glow: 1 }),
    part(cone(0.3, 0.22, 6), STONE_DARK, { y: 1.26 }),
    part(ball(0.05, 1, 1, 1, 0), STONE, { y: 1.4 }),
  ]);
}

function kitsuneModel() {
  // cáo đá ngồi trên bệ, quàng yếm đỏ
  return merge([
    // (cỡ x1.35)
    part(box(0.5, 0.5, 0.6), STONE_DARK, { y: 0.25 }),
    part(box(0.56, 0.06, 0.66), STONE, { y: 0.53 }),
    part(ball(0.17, 1, 1.25, 1.05, 1), PAPER, { y: 0.8 }),
    part(ball(0.1, 1, 0.9, 1.2, 1), PAPER, { y: 1.08, z: 0.04 }),
    part(cone(0.05, 0.16, 5).rotateX(Math.PI / 2), PAPER, { y: 1.06, z: 0.2 }),
    ...[-1, 1].map((s) => part(cone(0.045, 0.14, 4), PAPER, { x: s * 0.06, y: 1.2, z: 0.0 })),
    part(cone(0.16, 0.12, 8).rotateX(Math.PI), VERMILION, { y: 0.92, z: 0.05 }),
    limb([0, 0.62, -0.15], [0.05, 1.0, -0.3], 0.09, 0.05, PAPER, {}, 6),
    part(ball(0.07, 1, 1.4, 1, 0), PAPER, { x: 0.06, y: 1.08, z: -0.32 }),
  ]).scale(1.35, 1.35, 1.35);
}

function hondenModel() {
  const p = [
    part(box(4.2, 0.5, 3.6), STONE_DARK, { y: 0.25 }),
    part(box(3.0, 0.12, 2.6), WOOD, { y: 0.62 }),
    part(box(2.6, 1.6, 2.2), 0xf2e6cc, { y: 1.48 }),
    part(box(1.0, 1.2, 0.05), 0x6a4a30, { y: 1.3, z: 1.11 }),
  ];
  for (const [x, z] of [[-1.35, 1.15], [1.35, 1.15], [-1.35, -1.15], [1.35, -1.15], [-0.6, 1.15], [0.6, 1.15]]) {
    p.push(part(cyl(0.08, 0.08, 1.7, 8), VERMILION, { x, y: 1.5, z }));
  }
  // mái gỗ cong hai dốc lợp đồng xanh, chéo chigi và thanh katsuogi trên nóc
  for (const s of [-1, 1]) {
    const slab = box(3.9, 0.12, 2.0);
    slab.rotateX(s * 0.5);
    p.push(part(slab, COPPER, { y: 2.75, z: s * 0.85 }));
    const eave = box(3.9, 0.08, 0.5);
    eave.rotateX(s * 0.28);
    p.push(part(eave, COPPER, { y: 2.32, z: s * 1.85 }));
    p.push(limb([s * 1.9, 3.1, 0], [s * 2.15, 3.75, 0.35], 0.05, 0.04, ROOF, {}, 4));
    p.push(limb([s * 1.9, 3.1, 0], [s * 2.15, 3.75, -0.35], 0.05, 0.04, ROOF, {}, 4));
  }
  p.push(part(box(3.95, 0.16, 0.22), ROOF, { y: 3.2 }));
  for (const x of [-1.2, -0.4, 0.4, 1.2]) p.push(part(cyl(0.09, 0.09, 0.6, 8).rotateX(Math.PI / 2), GOLD, { x, y: 3.36 }));
  // bậc gỗ và lan can trước điện
  for (let i = 0; i < 3; i++) p.push(part(box(1.4, 0.14, 0.3), WOOD, { y: 0.55 - i * 0.16, z: 1.4 + i * 0.28 }));
  return merge(p);
}

function offeringModel() {
  // hòm công đức, chuông và dây chuông trước điện
  return merge([
    part(box(1.0, 0.5, 0.45), WOOD, { y: 0.25 }),
    ...[0, 1, 2, 3].map((i) => part(box(0.92, 0.03, 0.06), 0x5a3e28, { y: 0.51, z: -0.15 + i * 0.1 })),
    limb([0, 2.3, 0.0], [0, 0.9, 0.06], 0.035, 0.03, VERMILION, {}, 5),
    limb([0.05, 2.3, 0.0], [0.05, 0.9, 0.06], 0.035, 0.03, PAPER, {}, 5),
    part(ball(0.12, 1, 1, 1, 1), GOLD, { y: 2.32 }),
  ]);
}

function shimenawaModel() {
  // thừng rơm thiêng võng giữa hai cột, treo giấy shide gấp khúc
  const p = [];
  const N = 10;
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N;
    const y = (u) => 2.05 - Math.sin(u * Math.PI) * 0.22;
    p.push(limb([-1.4 + u0 * 2.8, y(u0), 1.2], [-1.4 + u1 * 2.8, y(u1), 1.2], 0.09 - Math.abs(u0 - 0.5) * 0.08, 0.09 - Math.abs(u1 - 0.5) * 0.08, ROPE, {}, 6));
  }
  for (const u of [0.25, 0.5, 0.75]) {
    const x = -1.4 + u * 2.8, y = 2.05 - Math.sin(u * Math.PI) * 0.22;
    for (let k = 0; k < 3; k++) p.push(part(box(0.12, 0.1, 0.01), PAPER, { x: x + (k % 2 ? 0.04 : -0.04), y: y - 0.12 - k * 0.1, z: 1.24 }));
  }
  return merge(p);
}

function emaModel() {
  const p = [
    limb([-0.8, 0, 0], [-0.8, 1.5, 0], 0.05, 0.05, WOOD, {}, 6),
    limb([0.8, 0, 0], [0.8, 1.5, 0], 0.05, 0.05, WOOD, {}, 6),
    part(box(1.8, 0.06, 0.2), WOOD, { y: 1.5 }),
    part(box(1.7, 0.04, 0.05), WOOD, { y: 1.15 }),
    part(box(1.7, 0.04, 0.05), WOOD, { y: 0.8 }),
  ];
  const rnd = mulberry(77);
  for (const y of [1.08, 0.73]) {
    for (let i = 0; i < 9; i++) {
      p.push(part(box(0.15, 0.11, 0.015), 0xe8c890, { x: -0.72 + i * 0.18 + (rnd() - 0.5) * 0.03, y: y - rnd() * 0.02, z: 0.03, ry: (rnd() - 0.5) * 0.3 }));
      p.push(part(box(0.07, 0.03, 0.02), [VERMILION, 0x3a6ab0, 0x3a8a4a][i % 3], { x: -0.72 + i * 0.18, y: y + 0.02, z: 0.04 }));
    }
  }
  return merge(p);
}

function cedarModel() {
  const p = [part(cyl(0.45, 0.7, 7, 10), 0x6a4a36, { y: 3.5 })];
  for (let i = 0; i < 6; i++) {
    const y = 5 + i * 1.6, r = 2.8 - i * 0.38;
    p.push(part(cone(r, 2.4, 9), [0x2e5a36, 0x356640, 0x2a5232][i % 3], { y }));
  }
  p.push(part(cyl(0.74, 0.76, 0.22, 12), ROPE, { y: 1.6 }));
  for (let k = 0; k < 4; k++) p.push(part(box(0.12, 0.3, 0.01), PAPER, { x: Math.sin(k * 1.6) * 0.78, y: 1.38, z: Math.cos(k * 1.6) * 0.78, ry: k * 1.6 }));
  return merge(p);
}

function person({ top, skirt, broom = false, pray = false }) {
  const p = [
    part(cone(0.24, 0.62, 10), skirt, { y: 0.31 }),
    part(cyl(0.12, 0.16, 0.34, 8), top, { y: 0.78 }),
    part(ball(0.11, 1, 1.08, 1, 1), SKIN, { y: 1.06 }),
    part(ball(0.12, 1.05, 0.85, 1.05, 1), HAIR, { y: 1.12, z: -0.03 }),
    limb([0, 1.08, -0.1], [0, 0.72, -0.16], 0.05, 0.03, HAIR, {}, 5), // tóc buộc dài
  ];
  if (broom) {
    p.push(limb([0.14, 0.88, 0.05], [0.1, 0.75, 0.22], 0.04, 0.035, top));
    p.push(limb([-0.14, 0.88, 0.05], [0.04, 0.7, 0.24], 0.04, 0.035, top));
    p.push(limb([0.12, 0.95, 0.2], [0.3, 0.05, 0.6], 0.02, 0.02, WOOD, {}, 4));
    p.push(part(cone(0.12, 0.3, 6).rotateX(-0.9), 0xc8b070, { x: 0.32, y: 0.1, z: 0.66 }));
  } else if (pray) {
    p.push(limb([0.14, 0.88, 0], [0.02, 0.86, 0.2], 0.04, 0.035, top));
    p.push(limb([-0.14, 0.88, 0], [-0.02, 0.86, 0.2], 0.04, 0.035, top));
  }
  return merge(p);
}

export function toriiModels() {
  return {
    torii: toriiModel(1.5, 2.3),
    toriiBig: toriiModel(2.8, 3.9),
    pathStone: merge([part(box(1.05, 0.12, 0.9), STONE, { y: 0.02 }), part(box(0.9, 0.04, 0.7), STONE_DARK, { y: 0.09 })]),
    stoneLantern: lanternModel(),
    kitsune: kitsuneModel(),
    honden: hondenModel(),
    offering: offeringModel(),
    shimenawa: shimenawaModel(),
    emaRack: emaModel(),
    sacredCedar: cedarModel(),
    miko: person({ top: PAPER, skirt: 0xd8302a, broom: true }),
    pilgrim: person({ top: 0x4a6a9a, skirt: 0x3a3a4a, pray: true }),
  };
}

// Chọn hướng sườn đồi dốc lên phía sau làng (tránh hướng đường vào làng), trả về góc hoặc null.
export function hillside(c, land = LAND, clearings = [c], avoid = null, sites = []) {
  const uphill = c.hill?.a;
  const gate = uphill == null ? villageGate(c, land) : null;
  const m0 = land.masksAt(c.x, c.z);
  if (m0.desert > 0.2 || m0.cold > 0.3) return null;
  let best = null;
  const nearby = clearings.filter(v => Math.hypot(v.x - c.x, v.z - c.z) <= R1 + 18 + (v.r ?? 0) || inField(v, c.x, c.z, R1 + 18));
  for (let k = 0; k < (uphill == null ? 32 : 11); k++) {
    const a = uphill == null ? k * TAU / 32 : uphill + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * TAU / 32;
    if (gate !== null && Math.abs(Math.atan2(Math.sin(a - gate), Math.cos(a - gate))) < 0.9) continue;
    const ux = Math.cos(a), uz = Math.sin(a);
    const hx = c.x + ux * (R1 + 4), hz = c.z + uz * (R1 + 4);
    if (sites.some(s => Math.hypot(s.wx - hx, s.wz - hz) < (s.radius ?? 0) + 30)) continue;
    let ok = true, prev = null;
    for (let r = R0 - 4; r <= R1 + 6; r += 2) {
      const x = c.x + ux * r, z = c.z + uz * r;
      const pad = r >= R1 ? 8 : 3;
      if (nearby.some(v => Math.hypot(v.x - x, v.z - z) <= (v.r ?? 0) + pad || inField(v, x, z, pad)) || avoid?.(x, z)) { ok = false; break; }
      const m = land.masksAt(x, z), h = land.heightAt(x, z);
      if (!(h > 0.4) || m.river > 0.04 || (m.road ?? 0) > 0.05 || m.desert > 0.2 || m.cold > 0.3) { ok = false; break; }
      if (prev !== null && Math.abs(h - prev) > 1.1) { ok = false; break; }
      prev = h;
    }
    if (!ok) continue;
    const p = (r) => land.heightAt(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r);
    const rise = p(R1) - p(R0);
    if (rise <= 0) continue;
    if (uphill != null) return a;
    if (!best || rise > best.rise) best = { a, rise };
  }
  return best?.a ?? null;
}

export function planToriiCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const out = [];
  for (const c of ctx.clearings ?? []) {
    if (!isVillage(c) || (c.kind ?? 'village') !== 'village' || !hasRole(c, 'shrine')) continue;
    if (c.x < x0 - R1 - 8 || c.x >= x0 + CELL + R1 + 8 || c.z < z0 - R1 - 8 || c.z >= z0 + CELL + R1 + 8) continue;
    const rnd = mulberry(Math.imul(Math.round(c.x), 2654435761) ^ Math.imul(Math.round(c.z), 40503) ^ 0x70717);
    if (!c.roles && rnd() > 0.3) continue;
    const a = hillside(c, land, ctx.clearings, ctx.avoid, ctx.sites);
    if (a === null) continue;
    const ux = Math.cos(a), uz = Math.sin(a), at = (r, side = 0) => [c.x + ux * r - uz * side, c.z + uz * r + ux * side];
    // ô sở hữu: ô chứa điện thờ
    const [hx, hz] = at(R1 + 4);
    if (hx < x0 || hx >= x0 + CELL || hz < z0 || hz >= z0 + CELL) continue;
    const yaw = Math.atan2(ux, uz); // hướng +z của mẫu nhìn lên dốc
    const put = (type, r, side, dyaw = 0, extra = {}) => {
      const [x, z] = at(r, side);
      out.push({ type, x, y: land.heightAt(x, z), z, yaw: yaw + dyaw, ...extra });
    };
    put('toriiBig', R0 - 1.5, 0);
    for (const s of [-1, 1]) {
      put('stoneLantern', R0 - 2.5, s * 2.4);
      put('kitsune', R0 - 0.5, s * 1.9, Math.PI);
    }
    for (let r = R0; r <= R1; r += STEP) {
      put('torii', r, 0, 0, { s: 0.96 + rnd() * 0.08 });
      put('pathStone', r + STEP / 2, 0, (rnd() - 0.5) * 0.15);
    }
    // sân điện thờ: điện quay mặt xuống dốc về phía làng
    const back = Math.PI;
    put('honden', R1 + 7, 0, back);
    put('shimenawa', R1 + 7, 0, back);
    put('offering', R1 + 4.4, 0, back);
    for (const s of [-1, 1]) put('stoneLantern', R1 + 2.2, s * 2.6);
    put('emaRack', R1 + 4.5, 4.2, back + 0.5);
    put('sacredCedar', R1 + 5.5, -6.5);
    put('miko', R1 + 2.5, 3.2, rnd() * TAU);
    if (rnd() < 0.8) put('pilgrim', R1 + 3.4, 0.25, 0);
  }
  return out;
}

export class Torii extends CellScatter {
  constructor(settlements = {}, avoid = null) {
    super({ name: 'Torii', geos: toriiModels(), caps: CAPS, cell: CELL, range: 240, fade: 180 });
    this.ctx = { ...settlements, avoid };
  }

  plan(cx, cz) {
    return planToriiCell(cx, cz, this.ctx);
  }

  // Chỉ chặn cây mọc trên đường torii (dải 2,5 m) và sân điện (bán kính 9 m), không dọn cả vòng bao lớn.
  occupiedAt(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    this.pathIndex ??= new Map();
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const key = `${cx + dx},${cz + dz}`;
        if (!this.pathIndex.has(key)) this.pathIndex.set(key, this.plan(cx + dx, cz + dz).filter((it) => it.type === 'torii' || it.type === 'honden' || it.type === 'sacredCedar'));
        for (const it of this.pathIndex.get(key)) {
          const r = it.type === 'honden' ? 9 : it.type === 'sacredCedar' ? 3.5 : 2.6;
          if (Math.hypot(it.x - x, it.z - z) < r) return true;
        }
      }
    }
    return false;
  }
}
