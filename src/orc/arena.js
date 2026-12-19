// Khu 3 — Đấu trường (x ≈ 0, z ≈ -75) và 4 đại sảnh nhà dài xung quanh.
// Vòng 4 sẽ bổ sung khán giả, chi tiết khung ngà, lỗ khói và sân cát.
import * as THREE from 'three';
import { part, merge } from '../models.js';
import { box, cyl, tusk, C, TAU } from './common.js';

export function models() {
  // Đấu trường bầu dục: tường gỗ tối, khán đài, sân cát, cổng nam, vòng ngà và cờ đỏ
  const arenaParts = [part(cyl(1, 1, 0.35, 28).scale(8, 1, 6), C.sand, { y: 0.15 })];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    if (Math.abs(a - Math.PI) < 0.2) continue; // cổng phía nam (+z)
    const ry = Math.atan2(Math.sin(a) * 10, Math.cos(a) * 8);
    for (const [rx, rz, h, w, col] of [
      [9, 7, 1.8, 2.2, 0x6b5440],
      [10, 8, 2.8, 2.5, 0x5a4532],
      [11.2, 9.2, 4.2, 2.8, C.darkTimber],
    ]) {
      arenaParts.push(part(box(w, h, 1.1), col, { x: Math.sin(a) * rx, y: h / 2, z: -Math.cos(a) * rz, ry: -ry }));
    }
    if (i % 4 === 0) arenaParts.push(part(box(1.1, 2.6, 0.12), C.red, { x: Math.sin(a) * 11.9, y: 2.6, z: -Math.cos(a) * 9.9, ry: -ry }));
    if (i % 3 === 1) arenaParts.push(...tusk(Math.sin(a) * 12.6, 0, -Math.cos(a) * 10.6, 7.5, 0.55, Math.atan2(Math.sin(a), -Math.cos(a)), 1.5));
  }
  const arena = merge(arenaParts);

  // Nhà dài da thú mái cong cao, ngà ở cửa, lỗ khói
  const longRoof = new THREE.CylinderGeometry(3, 3, 10, 10, 1, false, 0, Math.PI)
    .rotateZ(Math.PI / 2)
    .rotateX(Math.PI / 2)
    .rotateY(Math.PI / 2)
    .scale(1, 1.5, 1);
  const longhouse = merge([
    part(box(9.2, 0.5, 5.2), C.stone, { y: 0.25 }),
    part(box(8.6, 2, 4.4), C.hideDark, { y: 1.4 }),
    part(longRoof, 0xffffff, { y: 2.3, tint: 1 }),
    part(box(1.4, 1.6, 0.15), 0x2a120a, { y: 1.1, z: 2.25, glow: 1 }),
    part(box(1, 0.6, 1), C.darkTimber, { y: 6.8 }),
    ...tusk(-1.6, 0, 3.2, 4.6, 0.32, Math.PI / 2, 1.6),
    ...tusk(1.6, 0, 3.2, 4.6, 0.32, -Math.PI / 2, 1.6),
    part(box(0.9, 2.2, 0.1), C.red, { x: -3, y: 2.2, z: 2.3 }),
    part(box(0.9, 2.2, 0.1), C.red, { x: 3, y: 2.2, z: 2.3 }),
  ]);

  return { arena, longhouse };
}

export function place(ctx) {
  // Đấu trường ở giữa phía bắc, cổng hướng nam về đường chính và chợ
  const ar = ctx.spot(0, -75, 18, 12, true) ?? [0, -75];
  ctx.reserve(ar[0], ar[1], 22, 'arena');
  ctx.put('arena', ar[0], ar[1], 0, 1.45, 0xffffff, ctx.foot(ar[0], ar[1], 14) - 0.1);
  for (const s of [-1, 1]) ctx.put('banner', ar[0] + s * 5.2, ar[1] + 16.5, 0, 1.15);

  // Bốn đại sảnh nhà dài quanh đấu trường theo quy hoạch
  const hideRoofs = [0x8e4a2c, 0x9a6a44, 0x7c3a24, 0xa8743f];
  for (const [x, z] of [[-45, -85], [35, -100], [55, -60], [-40, -55]]) {
    const p = ctx.spot(x, z, 6.2, 10) ?? [x, z];
    ctx.reserve(p[0], p[1], 6.8, 'longhouse');
    ctx.put('longhouse', p[0], p[1], ctx.face(p[0], p[1], ar[0], ar[1]), 1.15, hideRoofs[Math.floor(ctx.rnd() * 4)]);
  }
}
