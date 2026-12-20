// Thành Nhật bên làng (天守閣): hào nước xanh vuông viền đá bao quanh, tường đá ishigaki loe chân cong, tường trắng
// mái ngói chạy quanh mép thành, hai lầu góc yagura, cổng lầu phía trước có cầu gỗ và bậc đá qua hào, thiên thủ các
// bốn tầng tường trắng chân ván đen, mái xanh xám có đầu hồi tam giác chidori, mái cong kara ở tầng hai, cá chép vàng
// shachihoko trên nóc; võ sĩ giáp đỏ cầm giáo gác cổng, cờ nobori dọc hào, anh đào ở bốn góc, một ninja ngồi trên mái.
import { sizeOf } from './worldScale.js';
import * as THREE from 'three';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { ball, box, cone, cyl, gable, limb, pagodaRoof } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';
import { petals, sakura } from './temple.js';

export const CELL = 48;
export const LAND = { heightAt, masksAt };
export const RING = 92; // vành ưu tiên để tìm nền thành
export const SIZE = 21; // bán kính khu thành
export const OUT = 17; // nửa cạnh mép ngoài hào
export const BASE = 10; // nửa cạnh mặt trên nền đá
export const H = 4.5; // chiều cao nền đá so với mặt hào

export const CAPS = {
  moat: 60, ishigaki: 60, tenshu: 60, castleBridge: 60, nobori: 600, samurai: 240, ninja: 60, castleSakura: 240,
  castlePetals: 240,
};

const WHITE = 0xf4f0e6, BLACK = 0x2a2626, ROOF = 0x3e5058, GOLD = 0xe8b838, STONE = [0x9a958a, 0xaaa496, 0x8a8478, 0xb4ae9e];
const WATER = 0x246f88, WOOD = 0x7a5a3c, RED = 0xb8382a;

function moat() {
  // mặt nước phủ cả lòng hào (phần dưới nền đá bị che), bờ đá ngoài cao hơn mặt nước
  const p = [part(box(OUT * 2 - 2, 1.6, OUT * 2 - 2), WATER, { y: -0.95 })];
  for (const s of [-1, 1]) {
    p.push(part(box(OUT * 2, 2.2, 2), STONE[0], { y: -0.8, z: s * (OUT - 1) }));
    p.push(part(box(2, 2.2, OUT * 2), STONE[0], { x: s * (OUT - 1), y: -0.8 }));
    p.push(part(box(OUT * 2, 0.12, 2.1), STONE[3], { y: 0.36, z: s * (OUT - 1) }));
    p.push(part(box(2.1, 0.12, OUT * 2), STONE[3], { x: s * (OUT - 1), y: 0.36 }));
  }
  // lá sen và vài bông sen trên hào
  const rnd = mulberry(77);
  for (let i = 0; i < 26; i++) {
    const side = i % 4, t = (rnd() - 0.5) * 2 * (OUT - 3), d = OUT - 3.2 - rnd() * 1.6;
    const [x, z] = side === 0 ? [t, d] : side === 1 ? [t, -d] : side === 2 ? [d, t] : [-d, t];
    p.push(part(cyl(0.45, 0.45, 0.02, 9), 0x4a9a3a, { x, y: -0.13, z }));
    if (i % 4 === 0) p.push(part(ball(0.14, 1, 0.8, 1, 0), 0xf4a0c0, { x, y: -0.05, z }));
  }
  return merge(p);
}

