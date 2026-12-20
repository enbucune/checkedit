// Bãi chăn trâu thả diều: trên bãi cỏ phẳng ngoài rìa làng, vài con trâu đen bóng sừng cong cúi gặm cỏ, một con
// có em bé ngồi trên lưng thổi sáo, cò trắng đứng cạnh chân trâu; em bé khác đứng thả diều, dây diều dài vút lên
// trời, cánh diều đuôi dài đung đưa theo gió; đàn cò trắng bay lượn vòng trên bãi.
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { farmAt, heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt, farmAt };
const VILLAGE = [45, 160];
const MAX_SLOPE = 0.12;
export const KITE = [0, 15, 11]; // vị trí con diều so với tay em bé

export const CAPS = { buffalo: 200, buffaloRider: 60, egret: 300, kiteFlyer: 60, egretFlight: 200 };

const HIDE = 0x3a3a42, HIDE_LIGHT = 0x5a5a64, HORN = 0xd8d0b8, SKIN = 0xf0c49c, WHITE = 0xf8f8f4;

function buffaloParts(grazing) {
  const headY = grazing ? 0.35 : 0.95, headZ = grazing ? 1.35 : 1.25;
  return [
    part(ball(0.6, 1, 0.75, 1.5, 2), HIDE, { y: 1.0 }),
    part(ball(0.45, 1, 0.8, 0.9, 2), HIDE_LIGHT, { y: 1.12, z: 0.55 }),
    part(ball(0.5, 0.9, 0.45, 1.25, 2), 0x6a6a74, { y: 0.78 }), // bụng xám nhạt
    part(ball(0.32, 1.2, 0.5, 1, 2), HIDE_LIGHT, { y: 1.38, z: 0.45 }), // u vai
    ...[[-0.32, 0.6], [0.32, 0.6], [-0.32, -0.6], [0.32, -0.6]].flatMap(([x, z]) => [
      limb([x, 0.85, z], [x, 0.42, z + 0.04], 0.15, 0.1, HIDE, {}, 8),
      limb([x, 0.42, z + 0.04], [x, 0.06, z], 0.1, 0.08, HIDE, {}, 8),
      part(cyl(0.085, 0.1, 0.08, 8), 0x2a2622, { x, y: 0.04, z }), // móng
      part(ball(0.11, 1, 0.5, 1, 1), 0x8a7458, { x, y: 0.16, z }), // bùn bám chân
    ]),
    limb([0, 1.1, 0.85], [0, headY + 0.1, headZ - 0.2], 0.24, 0.2, HIDE),
    part(ball(0.26, 0.9, 0.85, 1.3, 2), HIDE_LIGHT, { y: headY, z: headZ }),
    part(ball(0.15, 1.1, 0.8, 0.8, 2), 0x6a6a70, { y: headY - 0.08, z: headZ + 0.28 }),
    // sừng cong lưỡi liềm
    ...[-1, 1].flatMap((s) => [
      limb([s * 0.18, headY + 0.15, headZ - 0.05], [s * 0.55, headY + 0.25, headZ - 0.2], 0.06, 0.045, HORN),
      limb([s * 0.55, headY + 0.25, headZ - 0.2], [s * 0.6, headY + 0.5, headZ - 0.45], 0.045, 0.015, HORN),
    ]),
    ...[-1, 1].map((s) => part(ball(0.09, 1.6, 0.5, 1, 1), HIDE, { x: s * 0.3, y: headY + 0.05, z: headZ - 0.12 })),
    // mắt to tròn kiểu anime: lòng trắng, con ngươi đen, chấm sáng
    ...[-1, 1].flatMap((s) => [
      part(ball(0.055, 1, 1, 0.6, 1), 0xf8f8f4, { x: s * 0.19, y: headY + 0.08, z: headZ + 0.12 }),
      part(ball(0.035, 1, 1, 0.6, 1), 0x141418, { x: s * 0.2, y: headY + 0.08, z: headZ + 0.145 }),
      part(ball(0.012, 1, 1, 1, 0), 0xffffff, { x: s * 0.19, y: headY + 0.1, z: headZ + 0.17 }),
    ]),
    ...[-1, 1].map((s) => part(ball(0.03, 1, 0.7, 0.6, 0), 0x1a1a1e, { x: s * 0.06, y: headY - 0.1, z: headZ + 0.4 })), // lỗ mũi
    limb([0, 1.05, -0.88], [0, 0.45, -1.0], 0.04, 0.03, HIDE),
    part(ball(0.06, 1, 1.6, 1, 0), 0x2a2a2a, { y: 0.4, z: -1.0 }),
  ];
}

