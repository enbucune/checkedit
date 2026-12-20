import { sizeOf } from './worldScale.js';
import * as THREE from 'three';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { around, ball, box, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 36;
export const LAND = { heightAt, masksAt };
// Tầm nhìn 72 đơn vị phủ tối đa 5 × 5 ô. Mỗi sân còn 18 phiến, hai phiến có rễ bò qua.
export const CAPS = {
  paver: 450, crackedPaver: 400, column: 75, brokenColumn: 50, fallenColumn: 25,
  arch: 25, floweringVines: 25, statueHead: 25, stairs: 25, altar: 25,
  crystal: 25, wisp: 125, rubble: 175, roots: 50,
};

const STONE = 0xa9bbc0, LIGHT = 0xd8d6bb, SHADE = 0x7c919a, LICHEN = 0x88bb55;
const GOLD = 0xdab675, IVY = 0x4b985e, BARK = 0x876c58;
const ALTAR_TOP = 1.54;
const HALF_WIDTH = 8.6, HALF_DEPTH = 6.4;

function prism(outline, depth) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

function paving() {
  const slab = (outline, top, color) => part(prism(outline, 0.4).rotateX(-Math.PI / 2), color,
    { y: top - 0.4, tint: 0.75 });
  const paver = slab([[-0.77, -0.63], [-0.65, -0.77], [0.74, -0.77], [0.77, 0.53],
    [0.56, 0.77], [-0.74, 0.77]], 0.18, STONE);
  // Hai nửa dùng cùng đường gãy khúc. Nửa phải tụt xuống, rêu nằm sát mặt nửa trái.
  const crackedPaver = merge([
    slab([[-0.77, -0.62], [-0.61, -0.77], [0.2, -0.77], [-0.15, -0.06],
      [0.06, 0.2], [-0.21, 0.77], [-0.77, 0.72]], 0.18, LIGHT),
    slab([[0.26, -0.77], [0.77, -0.7], [0.77, 0.58], [0.55, 0.77], [-0.15, 0.77],
      [0.12, 0.19], [-0.09, -0.07]], 0.095, STONE),
    part(ball(1, 0.36, 0.046, 0.51, 0), LICHEN, { x: -0.41, y: 0.18, z: 0.14 }),
    part(ball(1, 0.19, 0.031, 0.25, 0), 0xadce68, { x: -0.55, y: 0.19, z: -0.34 }),
  ]);
  const roots = merge([
    limb([-0.79, 0.09, -0.49], [-0.36, 0.25, -0.28], 0.093, 0.075, BARK),
    limb([-0.36, 0.25, -0.28], [0.22, 0.22, -0.08], 0.075, 0.052, BARK),
    limb([0.22, 0.22, -0.08], [0.73, 0.18, 0.38], 0.052, 0.016, BARK),
    limb([-0.36, 0.25, -0.28], [-0.24, 0.21, 0.31], 0.052, 0.032, BARK),
    limb([-0.24, 0.21, 0.31], [-0.49, 0.18, 0.72], 0.032, 0.009, BARK),
  ]);
  const rubble = merge([
    part(box(0.61, 0.27, 0.34).rotateZ(0.11), SHADE, { y: 0.1 }),
    part(box(0.32, 0.17, 0.27), LIGHT, { x: 0.44, y: 0.06, z: 0.21, ry: -0.45 }),
    part(ball(0.18, 1.3, 0.64, 0.8, 0), STONE, { x: -0.26, y: 0.04, z: 0.37 }),
  ]);
  return { paver, crackedPaver, roots, rubble };
}

function columns() {
  const foot = part(box(1.15, 0.51, 1.15), SHADE, { y: 0.035 });
  const drum = part(cyl(0.38, 0.42, 1.16, 10), STONE, { y: 0.96 });
  const collar = part(cyl(0.5, 0.55, 0.18, 10), LIGHT, { y: 0.34 });
  // Họa tiết cánh sen lặp quanh đầu cột, vẫn nhìn thấy khi cột nằm ngang.
  const capital = merge([
    part(cyl(0.57, 0.37, 0.38, 10), LIGHT, { y: 0.19 }),
    ...around(8, a => part(ball(1, 0.102, 0.16, 0.05, 0), GOLD,
      { x: 0.46 * Math.sin(a), y: 0.19, z: 0.46 * Math.cos(a), ry: a })),
    part(box(1.24, 0.2, 1.24), LIGHT, { y: 0.47 }),
  ]);
  const column = merge([foot, collar, drum, part(cyl(0.35, 0.38, 1.48, 10), STONE, { y: 2.28 }),
    part(cyl(0.4, 0.4, 0.08, 10), SHADE, { y: 1.55 }), capital.clone().translate(0, 3.02, 0)]);
  const brokenColumn = merge([foot, collar, drum, part(ball(1, 0.39, 0.22, 0.39, 0), LIGHT, { y: 1.49 }),
    part(ball(1, 0.26, 0.041, 0.28, 0), LICHEN, { x: -0.07, y: 1.61 })]);
  const fallenColumn = merge([
    part(cyl(0.35, 0.39, 2.22, 10), STONE, { y: -0.4 }),
    part(cyl(0.4, 0.4, 0.1, 10), SHADE, { y: -0.58 }), capital.clone().translate(0, 0.71, 0),
  ]).rotateZ(-Math.PI / 2).translate(0, 0.37, 0);
  return { column, brokenColumn, fallenColumn };
}

function gateway() {
  const arch = [], vines = [];
  for (const side of [-1, 1]) {
    const x = side * 1.57;
    arch.push(part(box(0.98, 0.55, 1.1), SHADE, { x, y: 0.015 }));
    for (let i = 0; i < 4; i++) arch.push(part(box(0.7, 0.47, 0.82), i % 2 ? LIGHT : STONE,
      { x, y: 0.52 + i * 0.48 }));
    arch.push(part(box(0.9, 0.18, 0.99), LIGHT, { x, y: 2.25 }));
  }
  const spring = 2.34, radial = (a, r) => [Math.cos(a) * r, spring + Math.sin(a) * r];
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI / 9 + 0.005, b = (i + 1) * Math.PI / 9 - 0.005;
    const key = i === 4, outer = key ? 2.05 : 1.91, inner = key ? 1.18 : 1.23;
    const stone = prism([radial(a, inner), radial(a, outer), radial(b, outer), radial(b, inner)], key ? 0.99 : 0.85);
    arch.push(part(stone, key ? LIGHT : [STONE, 0xc5c9b8, 0xb5bab1][i % 3], { z: key ? -0.495 : -0.425 }));
  }
  arch.push(part(box(0.20, 0.20, 0.035).rotateZ(Math.PI / 4), GOLD, { y: 3.95, z: 0.50 }));
  for (const [i, x] of [-1.47, -1.14, -0.87, 0.69, 1.03].entries()) {
    const top = spring + Math.sqrt(1.87 ** 2 - x ** 2), length = [1.18, 1.56, 0.78, 0.66, 1.02][i];
    let last = [x, top, 0.41];
    for (let j = 1; j <= 4; j++) {
      const tip = [x + 0.09 * Math.sin(j + i), top - j * length / 4, 0.48 + j * 0.009];
      vines.push(limb(last, tip, 0.033, 0.025, IVY, {}, 5));
      const side = j % 2 ? -1 : 1;
      vines.push(part(ball(1, 0.086, 0.144, 0.05, 0).rotateZ(side * 0.65), j % 2 ? LICHEN : IVY,
        { x: tip[0] + side * 0.065, y: tip[1] + 0.043, z: tip[2] }));
      if (j === 3) {
        vines.push(...around(5, a => part(ball(0.06, 1, 1, 0.62, 0), 0xffa9ba,
          { x: tip[0] + 0.063 * Math.cos(a), y: tip[1] + 0.063 * Math.sin(a), z: 0.56 })));
        vines.push(part(ball(0.042, 1, 1, 0.8, 0), 0xffdc83, { x: tip[0], y: tip[1], z: 0.59 }));
      }
      last = tip;
    }
  }
  return { arch: merge(arch), floweringVines: merge(vines) };
}

