// Chùa làng có tháp năm tầng (五重塔): sân sỏi trắng viền đá, cổng tam môn đỏ treo đèn lồng giấy lớn, lối đá dẫn vào
// chính điện mái ngói xám cong vút có chuông lắc và hòm công đức, tháp năm tầng tường trắng cột đỏ với chóp sorin chín
// vòng vàng, gác chuông có quả chuông đồng và khúc gỗ thỉnh chuông, lư hương đồng, đèn đá kasuga dọc lối, ba cây anh
// đào có cánh hoa xoay bay quanh tán, một nhà sư và hai người chắp tay khấn.
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { merge, part } from './models.js';
import { CellScatter, TAU } from './scatter.js';
import { ball, box, cone, cyl, limb, pagodaRoof } from './wonderkit.js';
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 40;
export const LAND = { heightAt, masksAt };
export const RING = 56; // vành ưu tiên để tìm nền chùa
export const SIZE = 13; // bán kính khu chùa
export const PAD = [20, 26]; // sân chùa (rộng u × dài v)

export const CAPS = {
  templeYard: 120, sanmon: 120, hondo: 120, pagoda: 120, shoro: 120, jokoro: 120, kasuga: 600, sakura: 360,
  petals: 360, monk: 120, worshipper: 240, stepStone: 2400,
};

const RED = 0xc8402c, WHITE = 0xf2ece0, ROOF = 0x4a525c, GOLD = 0xe0b040, BRONZE = 0x5a7a62, STONE = 0xa8a498;
const STONE_DARK = 0x847f74, WOOD = 0x7a5a3c, GRAVEL = 0xe4e0d4, SKIN = 0xf2cfa8, HAIR = 0x2a1e1a;
const SAKURA = [0xffbccb, 0xff9db6, 0xffd6df, 0xfaaabd];

function yard() {
  const [W, L] = PAD;
  const p = [part(box(W, 1.2, L), STONE_DARK, { y: -0.62 }), part(box(W - 0.6, 0.05, L - 0.6), GRAVEL, { y: 0.0 })];
  // vân sỏi cào ngang
  for (let i = 0; i < 22; i++) p.push(part(box(W - 1.2, 0.012, 0.05), 0xcac6b8, { y: 0.03, z: -L / 2 + 1 + i * 1.1 }));
  // viền đá gờ quanh sân
  for (const s of [-1, 1]) {
    p.push(part(box(W, 0.3, 0.4), STONE, { y: 0.05, z: s * (L / 2 - 0.2) }));
    p.push(part(box(0.4, 0.3, L), STONE, { x: s * (W / 2 - 0.2), y: 0.05 }));
  }
  return merge(p);
}

function stepStone() {
  return merge([part(box(1.5, 0.12, 0.8), STONE, { y: 0.06 })]);
}

function chochin(r, h, y, z = 0, x = 0) {
  // đèn lồng giấy đỏ có đai đen trên dưới, sáng về đêm
  return [
    part(ball(r, 1, h / (2 * r), 1, 2), 0xe0402a, { x, y, z, glow: 0.6 }),
    part(cyl(r * 0.62, r * 0.62, h * 0.08, 14), 0x1e1a18, { x, y: y + h * 0.48, z }),
    part(cyl(r * 0.62, r * 0.62, h * 0.08, 14), 0x1e1a18, { x, y: y - h * 0.48, z }),
    part(cyl(r * 1.003, r * 1.003, h * 0.12, 14), 0x1e1a18, { x, y, z }),
  ];
}

function sanmon() {
  // cổng tam môn: bốn cột đỏ, xà ngang, mái ngói, đèn lồng lớn ở giữa
  const p = [];
  for (const x of [-2.2, 2.2]) for (const z of [-0.9, 0.9]) {
    p.push(part(cyl(0.2, 0.22, 4.2, 10), RED, { x, y: 2.1, z }));
    p.push(part(box(0.6, 0.3, 0.6), STONE, { x, y: 0.15, z }));
  }
  for (const z of [-0.9, 0.9]) p.push(part(box(5.2, 0.32, 0.3), RED, { y: 3.6, z }), part(box(5.2, 0.22, 0.26), RED, { y: 4.15, z }));
  for (const x of [-2.2, 2.2]) p.push(part(box(0.3, 0.3, 2.2), RED, { x, y: 4.15 }));
  p.push(part(box(5.4, 0.35, 2.6), 0x8a4a34, { y: 4.45 })); // khung đấu củng
  p.push(...pagodaRoof(7.2, 1.5, 4.2, ROOF, 4.6, { tip: GOLD }));
  p.push(...chochin(0.75, 1.9, 2.45));
  p.push(part(cyl(0.03, 0.03, 0.4, 4), 0x1e1a18, { y: 3.6 }));
  return merge(p);
}

