// Vườn ở rìa làng. Cây dùng lưới phẳng trong mặt bằng; nho và chè bám cao độ riêng của từng hàng.
import { part, merge } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { inField } from './settlements.js';
import { around, ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 32;
export const CAPS = {
  appleTree: 48, orangeTree: 48, peachTree: 48, ladder: 16, fruitBasket: 32,
  fencePost: 300, fenceRails: 300, vinePost: 144, grapeVine: 112,
  teaBush: 420, teaPicker: 32, beehive: 32, bee: 96,
};

const CROPS = [
  { type: 'appleTree', fruit: 0xef4543, leaf: 0x69ac4d, shape: 0.97 },
  { type: 'orangeTree', fruit: 0xff9934, leaf: 0x439958, shape: 1.04 },
  { type: 'peachTree', fruit: 0xff9daf, leaf: 0x86ba59, shape: 0.89 },
];
const WOOD = 0x926043, BAMBOO = 0xdba964;
const RAIL_HEIGHT = 0.39;

function fruitTree({ fruit, leaf, shape }) {
  const parts = [part(cyl(0.12, 0.19, 1.22, 7), WOOD, { y: 0.55 })];
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3, x = 0.47 * Math.cos(a), z = 0.47 * Math.sin(a);
    parts.push(limb([0, 0.74, 0], [x, 1.51, z], 0.095, 0.06, WOOD));
    parts.push(part(ball(0.73, 1, shape, 1), leaf, { x, y: 1.66, z }));
    for (const offset of [-0.65, 0.2, 0.92]) {
      const px = x + Math.cos(a + offset) * 0.65, pz = z + Math.sin(a + offset) * 0.65;
      parts.push(part(ball(0.125, 1, 1.04, 1, 0), fruit, { x: px, y: 1.54 + offset * 0.22, z: pz }));
    }
  }
  parts.push(part(ball(0.71, 1, shape * 0.79, 1), leaf, { x: -0.04, y: 2.15 }));
  return merge(parts);
}

// Giỏ tre loe miệng, có nan dọc và hai vành đan nổi.
function basket() {
  return merge([
    part(cyl(0.255, 0.18, 0.31, 10), BAMBOO, { y: 0.155 }),
    ...[0.11, 0.27].map(y => part(cyl(0.20 + y * 0.25, 0.20 + y * 0.25, 0.028, 10), 0x916640, { y })),
    ...around(10, a => limb([0.18 * Math.cos(a), 0, 0.18 * Math.sin(a)],
      [0.253 * Math.cos(a), 0.31, 0.253 * Math.sin(a)], 0.012, 0.012, 0xf0c888, {}, 4)),
  ]);
}