function sleepingHead() {
  const face = [
    part(ball(1, 1.26, 1.66, 1.01), STONE, { y: 0.26 }),
    part(ball(1, 0.20, 0.46, 0.23), LIGHT, { y: 0.38, z: 0.95 }),
    part(ball(1, 0.26, 0.16, 0.19), STONE, { y: 0.075, z: 1.05 }),
    part(ball(1, 0.35, 0.08, 0.12), SHADE, { y: -0.18, z: 0.95 }),
    part(ball(1, 0.99, 0.32, 0.75), LICHEN, { x: -0.13, y: 1.61, z: -0.03 }),
    part(ball(1, 0.54, 0.23, 0.48), 0xabce67, { x: -0.55, y: 1.57, z: 0.23 }),
  ];
  for (const s of [-1, 1]) {
    face.push(part(ball(1, 0.23, 0.44, 0.26), STONE, { x: 1.17 * s, y: 0.25 }),
      part(ball(1, 0.43, 0.16, 0.15).rotateY(0.38 * s), LIGHT, { x: s * 0.52, y: 0.77, z: 0.83 }),
      limb([s * 0.21, 0.67, 0.99], [s * 0.5, 0.61, 0.94], 0.035, 0.044, SHADE),
      limb([s * 0.5, 0.61, 0.94], [s * 0.86, 0.69, 0.74], 0.044, 0.02, SHADE));
  }
  return merge(face).rotateZ(0.12);
}

