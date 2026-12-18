// Vườn Nhật bên làng (日本庭園): ao nước xanh viền đá có lá súng, đàn cá koi đỏ trắng vàng bơi vòng quanh ao, cầu cong
// taikobashi đỏ son bắc ngang, bãi sỏi trắng cào thành vân sóng với ba tảng đá, đèn đá yukimi chân cong, cây tùng
// tỉa tán mây niwaki, cây phong đỏ momiji, chậu đá tsukubai có ống tre nhỏ nước, trà thất mái lá có hiên gỗ, và một
// người đứng trên cầu cho cá ăn.
import * as THREE from 'three';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt };
export const RING = 38; // tâm vườn cách tâm làng
export const SIZE = 9; // bán kính khu vườn

export const CAPS = {
  gardenPond: 120, koi: 900, taikoBridge: 120, yukimi: 240, gravelBed: 120, gardenRock: 600, niwaki: 360,
  momiji: 240, tsukubai: 120, teahouse: 120, feeder: 120,
};

const RED = 0xd8402a, STONE = 0xa6a298, STONE_DARK = 0x7c786e, WATER = 0x3a9ab8, GRAVEL = 0xe6e2d6;
const WOOD = 0x8a6440, THATCH = 0xb09460, PLASTER = 0xefe6d2, PINE = [0x2e6a3a, 0x37783f, 0x295e34];
const MAPLE = [0xd8402a, 0xe86a2a, 0xc0302a, 0xf09030];

function pond() {
  const p = [part(cyl(1, 1, 0.3, 28).scale(5.2, 1, 2.7), WATER, { y: -0.1 }),
    part(cyl(1, 1, 0.03, 28).scale(4.3, 1, 2.1), 0x2a7a9a, { y: 0.06 })];
  const rnd = mulberry(311);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU, r = 1 + (rnd() - 0.5) * 0.06;
    p.push(part(ball(0.32 + rnd() * 0.25, 1.3, 0.55, 1, 0), i % 3 ? STONE : STONE_DARK, { x: Math.cos(a) * 5.3 * r, y: 0.08, z: Math.sin(a) * 2.8 * r, ry: rnd() * 3 }));
  }
  for (const [x, z] of [[-2.6, 1.0], [-3.1, 0.3], [2.8, -1.2], [3.4, -0.5], [2.2, 1.3]]) {
    p.push(part(cyl(0.32, 0.32, 0.02, 10), 0x4a9a3a, { x, y: 0.085, z }));
    if (x < 0) p.push(part(ball(0.09, 1, 0.6, 1, 0), 0xf4b0c8, { x: x + 0.05, y: 0.13, z }));
  }
  return merge(p);
}

// cá koi đặt lệch tâm 2,6 m, xoay quanh tâm ao bằng spinY
function koi() {
  const r = 1.9;
  const p = [
    part(ball(0.09, 1, 0.6, 2.6, 1), 0xf4f0ea, { x: r, y: 0.075 }),
    part(ball(0.07, 1.05, 0.55, 1.3, 1), 0xe8502a, { x: r, y: 0.1, z: -0.07 }),
    part(ball(0.05, 1.05, 0.5, 1.2, 0), 0xe8502a, { x: r + 0.02, y: 0.1, z: 0.1 }),
    part(cone(0.08, 0.16, 4).rotateX(Math.PI / 2).scale(1, 0.3, 1), 0xf4f0ea, { x: r, y: 0.075, z: 0.3 }),
  ];
  // spinY dương quay +x về phía -z, nên đầu cá hướng -z, đuôi ở +z
  return merge(p);
}

function bridge() {
  const p = [];
  const N = 12, L = 6.6, H = 1.0, W = 1.0;
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N;
    const x0 = -L / 2 + u0 * L, x1 = -L / 2 + u1 * L;
    const y0 = 0.15 + Math.sin(u0 * Math.PI) * H, y1 = 0.15 + Math.sin(u1 * Math.PI) * H;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const deck = box(len + 0.02, 0.08, W).rotateZ(Math.atan2(y1 - y0, x1 - x0));
    p.push(part(deck, WOOD, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }));
    for (const s of [-1, 1]) {
      const rail = box(len + 0.02, 0.06, 0.06).rotateZ(Math.atan2(y1 - y0, x1 - x0));
      p.push(part(rail, RED, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + 0.6, z: s * W / 2 }));
      if (i % 2 === 0) p.push(part(cyl(0.035, 0.035, 0.62, 6), RED, { x: x0, y: y0 + 0.31, z: s * W / 2 }));
    }
  }
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    p.push(part(cyl(0.05, 0.05, 0.8, 6), RED, { x: e * L / 2, y: 0.4, z: s * W / 2 }));
    p.push(part(ball(0.07, 1, 1.3, 1, 0), 0xe0b040, { x: e * L / 2, y: 0.85, z: s * W / 2 })); // giboshi
  }
  return merge(p);
}

