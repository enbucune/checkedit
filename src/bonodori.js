// Hội Bon Odori bên làng (盆踊り): bãi đất nện tròn, giữa là lầu gỗ yagura quấn vải sọc đỏ trắng, trên lầu có trống taiko
// lớn và người đánh trống; từ đỉnh lầu chăng tám dây đèn lồng giấy đỏ ra tám cột quanh bãi, sáng rực về đêm; hai vòng
// người mặc yukata múa quay quanh lầu (vòng trong ngược chiều vòng ngoài); vòng ngoài là các sạp hàng hội yatai rèm
// noren: vớt cá vàng, bạch tuộc nướng takoyaki, mặt nạ, kẹo táo; trẻ con xách túi cá vàng, cầm bông gòn.
import * as THREE from 'three';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt };
export const RING = 72; // khoảng cách dự phòng cho làng cũ chưa có trục phố
export const SIZE = 17; // bán kính khu hội
export const GROUND = 14; // bán kính bãi đất nện
export const POLE = 12.5; // bán kính vòng cột treo đèn
export const DANCE = [5.2, 7.6]; // bán kính hai vòng múa

export const CAPS = {
  odoriGround: 120, yagura: 120, lanternLines: 120, dancerIn: 1200, dancerOut: 1800, yataiGoldfish: 120,
  yataiTakoyaki: 120, yataiMask: 120, yataiApple: 120, festivalKid: 480,
};

const WOOD = 0x8a6440, DARK = 0x5a3e28, RED = 0xd83a2a, WHITE = 0xf6f2ea, SKIN = 0xf2cfa8, HAIR = 0x2a1e1a;
const LANTERN = 0xf04a30, EARTH = 0xc8b08a;
const YUKATA = [0x3a5aa8, 0xe87aa0, 0x5aa0d8, 0xf0a040, 0x8a5ab0, 0x2a8a7a];
const OBI = [0xf0c040, 0xd83a2a, 0xf4e8d0, 0x3a3a6a];

function chochin(x, y, z, r = 0.22) {
  return [
    part(ball(r, 1, 1.35, 1, 1), LANTERN, { x, y, z, glow: 1 }),
    part(cyl(r * 0.6, r * 0.6, r * 0.25, 8), 0x1e1a18, { x, y: y + r * 1.3, z }),
    part(cyl(r * 0.6, r * 0.6, r * 0.25, 8), 0x1e1a18, { x, y: y - r * 1.3, z }),
  ];
}

function ground() {
  const p = [part(cyl(GROUND, GROUND + 2.2, 1.2, 40), EARTH, { y: -0.58 })]; // mép thoải xuống đất
  const rnd = mulberry(91);
  for (let i = 0; i < 40; i++) {
    const a = rnd() * TAU, d = rnd() * (GROUND - 1);
    p.push(part(cyl(0.3 + rnd() * 0.5, 0.3 + rnd() * 0.5, 0.02, 7), 0xb89c78, { x: Math.cos(a) * d, y: 0.06, z: Math.sin(a) * d }));
  }
  return merge(p);
}

