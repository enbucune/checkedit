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
  // 1. Cụm sảnh yến đỏ lớn nhiều mái: sảnh chính 2 tầng + 2 sảnh cánh + 1 sảnh hậu nối nhau, rực đỏ đèn lồng & cửa sổ
  const feastParts = [
    // Nền đá rộng cho cụm sảnh và sân trước
    part(box(28, 0.7, 20), C.stone, { y: 0.35, z: 0.8 }),
    // Sảnh chính 2 tầng
    part(box(14, 4.5, 8.2), C.darkTimber, { y: 2.9, z: -0.8 }),
    part(hipRoof(16.6, 3.2, 10.6), C.red, { y: 6.5, z: -0.8 }),
    part(box(8.6, 2.3, 5.0), C.darkTimber, { y: 8.8, z: -0.8 }),
    part(hipRoof(10.8, 2.5, 6.8), 0x7c1f15, { y: 11.0, z: -0.8 }),
    // Sảnh hậu nối phía sau tăng chiều sâu cụm kiến trúc
    part(box(11, 3.8, 6.0), C.darkTimber, { y: 2.5, z: -7.2 }),
    part(hipRoof(13.2, 2.8, 7.6), 0x8a261b, { y: 5.5, z: -7.2 }),
    // Hai sảnh phụ nối cánh trái/phải
    ...[-10.2, 10.2].flatMap((sx) => [
      part(box(6.4, 3.5, 6.2), C.darkTimber, { x: sx, y: 2.4, z: -0.4 }),
      part(hipRoof(7.8, 2.4, 7.6), 0x8e2b1d, { x: sx, y: 5.2, z: -0.4 }),
      part(box(2.0, 2.0, 0.18), 0xff5a18, { x: sx, y: 1.85, z: 2.75, glow: 1 }),
      part(box(1.1, 2.9, 0.14), C.red, { x: sx + (sx > 0 ? 2.1 : -2.1), y: 2.6, z: 2.8 }),
      part(ball(0.32, 1, 1.35, 1), 0xff4218, { x: sx, y: 4.1, z: 3.3, glow: 1 }),
    ]),
    // Cửa lớn và ô cửa sổ rực đỏ lửa trên mặt tiền
    ...[-4.2, 0, 4.2].map((x) => part(box(2.3, 2.8, 0.22), 0xff6218, { x, y: 2.0, z: 3.35, glow: 1 })),
    ...[-2.4, 0, 2.4].map((x) => part(box(1.3, 1.3, 0.18), 0xff7a22, { x, y: 8.8, z: 1.75, glow: 1 })),
    // Cặp ngà nhỏ ôm cửa chính + cờ đỏ + hàng đèn lồng đỏ dọc mái hiên
    ...tusk(-2.0, 0.6, 4.1, 4.2, 0.28, Math.PI / 2, 1.5),
    ...tusk(2.0, 0.6, 4.1, 4.2, 0.28, -Math.PI / 2, 1.5),
    ...[-6.2, 6.2].map((x) => part(box(1.4, 3.8, 0.14), C.red, { x, y: 3.3, z: 3.4 })),
    ...[-11, -8, -5, -2.5, 0, 2.5, 5, 8, 11].map((x) => part(ball(0.3, 1, 1.35, 1), 0xff3d14, { x, y: 4.7, z: 4.3, glow: 1 })),
    // Chậu lửa hai bên cổng sân trước
    ...[-7.6, 7.6].flatMap((x) => [
      part(cyl(0.5, 0.3, 1.2, 6), 0x3a3430, { x, y: 1.2, z: 8.4 }),
      part(cone(0.46, 1.05, 6), C.fire, { x, y: 2.2, z: 8.4, glow: 1 }),
    ]),
    // Hai bàn gỗ dài yến tiệc và khách ở sân trước
    ...[-3.8, 3.8].flatMap((tx) => [
      part(box(4.6, 0.2, 1.2), C.timber, { x: tx, y: 1.35, z: 7.2 }),
      part(box(0.22, 0.72, 0.95), C.darkTimber, { x: tx - 1.8, y: 1.0, z: 7.2 }),
      part(box(0.22, 0.72, 0.95), C.darkTimber, { x: tx + 1.8, y: 1.0, z: 7.2 }),
      ...figure(tx - 1.2, 0.7, 6.0, 0xa8281c),
      ...figure(tx + 1.0, 0.7, 8.2, 0x7c5634),
    ]),
  ];
  const feastHall = merge(feastParts);

  // 2. Cột đá dựng to cao có khắc hoa văn xoắn ốc / vạch đỏ sẫm
  const standingStone = merge([
    part(cyl(0.75, 1.2, 9.6, 6).scale(1.3, 1, 0.85), 0x908b84, { y: 4.6 }),
    part(box(1.3, 0.18, 0.1), 0x6a2818, { y: 7.0, z: 0.9 }),
    part(box(0.9, 0.18, 0.1), 0x6a2818, { y: 6.2, z: 0.9 }),
    part(box(1.5, 0.18, 0.1), 0x6a2818, { y: 5.3, z: 0.9 }),
    part(box(1.0, 0.18, 0.1), 0x6a2818, { y: 4.4, z: 0.9 }),
    part(box(1.4, 0.18, 0.1), 0x6a2818, { y: 3.5, z: 0.9 }),
    part(box(0.18, 1.0, 0.1), 0x6a2818, { x: 0.45, y: 5.75, z: 0.9 }),
    part(box(0.18, 1.0, 0.1), 0x6a2818, { x: -0.45, y: 3.95, z: 0.9 }),
  ]);

  // Đống lửa nghi lễ giữa vòng đá + dây cờ đỏ chùng nối các cột đá + 4 người tụ tập quanh lửa
  const bonfireParts = [
    part(cyl(1.6, 1.9, 0.5, 10), 0x3a3430, { y: 0.25 }),
    part(box(2.1, 0.28, 0.28), C.darkTimber, { y: 0.6, ry: 0.4 }),
    part(box(2.1, 0.28, 0.28), C.darkTimber, { y: 0.6, ry: -0.8 }),
    part(cone(1.2, 3.0, 7), C.fire, { y: 1.85, glow: 1 }),
    part(cone(0.65, 1.9, 6), 0xffcc44, { y: 1.6, glow: 1 }),
    ...figure(3.2, 0, 0.6, 0x8a281c),
    ...figure(-3.1, 0, 0.8, 0x5c3e26),
    ...figure(0.4, 0, 3.3, 0x455a30),
    ...figure(-0.5, 0, -3.2, 0x9c6c3c),
  ];
  for (let k = 0; k < 12; k++) {
    const a0 = (k / 12) * TAU, a1 = ((k + 1) / 12) * TAU;
    for (let s = 1; s <= 4; s++) {
      const f = s / 5;
      const a = a0 + (a1 - a0) * f;
      const sag = Math.sin(f * Math.PI) * 1.1;
      bonfireParts.push(part(box(0.85, 1.25, 0.08), C.red, {
        x: Math.cos(a) * 11,
        y: 6.2 - sag,
        z: Math.sin(a) * 11,
        ry: -a,
      }));
    }
  }
  const bonfire = merge(bonfireParts);

  // 3. Hồ suối nóng bậc thang: bờ đá trắng xám nổi bật + nước xanh ngọc sáng to + người tắm
  const pool = merge([
    part(cyl(5.2, 5.6, 1.2, 14), 0xc8c4bc, { y: 0.15 }),
    part(cyl(4.5, 4.5, 1.28, 14), 0x48cfc6, { y: 0.22, glow: 0.28 }),
    // Đá tảng quanh bờ
    part(ball(0.95, 1.25, 0.65, 1), 0x9c9890, { x: 4.9, y: 0.55, z: 1.2 }),
    part(ball(0.8, 1.15, 0.6, 0.9), 0x8e8a82, { x: -4.7, y: 0.5, z: -1.8 }),
    part(ball(0.75, 1.05, 0.55, 1), 0xaaa69e, { x: 1.8, y: 0.5, z: -4.8 }),
    // 3 người đang ngâm mình trong suối nóng
    ...figure(-1.4, -0.05, 0.6, 0x4f6d34, true),
    ...figure(1.5, -0.05, -0.9, 0x587238, true),
    ...figure(0.2, -0.05, 2.1, 0x455a30, true),
    // Băng ghế gỗ bên bờ
    part(box(2.0, 0.2, 0.75), C.timber, { x: 0.4, y: 0.65, z: 5.4 }),
  ]);

  return { feastHall, standingStone, bonfire, pool };
}