function ishigaki() {
  // nền đá loe chân cong (đáy rộng, miệng hẹp), xếp từng lớp đá màu lệch nhau
  const p = [];
  const N = 9, bottom = -1.6;
  const rnd = mulberry(4219);
  for (let k = 0; k < N; k++) {
    const t0 = k / N, t1 = (k + 1) / N;
    const y0 = bottom + (H - bottom) * t0, y1 = bottom + (H - bottom) * t1;
    // mỗi lớp là chóp cụt 4 mặt nên mặt tường dốc liền, cong dần lên trên
    const h0 = BASE + 2.2 * (1 - t0) ** 2, h1 = BASE + 2.2 * (1 - t1) ** 2;
    const layer = new THREE.CylinderGeometry(h1 * Math.SQRT2, h0 * Math.SQRT2, y1 - y0, 4, 1);
    layer.rotateY(Math.PI / 4);
    p.push(part(layer, STONE[k % 2], { y: (y0 + y1) / 2 }));
    // đá lồi màu khác nghiêng theo mặt dốc
    const tiltA = Math.atan2(h0 - h1, y1 - y0), half = (h0 + h1) / 2;
    for (let f = 0; f < 4; f++) for (let j = 0; j < 7; j++) {
      const u = (rnd() - 0.5) * 2 * (half - 1), w = 0.9 + rnd() * 1.2, hh = (y1 - y0) * 0.8;
      const g = box(w, hh, 0.12).rotateX(-tiltA); // đỉnh ngả vào trong
      const a = (f * Math.PI) / 2;
      g.rotateY(a);
      p.push(part(g, STONE[2 + (j % 2)], { x: Math.sin(a) * (half + 0.02) + Math.cos(a) * u, y: (y0 + y1) / 2, z: Math.cos(a) * (half + 0.02) - Math.sin(a) * u }));
    }
  }
  p.push(part(box(BASE * 2, 0.1, BASE * 2), 0xcfc6ae, { y: H + 0.05 })); // sân đất nện trên nền
  // tường trắng mái ngói dobei chạy quanh mép, chừa cổng phía trước
  const wall = (len, x, z, ry) => {
    const g = box(len, 1.3, 0.35), r = box(len + 0.2, 0.18, 0.9);
    g.rotateY(ry); r.rotateY(ry);
    p.push(part(g, WHITE, { x, y: H + 0.75, z }), part(r, ROOF, { x, y: H + 1.48, z }));
    const b = box(len, 0.35, 0.37);
    b.rotateY(ry);
    p.push(part(b, BLACK, { x, y: H + 0.28, z }));
  };
  const E = BASE - 0.3;
  wall(E * 2, 0, -E, 0);
  wall(E * 2, -E, 0, Math.PI / 2);
  wall(E * 2, E, 0, Math.PI / 2);
  wall(E - 2.2, -(E + 2.2) / 2, E, 0);
  wall(E - 2.2, (E + 2.2) / 2, E, 0);
  // hai lầu góc yagura hai tầng
  for (const [x, z] of [[E - 2, -E + 2], [-E + 2, E - 2]]) {
    p.push(part(box(4, 2.4, 4), WHITE, { x, y: H + 1.2, z }), part(box(4.05, 0.8, 4.05), BLACK, { x, y: H + 0.4, z }));
    p.push(...pagodaRoof(5.4, 0.9, 5.4, ROOF, H + 2.4, { tip: ROOF, ridge: false }).map((g) => g.translate(x, 0, z)));
    p.push(part(box(2.8, 1.6, 2.8), WHITE, { x, y: H + 4.1, z }));
    p.push(...pagodaRoof(3.9, 1.0, 3.9, ROOF, H + 4.9, { tip: ROOF }).map((g) => g.translate(x, 0, z)));
    for (const s of [-1, 1]) p.push(part(box(0.5, 0.4, 0.05), BLACK, { x: x + s * 0.8, y: H + 1.7, z: z + 2.03 }));
  }
  // cổng lầu phía trước
  for (const s of [-1, 1]) p.push(part(box(1.0, 2.6, 1.8), WHITE, { x: s * 2.0, y: H + 1.3, z: E }));
  p.push(part(box(5.2, 1.4, 2.0), WHITE, { y: H + 3.2, z: E }), part(box(5.25, 0.5, 2.05), BLACK, { y: H + 2.65, z: E }));
  for (const s of [-1, 1]) p.push(part(box(0.5, 0.45, 0.05), BLACK, { x: s * 1.3, y: H + 3.4, z: E + 1.03 }));
  p.push(...pagodaRoof(6.8, 1.0, 3.4, ROOF, H + 3.9, { tip: ROOF }).map((g) => g.translate(0, 0, E)));
  for (const s of [-1, 1]) p.push(part(box(0.12, 2.4, 0.12), WOOD, { x: s * 1.45, y: H + 1.2, z: E + 0.8 }));
  // bậc đá từ cầu lên cổng, nằm trên mặt dốc của nền
  for (let k = 0; k < 9; k++) {
    const y = H - (k + 1) * (H / 9);
    p.push(part(box(2.6, H / 9, 0.4), STONE[3], { y: y + H / 18, z: BASE + 0.6 + k * 0.36 }));
    p.push(part(box(2.6, y + 1.6, 0.4), STONE[2], { y: (y - 1.6) / 2, z: BASE + 0.6 + k * 0.36 }));
  }
  return merge(p);
}

