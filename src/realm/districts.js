// Bước 7: Tách ô phố bám hai bên mạng đường và gán 16 loại khu chức năng bằng hàm chấm điểm + trường ảnh hưởng.
// Các loại khu: palace, noble, common, poor, market, military, religion, entertainment, service,
//               farm, pasture, industry, storage, mining, port, sanitation.
import { hashSeed } from './rng.js';

export const DISTRICT_COLORS = {
  palace: '#9c2a20',
  noble: '#c8a258',
  common: '#b89468',
  poor: '#7a6856',
  market: '#d47434',
  military: '#5a5e64',
  religion: '#7a6298',
  entertainment: '#c45848',
  service: '#9c7852',
  farm: '#7c9a4c',
  pasture: '#8ca858',
  industry: '#4f4a45',
  storage: '#8e6b48',
  mining: '#3e3a36',
  port: '#4a7c9c',
  sanitation: '#586c52',
};

function scoreDistrict(type, cx, cz, ctx) {
  const { grid, seat, radius, purpose, waterMin } = ctx;
  const dSeat = Math.hypot(cx - seat.x, cz - seat.z) / (radius || 1);
  const wDist = grid.waterDistAt(cx, cz);
  const h = grid.heightAt(cx, cz);
  const hSeat = seat.h || 6;
  const powerField = Math.exp(-((dSeat / 0.45) ** 2));
  const edgeField = Math.min(1, dSeat);

  switch (type) {
    case 'palace': return powerField * 80 + (h >= hSeat - 2 ? 20 : 0);
    case 'noble': return Math.exp(-(((dSeat - 0.32) / 0.25) ** 2)) * 55 + (h - hSeat) * 1.5;
    case 'market': return ctx.rank === 'main' ? 68 - dSeat * 15 : 22;
    case 'common': return 42 - Math.abs(dSeat - 0.55) * 28;
    case 'poor': return edgeField * 48 + (wDist < 35 && cz > seat.z ? 12 : 0);
    case 'military': return edgeField * 40 + (purpose === 'fortress' ? 28 : 0);
    case 'religion': return (purpose === 'sacred' ? 40 : 14) + Math.exp(-(((dSeat - 0.38) / 0.3) ** 2)) * 32;
    case 'entertainment': return (ctx.rank === 'main' ? 26 : 16) + Math.exp(-(((dSeat - 0.35) / 0.3) ** 2)) * 20;
    case 'service': return ctx.rank === 'main' ? 34 : 18;
    case 'industry': return (wDist < 28 ? 45 : 10) + edgeField * 18;
    case 'storage': return (ctx.rank === 'main' ? 30 : 14) + edgeField * 12;
    case 'mining': return purpose === 'mining' ? 65 : grid.stats.stoneAvg * 30;
    case 'port': return purpose === 'port' && wDist < 26 ? 72 : -20;
    case 'farm': return edgeField * 46 + (purpose === 'agrarian' ? 22 : 0);
    case 'pasture': return edgeField * 40;
    case 'sanitation': return edgeField * 38 + (cz > seat.z ? 15 : 0);
    default: return 10;
  }
}

const REASON_VI = {
  palace: 'Gần trung tâm quyền lực và ở vị trí cao.',
  noble: 'Gần khu quyền lực, nền đất cao ráo, cách khu nghèo.',
  market: 'Bám trực tiếp trục đường chính đông người qua lại.',
  common: 'Vành dân cư phổ thông bao quanh lõi đô thị.',
  poor: 'Ra rìa và hạ nguồn theo quy luật giãn cách xã hội.',
  military: 'Bố trí gần cửa ngõ và rìa ngoài để phòng thủ.',
  religion: 'Vị trí trang trọng, yên tĩnh cạnh lõi thành.',
  entertainment: 'Gần trục chính phục vụ cư dân và thương khách.',
  service: 'Quán trọ/dịch vụ nằm dọc đường giao thương.',
  industry: 'Gần nguồn nước để vận hành xưởng và xa khu quý tộc.',
  storage: 'Cạnh trục vận chuyển giữa chợ và khu sản xuất.',
  mining: 'Sát sườn đá khoáng sản thuận tiện khai thác.',
  port: 'Giáp mặt nước phục vụ bến bãi và đánh cá.',
  farm: 'Vành ngoài màu mỡ, diện tích rộng.',
  pasture: 'Đồng cỏ rìa ngoài đủ xa khu dân cư.',
  sanitation: 'Đặt ở rìa hạ nguồn tránh ảnh hưởng khu trung tâm.',
};

