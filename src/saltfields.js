// Ruộng muối ven biển: trên dải bờ phẳng sát mặt biển, các ô ruộng vuông có bờ đất bao quanh, ô thì nước chạt
// xanh trong, ô thì kết lớp muối trắng có vệt cào; đống muối hình nón xếp hàng trên bờ, lán tranh chứa bao muối,
// thúng, cào gỗ; diêm dân đội nón lá cào muối qua lại và người gánh hai thúng muối đi dọc bờ.
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt };

export const PAN = 3.2; // cạnh một ô ruộng
const GAP = 0.5; // bờ đất giữa hai ô
const STEP = PAN + GAP;
const SEA = -0.35; // dưới mức này là biển
const MIN_H = 0.08, MAX_H = 2.4; // đất ruộng chỉ hơi cao hơn mặt biển
const PAN_RELIEF = 0.45; // chênh cao tối đa trong một ô
const MIN_PANS = 6;
const MAX_VILLAGE = 90;
const WALK = { saltCarrier: { amp: 5, speed: 0.55 }, saltRaker: { amp: 0.9, speed: 0.45 } };

const EARTH = 0xb48a5e, EARTH_DARK = 0x95704a, BRINE = 0x86d4e0, BRINE_DEEP = 0x5fb8cc;
const SALT = 0xf7f9fb, SALT_SHADE = 0xdfe6ee, STRAW = 0xe2c27a, THATCH = 0xcaa45a, THATCH_DARK = 0xa8843e;
const BAMBOO = 0x9bb85a, WOOD = 0x8a5a36, RATTAN = 0xb98a4a, SKIN = 0xf0c49c, PANTS = 0x3a4a6a;

export const CAPS = {
  panBrine: 900, panSalt: 900, saltPile: 600, saltShed: 60, saltBasket: 300, saltRake: 120, saltRaker: 160, saltCarrier: 80,
};

function person(shirt, extra) {
  return [
    ...[-1, 1].flatMap((s) => [
      part(box(0.08, 0.04, 0.15), 0x5a3a26, { x: s * 0.085, y: 0.02, z: 0.03 }),
      limb([s * 0.085, 0.04, 0], [s * 0.085, 0.42, 0], 0.05, 0.056, PANTS),
    ]),
    part(ball(0.13, 1.04, 0.78, 0.88, 0), PANTS, { y: 0.43 }),
    part(cyl(0.118, 0.135, 0.34, 8).scale(1, 1, 0.85), shirt, { y: 0.6 }),
    part(ball(0.106, 0.96, 1.06, 0.96, 0), SKIN, { y: 0.86 }),
    part(cone(0.28, 0.17, 12), STRAW, { y: 1.01 }),
    part(cyl(0.282, 0.282, 0.016, 12), RATTAN, { y: 0.925 }),
    ...extra,
  ];
}