function chidori(w, h, y, z, x = 0, ry = 0) {
  // đầu hồi tam giác: mặt trắng, viền mái xanh, ống vàng giữa
  const face = gable(w, h, 0.2), roof1 = box(Math.hypot(w / 2, h) + 0.3, 0.16, 0.7), roof2 = roof1.clone();
  const ang = Math.atan2(h, w / 2);
  roof1.rotateZ(ang).translate(-w / 4, h / 2 + 0.05, 0.1);
  roof2.rotateZ(-ang).translate(w / 4, h / 2 + 0.05, 0.1);
  const gold = ball(0.12, 1, 1, 0.5, 0).translate(0, h * 0.45, 0.12);
  for (const g of [face, roof1, roof2, gold]) g.rotateY(ry);
  return [part(face, WHITE, { x, y, z }), part(roof1, ROOF, { x, y, z }), part(roof2, ROOF, { x, y, z }), part(gold, GOLD, { x, y, z })];
}

function shachi(x, y, z, flip) {
  // cá chép vàng uốn đuôi chổng lên
  const p = [part(ball(0.32, 1, 1.4, 0.7, 1), GOLD, { x, y: y + 0.35, z })];
  p.push(part(cone(0.24, 0.6, 5).rotateZ(flip * 0.7), GOLD, { x: x - flip * 0.25, y: y + 0.95, z }));
  p.push(part(ball(0.06, 1, 1, 1, 0), BLACK, { x: x + flip * 0.2, y: y + 0.2, z: z + 0.2 }));
  return p;
}

function tenshu() {
  const p = [];
  const tiers = [[13, 10.5, 3.4], [10.2, 8.4, 3.0], [7.8, 6.4, 2.8], [5.8, 4.8, 2.9]];
  let y = 0;
  tiers.forEach(([w, d, h], i) => {
    p.push(part(box(w, h, d), WHITE, { y: y + h / 2 }));
    if (i < 2) p.push(part(box(w + 0.04, h * 0.42, d + 0.04), BLACK, { y: y + h * 0.21 }));
    // cửa sổ song đen trên bốn mặt
    for (const s of [-1, 1]) {
      const nx = Math.max(2, Math.floor(w / 2.2));
      for (let k = 0; k < nx; k++) {
        const x = -w / 2 + (k + 0.5) * (w / nx);
        p.push(part(box(0.75, 0.55, 0.06), BLACK, { x, y: y + h * 0.66, z: s * (d / 2 + 0.02) }));
      }
      const nz = Math.max(2, Math.floor(d / 2.2));
      for (let k = 0; k < nz; k++) {
        const z = -d / 2 + (k + 0.5) * (d / nz);
        p.push(part(box(0.06, 0.55, 0.75), BLACK, { x: s * (w / 2 + 0.02), y: y + h * 0.66, z }));
      }
    }
    const top = i === tiers.length - 1;
    const rh = top ? 2.0 : 1.2, rw = w + 2.6, rd = d + 2.6;
    p.push(...pagodaRoof(rw, rh, rd, ROOF, y + h, { tip: ROOF, ridge: false }));
    p.push(part(box(rw * 1.0, 0.12, rd * 1.0), WHITE, { y: y + h + 0.05 })); // viền trắng đầu mái
    if (!top) {
      // đầu hồi chidori trước và sau, xen kẽ bên hông
      for (const s of [-1, 1]) {
        if (i % 2 === 0) p.push(...chidori(w * 0.45, 1.3, y + h + 0.25, s * (d / 2 + 0.7), 0, s < 0 ? Math.PI : 0));
        else p.push(...chidori(d * 0.45, 1.2, y + h + 0.25, 0, s * (w / 2 + 0.7), s * Math.PI / 2));
      }
      if (i === 1) {
        // mái cong kara-hafu phía trước
        const arc = new THREE.TorusGeometry(1.4, 0.22, 5, 12, Math.PI).scale(1, 0.55, 2.4);
        p.push(part(arc, ROOF, { y: y + h + 0.3, z: d / 2 + 1.1 }));
        p.push(part(box(2.6, 0.5, 0.1), WHITE, { y: y + h + 0.45, z: d / 2 + 1.0 }));
        p.push(part(ball(0.13, 1, 1, 0.5, 0), GOLD, { y: y + h + 0.55, z: d / 2 + 1.07 }));
      }
    } else {
      // nóc: hai đầu hồi to, sống nóc và hai cá shachihoko vàng
      for (const s of [-1, 1]) p.push(...chidori(rd * 0.62, 1.6, y + h + 0.5, 0, s * (rw * 0.26), s * Math.PI / 2));
      p.push(part(box(rw * 0.55, 0.35, 0.45), ROOF, { y: y + h + rh + 0.05 }));
      p.push(...shachi(rw * 0.27, y + h + rh, 0, 1), ...shachi(-rw * 0.27, y + h + rh, 0, -1));
    }
    y += h + (top ? 0 : 1.0);
  });
  // lan can ban công tầng trên cùng
  const [w, d] = tiers[3];
  const by = 3.4 + 3.0 + 2.8 + 3 + 0.2; // sàn tầng trên cùng
  for (const s of [-1, 1]) {
    p.push(part(box(w + 1.2, 0.08, 0.08), RED, { y: by + 0.8, z: s * (d / 2 + 0.6) }));
    p.push(part(box(0.08, 0.08, d + 1.2), RED, { x: s * (w / 2 + 0.6), y: by + 0.8 }));
    p.push(part(box(w + 1.2, 0.1, 1.2), WOOD, { y: by, z: s * (d / 2 + 0.6) }));
  }
  return merge(p);
}