function yagura() {
  // lầu hai tầng: bốn chân gỗ, sàn trên cao 3 m, váy vải sọc đỏ trắng, lan can, trống taiko, người đánh trống
  const p = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(box(0.25, 4.6, 0.25), WOOD, { x: sx * 2, y: 2.3, z: sz * 2 }));
  p.push(part(box(4.6, 0.25, 4.6), DARK, { y: 3.0 }));
  // váy vải kohaku sọc đỏ trắng quanh sàn
  for (let f = 0; f < 4; f++) {
    const a = (f * Math.PI) / 2;
    for (let k = 0; k < 10; k++) {
      const u = -2.1 + (k + 0.5) * 0.42;
      const g = box(0.42, 1.1, 0.04);
      g.rotateY(a);
      p.push(part(g, k % 2 ? WHITE : RED, { x: Math.sin(a) * 2.33 + Math.cos(a) * u, y: 2.35, z: Math.cos(a) * 2.33 - Math.sin(a) * u }));
    }
  }
  for (const s of [-1, 1]) {
    p.push(part(box(4.4, 0.08, 0.08), RED, { y: 4.0, z: s * 2.1 }), part(box(0.08, 0.08, 4.4), RED, { x: s * 2.1, y: 4.0 }));
  }
  // thang lên lầu
  for (const s of [-0.4, 0.4]) p.push(part(box(0.08, 3.4, 0.08).rotateX(-0.35), WOOD, { x: s, y: 1.65, z: 2.85 }));
  for (let k = 0; k < 7; k++) p.push(part(box(0.8, 0.05, 0.08), WOOD, { y: 0.3 + k * 0.42, z: 3.4 - k * 0.15 }));
  // trống taiko nằm nghiêng trên giá
  p.push(part(cyl(0.65, 0.65, 0.9, 16).rotateX(Math.PI / 2), 0x8a3a22, { y: 4.0 }));
  for (const s of [-1, 1]) {
    p.push(part(cyl(0.62, 0.62, 0.03, 16).rotateX(Math.PI / 2), 0xf0e4c8, { y: 4.0, z: s * 0.46 }));
    p.push(part(new THREE.TorusGeometry(0.64, 0.04, 4, 16), 0x2a1e1a, { y: 4.0, z: s * 0.44 }));
  }
  p.push(part(box(1.0, 0.7, 0.2), DARK, { y: 3.45 }));
  // người đánh trống: áo happi xanh, khăn quấn đầu, giơ dùi
  p.push(part(cyl(0.2, 0.24, 0.6, 10), 0x2a4a9a, { y: 3.55, z: 1.2 }));
  p.push(part(box(0.44, 0.08, 0.3), WHITE, { y: 3.5, z: 1.2 }));
  p.push(part(ball(0.15, 1, 1.08, 1, 1), SKIN, { y: 4.05, z: 1.2 }));
  p.push(part(cyl(0.16, 0.16, 0.08, 10), WHITE, { y: 4.12, z: 1.2 }));
  p.push(limb([0.2, 3.75, 1.2], [0.35, 4.5, 0.75], 0.05, 0.04, 0x2a4a9a), limb([-0.2, 3.75, 1.2], [-0.3, 4.1, 0.6], 0.05, 0.04, 0x2a4a9a));
  p.push(part(cyl(0.025, 0.025, 0.6, 4).rotateX(0.9), 0xd8c090, { x: 0.36, y: 4.6, z: 0.55 }));
  p.push(part(cyl(0.025, 0.025, 0.6, 4).rotateX(1.4), 0xd8c090, { x: -0.3, y: 4.12, z: 0.35 }));
  // đèn lồng treo quanh lan can
  for (const s of [-1, 1]) for (const t of [-1.4, 0, 1.4]) {
    p.push(...chochin(t, 3.35, s * 2.4), ...chochin(s * 2.4, 3.35, t));
  }
  // cột cao sau trống, nơi tám dây đèn tỏa ra
  p.push(part(cyl(0.08, 0.11, 4.8, 6), WOOD, { y: 5.5, z: -1.4 }));
  p.push(part(ball(0.14, 1, 1, 1, 1), 0xe0b040, { y: 7.95, z: -1.4 }));
  return merge(p);
}

function lanternLines() {
  // tám dây chùng từ đỉnh lầu (y 7,6) ra cột cao 4,5 m ở vòng ngoài, mỗi dây 9 đèn lồng
  const p = [];
  const top = new THREE.Vector3(0, 7.7, -1.4);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + TAU / 16;
    const end = new THREE.Vector3(Math.cos(a) * POLE, 4.5, Math.sin(a) * POLE);
    p.push(part(cyl(0.09, 0.12, 4.6, 6), WOOD, { x: end.x, y: 2.3, z: end.z }));
    p.push(part(box(0.5, 0.06, 0.06).rotateY(-a), WOOD, { x: end.x, y: 4.5, z: end.z }));
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const v = top.clone().lerp(end, t);
      v.y -= Math.sin(t * Math.PI) * 0.9;
      pts.push(v);
    }
    for (let i = 0; i < 10; i++) {
      const a0 = pts[i], a1 = pts[i + 1];
      p.push(limb([a0.x, a0.y, a0.z], [a1.x, a1.y, a1.z], 0.015, 0.015, 0x2a2a2a, {}, 3));
      if (i > 0) p.push(...chochin(a0.x, a0.y - 0.45, a0.z, 0.2));
    }
  }
  return merge(p);
}

