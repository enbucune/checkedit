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