export function orchardModels() {
  const trees = Object.fromEntries(CROPS.map(crop => [crop.type, fruitTree(crop)]));
  const ladder = merge([
    ...[-0.23, 0.23].map(x => limb([x, -0.06, 0], [x * 0.8, 1.95, 0.63], 0.047, 0.038, WOOD)),
    ...[0.27, 0.59, 0.91, 1.23, 1.55, 1.87].map(y =>
      part(box(0.45 - y * 0.044, 0.055, 0.085), BAMBOO, { y, z: y * 0.32 })),
  ]);
  const fruitBasket = merge([basket(), ...around(5, a => part(ball(0.091, 1, 1, 1, 0), 0xffffff,
    { x: 0.14 * Math.cos(a), y: 0.315, z: 0.14 * Math.sin(a), tint: 1 }))]);
  const fencePost = part(cyl(0.071, 0.085, 0.82, 5), WOOD, { y: 0.32 });
  // Các nhịp dài hai đơn vị theo +X, hai đầu sẽ được ghép với cọc trên mặt đất.
  const fenceRails = merge([-0.14, 0.14].map(y => part(box(2, 0.079, 0.07), 0xc49869, { y })));
  const vinePost = part(box(0.105, 1.57, 0.105), WOOD, { y: 0.72 });
  const vine = [0.58, 1.22].map(y => part(box(2, 0.024, 0.024), 0x8795a2, { y }));
  vine.push(limb([-0.68, -0.02, 0], [-0.54, 0.74, 0.04], 0.056, 0.033, WOOD),
    limb([-0.54, 0.74, 0.04], [0.84, 1.2, 0], 0.036, 0.018, 0x699045));
  for (let i = 0; i < 5; i++) {
    const x = -0.82 + i * 0.41, y = 1.19 + 0.08 * Math.sin(i * 1.5);
    vine.push(part(ball(0.28, 1.12, 0.64, 0.85, 0), i % 2 ? 0x6ab442 : 0x42874a, { x, y }));
    if (i % 2 === 0) {
      const z = i === 2 ? -0.15 : 0.15;
      for (const [dx, dy] of [[-0.066, 0], [0.066, 0], [0, -0.095], [0, -0.19]]) {
        vine.push(part(ball(0.084, 1, 1.1, 1, 0), dy ? 0x7341a2 : 0x9851b3, { x: x + dx, y: y - 0.18 + dy, z }));
      }
    }
  }
  const teaBush = merge([
    part(ball(0.57, 1.42, 0.87, 0.92), 0x26724a, { y: 0.31 }),
    ...[-0.31, 0.26].map((x, i) => part(ball(0.44, 1.16, 0.72, 0.96),
      i ? 0x429653 : 0x36864c, { x, y: 0.48, z: 0.04 - i * 0.08 })),
    part(ball(0.14, 1.4, 0.45, 0.66, 0), 0x88bd54, { x: 0.23, y: 0.77 }),
  ]);
  const teaPicker = merge([
    ...[-0.085, 0.085].map(x => part(cyl(0.064, 0.057, 0.39, 5), 0x374858, { x, y: 0.18 })),
    part(cyl(0.133, 0.18, 0.4, 7), 0x508b94, { y: 0.51, rx: 0.12 }),
    limb([-0.13, 0.64, 0.02], [-0.17, 0.52, 0.24], 0.06, 0.043, 0xf2bd8c),
    limb([0.13, 0.65, 0.02], [0.12, 0.61, 0.30], 0.06, 0.043, 0xf2bd8c),
    part(ball(0.13, 0.93, 1.1, 0.96, 0), 0xf2bd8c, { y: 0.8, z: 0.055 }),
    part(cone(0.315, 0.21, 12), 0xf3ce82, { y: 0.98, z: 0.075, rx: 0.12 }),
    basket().scale(0.7, 0.96, 0.7).translate(0, 0.32, -0.18),
  ]);
  const beehive = merge([
    ...[-0.22, 0.22].map(x => part(box(0.10, 0.25, 0.57), WOOD, { x, y: 0.08 })),
    ...[0, 1, 2].map(i => part(box(0.67, 0.194, 0.55), [0xd39a57, 0xe5b971, 0xdca35d][i], { y: 0.28 + i * 0.21 })),
    part(box(0.78, 0.1, 0.65), 0xa96348, { y: 0.86 }),
    part(box(0.28, 0.043, 0.022), 0x563f38, { y: 0.22, z: 0.28 }),
    part(box(0.43, 0.045, 0.17), WOOD, { y: 0.18, z: 0.32 }),
  ]);
  const bee = merge([
    part(ball(0.071, 0.86, 0.85, 1.43), 0xffcb36),
    part(ball(0.069, 0.91, 0.89, 0.42), 0x634438, { z: -0.026 }),
    part(ball(0.048, 1, 1, 1, 0), 0x634438, { z: 0.078 }),
    ...[-1, 1].map(side => part(ball(0.054, 1.15, 0.27, 0.72, 0), 0xe5f9ff, { x: side * 0.045, y: 0.045 })),
  ]);
  return { ...trees, ladder, fruitBasket, fencePost, fenceRails, vinePost, grapeVine: merge(vine), teaBush, teaPicker, beehive, bee };
}

// grove: cùng công thức lùm cây ngoài rừng của vegetation.js
export const LAND = {
  heightAt, masksAt,
  grove: (x, z) => Math.sin(x * 0.087 + Math.sin(z * 0.031) * 3) * Math.sin(z * 0.073 + Math.sin(x * 0.043) * 3),
};
const MAX_GRADE = 0.34;
const sampleRing = around(8, a => [Math.cos(a), Math.sin(a)]);