function yukimi() {
  // đèn ngắm tuyết: ba chân cong, mái nón rộng
  const p = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    p.push(limb([Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [Math.cos(a) * 0.18, 0.5, Math.sin(a) * 0.18], 0.06, 0.05, STONE_DARK, {}, 5));
  }
  p.push(part(cyl(0.3, 0.26, 0.08, 6), STONE, { y: 0.54 }));
  p.push(part(cyl(0.18, 0.2, 0.26, 6), STONE, { y: 0.71 }));
  p.push(part(cyl(0.13, 0.13, 0.15, 6), 0xffe08a, { y: 0.72, glow: 1 }));
  p.push(part(cone(0.62, 0.26, 6), STONE, { y: 0.97 }));
  p.push(part(ball(0.07, 1, 1.2, 1, 0), STONE, { y: 1.15 }));
  return merge(p);
}

function gravelBed() {
  const p = [part(box(6, 0.06, 4), GRAVEL, { y: 0.03 })];
  for (let i = 0; i < 9; i++) p.push(part(box(5.8, 0.012, 0.05), 0xc8c4b6, { y: 0.065, z: -1.8 + i * 0.45 }));
  // vân sóng tròn quanh tảng đá
  for (const [x, z] of [[-1.6, 0.4], [1.8, -0.7]]) {
    for (const r of [0.65, 0.85]) p.push(part(new THREE.TorusGeometry(r, 0.03, 3, 20).rotateX(Math.PI / 2), 0xc8c4b6, { x, y: 0.065, z }));
  }
  return merge(p);
}

function rock() {
  return merge([part(ball(0.5, 1.2, 0.8, 1, 1), STONE_DARK, { y: 0.25 }), part(ball(0.3, 1, 0.3, 1, 0), 0x6a8a3a, { x: 0.1, y: 0.5, z: 0.1 })]);
}

function niwaki(rnd) {
  // tùng tỉa tán mây: thân cong, cành ngang, các đám lá dẹt tròn
  const p = [limb([0, 0, 0], [0.4, 1.2, 0.1], 0.16, 0.12, 0x5a4434, {}, 6), limb([0.4, 1.2, 0.1], [-0.1, 2.2, 0], 0.12, 0.08, 0x5a4434, {}, 6)];
  const pads = [[-0.1, 2.5, 0, 0.75], [0.9, 1.6, 0.3, 0.6], [-0.9, 1.9, -0.2, 0.55], [0.3, 1.1, -0.8, 0.45]];
  for (const [x, y, z, r] of pads) {
    p.push(limb([0.2, y - 0.3, 0], [x, y - 0.12, z], 0.05, 0.04, 0x5a4434, {}, 5));
    p.push(part(ball(r, 1.3, 0.45, 1.3, 1), PINE[Math.floor(rnd() * 3)], { x, y, z }));
  }
  return merge(p);
}

function momiji(rnd) {
  const p = [limb([0, 0, 0], [0.2, 1.6, 0], 0.13, 0.08, 0x6a4a3a, {}, 6)];
  for (let i = 0; i < 9; i++) {
    const a = rnd() * TAU, d = rnd() * 1.1;
    p.push(part(ball(0.6 + rnd() * 0.3, 1, 0.6, 1, 1), MAPLE[i % 4], { x: Math.cos(a) * d + 0.2, y: 1.9 + rnd() * 0.9, z: Math.sin(a) * d }));
  }
  return merge(p);
}

function tsukubai() {
  return merge([
    part(cyl(0.34, 0.4, 0.4, 10), STONE, { y: 0.2 }),
    part(cyl(0.2, 0.2, 0.03, 10), WATER, { y: 0.4 }),
    limb([0.9, 0.75, 0], [0.25, 0.55, 0], 0.045, 0.04, 0x9ab050, {}, 6),
    limb([0.9, 0, 0], [0.9, 0.8, 0], 0.05, 0.05, 0x9ab050, {}, 6),
    limb([0.24, 0.55, 0], [0.12, 0.42, 0], 0.012, 0.012, 0x9adcf0, {}, 4),
    part(cyl(0.03, 0.02, 0.25, 6).rotateZ(Math.PI / 2), WOOD, { x: 0, y: 0.42, z: 0.1 }),
  ]);
}