export function saltModels() {
  // ô ruộng: đáy đất, bờ bốn phía, mặt nước chạt hoặc lớp muối có vệt cào
  const rim = [
    ...[-1, 1].map((s) => part(box(PAN + GAP, 0.16, GAP / 2), EARTH, { z: s * (PAN / 2 + GAP / 4), y: 0.08 })),
    ...[-1, 1].map((s) => part(box(GAP / 2, 0.16, PAN), EARTH, { x: s * (PAN / 2 + GAP / 4), y: 0.08 })),
    part(box(PAN, 0.04, PAN), EARTH_DARK, { y: 0.02 }),
  ];
  const panBrine = merge([
    ...rim,
    part(box(PAN, 0.03, PAN), BRINE_DEEP, { y: 0.05 }),
    part(box(PAN * 0.7, 0.012, PAN * 0.7), BRINE, { y: 0.07 }),
  ]);
  const panSalt = merge([
    ...rim,
    part(box(PAN, 0.05, PAN), SALT_SHADE, { y: 0.06 }),
    ...Array.from({ length: 6 }, (_, i) => part(box(PAN * 0.92, 0.03, 0.18), SALT, { y: 0.095, z: -PAN / 2 + 0.36 + i * 0.5 })),
    ...[[-0.7, 0.4], [0.9, -0.6], [0.2, 0.9]].map(([x, z]) => part(cone(0.22, 0.2, 8), SALT, { x, z, y: 0.17 })),
  ]);
  const saltPile = merge([
    part(cone(0.62, 0.78, 10), SALT, { y: 0.39 }),
    part(cone(0.66, 0.12, 10), SALT_SHADE, { y: 0.06 }),
    part(cone(0.2, 0.22, 8), 0xffffff, { y: 0.72 }),
  ]);
  // lán tranh: bốn cột tre, mái rạ dốc, bao muối và thúng bên trong
  const shed = [
    ...[[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]].map(([x, z]) => limb([x, 0, z], [x, 1.55, z], 0.05, 0.045, BAMBOO)),
    part(cone(1.75, 0.9, 4), THATCH, { y: 1.95, ry: Math.PI / 4 }),
    part(cone(1.8, 0.12, 4), THATCH_DARK, { y: 1.52, ry: Math.PI / 4 }),
    ...[[-0.5, -0.3], [-0.05, -0.35], [0.4, -0.3], [-0.3, 0.2], [0.2, 0.25]].map(([x, z], i) =>
      part(ball(0.26, 1, 1.25, 0.85, 1), i % 2 ? 0xf2ead8 : 0xe8dcc0, { x, z, y: 0.3 })),
    part(cyl(0.3, 0.22, 0.2, 10), RATTAN, { x: 0.7, z: 0.45, y: 0.1 }),
    part(cone(0.26, 0.14, 8), SALT, { x: 0.7, z: 0.45, y: 0.25 }),
  ];
  const basket = merge([
    part(cyl(0.26, 0.19, 0.22, 10), RATTAN, { y: 0.11 }),
    part(cyl(0.27, 0.27, 0.03, 10), 0x9a6e36, { y: 0.22 }),
    part(cone(0.24, 0.16, 8), SALT, { y: 0.3 }),
  ]);
  const rakeHead = (x, y, z, ry = 0) => [
    part(box(0.62, 0.06, 0.05), WOOD, { x, y, z, ry }),
    ...[-0.25, -0.08, 0.08, 0.25].map((d) => part(box(0.03, 0.08, 0.03), WOOD, { x: x + Math.cos(ry) * d, y: y - 0.06, z: z - Math.sin(ry) * d })),
  ];
  const rake = merge([
    limb([0, 0.06, -0.9], [0, 0.06, 0.9], 0.02, 0.02, 0xc8a070),
    ...rakeHead(0, 0.08, 0.95),
    part(box(0.3, 0.12, 0.2), WOOD, { x: 0.5, y: 0.06 }),
  ]);
  // diêm dân cào muối: nghiêng người, hai tay đẩy cào dài
  const raker = merge(person(0xf4f4f0, [
    ...[-1, 1].map((s) => limb([s * 0.12, 0.72, 0.02], [s * 0.08, 0.6, 0.32], 0.04, 0.032, SKIN)),
    limb([0, 0.68, 0.2], [0, 0.06, 1.45], 0.02, 0.02, 0xc8a070),
    ...rakeHead(0, 0.07, 1.5),
  ]));
  // người gánh muối: đòn gánh tre trên vai, hai thúng muối trắng
  const carrierParts = person(0x6aa0d8, [
    ...[-1, 1].map((s) => limb([s * 0.12, 0.73, 0], [s * 0.24, 0.78, 0.04], 0.04, 0.03, SKIN)),
    limb([-0.6, 0.76, 0], [0, 0.8, 0], 0.024, 0.03, BAMBOO),
    limb([0, 0.8, 0], [0.6, 0.76, 0], 0.03, 0.024, BAMBOO),
  ]);
  for (const s of [-1, 1]) {
    const bx = s * 0.56;
    for (const [dx, dz] of [[-0.13, -0.1], [0.13, -0.1], [0, 0.15]]) carrierParts.push(limb([bx, 0.76, 0], [bx + dx, 0.32, dz], 0.01, 0.01, RATTAN));
    carrierParts.push(part(cyl(0.2, 0.15, 0.16, 9), RATTAN, { x: bx, y: 0.3 }), part(cone(0.19, 0.15, 8), SALT, { x: bx, y: 0.45 }));
  }
  return { panBrine, panSalt, saltPile, saltShed: merge(shed), saltBasket: basket, saltRake: rake, saltRaker: raker, saltCarrier: merge(carrierParts) };
}

