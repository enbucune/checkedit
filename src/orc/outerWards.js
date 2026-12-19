// Vành tường gỗ ngoài kinh đô Orc (vòng 24):
// - Bỏ lặp lại 7.800 lều/sạp sọc đỏ trắng ở vòng 23 vì kinh đô đã thu gọn theo tỉ lệ mới (≤ ~170 đơn vị thế giới).
// - Giữ tường gỗ nhọn bao quanh kinh đô có tháp canh/chậu lửa/cờ đỏ ở các cổng lớn.
// - Chỉ điểm xuyết thưa một số lều da và đống củi/quặng ở khoảng đất trống hợp lý ngoài lõi chợ.
import { TAU } from './common.js';

export function models() {
  // Tái dùng các mẫu có sẵn để giữ tổng số loại InstancedMesh ≤ 30.
  return {};
}

export function place(ctx) {
  const { rnd, roadGap, dry } = ctx;
  const wardHides = [0x9a6a44, 0x7c5a3a, 0xa87c4c, 0x8e4a2c];

  // Giữ trống quảng trường trước cổng nam đấu trường (0, 6), bán kính 14
  const inArenaPlaza = (x, z) => Math.hypot(x, z - 6) < 14;

  // 1. Vành tường gỗ nhọn bao quanh kinh đô (bán kính compact ~100×76m thiết kế ≈ 150×114 đơn vị thế giới)
  const rx = 178, rz = 136;
  const wallN = 128;
  for (let i = 0; i < wallN; i++) {
    const a = (i / wallN) * TAU;
    const wx = Math.cos(a) * rx - 10;
    const wz = Math.sin(a) * rz;
    if (wz < -118) continue;
    if (!dry(wx, wz) || roadGap(wx, wz) < 4.5) continue;
    ctx.put('fence', wx, wz, -a + Math.PI / 2, [1.8, 3.6, 1.8], 0x563d28);
    if (i % 16 === 0) {
      ctx.put('brazier', wx, wz, 0, 1.45);
      ctx.put('banner', wx + Math.cos(a) * 1.8, wz + Math.sin(a) * 1.8, -a, 1.15);
    }
  }

  // 2. Điểm xuyết thưa vài lều da dân cư ngoài rìa (không lấp sạp chợ đỏ trắng ra ngoài khu chợ)
  let count = 0;
  const step = 13;
  for (let gx = -165; gx <= 148; gx += step) {
    for (let gz = -112; gz <= 122; gz += step) {
      if (Math.hypot((gx + 10) / 168, gz / 128) > 0.94) continue;
      // Chừa đại doanh, đấu trường, quảng trường cổng đấu trường, pháo đài, vòng đá, suối nóng, 7 vòng đại sảnh/yến
      if (gx < -105 && gz < -45) continue;
      if (Math.hypot(gx, gz + 40) < 78) continue;
      if (inArenaPlaza(gx, gz)) continue;
      if (Math.hypot((gx - 155) / 38, (gz + 112) / 32) < 1.0) continue;
      if (Math.hypot(gx - 150, gz - 15) < 26) continue;
      if (gx > 118 && gz > 34 && gz < 74) continue;
      if (Math.hypot(gx - 55, gz - 35) < 20) continue;
      if (Math.hypot(gx + 10, gz + 115) < 18) continue;
      if (Math.hypot(gx + 75, gz + 90) < 18) continue;
      if (Math.hypot(gx - 70, gz + 95) < 18) continue;
      if (Math.hypot(gx + 75, gz + 25) < 18) continue;
      if (Math.hypot(gx - 70, gz + 30) < 18) continue;
      if (Math.hypot(gx + 40, gz - 15) < 16) continue;

      const x = gx + (rnd() - 0.5) * 2.5;
      const z = gz + (rnd() - 0.5) * 2.5;
      if (!dry(x, z) || roadGap(x, z) < 3.0) continue;

      const roll = rnd();
      const yaw = rnd() * TAU;
      if (roll < 0.72) {
        ctx.put('tent', x, z, yaw, 0.92 + rnd() * 0.2, wardHides[Math.floor(rnd() * wardHides.length)]);
      } else if (roll < 0.9) {
        ctx.put('oreHeap', x, z, yaw, 0.8 + rnd() * 0.25);
      } else {
        ctx.put('brazier', x, z, 0, 1.05);
      }
      count++;
      if (count >= 160) return;
    }
  }
}
