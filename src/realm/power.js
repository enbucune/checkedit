// Bước 5: Chọn vị trí trung tâm quyền lực (cung điện / pháo đài / cây thiêng).
// Vòng 32b: chỉ chọn ô đất khô trong vùng xây được (cách bờ nước >= 16 m, cách mép bản đồ >= 28 m);
// ưu tiên nơi thật sự nhô cao (prominence >= 1.0 m) hoặc có nước phòng thủ; nếu phẳng thì chọn trọng tâm đất khô.

export function choosePowerSeat(grid, profile) {
  const { n, x0, z0, cell, size, h, slope, isWater, waterDist, prominence } = grid;
  const cx0 = x0 + size * 0.5;
  const cz0 = z0 + size * 0.5;
  const margin = Math.min(28, size * 0.1);

  let best = null;
  let sumX = 0, sumZ = 0, dryCnt = 0;

  const step = Math.max(1, Math.floor(n / 40));
  for (let j = 2; j < n - 2; j += step) {
    const z = z0 + (j + 0.5) * cell;
    for (let i = 2; i < n - 2; i += step) {
      const idx = j * n + i;
      if (isWater[idx] || slope[idx] > profile.maxSlope) continue;
      const x = x0 + (i + 0.5) * cell;
      sumX += x; sumZ += z; dryCnt++;
      if (x < x0 + margin || x > x0 + size - margin || z < z0 + margin || z > z0 + size - margin) continue;
      if (waterDist[idx] < 16) continue; // không đặt ghế quyền lực sát mép biển/sông

      const distCenter = Math.hypot(x - cx0, z - cz0) / (size * 0.5);
      const waterDefense = waterDist[idx] >= 18 && waterDist[idx] <= 55 ? 1.5 : 0;
      const promScore = prominence[idx] >= 1.0 ? prominence[idx] * 2.8 : prominence[idx] * 0.6;
      const score = promScore + waterDefense - distCenter * 2.4 - slope[idx] * 1.8;
      if (!best || score > best.score) {
        best = { x: +x.toFixed(2), z: +z.toFixed(2), h: +h[idx].toFixed(2), prom: +prominence[idx].toFixed(2), waterDist: +waterDist[idx].toFixed(1), score: +score.toFixed(2) };
      }
    }
  }

  // Fallback trọng tâm giao thông (đất khô) nếu không tìm thấy ô có đủ biên
  if (!best) {
    const fx = dryCnt ? sumX / dryCnt : cx0;
    const fz = dryCnt ? sumZ / dryCnt : cz0;
    return {
      x: +fx.toFixed(2),
      z: +fz.toFixed(2),
      h: +grid.heightAt(fx, fz).toFixed(2),
      prom: +grid.prominenceAt(fx, fz).toFixed(2),
      score: 0,
      reason: `Địa hình phẳng/hẹp: đặt trung tâm quyền lực tại trọng tâm giao thông đất khô (${fx.toFixed(1)}, ${fz.toFixed(1)}).`,
    };
  }

  const note = best.prom >= 1.0
    ? `nhô ${best.prom} m so với xung quanh`
    : best.waterDist <= 55
      ? `giáp nước phòng thủ (${best.waterDist} m)`
      : `trọng tâm giao thông đất khô`;

  return {
    x: best.x,
    z: best.z,
    h: best.h,
    prom: best.prom,
    score: best.score,
    reason: `Chọn điểm quyền lực (${best.x}, ${best.z}), cao ${best.h} m (${note}, điểm ${best.score}).`,
  };
}