function kid(shirt, extra) {
  return [
    part(cyl(0.09, 0.1, 0.26, 8), shirt, { y: 0.48 }),
    part(ball(0.09, 1, 1.05, 1, 0), SKIN, { y: 0.68 }),
    part(cone(0.22, 0.13, 12), 0xe8c880, { y: 0.8 }),
    ...extra,
  ];
}

export function pastureModels() {
  const buffalo = merge(buffaloParts(true));
  // em bé ngồi trên lưng trâu thổi sáo
  const rider = kid(0x4a8ad0, [
    ...[-1, 1].map((s) => limb([s * 0.06, 0.36, 0], [s * 0.3, 0.05, 0.08], 0.045, 0.04, 0x2a4a7a)),
    part(ball(0.1, 1, 0.7, 1, 0), 0x2a4a7a, { y: 0.36 }),
    ...[-1, 1].map((s) => limb([s * 0.1, 0.58, 0], [s * 0.04 + 0.06, 0.64, 0.18], 0.03, 0.025, SKIN)),
    limb([-0.05, 0.66, 0.12], [0.3, 0.6, 0.3], 0.012, 0.012, 0xc8a050),
  ]);
  const buffaloRider = merge([...buffaloParts(false), ...rider.map((g) => g.translate(0, 1.18, 0.05))]);
  // cò trắng đứng: chân dài, cổ cong chữ S, mỏ vàng
  const egret = merge([
    ...[-1, 1].map((s) => limb([s * 0.04, 0, 0], [s * 0.04, 0.38, 0], 0.012, 0.012, 0x2a2a2a)),
    part(ball(0.13, 0.8, 0.85, 1.5, 1), WHITE, { y: 0.5 }),
    limb([0, 0.55, 0.15], [0, 0.72, 0.12], 0.04, 0.035, WHITE),
    limb([0, 0.72, 0.12], [0, 0.82, 0.2], 0.035, 0.03, WHITE),
    part(ball(0.05, 1, 1, 1.3, 0), WHITE, { y: 0.84, z: 0.22 }),
    part(cone(0.018, 0.14, 4).rotateX(Math.PI / 2), 0xf0c030, { y: 0.83, z: 0.33 }),
    part(cone(0.06, 0.2, 4).rotateX(-Math.PI / 2 - 0.4), WHITE, { y: 0.48, z: -0.25 }),
  ]);
  // cò bay: thân thon, cánh dang rộng hơi cong, chân duỗi sau
  const egretFlight = merge([
    part(ball(0.12, 0.8, 0.7, 1.6, 1), WHITE, {}),
    ...[-1, 1].map((s) => part(box(0.75, 0.02, 0.28).translate(s * 0.4, 0, 0).rotateZ(s * 0.18), WHITE, {})),
    part(ball(0.05, 1, 1, 1.2, 0), WHITE, { y: 0.03, z: 0.28 }),
    part(cone(0.016, 0.12, 4).rotateX(Math.PI / 2), 0xf0c030, { y: 0.03, z: 0.38 }),
    limb([0, -0.02, -0.15], [0, -0.04, -0.5], 0.01, 0.01, 0x2a2a2a),
  ]);
  // em bé thả diều: dây diều căng lên trời, cánh diều hình thoi đỏ vàng có đuôi dài
  const [kx, ky, kz] = KITE;
  const tail = Array.from({ length: 7 }, (_, i) => part(box(0.12, 0.02, 0.22).rotateY(i * 0.3), i % 2 ? 0xf0d040 : 0xe04a3a, { x: kx + Math.sin(i * 0.9) * 0.25, y: ky - 0.7 - i * 0.32, z: kz - 0.3 - i * 0.12 }));
  const kiteFlyer = merge([
    ...kid(0xe86a5a, [
      ...[-1, 1].map((s) => limb([s * 0.06, 0, 0], [s * 0.06, 0.35, 0], 0.04, 0.045, 0x3a5a8a)),
      part(ball(0.1, 1, 0.8, 0.9, 0), 0x3a5a8a, { y: 0.36 }),
      limb([0.08, 0.58, 0], [0.1, 0.8, 0.2], 0.03, 0.025, SKIN),
      limb([-0.08, 0.58, 0], [-0.14, 0.45, 0.12], 0.03, 0.025, SKIN),
    ]),
    limb([0.1, 0.82, 0.22], [kx, ky - 0.4, kz], 0.008, 0.008, 0xf4f4f4, {}, 3),
    part(new THREE.OctahedronGeometry(0.7, 0).scale(0.75, 1, 0.06).rotateX(-0.5), 0xe04a3a, { x: kx, y: ky, z: kz }),
    part(new THREE.OctahedronGeometry(0.4, 0).scale(0.75, 1, 0.08).rotateX(-0.5), 0xf0d040, { x: kx, y: ky, z: kz + 0.02 }),
    ...tail,
  ]);
  return { buffalo, buffaloRider, egret, kiteFlyer, egretFlight };
}

