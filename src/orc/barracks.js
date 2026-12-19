// Khu 2 — Đại doanh tây bắc (x -170…-60, z -110…-40).
// Bản thô giữ cổng ngà, chậu lửa và cờ đỏ quanh doanh (từ army.js hoặc tọa độ quy hoạch).
// Vòng 3 sẽ bổ sung tường đá/gỗ, ~8 tháp canh, dãy trại lính, sân tập, kỵ binh, bia bắn cung.
import { part, merge } from '../models.js';
import { cyl, cone, tusk, C, yawOf } from './common.js';

export function models() {
  const tuskGate = merge([
    ...tusk(-3.6, 0, 0, 9, 0.75, Math.PI / 2, 1.7),
    ...tusk(3.6, 0, 0, 9, 0.75, -Math.PI / 2, 1.7),
  ]);
  const brazier = merge([
    part(cyl(0.08, 0.08, 2.2, 4), C.darkTimber, { y: 1.1 }),
    part(cyl(0.55, 0.3, 0.5, 6), 0x3a3430, { y: 2.3 }),
    part(cone(0.45, 1, 6), C.fire, { y: 3, glow: 1 }),
  ]);
  return { tuskGate, brazier };
}

export function place(ctx) {
  const { cx, cz, realm } = ctx;
  // Giữ chỗ cho khu đại doanh tây bắc
  ctx.reserve(-115, -75, 42, 'barracks');
  const k7 = realm?.kingdoms?.find((k) => k.region === 7);
  if (k7?.camp) {
    const { yaw = 0 } = k7.camp;
    const fx = Math.cos(yaw), fz = Math.sin(yaw), rx = -fz, rz = fx;
    const lx0 = k7.camp.x - cx, lz0 = k7.camp.z - cz;
    const cp = (lx, lz) => [lx0 + rx * lx + fx * lz, lz0 + rz * lx + fz * lz];
    ctx.put('tuskGate', ...cp(0, 23.5), yawOf(fx, fz), 1);
    for (const s of [-1, 1]) {
      ctx.put('brazier', ...cp(s * 5.5, 24.5), 0, 1.2);
      ctx.put('banner', ...cp(s * 8, 25), yawOf(fx, fz), 1.2);
    }
    for (const [lx, lz] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) {
      ctx.put('brazier', ...cp(lx * 1.08, lz * 1.08), 0, 1.4);
    }
    return;
  }
  // Khi chưa có k7.camp (kiểm thử hoặc xem sớm): đặt cổng ngà tường đông mở về đấu trường
  const gx = -62, gz = -75;
  ctx.put('tuskGate', gx, gz, Math.PI / 2, 1.2);
  for (const s of [-1, 1]) {
    ctx.put('brazier', gx + 1, gz + s * 5.5, 0, 1.2);
    ctx.put('banner', gx + 2, gz + s * 8, Math.PI / 2, 1.2);
  }
  for (const [bx, bz] of [[-165, -105], [-65, -105], [-165, -45], [-65, -45]]) {
    ctx.put('brazier', bx, bz, 0, 1.4);
  }
}
