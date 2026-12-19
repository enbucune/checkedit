// Nguồn hằng số DUY NHẤT cho kinh đô Orc 石州 (không import gì để tránh vòng lặp import).
// Cả src/atlas.js, src/kingdom.js, src/orc/* và tools/orcCapital.test.js đều dùng chung tệp này.
export const ORC_COMPACT = 1.0;        // Vòng 31: nới rộng 1:1 (không nén vị trí 0.56 nữa)
export const ORC_WORLD_SCALE = 0.75;   // = UNITS_PER_M * RACE_SCALE.orc (0.5 * 1.5)
export const ARENA_DESIGN_Z = -40;     // Tâm đấu trường theo trục Z thiết kế (bắc âm)
export const ARENA_PIT_RX = 23;        // Sân cát 46 × 36 m
export const ARENA_PIT_RZ = 18;
export const ARENA_OUTER_RX = 43;      // Vành ngoài đấu trường 86 × 70 m
export const ARENA_OUTER_RZ = 35;
export const ORC_REALM_RADIUS = 175;   // Bán kính giữ chỗ vùng 7 trong kingdom.js (tránh cây chung mọc trong thành)