export function place(ctx) {
  const { cx, cz, smokes, steams } = ctx;

  // Sảnh yến đỏ trong khu tròn riêng phía nam cụm bông hoa (x ≈ +55, z ≈ +35)
  const fh = [55, 35];
  ctx.reserve(fh[0], fh[1], 13, 'feastHall');
  ctx.put('feastHall', fh[0], fh[1], ctx.face(fh[0], fh[1], 16, 48), 1.48);

  // Vòng đá dựng trên mỏm đá bên đông sông (x ≈ +150, z ≈ +15)
  const ring = [150, 15];
  ctx.reserve(ring[0], ring[1], 16, 'stones');
  const ry = ctx.H(ring[0], ring[1]);
  ctx.put('bonfire', ring[0], ring[1]);
  smokes.push({ x: cx + ring[0], z: cz + ring[1], y: ry + 3.2, c: 0xd0d4d8 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const x = ring[0] + Math.cos(a) * 11, z = ring[1] + Math.sin(a) * 11;
    ctx.put('standingStone', x, z, ctx.face(x, z, ...ring), 0.62 + 0.14 * Math.sin(k * 3.1));
    if (k % 3 === 0) ctx.put('banner', ring[0] + Math.cos(a + 0.26) * 13.0, ring[1] + Math.sin(a + 0.26) * 13.0, a);
  }
  // 2 lều pháp sư nhỏ bên rìa vòng đá
  for (const [tx, tz] of [[136, 4], [164, 4]]) {
    if (ctx.dry(tx, tz) && ctx.roadGap(tx, tz) >= 1.8) ctx.put('tent', tx, tz, ctx.face(tx, tz, ...ring), 0.95, 0x7c5234);
  }

  // 6 hồ suối nóng ngay dưới nam vòng đá (x +130…+190, z +40…+70) kèm hơi nước mờ bốc lên
  const pools = [[134, 44], [148, 46], [164, 48], [140, 58], [156, 60], [174, 62]];
  pools.forEach(([x, z], k) => {
    const p = ctx.spot(x, z, 5.2, 8, false) ?? [x, z];
    ctx.reserve(p[0], p[1], 5.6, 'springs');
    const y = ctx.foot(p[0], p[1], 4.8) - 0.15 - k * 0.22;
    ctx.put('pool', p[0], p[1], 0, 1.25, 0xffffff, y);
    steams.push({ x: cx + p[0], z: cz + p[1], y: y + 0.9, c: 0xf4f6f8 });
  });
  // Chòi thay đồ mái da cạnh khu suối nóng
  for (const [tx, tz, ry2] of [[126, 56, Math.PI / 2], [182, 52, -Math.PI / 2]]) {
    if (ctx.dry(tx, tz) && ctx.roadGap(tx, tz) >= 1.9) ctx.put('tent', tx, tz, ry2, 1.05, 0xa87c4c);
  }
}
