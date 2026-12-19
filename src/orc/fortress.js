// Khu 1 — Pháo đài chúa trên gò đá đông bắc (x ≈ +120, z ≈ -95).
// Bản thô giữ hình khối cũ, vòng 2 sẽ làm chi tiết tường bám mép gò, bậc thang, tháp góc.
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, hipRoof, tusk, C } from './common.js';

export function models() {
  const fortress = merge([
    part(box(30, 5, 22), C.rock, { y: 1.5 }),
    part(box(22, 4, 15), C.stone, { y: 6, z: -2 }),
    ...Array.from({ length: 8 }, (_, k) => part(box(6, k + 1, 1.6), 0x8a8278, { y: (k + 1) / 2 - 1, z: 18 - k * 1.5 })),
    part(box(14, 6, 9), C.darkTimber, { y: 11, z: -3 }),
    part(hipRoof(16, 3.4, 11), C.red, { y: 15.7, z: -3 }),
    part(ball(2.6, 1, 0.85, 1.2), C.bone, { y: 16.2, z: 2.4 }),
    ...[-1, 1].map((s) => part(box(0.8, 0.7, 0.3), 0x1a0d08, { x: s * 1.1, y: 16.6, z: 5.3, glow: 1 })),
    ...tusk(-2.3, 16.4, 2, 7, 0.65, -Math.PI / 2, 2.2),
    ...tusk(2.3, 16.4, 2, 7, 0.65, Math.PI / 2, 2.2),
    ...tusk(-5.5, 0, 17, 11, 0.9, Math.PI / 2, 1.7),
    ...tusk(5.5, 0, 17, 11, 0.9, -Math.PI / 2, 1.7),
    ...[-1, 1].flatMap((s) => [
      part(box(4.2, 10, 4.2), C.stone, { x: s * 13, y: 13, z: -4 }),
      part(cone(3.4, 3.2, 4), C.red, { x: s * 13, y: 19.6, z: -4, ry: Math.PI / 4 }),
      part(box(1.4, 1.2, 1.4), C.fire, { x: s * 13, y: 21.8, z: -4, glow: 1 }),
      part(box(1.2, 5, 0.15), C.red, { x: s * 13, y: 13, z: -1.8 }),
    ]),
    ...[-10, -4, 4, 10].map((x) => part(box(1.6, 4.4, 0.15), C.red, { x, y: 1.6, z: 11.1 })),
    ...[-4, 4].map((x) => part(box(1.4, 3.6, 0.15), C.red, { x, y: 11, z: 1.6 })),
    part(box(3, 4, 0.2), 0x2a120a, { y: 10, z: 1.6, glow: 1 }),
    ...[-4, 4].flatMap((x) => [
      part(cyl(0.5, 0.3, 1.2, 6), 0x3a3430, { x, y: 8.6, z: 5.5 }),
      part(cone(0.5, 1, 6), C.fire, { x, y: 9.6, z: 5.5, glow: 1 }),
    ]),
  ]);
  return { fortress };
}

export function place(ctx) {
  // Pháo đài chúa đặt trên đỉnh phẳng gò đá đông bắc, mặt quay về tây nam nhìn xuống chợ và đường chính
  const [sx, sz] = [120, -95];
  const fy = ctx.face(sx, sz, 0, -20);
  ctx.reserve(sx, sz, 22, 'fortress');
  ctx.put('fortress', sx, sz, fy, 1, 0xffffff, ctx.foot(sx, sz, 15) - 1.2);
}
