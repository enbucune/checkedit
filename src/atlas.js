// Quy hoạch 8 vương quốc theo bản đồ tọa độ thế giới:
// Mỗi vùng gồm [seat (hoàng thành/phủ), army (đại doanh), works (khu xưởng/cảng), farm (vành ruộng), ...routes].
import { ORC_COMPACT, ORC_WORLD_SCALE, ARENA_DESIGN_Z, ARENA_PIT_RX, ARENA_PIT_RZ, ARENA_OUTER_RX, ARENA_OUTER_RZ } from './orc/constants.js';
const ORC_LAYOUT = ORC_WORLD_SCALE * ORC_COMPACT; // đồng bộ từ nguồn chung src/orc/constants.js (= 0.75)
export const plans = [
  null,
  [
    [-38, -52],
    [44, -24],
    [-65, 20],
    [68, 31],
    [
      [-76, 5],
      [-35, 7],
      [0, 0],
      [27, -16],
      [70, -11],
    ],
    [
      [-35, 7],
      [-21, -26],
      [-38, -52],
    ],
    [
      [27, -16],
      [44, -24],
    ],
    [
      [-35, 7],
      [-65, 20],
    ],
    [
      [0, 0],
      [12, 24],
      [68, 31],
    ],
  ],
  [
    [18, -59],
    [-56, -37],
    [53, 16],
    [-65, 32],
    [
      [-70, -5],
      [-33, -14],
      [0, 0],
      [28, -8],
      [53, 16],
    ],
    [
      [0, 0],
      [-8, -26],
      [18, -59],
    ],
    [
      [-33, -14],
      [-56, -37],
    ],
    [
      [-33, -14],
      [-42, 12],
      [-65, 32],
    ],
    [
      [-42, 12],
      [0, 0],
      [8, 22],
      [53, 16],
    ],
  ],
  [
    [59, -39],
    [-59, -42],
    [-50, 21],
    [81, 16],
    [
      [-83, 8],
      [-41, 1],
      [0, 0],
      [35, -13],
      [59, -39],
    ],
    [
      [-41, 1],
      [-34, -25],
      [-59, -42],
    ],
    [
      [-41, 1],
      [-50, 21],
    ],
    [
      [-50, 21],
      [-13, 15],
      [25, 19],
      [81, 16],
    ],
    [
      [0, 0],
      [-13, 15],
    ],
    [
      [35, -13],
      [25, 19],
    ],
  ],
  [
    [-52, -35],
    [26, -53],
    [64, 6],
    [-83, 13],
    [
      [-83, 13],
      [-51, 5],
      [-19, 9],
      [0, 0],
      [33, 12],
      [64, 6],
    ],
    [
      [-51, 5],
      [-52, -35],
    ],
    [
      [0, 0],
      [11, -28],
      [26, -53],
    ],
    [
      [11, -28],
      [-24, -19],
      [-52, -35],
    ],
    [
      [33, 12],
      [40, -16],
      [11, -28],
    ],
  ],
  [
    [-9, -61],
    [60, -31],
    [-59, 12],
    [77, 18],
    [
      [-76, -10],
      [-34, -6],
      [0, 0],
      [40, 5],
      [77, 18],
    ],
    [
      [0, 0],
      [4, -26],
      [-9, -61],
    ],
    [
      [4, -26],
      [36, -19],
      [60, -31],
    ],
    [
      [-34, -6],
      [-59, 12],
      [1, 18],
      [40, 5],
    ],
    [
      [-34, -6],
      [-27, -37],
      [4, -26],
    ],
    [
      [0, 0],
      [1, 18],
    ],
  ],
  [
    [-64, -24],
    [70, 1],
    [-33, 17],
    [92, 11],
    [
      [-92, 3],
      [-50, -7],
      [0, 0],
      [34, 4],
      [70, 1],
      [92, 11],
    ],
    [
      [-50, -7],
      [-64, -24],
    ],
    [
      [-50, -7],
      [-33, 17],
      [12, 14],
      [54, 17],
      [92, 11],
    ],
    [
      [0, 0],
      [12, 14],
    ],
    [
      [34, 4],
      [54, 17],
    ],
  ],
  [
    [53, -50],
    [-54, -36],
    [-73, 18],
    [67, 25],
    [
      [-73, 18],
      [-31, 9],
      [0, 0],
      [19, -24],
      [53, -50],
    ],
    [
      [-31, 9],
      [-23, -22],
      [-54, -36],
    ],
    [
      [-23, -22],
      [19, -24],
    ],
    [
      [0, 0],
      [27, 15],
      [67, 25],
    ],
    [
      [27, 15],
      [46, -7],
      [19, -24],
    ],
  ],
  // Vùng 8 — Đông Hoa (Hoa Kinh trên đảo phía đông): thành trên đồi bắc, trục ven biển, cảng xưởng, xóm chài và ruộng bậc thang
  [
    [-24, -46],
    [38, -22],
    [48, 12],
    [-52, 26],
    [
      [-68, 10],
      [-32, 4],
      [0, 0],
      [30, -8],
      [58, 10],
    ],
    [
      [0, 0],
      [-10, -24],
      [-24, -46],
    ],
    [
      [30, -8],
      [38, -22],
    ],
    [
      [-10, -24],
      [18, -22],
      [38, -22],
    ],
    [
      [30, -8],
      [48, 12],
    ],
    [
      [-32, 4],
      [-52, 26],
    ],
    [
      [0, 0],
      [8, 22],
      [48, 12],
    ],
  ],
];

