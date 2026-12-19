// Khu mở rộng (vòng 23) — Lấp đầy diện tích tăng ~7–9 lần của kinh đô Orc bằng:
// - Vành ngoài: tường rào gỗ nhọn bao quanh kinh đô (dùng fence phóng cao) + chòi lửa/cờ ở các cổng chính.
// - Khu dân cư Orc: ~7.500 lều da, sạp chợ, đống củi/quặng, lửa trại, cờ tô-tem xếp dày có trật tự
//   (bước ~5.5m thật sau khi nhân ORC_K = 2.7) lấp kín mọi khoảng đất giữa các cụm vòng tròn,
//   đại doanh, chợ, khu rèn và vành tường ngoài.
// - Không đặt bất cứ vật gì vào quảng trường trống trước cổng nam đấu trường ([0, 6], bán kính 14).
import { TAU } from './common.js';

export function models() {
  // Tái dùng các mẫu có sẵn để giữ nguyên ngân sách <= 30 loại InstancedMesh (FPS ≥ 50).
  return {};
}

export function place(ctx) {
  const { rnd, roadGap, dry } = ctx;
  const wardHides = [0x9a6a44, 0x7c5a3a, 0xa87c4c, 0x8e4a2c, 0xb88c58, 0x9c3224];
  const awnings = [0xa8281c, 0xc8a066, 0x8e4a2c, 0xb85a2a, 0xd8c090, 0x9c281e];

  // Giữ trống quảng trường trước cổng nam đấu trường (0, 6), bán kính 14
  const inArenaPlaza = (x, z) => Math.hypot(x, z - 6) < 14;

  // 1. Vành tường gỗ nhọn bao quanh kinh đô (chừa cửa ngõ phía bắc vách đá, cầu nam và đường chính)
  const rx = 178, rz = 136;
  const wallN = 180;
  for (let i = 0; i < wallN; i++) {
    const a = (i / wallN) * TAU;
    const wx = Math.cos(a) * rx - 10;
    const wz = Math.sin(a) * rz;
    if (wz < -118) continue;
    if (!dry(wx, wz) || roadGap(wx, wz) < 3.0) continue;
    ctx.put('fence', wx, wz, -a + Math.PI / 2, [1.6, 4.4, 2.2], 0x563d28);
    if (i % 15 === 0) {
      ctx.put('brazier', wx, wz, 0, 1.8);
      ctx.put('banner', wx + Math.cos(a) * 1.4, wz + Math.sin(a) * 1.4, -a, 1.25);
    }
  }

  // 2. Khu dân cư Orc dày đặc lấp kín mọi khoảng đất trong thành (bước 2.3 thiết kế ≈ 6.2m thật sau × K)
  //    Dùng kiểm tra vùng trực tiếp O(1) thay vì gọi free() O(N²) để sinh >7.500 vật trong vài chục ms.
  let count = 0;
  const step = 2.3;
  for (let gx = -172; gx <= 156; gx += step) {
    for (let gz = -132; gz <= 132; gz += step) {
      if (Math.hypot((gx + 10) / 172, gz / 132) > 0.97) continue;
      // Chừa đại doanh, đấu trường, quảng trường cổng đấu trường, 7 vòng đại sảnh/chợ/yến, pháo đài, vòng đá, suối nóng
      if (gx < -105 && gz < -45) continue;
      if (Math.hypot(gx, gz + 40) < 44) continue;
      if (inArenaPlaza(gx, gz)) continue;
      if (Math.hypot((gx - 155) / 36, (gz + 112) / 30) < 1.0) continue;
      if (Math.hypot(gx - 150, gz - 15) < 22) continue;
      if (gx > 120 && gz > 36 && gz < 72) continue;
      if (Math.hypot(gx - 55, gz - 35) < 14) continue;
      if (Math.hypot(gx + 10, gz + 115) < 12) continue;
      if (Math.hypot(gx + 75, gz + 90) < 12) continue;
      if (Math.hypot(gx - 70, gz + 95) < 12) continue;
      if (Math.hypot(gx + 75, gz + 25) < 12) continue;
      if (Math.hypot(gx - 70, gz + 30) < 12) continue;
      if (Math.hypot(gx + 40, gz - 15) < 10) continue;

      const x = gx + (rnd() - 0.5) * 0.7;
      const z = gz + (rnd() - 0.5) * 0.7;
      if (!dry(x, z)) continue;
      if (roadGap(x, z) < 1.45) continue;

      const roll = rnd();
      const yaw = rnd() * TAU;
      if (roll < 0.48) {
        ctx.put('tent', x, z, yaw, 1.05 + rnd() * 0.28, wardHides[Math.floor(rnd() * wardHides.length)]);
      } else if (roll < 0.88) {
        ctx.put('stall', x, z, yaw, 1.18 + rnd() * 0.24, awnings[Math.floor(rnd() * awnings.length)]);
      } else if (roll < 0.94) {
        ctx.put('oreHeap', x, z, yaw, 0.9 + rnd() * 0.35);
      } else if (roll < 0.97) {
        ctx.put('banner', x, z, yaw, 1.0 + rnd() * 0.2);
      } else {
        ctx.put('brazier', x, z, 0, 1.15);
      }
      count++;
      if (count >= 7800) return;
    }
  }
}
