// Khu 3 — Đấu trường Orc theo ảnh chi tiết bên trong (anh-dau-truong.webp) và cụm đại sảnh nhà dài.
// - Kích thước chuẩn bảng: ngoài ~86 × 68 m thiết kế (rx = 43, rz = 34), cao tường ~14.5 m (Lô vua + đầu lâu bò vượt ~25 m).
// - Sân cát bầu dục rộng có vệt vòng tròn, 2 đấu sĩ orc cầm rìu + khiên đang giao chiến có bụi tung.
// - Tường sân đá đen + gỗ với cổng hầm song sắt, cặp ngà lớn cong vào trong, chậu lửa, cờ đỏ rách.
// - Chuồng gỗ nhốt thú (sói/warg, lợn lòi) có lính canh cầm giáo cạnh mép sân.
// - Khán đài 10 bậc đá đen dựng cao vòng quanh, hàng rào gỗ mỗi tầng, cầu thang chéo, mái vải đỏ rách, 4 tháp canh.
// - Lô vua ở giữa phía bắc: vách đá đen, cổng sắt lớn có xích, cặp ngà khổng lồ, ngai vua orc, mái đỏ rách và ĐẦU LÂU BÒ có sừng.
// - ~420 khán giả orc ngồi (InstancedMesh loại 'spectator') phủ kín 10 bậc khán đài.
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, tusk, C, TAU, ORC_COMPACT } from './common.js';

export const ARENA_TIERS = 10;
export const ARENA_WALL_H = 14.4;
export const ARENA_OUTER = { rx: 43, rz: 34 };
export const ARENA_PIT = { rx: 25.5, rz: 18.5 };