export function planOrchardCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x0ac4ad ^ (ctx.seed ?? 0));
  const ox = (cx + 0.5) * CELL + (rnd() - 0.5) * 4, oz = (cz + 0.5) * CELL + (rnd() - 0.5) * 4;
  const nearby = (x, z, r) => Math.hypot(x - ox, z - oz) <= r + 38;
  const clearings = (ctx.clearings ?? []).filter(c => nearby(c.x, c.z, c.r ?? 0));
  const sites = (ctx.sites ?? []).filter(s => nearby(s.wx, s.wz, s.radius ?? 0));
  if (!clearings.length && !sites.length) return [];

  function uphillAngle(x, z, fallback) {
    const gx = land.heightAt(x + 0.5, z) - land.heightAt(x - 0.5, z);
    const gz = land.heightAt(x, z + 0.5) - land.heightAt(x, z - 0.5);
    return Math.hypot(gx, gz) > 0.008 ? Math.atan2(gz, gx) : fallback;
  }
  // Trục v hướng lên dốc, trục u chạy ngang sườn.
  const angle = uphillAngle(ox, oz, rnd() * TAU);
  const vx = Math.cos(angle), vz = Math.sin(angle), ux = vz, uz = -vx;
  const point = (u, v) => ({ x: ox + u * ux + v * vx, z: oz + u * uz + v * vz });
  const yaw = Math.atan2(vx, vz);

  function dry(x, z, h) {
    if (h < 0.5 || h > 34) return false;
    const m = land.masksAt(x, z);
    // tránh rừng và lùm cây của vegetation.js để cây rừng không mọc chen giữa hàng vườn
    return !(m.cold > 0.45 || m.desert > 0.35 || m.river > 0.15 || m.road > 0.2 || (m.forest ?? 0) > 0.3 || land.grove?.(x, z) > 0.18);
  }

  function ground({ x, z }, r) {
    if (clearings.some(c => Math.hypot(x - c.x, z - c.z) < (c.r ?? 0) + r || inField(c, x, z, r))
      || sites.some(s => Math.hypot(x - s.wx, z - s.wz) < (s.radius ?? 0) + r)) return null;
    const y = land.heightAt(x, z);
    if (!dry(x, z, y)) return null;
    for (const [dx, dz] of sampleRing) {
      const px = x + dx * r, pz = z + dz * r, h = land.heightAt(px, pz);
      if (Math.abs(h - y) > MAX_GRADE * r || !dry(px, pz, h)) return null;
    }
    return { x, y, z };
  }

  // Nhịp rào và giàn nho nằm dọc trục X của mẫu, nghiêng vừa đủ để nối hai chân cọc.
  function span(type, a, b, lift = 0) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    for (const t of [0.25, 0.5, 0.75]) {
      const foot = ground({ x: a.x + t * dx, z: a.z + t * dz }, 0.30);
      if (!foot || Math.abs(foot.y - (a.y + t * dy)) > 0.14) return null;
    }
    const s = Math.hypot(dx, dy, dz) / 2;
    return { type, x: a.x + dx / 2, y: a.y + dy / 2 + lift, z: a.z + dz / 2,
      yaw: Math.atan2(-dz, dx), rz: Math.atan2(dy, Math.hypot(dx, dz)), s, sy: 1 / s };
  }

  const items = [];
  function plantFruit() {
    const plot = [], first = Math.floor(rnd() * CROPS.length);
    for (let row = 0; row < 3; row++) {
      const crop = CROPS[(first + row) % CROPS.length], v = (row - 1) * 3.6;
      for (const u of [-8, -5, -2]) {
        const p = ground(point(u, v), 1.16);
        if (!p) return;
        plot.push({ type: crop.type, ...p, yaw: rnd() * TAU, s: 0.93 + rnd() * 0.1 });
      }
      if (row === 1) {
        const foot = ground(point(-5, v - 1.0), 0.26);
        if (!foot) return;
        plot.push({ type: 'ladder', ...foot, yaw });
      } else {
        const p = ground(point(-5 + 0.69, v + 0.35), 0.27);
        if (!p) return;
        plot.push({ type: 'fruitBasket', ...p, color: crop.fruit });
      }
    }
    // Đi một vòng quanh vườn, chừa nhịp giữa cạnh phải làm cổng vào.
    const posts = [];
    for (let i = 0; i < 4; i++) posts.push(point(-9.5 + i * 2.25, -5.3));
    for (let i = 0; i < 5; i++) posts.push(point(-0.5, -5.3 + i * 2.12));
    for (let i = 0; i < 4; i++) posts.push(point(-0.5 - i * 2.25, 5.3));
    for (let i = 0; i < 5; i++) posts.push(point(-9.5, 5.3 - i * 2.12));
    const feet = posts.map(p => ground(p, 0.23));
    if (feet.some(p => !p)) return;
    for (const [i, p] of feet.entries()) {
      plot.push({ type: 'fencePost', ...p });
      if (i === 6) continue;
      const rails = span('fenceRails', p, feet[(i + 1) % feet.length], RAIL_HEIGHT);
      if (!rails) return;
      plot.push(rails);
    }
    items.push(...plot);
  }
  plantFruit();

  const field = point(5.6, 0), fieldAngle = uphillAngle(field.x, field.z, angle);
  const nx = Math.cos(fieldAngle), nz = Math.sin(fieldAngle);
  const fieldPoint = (u, v) => ({ x: field.x + u * nz + v * nx, z: field.z - u * nx + v * nz });
  const grade = p => land.heightAt(p.x + nx * 0.5, p.z + nz * 0.5) - land.heightAt(p.x - nx * 0.5, p.z - nz * 0.5);

  // Mỗi hàng giữ cao độ ở giữa. Giải h(u,v) = h0 theo hướng lên dốc tại từng cọc/bụi,
  // bỏ hàng nếu đường đồng mức ra ngoài luống hoặc phải đi qua một đỉnh đồi.
  function contour(v, count, step, radius, tea) {
    const middle = fieldPoint(0, v), level = land.heightAt(middle.x, middle.z);
    if (tea && grade(middle) < 0.035) return null;
    const row = [];
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * step;
      let offset = 0, p = fieldPoint(u, v);
      for (let n = 0; n < 4; n++) {
        const error = land.heightAt(p.x, p.z) - level;
        if (Math.abs(error) <= 0.009) break;
        const slope = grade(p);
        if (slope < 0.008) return null;
        offset -= error / slope;
        if (Math.abs(offset) > 1.15) return null;
        p = fieldPoint(u, v + offset);
      }
      // Luống uốn quanh đồi vẫn phải nằm ngoài hàng rào vườn cây.
      if ((p.x - ox) * ux + (p.z - oz) * uz < radius + 0.3) return null;
      const foot = ground(p, radius);
      if (!foot || Math.abs(foot.y - level) > 0.02) return null;
      row.push(foot);
    }
    return row;
  }

  for (const v of [-5.2, -2.95]) {
    const row = contour(v, 5, 1.9, 0.3, false);
    if (!row) continue;
    const bays = row.slice(1).map((p, i) => span('grapeVine', row[i], p));
    if (bays.every(Boolean)) items.push(...row.map(p => ({ type: 'vinePost', ...p })), ...bays);
  }
  let previous = null;
  for (let i = 0; i < 4; i++) {
    const row = contour(i * 1.85, 7, 1.27, 0.74, true);
    if (!row) { previous = null; continue; }
    if (previous && row.some((p, j) => Math.hypot(p.x - previous[j].x, p.z - previous[j].z) < 1.55)) continue;
    for (const [j, p] of row.entries()) {
      const a = row[Math.max(0, j - 1)], b = row[Math.min(j + 1, row.length - 1)];
      items.push({ type: 'teaBush', ...p, yaw: Math.atan2(a.z - b.z, b.x - a.x), row: i });
    }
    if (previous && i % 2 === 1) {
      const j = i === 1 ? 1 : 5, a = row[j], b = previous[j];
      const aisle = ground({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, 0.31);
      if (aisle) items.push({ type: 'teaPicker', ...aisle, yaw: Math.atan2(a.x - b.x, a.z - b.z) });
    }
    previous = row;
  }
  if (!items.length) return items;
  for (const u of [-7.6, -6.2]) {
    const hive = ground(point(u, 6.65), 0.5);
    if (!hive) continue;
    items.push({ type: 'beehive', ...hive, yaw });
    const air = ground(point(u, 7.4), 0.65);
    if (!air) continue;
    for (let i = 0; i < 3; i++) {
      items.push({ type: 'bee', ...air, y: air.y + 0.66 + i * 0.16, yaw: i * TAU / 3 + rnd() * 0.5, s: 0.8 + rnd() * 0.22 });
    }
  }
  return items;
}