function hondo() {
  // chính điện: nền đá cao, sàn gỗ, cột đỏ, vách trắng, mái lớn, bậc thang, chuông lắc suzu, hòm công đức
  const p = [part(box(11, 1.0, 8.6), STONE, { y: 0.5 }), part(box(10.4, 0.2, 8.0), WOOD, { y: 1.1 })];
  p.push(part(box(8.4, 3.6, 6.0), WHITE, { y: 3.0 }));
  for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) for (const z of [-3.6, 3.6]) p.push(part(cyl(0.18, 0.18, 3.9, 8), RED, { x, y: 3.1, z }));
  for (const z of [-3.6, 3.6]) p.push(part(cyl(0.18, 0.18, 3.9, 8), RED, { x: 0, y: 3.1, z }));
  for (const x of [-4.6, 4.6]) p.push(part(cyl(0.18, 0.18, 3.9, 8), RED, { x, y: 3.1, z: 0 }));
  p.push(part(box(9.8, 0.3, 7.8), RED, { y: 5.1 })); // xà đầu cột
  p.push(part(box(10.4, 0.4, 8.4), 0x8a4a34, { y: 5.45 }));
  // cửa lưới gỗ phía trước
  for (const x of [-2.8, 0, 2.8]) {
    p.push(part(box(2.0, 2.8, 0.06), 0x9a6a40, { x, y: 2.75, z: 3.03 }));
    for (let k = 0; k < 7; k++) p.push(part(box(2.0, 0.04, 0.08), 0x6a4a2a, { x, y: 1.55 + k * 0.4, z: 3.06 }));
    for (let k = 0; k < 6; k++) p.push(part(box(0.04, 2.8, 0.08), 0x6a4a2a, { x: x - 0.85 + k * 0.34, y: 2.75, z: 3.06 }));
  }
  // hiên và lan can
  p.push(part(box(10.4, 0.08, 0.06), RED, { y: 1.75, z: 4.05 }));
  for (let x = -5; x <= 5; x += 1.25) if (Math.abs(x) > 1.6) p.push(part(box(0.06, 0.6, 0.06), RED, { x, y: 1.45, z: 4.05 }));
  // bậc thang giữa
  for (let k = 0; k < 4; k++) p.push(part(box(3.0, 0.25, 0.4), STONE_DARK, { y: 0.125 + k * 0.25, z: 4.3 + (3 - k) * 0.38 + 0.2 }));
  // mái hai tầng: mái chính và mái hiên trước (kohai)
  p.push(...pagodaRoof(14.5, 2.8, 11.5, ROOF, 5.6, { tip: GOLD }));
  p.push(part(box(2.2, 0.8, 0.3), GOLD, { y: 8.85 })); // đầu sống mái
  p.push(part(box(4.8, 0.2, 2.2).rotateX(0.32), ROOF, { y: 4.6, z: 4.6 }));
  // chuông lắc và dây đỏ trắng
  p.push(part(ball(0.28, 1, 1, 1, 1), GOLD, { y: 4.0, z: 4.6 }));
  p.push(limb([0, 3.75, 4.6], [0.02, 1.45, 4.85], 0.05, 0.05, 0xd8402a, {}, 6));
  p.push(limb([0.06, 3.75, 4.6], [0.08, 1.5, 4.85], 0.03, 0.03, 0xf4f0ea, {}, 6));
  // hòm công đức saisen
  p.push(part(box(1.8, 0.7, 0.8), 0x6a4a2a, { y: 0.35, z: 6.2 }));
  for (let k = 0; k < 6; k++) p.push(part(box(0.08, 0.04, 0.7), 0x3a2a1a, { x: -0.7 + k * 0.28, y: 0.72, z: 6.2 }));
  // đèn lồng treo hai bên
  for (const x of [-3.6, 3.6]) p.push(...chochin(0.32, 0.8, 4.3, 4.0, x));
  return merge(p);
}