export function models() {
  const arenaParts = [];

  // 1. Sân cát nâu rộng bầu dục + các vệt vòng tròn cày xới + viền đá tối
  arenaParts.push(
    part(cyl(1, 1, 0.35, 40).scale(27.0, 1, 20.0), 0x6f5b43, { y: 0.1 }),
    part(cyl(1, 1, 0.42, 40).scale(25.8, 1, 18.8), C.sand, { y: 0.18 }),
    part(cyl(1, 1, 0.45, 36).scale(20.5, 1, 14.8), 0xc09e70, { y: 0.19 }),
    part(cyl(1, 1, 0.47, 32).scale(14.5, 1, 10.4), 0xd8be94, { y: 0.2 }),
    part(cyl(1, 1, 0.49, 28).scale(8.8, 1, 6.2), 0xb89668, { y: 0.21 }),
  );

  // 2. Hai đấu sĩ orc cầm rìu + khiên tròn đang giao chiến giữa sân + bụi cát tung lên
  const gladiators = [
    { x: -4.2, z: 0.9, ry: Math.PI * 0.46, tunic: 0x7c3424, shieldCol: 0x6e4a2c, axeTilt: -0.55 },
    { x: 4.2, z: -0.9, ry: -Math.PI * 0.54, tunic: 0x4f4438, shieldCol: 0x5c3e26, axeTilt: 0.55 },
  ];
  for (const g of gladiators) {
    const dir = g.x < 0 ? 1 : -1;
    arenaParts.push(
      // Chân + ủng da
      part(box(0.42, 0.95, 0.38), 0x4a3322, { x: g.x - dir * 0.38, y: 0.68, z: g.z - 0.18, rz: dir * 0.22 }),
      part(box(0.42, 0.95, 0.38), 0x4a3322, { x: g.x + dir * 0.38, y: 0.68, z: g.z + 0.18, rz: -dir * 0.18 }),
      // Thân + giáp vai + đầu orc da xanh
      part(box(0.95, 1.05, 0.62), g.tunic, { x: g.x, y: 1.55, z: g.z, ry: g.ry }),
      part(ball(0.32, 1.1, 0.85, 0.9), 0x3b3530, { x: g.x, y: 2.02, z: g.z - dir * 0.46 }),
      part(ball(0.32, 1.1, 0.85, 0.9), 0x3b3530, { x: g.x, y: 2.02, z: g.z + dir * 0.46 }),
      part(ball(0.34, 1, 1.05, 0.95), 0x648436, { x: g.x + dir * 0.08, y: 2.38, z: g.z }),
      // Rìu chiến lớn vung lên
      part(cyl(0.06, 0.07, 2.25, 6), 0x4a3220, { x: g.x - dir * 0.52, y: 2.55, z: g.z + dir * 0.45, rz: g.axeTilt }),
      part(box(0.85, 0.58, 0.12), 0xaeb4bc, { x: g.x - dir * 0.95, y: 3.35, z: g.z + dir * 0.45, rz: g.axeTilt }),
      // Khiên tròn viền sắt
      part(cyl(0.92, 0.92, 0.14, 12).rotateZ(Math.PI / 2), g.shieldCol, { x: g.x + dir * 0.82, y: 1.62, z: g.z - dir * 0.25 }),
      part(cyl(0.3, 0.3, 0.18, 8).rotateZ(Math.PI / 2), 0x9aa0a8, { x: g.x + dir * 0.86, y: 1.62, z: g.z - dir * 0.25 }),
    );
    // Đám bụi tung dưới chân đấu sĩ
    for (let k = 0; k < 5; k++) {
      const dx = g.x - dir * (0.8 + k * 0.55);
      const dz = g.z + (k % 2 === 0 ? 0.55 : -0.5);
      arenaParts.push(part(ball(0.65 + (k % 3) * 0.22, 1.4, 0.55, 1.1), 0xd8c19a, { x: dx, y: 0.48 + (k % 2) * 0.22, z: dz }));
    }
  }

  // 3. Khán đài 10 bậc đá đen dựng cao vòng quanh + tường sân + cổng hầm song sắt + ngà + đuốc + cờ đỏ + mái che
  const N = 32;
  const rockCols = [0x3d3a37, 0x484440, 0x33302e, 0x524d47];
  const stairs = new Set([5, 13, 21, 29]);
  const tunnels = new Set([3, 8, 12, 19, 24, 28]);
  const towers = new Set([6, 10, 22, 26]);

  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU; // a = 0 → bắc (-z), a = π → nam (+z)
    const sinA = Math.sin(a), cosA = -Math.cos(a);
    const ry = Math.atan2(sinA * 34, cosA * 43);
    const isRoyal = Math.abs(a) < 0.26 || a > TAU - 0.26;
    const isSouthGate = Math.abs(a - Math.PI) < 0.21;

    if (isSouthGate) continue;

    // 10 bậc khán đài từ mép sân (rx=27.2, rz=20.2, y=3.6) tới vành ngoài (rx=40.7, rz=31.0, y=14.4)
    const tierStart = isRoyal ? 5 : 0;
    for (let t = tierStart; t < ARENA_TIERS; t++) {
      const rx = 27.2 + t * 1.48;
      const rz = 20.2 + t * 1.18;
      const hTop = 3.6 + (t + 1) * 1.08;
      const segW = (TAU * Math.hypot(rx * sinA, rz * cosA) / N) + 2.6;
      const rCol = rockCols[(i + t) % rockCols.length];
      if (t === 0 || t === ARENA_TIERS - 1 || t % 2 === 0) {
        arenaParts.push(part(box(Math.max(5.8, segW), hTop, 1.85), rCol, {
          x: sinA * rx, y: hTop / 2, z: cosA * rz, ry: -ry,
        }));
      } else {
        arenaParts.push(part(box(Math.max(5.8, segW), 1.35, 1.85), 0x624a34, {
          x: sinA * rx, y: hTop - 0.68, z: cosA * rz, ry: -ry,
        }));
      }
      // Hàng rào gỗ mỗi 2 tầng
      if (t % 2 === 1 && !stairs.has(i)) {
        arenaParts.push(part(box(Math.max(5.6, segW), 0.55, 0.3), 0x5c422c, {
          x: sinA * (rx - 0.72), y: hTop + 0.28, z: cosA * (rz - 0.72), ry: -ry,
        }));
      }
    }

    // Vỏ đá đen ngoài cùng cao ~14.4 m (khép kín bên ngoài)
    arenaParts.push(part(box(8.8, 14.4, 2.2), rockCols[i % rockCols.length], {
      x: sinA * 41.6, y: 7.2, z: cosA * 32.0, ry: -ry,
    }));

    // Cầu thang chéo bằng đá sáng cắt xuyên khán đài
    if (stairs.has(i) && !isRoyal) {
      for (let t = 0; t < ARENA_TIERS; t++) {
        const rx = 26.8 + t * 1.48;
        const rz = 19.8 + t * 1.18;
        const hTop = 3.7 + (t + 1) * 1.08;
        arenaParts.push(part(box(2.2, 0.65, 1.9), 0x7c7264, {
          x: sinA * rx, y: hTop - 0.25, z: cosA * rz, ry: -ry,
        }));
      }
    }

    if (isRoyal) continue;

    // Tường sân thấp bằng đá đen + viền gỗ + cọc nhọn
    arenaParts.push(
      part(box(6.2, 3.6, 1.25), 0x3b3835, { x: sinA * 26.4, y: 1.8, z: cosA * 19.4, ry: -ry }),
      part(box(6.4, 0.5, 1.45), 0x5a3e28, { x: sinA * 26.4, y: 3.6, z: cosA * 19.4, ry: -ry }),
    );

    // Cổng hầm vòm có song sắt + khung gỗ + chậu lửa
    if (tunnels.has(i)) {
      const tx = sinA * 25.9, tz = cosA * 19.0;
      arenaParts.push(
        part(box(3.4, 3.2, 0.8), 0x161210, { x: tx, y: 1.65, z: tz, ry: -ry }),
        part(box(4.2, 0.65, 1.4), C.darkTimber, { x: sinA * 26.0, y: 3.45, z: cosA * 19.1, ry: -ry }),
      );
      for (let b = -2; b <= 2; b++) {
        arenaParts.push(part(cyl(0.06, 0.06, 3.1, 4), 0x5e6268, {
          x: sinA * 25.6 + Math.cos(ry) * b * 0.56,
          y: 1.6,
          z: cosA * 18.8 + Math.sin(ry) * b * 0.56,
        }));
      }
    }

    // Ngà lớn cong vào trong cạnh các cổng và dọc vòng tường
    if (i % 3 === 1) {
      const inward = Math.atan2(-sinA, -cosA);
      arenaParts.push(...tusk(sinA * 26.6, 2.2, cosA * 19.6, 8.8, 0.58, inward, 1.25));
    }

    // Cờ đỏ rách treo quanh tường sân và mặt ngoài
    if (i % 2 === 0) {
      arenaParts.push(
        part(box(1.55, 3.4, 0.14), C.red, { x: sinA * 25.7, y: 2.6, z: cosA * 18.9, ry: -ry }),
        part(box(0.7, 1.2, 0.18), 0x221614, { x: sinA * 25.65, y: 2.8, z: cosA * 18.85, ry: -ry }),
        part(box(2.0, 4.8, 0.16), C.red, { x: sinA * 42.9, y: 9.2, z: cosA * 33.1, ry: -ry }),
      );
    }

    // Đuốc lửa trên giá sắt quanh mép sân
    if (i % 4 === 2) {
      const bx = sinA * 25.4, bz = cosA * 18.6;
      arenaParts.push(
        part(cyl(0.45, 0.3, 0.75, 6), 0x2e2a28, { x: bx, y: 4.15, z: bz }),
        part(cone(0.55, 1.45, 6), C.fire, { x: bx, y: 5.15, z: bz, glow: 1 }),
      );
    }

    // Mái che vải đỏ từng đoạn trên đỉnh khán đài
    if (i % 3 === 0) {
      const mx = sinA * 39.2, mz = cosA * 29.8;
      arenaParts.push(
        part(box(7.8, 0.25, 5.2), 0x9c281c, { x: mx, y: 16.4, z: mz, ry: -ry, rx: 0.12 }),
        part(cyl(0.18, 0.22, 3.2, 5), C.darkTimber, { x: sinA * 37.0, y: 14.8, z: cosA * 28.0 }),
      );
    }

    // 4 tháp canh gỗ ở rìa khán đài
    if (towers.has(i)) {
      const wx = sinA * 41.2, wz = cosA * 31.6;
      arenaParts.push(
        part(box(3.8, 5.8, 3.8), C.darkTimber, { x: wx, y: 16.8, z: wz, ry: -ry }),
        part(cyl(0.4, 3.1, 2.4, 4).rotateY(Math.PI / 4), 0x6b281c, { x: wx, y: 20.6, z: wz, ry: -ry }),
        part(cone(0.45, 1.15, 6), C.fire, { x: wx, y: 18.2, z: wz, glow: 1 }),
      );
    }
  }

  // 4. Bốn chuồng gỗ nhốt thú ở mép sân (sói lớn/warg & lợn lòi) + lính canh cầm giáo
  const cages = [
    { x: -20.5, z: 7.5, ry: 0.35, beast: 'warg' },
    { x: -19.5, z: -7.5, ry: -0.35, beast: 'boar' },
    { x: 20.5, z: 7.5, ry: Math.PI - 0.35, beast: 'warg' },
    { x: 19.5, z: -7.5, ry: Math.PI + 0.35, beast: 'boar' },
  ];
  for (const cg of cages) {
    // Khung song gỗ chuồng thú
    arenaParts.push(
      part(box(4.6, 0.22, 3.2), 0x4d3724, { x: cg.x, y: 0.12, z: cg.z, ry: cg.ry }),
      part(box(4.6, 0.2, 0.22), C.darkTimber, { x: cg.x, y: 2.0, z: cg.z + 1.5, ry: cg.ry }),
      part(box(4.6, 0.2, 0.22), C.darkTimber, { x: cg.x, y: 2.0, z: cg.z - 1.5, ry: cg.ry }),
    );
    for (let k = -2; k <= 2; k++) {
      arenaParts.push(
        part(cyl(0.09, 0.11, 2.2, 5), C.timber, { x: cg.x + k * 1.0, y: 1.1, z: cg.z + 1.45 }),
        part(cyl(0.09, 0.11, 2.2, 5), C.timber, { x: cg.x + k * 1.0, y: 1.1, z: cg.z - 1.45 }),
      );
    }
    // Con thú bên trong (sói warg xám hoặc lợn lòi nâu sẫm)
    const bCol = cg.beast === 'warg' ? 0x6c6862 : 0x5c4230;
    arenaParts.push(
      part(box(1.9, 0.95, 0.85), bCol, { x: cg.x, y: 0.85, z: cg.z, ry: cg.ry }),
      part(ball(0.45, 1.2, 0.95, 0.9), bCol, { x: cg.x + (cg.x < 0 ? 1.1 : -1.1), y: 1.05, z: cg.z }),
    );
    // Lính canh orc cầm giáo cạnh chuồng
    const gx = cg.x + (cg.x < 0 ? 3.1 : -3.1), gz = cg.z;
    arenaParts.push(
      part(box(0.6, 1.35, 0.48), 0x4c3a28, { x: gx, y: 0.95, z: gz }),
      part(ball(0.28, 1, 1, 1), 0x5a7a34, { x: gx, y: 1.9, z: gz }),
      part(cyl(0.05, 0.05, 2.8, 4), 0x6a5036, { x: gx + 0.42, y: 1.45, z: gz }),
      part(cone(0.11, 0.45, 4), 0xb8bec6, { x: gx + 0.42, y: 2.95, z: gz }),
    );
  }

  // 5. LÔ VUA ở giữa phía bắc (z = -18..-32, quay mặt vào giữa sân +z) — tâm điểm ảnh anh-dau-truong.webp
  // Vách đá đen nâng đỡ
  arenaParts.push(
    part(box(19.5, 9.8, 8.2), 0x353230, { y: 4.9, z: -24.5 }),
    part(box(23.0, 7.6, 7.2), 0x403c39, { y: 3.8, z: -26.8 }),
    // Cổng sắt khổng lồ (portcullis) dưới lô vua
    part(box(7.8, 6.8, 1.8), 0x100c0a, { y: 3.4, z: -20.2 }),
    part(box(9.6, 1.1, 2.4), C.darkTimber, { y: 7.0, z: -20.0 }),
  );
  for (let b = -4; b <= 4; b++) {
    arenaParts.push(part(cyl(0.1, 0.1, 6.6, 5), 0x6a6e74, { x: b * 0.82, y: 3.35, z: -19.55 }));
  }
  for (let h = 1; h <= 4; h++) {
    arenaParts.push(part(box(7.4, 0.14, 0.16), 0x565a60, { y: h * 1.35, z: -19.5 }));
  }
  // Xích sắt lớn chăng sang hai bên cổng vua
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      arenaParts.push(part(box(1.1, 0.24, 0.24), 0x383a3e, {
        x: s * (4.4 + k * 0.95),
        y: 6.2 + Math.sin((k / 4) * Math.PI) * -0.9 + k * 0.22,
        z: -19.1,
        rz: s * 0.28,
      }));
    }
    // Đôi ngà khổng lồ ôm cổng sắt dưới lô vua
    arenaParts.push(...tusk(s * 5.2, 0.2, -19.4, 9.8, 0.72, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1.15));
    // Cặp ngà vươn cao hai bên mái lô vua
    arenaParts.push(...tusk(s * 8.6, 9.6, -20.6, 12.2, 0.72, s > 0 ? -Math.PI / 2 + 0.3 : Math.PI / 2 - 0.3, 1.05));
    // Đuốc lửa lớn góc sân khấu vua
    arenaParts.push(
      part(cyl(0.55, 0.38, 1.1, 6), 0x2e2a28, { x: s * 6.8, y: 10.2, z: -19.6 }),
      part(cone(0.75, 1.9, 6), C.fire, { x: s * 6.8, y: 11.6, z: -19.6, glow: 1 }),
    );
  }
  // Sân khấu gỗ + ngai vua orc + 2 cận vệ
  arenaParts.push(
    part(box(14.0, 0.9, 5.2), 0x523926, { y: 9.8, z: -21.2 }),
    part(box(14.0, 1.1, 0.45), C.darkTimber, { y: 10.7, z: -18.8 }),
    // Vua orc (đứng/ngồi uy nghi giữa ngai)
    part(box(1.9, 2.4, 1.4), 0x3b281a, { y: 11.2, z: -21.4 }),
    part(box(1.5, 1.45, 0.9), 0x8e6e36, { y: 11.55, z: -20.6 }),
    part(ball(0.46, 1, 1.05, 1), 0x668838, { y: 12.7, z: -20.5 }),
    // 2 cận vệ
    part(box(0.85, 1.85, 0.6), 0x4c3424, { x: -2.8, y: 11.2, z: -20.6 }),
    part(ball(0.32, 1, 1, 1), 0x587634, { x: -2.8, y: 12.45, z: -20.6 }),
    part(box(0.85, 1.85, 0.6), 0x4c3424, { x: 2.8, y: 11.2, z: -20.6 }),
    part(ball(0.32, 1, 1, 1), 0x587634, { x: 2.8, y: 12.45, z: -20.6 }),
    // Cờ đỏ hình đầu lâu treo giữa ban công vua
    part(box(3.2, 4.6, 0.18), C.red, { y: 9.2, z: -18.4 }),
    part(box(1.4, 1.8, 0.22), 0x1a100c, { y: 9.6, z: -18.32 }),
    // Mái vải đỏ rách lớn phủ lô vua
    part(cyl(1.8, 12.8, 7.6, 8).scale(1.25, 1, 0.68), 0x9c281c, { y: 18.2, z: -22.2 }),
    part(box(18.5, 0.5, 1.2), C.darkTimber, { y: 14.5, z: -18.2 }),
    // ĐẦU LÂU BÒ KHỔNG LỒ có sừng trên đỉnh lô vua
    part(ball(2.25, 1.05, 1.38, 0.95), C.bone, { y: 20.6, z: -18.8 }),
    part(box(1.8, 2.2, 1.4), C.bone, { y: 18.6, z: -18.4 }),
    part(ball(0.55, 0.9, 1.1, 0.6), 0x18120e, { x: -0.92, y: 20.5, z: -17.1 }),
    part(ball(0.55, 0.9, 1.1, 0.6), 0x18120e, { x: 0.92, y: 20.5, z: -17.1 }),
    ...tusk(-1.8, 21.6, -18.6, 8.8, 0.68, Math.PI / 2 - 0.18, -1.35, C.bone),
    ...tusk(1.8, 21.6, -18.6, 8.8, 0.68, -Math.PI / 2 + 0.18, -1.35, C.bone),
  );

  // 6. Cổng chính phía nam (khung gỗ tối + 2 chậu lửa)
  for (const sx of [-1, 1]) {
    arenaParts.push(
      part(box(4.4, 13.5, 4.2), C.darkTimber, { x: sx * 9.5, y: 6.75, z: 31.2 }),
      part(cyl(0.95, 0.65, 1.35, 6), 0x3a3430, { x: sx * 9.5, y: 14.1, z: 31.2 }),
      part(cone(0.95, 2.2, 6), C.fire, { x: sx * 9.5, y: 15.8, z: 31.2, glow: 1 }),
    );
  }
  arenaParts.push(part(box(23.5, 2.2, 3.8), C.timber, { y: 12.6, z: 31.2 }));

  const arena = merge(arenaParts);

  // Mẫu khán giả orc ngồi trên khán đài (InstancedMesh, màu áo theo tint)
  const spectator = merge([
    part(box(0.85, 1.05, 0.65), 0xffffff, { y: 0.52, tint: 1 }),
    part(ball(0.32, 1, 1.05, 0.95), 0x5d7e34, { y: 1.32 }),
    part(box(0.24, 0.65, 0.24), 0x5d7e34, { x: -0.52, y: 1.08, rz: 0.35 }),
    part(box(0.24, 0.65, 0.24), 0x5d7e34, { x: 0.52, y: 1.08, rz: -0.35 }),
  ]);

  // Đại sảnh nhà tròn/bầu dục kiểu lều vua (đúng anh-tren-cao.webp)
  const lhParts = [
    part(cyl(6.8, 7.2, 0.7, 14), C.stone, { y: 0.35 }),
    part(cyl(5.8, 6.2, 2.5, 14), C.darkTimber, { y: 1.85 }),
    part(cyl(2.2, 8.2, 4.6, 14), 0xffffff, { y: 4.8, tint: 1 }),
    part(cyl(8.25, 8.45, 0.42, 14), C.darkTimber, { y: 2.7 }),
    part(cyl(0.55, 4.4, 3.8, 12), 0xffffff, { y: 8.2, tint: 1 }),
    part(cyl(0.14, 0.18, 3.6, 6), C.darkTimber, { y: 11.4 }),
    part(box(2.4, 1.15, 0.12), C.red, { x: 1.25, y: 12.2 }),
    part(cyl(0.75, 0.95, 0.7, 8), C.darkTimber, { y: 9.8, z: -0.9 }),
    part(box(2.8, 2.5, 0.45), 0x260f06, { y: 1.8, z: 6.0 }),
    part(box(2.1, 2.0, 0.3), 0xff6218, { y: 1.65, z: 6.18, glow: 1 }),
    ...tusk(-2.6, 0.2, 7.0, 8.4, 0.52, Math.PI / 2, 1.75),
    ...tusk(2.6, 0.2, 7.0, 8.4, 0.52, -Math.PI / 2, 1.75),
    ...tusk(-1.1, 9.2, 1.4, 4.6, 0.36, -Math.PI / 2 + 0.35, 1.6),
    ...tusk(1.1, 9.2, 1.4, 4.6, 0.36, Math.PI / 2 - 0.35, 1.6),
    ...[-3.8, 3.8].map((x) => part(box(1.1, 2.9, 0.14), C.red, { x, y: 2.5, z: 6.15 })),
    ...[-2.4, 2.4].flatMap((x) => [
      part(cyl(0.38, 0.26, 0.85, 6), 0x3a3430, { x, y: 0.75, z: 7.4 }),
      part(cone(0.34, 0.8, 6), C.fire, { x, y: 1.5, z: 7.4, glow: 1 }),
    ]),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const rx = Math.sin(a), rz = Math.cos(a);
    lhParts.push(part(cyl(0.22, 0.26, 2.8, 5), 0x2a1b12, { x: rx * 6.25, y: 1.9, z: rz * 6.25 }));
    lhParts.push(part(box(0.26, 6.9, 0.28), C.darkTimber, {
      x: rx * 5.1, y: 4.9, z: rz * 5.1, rx: -rz * 0.88, rz: rx * 0.88,
    }));
    if (i % 2 === 0 && i !== 0) {
      lhParts.push(...tusk(rx * 7.6, 2.4, rz * 7.6, 3.2, 0.22, a, 1.35));
    }
  }
  const longhouse = merge(lhParts);

  return { arena, spectator, longhouse };
}