/** Sinh các ô phố chữ nhật dọc hai bên cạnh đường (không chồng nhau, không nằm trên nước hay dốc quá ngưỡng). */
export function assignDistricts(grid, seat, roads, purpose, economy, profile, parentSeed) {
  const { nodes, edges } = roads;
  const blocks = [];
  const used = []; // theo dõi ô đã đặt để tránh chồng lấn (AABB/vòng tròn nhanh)
  const radius = economy.urbanRadius;
  const maxSlope = profile.maxSlope + 0.06;

  // Sắp cạnh theo cấp: main → street → alley
  const order = { main: 0, street: 1, alley: 2 };
  const sortedEdges = edges.map((e, edgeIdx) => ({ e, edgeIdx }))
    .sort((a, b) => (order[a.e.rank] ?? 1) - (order[b.e.rank] ?? 1));

  const placeBlock = (x, z, w, d, yaw, edgeIdx, rank, side) => {
    // Kiểm tra biên lưới, nước và độ dốc tại tâm
    if (x < grid.x0 + 8 || x > grid.x0 + grid.size - 8 || z < grid.z0 + 8 || z > grid.z0 + grid.size - 8) return false;
    if (grid.waterAt(x, z) || grid.slopeAt(x, z) > maxSlope) return false;
    const rad = Math.hypot(w, d) * 0.5;
    // Kiểm tra không chồng lấn với ô phố đã đặt
    for (const u of used) {
      if (Math.hypot(x - u.x, z - u.z) < rad * 0.85 + u.rad * 0.85) return false;
    }
    const id = blocks.length;
    used.push({ x, z, rad });
    blocks.push({
      id,
      seed: hashSeed(parentSeed, `block_${id}`),
      cx: +x.toFixed(2),
      cz: +z.toFixed(2),
      w: +w.toFixed(2),
      d: +d.toFixed(2),
      yaw: +yaw.toFixed(4),
      edgeIdx,
      rank,
      side,
    });
    return true;
  };

  for (const { e, edgeIdx } of sortedEdges) {
    if (e.rank === 'bridge' || e.kind === 'bridge') continue; // không xây nhà trên cầu
    const a = nodes[e.a], b = nodes[e.b];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 10) continue;
    const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    const nx = -uz, nz = ux;
    const bd = e.rank === 'main' ? 14 : e.rank === 'street' ? 12 : 10;
    const off = e.width * 0.5 + (profile.setback ?? 1.5) + bd * 0.5;
    const yaw = Math.atan2(ux, uz);
    const nBlocks = Math.max(1, Math.floor((len - 4) / 22));
    const bw = Math.min(24, (len - 4) / nBlocks);

    for (const side of [-1, 1]) {
      for (let bi = 0; bi < nBlocks; bi++) {
        const t = (bi + 0.5) / nBlocks;
        const px = a.x + ux * (2 + (len - 4) * t) + nx * off * side;
        const pz = a.z + uz * (2 + (len - 4) * t) + nz * off * side;
        placeBlock(px, pz, bw, bd, yaw, edgeIdx, e.rank, side);
      }
    }
  }

  // Đảm bảo mỗi loại khu bắt buộc có ít nhất 1 ô phố hợp lý bằng hàm chấm điểm + hạn ngạch
  const assigned = new Set();
  const pickBlock = (type) => {
    let best = null, bestS = -Infinity;
    for (const b of blocks) {
      if (assigned.has(b.id)) continue;
      const sc = scoreDistrict(type, b.cx, b.cz, { grid, seat, radius, purpose, rank: b.rank });
      if (sc > bestS) { bestS = sc; best = b; }
    }
    if (best) {
      best.type = type;
      best.color = DISTRICT_COLORS[type];
      best.reason = REASON_VI[type];
      assigned.add(best.id);
    }
  };

  // Gán các khu chức năng cốt lõi trước
  const coreOrder = ['palace', 'market', 'military', 'religion', 'industry', 'storage', 'sanitation', 'noble', 'entertainment', 'service', 'poor'];
  if (purpose === 'port') coreOrder.unshift('port');
  if (purpose === 'mining') coreOrder.unshift('mining');
  if (purpose === 'agrarian') coreOrder.push('farm', 'pasture');
  for (const t of coreOrder) pickBlock(t);

  // Phần ô phố còn lại: ưu tiên nhà ở (common / poor) để đảm bảo đủ hạn ngạch hộ gia đình
  const restTypes = ['common', 'common', 'common', 'common', 'poor', 'common', 'farm', 'common'];
  for (const b of blocks) {
    if (assigned.has(b.id)) continue;
    const dSeat = Math.hypot(b.cx - seat.x, b.cz - seat.z) / (radius || 1);
    let chosen = 'common';
    if (dSeat > 0.85 && purpose === 'agrarian') chosen = 'farm';
    else if (dSeat > 0.82 && grid.waterDistAt(b.cx, b.cz) < 26) chosen = 'industry';
    else if (dSeat > 0.78) chosen = 'poor';
    else if (b.rank === 'main' && dSeat < 0.45) chosen = 'market';
    else chosen = restTypes[b.id % restTypes.length];
    b.type = chosen;
    b.color = DISTRICT_COLORS[chosen];
    b.reason = REASON_VI[chosen];
  }

  return blocks;
}
