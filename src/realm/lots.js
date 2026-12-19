// Bước 8: Chia ô phố thành các lô đất liền mặt tiền theo đường (dãy nhà sát nhau, lùi đúng setback).
// Quy ước trục cục bộ của ô phố từ districts.js:
//   - Hướng dọc đường: (ux, uz) = (sin(yaw), cos(yaw))  → mặt tiền dài b.w chạy dọc hướng này.
//   - Hướng vuông góc đường: (nx, nz) = (-cos(yaw), sin(yaw)) → chiều sâu b.d.
import { hashSeed, mulberry32 } from './rng.js';

const HOUSING_TYPES = new Set(['common', 'poor', 'noble', 'palace', 'farm']);

function rectCorners(cx, cz, frontage, depth, yaw) {
  const ux = Math.sin(yaw), uz = Math.cos(yaw);
  const nx = -uz, nz = ux;
  const hf = frontage * 0.5, hd = depth * 0.5;
  return [
    [-hf, -hd],
    [hf, -hd],
    [hf, hd],
    [-hf, hd],
  ].map(([f, d]) => [+(cx + ux * f + nx * d).toFixed(2), +(cz + uz * f + nz * d).toFixed(2)]);
}

function pointToSegDist(px, pz, a, b) {
  const ux = b.x - a.x, uz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((px - a.x) * ux + (pz - a.z) * uz) / (ux * ux + uz * uz || 1)));
  return Math.hypot(px - (a.x + ux * t), pz - (a.z + uz * t));
}

/** Chia ô phố thành dãy lô liền mặt tiền dọc cạnh đường. */
export function subdivideLots(blocks, roads, profile, grid) {
  const lots = [];
  const { nodes, edges } = roads;
  const setback = profile.setback ?? 1.5;

  for (const b of blocks) {
    const params = profile.lotParams[b.type] ?? profile.lotParams.default;
    const rng = mulberry32(b.seed);
    const e = edges[b.edgeIdx];
    const pA = nodes[e.a], pB = nodes[e.b];
    const roadHalf = e.width * 0.5;

    const ux = Math.sin(b.yaw), uz = Math.cos(b.yaw);
    const edgeMidX = (pA.x + pB.x) * 0.5;
    const edgeMidZ = (pA.z + pB.z) * 0.5;
    const doorYaw = Math.atan2(edgeMidX - b.cx, edgeMidZ - b.cz);

    // Mặt tiền liền mạch dọc cạnh đường: khe 0.5 m ở khu phổ thông/nghèo, rộng hơn nhẹ ở quý tộc
    const gap = b.type === 'noble' || b.type === 'palace' ? 1.4 : 0.5;
    const targetLots = Math.max(2, Math.min(6, Math.round((b.w * b.d) / Math.max(26, params.minSq * 0.6))));
    const widths = [];
    let wSum = 0;
    for (let i = 0; i < targetLots; i++) {
      const jitter = 1 + (rng() - 0.5) * params.sizeChaos * 0.4;
      widths.push(jitter);
      wSum += jitter;
    }
    const usableW = Math.max(4, b.w - gap * (targetLots - 1));
    let cursor = -b.w * 0.5;

    for (let i = 0; i < targetLots; i++) {
      const lw = (widths[i] / wSum) * usableW; // mặt tiền dọc đường
      const ld = b.d * 0.94;                   // chiều sâu vuông góc đường
      const localAlong = cursor + lw * 0.5;
      cursor += lw + gap;

      // Dời tâm lô dọc theo trục đường (ux, uz) — làm tròn trước khi kiểm tra nước/dốc cho khớp validate.js
      const cx = +(b.cx + ux * localAlong).toFixed(2);
      const cz = +(b.cz + uz * localAlong).toFixed(2);
      if (grid.waterAt(cx, cz) || grid.slopeAt(cx, cz) > profile.maxSlope + 0.14) continue;
      const area = +(lw * ld).toFixed(1);
      if (area < 12) continue;

      const centerDist = pointToSegDist(cx, cz, pA, pB);
      const distToRoad = Math.max(0, centerDist - roadHalf - ld * 0.5);

      const isEmpty = rng() < params.emptyProb * 0.4;
      const lotId = lots.length;
      lots.push({
        id: lotId,
        seed: hashSeed(b.seed, `lot_${i}`),
        blockId: b.id,
        district: b.type,
        housing: HOUSING_TYPES.has(b.type),
        cx: +cx.toFixed(2),
        cz: +cz.toFixed(2),
        w: +lw.toFixed(2),
        d: +ld.toFixed(2),
        area,
        yaw: b.yaw,
        doorYaw: +doorYaw.toFixed(4),
        frontEdge: b.edgeIdx,
        setback,
        distToRoad: +distToRoad.toFixed(2),
        empty: isEmpty,
        h: +grid.heightAt(cx, cz).toFixed(2),
        polygon: rectCorners(cx, cz, lw, ld, b.yaw),
      });
    }
  }

  return lots;
}
