// Quy hoạch 8 vương quốc theo bản đồ tọa độ thế giới:
// Mỗi vùng gồm [seat (hoàng thành/phủ), army (đại doanh), works (khu xưởng/cảng), farm (vành ruộng), ...routes].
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
  const pad = meta.srcPad ?? 0;
  meta.cities.forEach((c, i) => {
    const { seat, army, routes, cap, bank } = layout(c, i);
    const cx = ((c.x + pad) / meta.srcWidth) * W - 0.5;
    const cz = (c.y / meta.srcHeight) * H - 0.5;
    const ri = Math.max(0, Math.min(H - 1, Math.round(cz))) * W + Math.max(0, Math.min(W - 1, Math.round(cx)));
    const base = Math.max(2, heights[ri]);
    const r = cap ? 40 : 24;
    for (let j = Math.max(0, Math.floor(cz) - r); j <= Math.min(H - 1, cz + r); j++) {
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

// Kinh đô Orc 石州 theo ảnh tham khảo: vách đá đen chắn phía bắc với cao nguyên trên đỉnh,
// gò đá đông bắc cho pháo đài chúa, gò đông cho vòng đá dựng, sườn mỏ tây nam nhiều bậc,
// và nhánh sông chảy từ chân gò đông bắc về nam nhập sông chính. (-z là hướng bắc)
export const ORC_CLIFF = { toe: -110, top: -120, rise: 20 };
export const orcCliffZ = (x) => ORC_CLIFF.toe - 5 * Math.sin(x / 29) - 2.5 * Math.sin(x / 11 + 1.7);
export const ORC_RIVER = [
  [100, -100],
  [90, -40],
  [70, 30],
  [45, 80],
  [30, 130],
  [20, 175],
];
function sculptOrcCapital(heights, mask0, mask1, W, H, cx, cz, sizeX, sizeZ, base) {
  const ss = (a, b, t) => {
    const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  const r = 92;
  for (let j = Math.max(0, Math.floor(cz) - r); j <= Math.min(H - 1, cz + r); j++) {
    for (let k = Math.max(0, Math.floor(cx) - r); k <= Math.min(W - 1, cx + r); k++) {
      const x = ((k - cx) * sizeX) / W;
      const z = ((j - cz) * sizeZ) / H;
      const n = j * W + k;
      const m = n * 4;
      // mờ dần ở rìa vùng nắn để nối êm với địa hình chung
      const edge = ss(268, 212, Math.hypot(x * 0.88, z * 0.92));
      if (edge <= 0) continue;

      // Chặn ruộng ô cờ trong shader terrain (mask1 kênh alpha = 0) trên toàn bộ vùng kinh đô Orc
      // (ruộng của thành chỉ là ruộng rào 3D ở đông nam bên kia sông)
      const clearFarm = ss(240, 195, Math.hypot(x * 0.86, z * 0.90));
      if (clearFarm > 0.35) mask1[m + 3] = 0;

      // Xóa mask sông cũ (bank(x) ở z ≈ 37) trên toàn khu vực kinh đô Orc để không cắt ngang chợ, gò đông hay suối nóng
      if (z < 125) {
        const clearRiver = ss(235, 185, Math.hypot(x * 0.86, z * 0.92));
        mask1[m + 2] = Math.round(mask1[m + 2] * (1 - clearRiver));
      }

      // 1. Phần lõi thành (x -118…+92, z -102…+62): phẳng nhẹ, hơi dốc về nam
      const coreW = ss(128, 98, Math.abs(x + 12)) * ss(95, 72, Math.abs(z + 18));
      const coreH = base + 1.6 - ((z + 18) / 80) * 1.6;
      if (coreW > 0) {
        heights[n] += (coreH - heights[n]) * coreW * edge;
      }

      let target = -1;
      // 2. Vách bắc: chân vách ở orcCliffZ (z ≈ -110), dựng gần như thẳng đứng ~20 đơn vị
      const toe = orcCliffZ(x);
      const cliff = ss(toe, toe - 6, z) * ss(230, 182, Math.abs(x));
      if (cliff > 0) {
        target = base + ORC_CLIFF.rise * cliff + 1.1 * Math.sin(x * 0.65) * cliff * (1 - cliff) * 4;
      }

      // 3. Gò đá đông bắc (x ≈ +120, z ≈ -95): cao ~25, đỉnh phẳng NỚI RỘNG ~60×48 để nền pháo đài nằm gọn bên trong
      const dCrag = Math.hypot((x - 120) / 30, (z + 95) / 24);
      const crag = ss(1.42, 0.98, dCrag);
      if (crag > 0) target = Math.max(target, base + 25 * crag);

      // 4. Gò đông (x ≈ +140, z ≈ -30): cao ~12, đỉnh phẳng cỏ bán kính ~22 cho vòng đá dựng
      const eastHill = ss(32, 22, Math.hypot(x - 140, z + 30));
      if (eastHill > 0) target = Math.max(target, base + 12 * eastHill);

      // 5. Sườn mỏ tây nam (x -185…-106, z -22…+82): 4 bậc đá xám dựng đứng rõ nét
      //    (mỗi bậc phẳng rộng ~15–18 đơn vị, mép đứng sắc cao ~5.5 để shader vẽ mặt đá xám trơ)
      const mineZ = ss(-30, -18, z) * ss(90, 78, z);
      const isMineSlope = mineZ > 0.05 && x < -102 && x > -190;
      if (mineZ > 0 && x < -102) {
        const b1 = ss(-108, -112, x) * 5.8;
        const b2 = ss(-128, -132, x) * 5.8;
        const b3 = ss(-148, -152, x) * 5.8;
        const b4 = ss(-168, -172, x) * 5.8;
        target = Math.max(target, base + (b1 + b2 + b3 + b4) * mineZ);
      }

      if (target >= 0) {
        heights[n] = Math.max(heights[n], heights[n] + (target - heights[n]) * edge);
        // đá trơ: xóa mask rừng và nền thành/ruộng trên mặt vách, sườn gò đá và bậc khai thác mỏ
        if ((cliff > 0.12 && cliff < 0.96) || (crag > 0.12 && crag < 0.94) || isMineSlope) {
          mask0[m] = 0;     // bỏ rừng
          mask0[m + 3] = 0; // bỏ nền cỏ/ruộng phẳng
        }
      }

      // 6. Nhánh sông duy nhất từ chân gò đông bắc chảy về nam nhập sông chính (rộng 8–14)
      let rd = 1e9;
      for (let q = 1; q < ORC_RIVER.length; q++) {
        rd = Math.min(rd, distance(x, z, ORC_RIVER[q - 1], ORC_RIVER[q]));
      }
      const halfW = 4.6 + ss(-100, 120, z) * 2.2; // rộng ~9.2 ở thượng nguồn, ~13.6 ở hạ lưu
      const rCarve = ss(halfW + 3.8, halfW - 1.2, rd);
      if (rCarve > 0 && z > -104) {
        // giữ đáy > 0.25 để shader terrain (step(0.0, h)) vẫn vẽ mặt nước sông
        const bed = Math.max(0.25, Math.min(heights[n], base + 0.6) - 2.4);
        heights[n] += (bed - heights[n]) * rCarve * edge;
        // ghi mask sông (mask1 kênh 2) để nước hiện thật
        const rMask = Math.round(255 * ss(halfW + 2.4, halfW - 1.8, rd) * edge);
        mask1[m + 2] = Math.max(mask1[m + 2], rMask);
        if (rMask > 100) mask0[m + 3] = 0;
      }
    }
  }
}
