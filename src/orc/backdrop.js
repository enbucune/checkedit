// Khu 11 — Phông nền: cao nguyên cỏ bắc có đàn voi ma mút + cột lửa/khói,
// 4 thác nước đổ từ vách bắc và hai bên gò pháo đài, và núi lửa phía đông bắc xa có dung nham + khói tro.
import { orcCliffZ } from '../atlas.js';
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, C, TAU } from './common.js';

export function models() {
  // Thác nước nhiều lớp dải trắng xanh phát sáng nhẹ + bọt tung chân thác
  const waterfall = merge([
    part(box(3.4, 1.0, 0.55), 0xcdeef4, { y: 0.5, glow: 0.14 }),
    part(box(2.0, 1.0, 0.65), 0xf0fbff, { y: 0.5, z: 0.12, glow: 0.18 }),
    part(box(0.8, 1.0, 0.72), 0xffffff, { x: -0.7, y: 0.5, z: 0.18, glow: 0.2 }),
  ]);

  const foam = merge([
    part(ball(2.2, 1.6, 0.65, 1.2), 0xf2fbff, { y: 0.25 }),
    part(ball(1.5, 1.3, 0.55, 1.1), 0xffffff, { x: 1.4, y: 0.2, z: 0.7 }),
    part(ball(1.4, 1.2, 0.5, 1.0), 0xe6f6fc, { x: -1.3, y: 0.2, z: 0.6 }),
    part(ball(0.9, 1.1, 0.6, 1.0), 0x56504a, { x: 2.2, y: 0.25, z: 0.2 }), // đá tảng chân thác
    part(ball(0.8, 1.0, 0.55, 0.9), 0x4c4640, { x: -2.1, y: 0.2, z: 0.3 }),
  ]);

  const puff = part(ball(1, 1, 1, 1, 1), 0xffffff, { tint: 1 });

  // Núi lửa phía đông bắc xa: nón núi đá đen nhiều tầng, miệng rực dung nham, 3 dòng dung nham đỏ cam chảy xuống sườn nam
  const volcanoParts = [
    part(cyl(20, 62, 58, 12), 0x2c2827, { y: 26 }),
    part(cyl(13, 30, 26, 11), 0x221f1f, { y: 54 }),
    part(ball(26, 1.4, 0.75, 1.2), 0x342f2d, { x: -34, y: 16, z: 10 }), // sườn phụ tây
    part(ball(24, 1.3, 0.7, 1.1), 0x2a2625, { x: 32, y: 14, z: -6 }), // sườn phụ đông
    // Miệng núi lửa rực dung nham
    part(cyl(12.2, 10.5, 2.2, 12), 0xff4a10, { y: 66.8, glow: 1 }),
    part(cyl(7.5, 6.5, 2.4, 10), 0xffaa28, { y: 67.2, glow: 1 }),
  ];
  // 3 dòng dung nham đỏ cam chảy dọc sườn nam hướng về thành phố
  for (const [ang, len, wid] of [[-0.25, 42, 2.6], [0.18, 48, 3.2], [0.65, 36, 2.2]]) {
    for (let s = 0; s < 6; s++) {
      const k = (s + 0.5) / 6;
      const r = 12 + k * len;
      const y = 65 - k * 48;
      const x = Math.sin(ang) * r;
      const z = Math.cos(ang) * r;
      volcanoParts.push(part(box(wid * (1 + k * 0.4), 2.4, 8.2), s < 2 ? 0xff9a24 : 0xff4410, { x, y, z, ry: ang, rx: 0.72, glow: 1 }));
    }
  }
  const volcano = merge(volcanoParts);

  return { waterfall, foam, puff, volcano };
}

export function place(ctx) {
  const { cx, cz, rnd, zones, smokes } = ctx;

  // 1. Bốn thác nước trắng đổ từ vách đá bắc và hai bên gò pháo đài đông bắc
  for (const x of [-68, -24, 96, 148]) {
    const toe = orcCliffZ(x);
    const top = ctx.H(x, toe - 12), bot = ctx.H(x, toe + 2);
    ctx.put('waterfall', x, toe - 3.5, 0, [1.25, Math.max(6, top - bot), 1], 0xffffff, bot);
    ctx.put('foam', x, toe + 1.2, 0, 1.15, 0xffffff, bot - 0.3);
    (zones.waterfall ||= []).push([x, toe]);
  }

  // 2. Đàn voi ma mút đông đúc gặm cỏ trên cao nguyên phía bắc vách đá (z < orcCliffZ)
  for (let k = 0; k < 20; k++) {
    const x = -165 + rnd() * 270;
    const z = orcCliffZ(x) - 20 - rnd() * 42;
    ctx.put('mammoth', x, z, rnd() * TAU, 0.88 + rnd() * 0.24);
  }

  // 3. Chòi lửa canh trên cao nguyên (tái dùng brazier để giữ ngân sách <= 30 loại mesh) kèm khói
  for (const bx of [-120, -10, 62]) {
    const bz = orcCliffZ(bx) - 18;
    const by = ctx.H(bx, bz);
    ctx.put('brazier', bx, bz, 0, 1.6, 0xffffff, by - 0.1);
    smokes.push({ x: cx + bx, z: cz + bz, y: by + 5.2, c: 0xb8bec4 });
  }

  // 4. Núi lửa phía đông bắc xa với dòng dung nham đỏ cam và cột khói tro
  const vx = 175, vz = -245;
  const vy = ctx.H(vx, vz) - 6;
  ctx.put('volcano', vx, vz, 0, 1, 0xffffff, vy);
  zones.volcano = [[vx, vz]];
  smokes.push(
    { x: cx + vx, z: cz + vz, y: vy + 68, c: 0x2c2a2a },
    { x: cx + vx + 4, z: cz + vz - 3, y: vy + 72, c: 0x2c2a2a },
  );
}
