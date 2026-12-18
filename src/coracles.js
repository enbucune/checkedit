// Thuyền thúng làng chài: trên bãi cát sát biển, thuyền thúng tròn đan tre trét hắc ín nằm ngửa và úp phơi, mái chèo,
// nong tre phơi cá trên giá; ngoài khơi gần bờ vài thuyền thúng bập bềnh xoay nhẹ, ngư dân đội nón ngồi chèo
// hoặc đứng quăng chài, hàng phao cam đánh dấu lưới nổi trên mặt nước.
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt };
const SEA = -0.35, DEEP = -0.9; // dưới SEA là biển, thuyền chỉ ra chỗ sâu hơn DEEP
const MAX_VILLAGE = 90;
const BEACH = [0.02, 1.6];
export const FLOAT = { coracleRower: 1, coracleCaster: 1, coracleSea: 1, netFloat: 1 };

export const CAPS = { coracleBeach: 300, coracleFlip: 200, coracleSea: 120, coracleRower: 120, coracleCaster: 80, oar: 200, fishTray: 240, netFloat: 600 };

const WEAVE = 0x9a6a3a, WEAVE_LIGHT = 0xb88a4e, TAR = 0x2e2a2a, RIM = 0x7a5230, BAMBOO = 0xa8b85a, SKIN = 0xf0c49c;
const STRAW = 0xe2c27a, PANTS = 0x3a4a6a, SHIRT = 0x5a8ac8, FLOAT_ORANGE = 0xff8a2a, FISH = 0xc8d4dc;

// thân thúng: nửa cầu dẹt đan tre, đáy trét hắc ín, vành tre dày, các vạch đan
// mặt trong của thân thúng: lật chiều tam giác để nhìn từ trong lòng thúng vẫn thấy nan đan
function inside(g) {
  const geo = (g.index ? g.toNonIndexed() : g.clone()).scale(0.97, 0.97, 0.97);
  const pos = geo.attributes.position.array;
  for (let i = 0; i < pos.length; i += 9) {
    for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
  }
  return geo;
}

function bowl(r = 0.95) {
  const hull = new THREE.SphereGeometry(r, 16, 6, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.48, 1).translate(0, r * 0.48, 0);
  const tar = new THREE.SphereGeometry(r * 1.01, 16, 3, 0, TAU, Math.PI * 0.78, Math.PI * 0.22).scale(1, 0.48, 1).translate(0, r * 0.48, 0);
  return [
    part(hull, WEAVE),
    part(inside(hull).translate(0, r * 0.015, 0), 0x7a5230),
    part(tar, TAR),
    part(new THREE.TorusGeometry(r, 0.05, 5, 18).rotateX(Math.PI / 2), RIM, { y: r * 0.48 }),
    // vòng nan ngang ôm mặt ngoài thân thúng
    ...[0.25, 0.5, 0.72].map((t) => {
      const ring = r * Math.sqrt(1 - t * t) + 0.012;
      return part(new THREE.TorusGeometry(ring, 0.018, 3, 18).rotateX(Math.PI / 2), WEAVE_LIGHT, { y: r * 0.48 * (1 - t) });
    }),
    part(box(r * 1.5, 0.05, 0.16), RIM, { y: r * 0.3 }), // tấm ngồi ngang
  ];
}

