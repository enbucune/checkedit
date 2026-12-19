// Khu 5, 6, 7 — Phía đông: sảnh yến đỏ (x ≈ +60, z ≈ -5), vòng đá dựng trên gò đông (x ≈ +140, z ≈ -30),
// và suối nóng bậc thang (x +110…+170, z +10…+50).
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, hipRoof, tusk, C, TAU } from './common.js';

// Người nhỏ (~1.7 đơn vị cao) đứng/ngồi ăn uống hoặc tụ tập nghi lễ
function figure(x, y, z, col = 0x526e36, sit = false) {
  const dy = sit ? -0.35 : 0;
  return [
    ...(sit ? [] : [part(box(0.4, 0.42, 0.3), 0x35251a, { x, y: y + 0.21, z })]),
    part(box(0.48, 0.72, 0.36), col, { x, y: y + 0.78 + dy, z }),
    part(ball(0.23, 1, 1, 1), 0x587238, { x, y: y + 1.38 + dy, z }),
  ];
}

export function models() {
  // 1. Sảnh yến đỏ: đại sảnh 2 tầng + 2 sảnh phụ nối hai bên + mặt tiền rực lửa + bàn dài & khách
  const feastParts = [
    // Nền đá rộng cho sảnh và sân trước
    part(box(24, 0.6, 15), C.stone, { y: 0.3, z: 1.5 }),
    // Sảnh chính 2 tầng
    part(box(13, 4.2, 7.6), C.darkTimber, { y: 2.7, z: -1 }),
    part(hipRoof(15.2, 2.8, 9.8), C.red, { y: 6.1, z: -1 }),
    part(box(7.8, 2.1, 4.6), C.darkTimber, { y: 8.2, z: -1 }),
    part(hipRoof(9.6, 2.2, 6.2), 0x7c1f15, { y: 10.2, z: -1 }),
    // Hai sảnh phụ nối cánh trái/phải
    ...[-9.2, 9.2].flatMap((sx) => [
      part(box(5.6, 3.1, 5.4), C.darkTimber, { x: sx, y: 2.15, z: -0.6 }),
      part(hipRoof(6.8, 2.0, 6.6), 0x8e2b1d, { x: sx, y: 4.6, z: -0.6 }),
      part(box(1.5, 1.7, 0.16), 0xff5a18, { x: sx, y: 1.65, z: 2.15, glow: 1 }),
      part(box(0.95, 2.6, 0.12), C.red, { x: sx + (sx > 0 ? 1.8 : -1.8), y: 2.4, z: 2.2 }),
    ]),
    // Cửa lớn và ô cửa sổ rực đỏ lửa trên mặt tiền
    ...[-3.8, 0, 3.8].map((x) => part(box(2.0, 2.5, 0.2), 0xff6218, { x, y: 1.85, z: 2.85, glow: 1 })),
    ...[-2.1, 2.1].map((x) => part(box(1.2, 1.2, 0.18), 0xff7a22, { x, y: 8.2, z: 1.35, glow: 1 })),
    // Cặp ngà nhỏ ôm cửa chính + cờ đỏ + đèn lồng đỏ dọc mái hiên
    ...tusk(-1.8, 0.5, 3.5, 3.8, 0.26, Math.PI / 2, 1.5),
    ...tusk(1.8, 0.5, 3.5, 3.8, 0.26, -Math.PI / 2, 1.5),
    ...[-5.8, 5.8].map((x) => part(box(1.3, 3.5, 0.12), C.red, { x, y: 3.1, z: 2.9 })),
    ...[-8, -5.2, -2.6, 0, 2.6, 5.2, 8].map((x) => part(ball(0.28, 1, 1.3, 1), 0xff4218, { x, y: 4.5, z: 3.8, glow: 1 })),
    // Chậu lửa hai bên cổng sân trước
    ...[-6.8, 6.8].flatMap((x) => [
      part(cyl(0.45, 0.28, 1.1, 6), 0x3a3430, { x, y: 1.15, z: 7.2 }),
      part(cone(0.42, 0.95, 6), C.fire, { x, y: 2.05, z: 7.2, glow: 1 }),
    ]),
    // Hai bàn gỗ dài yến tiệc và khách ở sân trước
    ...[-3.4, 3.4].flatMap((tx) => [
      part(box(4.2, 0.18, 1.1), C.timber, { x: tx, y: 1.3, z: 6.2 }),
      part(box(0.2, 0.7, 0.9), C.darkTimber, { x: tx - 1.6, y: 0.95, z: 6.2 }),
      part(box(0.2, 0.7, 0.9), C.darkTimber, { x: tx + 1.6, y: 0.95, z: 6.2 }),
      ...figure(tx - 1.1, 0.6, 5.2, 0xa8281c),
      ...figure(tx + 0.9, 0.6, 7.1, 0x7c5634),
    ]),
  ];
  const feastHall = merge(feastParts);

  // 2. Cột đá dựng cao có khắc hoa văn xoắn ốc / vạch đỏ sẫm
  const standingStone = merge([
    part(cyl(0.5, 0.85, 7.8, 6).scale(1.3, 1, 0.8), 0x8f8a84, { y: 3.8 }),
    part(box(0.95, 0.14, 0.08), 0x6a2818, { y: 5.6, z: 0.66 }),
    part(box(0.65, 0.14, 0.08), 0x6a2818, { y: 5.0, z: 0.66 }),
    part(box(1.1, 0.14, 0.08), 0x6a2818, { y: 4.3, z: 0.66 }),
    part(box(0.75, 0.14, 0.08), 0x6a2818, { y: 3.6, z: 0.66 }),
    part(box(1.0, 0.14, 0.08), 0x6a2818, { y: 2.9, z: 0.66 }),
    part(box(0.14, 0.75, 0.08), 0x6a2818, { x: 0.35, y: 4.65, z: 0.66 }),
    part(box(0.14, 0.75, 0.08), 0x6a2818, { x: -0.35, y: 3.25, z: 0.66 }),
    // Dây cờ đỏ treo bên hông cột
    part(box(0.75, 2.2, 0.08), C.red, { x: 0.9, y: 5.1, z: 0.2 }),
  ]);

  // Đống lửa nghi lễ giữa vòng đá + 4 người tụ tập quanh lửa
  const bonfire = merge([
    part(cyl(1.4, 1.65, 0.45, 10), 0x3a3430, { y: 0.22 }),
    part(box(1.8, 0.25, 0.25), C.darkTimber, { y: 0.55, ry: 0.4 }),
    part(box(1.8, 0.25, 0.25), C.darkTimber, { y: 0.55, ry: -0.8 }),
    part(cone(1.0, 2.6, 7), C.fire, { y: 1.65, glow: 1 }),
    part(cone(0.55, 1.6, 6), 0xffcc44, { y: 1.45, glow: 1 }),
    ...figure(2.8, 0, 0.6, 0x8a281c),
    ...figure(-2.7, 0, 0.8, 0x5c3e26),
    ...figure(0.4, 0, 2.9, 0x455a30),
    ...figure(-0.5, 0, -2.8, 0x9c6c3c),
  ]);

  // 3. Hồ suối nóng bậc thang: bờ đá tự nhiên + nước xanh ngọc + người tắm + chòi mái da nhỏ
  const pool = merge([
    part(cyl(4.4, 4.7, 1.0, 12), 0x8a8278, { y: 0.1 }),
    part(cyl(3.8, 3.8, 1.05, 12), C.water, { y: 0.18, glow: 0.2 }),
    // Đá tảng quanh bờ
    part(ball(0.85, 1.2, 0.6, 1), 0x767068, { x: 4.1, y: 0.45, z: 1.0 }),
    part(ball(0.7, 1.1, 0.55, 0.9), 0x6a645d, { x: -3.9, y: 0.4, z: -1.6 }),
    part(ball(0.65, 1.0, 0.5, 1), 0x827b73, { x: 1.5, y: 0.42, z: -4.0 }),
    // 2 người đang ngâm mình trong suối nóng
    ...figure(-1.2, -0.05, 0.5, 0x4f6d34, true),
    ...figure(1.4, -0.05, -0.8, 0x587238, true),
    // Ghế/chòi nhỏ bên bờ
    part(box(1.8, 0.18, 0.7), C.timber, { x: 0.4, y: 0.55, z: 4.5 }),
  ]);

  return { feastHall, standingStone, bonfire, pool };
}

