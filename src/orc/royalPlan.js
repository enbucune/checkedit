// Local hall coordinates. The threshold is behind the viewer, the throne faces +Z.
export const stairs = { first: 32, count: 24, rise: 0.21, run: 0.4, half: 3.7 };
export function ground(x, z) {
  const { first, count, rise, run, half } = stairs,
    d = -z;
  if (d < first) return 0;
  if (d < first + count * run && Math.abs(x) <= half) return (1 + Math.floor((d - first) / run)) * rise;
  if (d >= 41.6 || (d >= 39 && Math.abs(x) > half && Math.abs(x) < 12)) return count * rise;
  return 0;
}
export const fires = [];
for (const s of [-1, 1]) {
  for (const [x, d, y, r] of [
    [6.8, 23, 0, 1],
    [6.8, 31, 0, 0.81],
    [6, 40.5, 5.04, 0.93],
    [11, 40.5, 5.04, 0.7],
    [10.5, 15, 0, 1],
    [13.6, 32, 0, 1],
  ])
    fires.push([s * x, y, -d, r]);
}
export const mainView = [0, 2.3, 0, 0, 8.65, -42, 46];
export const seatView = [3, 6.95, -35, 0, 8.58, -46, 47];
// Phóng cả sảnh trong lòng núi; lính, bàn ghế chia lại cho hệ số này để giữ đúng cỡ orc ngoài sân.
export const HALL_SCALE = 1.7;
// Cửa sảnh (toạ độ sảnh) khớp tiết diện hầm cổng 6 x 9.5 của thành.
export const door = { half: 3 / HALL_SCALE, height: 9.45 / HALL_SCALE, z: 5.88 };
// [x, z, cỡ, hướng nhìn, bản chi tiết]
export const guards = [];
for (const s of [-1, 1]) {
  guards.push([5.28 * s, -8.12, 1.026, -s * 0.97, true]);
  for (const [x, z, a] of [[4.25, -26, 0.73], [5.38, -26.8, 1.7], [5.1, -33, 0.4], [8.18, -19, 1.12], [9.31, -19.75, 2.1], [13.1, -26, 0.36]])
    guards.push([x * s, z + (s === 1 ? -0.86 : 0), 0.88, -s * a, false]);
  // hàng cấm vệ hai bên lối đi
  for (let i = 0; i < 6; i++) guards.push([3.75 * s, -3.2 - i * 4.6, 0.95, (-s * Math.PI) / 2, false]);
  // cận vệ trên bệ ngai
  guards.push([3.3 * s, -42.3, 1, -s * 0.25, false]);
}
