// Cầu khỉ qua lạch sông gần làng: thân tre nhỏ bắc võng qua mặt nước, chân tre chéo chữ X cắm xuống lòng sông,
// tay vịn tre một bên; em bé đội nón đi qua lại trên cầu; bên bờ cầu ao ván gỗ có cô gái ngồi giặt đồ, chậu, rổ quần áo.
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { isVillage } from './plan.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt };
export const SEG = 2; // chiều dài một nhịp cầu (mẫu dài 2 dọc trục x)
const WET = 0.45; // masksAt.river từ mức này là nước
export const WIDTH = [4, 18]; // bề rộng lạch bắc được cầu khỉ
const VILLAGE = [18, 80];
const SAG = 0.35; // độ võng giữa cầu

export const CAPS = { bridgeSpan: 500, bridgeKid: 80, washPier: 80, washer: 80, washTub: 160 };

const BAMBOO = 0xb8b468, BAMBOO_DARK = 0x8a8a48, TIE = 0x6a5030, WOOD = 0x9a7048, SKIN = 0xf0c49c;

export function bridgeModels() {
  // một nhịp: thân tre đi (trục x), chân chữ X dài cắm xuống nước, tay vịn một bên, dây buộc
  const span = merge([
    limb([-1, 0, 0], [1, 0, 0], 0.06, 0.06, BAMBOO, {}, 6),
    limb([-1, 0, 0.09], [1, 0, 0.09], 0.05, 0.05, BAMBOO_DARK, {}, 6),
    limb([1, 0.25, -0.55], [1, -3.2, 0.7], 0.045, 0.045, BAMBOO, {}, 5),
    limb([1, 0.25, 0.65], [1, -3.2, -0.6], 0.045, 0.045, BAMBOO, {}, 5),
    limb([1, 0, 0.62], [1, 1.05, 0.62], 0.035, 0.035, BAMBOO_DARK, {}, 5),
    limb([-1, 1.0, 0.62], [1, 1.0, 0.62], 0.032, 0.032, BAMBOO, {}, 5),
    part(cyl(0.08, 0.08, 0.06, 6).rotateZ(Math.PI / 2), TIE, { x: 1, y: 0.02, z: 0.05 }),
    part(cyl(0.05, 0.05, 0.05, 6), TIE, { x: 1, y: 1.0, z: 0.62 }),
  ]);
  // em bé đội nón, áo trắng, quần xanh, cặp sách, dang tay giữ thăng bằng
  const kid = merge([
    ...[-1, 1].map((s) => limb([s * 0.06, 0, 0], [s * 0.06, 0.32, 0], 0.04, 0.045, 0x3a5a8a)),
    part(ball(0.1, 1, 0.8, 0.9, 0), 0x3a5a8a, { y: 0.34 }),
    part(cyl(0.09, 0.1, 0.26, 8), 0xf6f6f2, { y: 0.48 }),
    part(ball(0.09, 1, 1.05, 1, 0), SKIN, { y: 0.68 }),
    part(cone(0.22, 0.13, 12), 0xe8c880, { y: 0.8 }),
    part(box(0.18, 0.2, 0.08), 0xd04a3a, { y: 0.5, z: -0.12 }),
    ...[-1, 1].map((s) => limb([0, 0.56, s * 0.1], [0, 0.62, s * 0.42], 0.03, 0.025, SKIN)),
  ]);
  // cầu ao: sàn ván trên bốn cọc, bậc thấp sát nước
  const pier = merge([
    part(box(1.0, 0.06, 1.6), WOOD, { y: 0.0, x: 0.5 }),
    part(box(0.8, 0.05, 0.9), 0x8a6040, { y: -0.35, x: 1.2 }),
    ...[[0.1, -0.7], [0.1, 0.7], [0.95, -0.7], [0.95, 0.7]].map(([x, z]) => limb([x, 0, z], [x, -2.2, z], 0.05, 0.05, WOOD_DARK())),
  ]);
  // cô gái ngồi xổm giặt đồ: nón lá, áo bà ba tím, tay chìa xuống nước
  const washer = merge([
    ...[-1, 1].map((s) => limb([0, 0.02, s * 0.1], [0.22, 0.28, s * 0.11], 0.05, 0.05, 0x2a2a2a)),
    part(ball(0.12, 1, 0.75, 1, 0), 0x2a2a2a, { y: 0.24, x: -0.05 }),
    part(cyl(0.1, 0.13, 0.3, 8).rotateZ(-0.5), 0x9a6ab8, { y: 0.42, x: 0.05 }),
    part(ball(0.09, 1, 1.05, 1, 0), SKIN, { y: 0.62, x: 0.17 }),
    part(cone(0.27, 0.15, 12), 0xe8d090, { y: 0.74, x: 0.17 }),
    ...[-1, 1].map((s) => limb([0.12, 0.48, s * 0.12], [0.45, 0.16, s * 0.08], 0.035, 0.03, SKIN)),
    part(box(0.22, 0.03, 0.18), 0x7ab0e0, { x: 0.5, y: 0.12 }),
  ]);
  const tub = merge([
    part(cyl(0.26, 0.2, 0.16, 12), 0x6a8ab0, { y: 0.08 }),
    part(ball(0.18, 1.2, 0.4, 1, 1), 0xe86a8a, { y: 0.16, x: -0.05 }),
    part(ball(0.14, 1.2, 0.4, 1, 1), 0xf0f0e8, { y: 0.19, x: 0.08, z: 0.06 }),
  ]);
  return { bridgeSpan: span, bridgeKid: kid, washPier: pier, washer, washTub: tub };
}
function WOOD_DARK() {
  return 0x6a4a30;
}

