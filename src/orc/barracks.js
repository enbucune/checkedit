// Khu 2 — Đại doanh tây bắc (x -170…-60, z -110…-40).
// Góc trên trái ảnh tham khảo: tường đá/gỗ đen hình chữ nhật có răng cưa, 8 tháp canh 2 tầng
// mái đỏ nhọn đốt lửa, dãy trại lính mái đỏ dọc tường bắc và tây, sân tập có các khối lính xếp hàng,
// kỵ binh ở mép nam, hàng bia bắn cung đỏ trắng mép đông bắc, cổng ngà khổng lồ ở tường đông.
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, hipRoof, tusk, C } from './common.js';

// Tháp canh vuông 2 tầng mái đỏ nhọn có chậu lửa đỉnh và cờ đỏ
function campTower(x, z, h = 11.5) {
  return [
    part(box(4.8, 1.5, 4.8), C.rock, { x, y: 0.75, z }),
    part(box(4.2, h, 4.2), C.stone, { x, y: h / 2, z }),
    part(box(4.6, 0.45, 4.6), C.darkTimber, { x, y: h * 0.55, z }),
    part(box(4.8, 0.5, 4.8), 0x867d73, { x, y: h - 0.1, z }),
    part(box(0.55, 1.3, 0.16), C.fire, { x, y: h - 2.2, z: z + 2.15, glow: 1 }),
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => part(box(0.3, 2.4, 0.3), C.darkTimber, { x: x + sx * 1.8, y: h + 1.2, z: z + sz * 1.8 })),
    ),
    part(cone(3.7, 3.8, 4), C.red, { x, y: h + 4.1, z, ry: Math.PI / 4 }),
    part(cyl(0.65, 0.4, 0.75, 6), 0x3a3430, { x, y: h + 5.9, z }),
    part(cone(0.55, 1.3, 6), C.fire, { x, y: h + 6.9, z, glow: 1 }),
    part(box(1.1, 4.2, 0.12), C.red, { x, y: h * 0.55, z: z + 2.22 }),
    part(cyl(0.06, 0.08, 3.4, 4), C.darkTimber, { x: x + 1.8, y: h + 4.2, z: z + 1.8 }),
    part(box(1.6, 0.8, 0.08), C.red, { x: x + 2.6, y: h + 5.5, z: z + 1.8 }),
  ];
}

// Nhà lính dài mái hai dốc đỏ
function longBarrack(x, z, len = 14, wid = 6.2, ry = 0) {
  return [
    part(box(len, 0.5, wid), C.stone, { x, y: 0.25, z, ry }),
    part(box(len - 0.5, 3.0, wid - 0.6), C.darkTimber, { x, y: 1.9, z, ry }),
    part(hipRoof(len + 1.2, 2.4, wid + 1.0), C.red, { x, y: 4.5, z, ry }),
    part(box(1.2, 1.6, 0.18), 0xff6a20, { x, y: 1.3, z: z + (ry === 0 ? wid / 2 - 0.2 : 0), ry, glow: 1 }),
    part(box(0.85, 2.0, 0.12), C.red, { x: x - (ry === 0 ? len * 0.3 : 0), y: 2.1, z: z + (ry === 0 ? wid / 2 - 0.1 : len * 0.3), ry }),
  ];
}

// Lính Orc cầm giáo (~1.8–2.0 đơn vị cao)
function soldier(x, z) {
  return [
    part(box(0.42, 0.45, 0.32), 0x302620, { x, y: 0.22, z }),
    part(box(0.5, 0.78, 0.36), 0x455a30, { x, y: 0.82, z }),
    part(ball(0.24, 1, 1, 1), 0x526e36, { x, y: 1.45, z }),
    part(box(0.68, 0.22, 0.4), 0x8a2018, { x, y: 1.18, z }),
    part(cyl(0.035, 0.04, 2.4, 4), C.darkTimber, { x: x + 0.3, y: 1.2, z: z + 0.08 }),
    part(cone(0.08, 0.32, 4), 0xb0b0b4, { x: x + 0.3, y: 2.48, z: z + 0.08 }),
  ];
}

