// Bước 2: Chấm điểm chọn mục đích hình thành (purpose) từ phân tích địa hình.
// Các mục đích: trade, fortress, port, mining, agrarian, sacred.
// Vòng 32b: Nhận diện nước biển (nước nối mép bản đồ ≥ 10% ô) + bờ bằng → ưu tiên 'port', ghi điểm cả 6 mục đích.

function computeSeaRatio(grid) {
  const { n, isWater } = grid;
  const seen = new Uint8Array(n * n);
  const stack = [];
  for (let i = 0; i < n; i++) {
    for (const idx of [i, (n - 1) * n + i, i * n, i * n + (n - 1)]) {
      if (isWater[idx] && !seen[idx]) {
        seen[idx] = 1;
        stack.push(idx);
      }
    }
  }
  let count = 0;
  while (stack.length) {
    const u = stack.pop();
    count++;
    const x = u % n, y = (u / n) | 0;
    if (x > 0 && isWater[u - 1] && !seen[u - 1]) { seen[u - 1] = 1; stack.push(u - 1); }
    if (x < n - 1 && isWater[u + 1] && !seen[u + 1]) { seen[u + 1] = 1; stack.push(u + 1); }
    if (y > 0 && isWater[u - n] && !seen[u - n]) { seen[u - n] = 1; stack.push(u - n); }
    if (y < n - 1 && isWater[u + n] && !seen[u + n]) { seen[u + n] = 1; stack.push(u + n); }
  }
  // Nước biển thực thụ: vùng nối biên chiếm >= 10% tổng số ô
  return count / (n * n);
}

export function choosePurpose(grid) {
  const { stats } = grid;
  const seaRatio = computeSeaRatio(grid);
  const hasCoast = seaRatio >= 0.10 && stats.buildableRatio > 0.3;
  const hasRiver = !hasCoast && stats.waterRatio > 0.03 && stats.waterRatio <= 0.16;
  const isSteep = stats.avgSlope > 0.22 || (stats.relief > 28 && !hasCoast);
  const isForest = stats.treeAvg > 0.55;

  const scores = {
    trade: +((hasRiver ? 50 : stats.waterRatio > 0.01 ? 18 : 10) + stats.buildableRatio * 28 + (1 - Math.min(1, stats.avgSlope * 2)) * 12).toFixed(1),
    port: +(hasCoast ? 76 + stats.buildableRatio * 24 + seaRatio * 35 : 4).toFixed(1),
    mining: +(stats.stoneAvg * 58 + (isSteep ? 28 : 0) + stats.relief * 0.35).toFixed(1),
    fortress: +((isSteep ? 38 : 10) + (hasCoast ? 0 : stats.relief * 0.85) + (stats.waterRatio > 0.02 ? 10 : 0)).toFixed(1),
    agrarian: +(stats.fertilityAvg * 52 + stats.buildableRatio * 24 + (hasRiver ? 12 : 0) - (isSteep ? 22 : 0)).toFixed(1),
    sacred: +((isForest ? 62 : 12) + (stats.waterRatio > 0.02 ? 14 : 0) + (stats.relief > 6 && stats.relief < 26 ? 12 : 0)).toFixed(1),
  };

  let best = 'trade';
  for (const [k, v] of Object.entries(scores)) {
    if (v > scores[best]) best = k;
  }

  const scoreStr = Object.entries(scores).map(([k, v]) => `${k}=${v}`).join(', ');
  const reasons = [`Điểm mục đích: ${scoreStr}.`];
  if (best === 'port') reasons.push(`Bờ biển dài (nước biển nối biên ${(seaRatio * 100).toFixed(1)}%) và đất bằng giáp nước → lập cảng biển.`);
  if (best === 'trade') reasons.push(`Có sông chảy qua (${(stats.waterRatio * 100).toFixed(1)}%) và đất bằng rộng (${(stats.buildableRatio * 100).toFixed(0)}%), thuận lợi giao thương.`);
  if (best === 'mining') reasons.push(`Đá/khoáng dồi dào (${(stats.stoneAvg * 100).toFixed(0)}%) và địa hình cao dốc (chênh cao ${stats.relief.toFixed(1)} m).`);
  if (best === 'fortress') reasons.push(`Địa hình hiểm trở, chênh cao ${stats.relief.toFixed(1)} m thích hợp đặt pháo đài phòng thủ.`);
  if (best === 'agrarian') reasons.push(`Đất màu mỡ (${(stats.fertilityAvg * 100).toFixed(0)}%) và phẳng (${(stats.buildableRatio * 100).toFixed(0)}%), ưu tiên nông nghiệp.`);
  if (best === 'sacred') reasons.push(`Rừng rậm (${(stats.treeAvg * 100).toFixed(0)}%) và cảnh quan kín đáo, thích hợp thánh địa.`);

  return { purpose: best, scores, seaRatio: +seaRatio.toFixed(3), reasons };
}