function bridge() {
  // cầu gỗ vồng nhẹ qua hào từ bờ ngoài tới chân bậc đá
  const p = [], L = 5.2, W = 2.6;
  for (let i = 0; i < 8; i++) {
    const t = (i + 0.5) / 8, z = -L / 2 + t * L, y = 0.4 + Math.sin(t * Math.PI) * 0.35;
    p.push(part(box(W, 0.12, L / 8 + 0.02), WOOD, { y, z }));
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 4; i++) {
      const t = i / 4, z = -L / 2 + t * L, y = 0.4 + Math.sin(t * Math.PI) * 0.35;
      p.push(part(cyl(0.07, 0.07, 1.8, 6), WOOD, { x: s * W / 2, y: y - 0.3, z }));
    }
    p.push(part(box(0.1, 0.1, L), RED, { x: s * W / 2, y: 1.25 }));
    for (const e of [-1, 1]) p.push(part(ball(0.1, 1, 1.3, 1, 0), GOLD, { x: s * W / 2, y: 1.4, z: e * L / 2 }));
  }
  return merge(p);
}

function nobori() {
  // cờ dọc: cột tre, xà ngang, vải màu có huy hiệu tròn trắng
  return merge([
    part(cyl(0.05, 0.06, 5, 6), 0xb0a070, { y: 2.5 }),
    part(cyl(0.03, 0.03, 0.9, 4).rotateZ(Math.PI / 2), 0xb0a070, { x: 0.45, y: 4.85 }),
    part(box(0.85, 3.0, 0.03), 0x2a4a9a, { x: 0.47, y: 3.35 }),
    part(cyl(0.26, 0.26, 0.04, 14).rotateX(Math.PI / 2), WHITE, { x: 0.47, y: 4.2, z: 0.02 }),
    part(cyl(0.12, 0.12, 0.05, 6).rotateX(Math.PI / 2), RED, { x: 0.47, y: 4.2, z: 0.04 }),
  ]);
}

