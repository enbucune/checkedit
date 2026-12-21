// Shared design coordinates (front +Z). Floors include the cap stones.
export const court = {
  upper: 9.7,
  lower: 3.7,
  upperHalf: 34,
  half: 52,
  back: 7,
  lip: 26,
  landing: 38,
  steps: 20,
  stairHalf: 8,
  front: 46,
};
export const bays = [
  [-52, -40, 39],
  [-40, -26, 44],
  [-26, -17, 47],
  [-17, -6, 50],
  [-6, 10, 46],
  [10, 23, 43],
  [23, 36, 46],
  [36, 45, 42],
  [45, 52, 37],
];
export function floorAt(x, z) {
  const a = Math.abs(x);
  if (z < 7) return null;
  if (a <= 34 && z <= 26) return 9.7;
  if (a <= 8.85 && z < 38) return 9.7 - 0.3 * Math.ceil((z - 26) / 0.6);
  if (bays.some(([l, r, end]) => x >= l && x <= r && z <= end)) return 3.7;
  if (x >= -56 && x <= -48 && z >= 39 && z <= 44) return 3.7;
  if (x >= -56 && x <= -50 && z > 44 && z < 53) return 3.7 - 0.5 * Math.ceil((z - 44) / 0.45);
  if (z >= 50 && z <= 56 && x >= -56 && x <= -48) return -6.3;
  if (z >= 50 && z <= 56 && x > -48 && x <= 0) return -6.3 - 0.6 * Math.ceil((x + 48) / 1.2);
  return null;
}