function teahouse() {
  const p = [
    part(box(3.2, 0.35, 2.6), WOOD, { y: 0.175 }),
    part(box(2.6, 1.6, 2.0), PLASTER, { y: 1.15 }),
    part(box(3.4, 0.1, 0.8), 0x9a7450, { y: 0.4, z: 1.5 }), // hiên engawa
  ];
  for (const x of [-1.3, -0.43, 0.43, 1.3]) p.push(part(box(0.08, 1.6, 0.08), WOOD, { x, y: 1.15, z: 1.02 }));
  for (const x of [-0.86, 0, 0.86]) {
    p.push(part(box(0.8, 1.2, 0.03), 0xf8f4e8, { x, y: 1.05, z: 1.02 })); // cửa giấy shoji
    for (let k = 1; k < 4; k++) p.push(part(box(0.8, 0.02, 0.04), WOOD, { x, y: 0.45 + k * 0.3, z: 1.03 }));
    p.push(part(box(0.02, 1.2, 0.04), WOOD, { x, y: 1.05, z: 1.03 }));
  }
  for (const s of [-1, 1]) {
    const slab = box(3.8, 0.28, 2.0).rotateX(s * 0.55);
    p.push(part(slab, THATCH, { y: 2.3, z: s * 0.78 }));
  }
  p.push(part(box(3.9, 0.22, 0.3), 0x5a4a3a, { y: 2.78 }));
  for (const s of [-1, 1]) for (const e of [-1, 1]) p.push(part(box(0.06, 0.4, 0.06), WOOD, { x: s * 1.6, y: 0.2, z: 1.5 + e * 0.3 }));
  return merge(p);
}

function feeder() {
  const SKIN = 0xf2cfa8;
  return merge([
    part(cone(0.24, 0.6, 10), 0x3a5a9a, { y: 0.3 }),
    part(cyl(0.12, 0.16, 0.34, 8), 0x3a5a9a, { y: 0.76 }),
    part(box(0.36, 0.06, 0.2), 0xe0b040, { y: 0.66 }), // thắt lưng obi
    part(ball(0.11, 1, 1.08, 1, 1), SKIN, { y: 1.04 }),
    part(ball(0.12, 1.05, 0.8, 1.05, 1), 0x2a1e1a, { y: 1.1, z: -0.03 }),
    part(ball(0.06, 1, 1, 1, 0), 0x2a1e1a, { y: 1.2, z: -0.1 }),
    limb([0.13, 0.88, 0], [0.12, 0.82, 0.28], 0.04, 0.03, 0x3a5a9a),
    limb([-0.13, 0.88, 0], [-0.04, 0.8, 0.24], 0.04, 0.03, 0x3a5a9a),
    part(cyl(0.06, 0.05, 0.06, 8), 0xc8a060, { x: -0.03, y: 0.8, z: 0.27 }), // bát thức ăn cho cá
  ]);
}

export function gardenModels() {
  const rnd = mulberry(4401);
  return {
    gardenPond: pond(), koi: koi(), taikoBridge: bridge(), yukimi: yukimi(), gravelBed: gravelBed(), gardenRock: rock(),
    niwaki: niwaki(rnd), momiji: momiji(rnd), tsukubai: tsukubai(), teahouse: teahouse(), feeder: feeder(),
  };
}