function dancer(r, robe, obi, armsUp) {
  // người múa đặt lệch tâm r, mặt hướng -z (chiều quay của spinY dương), tay giơ một bên
  const p = [
    part(cone(0.27, 0.95, 10), robe, { x: r, y: 0.48 }),
    part(cyl(0.15, 0.2, 0.42, 10), robe, { x: r, y: 1.08 }),
    part(cyl(0.21, 0.21, 0.16, 10), obi, { x: r, y: 0.9 }),
    part(box(0.3, 0.2, 0.12), obi, { x: r, y: 0.92, z: 0.22 }),
    part(ball(0.12, 1, 1.08, 1, 1), SKIN, { x: r, y: 1.43 }),
    part(ball(0.13, 1.05, 0.8, 1.05, 1), HAIR, { x: r, y: 1.49, z: 0.03 }),
    part(ball(0.07, 1, 1, 1, 0), HAIR, { x: r, y: 1.6, z: 0.08 }),
    limb([r + 0.15, 1.24, 0], [r + 0.32, armsUp ? 1.65 : 1.2, -0.15], 0.05, 0.04, robe),
    limb([r - 0.15, 1.24, 0], [r - 0.3, armsUp ? 1.15 : 1.6, -0.12], 0.05, 0.04, robe),
    part(ball(0.045, 1, 1, 1, 0), SKIN, { x: r + 0.33, y: armsUp ? 1.7 : 1.22, z: -0.16 }),
    part(ball(0.045, 1, 1, 1, 0), SKIN, { x: r - 0.31, y: armsUp ? 1.15 : 1.65, z: -0.13 }),
  ];
  // tay áo rộng rủ xuống
  p.push(part(box(0.06, 0.22, 0.16), robe, { x: r + 0.27, y: armsUp ? 1.42 : 1.12, z: -0.1 }));
  p.push(part(box(0.06, 0.22, 0.16), robe, { x: r - 0.26, y: armsUp ? 1.08 : 1.38, z: -0.1 }));
  // hoa văn trắng trên yukata
  for (let i = 0; i < 6; i++) p.push(part(ball(0.035, 1, 1, 0.4, 0), WHITE, { x: r + Math.cos(i * 2.3) * 0.19, y: 0.35 + i * 0.12, z: Math.sin(i * 2.3) * 0.19 }));
  return p;
}

function dancerRing(r, n, seed, dir = 1) {
  // cả vòng là một mẫu: n người cách đều quanh tâm, cả vòng xoay bằng spinY
  const rnd = mulberry(seed), p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const g = dancer(r + (rnd() - 0.5) * 0.4, YUKATA[(i + seed) % YUKATA.length], OBI[i % OBI.length], i % 2 === 0);
    // vòng quay ngược thì người quay mặt lại để vẫn bước tới
    for (const q of g) {
      if (dir < 0) q.translate(-r, 0, 0).rotateY(Math.PI).translate(r, 0, 0);
      q.rotateY(a);
    }
    p.push(...g);
  }
  return merge(p);
}

function stallFrame(cloth, noren, p) {
  // khung sạp gỗ, quầy, mái vải sọc, rèm noren, đèn lồng treo hai góc
  for (const sx of [-1, 1]) for (const sz of [-0.7, 0.7]) p.push(part(box(0.1, 2.4, 0.1), WOOD, { x: sx * 1.3, y: 1.2, z: sz }));
  p.push(part(box(2.8, 0.9, 0.9), 0xb08a5a, { y: 0.45, z: 0.35 }));
  p.push(part(box(2.9, 0.06, 1.0), 0x9a7450, { y: 0.92, z: 0.35 }));
  for (let k = 0; k < 6; k++) {
    const g = box(0.5, 0.06, 1.9).rotateX(0.18);
    p.push(part(g, k % 2 ? WHITE : cloth, { x: -1.25 + k * 0.5, y: 2.5, z: 0.05 }));
  }
  for (let k = 0; k < 5; k++) p.push(part(box(0.5, 0.5, 0.03), noren, { x: -1.08 + k * 0.54, y: 2.05, z: 0.98 }));
  p.push(...chochin(-1.3, 1.75, 1.05, 0.18), ...chochin(1.3, 1.75, 1.05, 0.18));
  // người bán sau quầy
  p.push(part(cyl(0.18, 0.22, 0.7, 10), 0x3a3a4a, { y: 1.15, z: -0.35 }));
  p.push(part(ball(0.13, 1, 1.08, 1, 1), SKIN, { y: 1.65, z: -0.35 }));
  p.push(part(cyl(0.14, 0.14, 0.07, 10), WHITE, { y: 1.74, z: -0.35 }));
  p.push(part(box(0.38, 0.4, 0.03), WHITE, { y: 1.12, z: -0.13 })); // tạp dề
}

