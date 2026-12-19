// Bước 12: Kiểm tra toàn vẹn kế hoạch quy hoạch (vòng 33: thêm kiểm tra cân nhà ±15% & công trình chức năng ±1).
import { isGraphConnected, edgeCrossesWater, edgeMaxSlope, segmentsIntersect } from './roads.js';

export function validatePlan(plan, { strictQuotas = false } = {}) {
  const errors = [];
  const { grid, profile, economy, roads, lots } = plan;
  const { nodes, edges } = roads;
  const setback = profile.setback ?? 1.5;

  if (!isGraphConnected(roads)) errors.push('Đồ thị đường không liên thông.');

  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const pa = nodes[e.a], pb = nodes[e.b];
    if (!pa || !pb) { errors.push(`Cạnh ${i} tham chiếu nút không tồn tại.`); continue; }
    const len = Math.hypot(pb.x - pa.x, pb.z - pa.z);
    const isBridge = e.kind === 'bridge' || e.rank === 'bridge';
    if (isBridge) {
      if (len > 40) errors.push(`Cầu ${i} quá dài (${len.toFixed(1)} m > 40 m).`);
    } else {
      if (edgeCrossesWater(grid, pa, pb)) errors.push(`Cạnh đường ${i} đi qua nước mà không phải cầu.`);
      const ms = edgeMaxSlope(grid, pa, pb);
      if (ms > profile.maxSlope + 0.28) errors.push(`Cạnh đường ${i} quá dốc (${ms.toFixed(2)}).`);
    }
    for (let j = i + 1; j < edges.length; j++) {
      const f = edges[j];
      if (e.a === f.a || e.a === f.b || e.b === f.a || e.b === f.b) continue;
      if (segmentsIntersect(pa, pb, nodes[f.a], nodes[f.b])) errors.push(`Cạnh đường ${i} và ${j} cắt nhau mà không có nút.`);
    }
  }

  const edgeCount = edges.length;
  for (const lot of lots) {
    if (lot.frontEdge === undefined || lot.frontEdge < 0 || lot.frontEdge >= edgeCount) errors.push(`Lô ${lot.id} không giáp cạnh đường hợp lệ.`);
    if (typeof lot.distToRoad === 'number' && lot.distToRoad > setback + 2.5) errors.push(`Lô ${lot.id} cách đường quá xa (${lot.distToRoad.toFixed(1)} m > ${(setback + 2.5).toFixed(1)} m).`);
    if (grid.waterAt(lot.cx, lot.cz)) errors.push(`Lô ${lot.id} nằm trên nước tại (${lot.cx}, ${lot.cz}).`);
    if (grid.slopeAt(lot.cx, lot.cz) > profile.maxSlope + 0.16) errors.push(`Lô ${lot.id} nằm trên dốc quá ngưỡng (${grid.slopeAt(lot.cx, lot.cz).toFixed(2)}).`);
  }

  // Lưới băm không gian kiểm tra chồng lấn lô xuyên mọi ô phố
  const cellSz = 16;
  const buckets = new Map();
  const keyOf = (ix, iz) => `${ix}_${iz}`;
  for (const lot of lots) {
    const ix = Math.floor(lot.cx / cellSz), iz = Math.floor(lot.cz / cellSz);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = buckets.get(keyOf(ix + dx, iz + dz));
        if (!list) continue;
        for (const other of list) {
          if (other.id === lot.id) continue;
          const d = Math.hypot(lot.cx - other.cx, lot.cz - other.cz);
          const minSep = (Math.min(lot.w, lot.d) + Math.min(other.w, other.d)) * 0.34;
          if (d < minSep) errors.push(`Lô ${lot.id} và lô ${other.id} chồng lấn (d=${d.toFixed(2)}).`);
        }
      }
    }
    const own = keyOf(ix, iz);
    if (!buckets.has(own)) buckets.set(own, []);
    buckets.get(own).push(lot);
  }

  // Cân nhà ở theo nhu cầu thực tế (ceil(hộ / householdsPerLot))
  const hhPerLot = profile.householdsPerLot ?? 1.4;
  const demand = Math.ceil(economy.households / hhPerLot);
  const housingLots = lots.filter((l) => l.housing && !l.empty).length;
  if (strictQuotas) {
    if (demand > 0 && Math.abs(housingLots - demand) > Math.max(1, demand * 0.15)) {
      errors.push(`Nhà ở lệch nhu cầu > 15%: có ${housingLots}, cần ${demand}.`);
    }
    // Kiểm tra công trình chức năng đúng hạn ngạch ±1
    if (plan.funcCounts && economy.quotas) {
      for (const k of ['workshop', 'market', 'granary', 'barracks', 'temple']) {
        const got = plan.funcCounts[k] ?? 0;
        const want = economy.quotas[k] ?? 0;
        if (Math.abs(got - want) > 1) errors.push(`Công trình ${k} lệch hạn ngạch: có ${got}, cần ${want}.`);
      }
    }
  } else if (lots.length > 0 && housingLots < Math.floor(0.8 * demand)) {
    errors.push(`Thiếu lô nhà ở: có ${housingLots} lô, cần tối thiểu ${Math.floor(0.8 * demand)} (cho ${economy.households} hộ).`);
  }

  if (economy.urbanRadius <= 0 || economy.population <= 0) errors.push('Kinh tế/dân số hoặc bán kính đô thị không hợp lệ.');
  return errors;
}