// Kỵ binh Orc cưỡi thú tối màu
function cavalry(x, z) {
  return [
    part(ball(0.7, 0.75, 0.7, 1.6), 0x3c322b, { x, y: 1.25, z }), // thân thú
    part(ball(0.42, 0.9, 0.85, 1.1), 0x2e2620, { x: x + 0.95, y: 1.7, z }), // đầu thú
    ...[-0.32, 0.32].flatMap((lz) =>
      [-0.6, 0.6].map((lx) => part(cyl(0.11, 0.09, 0.95, 5), 0x2e2620, { x: x + lx, y: 0.48, z: z + lz })),
    ),
    part(box(0.52, 0.75, 0.42), 0x4a5e32, { x, y: 2.05, z }), // kỵ sĩ
    part(ball(0.25, 1, 1, 1), 0x567238, { x, y: 2.65, z }),
    part(cyl(0.04, 0.045, 3.0, 4), C.darkTimber, { x: x + 0.3, y: 2.4, z: z + 0.35, rz: -0.35 }), // trường thương
    part(box(0.12, 0.8, 0.55), C.red, { x: x - 0.5, y: 2.5, z }), // cờ nhỏ
  ];
}

// Bia bắn cung tròn đỏ trắng
function target(x, z) {
  return [
    part(box(0.15, 2.0, 0.15), C.timber, { x, y: 1.0, z }),
    part(cyl(0.95, 0.95, 0.22, 12).rotateX(Math.PI / 2), 0xf0eadc, { x, y: 1.55, z: z + 0.12 }),
    part(cyl(0.62, 0.62, 0.26, 12).rotateX(Math.PI / 2), C.red, { x, y: 1.55, z: z + 0.14 }),
    part(cyl(0.3, 0.3, 0.3, 12).rotateX(Math.PI / 2), 0xf0eadc, { x, y: 1.55, z: z + 0.16 }),
    part(cyl(0.12, 0.12, 0.34, 8).rotateX(Math.PI / 2), C.red, { x, y: 1.55, z: z + 0.18 }),
  ];
}