export function place(ctx) {
  // Đấu trường đúng chuẩn 86 × 68 m thiết kế (scale = 1.0 trực tiếp, không phóng 3.15 lần)
  const ax = 0, az = -40;
  ctx.reserve(ax, az, 43, 'arena');
  const ay = ctx.foot(ax, az, 26) - 0.15;
  ctx.put('arena', ax, az, 0, 1.0, 0xffffff, ay);

  // Rải ~420 khán giả orc ngồi đều khắp 10 bậc khán đài (chừa Lô vua, cổng nam và 4 cầu thang chéo)
  const tunics = [0x8c2a1e, 0x6b4a2e, 0x9c6e3a, 0x523c28, 0xa83824, 0x4b5c34, 0x7a5638];
  const stairs = [5, 13, 21, 29];
  const stepN = 64;
  let crowdCount = 0;
  for (let t = 0; t < ARENA_TIERS; t++) {
    const rx = 27.2 + t * 1.48;
    const rz = 20.2 + t * 1.18;
    const y = ay + 3.6 + (t + 1) * 1.08;
    const perRing = 48 + Math.floor(t * 2.5);
    for (let k = 0; k < perRing; k++) {
      const a = (k / perRing) * TAU;
      const isRoyal = Math.abs(a) < 0.30 || a > TAU - 0.30;
      const isSouth = Math.abs(a - Math.PI) < 0.24;
      if (isRoyal || isSouth) continue;
      const segIdx = Math.round((a / TAU) * 32) % 32;
      if (stairs.includes(segIdx)) continue;
      if (crowdCount >= 480) break;
      const ox = Math.sin(a) * rx;
      const oz = -Math.cos(a) * rz;
      // Quy đổi offset 1:1 mét về hệ tọa độ trước nhân ORC_COMPACT để khán giả đứng đúng bậc khán đài
      ctx.put(
        'spectator',
        ax + ox / ORC_COMPACT,
        az + oz / ORC_COMPACT,
        Math.atan2(-ox, -oz),
        0.92 + (k % 3) * 0.08,
        tunics[(k + t * 3) % tunics.length],
        y,
      );
      crowdCount++;
    }
  }
  // Cờ lớn trước cổng nam đấu trường
  for (const s of [-1, 1]) ctx.put('banner', ax + s * 11.5, az + 36.5, 0, 1.5);

  // 5 khu đại sảnh lều vua xếp hình bông hoa + 1 sảnh chợ lớn
  const hideRoofs = [0x8e4a2c, 0x9a6a44, 0x7c3a24, 0xa8743f, 0x823622, 0xb06e3a];
  const compounds = [
    [-10, -115, 23, 1.35],
    [-75, -90, 23, 1.32],
    [70, -95, 23, 1.35],
    [-75, -25, 23, 1.30],
    [70, -30, 23, 1.32],
    [-40, 15, 19, 1.25],
  ];
  compounds.forEach(([x, z, rr, sc], idx) => {
    ctx.reserve(x, z, 11.5, 'longhouse');
    const y = ctx.foot(x, z, 6.5) - 0.1;
    ctx.put('longhouse', x, z, ctx.face(x, z, ax, az), sc, hideRoofs[idx % hideRoofs.length], y);
    ctx.smokes.push({ x: ctx.cx + x, z: ctx.cz + z, y: y + 8.5 * sc, c: 0xd8dce0 });
    const nHut = rr >= 22 ? 6 : 5;
    for (let k = 0; k < nHut; k++) {
      const a = (k / nHut) * TAU + idx * 0.35;
      const distR = k % 2 === 0 ? rr - 6.2 : rr - 9.4;
      const tx = x + Math.cos(a) * distR, tz = z + Math.sin(a) * distR;
      if (ctx.dry(tx, tz) && ctx.roadGap(tx, tz) >= 1.95 && ctx.free(tx, tz, 1.55)) {
        ctx.reserve(tx, tz, 1.55, 'longhouseYard');
        ctx.put('tent', tx, tz, ctx.face(tx, tz, x, z), 0.95, hideRoofs[(idx + k) % hideRoofs.length]);
      }
      if (k % 2 === 0) {
        const bx = x + Math.cos(a + 0.25) * (rr - 2.6), bz = z + Math.sin(a + 0.25) * (rr - 2.6);
        if (ctx.dry(bx, bz) && ctx.free(bx, bz, 0.35)) ctx.put('banner', bx, bz, a, 0.95);
      }
    }
  });
}
