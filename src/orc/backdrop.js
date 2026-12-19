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
  const { cx, cz, rnd, zones, smokes, steams, extras } = ctx;

  // 1. Bốn thác nước đổ từ khe vách đá bắc (z ≈ -150): hồ nhỏ chân thác + đá tảng + sương mù mờ
  //    (dải nước chảy cuộn UV theo thời gian do createOrcCapital dựng từ zones.waterfall)
  const wfXs = [-95, -15, 75, 188];
  for (const x of wfXs) {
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

  // 2. Lớp MESH ĐÁ bazan/đá phiến ốp kín mặt vách bắc, vách gò pháo đài và vách bậc mỏ tây
  //    (giữ ngoài plan.statics để không vượt ngân sách 30 loại mesh tĩnh, dựng thành 1 InstancedMesh riêng)
  const rockCols = [0x3d3833, 0x46403a, 0x4f4841, 0x5a5148, 0x423d37];
  const cliffRocks = [];
  const pushRock = (x, y, z, sx, sy, sz, yaw) => {
    cliffRocks.push({
      x: cx + x,
      y,
      z: cz + z,
      sx,
      sy,
      sz,
      yaw,
      color: rockCols[Math.floor(rnd() * rockCols.length)],
    });
  };

  // 2a. Vách đá bắc (x -200…+210): 2–3 tầng đá bazan xếp dọc mặt dốc, chừa khe cho 4 thác nước
  for (let x = -196; x <= 208; x += 8.5) {
    if (wfXs.some((wx) => Math.abs(x - wx) < 5.5)) continue;
    const toe = orcCliffZ(x);
    const yBot = ctx.H(x, toe + 1);
    const yTop = ctx.H(x, toe - 11);
    const h = Math.max(10, yTop - yBot);
    // Tầng dưới gần chân vách
    pushRock(
      x + (rnd() - 0.5) * 2.5,
      yBot + h * 0.22,
      toe - 1.5 - rnd() * 2.2,
      5.5 + rnd() * 4.5,
      h * 0.38 + rnd() * 2.0,
      3.5 + rnd() * 2.8,
      (rnd() - 0.5) * 0.5,
    );
    // Tầng giữa lồi ra tạo gờ đá ngang
    pushRock(
      x + (rnd() - 0.5) * 3.0,
      yBot + h * 0.56,
      toe - 4.2 - rnd() * 2.2,
      6.0 + rnd() * 4.8,
      h * 0.32 + rnd() * 2.2,
      3.2 + rnd() * 2.6,
      (rnd() - 0.5) * 0.6,
    );
    // Mỏm đá nhô ở mép trên vách
    if (rnd() < 0.72) {
      pushRock(
        x + (rnd() - 0.5) * 2.8,
        yTop - 1.8 - rnd() * 2.0,
        toe - 7.8 - rnd() * 2.0,
        4.5 + rnd() * 4.2,
        4.2 + rnd() * 3.2,
        3.0 + rnd() * 2.4,
        rnd() * TAU,
      );
    }
  }

  // 2b. Vách gò pháo đài đông bắc (155, -112, rx=32, rz=26)
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    const rx = 155 + Math.cos(a) * 33;
    const rz = -112 + Math.sin(a) * 27;
    const yBot = ctx.H(rx + Math.cos(a) * 5, rz + Math.sin(a) * 5);
    const yTop = ctx.H(155, -112);
    const h = Math.max(10, yTop - yBot);
    pushRock(
      rx,
      yBot + h * 0.35 + (rnd() - 0.5) * 3,
      rz,
      5.2 + rnd() * 3.8,
      h * 0.55 + rnd() * 3.5,
      4.0 + rnd() * 2.8,
      a + (rnd() - 0.5) * 0.4,
    );
  }

  // 2c. Vách bậc đá xám khu mỏ phía tây (x ≈ -148, -168, -188)
  for (const mx of [-148, -168, -188]) {
    for (let z = -10; z <= 130; z += 12) {
      if (mx === -148 && (Math.abs(z - 15) < 7 || Math.abs(z - 42) < 7)) continue;
      if (mx === -168 && (Math.abs(z - 28) < 7 || Math.abs(z - 72) < 7)) continue;
      const y = ctx.H(mx, z);
      pushRock(mx - 1.5, y - 0.6, z + (rnd() - 0.5) * 2, 4.2 + rnd() * 2.4, 4.8 + rnd() * 2.2, 6.2 + rnd() * 3.4, (rnd() - 0.5) * 0.25);
    }
  }
  extras.cliffRocks = cliffRocks;

  // 3. Đá tảng lởm chởm rải dọc chân vách bắc (che dải đất trơn và tạo cảm giác vách đá đổ)
  for (let x = -175; x <= 195; x += 18) {
    if (wfXs.some((wx) => Math.abs(x - wx) < 8)) continue;
    const toe = orcCliffZ(x);
    const bx = x + (rnd() - 0.5) * 6;
    const bz = toe + 1.2 + rnd() * 4.5;
    if (!ctx.dry(bx, bz)) continue;
    const sc = 0.85 + rnd() * 1.15;
    ctx.put('foam', bx, bz, rnd() * TAU, [sc, sc * (0.8 + rnd() * 0.7), sc], 0xffffff, ctx.H(bx, bz) - 0.35);
  }

  // 4. Đàn voi ma mút chia 4 nhóm trên cao nguyên phía bắc vách đá (z < orcCliffZ)
  const herds = [[-135, -36], [-55, -42], [25, -38], [95, -46]];
  for (const [hx, hz] of herds) {
    for (let k = 0; k < 5; k++) {
      const x = hx + (rnd() - 0.5) * 26;
      const z = orcCliffZ(x) + hz + (rnd() - 0.5) * 18;
      ctx.put('mammoth', x, z, rnd() * TAU, 0.86 + rnd() * 0.10); // cao 3.7–4.1 (bảng tỉ lệ 3.6–4.2)
    }
  }

  // 5. Chòi lửa canh trên cao nguyên (tái dùng brazier để giữ ngân sách <= 30 loại mesh) kèm khói
  for (const bx of [-145, -20, 60]) {
    const bz = orcCliffZ(bx) - 18;
    const by = ctx.H(bx, bz);
    ctx.put('brazier', bx, bz, 0, 1.6, 0xffffff, by - 0.1);
    smokes.push({ x: cx + bx, z: cz + bz, y: by + 5.2, c: 0xb8bec4 });
  }

  // (đã bỏ hẳn núi lửa khỏi phông nền theo yêu cầu của anh)
}
