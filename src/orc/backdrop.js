// Khu 11 — Phông nền: cao nguyên cỏ bắc có đàn voi ma mút + cột lửa/khói,
// 4 thác nước đổ từ vách bắc và hai bên gò pháo đài, núi lửa khổng lồ xa đông bắc
// (cách tâm ≥ 450) có sườn đá đen sần, dung nham uốn lượn và khói tro mềm, cùng dãy núi tuyết xa phía bắc.
import { orcCliffZ } from '../atlas.js';
import { part, merge } from '../models.js';
import { box, cyl, ball, TAU } from './common.js';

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
    part(ball(0.9, 1.1, 0.6, 1.0), 0x56504a, { x: 2.2, y: 0.25, z: 0.2 }),
    part(ball(0.8, 1.0, 0.55, 0.9), 0x4c4640, { x: -2.1, y: 0.2, z: 0.3 }),
  ]);

  const puff = part(ball(1, 1, 1, 1, 1), 0xffffff, { tint: 1 });

  // Núi lửa phía đông bắc xa + dãy núi tuyết chân trời bắc (gộp cùng loại 'volcano' giữ ngân sách <= 30 loại mesh)
  const volcanoParts = [
    // Thân núi lửa lớn gồ ghề đá đen sần (nhiều khối chồng lệch, tránh kiểu nón hoạt hình)
    part(ball(118, 1.35, 0.85, 1.15, 1), 0x2c2827, { y: 12 }),
    part(ball(96, 1.25, 0.9, 1.1, 1), 0x252222, { x: -32, y: 22, z: 18 }),
    part(ball(92, 1.2, 0.88, 1.1, 1), 0x312c2b, { x: 38, y: 18, z: -14 }),
    part(cyl(34, 92, 92, 11), 0x242020, { y: 74 }),
    part(cyl(24, 46, 36, 10), 0x1e1b1b, { y: 122 }),
    // Miệng núi lửa rực dung nham đỏ cam
    part(cyl(22, 18, 4.5, 12), 0xff4a10, { y: 139.5, glow: 1 }),
    part(cyl(13, 11, 5.2, 10), 0xffaa28, { y: 140.2, glow: 1 }),
  ];

  // 3 dòng dung nham uốn lượn mềm tự nhiên trên sườn nam
  const streams = [
    { baseAng: -0.22, wave: 0.16, len: 86, wid: 4.0 },
    { baseAng: 0.14, wave: -0.18, len: 96, wid: 4.8 },
    { baseAng: 0.48, wave: 0.12, len: 74, wid: 3.4 },
  ];
  for (const st of streams) {
    for (let s = 0; s < 10; s++) {
      const k = (s + 0.5) / 10;
      const ang = st.baseAng + Math.sin(k * Math.PI * 2.2) * st.wave;
      const r = 20 + k * st.len;
      const y = 136 - k * 96;
      const x = Math.sin(ang) * r;
      const z = Math.cos(ang) * r;
      const col = s < 3 ? 0xff9a24 : s < 7 ? 0xff4e12 : 0xd02e0c;
      volcanoParts.push(part(ball(st.wid * (0.95 - k * 0.25), 0.9, 0.55, 2.2, 0), col, {
        x,
        y,
        z,
        ry: ang,
        rx: 0.78,
        glow: 1,
      }));
    }
  }

  // Dãy núi tuyết xa chạy ngang chân trời phía bắc (tương đối so với tâm núi lửa ở [360, -470])
  const snowPeaks = [
    [-760, -40, 125, 115],
    [-610, -70, 115, 145],
    [-460, -50, 130, 135],
    [-310, -80, 120, 155],
    [-160, -60, 105, 125],
    [180, -30, 110, 118],
  ];
  for (const [px, pz, rad, h] of snowPeaks) {
    volcanoParts.push(
      part(cyl(rad * 0.16, rad, h, 9), 0x4b535e, { x: px, y: h * 0.42, z: pz }),
      part(cyl(rad * 0.08, rad * 0.46, h * 0.42, 9), 0xdfe7ef, { x: px, y: h * 0.76, z: pz }),
    );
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

  // 4. Núi lửa khổng lồ xa phía đông bắc (cách tâm ≈ 592 đơn vị, sau cao nguyên)
  const vx = 360, vz = -470;
  const vy = ctx.H(vx, vz) - 12;
  ctx.put('volcano', vx, vz, 0, 1, 0xffffff, vy);
  zones.volcano = [[vx, vz]];
  smokes.push(
    { x: cx + vx, z: cz + vz, y: vy + 142, c: 0x3b3838, volcano: true },
    { x: cx + vx + 12, z: cz + vz - 8, y: vy + 150, c: 0x4b4746, volcano: true },
  );
}