// Bãi cỏ trống: không rừng, không ruộng, không đường, không sông, không sa mạc/lạnh, đủ phẳng
export function meadowOk(x, z, land = LAND) {
  const m = land.masksAt(x, z);
  if (m.forest > 0.2 || m.desert > 0.15 || m.cold > 0.4 || (m.road ?? 0) > 0.05 || m.river > 0.03 || (m.red ?? 0) > 0.5) return false;
  if ((land.farmAt?.(x, z, m) ?? 0) > 0.08) return false;
  const h = land.heightAt(x, z);
  if (h < 0.5) return false;
  return Math.abs(land.heightAt(x + 3, z) - h) / 3 < MAX_SLOPE && Math.abs(land.heightAt(x, z + 3) - h) / 3 < MAX_SLOPE;
}

export function planPastureCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x7a57e11);
  if (rnd() >= 0.22) return [];
  const ax = (cx + 0.25 + rnd() * 0.5) * CELL, az = (cz + 0.25 + rnd() * 0.5) * CELL;
  const clearings = ctx.clearings ?? [];
  // Chỉ dựng bãi chăn trâu ở làng nghề 'herding' hoặc 'rice'
  const pastureVillages = clearings.filter((c) => isVillage(c) && (hasRole(c, 'herding') || hasRole(c, 'rice')));
  const near = pastureVillages.reduce((m, c) => Math.min(m, Math.hypot(c.x - ax, c.z - az)), Infinity);
  if (near < VILLAGE[0] || near > VILLAGE[1]) return [];
  if (clearings.some((c) => Math.hypot(c.x - ax, c.z - az) < Math.max(VILLAGE[0], c.r ?? 0) || inField(c, ax, az, 2))) return [];
  if ((ctx.sites ?? []).some((s) => Math.hypot(s.wx - ax, s.wz - az) < (s.radius ?? 0) + 20)) return [];
  if (ctx.avoid?.(ax, az) || !meadowOk(ax, az, land)) return [];

  const items = [], taken = [];
  const put = (type, x, z, r, extra = {}) => {
    if (!meadowOk(x, z, land) || ctx.avoid?.(x, z)) return null;
    if (clearings.some((c) => Math.hypot(c.x - x, c.z - z) < Math.max(VILLAGE[0], (c.r ?? 0) + r) || inField(c, x, z, r))) return null;
    if (taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + r)) return null;
    taken.push([x, z, r]);
    const it = { type, x, y: land.heightAt(x, z) - 0.04, z, yaw: rnd() * TAU, ...extra };
    items.push(it);
    return it;
  };
  const herd = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < herd; i++) {
    const a = rnd() * TAU, d = 2 + rnd() * 7;
    const b = put(i === 0 ? 'buffaloRider' : 'buffalo', ax + Math.cos(a) * d, az + Math.sin(a) * d, 1.6);
    if (b && rnd() < 0.7) put('egret', b.x + Math.cos(a + 1.3) * 1.5, b.z + Math.sin(a + 1.3) * 1.5, 0.25);
  }
  if (!items.some((it) => it.type.startsWith('buffalo'))) return [];
  for (let i = 0; i < 3; i++) put('egret', ax + (rnd() - 0.5) * 16, az + (rnd() - 0.5) * 16, 0.25);
  if (rnd() < 0.65) {
    const a = rnd() * TAU;
    // diều bay theo hướng gió (+x) nên em bé quay mặt về phía diều
    put('kiteFlyer', ax + Math.cos(a) * 11, az + Math.sin(a) * 11, 0.6, { yaw: Math.PI / 2 + (rnd() - 0.5) * 0.4 });
  }
  if (rnd() < 0.6) {
    // đàn cò bay vòng trên bãi: mỗi con một góc pha trên cùng vòng tròn
    const y = land.heightAt(ax, az) + 7 + rnd() * 4;
    for (let k = 0; k < 4 + Math.floor(rnd() * 4); k++) items.push({ type: 'egretFlight', x: ax, y: y + (k % 3) * 0.6, z: az, yaw: (k / 6) * TAU * 0.35 });
  }
  return items;
}