export function place(ctx) {
  const { cx, cz, smokes, steams } = ctx;

  // Sảnh yến đỏ phía đông trung tâm, quay mặt về chợ và đường chính
  const fh = ctx.spot(58, -5, 8.5, 12) ?? [58, -5];
  ctx.reserve(fh[0], fh[1], 11, 'feastHall');
  ctx.put('feastHall', fh[0], fh[1], ctx.face(fh[0], fh[1], 0, 0), 1.08);

  // Vòng đá dựng trên đỉnh phẳng gò đông (x ≈ +140, z ≈ -30)
  const ring = [140, -30];
  ctx.reserve(ring[0], ring[1], 16, 'stones');
  const ry = ctx.H(ring[0], ring[1]);
  ctx.put('bonfire', ring[0], ring[1]);
  smokes.push({ x: cx + ring[0], z: cz + ring[1], y: ry + 3.2, c: 0xd0d4d8 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const x = ring[0] + Math.cos(a) * 11, z = ring[1] + Math.sin(a) * 11;
    ctx.put('standingStone', x, z, ctx.face(x, z, ...ring), 1 + 0.25 * Math.sin(k * 3.1));
    if (k % 3 === 0) ctx.put('banner', ring[0] + Math.cos(a + 0.26) * 13.0, ring[1] + Math.sin(a + 0.26) * 13.0, a);
  }
  // 2 lều pháp sư nhỏ bên rìa vòng đá
  for (const [tx, tz] of [[128, -42], [152, -40]]) {
    if (ctx.dry(tx, tz)) ctx.put('tent', tx, tz, ctx.face(tx, tz, ...ring), 0.95, 0x7c5234);
  }

  // 6 hồ suối nóng bậc thang đông nam (x +110…+170, z +10…+50) kèm hơi nước trắng bốc lên
  const pools = [[116, 14], [128, 19], [140, 24], [124, 31], [138, 36], [152, 42]];
  pools.forEach(([x, z], k) => {
    const p = ctx.spot(x, z, 4.6, 8, false) ?? [x, z];
    ctx.reserve(p[0], p[1], 5.0, 'springs');
    const y = ctx.foot(p[0], p[1], 4.2) - 0.15 - k * 0.22;
    ctx.put('pool', p[0], p[1], 0, 1, 0xffffff, y);
    steams.push({ x: cx + p[0], z: cz + p[1], y: y + 0.7, c: 0xf4f6f8 });
  });
  // Chòi thay đồ mái da cạnh khu suối nóng
  ctx.put('tent', 112, 28, Math.PI / 2, 1.05, 0xa87c4c);
  ctx.put('tent', 156, 28, -Math.PI / 2, 1.05, 0x8e4a2c);
}
