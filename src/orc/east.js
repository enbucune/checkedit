// Khu 5, 6, 7 — Phía đông: sảnh yến đỏ (x ≈ +60, z ≈ -5), vòng đá dựng trên gò đông (x ≈ +140, z ≈ -30),
// và suối nóng bậc thang (x +110…+170, z +10…+50).
// Vòng 6 sẽ bổ sung sảnh phụ, đèn lồng đỏ, bàn dài, cờ giăng giữa cột đá, hơi nước và chòi tắm.
import { part, merge } from '../models.js';
import { box, cyl, cone, hipRoof, C, TAU } from './common.js';

export function models() {
  // Sảnh yến: tường gỗ tối, mái đỏ hai tầng, cửa rực lửa
  const feastHall = merge([
    part(box(13, 0.6, 8), C.stone, { y: 0.3 }),
    part(box(12, 3.8, 7), C.darkTimber, { y: 2.5 }),
    part(hipRoof(14, 2.4, 9), C.red, { y: 5.6 }),
    part(box(7, 1.6, 4), C.darkTimber, { y: 7.6 }),
    part(hipRoof(8.4, 1.8, 5.4), C.red, { y: 9.3 }),
    ...[-3.6, 0, 3.6].map((x) => part(box(1.8, 2.2, 0.15), 0xff6a20, { x, y: 1.7, z: 3.55, glow: 1 })),
    ...[-5.6, 5.6].map((x) => part(box(1.2, 3, 0.12), C.red, { x, y: 3, z: 3.6 })),
    ...[-6.5, 6.5].flatMap((x) => [
      part(cyl(0.4, 0.25, 1, 6), 0x3a3430, { x, y: 0.5, z: 4.6 }),
      part(cone(0.4, 0.8, 6), C.fire, { x, y: 1.4, z: 4.6, glow: 1 }),
    ]),
  ]);

  const standingStone = merge([
    part(cyl(0.45, 0.75, 7, 5).scale(1.3, 1, 0.8), 0x8f8a84, { y: 3.3 }),
    part(box(0.9, 0.12, 0.05), 0x5a2d1a, { y: 4.2, z: 0.62 }),
    part(box(0.6, 0.12, 0.05), 0x5a2d1a, { y: 3.6, z: 0.62 }),
  ]);

  const bonfire = merge([
    part(cyl(1.2, 1.4, 0.4, 8), 0x3a3430, { y: 0.2 }),
    part(cone(0.9, 2.2, 6), C.fire, { y: 1.4, glow: 1 }),
  ]);

  // Hồ suối nóng: bờ đá + mặt nước xanh ngọc
  const pool = merge([
    part(cyl(4, 4.2, 0.9, 12), 0x8a8278, { y: 0.1 }),
    part(cyl(3.4, 3.4, 0.95, 12), C.water, { y: 0.15, glow: 0.15 }),
  ]);

  return { feastHall, standingStone, bonfire, pool };
}

export function place(ctx) {
  const { cx, cz, steams } = ctx;

  // Sảnh yến đỏ phía đông trung tâm, nhìn về chợ và sông
  const fh = ctx.spot(58, -5, 8, 12) ?? [58, -5];
  ctx.reserve(fh[0], fh[1], 9, 'feastHall');
  ctx.put('feastHall', fh[0], fh[1], ctx.face(fh[0], fh[1], 0, 0), 1.1);

  // Vòng đá dựng trên đỉnh phẳng gò đông (x ≈ +140, z ≈ -30)
  const ring = [140, -30];
  ctx.reserve(ring[0], ring[1], 14, 'stones');
  ctx.put('bonfire', ring[0], ring[1]);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const x = ring[0] + Math.cos(a) * 10, z = ring[1] + Math.sin(a) * 10;
    ctx.put('standingStone', x, z, ctx.face(x, z, ...ring), 1 + 0.25 * Math.sin(k * 3.1));
    if (k % 3 === 0) ctx.put('banner', ring[0] + Math.cos(a + 0.26) * 12.2, ring[1] + Math.sin(a + 0.26) * 12.2, a);
  }

  // Suối nóng bậc thang đông nam (x +110…+170, z +10…+50)
  const pools = [[118, 16], [130, 22], [142, 28], [126, 34], [150, 38]];
  pools.forEach(([x, z], k) => {
    const p = ctx.spot(x, z, 4.5, 8, false) ?? [x, z];
    ctx.reserve(p[0], p[1], 4.8, 'springs');
    const y = ctx.foot(p[0], p[1], 4) - 0.2 - k * 0.25;
    ctx.put('pool', p[0], p[1], 0, 1, 0xffffff, y);
    steams.push({ x: cx + p[0], z: cz + p[1], y: y + 0.6, c: 0xf4f6f8 });
  });
}