function fisher(pose) {
  const body = [
    part(cyl(0.12, 0.14, 0.34, 8).scale(1, 1, 0.85), SHIRT, { y: 0.6 }),
    part(ball(0.105, 0.96, 1.06, 0.96, 0), SKIN, { y: 0.86 }),
    part(cone(0.3, 0.17, 12), STRAW, { y: 1.01 }),
    part(cyl(0.3, 0.3, 0.016, 12), 0xb98a4a, { y: 0.925 }),
    part(ball(0.13, 1.04, 0.78, 0.88, 0), PANTS, { y: 0.43 }),
  ];
  if (pose === 'row') {
    // ngồi trên tấm ngang, hai tay cầm mái chèo dài thò xuống nước
    return [
      ...body,
      ...[-1, 1].map((s) => limb([s * 0.1, 0.42, 0], [s * 0.12, 0.3, 0.32], 0.05, 0.045, PANTS)),
      ...[-1, 1].map((s) => limb([s * 0.12, 0.72, 0], [0.3, 0.62, 0.22 + s * 0.06], 0.04, 0.032, SKIN)),
      limb([0.05, 0.9, 0.2], [0.9, -0.25, 0.3], 0.022, 0.022, RIM),
      part(box(0.05, 0.3, 0.14), RIM, { x: 0.92, y: -0.3, z: 0.3 }),
    ];
  }
  // đứng quăng chài: hai tay giơ cao, tấm chài xoè hình nón
  return [
    ...body.map((g) => g.translate(0, 0.25, 0)),
    ...[-1, 1].map((s) => limb([s * 0.085, 0.3, 0], [s * 0.085, 0.68, 0], 0.05, 0.056, PANTS)),
    ...[-1, 1].map((s) => limb([s * 0.12, 0.98, 0], [s * 0.3, 1.38, 0.25], 0.04, 0.032, SKIN)),
    part(new THREE.ConeGeometry(1.1, 0.7, 14, 1, true).rotateX(Math.PI), 0xd8d8c8, { y: 1.15, z: 0.9 }),
    ...Array.from({ length: 10 }, (_, i) => part(ball(0.03, 1, 1, 1, 0), 0x6a6a6a, { x: Math.cos((i * TAU) / 10) * 1.1, y: 0.8, z: 0.9 + Math.sin((i * TAU) / 10) * 1.1 })),
  ];
}

export function coracleModels() {
  const bowlParts = bowl();
  const coracleBeach = merge([...bowlParts.map((g) => g.clone()), part(box(0.5, 0.04, 0.5), 0x7a8a6a, { y: 0.3, z: 0.25 })]);
  // thúng úp phơi đáy: lật ngược, kê một bên lên khúc gỗ
  const coracleFlip = merge([
    ...bowl().map((g) => g.rotateX(Math.PI).translate(0, 0.48 + 0.05, 0).rotateZ(0.12).translate(0, 0.08, 0)),
    part(cyl(0.08, 0.08, 0.6, 6).rotateX(Math.PI / 2), RIM, { x: 0.8, y: 0.06 }),
  ]);
  const coracleSea = merge(bowl().map((g) => g.translate(0, -0.22, 0)));
  const coracleRower = merge([...bowl().map((g) => g.translate(0, -0.22, 0)), ...fisher('row').map((g) => g.translate(0, -0.08, 0))]);
  const coracleCaster = merge([...bowl().map((g) => g.translate(0, -0.22, 0)), ...fisher('cast').map((g) => g.translate(0, -0.08, -0.15))]);
  const oar = merge([limb([0, 0.03, -0.9], [0, 0.03, 0.6], 0.022, 0.022, RIM), part(box(0.16, 0.03, 0.42), RIM, { y: 0.03, z: 0.75 })]);
  // nong tre tròn trên giá chân chéo, cá phơi xếp vòng
  const fishTray = merge([
    ...[[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([x, z]) => limb([x, 0, z], [x * 0.7, 0.55, z * 0.7], 0.025, 0.025, BAMBOO)),
    part(cyl(0.72, 0.68, 0.06, 16), WEAVE_LIGHT, { y: 0.58 }),
    part(new THREE.TorusGeometry(0.72, 0.03, 4, 16).rotateX(Math.PI / 2), RIM, { y: 0.61 }),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i * TAU) / 12, d = i % 2 ? 0.45 : 0.25;
      return part(ball(0.11, 1, 0.25, 0.4, 0), FISH, { x: Math.cos(a) * d, y: 0.63, z: Math.sin(a) * d, ry: -a });
    }),
  ]);
  const netFloat = merge([part(ball(0.12, 1, 0.8, 1, 1), FLOAT_ORANGE, { y: 0.02 }), part(cyl(0.012, 0.012, 0.25, 4), 0x333333, { y: 0.15 })]);
  return { coracleBeach, coracleFlip, coracleSea, coracleRower, coracleCaster, oar, fishTray, netFloat };
}