export function layout(c, i = 0) {
  const plan = plans[c.region] ?? plans[1];
  const [seat, army, works, farm, ...paths] = plan;
  const cap = c.kind === 'capital';
  const sx = cap ? 1 : i % 2 ? -0.54 : 0.61;
  const sz = cap ? 1 : 0.49 + (i % 3) * 0.06;
  const isCamHai = c.name === 'Cẩm Hải' || c.name === '錦海';
  const isPhuAn = c.name === 'Phú An' || c.name === '富安';
  const point = ([x, z]) => (isCamHai && x > 0 ? [x * 0.19, z * sz - x * 0.17] : [x * sx, z * sz]);
  const routes = paths.map((p) => p.map(point));
  if (isPhuAn) routes.push([point(farm), point([60, -14])]);

  // Các ngõ nhỏ song song nối vào trục chính ở hai đầu
  for (const [j, path] of routes.slice().entries()) {
    for (let k = 1; k < path.length; k++) {
      const [a, b] = path[k - 1];
      const [px, pz] = path[k];
      const L = Math.hypot(px - a, pz - b);
      if (L < (cap ? 26 : 19)) continue;
      for (const side of j === 0 && cap ? [-1, 1] : [(j + i) % 2 ? 1 : -1]) {
        const at = (t, w) => [
          a + (px - a) * t - ((pz - b) * side * w) / L,
          b + (pz - b) * t + ((px - a) * side * w) / L,
        ];
        const w = cap ? 7.6 : 6.4;
        const branch = [at(0.12, 0), at(0.19, w), at(0.74, w + 1.4), at(0.86, 0)];
        if (
          branch.every(
            ([x, z]) =>
              Math.hypot(x - seat[0] * sx, z - seat[1] * sz) > (cap ? 12 : 6) &&
              Math.hypot(x - army[0] * sx, z - army[1] * sz) > (cap ? 8 : 4),
          )
        ) {
          routes.push(branch);
        }
      }
    }
  }

  const bank = (x) => (c.region === 6 ? 27 : 37) + 6 * Math.sin(x * 0.061 + c.region) + 3 * Math.sin(x * 0.12);
  if (cap) {
    const x = routes[0].find((p) => p[0] > 15)?.[0] ?? 0;
    routes.push(
      [
        [0, 0],
        [-12, bank(-12) - 10],
        [-48, bank(-48) - 10],
        [-74, bank(-74) - 10],
      ],
      [
        [-12, bank(-12) - 10],
        [x, bank(x) - 10],
        [61, bank(61) - 10],
      ],
      [
        [-12, bank(-12) - 10],
        [-12, bank(-12) + 14],
        [-59, bank(-59) + 17],
      ],
      [
        [-12, bank(-12) + 14],
        [36, bank(36) + 17],
        [74, bank(74) + 15],
      ],
    );
  }
  return { seat: point(seat), army: point(army), works: point(works), farm: point(farm), routes, bank, cap };
}