function pagoda() {
  // tháp năm tầng: nền đá, thân thu nhỏ dần, cột đỏ, cửa, mái ngói cong và chóp sorin
  const p = [part(box(6.0, 0.8, 6.0), STONE, { y: 0.4 }), part(box(5.4, 0.15, 5.4), STONE_DARK, { y: 0.87 })];
  let y = 0.95;
  for (let i = 0; i < 5; i++) {
    const w = 4.0 - i * 0.42, h = i === 0 ? 2.5 : 1.75;
    p.push(part(box(w, h, w), WHITE, { y: y + h / 2 }));
    for (const s of [-1, 1]) for (const t of [-1, 0, 1]) {
      p.push(part(box(0.16, h, 0.16), RED, { x: s * w / 2, y: y + h / 2, z: t * w / 2 }));
      p.push(part(box(0.16, h, 0.16), RED, { x: t * w / 2, y: y + h / 2, z: s * w / 2 }));
    }
    // cửa và song cửa sổ bốn mặt
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, cx = Math.sin(a) * (w / 2 + 0.03), cz = Math.cos(a) * (w / 2 + 0.03);
      const door = box(w * 0.32, h * 0.62, 0.05);
      door.rotateY(a);
      p.push(part(door, 0x9a5a2a, { x: cx, y: y + h * 0.42, z: cz }));
      const band = box(w + 0.1, 0.12, 0.06);
      band.rotateY(a);
      p.push(part(band, RED, { x: cx, y: y + h - 0.1, z: cz }));
    }
    // lan can ban công từ tầng hai
    if (i > 0) {
      const rw = w + 0.7;
      p.push(part(box(rw, 0.1, rw), 0x8a4a34, { y: y + 0.05 }));
      for (const s of [-1, 1]) {
        p.push(part(box(rw, 0.06, 0.06), RED, { y: y + 0.45, z: s * rw / 2 }));
        p.push(part(box(0.06, 0.06, rw), RED, { x: s * rw / 2, y: y + 0.45 }));
      }
    }
    // tầng đấu củng dưới mái
    p.push(part(box(w + 0.5, 0.3, w + 0.5), 0x8a4a34, { y: y + h + 0.15 }));
    p.push(part(box(w + 0.9, 0.12, w + 0.9), RED, { y: y + h + 0.34 }));
    const rw = w * 1.85;
    p.push(...pagodaRoof(rw, 0.85, rw, ROOF, y + h + 0.38, { tip: GOLD, ridge: false }));
    // chuông gió nhỏ treo bốn góc mái
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      p.push(part(cone(0.1, 0.2, 6), GOLD, { x: sx * rw * 0.5, y: y + h + 0.2, z: sz * rw * 0.5 }));
    }
    y += h + 1.15;
  }
  // chóp sorin: bát úp, cột đồng, chín vòng, lửa suien, ngọc hōju
  p.push(part(box(1.1, 0.35, 1.1), BRONZE, { y: y - 0.1 }));
  p.push(part(ball(0.48, 1, 0.6, 1, 1), BRONZE, { y: y + 0.25 }));
  p.push(part(cyl(0.09, 0.11, 4.2, 8), GOLD, { y: y + 2.4 }));
  for (let k = 0; k < 9; k++) p.push(part(new THREE.TorusGeometry(0.34 - k * 0.012, 0.06, 5, 14).rotateX(Math.PI / 2), GOLD, { y: y + 0.9 + k * 0.3 }));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    p.push(limb([0, y + 3.75, 0], [Math.cos(a) * 0.35, y + 4.2, Math.sin(a) * 0.35], 0.05, 0.02, GOLD, {}, 4));
  }
  p.push(part(ball(0.2, 1, 1.25, 1, 1), GOLD, { y: y + 4.6 }));
  return merge(p);
}

