// Khu 11 — Phông nền: cao nguyên cỏ bắc có đàn voi ma mút theo nhóm + chòi lửa/khói,
// 4 thác nước đổ từ khe vách đá bắc (hồ chân thác + sương mù mờ trong suốt, dải nước động
// cuộn UV trong src/orcCapital.js), đá tảng lởm chởm dọc chân vách để bỏ cảm giác vách trơn.
// Đã bỏ hẳn núi lửa theo yêu cầu của anh.
import { orcCliffZ } from '../atlas.js';
import { part, merge } from '../models.js';
import { box, cyl, ball, TAU } from './common.js';

export function models() {
  // Đá tảng/hồ nhỏ chân thác (thay tấm chữ nhật trắng và cục bọt trắng đặc cũ)
  const waterfall = merge([
    part(cyl(2.6, 3.0, 0.35, 10), 0x46b8c4, { y: 0.1, glow: 0.12 }),
    part(ball(1.1, 1.3, 0.55, 1.0), 0x524d47, { x: -2.2, y: 0.25, z: 0.6 }),
    part(ball(1.0, 1.1, 0.5, 0.9), 0x47423d, { x: 2.3, y: 0.22, z: 0.4 }),
  ]);

  // Cụm đá tảng xám đen rải dọc chân vách và khe núi (thay cục bọt trắng hình kẹo dẻo)
  const foam = merge([
    part(ball(2.2, 1.45, 0.95, 1.2), 0x504b46, { y: 0.5 }),
    part(ball(1.4, 1.2, 0.75, 1.0), 0x625c55, { x: 1.5, y: 0.35, z: 0.7 }),
    part(ball(1.3, 1.1, 0.7, 1.0), 0x433f3b, { x: -1.4, y: 0.3, z: 0.6 }),
  ]);

  const puff = part(ball(1, 1, 1, 1, 1), 0xffffff, { tint: 1 });

  return { waterfall, foam, puff };
}

export function place(ctx) {
  const { cx, cz, rnd, zones, smokes, steams } = ctx;

  // 1. Bốn thác nước đổ từ khe vách đá bắc (z ≈ -150): hồ nhỏ chân thác + đá tảng + sương mù mờ
  //    (dải nước chảy cuộn UV theo thời gian do createOrcCapital dựng từ zones.waterfall)
  for (const x of [-95, -15, 75, 188]) {
    const toe = orcCliffZ(x);
    const bot = ctx.H(x, toe + 2.5);
    ctx.put('waterfall', x, toe + 2.2, 0, 1.2, 0xffffff, bot - 0.12);
    ctx.put('foam', x + 2.4, toe + 1.0, rnd() * TAU, 0.85, 0xffffff, bot - 0.15);
    steams.push(
      { x: cx + x, z: cz + toe + 1.8, y: bot + 0.9, c: 0xf4f6f8 },
      { x: cx + x + 1.8, z: cz + toe + 2.4, y: bot + 1.2, c: 0xf4f6f8 },
    );
    (zones.waterfall ||= []).push([x, toe]);
  }

  // 2. Đá tảng lởm chởm rải dọc chân vách bắc (che dải đất trơn và tạo cảm giác vách đá đổ)
  for (let x = -175; x <= 195; x += 18) {
    if ([ -95, -15, 75, 188 ].some((wx) => Math.abs(x - wx) < 8)) continue;
    const toe = orcCliffZ(x);
    const bx = x + (rnd() - 0.5) * 6;
    const bz = toe + 1.2 + rnd() * 4.5;
    if (!ctx.dry(bx, bz)) continue;
    const sc = 0.85 + rnd() * 1.15;
    ctx.put('foam', bx, bz, rnd() * TAU, [sc, sc * (0.8 + rnd() * 0.7), sc], 0xffffff, ctx.H(bx, bz) - 0.35);
  }

  // 3. Đàn voi ma mút chia 4 nhóm trên cao nguyên phía bắc vách đá (z < orcCliffZ)
  const herds = [[-135, -36], [-55, -42], [25, -38], [95, -46]];
  for (const [hx, hz] of herds) {
    for (let k = 0; k < 5; k++) {
      const x = hx + (rnd() - 0.5) * 26;
      const z = orcCliffZ(x) + hz + (rnd() - 0.5) * 18;
      ctx.put('mammoth', x, z, rnd() * TAU, 0.88 + rnd() * 0.24);
    }
  }

  // 4. Chòi lửa canh trên cao nguyên (tái dùng brazier để giữ ngân sách <= 30 loại mesh) kèm khói
  for (const bx of [-145, -20, 60]) {
    const bz = orcCliffZ(bx) - 18;
    const by = ctx.H(bx, bz);
    ctx.put('brazier', bx, bz, 0, 1.6, 0xffffff, by - 0.1);
    smokes.push({ x: cx + bx, z: cz + bz, y: by + 5.2, c: 0xb8bec4 });
  }

  // (đã bỏ hẳn núi lửa khỏi phông nền theo yêu cầu của anh)
}