export function distance(x, z, [a, b], [c, d]) {
  const u = c - a;
  const v = d - b;
  const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
  return Math.hypot(x - a - t * u, z - b - t * v);
}

// Nắn nhẹ địa hình cho các trục phố, nền cung điện và đồn quân của từng thành
export function sculptCities(meta, heights, mask0, mask1, W, H, sizeX, sizeZ) {
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const { srcMinX = -(meta.srcPad ?? 0), srcMinY = 0 } = meta;
  meta.cities.forEach((c, i) => {
    const { seat, army, routes, cap, bank } = layout(c, i);
    const cx = ((c.x - srcMinX) / meta.srcWidth) * W - 0.5;
    const cz = ((c.y - srcMinY) / meta.srcHeight) * H - 0.5;
    const ri = Math.max(0, Math.min(H - 1, Math.round(cz))) * W + Math.max(0, Math.min(W - 1, Math.round(cx)));
    const base = Math.max(2, heights[ri]);
    const r = cap ? 40 : 24;
    // kinh đô Orc: bỏ nền phố/thềm/sông cũ theo atlas, địa hình và đường do sculptOrcCapital + orcCapital.js lo
    const orcCap = cap && c.region === 7;
    if (!orcCap) for (let j = Math.max(0, Math.floor(cz) - r); j <= Math.min(H - 1, cz + r); j++) {
      for (let k = Math.max(0, Math.floor(cx) - r); k <= Math.min(W - 1, cx + r); k++) {
        const x = ((k - cx) * sizeX) / W;
        const z = ((j - cz) * sizeZ) / H;
        const n = j * W + k;
        const m = n * 4;
        let d = 200;
        for (const path of routes) {
          for (let q = 1; q < path.length; q++) d = Math.min(d, distance(x, z, path[q - 1], path[q]));
        }
        const a = Math.hypot(x - seat[0], z - seat[1]);
        const b = Math.hypot(x - army[0], z - army[1]);
        const mix = clamp(((cap ? 21 : 15) - d) / 9) * clamp(heights[n] / 1.5);
        const shelf =
          clamp(((cap ? 36 : 19) - a) / (cap ? 24 : 13)) *
          (cap ? (c.region === 3 || c.region === 7 ? 11 : 7) : 2.7);
        const rise = clamp(((cap ? 26 : 14) - b) / (cap ? 17 : 9)) * (cap ? 4 : 1.4);
        const water = cap
          ? clamp(
              (7 +
                (c.region === 3 ? 8 * Math.exp(-((x / 17) ** 2)) : c.region === 6 ? 2 : 0) -
                Math.abs(z - bank(x))) /
                3,
            ) * clamp((100 - Math.abs(x)) / 19)
          : 0;
        const blend = Math.max(mix, water * clamp(heights[n] / 2));
        heights[n] += (base + shelf + rise - water * 0.46 - heights[n]) * blend;
        mask0[m + 3] = Math.round(255 * clamp((11 - d) / 5) * mix);
        if (water > 0) mask1[m + 2] = Math.max(mask1[m + 2], Math.round(255 * water));
      }
    }
    if (cap && c.region === 7) sculptOrcCapital(heights, mask0, mask1, W, H, cx, cz, sizeX, sizeZ, base);
  });
}