function shoro() {
  // gác chuông: bốn chân đỏ hơi choãi, mái ngói, chuông đồng treo, khúc gỗ thỉnh chuông treo dây
  const p = [part(box(4.2, 0.6, 4.2), STONE, { y: 0.3 })];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    p.push(limb([sx * 1.55, 0.6, sz * 1.55], [sx * 1.25, 4.0, sz * 1.25], 0.16, 0.14, RED, {}, 8));
  }
  for (const s of [-1, 1]) {
    p.push(part(box(3.0, 0.22, 0.22), RED, { y: 3.9, z: s * 1.25 }), part(box(0.22, 0.22, 3.0), RED, { x: s * 1.25, y: 3.9 }));
    p.push(part(box(3.4, 0.14, 0.14), RED, { y: 1.3, z: s * 1.42 }), part(box(0.14, 0.14, 3.4), RED, { x: s * 1.42, y: 1.3 }));
  }
  p.push(part(box(3.6, 0.3, 3.6), 0x8a4a34, { y: 4.15 }));
  p.push(...pagodaRoof(5.4, 1.4, 5.4, ROOF, 4.3, { tip: GOLD }));
  // chuông đồng: thân trụ, vai bo tròn, núm vú, vòng chân
  p.push(part(cyl(0.62, 0.68, 1.5, 18), BRONZE, { y: 2.65 }));
  p.push(part(ball(0.62, 1, 0.5, 1, 2), BRONZE, { y: 3.4 }));
  p.push(part(cyl(0.72, 0.72, 0.12, 18), 0x4a6a52, { y: 1.95 }));
  p.push(part(cyl(0.7, 0.7, 0.07, 18), 0x4a6a52, { y: 2.6 }));
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    for (const yy of [3.0, 3.2]) p.push(part(ball(0.045, 1, 1, 1, 0), 0x7a9a7a, { x: Math.cos(a) * 0.64, y: yy, z: Math.sin(a) * 0.64 }));
  }
  p.push(part(new THREE.TorusGeometry(0.16, 0.05, 6, 10), BRONZE, { y: 3.82 }));
  // khúc gỗ shumoku treo ngang
  p.push(part(cyl(0.16, 0.16, 1.8, 10).rotateZ(Math.PI / 2), 0xb08a5a, { x: 1.55, y: 2.55 }));
  for (const x of [1.0, 2.1]) p.push(limb([x, 2.6, 0], [x, 3.85, 0], 0.02, 0.02, 0xe8dcc0, {}, 4));
  return merge(p);
}

function jokoro() {
  // lư hương đồng ba chân, mái nhỏ, khói hương tỏa (glow nhạt)
  const p = [part(cyl(0.6, 0.5, 0.3, 12), STONE, { y: 0.15 })];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    p.push(limb([Math.cos(a) * 0.5, 0.3, Math.sin(a) * 0.5], [Math.cos(a) * 0.45, 0.75, Math.sin(a) * 0.45], 0.07, 0.06, BRONZE, {}, 5));
  }
  p.push(part(cyl(0.68, 0.48, 0.6, 14), BRONZE, { y: 1.05 }));
  p.push(part(cyl(0.6, 0.6, 0.05, 14), 0x9a8a70, { y: 1.36 }));
  for (let k = 0; k < 7; k++) p.push(part(cyl(0.012, 0.012, 0.35, 3), 0x8a3a2a, { x: Math.cos(k) * 0.25, y: 1.55, z: Math.sin(k * 1.7) * 0.2 }));
  for (const s of [-1, 1]) p.push(part(new THREE.TorusGeometry(0.14, 0.035, 5, 10), BRONZE, { x: s * 0.72, y: 1.15 }));
  for (const x of [-0.55, 0.55]) p.push(part(cyl(0.05, 0.05, 1.0, 6), BRONZE, { x, y: 1.85 }));
  p.push(...pagodaRoof(1.7, 0.5, 1.7, BRONZE, 2.3, { tip: GOLD }));
  p.push(part(ball(0.12, 1, 1.3, 1, 1), GOLD, { y: 2.95 }));
  for (let k = 0; k < 5; k++) p.push(part(ball(0.16 + k * 0.05, 1, 1.1, 1, 1), 0xe8e8ee, { x: Math.sin(k * 1.3) * 0.15, y: 1.6 + k * 0.38, z: Math.cos(k * 1.1) * 0.1, glow: 0.15 }));
  return merge(p);
}