function samurai() {
  // võ sĩ giáp đỏ sơn mài, mũ kabuto sừng vàng, mặt nạ, cầm giáo yari
  const SKIN = 0xf2cfa8;
  const p = [
    limb([0.1, 0, 0], [0.1, 0.75, 0], 0.07, 0.07, BLACK), limb([-0.1, 0, 0], [-0.1, 0.75, 0], 0.07, 0.07, BLACK),
    part(cone(0.33, 0.55, 8), RED, { y: 0.72 }), // váy giáp kusazuri
    part(cyl(0.22, 0.24, 0.5, 8), RED, { y: 1.15 }),
    part(box(0.6, 0.12, 0.34), 0x8a2a22, { y: 1.42 }), // vai sode
    part(box(0.7, 0.3, 0.2), RED, { y: 1.3, x: 0.38 }), part(box(0.7, 0.3, 0.2), RED, { y: 1.3, x: -0.38 }),
    part(ball(0.13, 1, 1.08, 1, 1), SKIN, { y: 1.62 }),
    part(box(0.22, 0.1, 0.06), BLACK, { y: 1.55, z: 0.12 }), // mặt nạ
    part(ball(0.17, 1, 0.7, 1, 1), BLACK, { y: 1.72 }),
    part(cyl(0.22, 0.24, 0.05, 10), BLACK, { y: 1.66 }),
    limb([0, 1.75, 0.1], [0.18, 2.0, 0.14], 0.025, 0.02, GOLD, {}, 4), limb([0, 1.75, 0.1], [-0.18, 2.0, 0.14], 0.025, 0.02, GOLD, {}, 4),
    limb([0.24, 1.35, 0], [0.32, 1.0, 0.15], 0.06, 0.05, RED),
    part(cyl(0.025, 0.025, 3.0, 5), WOOD, { x: 0.33, y: 1.55, z: 0.18 }),
    part(cone(0.05, 0.32, 4), 0xd0d4d8, { x: 0.33, y: 3.2, z: 0.18 }),
    limb([-0.24, 1.35, 0], [-0.26, 0.95, 0.05], 0.06, 0.05, RED),
    part(cyl(0.03, 0.03, 0.8, 5).rotateZ(1.2), BLACK, { x: -0.25, y: 0.95, z: 0.05 }), // kiếm bên hông
  ];
  return merge(p);
}

function ninja() {
  // ninja đồ đen ngồi xổm trên mái, khăn đỏ bay
  return merge([
    part(ball(0.22, 1, 0.9, 1, 1), 0x1e1e26, { y: 0.35 }),
    part(ball(0.13, 1, 1.05, 1, 1), 0x1e1e26, { y: 0.68, z: 0.05 }),
    part(box(0.16, 0.05, 0.03), 0xf2cfa8, { y: 0.7, z: 0.17 }),
    limb([0.12, 0.2, 0.1], [0.18, 0.02, 0.22], 0.06, 0.05, 0x1e1e26), limb([-0.12, 0.2, 0.1], [-0.18, 0.02, 0.22], 0.06, 0.05, 0x1e1e26),
    limb([0, 0.7, -0.08], [0.05, 0.6, -0.55], 0.035, 0.02, RED, {}, 4),
    part(cyl(0.02, 0.02, 0.6, 4).rotateX(0.8), 0x8a8a90, { y: 0.55, z: -0.18 }),
  ]);
}

export function castleModels() {
  const rnd = mulberry(9017);
  return {
    moat: moat(), ishigaki: ishigaki(), tenshu: tenshu(), castleBridge: bridge(), nobori: nobori(), samurai: samurai(),
    ninja: ninja(), castleSakura: sakura(rnd), castlePetals: petals(rnd),
  };
}

export function castleSite(c, land = LAND, avoid = null, sites = [], clearings = [c]) {
  if (!isVillage(c) || (c.kind ?? 'village') !== 'village' || !hasRole(c, 'castle')) return null;
  // Làng cũ chưa có số liệu đồi; làng đã quy hoạch phải có đồi đủ cao.
  if (c.hill?.rise < 1.5 || (c.roles && !c.hill)) return null;
  const rnd = mulberry(Math.imul(Math.round(c.x), 668265263) ^ Math.imul(Math.round(c.z), 374761393) ^ 0x51c4);
  if (!c.roles && rnd() > 0.2) return null;
  const m0 = land.masksAt(c.x, c.z);
  if (m0.desert > 0.2 || (!c.roles && m0.cold > 0.3)) return null;
  const uphill = c.hill?.a ?? Math.PI / 2, base = land.heightAt(c.x, c.z);
  const footprint = Math.hypot(OUT + 3, OUT + 2) + 2;
  // Ưu tiên vành ngoài; trên cùng một vành chọn nền cao nhất trong cung hướng lên đồi.
  for (const offset of [0, -10, 10, -20, 20, -30, 30]) {
    const distance = RING + offset;
    let best = null, highest = -Infinity;
    for (const turn of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
      const a = uphill + turn * Math.PI / 12;
      const x = c.x + Math.cos(a) * distance, z = c.z + Math.sin(a) * distance;
      const h = land.heightAt(x, z);
      if (h <= 0.6 || h < base || h <= highest) continue;
      if (clearings.some(v => Math.hypot(v.x - x, v.z - z) <= (v.r ?? 0) + footprint || inField(v, x, z, footprint))
        || sites.some(v => Math.hypot(v.wx - x, v.wz - z) < (v.radius ?? 0) + footprint)) continue;
      // Đo đúng mặt bằng vuông của hào theo hướng cổng, kể cả bốn góc nền.
      const ux = Math.cos(a), uz = Math.sin(a);
      let lo = h, hi = h, ok = true;
      for (let i = -3; ok && i <= 3; i++) for (let j = -3; ok && j <= 3; j++) {
        const px = x + (ux * i - uz * j) * OUT / 3, pz = z + (uz * i + ux * j) * OUT / 3;
        const ground = land.heightAt(px, pz), m = land.masksAt(px, pz);
        lo = Math.min(lo, ground);
        hi = Math.max(hi, ground);
        ok = ground > 0.4 && hi - lo <= 2.4 && !(m.river > 0.04 || m.road > 0.05 || avoid?.(px, pz));
      }
      if (ok) {
        highest = h;
        best = { x, z, a, rnd };
      }
    }
    if (best) return best;
  }
  return null;
}