// Kinh đô Orc 石州 theo ảnh chụp từ trên cao (anh-tren-cao.webp, -z bắc, +x đông):
// vách đá bắc (z ≈ -150) khúc khuỷu lởm chởm nhiều tầng đá, sông chảy giữa cụm sảnh đông bắc và pháo đài đông bắc,
// mỏm đá đông cho vòng đá dựng, sườn mỏ đá xám bậc thang phía tây nam.
// Hướng mặt tiền lâu đài vua (yaw do fortress.js tính bằng ctx.face, đo trong game = -0.8034)
const FORT_YAW = -0.8034;
const FORT_C = Math.cos(FORT_YAW), FORT_S = Math.sin(FORT_YAW);
export const ORC_CLIFF = { toe: -150, top: -166, rise: 22 };
export const orcCliffZ = (x) =>
  ORC_CLIFF.toe -
  5.5 * Math.sin(x / 33) -
  3.2 * Math.sin(x / 13 + 1.7) -
  1.8 * Math.cos(x / 6.5 + 0.6);
export const ORC_RIVER = [
  [75, -150],
  [105, -60],
  [95, 30],
  [50, 100],
  [10, 175],
];
function sculptOrcCapital(heights, mask0, mask1, W, H, cx, cz, sizeX, sizeZ, base) {
  const L = ORC_LAYOUT; // = ORC_WORLD_SCALE * ORC_COMPACT từ src/orc/constants.js
  const ss = (a, b, t) => {
    const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  // R = 385 bảo đảm trên cả 4 cạnh khung vuông (|x|=385 → 385*0.85=327 > 315) edge luôn = 0 (sửa lỗi khối đất vuông!)
  const r = Math.ceil((385 * L) / (sizeX / W));
  for (let j = Math.max(0, Math.floor(cz) - r); j <= Math.min(H - 1, cz + r); j++) {
    for (let k = Math.max(0, Math.floor(cx) - r); k <= Math.min(W - 1, cx + r); k++) {
      // Đổi tọa độ ô thế giới sang tọa độ bố cục thiết kế
      const x = (((k - cx) * sizeX) / W) / L;
      const z = (((j - cz) * sizeZ) / H) / L;
      const n = j * W + k;
      const m = n * 4;
      // mờ dần ở rìa vùng nắn để nối êm với địa hình chung (edge === 0 tại biên khung vuông)
      const edge = ss(315, 250, Math.hypot(x * 0.85, z * 0.90));
      if (edge <= 0) continue;

      // Chặn ruộng ô cờ trong shader terrain (mask1.a = 0) mờ dần theo edge
      const clearFarm = ss(285, 230, Math.hypot(x * 0.84, z * 0.88)) * edge;
      if (clearFarm > 0) mask1[m + 3] = Math.round(mask1[m + 3] * (1 - clearFarm));

      // Xóa mask sông cũ (bank(x) ở z ≈ 37) trên toàn khu vực kinh đô Orc
      if (z < 165) {
        const clearRiver = ss(280, 225, Math.hypot(x * 0.85, z * 0.90)) * edge;
        mask1[m + 2] = Math.round(mask1[m + 2] * (1 - clearRiver));
      }

      // 1. Phần lõi thành: phẳng nhẹ, hơi dốc về nam
      const coreW = ss(175, 138, Math.abs(x + 22)) * ss(145, 118, Math.abs(z + 10));
      const coreH = base + 1.8 - ((z + 10) / 130) * 1.8;
      if (coreW > 0) {
        heights[n] += (coreH - heights[n]) * coreW * edge;
      }

      let target = -1;
      // 2. Vách bắc: cao ≥ 15 đơn vị thế giới (rise = 22), dốc gần đứng (trong ≤ 8 đơn vị ngang)
      const toe = orcCliffZ(x);
      const cliff = ss(toe, toe - 10, z) * ss(265, 215, Math.abs(x));
      if (cliff > 0) {
        const strataStep = Math.sin(cliff * Math.PI * 5.0) * 0.45 * cliff * (1 - cliff) * 4;
        const cragNoise = (Math.sin(x * 0.42 + z * 0.19) * 1.2 + Math.cos(x * 0.93) * 0.8) * cliff * (1 - cliff) * 4;
        target = base + ORC_CLIFF.rise * cliff + strataStep + cragNoise;
      }

      // 3. Gò đá đông bắc. Tính trong hệ mét local của lâu đài, mặt tiền hướng +Z.
      const dx = x - 155, dz = z + 112;
      const lx = (dx * FORT_C - dz * FORT_S) / 0.92;
      const lz = (dx * FORT_S + dz * FORT_C) / 0.92;
      const ax = Math.abs(lx);
      // Giữ chân đá dưới các góc tường và tháp cổng nhô ra phía trước.
      const gate = ss(9, 4, Math.abs(lx + 11));
      const rim = Math.max(ax - 41, lz - 31 - 4 * gate, -lz - 33, (ax + Math.abs(lz) - 71) * 0.71);
      const flutes = 1.5 * Math.sin(lx * .48 + lz * .13) + 1.3 * Math.cos(lz * .65)
        + .85 * Math.sin(lx * 1.2 - lz * .62);
      const crag = ss(9, 0, rim + flutes);
      let fortMtn = 0;
      if (crag > 0) {
        // Hai nền dưới lớp lát. Chừa một ô lưới quanh thang nam để đất không xuyên bậc.
        const upper = ss(11, 8, lz) * ss(27, 23, ax);
        const stair = ss(11, 8, ax) * Math.max(0, lz - 14) * (1.35 / 1.95);
        // ctx.foot lấy mẫu gần (±8.6, 8.6). Hạ móng tại đó để mái không nhô khỏi núi.
        const footing = ss(16, 12, ax) * ss(14, 11, lz);
        const apron = ss(11, 16, ax) * ss(6, 12, lz) * ss(31, 26, lz);
        const lip = ss(26, 31, lz) * ss(6, 11, ax);
        const floor = (1.5 + 6 * upper) * (1 - footing) - stair - 5 * apron - 4.3 * lip;

        // Vành núi ôm sân thượng. Giữ thông lối vào vì địa hình chỉ có một lớp.
        const seam = Math.sin(lx * 0.53 + lz * 0.16) + Math.cos(lz * 0.44 - lx * 0.24);
        const hallCut = ss(14, 11.8, ax) * ss(-22.5, -20, lz) * ss(4.3, 2.9, lz);
        const notch = Math.max(hallCut, ss(7, 5.4, ax) * ss(-2, 1, lz));
        const face = ss(8.1, 6.3, lz + seam * .28) * (1 - notch);
        const shoulder = Math.max(ax - 23, -lz - 24, (ax - lz - 40) * .71);
        fortMtn = face * ss(15, 0, shoulder + seam * 1.6);
        const ridge = 35 + 3.1 * seam + 2.6 * Math.sin(lx * .22 - lz * .29)
          + 1.3 * Math.cos(lx * 1.35 + lz * .36);
        const spur = ss(1, 5, lz) * ss(19, 13, ax);
        const ly = floor + (ridge + (2 - 0.7 * seam) * spur - floor) * fortMtn;
        target = Math.max(target, base + (23.1 + 0.69 * ly) * crag);
      }

      // 4. Mỏm đá đông bên kia sông (x ≈ +150, z ≈ +15): cao ~12 đơn vị thế giới
      const eastHill = ss(32, 22, Math.hypot(x - 150, z - 15));
      if (eastHill > 0) target = Math.max(target, base + 12 * eastHill);

      // 5. Sườn mỏ tây nam (x -225…-142, z -20…+145): 4 bậc đá xám dựng đứng rõ nét
      const mineZ = ss(-30, -14, z) * ss(155, 138, z);
      const isMineSlope = mineZ > 0.05 && x < -140 && x > -230;
      if (mineZ > 0 && x < -140) {
        const b1 = ss(-146, -150, x) * 5.2;
        const b2 = ss(-166, -170, x) * 5.2;
        const b3 = ss(-186, -190, x) * 5.2;
        const b4 = ss(-206, -210, x) * 5.2;
        target = Math.max(target, base + (b1 + b2 + b3 + b4) * mineZ);
      }

      if (target >= 0) {
        heights[n] = Math.max(heights[n], heights[n] + (target - heights[n]) * edge);
        if ((cliff > 0.12 && cliff < 0.96) || (crag > 0.12 && crag < 0.94) || fortMtn > 0.05 || isMineSlope) {
          mask0[m] = 0;
          mask0[m + 3] = 0;
        }
      }

      // 5b. Nền đất nện/lát trong thành (shader terrain tô theo mask0.a)
      {
        const core = ss(108, 96, Math.hypot(x + 2, z + 48));
        const market = ss(-158, -146, x) * ss(28, 16, x) * ss(-14, -4, z) * ss(92, 80, z);
        const forge = ss(-206, -192, x) * ss(34, 22, x) * ss(34, 46, z) * ss(156, 144, z);
        const pave = Math.max(core, market, forge) * edge;
        if (pave > 0.02 && !isMineSlope) {
          mask0[m + 3] = Math.max(mask0[m + 3], Math.round(235 * pave));
          mask0[m] = Math.round(mask0[m] * (1 - pave));
        }
      }

      // 5c. Sân đấu trường (nguồn chung constants.js): hạ phẳng lòng sân và giữ mask0.a = 255 làm cờ đất phẳng của shader
      {
        // vị trí VẼ của đấu trường = thiết kế × ORC_WORLD_SCALE (group thu nhỏ quanh tâm); thiếu hệ số này sân lệch 10 đơn vị về bắc
        const AZ = (ARENA_DESIGN_Z * ORC_COMPACT * ORC_WORLD_SCALE) / L;
        const dArenaOuter = Math.hypot(x / (ARENA_OUTER_RX * ORC_WORLD_SCALE / L), (z - AZ) / (ARENA_OUTER_RZ * ORC_WORLD_SCALE / L));
        if (dArenaOuter < 1.04) {
          mask0[m + 3] = Math.max(mask0[m + 3], Math.round(255 * edge));
        }
        const dPit = Math.hypot(x / (ARENA_PIT_RX * ORC_WORLD_SCALE / L), (z - AZ) / (ARENA_PIT_RZ * ORC_WORLD_SCALE / L));
        // vùng hạ lấn dưới khán đài hơn một ô lưới (~4 m) để đất không trồi lên che mép cát sát chân tường
        const pitBlend = ss(1.62, 1.32, dPit) * edge;
        if (pitBlend > 0) {
          // san PHẲNG lòng sân ở một độ cao (mặt nền tại tâm đấu trường − 0,78), không bám dốc chung
          // −1,05: đất nằm dưới mặt cát ≥ 0,25 để không giành điểm ảnh với cát (lỗi nền lát lộ nửa sân khi nhìn xa)
          const pitTarget = base + 1.8 - ((AZ + 10) / 130) * 1.8 - 1.05;
          heights[n] += (pitTarget - heights[n]) * pitBlend;
          mask0[m + 3] = Math.max(mask0[m + 3], Math.round(255 * edge));
        }
      }

      // 6. Nhánh sông rộng ≥ 6 đơn vị thế giới (halfW = 8.0..10.5 × 0.42 ≈ 6.7–8.8 đơn vị rộng)
      let rd = 1e9;
      for (let q = 1; q < ORC_RIVER.length; q++) {
        rd = Math.min(rd, distance(x, z, ORC_RIVER[q - 1], ORC_RIVER[q]));
      }
      const halfW = 8.0 + ss(-150, 150, z) * 2.5;
      const rCarve = ss(halfW + 3.8, halfW - 1.2, rd);
      if (rCarve > 0 && z > -154) {
        const bed = Math.max(0.25, Math.min(heights[n], base + 0.6) - 2.4);
        heights[n] += (bed - heights[n]) * rCarve * edge;
        const rMask = Math.round(255 * ss(halfW + 2.4, halfW - 1.8, rd) * edge);
        mask1[m + 2] = Math.max(mask1[m + 2], rMask);
        if (rMask > 100) mask0[m + 3] = 0;
      }
    }
  }
}
