// Bước 5 (Vòng 33 A2): Chọn trung tâm quyền lực bằng độ nhô vành 30–60 m trong bán kính 0.6 × urbanRadius.
// Nếu không có điểm nào nhô >= 1 m → đắp gò (motte) cao 3–5 m, mờ dần ra 12 m trong terrainEdits.

function ringProminence(grid, x, z) {
  let sum = 0, cnt = 0;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    for (const r of [30, 45, 60]) {
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (px < grid.x0 || px > grid.x0 + grid.size || pz < grid.z0 || pz > grid.z0 + grid.size) continue;
      sum += grid.heightAt(px, pz);
      cnt++;
    }
  }
  return cnt ? grid.heightAt(x, z) - sum / cnt : 0;
}

export function choosePowerSeat(grid, profile, economy = null) {
  const { n, x0, z0, cell, size, h, slope, isWater, waterDist } = grid;
  const cx0 = x0 + size * 0.5;
  const cz0 = z0 + size * 0.5;
  const margin = Math.min(28, size * 0.1);
  const searchR = economy?.urbanRadius ? Math.max(40, economy.urbanRadius * 0.6) : size * 0.4;

  let best = null;
  let sumX = 0, sumZ = 0, dryCnt = 0;

  const step = Math.max(1, Math.floor(n / 36));
  for (let j = 2; j < n - 2; j += step) {
    const z = z0 + (j + 0.5) * cell;
    for (let i = 2; i < n - 2; i += step) {
      const idx = j * n + i;
      if (isWater[idx] || slope[idx] > profile.maxSlope) continue;
      const x = x0 + (i + 0.5) * cell;
      sumX += x; sumZ += z; dryCnt++;
      if (x < x0 + margin || x > x0 + size - margin || z < z0 + margin || z > z0 + size - margin) continue;
      if (waterDist[idx] < 16) continue;
      const distCenter = Math.hypot(x - cx0, z - cz0);
      if (distCenter > searchR * 1.45) continue;

      const prom = ringProminence(grid, x, z);
      const waterDefense = waterDist[idx] >= 18 && waterDist[idx] <= 55 ? 1.2 : 0;
      const promBonus = prom >= 3.0 ? prom * 3.0 + 4 : prom >= 1.0 ? prom * 2.2 : prom * 0.6;
      const score = promBonus + waterDefense - (distCenter / (size * 0.5)) * 1.8 - slope[idx] * 1.2;
      if (!best || score > best.score) {
        best = { x: +x.toFixed(2), z: +z.toFixed(2), h: +h[idx].toFixed(2), prom: +prom.toFixed(2), waterDist: +waterDist[idx].toFixed(1), score: +score.toFixed(2) };
      }
    }
  }

  if (!best) {
    const fx = dryCnt ? sumX / dryCnt : cx0;
    const fz = dryCnt ? sumZ / dryCnt : cz0;
    best = { x: +fx.toFixed(2), z: +fz.toFixed(2), h: +grid.heightAt(fx, fz).toFixed(2), prom: +ringProminence(grid, fx, fz).toFixed(2), waterDist: +grid.waterDistAt(fx, fz).toFixed(1), score: 0 };
  }

  // Nếu không có điểm nhô >= 1 m → đắp gò nhân tạo (motte) cao 3.8 m, mờ dần ra 12 m
  const terrainEdits = [];
  let motte = false;
  if (best.prom < 1.0) {
    const rise = 3.8;
    motte = true;
    terrainEdits.push({ kind: 'motte', x: best.x, z: best.z, radius: 14, fade: 12, rise });
    best.h = +(best.h + rise).toFixed(2);
    best.prom = +(best.prom + rise).toFixed(2);
  }

  const reason = motte
    ? `Không có điểm nhô >= 1 m → đắp gò (motte) cao 3.8 m tại (${best.x}, ${best.z}), mờ dần 12 m.`
    : `Chọn đỉnh nhô tự nhiên (${best.x}, ${best.z}), cao ${best.h} m (nhô ${best.prom} m so với vành 30–60 m, điểm ${best.score}).`;

  return { ...best, motte, terrainEdits, reason };
}