// Hướng ra biển gần nhất từ (x, z): góc và khoảng cách, hoặc null nếu biển xa hơn maxD.
export function seaward(x, z, land = LAND, maxD = 30) {
  for (let d = 4; d <= maxD; d += 2) {
    let sx = 0, sz = 0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      if (land.heightAt(x + Math.sin(a) * d, z + Math.cos(a) * d) < SEA) [sx, sz] = [sx + Math.sin(a), sz + Math.cos(a)];
    }
    // các hướng chạm biển ở cùng khoảng cách: lấy hướng trung bình
    if (sx || sz) return { yaw: Math.atan2(sx, sz), d };
  }
  return null;
}

// Độ dời của người đi qua lại trên bờ ruộng theo thời gian: [offset, hướng (+1/-1)].
export function walkOffset(time, phase, amp, speed) {
  const t = time * speed + phase;
  return [Math.sin(t) * amp, Math.cos(t) >= 0 ? 1 : -1];
}

// Bãi làm muối của một làng nghề muối: dò từ làng ra bờ biển, lấy dải đất thấp phẳng gần làng nhất.
const saltSites = new WeakMap();
function saltAnchor(c, land, bad) {
  if (saltSites.has(c)) return saltSites.get(c);
  let found = null;
  for (let d = 12; d <= MAX_VILLAGE && !found; d += 4) {
    for (let k = 0; k < 24 && !found; k++) {
      const a = (k / 24) * TAU, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d;
      const h = land.heightAt(x, z);
      if (h < MIN_H || h > MAX_H || bad(x, z, 4)) continue;
      const sea = seaward(x, z, land);
      if (!sea) continue;
      // dải ruộng trải vào đất liền: các điểm mẫu phải thấp, phẳng, khô
      const vx = -Math.sin(sea.yaw), vz = -Math.cos(sea.yaw), ux = vz, uz = -vx;
      let lo = Infinity, hi = -Infinity, ok = true;
      for (const u of [-6, 0, 6]) for (const v of [1.5, 5, 9]) {
        const px = x + ux * u + vx * v, pz = z + uz * u + vz * v, ph = land.heightAt(px, pz);
        if (ph < MIN_H - 0.05 || bad(px, pz, 1)) ok = false;
        lo = Math.min(lo, ph);
        hi = Math.max(hi, ph);
      }
      if (ok && hi - lo < PAN_RELIEF * 2) found = { x, z, sea };
    }
  }
  saltSites.set(c, found);
  return found;
}