function yataiGoldfish() {
  const p = [];
  stallFrame(0x3a7ad8, 0x2a5aa8, p);
  p.push(part(box(2.2, 0.35, 1.2), 0x5ab0e0, { y: 0.2, z: 1.6 }));
  p.push(part(box(2.0, 0.02, 1.0), 0x7ad0f0, { y: 0.38, z: 1.6 }));
  const rnd = mulberry(5);
  for (let i = 0; i < 14; i++) p.push(part(ball(0.06, 1.8, 0.6, 1, 0), i % 4 ? 0xf05a20 : 0x2a2a2a, { x: (rnd() - 0.5) * 1.8, y: 0.4, z: 1.6 + (rnd() - 0.5) * 0.8 }));
  for (let i = 0; i < 4; i++) p.push(part(ball(0.13, 1, 1.2, 1, 1), 0xd8f0ff, { x: -0.9 + i * 0.6, y: 1.08, z: 0.6 }), part(ball(0.04, 1.6, 0.6, 1, 0), 0xf05a20, { x: -0.9 + i * 0.6, y: 1.05, z: 0.6 }));
  return merge(p);
}

function yataiTakoyaki() {
  const p = [];
  stallFrame(0xd83a2a, 0xd83a2a, p);
  p.push(part(box(1.6, 0.12, 0.6), 0x2a2a2a, { y: 1.0, z: 0.35 }));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) p.push(part(ball(0.07, 1, 0.8, 1, 0), 0xc87a3a, { x: -0.6 + i * 0.4, y: 1.1, z: 0.25 + j * 0.2 }));
  for (let i = 0; i < 4; i++) p.push(part(ball(0.18, 1, 0.5, 1, 1), 0xd8a060, { x: 0.3 + (i % 2) * 0.25, y: 1.4 + Math.floor(i / 2) * 0.3, z: -0.6, glow: 0 }));
  p.push(part(ball(0.35, 1, 0.8, 1, 1), 0xf0f0f4, { y: 2.0, z: -0.3, glow: 0.2 })); // hơi nóng
  return merge(p);
}

function yataiMask() {
  const p = [];
  stallFrame(0x2a8a5a, 0xf0a040, p);
  const C = [0xf4f0ea, 0xd83a2a, 0x3a8ad8, 0xf0c040, 0xf07ab0];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) {
    const x = -1.0 + i * 0.5, y = 1.35 + r * 0.45;
    p.push(part(ball(0.17, 1, 1.15, 0.5, 1), C[(i + r * 2) % 5], { x, y, z: 0.75 }));
    p.push(part(ball(0.03, 1, 1, 1, 0), 0x1e1a18, { x: x - 0.06, y: y + 0.04, z: 0.83 }), part(ball(0.03, 1, 1, 1, 0), 0x1e1a18, { x: x + 0.06, y: y + 0.04, z: 0.83 }));
    if ((i + r) % 2 === 0) p.push(part(cone(0.06, 0.16, 4), C[(i + r * 2) % 5], { x: x - 0.12, y: y + 0.22, z: 0.75 }), part(cone(0.06, 0.16, 4), C[(i + r * 2) % 5], { x: x + 0.12, y: y + 0.22, z: 0.75 }));
  }
  return merge(p);
}