function kasuga() {
  // đèn đá kasuga: đế, cột tròn, bệ, hộp đèn sáu mặt có cửa sáng, mái cong, ngọc
  return merge([
    part(cyl(0.42, 0.48, 0.25, 6), STONE, { y: 0.125 }),
    part(cyl(0.34, 0.4, 0.18, 6), STONE, { y: 0.34 }),
    part(cyl(0.13, 0.15, 1.1, 10), STONE, { y: 0.98 }),
    part(cyl(0.38, 0.24, 0.2, 6), STONE, { y: 1.62 }),
    part(cyl(0.26, 0.26, 0.5, 6), STONE, { y: 1.97 }),
    part(cyl(0.2, 0.2, 0.3, 6), 0xffdf8a, { y: 1.97, glow: 1 }),
    part(cone(0.55, 0.35, 6), STONE, { y: 2.4 }),
    part(cyl(0.1, 0.12, 0.12, 6), STONE, { y: 2.63 }),
    part(ball(0.12, 1, 1.3, 1, 0), STONE, { y: 2.8 }),
    part(ball(0.2, 1, 0.3, 1, 0), 0x6a8a3a, { x: 0.15, y: 0.26, z: 0.2 }), // rêu
  ]);
}

export function sakura(rnd) {
  const bark = 0x4a3430, p = [limb([0, 0, 0], [0.3, 2.0, 0.1], 0.26, 0.2, bark, {}, 7)];
  const tips = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + rnd() * 0.5, d = 1.6 + rnd() * 0.9, top = [Math.cos(a) * d + 0.3, 3.2 + rnd() * 0.9, Math.sin(a) * d];
    p.push(limb([0.3, 2.0, 0.1], top, 0.13, 0.06, bark, {}, 6));
    tips.push(top);
  }
  tips.push([0.3, 4.4, 0.1]);
  for (const [x, y, z] of tips) {
    for (let k = 0; k < 4; k++) {
      p.push(part(ball(0.75 + rnd() * 0.45, 1, 0.72, 1, 1), SAKURA[(k + Math.floor(rnd() * 4)) % 4], { x: x + (rnd() - 0.5) * 1.3, y: y + (rnd() - 0.3) * 0.8, z: z + (rnd() - 0.5) * 1.3 }));
    }
  }
  // thảm cánh hoa rụng dưới gốc
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, d = 0.6 + rnd() * 3;
    p.push(part(cyl(0.12, 0.12, 0.01, 5), SAKURA[i % 4], { x: Math.cos(a) * d, y: 0.03, z: Math.sin(a) * d }));
  }
  return merge(p);
}

export function petals(rnd) {
  // cánh hoa lượn quanh tán, cả cụm xoay chậm quanh gốc cây
  const p = [];
  for (let i = 0; i < 60; i++) {
    const a = rnd() * TAU, d = 1.2 + rnd() * 3.4, y = 0.4 + rnd() * 4.2;
    const g = box(0.13, 0.01, 0.09).rotateX(rnd() * 3).rotateZ(rnd() * 3);
    p.push(part(g, SAKURA[i % 4], { x: Math.cos(a) * d, y, z: Math.sin(a) * d }));
  }
  return merge(p);
}