// Hướng ra biển (trung bình các hướng chạm biển ở khoảng cách gần nhất), hoặc null.
export function seaward(x, z, land = LAND, maxD = 24) {
  for (let d = 3; d <= maxD; d += 1.5) {
    let sx = 0, sz = 0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      if (land.heightAt(x + Math.sin(a) * d, z + Math.cos(a) * d) < SEA) [sx, sz] = [sx + Math.sin(a), sz + Math.cos(a)];
    }
    if (sx || sz) return { yaw: Math.atan2(sx, sz), d };
  }
  return null;
}

// Bập bềnh của vật nổi: [nâng y, nghiêng x, nghiêng z, xoay thêm]
export function bob(time, phase) {
  return [
    Math.sin(time * 1.3 + phase) * 0.07,
    Math.sin(time * 1.1 + phase * 1.7) * 0.06,
    Math.cos(time * 0.9 + phase) * 0.05,
    Math.sin(time * 0.15 + phase) * 0.6,
  ];
}

export function planCoracleCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0xc0aac1e5);
  if (rnd() >= 0.4) return [];
  const ax = (cx + 0.2 + rnd() * 0.6) * CELL, az = (cz + 0.2 + rnd() * 0.6) * CELL;
  const h0 = land.heightAt(ax, az);
  if (h0 < BEACH[0] || h0 > BEACH[1]) return [];
  if (ctx.avoid?.(ax, az)) return [];
  const sea = seaward(ax, az, land);
  if (!sea) return [];
  const m0 = land.masksAt(ax, az);
  if (m0.forest > 0.4 || m0.cold > 0.3 || m0.river > 0.05 || (m0.road ?? 0) > 0.08) return [];
  const clearings = ctx.clearings ?? [];
  // Chỉ đặt thuyền thúng ở bờ biển gần làng nghề 'fishing'
  const fishingVillages = clearings.filter((c) => isVillage(c) && hasRole(c, 'fishing'));
  if (!fishingVillages.some((c) => Math.hypot(c.x - ax, c.z - az) <= MAX_VILLAGE)) return [];
  if (clearings.some((c) => Math.hypot(c.x - ax, c.z - az) < (c.r ?? 0) + 6 || inField(c, ax, az, 4))) return [];
  if ((ctx.sites ?? []).some((s) => Math.hypot(s.wx - ax, s.wz - az) < (s.radius ?? 0) + 6)) return [];

  // trục v ra biển, trục u dọc bờ
  const vx = Math.sin(sea.yaw), vz = Math.cos(sea.yaw), ux = vz, uz = -vx;
  const at = (u, v) => [ax + ux * u + vx * v, az + uz * u + vz * v];
  const items = [];
  const taken = [];
  const beachFree = (x, z, r) => {
    const h = land.heightAt(x, z);
    if (h < BEACH[0] || h > BEACH[1] + 0.6 || ctx.avoid?.(x, z)) return false;
    if (taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + r)) return false;
    taken.push([x, z, r]);
    return true;
  };

  // trên bãi: thúng ngửa, thúng úp, mái chèo, nong phơi cá
  const nBeach = 3 + Math.floor(rnd() * 4);
  for (let i = 0; i < nBeach; i++) {
    const [x, z] = at((i - nBeach / 2) * 2.6 + (rnd() - 0.5), (rnd() - 0.5) * 2.5);
    if (!beachFree(x, z, 1.05)) continue;
    const flip = rnd() < 0.35;
    items.push({ type: flip ? 'coracleFlip' : 'coracleBeach', x, y: land.heightAt(x, z) - 0.03, z, yaw: rnd() * TAU });
    if (!flip && rnd() < 0.7) {
      const [ox, oz] = [x + Math.cos(sea.yaw) * 1.6, z - Math.sin(sea.yaw) * 1.6];
      if (beachFree(ox, oz, 0.3)) items.push({ type: 'oar', x: ox, y: land.heightAt(ox, oz), z: oz, yaw: sea.yaw + (rnd() - 0.5) });
    }
  }
  for (let i = 0; i < 2 + Math.floor(rnd() * 4); i++) {
    const [x, z] = at((rnd() - 0.5) * 12, -3 - rnd() * 3);
    if (beachFree(x, z, 0.8)) items.push({ type: 'fishTray', x, y: land.heightAt(x, z) - 0.02, z, yaw: rnd() * TAU });
  }
  if (!items.some((it) => it.type.startsWith('coracle'))) return [];

  // ngoài biển: thuyền thúng có người chèo, người quăng chài, thúng không người neo, hàng phao
  const seaFree = (x, z, r) => land.heightAt(x, z) < DEEP && !taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + r) && taken.push([x, z, r]);
  const crews = ['coracleRower', 'coracleCaster', 'coracleRower', 'coracleSea'];
  for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) {
    const [x, z] = at((rnd() - 0.5) * 22, sea.d + 6 + rnd() * 16);
    if (!seaFree(x, z, 2.2)) continue;
    items.push({ type: crews[i % crews.length], x, y: 0, z, yaw: rnd() * TAU });
  }
  const fv = sea.d + 10 + rnd() * 10, fu = (rnd() - 0.5) * 10;
  for (let k = 0; k < 10; k++) {
    const [x, z] = at(fu + (k - 4.5) * 1.6, fv + Math.sin(k * 0.7) * 0.6);
    if (land.heightAt(x, z) < DEEP) items.push({ type: 'netFloat', x, y: 0, z, yaw: rnd() * TAU });
  }
  return items;
}