function yataiApple() {
  const p = [];
  stallFrame(0xf07ab0, 0xf4f0ea, p);
  for (let i = 0; i < 12; i++) {
    const x = -1.1 + (i % 6) * 0.44, z = 0.15 + Math.floor(i / 6) * 0.35;
    p.push(part(cyl(0.012, 0.012, 0.35, 3), 0xe8dcc0, { x, y: 1.1, z }), part(ball(0.11, 1, 1, 1, 1), 0xe0202a, { x, y: 1.32, z }));
  }
  // bông gòn hồng cắm trên bó rơm
  p.push(part(cyl(0.12, 0.12, 0.5, 8), 0xd8c070, { x: 1.0, y: 1.2, z: 0.6 }));
  for (let i = 0; i < 4; i++) p.push(part(ball(0.18, 1, 1.1, 1, 1), 0xffc4dc, { x: 1.0 + Math.cos(i * 1.6) * 0.22, y: 1.6 + (i % 2) * 0.2, z: 0.6 + Math.sin(i * 1.6) * 0.22 }));
  return merge(p);
}

function kid(rnd) {
  // trẻ con yukata: tay xách túi cá vàng, tay cầm bông gòn hoặc bóng nước
  const robe = YUKATA[Math.floor(rnd() * YUKATA.length)];
  return merge([
    part(cone(0.2, 0.65, 10), robe, { y: 0.33 }),
    part(cyl(0.12, 0.15, 0.3, 10), robe, { y: 0.75 }),
    part(cyl(0.16, 0.16, 0.1, 10), 0xf0c040, { y: 0.62 }),
    part(ball(0.13, 1, 1.05, 1, 1), SKIN, { y: 1.04 }),
    part(ball(0.14, 1.05, 0.85, 1.05, 1), HAIR, { y: 1.1, z: -0.03 }),
    part(ball(0.12, 1, 1.15, 0.5, 1), 0xf4f0ea, { x: 0.12, y: 1.17, z: -0.07 }), // mặt nạ cáo đeo lệch
    limb([0.12, 0.88, 0], [0.22, 0.6, 0.05], 0.04, 0.035, robe),
    part(cyl(0.005, 0.005, 0.12, 3), 0xffffff, { x: 0.22, y: 0.54, z: 0.05 }),
    part(ball(0.09, 1, 1.25, 1, 1), 0xd8f0ff, { x: 0.22, y: 0.4, z: 0.05 }),
    part(ball(0.03, 1.6, 0.6, 1, 0), 0xf05a20, { x: 0.22, y: 0.38, z: 0.05 }),
    limb([-0.12, 0.88, 0], [-0.18, 0.95, 0.2], 0.04, 0.035, robe),
    part(cyl(0.01, 0.01, 0.3, 3), 0xe8dcc0, { x: -0.18, y: 1.08, z: 0.2 }),
    part(ball(0.13, 1, 1.1, 1, 1), 0xffc4dc, { x: -0.18, y: 1.28, z: 0.2 }),
  ]);
}

export function odoriModels() {
  const rnd = mulberry(7311);
  return {
    odoriGround: ground(), yagura: yagura(), lanternLines: lanternLines(), dancerIn: dancerRing(DANCE[0], 10, 1),
    dancerOut: dancerRing(DANCE[1], 15, 4, -1), yataiGoldfish: yataiGoldfish(), yataiTakoyaki: yataiTakoyaki(),
    yataiMask: yataiMask(), yataiApple: yataiApple(), festivalKid: kid(rnd),
  };
}