function shrine() {
  const stairs = merge([0, 1, 2].map(i => {
    const top = (i + 1) * 0.23;
    return part(box(2.34 - 0.11 * i, top + 0.48, 0.52), i % 2 ? STONE : LIGHT,
      { y: (top - 0.48) / 2, z: 2.20 - i * 0.52 });
  }));
  const altar = merge([
    part(box(2.68, 1.55, 1.82), SHADE, { y: 0.065 }),
    part(box(2.82, 0.15, 1.93), LIGHT, { y: 0.89 }),
    part(cyl(0.78, 0.89, 0.31, 8), STONE, { y: 1.10 }),
    part(cyl(0.80, 0.77, 0.075, 8), GOLD, { y: 1.28 }),
    part(cyl(0.65, 0.81, 0.23, 8), LIGHT, { y: ALTAR_TOP - 0.115 }),
  ]);
  const profile = [[0, 0], [0.27, 0.28], [0.24, 0.85], [0, 1.14]];
  const gem = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 5);
  const crystal = part(gem.scale(1.12, 1, 0.85), 0x75f2cf, { glow: 0.27 });
  // Một mặt ngọc sáng hơn để thấy rõ chuyển động xoay cả lúc ban ngày.
  const colors = crystal.attributes.color, normal = crystal.attributes.normal;
  const highlight = new THREE.Color(0xc3ffe3), shade = new THREE.Color(0x3bbeb6);
  for (let i = 0; i < colors.count; i++) {
    const c = normal.getX(i) > 0.65 ? highlight : normal.getX(i) < -0.55 ? shade : null;
    if (c) colors.setXYZ(i, c.r, c.g, c.b);
  }
  // Lệch tâm để spin + spinY đưa cả đốm sáng lên xuống trên một vòng nhỏ.
  const wisp = merge([
    part(ball(0.074, 1, 1.34, 1, 0), 0xacffd9, { x: 0.23, glow: 0.44 }),
    part(ball(0.034, 0.8, 1.4, 0.8, 0), 0x78eac6, { x: 0.20, y: -0.115, glow: 0.36 }),
  ]);
  return { stairs, altar, crystal, wisp };
}

export function ruinModels() {
  return { ...paving(), ...columns(), ...gateway(), statueHead: sleepingHead(), ...shrine() };
}