export function planSaltCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const clearings = ctx.clearings ?? [], sites = ctx.sites ?? [];
  const bad = (x, z, r) => {
    const m = land.masksAt(x, z);
    if (m.forest > 0.35 || m.cold > 0.3 || (m.road ?? 0) > 0.08 || m.river > 0.05) return true;
    if (clearings.some((c) => Math.hypot(c.x - x, c.z - z) < (c.r ?? 0) + 8 + r || inField(c, x, z, r))) return true;
    return sites.some((s) => Math.hypot(s.wx - x, s.wz - z) < (s.radius ?? 0) + r);
  };
  let rnd, ax, az, sea;
  // Làng đã qua quy hoạch: mỗi làng nghề muối đúng một bãi, ở dải bờ phẳng gần làng nhất về phía biển
  const planned = clearings.filter((c) => c.roles && isVillage(c) && hasRole(c, 'salt'));
  if (planned.length) {
    const x0 = cx * CELL, z0 = cz * CELL;
    const site = planned.map((c) => saltAnchor(c, land, bad)).find((s) => s && s.x >= x0 && s.x < x0 + CELL && s.z >= z0 && s.z < z0 + CELL);
    if (!site) return [];
    ({ x: ax, z: az, sea } = site);
    rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x5a17f1e1);
  } else {
    rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x5a17f1e1);
    if (rnd() >= 0.45) return [];
    ax = (cx + 0.2 + rnd() * 0.6) * CELL;
    az = (cz + 0.2 + rnd() * 0.6) * CELL;
    const h0 = land.heightAt(ax, az);
    if (h0 < MIN_H || h0 > MAX_H) return [];
    sea = seaward(ax, az, land);
    if (!sea) return [];
    // Chỉ dựng ruộng muối ở bờ biển phía biển của làng nghề 'salt'
    const saltVillages = clearings.filter((c) => isVillage(c) && hasRole(c, 'salt'));
    const nearSalt = saltVillages.find((c) => {
      const d = Math.hypot(ax - c.x, az - c.z);
      if (d > MAX_VILLAGE) return false;
      return (ax - c.x) * Math.sin(sea.yaw) + (az - c.z) * Math.cos(sea.yaw) > 0;
    });
    if (!nearSalt) return [];
  }

  if (bad(ax, az, 4)) return [];

  // trục v hướng vào đất liền (ngược phía biển), trục u chạy dọc bờ
  const vy = sea.yaw + Math.PI;
  const vx = Math.sin(vy), vz = Math.cos(vy), ux = vz, uz = -vx;
  const at = (u, v) => [ax + ux * u + vx * v, az + uz * u + vz * v];
  const cols = 4 + Math.floor(rnd() * 3), rows = 3 + Math.floor(rnd() * 2);
  const items = [];
  const yaw = vy;
  const ground = (x, z, r) => {
    let lo = Infinity, hi = -Infinity;
    for (const [dx, dz] of [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r], [0, r], [r, 0], [0, -r], [-r, 0]]) {
      const h = land.heightAt(x + dx, z + dz);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    return { lo, hi };
  };

  const pans = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const u = (i - (cols - 1) / 2) * STEP, v = 1.5 + j * STEP;
      const [x, z] = at(u, v);
      const g = ground(x, z, STEP / 2);
      if (g.lo < MIN_H - 0.05 || g.hi - g.lo > PAN_RELIEF || bad(x, z, STEP / 2)) continue;
      const salty = (i + j * 2 + (rnd() < 0.3 ? 1 : 0)) % 3 !== 0;
      const it = { type: salty ? 'panSalt' : 'panBrine', x, y: g.hi + 0.01, z, yaw, u, v };
      items.push(it);
      pans.push(it);
    }
  }
  if (pans.length < MIN_PANS) return [];

  // đống muối dọc bờ phía đất liền, lán ở góc, thúng và cào bên cạnh
  const backV = 1.5 + rows * STEP - GAP / 2 + 0.9;
  const lift = (x, z) => land.heightAt(x, z);
  const free = (x, z, r) => !bad(x, z, r) && land.heightAt(x, z) > MIN_H;
  for (let i = 0; i < cols * 2; i++) {
    if (rnd() < 0.25) continue;
    const u = (i - cols + 0.5) * (STEP / 2);
    const [x, z] = at(u, backV);
    if (!free(x, z, 0.7)) continue;
    items.push({ type: 'saltPile', x, y: lift(x, z) - 0.02, z, yaw: rnd() * TAU, s: 0.8 + rnd() * 0.45 });
  }
  const shedU = ((cols - 1) / 2) * STEP + 3.2;
  {
    const [x, z] = at(rnd() < 0.5 ? shedU : -shedU, backV - 1.2);
    const g = ground(x, z, 1.8);
    if (free(x, z, 2) && g.hi - g.lo < 0.8) {
      items.push({ type: 'saltShed', x, y: g.lo, z, yaw });
      for (let k = 0; k < 3; k++) {
        const [bx, bz] = [x + Math.sin(yaw + k) * 2.3, z + Math.cos(yaw + k) * 2.3];
        if (free(bx, bz, 0.3)) items.push({ type: 'saltBasket', x: bx, y: lift(bx, bz), z: bz, yaw: rnd() * TAU });
      }
      const [rx, rz] = at((rnd() < 0.5 ? 1 : -1) * ((cols - 1) / 2) * STEP, backV + 1.6);
      if (free(rx, rz, 1)) items.push({ type: 'saltRake', x: rx, y: lift(rx, rz) + 0.02, z: rz, yaw: yaw + 0.3 });
    }
  }
  // diêm dân cào muối trên ô muối, người gánh đi dọc bờ giữa hai hàng ô
  const saltPans = pans.filter((p) => p.type === 'panSalt');
  for (let k = 0; k < Math.min(saltPans.length, 1 + Math.floor(rnd() * 3)); k++) {
    const p = saltPans[Math.floor(rnd() * saltPans.length)];
    if (items.some((it) => it.type === 'saltRaker' && it.x === p.x && it.z === p.z)) continue;
    items.push({ type: 'saltRaker', x: p.x, y: p.y + 0.1, z: p.z, yaw: yaw + Math.PI / 2 });
  }
  const dikeV = 1.5 + STEP / 2 + STEP * Math.floor(rnd() * (rows - 1));
  const [kx, kz] = at(0, dikeV);
  if (land.heightAt(kx, kz) > MIN_H) {
    items.push({ type: 'saltCarrier', x: kx, y: Math.max(...pans.map((p) => p.y)) + 0.16, z: kz, yaw: yaw + Math.PI / 2 });
  }
  for (const it of items) {
    delete it.u;
    delete it.v;
  }
  return items;
}