function monk() {
  // nhà sư: áo đen, cà sa vàng nghệ chéo vai, đầu cạo, tay lần tràng hạt
  const ROBE = 0x2a2a30, KESA = 0xd89030;
  const p = [
    part(cone(0.32, 1.0, 12), ROBE, { y: 0.5 }),
    part(cyl(0.17, 0.24, 0.5, 10), ROBE, { y: 1.15 }),
    part(box(0.5, 0.75, 0.05).rotateZ(0.5), KESA, { x: 0.02, y: 1.0, z: 0.2 }),
    part(cyl(0.25, 0.3, 0.35, 10), KESA, { y: 0.75 }),
    part(ball(0.14, 1, 1.08, 1, 1), SKIN, { y: 1.55 }),
    part(ball(0.13, 1.03, 0.6, 1.03, 1), 0x8a7a6a, { y: 1.62, z: -0.01 }), // đầu cạo xanh nhạt
    limb([0.18, 1.3, 0], [0.06, 1.12, 0.24], 0.06, 0.05, ROBE),
    limb([-0.18, 1.3, 0], [-0.06, 1.12, 0.24], 0.06, 0.05, ROBE),
    part(ball(0.06, 1, 1, 1, 0), SKIN, { y: 1.12, z: 0.27 }),
  ];
  for (let k = 0; k < 10; k++) p.push(part(ball(0.025, 1, 1, 1, 0), 0x6a2a1a, { x: Math.cos(k * 0.6) * 0.08, y: 1.0 - Math.sin(k * 0.3) * 0.1, z: 0.3 }));
  for (const s of [-1, 1]) p.push(part(ball(0.025, 1, 0.6, 1, 0), HAIR, { x: s * 0.05, y: 1.56, z: 0.13 })); // mắt nhắm
  return merge(p);
}

function worshipper() {
  // người khấn: kimono hoa, obi, tóc búi, hai tay chắp trước ngực
  const KIMONO = 0xe87aa0;
  const p = [
    part(cone(0.26, 0.9, 12), KIMONO, { y: 0.45 }),
    part(cyl(0.15, 0.2, 0.42, 10), KIMONO, { y: 1.05 }),
    part(cyl(0.21, 0.21, 0.16, 10), 0xe0b040, { y: 0.86 }),
    part(box(0.26, 0.22, 0.1), 0xe0b040, { y: 0.88, z: -0.22 }),
    part(ball(0.12, 1, 1.08, 1, 1), SKIN, { y: 1.4 }),
    part(ball(0.13, 1.05, 0.8, 1.05, 1), HAIR, { y: 1.46, z: -0.03 }),
    part(ball(0.08, 1, 1, 1, 0), HAIR, { y: 1.58, z: -0.08 }),
    part(cyl(0.01, 0.01, 0.22, 4).rotateZ(1.2), 0xe0b040, { y: 1.6, z: -0.08 }),
    limb([0.15, 1.2, 0], [0.02, 1.15, 0.22], 0.05, 0.04, KIMONO),
    limb([-0.15, 1.2, 0], [-0.02, 1.15, 0.22], 0.05, 0.04, KIMONO),
    part(box(0.07, 0.16, 0.05), SKIN, { y: 1.24, z: 0.25 }),
  ];
  for (let i = 0; i < 8; i++) p.push(part(ball(0.035, 1, 1, 0.4, 0), 0xfaf0f4, { x: Math.cos(i * 2.1) * 0.18, y: 0.3 + i * 0.09, z: Math.sin(i * 2.1) * 0.18 + 0.04 }));
  return merge(p);
}

export function templeModels() {
  const rnd = mulberry(5803);
  return {
    templeYard: yard(), sanmon: sanmon(), hondo: hondo(), pagoda: pagoda(), shoro: shoro(), jokoro: jokoro(),
    kasuga: kasuga(), sakura: sakura(rnd), petals: petals(rnd), monk: monk(), worshipper: worshipper(), stepStone: stepStone(),
  };
}