export function models() {
  const tuskGate = merge([
    // Hai ngà cong khổng lồ đối nhau tạo vòm cổng
    ...tusk(-4.4, 0, 0, 11.5, 0.88, Math.PI / 2, 1.75),
    ...tusk(4.4, 0, 0, 11.5, 0.88, -Math.PI / 2, 1.75),
    // Hai trụ cổng đá có cờ đỏ và chậu lửa
    ...[-5.8, 5.8].flatMap((sx) => [
      part(box(2.6, 6.2, 2.6), C.stone, { x: sx, y: 3.1 }),
      part(box(3.0, 0.5, 3.0), C.darkTimber, { x: sx, y: 6.3 }),
      part(box(1.3, 3.4, 0.14), C.red, { x: sx, y: 3.6, z: 1.4 }),
      part(cyl(0.55, 0.35, 0.65, 6), 0x3a3430, { x: sx, y: 6.9 }),
      part(cone(0.5, 1.15, 6), C.fire, { x: sx, y: 7.75, glow: 1 }),
    ]),
  ]);

  const brazier = merge([
    part(cyl(0.08, 0.08, 2.2, 4), C.darkTimber, { y: 1.1 }),
    part(cyl(0.55, 0.3, 0.5, 6), 0x3a3430, { y: 2.3 }),
    part(cone(0.45, 1, 6), C.fire, { y: 3, glow: 1 }),
  ]);

  // Toàn bộ quần thể đại doanh hình chữ nhật (W = 98, D = 64 -> cục bộ x ∈ [-49, 49], z ∈ [-32, 32])
  const W2 = 49, D2 = 32;
  const parts = [];

  // Nền đất sân tập phẳng nhẹ giữa trại
  parts.push(part(box(W2 * 2 - 4, 0.25, D2 * 2 - 4), 0x9b8262, { y: 0.12 }));

  // Tường đá/gỗ đen cao có răng cưa (chừa cổng đông ở x = +W2, |z| < 6)
  for (let x = -W2; x <= W2; x += 3.5) {
    for (const sz of [-D2, D2]) {
      parts.push(part(box(3.55, 4.6, 1.6), C.rock, { x, y: 2.3, z: sz }));
      parts.push(part(box(1.3, 1.1, 1.75), C.stone, { x, y: 5.1, z: sz }));
      if (Math.abs(x) % 10 < 3) parts.push(part(box(1.2, 3.2, 0.14), C.red, { x, y: 2.6, z: sz + (sz > 0 ? 0.9 : -0.9) }));
    }
  }
  for (let z = -D2; z <= D2; z += 3.5) {
    // Tường tây kín
    parts.push(part(box(1.6, 4.6, 3.55), C.rock, { x: -W2, y: 2.3, z }));
    parts.push(part(box(1.75, 1.1, 1.3), C.stone, { x: -W2, y: 5.1, z }));
    // Tường đông mở cổng ngà
    if (Math.abs(z) >= 6.5) {
      parts.push(part(box(1.6, 4.6, 3.55), C.rock, { x: W2, y: 2.3, z }));
      parts.push(part(box(1.75, 1.1, 1.3), C.stone, { x: W2, y: 5.1, z }));
    }
  }

  // 8 tháp canh 2 tầng mái đỏ nhọn: 4 góc + giữa bắc, nam, tây, và hai bên cổng đông
  for (const [tx, tz] of [
    [-W2, -D2], [W2, -D2], [-W2, D2], [W2, D2],
    [0, -D2], [0, D2], [-W2, 0], [W2, -9],
  ]) {
    parts.push(...campTower(tx, tz, 11.0));
  }

  // Dãy 9 nhà lính mái đỏ dọc tường bắc (5 nhà) và tường tây (4 nhà)
  for (const bx of [-34, -18, -2, 14, 30]) parts.push(...longBarrack(bx, -23.5, 13.5, 6.0, 0));
  for (const bz of [-12, 0, 12, 22]) parts.push(...longBarrack(-39.5, bz, 9.6, 5.4, Math.PI / 2));

  // Hai khối lính xếp hàng ô vuông giữa sân tập (6×5 = 30 lính mỗi khối -> 60 lính)
  for (const ox of [-14, 6]) {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 6; c++) {
        parts.push(...soldier(ox + c * 2.1, -6 + r * 2.5));
      }
    }
    // Cờ chỉ huy trước mỗi khối lính
    parts.push(
      part(cyl(0.08, 0.1, 5.2, 4), C.darkTimber, { x: ox + 5.2, y: 2.6, z: 7.5 }),
      part(box(1.4, 2.4, 0.1), C.red, { x: ox + 5.9, y: 4.1, z: 7.5 }),
    );
  }

  // Nhóm kỵ binh cưỡi thú ở mép nam sân tập
  for (let i = 0; i < 6; i++) parts.push(...cavalry(-18 + i * 6.5, 20.5));

  // Hàng bia bắn cung đỏ trắng ở mép đông bắc sân
  for (let i = 0; i < 6; i++) parts.push(...target(28 + i * 2.8, -14));

  // Giá vũ khí và lửa trại
  for (const [rx, rz] of [[-24, 10], [26, 8], [32, 12]]) {
    parts.push(
      part(box(2.4, 0.25, 0.6), C.timber, { x: rx, y: 0.9, z: rz }),
      part(cyl(0.06, 0.06, 1.8, 4), C.darkTimber, { x: rx - 1.1, y: 0.9, z: rz }),
      part(cyl(0.06, 0.06, 1.8, 4), C.darkTimber, { x: rx + 1.1, y: 0.9, z: rz }),
      part(box(0.1, 1.5, 0.06), 0x9aa0a6, { x: rx - 0.5, y: 1.0, z: rz }),
      part(box(0.1, 1.5, 0.06), 0x9aa0a6, { x: rx + 0.5, y: 1.0, z: rz }),
    );
  }
  for (const [fx, fz] of [[-25, 16], [28, 16]]) {
    parts.push(
      part(cyl(0.9, 1.1, 0.35, 8), 0x3a3430, { x: fx, y: 0.18, z: fz }),
      part(cone(0.7, 1.6, 6), C.fire, { x: fx, y: 1.0, z: fz, glow: 1 }),
    );
  }

  return { tuskGate, brazier, barracks: merge(parts) };
}

export function place(ctx) {
  // Đại doanh tây bắc theo ảnh từ trên cao (x -210…-110, z -130…-50)
  const cxCamp = -160, czCamp = -90;
  ctx.reserve(cxCamp, czCamp, 46, 'barracks');
  const y = ctx.foot(cxCamp, czCamp, 20) - 0.15;
  ctx.put('barracks', cxCamp, czCamp, 0, 1, 0xffffff, y);

  // Cổng ngà khổng lồ đặt ở GÓC ĐÔNG NAM của đại doanh (-110, -52), mở ra đường vòng nối cụm trung tâm
  const gx = -110, gz = -52;
  const gYaw = Math.PI * 0.25;
  ctx.put('tuskGate', gx, gz, gYaw, 1.25, 0xffffff, ctx.H(gx, gz) - 0.1);
  for (const s of [-1, 1]) {
    ctx.put('brazier', gx + s * 4.2, gz - s * 4.2, 0, 1.25);
    ctx.put('banner', gx + s * 6.0, gz - s * 6.0, gYaw, 1.25);
  }
  // Khói bốc nhẹ từ 2 đống lửa trại trong sân
  ctx.smokes.push(
    { x: ctx.cx + cxCamp - 25, z: ctx.cz + czCamp + 16, y: y + 2.2, c: 0x625d58 },
    { x: ctx.cx + cxCamp + 28, z: ctx.cz + czCamp + 16, y: y + 2.2, c: 0x625d58 },
  );
}
