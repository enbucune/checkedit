// Bước 1: Phân tích địa hình và 4 bộ địa hình giả lập (đơn vị mét thiết kế).
// Thuần dữ liệu: nhận hàm height(x, z) và water(x, z) → xuất lưới h, slope, buildable, waterDist, prominence.
import { mulberry32 } from './rng.js';

/** Sinh 4 kiểu địa hình giả lập (plainRiver, coast, mountainSlope, forest) để kiểm thử độc lập. */
export function syntheticTerrain(kind, seed = 1) {
  const rng = mulberry32(seed);
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const riverAmp = 18 + rng() * 14;
  const riverFreq = 0.008 + rng() * 0.004;
  const riverOff = (rng() - 0.5) * 40;
  const slopeAngle = (rng() - 0.5) * 0.8;
  const cA = Math.cos(slopeAngle), sA = Math.sin(slopeAngle);

  if (kind === 'plainRiver') {
    const riverX = (z) => riverOff + Math.sin(z * riverFreq + p1) * riverAmp;
    const height = (x, z) => {
      const d = Math.abs(x - riverX(z));
      const valley = Math.min(1, Math.max(0, (d - 10) / 28));
      const hills = Math.sin(x * 0.011 + p2) * Math.cos(z * 0.013 + p3) * 3.5 + Math.sin((x + z) * 0.006) * 2.0;
      const bed = -2.2 * (1 - valley);
      return 6 + hills * (0.25 + 0.75 * valley) + bed;
    };
    const water = (x, z) => Math.abs(x - riverX(z)) < 11;
    return { kind, seed, height, water, treeDensity: () => 0.18, stoneRichness: () => 0.15, fertility: () => 0.85 };
  }

  if (kind === 'coast') {
    const shoreZ = (x) => 38 + Math.sin(x * 0.01 + p1) * 18 + Math.cos(x * 0.021 + p2) * 8;
    const height = (x, z) => {
      const dz = shoreZ(x) - z; // dương trên đất liền (bắc), âm ra biển (nam)
      const base = Math.max(-5, Math.min(26, dz * 0.12));
      const hill = dz > 0 ? Math.sin(x * 0.014 + p2) * 3.2 + Math.cos(z * 0.016 + p3) * 2.4 : 0;
      return base + hill;
    };
    const water = (x, z) => z > shoreZ(x);
    return { kind, seed, height, water, treeDensity: () => 0.25, stoneRichness: () => 0.2, fertility: () => 0.55 };
  }

  if (kind === 'mountainSlope') {
    const height = (x, z) => {
      const rx = x * cA - z * sA;
      const rz = x * sA + z * cA;
      const rise = (-rz + 140) * 0.22;
      const ridge = Math.abs(Math.sin(rx * 0.014 + p1)) * 12 + Math.cos(rz * 0.018 + p2) * 5;
      const crag = Math.sin(rx * 0.032 + p3) * 2.6;
      return Math.max(0.5, rise + ridge + crag);
    };
    const streamX = (z) => -65 + Math.sin(z * 0.015 + p2) * 16;
    const water = (x, z) => Math.abs(x - streamX(z)) < 5.5 && z > -20;
    return { kind, seed, height, water, treeDensity: () => 0.28, stoneRichness: () => 0.9, fertility: () => 0.25 };
  }

  // forest: rừng rậm đồi thoai thoải có suối nhỏ và vài hồ nước
  const streamZ = (x) => 24 + Math.sin(x * 0.012 + p1) * 24;
  const height = (x, z) => {
    const h = 8 + Math.sin(x * 0.012 + p1) * 4.5 + Math.cos(z * 0.011 + p2) * 4.2 + Math.sin((x - z) * 0.02 + p3) * 2.0;
    const lake = Math.exp(-((x + 48) ** 2 + (z - 36) ** 2) / 900) * 3.5;
    return h - lake;
  };
  const water = (x, z) => Math.abs(z - streamZ(x)) < 4.5 || Math.hypot(x + 48, z - 36) < 16;
  return { kind: 'forest', seed, height, water, treeDensity: () => 0.88, stoneRichness: () => 0.18, fertility: () => 0.55 };
}