export function odoriSite(c, land = LAND, avoid = null, sites = [], clearings = [c]) {
  if (!isVillage(c) || (c.kind ?? 'village') !== 'village' || !hasRole(c, 'festival')) return null;
  const rnd = mulberry(Math.imul(Math.round(c.x), 1103515245) ^ Math.imul(Math.round(c.z), 2654435761) ^ 0x0b0d);
  if (!c.roles && rnd() > 0.25) return null;
  const m0 = land.masksAt(c.x, c.z);
  if (!c.roles && (m0.desert > 0.2 || m0.cold > 0.3)) return null;
  const axis = c.axis ?? Math.PI / 2, ux = Math.cos(axis), uz = Math.sin(axis);
  const side = SIZE + 3;
  const along = c.axis == null ? Math.sqrt(RING * RING - side * side) : (c.r ?? 0) + SIZE + 1;
  // Bãi tròn nằm sát một bên đầu phố, chừa đủ bề ngang cho người qua lại.
  const ends = c.axis == null ? [along, -along] : [along, -along, along - 6, -along + 6, along + 6, -along - 6];
  for (const end of ends) for (const sign of [1, -1]) {
    const gx = c.x + end * ux - sign * side * uz, gz = c.z + end * uz + sign * side * ux;
    if (clearings.some(v => Math.hypot(v.x - gx, v.z - gz) <= (v.r ?? 0) + SIZE || inField(v, gx, gz, SIZE))) continue;
    const h0 = land.heightAt(gx, gz);
    const center = land.masksAt(gx, gz);
    let ok = h0 > 0.5 && !(center.river > 0.04 || center.road > 0.05 || avoid?.(gx, gz));
    for (let i = 0; ok && i < 16; i++) {
      const b = (i / 16) * TAU;
      for (const r of [5, 10, SIZE]) {
        const x = gx + Math.cos(b) * r, z = gz + Math.sin(b) * r;
        const m = land.masksAt(x, z);
        if (m.river > 0.04 || (m.road ?? 0) > 0.05 || Math.abs(land.heightAt(x, z) - h0) > 0.5 || avoid?.(x, z)) { ok = false; break; }
      }
    }
    if (ok && !sites.some((s) => Math.hypot(s.wx - gx, s.wz - gz) < (s.radius ?? 0) + SIZE + 4)) return { x: gx, z: gz, a: Math.atan2(gz - c.z, gx - c.x), rnd };
  }
  return null;
}

export function planOdoriCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const out = [];
  for (const c of ctx.clearings ?? []) {
    const reach = Math.max(RING, (c.r ?? 0) + 2 * SIZE + 4);
    if (c.x < x0 - reach - 2 || c.x >= x0 + CELL + reach + 2 || c.z < z0 - reach - 2 || c.z >= z0 + CELL + reach + 2) continue;
    const site = odoriSite(c, land, ctx.avoid, ctx.sites ?? [], ctx.clearings);
    if (!site || site.x < x0 || site.x >= x0 + CELL || site.z < z0 || site.z >= z0 + CELL) continue;
    const rnd = site.rnd;
    const yaw = Math.atan2(c.x - site.x, c.z - site.z); // thang lầu (+z) nhìn về làng
    const samples = [land.heightAt(site.x, site.z)];
    for (let i = 0; i < 12; i++) {
      const b = (i / 12) * TAU;
      for (const r of [6, GROUND]) samples.push(land.heightAt(site.x + Math.cos(b) * r, site.z + Math.sin(b) * r));
    }
    const y = Math.max(...samples) + 0.04;
    const at = (type, x, z, ry, extra = {}) => out.push({ type, x, y, z, yaw: ry, ...extra });
    at('odoriGround', site.x, site.z, yaw);
    at('yagura', site.x, site.z, yaw);
    at('lanternLines', site.x, site.z, yaw);
    at('dancerIn', site.x, site.z, rnd() * TAU);
    at('dancerOut', site.x, site.z, rnd() * TAU);
    // sạp hàng ở cung xa làng, quay mặt vào giữa bãi
    const kinds = ['yataiGoldfish', 'yataiTakoyaki', 'yataiMask', 'yataiApple', 'yataiGoldfish', 'yataiTakoyaki'];
    const back = yaw + Math.PI;
    for (let i = 0; i < 6; i++) {
      const a = back + (i - 2.5) * 0.42, r = 11.2;
      const x = site.x + Math.sin(a) * r, z = site.z + Math.cos(a) * r;
      at(kinds[(i + Math.floor(rnd() * 4)) % kinds.length], x, z, a + Math.PI);
    }
    for (let i = 0; i < 8; i++) {
      const a = rnd() * TAU, r = 9.3 + rnd() * 0.8;
      at('festivalKid', site.x + Math.sin(a) * r, site.z + Math.cos(a) * r, a + Math.PI + (rnd() - 0.5), { s: 0.9 + rnd() * 0.25 });
    }
  }
  return out;
}

export class BonOdori extends CellScatter {
  constructor(settlements = {}, avoid = null) {
    super({ name: 'BonOdori', geos: odoriModels(), caps: CAPS, cell: CELL, range: 260, fade: 200,
      anim: { dancerIn: { spinY: 0.16 }, dancerOut: { spinY: -0.11 } } });
    this.ctx = { ...settlements, avoid };
  }

  plan(cx, cz) {
    return planOdoriCell(cx, cz, this.ctx);
  }
}