export function planRuinCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x7b41ad ^ (ctx.seed ?? 0));
  const x0 = cx * CELL, z0 = cz * CELL;
  const planned = ctx.plan
    ? (ctx.plan.ruins ?? []).find((r) => r.x >= x0 && r.x < x0 + CELL && r.z >= z0 && r.z < z0 + CELL)
    : null;
  if (ctx.plan && !planned) return [];
  if (!ctx.plan && rnd() >= 1 / 8) return [];
  const ox = planned ? planned.x : (cx + 0.5) * CELL + (rnd() - 0.5) * 12;
  const oz = planned ? planned.z : (cz + 0.5) * CELL + (rnd() - 0.5) * 12;
  const yaw = rnd() * TAU, cs = Math.cos(yaw), sn = Math.sin(yaw);
  const point = (u, v) => ({ x: ox + cs * u + sn * v, z: oz - sn * u + cs * v });
  // Khi có ctx.plan thì dùng ctx.plan.ruins (đã cách xa làng), bỏ qua ctx.clearings.
  if (!ctx.plan) {
    for (const c of ctx.clearings ?? []) {
      const x = c.x - ox, z = c.z - oz;
      const du = Math.max(0, Math.abs(cs * x - sn * z) - HALF_WIDTH);
      const dv = Math.max(0, Math.abs(sn * x + cs * z) - HALF_DEPTH);
      if (Math.hypot(du, dv) <= 80 + (c.r ?? 0)) return [];
    }
  }

  let suitable = true;
  function ground(x, z) {
    const h = land.heightAt(x, z), m = land.masksAt(x, z), cold = m.cold ?? 0;
    const forestOk = ctx.plan ? true : m.forest >= 0.62;
    if (!(forestOk && h > 0.4 && h < 58 - 18 * cold && cold < 0.65)
      || m.river > 0.15 || m.desert > 0.3) suitable = false;
    return h;
  }
  function foundation(u, v, halfWidth, halfDepth) {
    const p = point(u, v), y = ground(p.x, p.z);
    for (const dx of [-halfWidth, 0, halfWidth]) {
      for (const dz of [-halfDepth, 0, halfDepth]) {
        if ((!dx && !dz) || !suitable) continue;
        const edge = point(u + dx, v + dz);
        if (Math.abs(ground(edge.x, edge.z) - y) > 0.15 * Math.hypot(dx, dz)) suitable = false;
      }
    }
    return { ...p, y, yaw };
  }

  // Kiểm tra độ phẳng của cả sân rồi mới đo chỗ tựa từng vật trên địa hình thực.
  foundation(0, 0, HALF_WIDTH, HALF_DEPTH);
  if (!suitable) return [];
  const items = [];
  for (let row = -2; row <= 2; row++) {
    for (let col = -2; col <= 2; col++) {
      if ((row < 0 && Math.abs(col) <= 1) || (row === 2 && col === -2)) continue;
      const base = foundation(col * 1.6, row * 1.6, 0.79, 0.79);
      const rooted = Math.abs(col) === 1 && row === 0;
      const cracked = !rooted && ((col + row) % 3 === 0 || rnd() < 0.35);
      base.yaw += Math.floor(rnd() * 4) * Math.PI / 2;
      if (cracked) {
        base.rx = 0.055 + rnd() * 0.09;
        base.y -= rnd() * 0.09;
      }
      items.push({ type: cracked ? 'crackedPaver' : 'paver', ...base, color: rnd() < 0.5 ? 0xf4ead6 : 0xe6f2f3 });
      if (rooted) items.push({ type: 'roots', ...base });
    }
  }
  const side = rnd() < 0.5 ? 1 : -1;
  for (const [col, row, type] of [[-1, 1, 'column'], [-1, 0, 'brokenColumn'], [-1, -1, 'column'],
    [1, 1, 'brokenColumn'], [1, 0, 'column']]) {
    items.push({ type, ...foundation(side * col * 4.6, row * 2.8, 0.62, 0.62) });
  }
  items.push({ type: 'fallenColumn', ...foundation(side * 5.8, -2.8, 1.52, 0.62) });
  const gate = foundation(0, 4.9, 2.07, 0.56);
  for (const x of [-1.57, 1.57]) foundation(x, 4.9, 0.49, 0.55);
  items.push({ type: 'arch', ...gate }, { type: 'floweringVines', ...gate });
  const head = foundation(-side * 6.85, -1.3, 1.6, 1.6);
  items.push({ type: 'statueHead', ...head, yaw: yaw + side * 0.67 });
  const seat = foundation(0, -3.45, 1.42, 0.97), approach = foundation(0, -1.76, 1.18, 0.78);
  seat.y = Math.max(seat.y, approach.y);
  items.push({ type: 'stairs', ...seat }, { type: 'altar', ...seat },
    { type: 'crystal', ...seat, y: seat.y + (ALTAR_TOP + 0.09) * sizeOf('altar') });
  const phase = rnd() * TAU;
  for (let i = 0; i < 5; i++) {
    const a = phase + i * TAU / 5, r = 0.78 + 0.42 * rnd();
    items.push({ type: 'wisp', ...point(r * Math.cos(a), -3.45 + r * Math.sin(a)),
      y: seat.y + 1.92 + 0.72 * rnd(), yaw: yaw + a, s: 0.82 + 0.3 * rnd() });
  }
  for (const [u, v] of [[-3.2, 3.2], [-5.4, 1.2], [5.8, 3.6], [4.0, 4.8], [2.9, -4.8], [-3.4, -5.1], [0.8, -5.3]]) {
    const base = foundation(u + (rnd() - 0.5) * 0.48, v + (rnd() - 0.5) * 0.48, 0.76, 0.76);
    items.push({ type: 'rubble', ...base, yaw: rnd() * TAU, s: 0.68 + rnd() * 0.4 });
  }
  return suitable ? items : [];
}

export class Ruins extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({ name: 'Ruins', geos: ruinModels(), blend, swap: Object.fromEntries(Object.keys(CAPS).map(t => [t, t])),
      cell: CELL, caps: CAPS, range: 72, fade: 52,
      anim: { crystal: { spinY: 0.36, pulse: 0.032 }, wisp: { spin: 0.91, spinY: 0.57, pulse: 0.06 } } });
    this.ctx = settlements;
  }

  plan(cx, cz) {
    return planRuinCell(cx, cz, this.ctx);
  }

  update(camera, time) {
    super.update(camera, time);
  }
}