/** Phân tích địa hình thành lưới ô đều cell m (mặc định 4 m cho nhanh trong test 100 kế hoạch; hỗ trợ 2 m). */
export function analyzeTerrain({ height, water, x0 = -160, z0 = -160, size = 320, cell = 4, maxSlope = 0.45, treeDensity, stoneRichness, fertility }) {
  const n = Math.max(8, Math.floor(size / cell));
  const total = n * n;
  const h = new Float32Array(total);
  const slope = new Float32Array(total);
  const isWater = new Uint8Array(total);
  const buildable = new Uint8Array(total);
  const waterDist = new Float32Array(total).fill(size);
  const prominence = new Float32Array(total);

  let waterCount = 0;
  let minH = Infinity, maxH = -Infinity;
  let sumTree = 0, sumStone = 0, sumFert = 0;

  for (let j = 0; j < n; j++) {
    const z = z0 + (j + 0.5) * cell;
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * cell;
      const idx = j * n + i;
      const hv = height(x, z);
      const wv = water(x, z) ? 1 : 0;
      h[idx] = hv;
      isWater[idx] = wv;
      if (wv) waterCount++;
      if (hv < minH) minH = hv;
      if (hv > maxH) maxH = hv;
      sumTree += treeDensity ? treeDensity(x, z) : 0.25;
      sumStone += stoneRichness ? stoneRichness(x, z) : 0.2;
      sumFert += fertility ? fertility(x, z) : 0.6;
    }
  }

  // Tính độ dốc bằng sai phân trung tâm và cờ buildable sơ bộ
  const inv2c = 1 / (2 * cell);
  let buildableCount = 0;
  let slopeSum = 0;
  for (let j = 0; j < n; j++) {
    const jm = Math.max(0, j - 1), jp = Math.min(n - 1, j + 1);
    for (let i = 0; i < n; i++) {
      const im = Math.max(0, i - 1), ip = Math.min(n - 1, i + 1);
      const idx = j * n + i;
      const dx = (h[j * n + ip] - h[j * n + im]) * inv2c;
      const dz = (h[jp * n + i] - h[jm * n + i]) * inv2c;
      const sl = Math.hypot(dx, dz);
      slope[idx] = sl;
      slopeSum += sl;
      if (!isWater[idx] && sl <= maxSlope) {
        buildable[idx] = 1;
        buildableCount++;
      }
    }
  }

  // Khoảng cách tới ô nước gần nhất (2-pass Chamfer xấp xỉ Euclidean, O(n²))
  if (waterCount > 0) {
    const d1 = cell, d2 = cell * 1.4142;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const idx = j * n + i;
        if (isWater[idx]) {
          waterDist[idx] = 0;
          continue;
        }
        let d = waterDist[idx];
        if (i > 0) d = Math.min(d, waterDist[idx - 1] + d1);
        if (j > 0) d = Math.min(d, waterDist[idx - n] + d1);
        if (i > 0 && j > 0) d = Math.min(d, waterDist[idx - n - 1] + d2);
        if (i < n - 1 && j > 0) d = Math.min(d, waterDist[idx - n + 1] + d2);
        waterDist[idx] = d;
      }
    }
    for (let j = n - 1; j >= 0; j--) {
      for (let i = n - 1; i >= 0; i--) {
        const idx = j * n + i;
        let d = waterDist[idx];
        if (i < n - 1) d = Math.min(d, waterDist[idx + 1] + d1);
        if (j < n - 1) d = Math.min(d, waterDist[idx + n] + d1);
        if (i < n - 1 && j < n - 1) d = Math.min(d, waterDist[idx + n + 1] + d2);
        if (i > 0 && j < n - 1) d = Math.min(d, waterDist[idx + n - 1] + d2);
        waterDist[idx] = d;
      }
    }
  }

  // Độ nhô (prominence): chênh độ cao so với trung bình vòng bán kính ~4 ô
  const R = Math.max(2, Math.round(16 / cell));
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      let sum = 0, cnt = 0;
      for (let dj = -R; dj <= R; dj += 2) {
        const jj = j + dj;
        if (jj < 0 || jj >= n) continue;
        for (let di = -R; di <= R; di += 2) {
          const ii = i + di;
          if (ii < 0 || ii >= n) continue;
          sum += h[jj * n + ii];
          cnt++;
        }
      }
      const idx = j * n + i;
      prominence[idx] = h[idx] - sum / (cnt || 1);
    }
  }

  const idxOf = (x, z) => {
    const i = Math.max(0, Math.min(n - 1, Math.floor((x - x0) / cell)));
    const j = Math.max(0, Math.min(n - 1, Math.floor((z - z0) / cell)));
    return j * n + i;
  };

  return {
    x0, z0, size, cell, n,
    h, slope, isWater, buildable, waterDist, prominence,
    stats: {
      minH, maxH, relief: maxH - minH,
      avgSlope: slopeSum / total,
      waterRatio: waterCount / total,
      buildableRatio: buildableCount / total,
      treeAvg: sumTree / total,
      stoneAvg: sumStone / total,
      fertilityAvg: sumFert / total,
    },
    heightAt: (x, z) => h[idxOf(x, z)],
    slopeAt: (x, z) => slope[idxOf(x, z)],
    waterAt: (x, z) => isWater[idxOf(x, z)] === 1,
    waterDistAt: (x, z) => waterDist[idxOf(x, z)],
    prominenceAt: (x, z) => prominence[idxOf(x, z)],
    buildableAt: (x, z, slopeCap = maxSlope) => {
      const idx = idxOf(x, z);
      return isWater[idx] === 0 && slope[idx] <= slopeCap;
    },
  };
}