// Vị trí cò bay trên vòng tròn quanh tâm bãi theo thời gian: [x, y, z, hướng bay]
export function circling(cx, cy, cz, phase, time, r = 9) {
  const a = time * 0.25 + phase;
  return [cx + Math.cos(a) * r, cy + Math.sin(time * 0.8 + phase * 3) * 0.4, cz + Math.sin(a) * r, -a]; // mẫu nhìn theo +z, đi theo tiếp tuyến (-sin a, cos a)
}

export class Pasture extends CellScatter {
  constructor(settlements = {}, blend = {}, avoid = null) {
    super({ name: 'Pasture', geos: pastureModels(), blend, caps: CAPS, cell: CELL, range: 150, fade: 110,
      anim: { kiteFlyer: {}, egretFlight: {}, buffalo: {}, buffaloRider: {} } });
    this.ctx = { ...settlements, avoid };
  }

  plan(cx, cz) {
    return planPastureCell(cx, cz, this.ctx);
  }

  animate(time) {
    const m = this._m, q = this._q, e = this._e, v = this._v, sc = this._s;
    for (const type of ['kiteFlyer', 'egretFlight', 'buffalo', 'buffaloRider']) {
      const mesh = this.meshes[type], parts = this.live[type];
      if (!mesh || !parts?.length) continue;
      let i = 0;
      for (const p of parts) {
        for (let k = 0; k < p.length; k += 5, i++) {
          const [px, py, pz, yaw] = [p[k], p[k + 1], p[k + 2], p[k + 3]];
          const ph = px * 0.37 + pz * 0.61;
          if (type === 'egretFlight') {
            const [x, y, z, dir] = circling(px, py, pz, yaw * 6, time);
            const flap = Math.sin(time * 4 + yaw * 20) * 0.12;
            m.compose(v.set(x, y, z), q.setFromEuler(e.set(flap * 0.3, dir, -0.25 + flap)), sc.setScalar(p[k + 4]));
          } else if (type === 'kiteFlyer') {
            // cả dây diều đung đưa quanh tay em bé
            m.compose(v.set(px, py, pz), q.setFromEuler(e.set(Math.sin(time * 0.7 + ph) * 0.05, yaw + Math.sin(time * 0.4 + ph) * 0.12, Math.sin(time * 0.9 + ph) * 0.08)), sc.setScalar(p[k + 4]));
          } else {
            // trâu đứng gặm cỏ, thỉnh thoảng nhích bước và quay đầu chậm
            const step = Math.sin(time * 0.05 + ph) * 0.6;
            m.compose(v.set(px + Math.sin(yaw) * step, py, pz + Math.cos(yaw) * step), q.setFromEuler(e.set(0, yaw + Math.sin(time * 0.03 + ph) * 0.4, 0)), sc.setScalar(p[k + 4]));
          }
          m.toArray(mesh.instanceMatrix.array, i * 16);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