const wet = (land, x, z) => (land.masksAt(x, z).river ?? 0) >= WET;

// Từ điểm giữa dòng (x, z), tìm hướng ngắn nhất sang hai bờ: { a: bờ A, b: bờ B, width, dir }
export function crossing(x, z, land = LAND) {
  let best = null;
  for (let k = 0; k < 16; k++) {
    const ang = (k / 16) * Math.PI;
    const dx = Math.cos(ang), dz = Math.sin(ang);
    const reach = (sgn) => {
      for (let d = 0.5; d <= WIDTH[1]; d += 0.5) if (!wet(land, x + sgn * dx * d, z + sgn * dz * d)) return d;
      return Infinity;
    };
    const ra = reach(-1), rb = reach(1);
    const width = ra + rb;
    if (!best || width < best.width) best = { width, dx, dz, a: [x - dx * (ra + 0.8), z - dz * (ra + 0.8)], b: [x + dx * (rb + 0.8), z + dz * (rb + 0.8)] };
  }
  return best;
}

// Vị trí trên cầu theo tỉ lệ u (0 = bờ A, 1 = bờ B): [x, y, z]
export function along(span, u) {
  const [ax, ay, az] = span.a, [bx, by, bz] = span.b;
  return [ax + (bx - ax) * u, ay + (by - ay) * u - SAG * 4 * u * (1 - u), az + (bz - az) * u];
}

function planBridgeRaw(cx, cz, ctx = {}, land = ctx.land ?? LAND, spans = null) {
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x3b71d9e5);
  if (rnd() >= 0.6) return null;
  const clearings = (ctx.clearings ?? []).filter(isVillage);
  if (!clearings.length) return null;
  // điểm giữa dòng trong ô, ngay cạnh một làng
  let mid = null, nearVillage = null;
  for (let t = 0; t < 14 && !mid; t++) {
    const x = (cx + rnd()) * CELL, z = (cz + rnd()) * CELL;
    if (!wet(land, x, z)) continue;
    let best = null, bestD = Infinity;
    for (const c of clearings) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (bestD < VILLAGE[0] || bestD > VILLAGE[1]) continue;
    mid = [x, z];
    nearVillage = best;
  }
  if (!mid) return null;
  const cr = crossing(mid[0], mid[1], land);
  if (!cr || cr.width < WIDTH[0] || cr.width > WIDTH[1]) return null;
  const ha = land.heightAt(...cr.a), hb = land.heightAt(...cr.b);
  if (Math.abs(ha - hb) > 1.6 || Math.min(ha, hb) < 0.2) return null;
  const m = land.masksAt(mid[0], mid[1]);
  if (m.cold > 0.4 || m.desert > 0.3) return null;
  if ((ctx.sites ?? []).some((s) => Math.hypot(s.wx - mid[0], s.wz - mid[1]) < (s.radius ?? 0) + 10)) return null;

  const span = { a: [cr.a[0], ha + 0.75, cr.a[1]], b: [cr.b[0], hb + 0.75, cr.b[1]] };
  const len = Math.hypot(cr.b[0] - cr.a[0], cr.b[1] - cr.a[1]);
  const n = Math.max(2, Math.round(len / SEG));
  const yaw = Math.atan2(-cr.dz, cr.dx);
  const items = [];
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n;
    const p0 = along(span, u0), p1 = along(span, u1);
    const seg = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    const flat = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    items.push({
      type: 'bridgeSpan', x: (p0[0] + p1[0]) / 2, y: (p0[1] + p1[1]) / 2, z: (p0[2] + p1[2]) / 2,
      yaw, rz: Math.atan2(p1[1] - p0[1], flat), s: seg / SEG,
    });
  }
  const mp = along(span, 0.5);
  const kid = { type: 'bridgeKid', x: mp[0], y: mp[1] + 0.06, z: mp[2], yaw };
  items.push(kid);
  spans?.set(`${Math.round(kid.x)},${Math.round(kid.z)}`, span);

  // cầu ao giặt đồ ở bờ A, lệch xuôi dòng vài mét
  const side = rnd() < 0.5 ? 1 : -1;
  const px = cr.a[0] - cr.dz * side * 5, pz = cr.a[1] + cr.dx * side * 5;
  const ph = land.heightAt(px, pz);
  if (!wet(land, px, pz) && Math.abs(ph - ha) < 1.2) {
    const pyaw = yaw; // sàn hướng ra phía nước (trục x của mẫu)
    items.push({ type: 'washPier', x: px, y: ph + 0.05, z: pz, yaw: pyaw });
    const wx = px + cr.dx * 0.45, wz = pz + cr.dz * 0.45;
    items.push({ type: 'washer', x: wx, y: ph + 0.08, z: wz, yaw: pyaw });
    items.push({ type: 'washTub', x: px - cr.dz * 0.55 + cr.dx * 0.3, y: ph + 0.08, z: pz + cr.dx * 0.55 + cr.dz * 0.3, yaw: rnd() * TAU });
  }
  return { items, nearVillage };
}