export class SaltFields extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({
      name: 'SaltFields', geos: saltModels(), blend, caps: CAPS, cell: CELL, range: 110, fade: 80,
      anim: { saltCarrier: {}, saltRaker: {} },
    });
    this.ctx = settlements;
  }

  plan(cx, cz) {
    return planSaltCell(cx, cz, this.ctx);
  }

  // (x, z) có nằm trong một ô ruộng hay trên bờ ruộng không: cỏ không mọc ở đó
  panAt(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    this.pans ??= new Map();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${cx + dx},${cz + dz}`;
        if (!this.pans.has(key)) this.pans.set(key, this.plan(cx + dx, cz + dz).filter((it) => it.type.startsWith('pan')));
        for (const p of this.pans.get(key)) {
          const ex = x - p.x, ez = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
          if (Math.abs(ex * c - ez * s) < STEP / 2 + 0.1 && Math.abs(ex * s + ez * c) < STEP / 2 + 0.1) return true;
        }
      }
    }
    return false;
  }

  // người gánh và người cào đi qua lại dọc hướng mặt, quay đầu ở hai đầu đường
  animate(time) {
    const m = this._m, q = this._q, e = this._e, v = this._v, sc = this._s;
    for (const type in WALK) {
      const mesh = this.meshes[type], parts = this.live[type];
      if (!mesh || !parts?.length) continue;
      const { amp, speed } = WALK[type];
      let i = 0;
      for (const p of parts) {
        for (let k = 0; k < p.length; k += 5, i++) {
          const [px, py, pz, yaw, s] = [p[k], p[k + 1], p[k + 2], p[k + 3], p[k + 4]];
          const [off, dir] = walkOffset(time, px * 0.37 + pz * 0.61, amp, speed);
          const bob = type === 'saltCarrier' ? Math.abs(Math.sin(time * 6 + px)) * 0.04 : 0;
          const face = yaw + (dir > 0 ? 0 : Math.PI);
          // đi theo trục +z cục bộ (đòn gánh nằm ngang vuông góc đường đi)
          const fx = Math.sin(yaw), fz = Math.cos(yaw);
          m.compose(v.set(px + fx * off, py + bob, pz + fz * off), q.setFromEuler(e.set(0, face, 0)), sc.set(s, s, s));
          m.toArray(mesh.instanceMatrix.array, i * 16);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