export function planCastleCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const out = [];
  for (const c of ctx.clearings ?? []) {
    if (c.x < x0 - RING - 30 || c.x >= x0 + CELL + RING + 30 || c.z < z0 - RING - 30 || c.z >= z0 + CELL + RING + 30) continue;
    const site = castleSite(c, land, ctx.avoid, ctx.sites ?? [], ctx.clearings);
    if (!site || site.x < x0 || site.x >= x0 + CELL || site.z < z0 || site.z >= z0 + CELL) continue;
    const rnd = site.rnd;
    const yaw = Math.atan2(c.x - site.x, c.z - site.z); // cổng (+v) nhìn về làng
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const at = (u, v) => [site.x + ca * u + sa * v, site.z - sa * u + ca * v];
    const samples = [];
    for (const u of [-OUT, -OUT / 2, 0, OUT / 2, OUT]) for (const v of [-OUT, -OUT / 2, 0, OUT / 2, OUT]) samples.push(land.heightAt(...at(u, v)));
    const y0 = Math.max(...samples) - 0.05; // mặt nước hào
    const put = (type, u, v, dyaw = 0, extra = {}) => {
      const [x, z] = at(u, v);
      const it = { type, x, y: y0, z, yaw: yaw + dyaw, ...extra };
      out.push(it);
      return it;
    };
    put('moat', 0, 0);
    put('ishigaki', 0, 0);
    put('tenshu', -1.2, -2.4, 0, { y: y0 + H + 0.1 });
    put('castleBridge', 0, BASE + 5.6);
    for (const s of [-1, 1]) put('samurai', s * 1.9, BASE + 0.4, 0, { y: y0 + H + 0.1 });
    put('samurai', 2.2, OUT + 1.4, 0.3, { y: y0 + 0.42 });
    for (const t of [-12, -7, 7, 12]) put('nobori', t, OUT - 0.6, 0, { y: y0 + 0.42 });
    for (const s of [-1, 1]) for (const t of [-9, 0, 9]) put('nobori', s * (OUT - 0.6), t, s * Math.PI / 2, { y: y0 + 0.42 });
    for (const [u, v] of [[OUT + 3, OUT + 2], [-OUT - 3, OUT + 1], [OUT + 2, -OUT - 3], [-OUT - 2, -OUT - 2]]) {
      const [x, z] = at(u, v), ry = rnd() * TAU, s = 1 + rnd() * 0.3;
      const y = land.heightAt(x, z);
      out.push({ type: 'castleSakura', x, y, z, yaw: ry, s }, { type: 'castlePetals', x, y, z, yaw: ry, s });
    }
    const keepSize = sizeOf('tenshu');
    put('ninja', -1.2 + 1.4 * keepSize, -2.4, 0.5, { y: y0 + H + 0.1 + (12.2 + 2.9 + 2.0 + 0.25) * keepSize });
  }
  return out;
}

export class Castle extends CellScatter {
  constructor(settlements = {}, avoid = null) {
    super({ name: 'Castle', geos: castleModels(), caps: CAPS, cell: CELL, range: 320, fade: 240,
      anim: { castlePetals: { spinY: 0.22 } } });
    this.ctx = { ...settlements, avoid };
  }

  plan(cx, cz) {
    return planCastleCell(cx, cz, this.ctx);
  }
}