export function planBridgeCell(cx, cz, ctx = {}, land = ctx.land ?? LAND, spans = null) {
  const res = planBridgeRaw(cx, cz, ctx, land, spans);
  if (!res) return [];
  // Mỗi làng chỉ có tối đa một cầu khỉ / cầu ao: chỉ giữ ô gần tâm làng nhất dựng được cầu
  const v = res.nearVillage;
  const d0 = Math.hypot((cx + 0.5) * CELL - v.x, (cz + 0.5) * CELL - v.z);
  const vcx = Math.floor(v.x / CELL), vcz = Math.floor(v.z / CELL);
  const rCells = Math.ceil((VILLAGE[1] + CELL) / CELL);
  for (let oz = vcz - rCells; oz <= vcz + rCells; oz++) {
    for (let ox = vcx - rCells; ox <= vcx + rCells; ox++) {
      if (ox === cx && oz === cz) continue;
      const d = Math.hypot((ox + 0.5) * CELL - v.x, (oz + 0.5) * CELL - v.z);
      if (d > d0 + 1e-6 || (Math.abs(d - d0) <= 1e-6 && (oz > cz || (oz === cz && ox > cx)))) continue;
      if (planBridgeRaw(ox, oz, ctx, land, null)) return [];
    }
  }
  return res.items;
}

export class MonkeyBridge extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({ name: 'MonkeyBridge', geos: bridgeModels(), blend, caps: CAPS, cell: CELL, range: 110, fade: 80, anim: { bridgeKid: {} } });
    this.ctx = settlements;
    this.spans = new Map();
  }

  plan(cx, cz) {
    return planBridgeCell(cx, cz, this.ctx, undefined, this.spans);
  }

  // em bé đi từ bờ này sang bờ kia rồi quay lại, nhún nhẹ theo bước
  animate(time) {
    const mesh = this.meshes.bridgeKid, parts = this.live.bridgeKid;
    if (!mesh || !parts?.length) return;
    const m = this._m, q = this._q, e = this._e, v = this._v, sc = this._s;
    let i = 0;
    for (const p of parts) {
      for (let k = 0; k < p.length; k += 5, i++) {
        const span = this.spans.get(`${Math.round(p[k])},${Math.round(p[k + 2])}`);
        if (!span) continue;
        const phase = p[k] * 0.37 + p[k + 2] * 0.61;
        const w = Math.sin(time * 0.12 + phase);
        const u = 0.5 + 0.47 * w;
        const [x, y, z] = along(span, u);
        const back = Math.cos(time * 0.12 + phase) < 0;
        m.compose(v.set(x, y + 0.06 + Math.abs(Math.sin(time * 5 + phase)) * 0.03, z),
          q.setFromEuler(e.set(0, p[k + 3] + (back ? Math.PI : 0) + Math.PI / 2, Math.sin(time * 2.3 + phase) * 0.08)), sc.setScalar(p[k + 4]));
        m.toArray(mesh.instanceMatrix.array, i * 16);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