export class Orchard extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({
      name: 'Orchard', geos: orchardModels(), blend, swap: Object.fromEntries(Object.keys(CAPS).map(type => [type, type])),
      caps: CAPS, cell: CELL, fade: 48, range: 72, anim: { bee: {} },
    });
    this.ctx = settlements;
  }

  plan(cx, cz) {
    return planOrchardCell(cx, cz, this.ctx);
  }

  // CellScatter.update(camera) gọi animate cho cả các ô đã có trong cache.
  animate(time) {
    const bees = this.meshes.bee;
    if (!bees.count) return;
    let i = 0;
    for (const batch of this.live.bee) {
      for (let k = 0; k < batch.length; k += 5) {
        const scale = batch[k + 4], a = batch[k + 3] + time * (1.65 + scale * 0.65);
        this._v.set(batch[k] + 0.52 * Math.cos(a), batch[k + 1] + 0.11 * Math.sin(2 * a), batch[k + 2] + 0.4 * Math.sin(a));
        this._q.setFromEuler(this._e.set(0, Math.atan2(-0.52 * Math.sin(a), 0.4 * Math.cos(a)), 0));
        bees.setMatrixAt(i++, this._m.compose(this._v, this._q, this._s.setScalar(scale)));
      }
    }
    bees.instanceMatrix.needsUpdate = true;
  }
}