export class Coracles extends CellScatter {
  constructor(settlements = {}, blend = {}, avoid = null) {
    const anim = Object.fromEntries(Object.keys(FLOAT).map((t) => [t, {}]));
    super({ name: 'Coracles', geos: coracleModels(), blend, caps: CAPS, cell: CELL, range: 120, fade: 90, anim });
    this.ctx = { ...settlements, avoid };
  }

  plan(cx, cz) {
    return planCoracleCell(cx, cz, this.ctx);
  }

  // (x, z) có sát một vật trên bãi (thúng, nong cá) không: cỏ bụi không mọc đè lên
  clearAt(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    this.beach ??= new Map();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${cx + dx},${cz + dz}`;
        if (!this.beach.has(key)) this.beach.set(key, this.plan(cx + dx, cz + dz).filter((it) => !(it.type in FLOAT)));
        if (this.beach.get(key).some((it) => Math.hypot(it.x - x, it.z - z) < 1.6)) return true;
      }
    }
    return false;
  }

  // vật nổi bập bềnh và xoay chậm theo sóng
  animate(time) {
    const m = this._m, q = this._q, e = this._e, v = this._v, sc = this._s;
    for (const type in FLOAT) {
      const mesh = this.meshes[type], parts = this.live[type];
      if (!mesh || !parts?.length) continue;
      const amp = type === 'netFloat' ? 0.5 : 1;
      let i = 0;
      for (const p of parts) {
        for (let k = 0; k < p.length; k += 5, i++) {
          const [px, py, pz, yaw, s] = [p[k], p[k + 1], p[k + 2], p[k + 3], p[k + 4]];
          const [dy, rx, rz, turn] = bob(time, px * 0.37 + pz * 0.61);
          m.compose(v.set(px, py + dy * amp, pz), q.setFromEuler(e.set(rx * amp, yaw + turn * (type === 'coracleCaster' ? 0.2 : 1), rz * amp)), sc.set(s, s, s));
          m.toArray(mesh.instanceMatrix.array, i * 16);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