export function planGardenCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const out = [];
  for (const c of ctx.clearings ?? []) {
    if (!isVillage(c) || (c.kind ?? 'village') !== 'village' || !hasRole(c, 'garden')) continue;
    const footprint = SIZE + 2, distance = Math.max(RING, (c.r ?? 0) + footprint + 1);
    if (c.x < x0 - distance || c.x >= x0 + CELL + distance || c.z < z0 - distance || c.z >= z0 + CELL + distance) continue;
    const rnd = mulberry(Math.imul(Math.round(c.x), 83492791) ^ Math.imul(Math.round(c.z), 2971215073) ^ 0x6a7d);
    if (!c.roles && rnd() > 0.28) continue;
    const m0 = land.masksAt(c.x, c.z);
    if (m0.desert > 0.2 || m0.cold > 0.3) continue;
    // Thử hai bên phố trước, sau đó xê dịch dọc sườn để tránh ruộng.
    const side = (c.axis ?? 0) + Math.PI / 2;
    let site = null;
    for (const offset of [0, Math.PI, -0.35, 0.35, Math.PI - 0.35, Math.PI + 0.35, -0.7, 0.7, Math.PI - 0.7, Math.PI + 0.7]) {
      const a = side + offset;
      const gx = c.x + Math.cos(a) * distance, gz = c.z + Math.sin(a) * distance;
      if (ctx.clearings.some(v => Math.hypot(v.x - gx, v.z - gz) <= (v.r ?? 0) + footprint || inField(v, gx, gz, footprint))) continue;
      const h0 = land.heightAt(gx, gz), center = land.masksAt(gx, gz);
      let ok = h0 > 0.5 && !(center.river > 0.04 || center.road > 0.05 || ctx.avoid?.(gx, gz));
      for (let i = 0; ok && i < 12; i++) {
        const b = (i / 12) * TAU;
        for (const r of [3, 6, SIZE]) {
          const x = gx + Math.cos(b) * r, z = gz + Math.sin(b) * r;
          const m = land.masksAt(x, z);
          if (m.river > 0.04 || (m.road ?? 0) > 0.05 || Math.abs(land.heightAt(x, z) - h0) > 0.6 || ctx.avoid?.(x, z)) { ok = false; break; }
        }
      }
      if (ok && !(ctx.sites ?? []).some((s) => Math.hypot(s.wx - gx, s.wz - gz) < (s.radius ?? 0) + SIZE + 4)) {
        site = { x: gx, z: gz };
        break;
      }
    }
    // chỗ vườn chọn độc lập với ô; chỉ ô chứa tâm vườn mới đặt
    if (!site || site.x < x0 || site.x >= x0 + CELL || site.z < z0 || site.z >= z0 + CELL) continue;
    const yaw = Math.atan2(c.x - site.x, c.z - site.z) + Math.PI / 2; // trục dài ao song song với hướng nhìn ra làng
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const at = (u, v) => [site.x + ca * u + sa * v, site.z - sa * u + ca * v];
    const put = (type, u, v, dyaw = 0, extra = {}) => {
      const [x, z] = at(u, v);
      const it = { type, x, y: land.heightAt(x, z), z, yaw: yaw + dyaw, ...extra };
      out.push(it);
      return it;
    };
    const pondY = Math.max(...[[0, 0], [4, 0], [-4, 0], [2, 2], [-2, -2], [0, 2.4], [0, -2.4], [4.5, 1.5], [-4.5, -1.5]].map(([u, v]) => land.heightAt(...at(u, v)))) + 0.04;
    const pondIt = put('gardenPond', 0, 0);
    pondIt.y = pondY;
    for (let i = 0; i < 6; i++) {
      put('koi', 0, 0, 0, { y: pondY, s: 0.55 + rnd() * 0.55 });
      out[out.length - 1].yaw = rnd() * TAU;
    }
    put('taikoBridge', 0, 0, Math.PI / 2).y = pondY;
    put('feeder', 0.15, 0.25, Math.PI / 2).y = pondY + 1.19;
    put('yukimi', 4.6, 2.8, 0.4);
    put('yukimi', -4.2, -3.2, 2.2);
    put('gravelBed', -1.5, -7.0);
    put('gardenRock', -3.1, -6.6, 0.3, { s: 1.1 });
    put('gardenRock', 0.3, -7.7, 1.4, { s: 0.8 });
    put('gardenRock', -0.9, -6.4, 2.6, { s: 0.6 });
    put('niwaki', 6.2, -1.6, rnd() * TAU, { s: 1.1 });
    put('niwaki', -6.4, 1.4, rnd() * TAU);
    put('niwaki', 3.2, -5.4, rnd() * TAU, { s: 0.85 });
    put('momiji', -5.6, 4.4, rnd() * TAU, { s: 1.15 });
    put('momiji', 5.0, 5.2, rnd() * TAU);
    put('tsukubai', -6.2, -2.4, 0.8);
    put('teahouse', 3.6, -7.2, Math.PI);
  }
  return out;
}

export class Garden extends CellScatter {
  constructor(settlements = {}, avoid = null) {
    super({ name: 'Garden', geos: gardenModels(), caps: CAPS, cell: CELL, range: 200, fade: 150,
      anim: { koi: { spinY: 0.35 } } });
    this.ctx = { ...settlements, avoid };
  }

  plan(cx, cz) {
    return planGardenCell(cx, cz, this.ctx);
  }
}