export function templeSite(c, land = LAND, avoid = null, sites = [], clearings = [c]) {
  if (!isVillage(c) || (c.kind ?? 'village') !== 'village' || !hasRole(c, 'temple')) return null;
  const rnd = mulberry(Math.imul(Math.round(c.x), 2246822519) ^ Math.imul(Math.round(c.z), 3266489917) ^ 0x7e3a);
  if (!c.roles && rnd() > 0.24) return null;
  const m0 = land.masksAt(c.x, c.z);
  if (m0.desert > 0.2 || (!c.roles && m0.cold > 0.3)) return null;
  const uphill = c.hill?.a ?? Math.PI / 2, base = land.heightAt(c.x, c.z);
  const footprint = Math.hypot(PAD[0], PAD[1]) / 2;
  for (const distance of [RING, RING - 7, RING + 7, RING - 14, RING + 14, RING - 21]) {
    for (const turn of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
      const a = uphill + turn * Math.PI / 12;
      const gx = c.x + Math.cos(a) * distance, gz = c.z + Math.sin(a) * distance;
      if (clearings.some(v => Math.hypot(v.x - gx, v.z - gz) <= (v.r ?? 0) + footprint || inField(v, gx, gz, footprint))
        || sites.some(s => Math.hypot(s.wx - gx, s.wz - gz) < (s.radius ?? 0) + footprint)) continue;
      const h0 = land.heightAt(gx, gz), ux = Math.cos(a), uz = Math.sin(a);
      let lo = h0, hi = h0, ok = h0 > 0.5 && h0 >= base;
      for (let i = -3; ok && i <= 3; i++) for (let j = -3; ok && j <= 3; j++) {
        const u = i * PAD[0] / 6, v = j * PAD[1] / 6;
        const x = gx - uz * u + ux * v, z = gz + ux * u + uz * v;
        const ground = land.heightAt(x, z), m = land.masksAt(x, z);
        lo = Math.min(lo, ground);
        hi = Math.max(hi, ground);
        ok = ground > 0.4 && hi - lo <= 1.2 && !(m.river > 0.04 || m.road > 0.05 || avoid?.(x, z));
      }
      if (ok) return { x: gx, z: gz, a, rnd };
    }
  }
  return null;
}

export function planTempleCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const out = [];
  for (const c of ctx.clearings ?? []) {
    if (c.x < x0 - RING - 14 || c.x >= x0 + CELL + RING + 14 || c.z < z0 - RING - 14 || c.z >= z0 + CELL + RING + 14) continue;
    const site = templeSite(c, land, ctx.avoid, ctx.sites ?? [], ctx.clearings);
    // chỗ chùa chọn độc lập với ô; chỉ ô chứa tâm chùa mới đặt
    if (!site || site.x < x0 || site.x >= x0 + CELL || site.z < z0 || site.z >= z0 + CELL) continue;
    const rnd = site.rnd;
    const yaw = Math.atan2(c.x - site.x, c.z - site.z); // cổng (+v) nhìn về làng
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const at = (u, v) => [site.x + ca * u + sa * v, site.z - sa * u + ca * v];
    const [W, L] = PAD;
    const samples = [];
    for (const u of [-W / 2, 0, W / 2]) for (const v of [-L / 2, -L / 4, 0, L / 4, L / 2]) samples.push(land.heightAt(...at(u, v)));
    const padY = Math.max(...samples) + 0.03;
    const put = (type, u, v, dyaw = 0, extra = {}) => {
      const [x, z] = at(u, v);
      const it = { type, x, y: padY, z, yaw: yaw + dyaw, ...extra };
      out.push(it);
      return it;
    };
    put('templeYard', 0, 0);
    put('sanmon', 0, 11.6);
    put('hondo', 0, -7.4);
    put('pagoda', 6.2, 1.4);
    put('shoro', -6.4, 2.8);
    put('jokoro', 0, -0.2);
    for (let v = 9.6; v > -1; v -= 1.15) put('stepStone', 0, v, (rnd() - 0.5) * 0.08, { y: padY + 0.01 });
    for (const [u, v] of [[-1.8, 8.5], [1.8, 8.5], [-1.8, 4.5], [1.8, 4.5], [-4.6, -2.0], [4.6, -2.0]]) put('kasuga', u, v, rnd() * 0.3);
    for (const [u, v, s] of [[-7.2, 9.2, 1.1], [7.4, 9.6, 1.0], [-7.6, -4.8, 1.2]]) {
      const ry = rnd() * TAU;
      put('sakura', u, v, ry, { s });
      put('petals', u, v, ry, { s });
    }
    put('monk', -4.6, 2.9, -Math.PI / 2);
    put('worshipper', -0.35, -1.6, Math.PI);
    put('worshipper', 0.45, -1.9, Math.PI, { s: 0.85 });
  }
  return out;
}

export class Temple extends CellScatter {
  constructor(settlements = {}, avoid = null) {
    super({ name: 'Temple', geos: templeModels(), caps: CAPS, cell: CELL, range: 260, fade: 200,
      anim: { petals: { spinY: 0.22 } } });
    this.ctx = { ...settlements, avoid };
  }

  plan(cx, cz) {
    return planTempleCell(cx, cz, this.ctx);
  }
}
