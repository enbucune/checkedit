// Bước 6: Mạng giao thông — chọn kiểu cấu trúc và 8 hàm sinh đồ thị đường liên thông.
// Vòng 32b:
// - Không cạnh thường nào đi qua nước hay dốc quá ngưỡng; chỉ cho phép qua nước bằng CẦU (kind: 'bridge', dài <= 40 m).
// - Cắt bỏ nút/cạnh rơi vào nước (như nửa lưới rơi xuống biển), lọc cạnh cắt chéo không có nút, rồi nối lại cho liên thông.
// - Kiểu linear phát hiện trục bờ nước/dòng sông bằng phương sai ô nước → trục chính CHẠY SONG SONG bờ nước trên đất khô.
import { mulberry32 } from './rng.js';

export const STRUCTURES = ['radial', 'organic', 'linear', 'terraced', 'grid', 'polycentric', 'underground', 'treetop'];

/** Kiểm tra đoạn a→b có đi qua ô nước nào không (lấy mẫu mỗi ~2 m). */
export function edgeCrossesWater(grid, a, b) {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(2, Math.ceil(len / 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (grid.waterAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return true;
  }
  return false;
}

/** Độ dốc lớn nhất dọc theo đoạn a→b. */
export function edgeMaxSlope(grid, a, b) {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(2, Math.ceil(len / 3));
  let m = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = grid.slopeAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
    if (s > m) m = s;
  }
  return m;
}

/** Kiểm tra hai đoạn (a,b) và (c,d) có cắt nhau ở phần giữa (không tính chung đầu mút) không. */
export function segmentsIntersect(a, b, c, d) {
  const cross = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const d1 = cross(a, b, c);
  const d2 = cross(a, b, d);
  const d3 = cross(c, d, a);
  const d4 = cross(c, d, b);
  return ((d1 > 1e-4 && d2 < -1e-4) || (d1 < -1e-4 && d2 > 1e-4)) &&
         ((d3 > 1e-4 && d4 < -1e-4) || (d3 < -1e-4 && d4 > 1e-4));
}

/** Chọn kiểu cấu trúc dựa trên mục đích, hồ sơ tộc và đặc trưng địa hình. */
export function chooseStructure(purpose, profile, grid) {
  const prefs = profile.structures ?? ['radial', 'organic'];
  const { stats } = grid;
  if (prefs.includes('treetop') && stats.treeAvg > 0.5) {
    return { structure: 'treetop', reason: `${profile.name} ưu tiên nhà trên cây trong rừng rậm.` };
  }
  if (prefs.includes('underground') && stats.stoneAvg > 0.45) {
    return { structure: 'underground', reason: `${profile.name} khai thác hang hầm trong núi đá.` };
  }
  if (purpose === 'port' && prefs.includes('linear')) {
    return { structure: 'linear', reason: `Cảng biển ưu tiên trục đường song song bờ nước.` };
  }
  if (stats.avgSlope > 0.22 && prefs.includes('terraced')) {
    return { structure: 'terraced', reason: `Địa hình dốc (${stats.avgSlope.toFixed(2)}) ưu tiên đường bám đồng mức.` };
  }
  if (purpose === 'fortress' && prefs.includes('grid')) {
    return { structure: 'grid', reason: `Pháo đài quân sự chọn ô bàn cờ kỷ luật.` };
  }
  if (purpose === 'trade' && prefs.includes('polycentric')) {
    return { structure: 'polycentric', reason: `Trung tâm giao thương ${profile.name} tổ chức đa tâm.` };
  }
  if (purpose === 'trade' && prefs.includes('linear') && stats.waterRatio > 0.04) {
    return { structure: 'linear', reason: `Đô thị ven sông phát triển theo trục bờ nước.` };
  }
  return { structure: prefs[0], reason: `Theo ưu tiên mặc định của ${profile.name} (${prefs[0]}).` };
}

function makeNodeAdder(nodes, grid) {
  return (x, z) => {
    const cx = Math.max(grid.x0 + grid.size * 0.04, Math.min(grid.x0 + grid.size * 0.96, x));
    const cz = Math.max(grid.z0 + grid.size * 0.04, Math.min(grid.z0 + grid.size * 0.96, z));
    const id = nodes.length;
    nodes.push({ id, x: +cx.toFixed(2), z: +cz.toFixed(2) });
    return id;
  };
}

// Làm sạch đồ thị: bỏ nút ướt/dốc, chuyển đoạn ngắn qua sông thành cầu (tối đa 2 cầu),
// bỏ cạnh cắt chéo không nút, nối lại thành phần rời mà vẫn giữ tính phẳng và không vượt 40 m.
function sanitizeGraph(rawNodes, rawEdges, grid, profile, widths) {
  const slopeCap = profile.maxSlope + 0.22;
  const nodeOk = (p) => !grid.waterAt(p.x, p.z) && grid.slopeAt(p.x, p.z) <= slopeCap;

  // 1. Giữ các nút khô/không quá dốc và loại bỏ trùng lặp gần (< 4 m)
  const nodes = [];
  const remap = new Int32Array(rawNodes.length).fill(-1);
  for (let i = 0; i < rawNodes.length; i++) {
    const p = rawNodes[i];
    if (!nodeOk(p)) continue;
    let dup = -1;
    for (let j = 0; j < nodes.length; j++) {
      if (Math.hypot(nodes[j].x - p.x, nodes[j].z - p.z) < 4) { dup = j; break; }
    }
    if (dup !== -1) {
      remap[i] = dup;
    } else {
      remap[i] = nodes.length;
      nodes.push({ id: nodes.length, x: p.x, z: p.z });
    }
  }

  // 2. Lọc cạnh hợp lệ: cạnh khô giữ nguyên; cạnh qua nước ngắn (<= 38 m) chuyển thành cầu (tối đa 2)
  const rankOrd = { main: 0, bridge: 1, street: 2, alley: 3 };
  const candidates = [];
  const seenKey = new Set();
  for (const e of rawEdges) {
    const a = remap[e.a], b = remap[e.b];
    if (a < 0 || b < 0 || a === b) continue;
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key);
    const pa = nodes[a], pb = nodes[b];
    const len = Math.hypot(pb.x - pa.x, pb.z - pa.z);
    const wet = edgeCrossesWater(grid, pa, pb);
    if (!wet) {
      if (edgeMaxSlope(grid, pa, pb) > slopeCap) continue;
      candidates.push({ a, b, width: e.width, rank: e.rank, kind: 'road', len });
    } else if (len <= 38) {
      candidates.push({ a, b, width: Math.max(widths.street, 5), rank: 'bridge', kind: 'bridge', len });
    }
  }

  // 3. Loại bỏ cạnh cắt chéo không có nút (ưu tiên giữ main/bridge/street ngắn)
  candidates.sort((p, q) => (rankOrd[p.rank] ?? 3) - (rankOrd[q.rank] ?? 3) || p.len - q.len);
  const edges = [];
  let bridges = 0;
  for (const c of candidates) {
    if (c.kind === 'bridge' && bridges >= 2) continue;
    const pa = nodes[c.a], pb = nodes[c.b];
    let crosses = false;
    for (const ex of edges) {
      if (ex.a === c.a || ex.a === c.b || ex.b === c.a || ex.b === c.b) continue;
      if (segmentsIntersect(pa, pb, nodes[ex.a], nodes[ex.b])) { crosses = true; break; }
    }
    if (crosses) continue;
    edges.push({ a: c.a, b: c.b, width: c.width, rank: c.rank, kind: c.kind });
    if (c.kind === 'bridge') bridges++;
  }

  // 4. Bỏ nút cô lập không nối cạnh nào, đánh lại id
  const deg = new Int32Array(nodes.length);
  for (const e of edges) { deg[e.a]++; deg[e.b]++; }
  const fNodes = [];
  const fMap = new Int32Array(nodes.length).fill(-1);
  for (let i = 0; i < nodes.length; i++) {
    if (deg[i] === 0) continue;
    fMap[i] = fNodes.length;
    fNodes.push({ id: fNodes.length, x: nodes[i].x, z: nodes[i].z });
  }
  const fEdges = edges.map((e) => ({ ...e, a: fMap[e.a], b: fMap[e.b] }));

  // 5. Nếu còn thành phần rời: nối lại bằng cạnh khô ngắn nhất (ưu tiên) hoặc cầu ngắn (<= 39 m)
  if (fNodes.length > 1) {
    const parent = fNodes.map((_, i) => i);
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const union = (x, y) => { parent[find(x)] = find(y); };
    for (const e of fEdges) union(e.a, e.b);

    while (true) {
      const r0 = find(0);
      const other = fNodes.findIndex((_, i) => find(i) !== r0);
      if (other === -1) break;
      let best = null;
      for (let i = 0; i < fNodes.length; i++) {
        if (find(i) !== r0) continue;
        for (let j = 0; j < fNodes.length; j++) {
          if (find(j) === r0) continue;
          const pa = fNodes[i], pb = fNodes[j];
          const len = Math.hypot(pb.x - pa.x, pb.z - pa.z);
          const wet = edgeCrossesWater(grid, pa, pb);
          if (wet && len > 39) continue;
          if (!wet && edgeMaxSlope(grid, pa, pb) > slopeCap) continue;
          let crosses = false;
          for (const ex of fEdges) {
            if (ex.a === i || ex.a === j || ex.b === i || ex.b === j) continue;
            if (segmentsIntersect(pa, pb, fNodes[ex.a], fNodes[ex.b])) { crosses = true; break; }
          }
          if (crosses) continue;
          const score = len + (wet ? 8 : 0);
          if (!best || score < best.score) best = { a: i, b: j, wet, len, score };
        }
      }
      if (!best) {
        // Không thể nối hợp lệ (đảo quá xa): giữ thành phần lớn nhất
        const sizes = new Map();
        for (let i = 0; i < fNodes.length; i++) { const r = find(i); sizes.set(r, (sizes.get(r) ?? 0) + 1); }
        let bigRoot = r0, bigN = 0;
        for (const [r, cnt] of sizes) if (cnt > bigN) { bigN = cnt; bigRoot = r; }
        const keep = new Int32Array(fNodes.length).fill(-1);
        const kNodes = [];
        for (let i = 0; i < fNodes.length; i++) {
          if (find(i) !== bigRoot) continue;
          keep[i] = kNodes.length;
          kNodes.push({ id: kNodes.length, x: fNodes[i].x, z: fNodes[i].z });
        }
        const kEdges = fEdges.filter((e) => keep[e.a] >= 0 && keep[e.b] >= 0)
          .map((e) => ({ ...e, a: keep[e.a], b: keep[e.b] }));
        return { nodes: kNodes, edges: kEdges };
      }
      fEdges.push({
        a: best.a,
        b: best.b,
        width: best.wet ? Math.max(widths.street, 5) : widths.street,
        rank: best.wet ? 'bridge' : 'street',
        kind: best.wet ? 'bridge' : 'road',
      });
      union(best.a, best.b);
    }
  }

  return { nodes: fNodes, edges: fEdges };
}

// Tìm hướng chính của nước (sông hoặc bờ biển) bằng phương sai tọa độ ô nước → linear chạy SONG SONG nước
function detectWaterAxis(grid) {
  const { n, x0, z0, cell, isWater } = grid;
  let sx = 0, sz = 0, cnt = 0;
  for (let j = 0; j < n; j += 2) {
    for (let i = 0; i < n; i += 2) {
      if (!isWater[j * n + i]) continue;
      sx += x0 + (i + 0.5) * cell;
      sz += z0 + (j + 0.5) * cell;
      cnt++;
    }
  }
  if (cnt < 4) return { ux: 1, uz: 0 };
  const mx = sx / cnt, mz = sz / cnt;
  let vx = 0, vz = 0;
  for (let j = 0; j < n; j += 2) {
    for (let i = 0; i < n; i += 2) {
      if (!isWater[j * n + i]) continue;
      const dx = x0 + (i + 0.5) * cell - mx;
      const dz = z0 + (j + 0.5) * cell - mz;
      vx += dx * dx;
      vz += dz * dz;
    }
  }
  // Trục chính chạy dọc theo phương có phương sai lớn hơn
  return vz > vx ? { ux: 0, uz: 1 } : { ux: 1, uz: 0 };
}

/** 1. Hướng tâm (radial): vòng đồng tâm + nan hoa quanh tâm. */
export function buildRadial(grid, seat, radius, widths, rng) {
  const nodes = [];
  const edges = [];
  const add = makeNodeAdder(nodes, grid);
  const center = add(seat.x, seat.z);
  const rings = 3;
  const ringNodes = [];
  for (let r = 1; r <= rings; r++) {
    const rr = (radius * r) / rings;
    const cnt = 6 + r * 4;
    const arr = [];
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * Math.PI * 2 + (rng() - 0.5) * 0.1;
      arr.push(add(seat.x + Math.cos(a) * rr, seat.z + Math.sin(a) * rr));
    }
    ringNodes.push(arr);
  }
  for (const id of ringNodes[0]) edges.push({ a: center, b: id, width: widths.street, rank: 'street' });
  for (let r = 0; r < rings; r++) {
    const arr = ringNodes[r];
    for (let k = 0; k < arr.length; k++) {
      edges.push({ a: arr[k], b: arr[(k + 1) % arr.length], width: r === rings - 1 ? widths.street : widths.alley, rank: r === rings - 1 ? 'street' : 'alley' });
    }
    if (r < rings - 1) {
      const next = ringNodes[r + 1];
      for (let k = 0; k < arr.length; k++) {
        const j = Math.round((k / arr.length) * next.length) % next.length;
        edges.push({ a: arr[k], b: next[j], width: widths.street, rank: 'street' });
      }
    }
  }
  // Đánh dấu 2 trục chính
  const outer = ringNodes[rings - 1];
  edges.push({ a: ringNodes[0][0], b: center, width: widths.main, rank: 'main' });
  edges[0].width = widths.main; edges[0].rank = 'main';
  if (outer.length >= 2) {
    for (const e of edges) {
      if ((e.a === center && e.b === ringNodes[0][Math.floor(ringNodes[0].length / 2)])) {
        e.width = widths.main; e.rank = 'main';
      }
    }
  }
  return { structure: 'radial', nodes, edges };
}

/** 2. Tự nhiên (organic): mọc dần kiểu Parish–Müller trên đất khô. */
export function buildOrganic(grid, seat, radius, widths, rng) {
  const nodes = [];
  const edges = [];
  const add = makeNodeAdder(nodes, grid);
  const root = add(seat.x, seat.z);
  const snap = 10;
  const maxNodes = 48;
  const queue = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    queue.push({ from: root, ang: a, len: 20 + rng() * 8, rank: 'main', prio: 1 });
  }
  while (queue.length && nodes.length < maxNodes) {
    queue.sort((p, q) => p.prio - q.prio);
    const job = queue.shift();
    const src = nodes[job.from];
    const nx = src.x + Math.cos(job.ang) * job.len;
    const nz = src.z + Math.sin(job.ang) * job.len;
    if (Math.hypot(nx - seat.x, nz - seat.z) > radius * 1.15) continue;
    if (grid.waterAt(nx, nz)) continue;

    let hit = -1;
    for (let i = 0; i < nodes.length; i++) {
      if (i === job.from) continue;
      if (Math.hypot(nodes[i].x - nx, nodes[i].z - nz) <= snap) { hit = i; break; }
    }
    const target = hit !== -1 ? hit : add(nx, nz);
    if (!edges.some((e) => (e.a === job.from && e.b === target) || (e.a === target && e.b === job.from))) {
      edges.push({ a: job.from, b: target, width: widths[job.rank] ?? widths.street, rank: job.rank });
    }
    if (hit !== -1) continue;
    queue.push({ from: target, ang: job.ang + (rng() - 0.5) * 0.3, len: 18 + rng() * 8, rank: job.rank, prio: job.prio + 1 });
    if (rng() < 0.72) {
      const side = rng() < 0.5 ? 1 : -1;
      queue.push({ from: target, ang: job.ang + side * (Math.PI / 2 + (rng() - 0.5) * 0.2), len: 16 + rng() * 8, rank: job.rank === 'main' ? 'street' : 'alley', prio: job.prio + 2 });
    }
  }
  return { structure: 'organic', nodes, edges };
}

/** 3. Dọc sông / bờ biển (linear): trục chính CHẠY SONG SONG bờ nước trên đất khô + nhánh vuông góc + phố nối. */
export function buildLinear(grid, seat, radius, widths) {
  const nodes = [];
  const edges = [];
  const add = makeNodeAdder(nodes, grid);
  const { ux, uz } = detectWaterAxis(grid); // hướng dọc bờ nước/dòng sông
  const nx = -uz, nz = ux;                  // hướng vuông góc vào đất liền

  const cols = 8;
  const span = radius * 1.95;
  const step = span / (cols - 1);
  const spine = [];
  const sideA = [], sideB = [];
  const farA = [], farB = [];
  for (let i = 0; i < cols; i++) {
    const t = (i - (cols - 1) / 2) * step;
    const x = seat.x + ux * t;
    const z = seat.z + uz * t;
    const id = add(x, z);
    spine.push(id);
    if (i > 0) edges.push({ a: spine[i - 1], b: id, width: widths.main, rank: 'main' });
    // 2 hàng phố song song mỗi bên trục chính (tạo đủ mặt tiền cho dân số lớn)
    const a1 = add(x - nx * 30, z - nz * 30);
    const b1 = add(x + nx * 30, z + nz * 30);
    const a2 = add(x - nx * 62, z - nz * 62);
    const b2 = add(x + nx * 62, z + nz * 62);
    edges.push(
      { a: id, b: a1, width: widths.street, rank: 'street' },
      { a: a1, b: a2, width: widths.alley, rank: 'alley' },
      { a: id, b: b1, width: widths.street, rank: 'street' },
      { a: b1, b: b2, width: widths.alley, rank: 'alley' },
    );
    if (i > 0) {
      edges.push(
        { a: sideA[i - 1], b: a1, width: widths.street, rank: 'street' },
        { a: sideB[i - 1], b: b1, width: widths.street, rank: 'street' },
        { a: farA[i - 1], b: a2, width: widths.alley, rank: 'alley' },
        { a: farB[i - 1], b: b2, width: widths.alley, rank: 'alley' },
      );
    }
    sideA.push(a1); sideB.push(b1); farA.push(a2); farB.push(b2);
  }
  return { structure: 'linear', nodes, edges };
}

/** 4. Phân tầng (terraced): bám đường đồng mức + bậc nối tầng. */
export function buildTerraced(grid, seat, radius, widths) {
  const nodes = [];
  const edges = [];
  const add = makeNodeAdder(nodes, grid);
  const levels = 4, perLevel = 6;
  const rows = [];
  for (let lv = 0; lv < levels; lv++) {
    const zBase = seat.z + (lv - (levels - 1) / 2) * (radius * 0.45);
    const row = [];
    for (let i = 0; i < perLevel; i++) {
      const x = seat.x + (i - (perLevel - 1) / 2) * (radius * 0.34);
      const id = add(x, zBase + Math.sin(i * 0.7 + lv * 0.8) * 4);
      row.push(id);
      if (i > 0) edges.push({ a: row[i - 1], b: id, width: lv === 1 ? widths.main : widths.street, rank: lv === 1 ? 'main' : 'street' });
    }
    rows.push(row);
    if (lv > 0) {
      for (let i = 0; i < perLevel; i += 2) {
        edges.push({ a: rows[lv - 1][i], b: row[i], width: widths.alley, rank: 'alley' });
      }
    }
  }
  return { structure: 'terraced', nodes, edges };
}

/** 5. Ô bàn cờ (grid): lưới có méo sin nhẹ, phần rơi vào nước sẽ bị sanitizeGraph cắt sạch. */
export function buildGrid(grid, seat, radius, widths, rng) {
  const nodes = [];
  const edges = [];
  const add = makeNodeAdder(nodes, grid);
  const cols = 6, rows = 6;
  const rot = (rng() - 0.5) * 0.25;
  const cR = Math.cos(rot), sR = Math.sin(rot);
  const step = (radius * 1.75) / (cols - 1);
  const ids = [];
  for (let j = 0; j < rows; j++) {
    const row = [];
    for (let i = 0; i < cols; i++) {
      const lx = (i - (cols - 1) / 2) * step;
      const lz = (j - (rows - 1) / 2) * step;
      const id = add(seat.x + lx * cR - lz * sR, seat.z + lx * sR + lz * cR);
      row.push(id);
      if (i > 0) edges.push({ a: row[i - 1], b: id, width: j === 2 ? widths.main : widths.street, rank: j === 2 ? 'main' : 'street' });
      if (j > 0) edges.push({ a: ids[j - 1][i], b: id, width: i === 2 ? widths.main : widths.street, rank: i === 2 ? 'main' : 'street' });
    }
    ids.push(row);
  }
  return { structure: 'grid', nodes, edges };
}

/** 6. Đa trung tâm (polycentric): 4 tâm nối nhau + vòng phụ. */
export function buildPolycentric(grid, seat, radius, widths, rng) {
  const nodes = [];
  const edges = [];
  const add = makeNodeAdder(nodes, grid);
  const centers = [
    { x: seat.x, z: seat.z },
    { x: seat.x + radius * 0.62 * Math.cos(0.4 + rng() * 0.3), z: seat.z + radius * 0.62 * Math.sin(0.4 + rng() * 0.3) },
    { x: seat.x + radius * 0.62 * Math.cos(2.5 + rng() * 0.3), z: seat.z + radius * 0.62 * Math.sin(2.5 + rng() * 0.3) },
    { x: seat.x + radius * 0.58 * Math.cos(4.5 + rng() * 0.3), z: seat.z + radius * 0.58 * Math.sin(4.5 + rng() * 0.3) },
  ];
  const hubIds = [];
  for (const c of centers) {
    const hId = add(c.x, c.z);
    hubIds.push(hId);
    const localR = radius * 0.30;
    const ring = [];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + rng() * 0.12;
      ring.push(add(c.x + Math.cos(a) * localR, c.z + Math.sin(a) * localR));
    }
    for (let k = 0; k < ring.length; k++) {
      edges.push({ a: hId, b: ring[k], width: widths.alley, rank: 'alley' });
      edges.push({ a: ring[k], b: ring[(k + 1) % ring.length], width: widths.street, rank: 'street' });
    }
  }
  for (let i = 0; i < hubIds.length; i++) {
    edges.push({ a: hubIds[i], b: hubIds[(i + 1) % hubIds.length], width: widths.main, rank: 'main' });
  }
  return { structure: 'polycentric', nodes, edges };
}

/** 7. Trong núi / dưới đất (underground): cổng vách + trục hầm lớn + 5 tầng sảnh đá có hành lang dọc nối tầng. */
export function buildUnderground(grid, seat, radius, widths) {
  const nodes = [];
  const edges = [];
  const add = makeNodeAdder(nodes, grid);
  const cols = [-0.85, -0.45, 0, 0.45, 0.85];
  const rows = [0.76, 0.38, 0, -0.38, -0.76];
  const gridIds = [];
  for (let r = 0; r < rows.length; r++) {
    const row = [];
    for (let c = 0; c < cols.length; c++) {
      const id = add(seat.x + cols[c] * radius, seat.z + rows[r] * radius);
      row.push(id);
      if (c > 0) edges.push({ a: row[c - 1], b: id, width: r === 2 ? widths.main : widths.street, rank: r === 2 ? 'main' : 'street' });
      if (r > 0 && (c === 2 || (c === 1 || c === 3) && r % 2 === 1)) {
        edges.push({ a: gridIds[r - 1][c], b: id, width: c === 2 ? widths.main : widths.alley, rank: c === 2 ? 'main' : 'alley' });
      }
    }
    gridIds.push(row);
  }
  return { structure: 'underground', nodes, edges };
}

/** 8. Trên cây (treetop): nút là cây cổ thụ rải tự nhiên, cạnh là cầu treo liên thông. */
export function buildTreetop(grid, seat, radius, widths, rng) {
  const nodes = [];
  const edges = [];
  const add = makeNodeAdder(nodes, grid);
  const root = add(seat.x, seat.z);
  const count = 20;
  for (let i = 1; i < count; i++) {
    const a = i * 2.39996 + (rng() - 0.5) * 0.25;
    const d = Math.sqrt(i / count) * radius * 0.92;
    add(seat.x + Math.cos(a) * d, seat.z + Math.sin(a) * d);
  }
  for (let i = 0; i < nodes.length; i++) {
    const dists = nodes.map((p, j) => ({ j, d: i === j ? Infinity : Math.hypot(p.x - nodes[i].x, p.z - nodes[i].z) }))
      .sort((a, b) => a.d - b.d).slice(0, 2);
    for (const { j } of dists) {
      if (!edges.some((e) => (e.a === i && e.b === j) || (e.a === j && e.b === i))) {
        edges.push({ a: i, b: j, width: widths.street, rank: i === root ? 'main' : 'street' });
      }
    }
  }
  return { structure: 'treetop', nodes, edges };
}

const BUILDERS = {
  radial: buildRadial,
  organic: buildOrganic,
  linear: buildLinear,
  terraced: buildTerraced,
  grid: buildGrid,
  polycentric: buildPolycentric,
  underground: buildUnderground,
  treetop: buildTreetop,
};

/** Hàm điều phối bước 6: sinh đồ thị đường và làm sạch (không chạy qua nước, cầu <= 40 m, không cắt chéo). */
export function buildRoadNetwork(structure, grid, seat, economy, profile, seed) {
  const rng = mulberry32(seed);
  const fn = BUILDERS[structure] ?? BUILDERS.radial;
  const raw = fn(grid, seat, economy.urbanRadius, profile.roadWidths, rng);
  const clean = sanitizeGraph(raw.nodes, raw.edges, grid, profile, profile.roadWidths);
  return { structure: raw.structure, nodes: clean.nodes, edges: clean.edges, seed };
}

/** Kiểm tra đồ thị đường có liên thông không (trả về true nếu mọi nút đều tới được nút 0). */
export function isGraphConnected(graph) {
  const { nodes, edges } = graph;
  if (nodes.length <= 1) return true;
  const adj = nodes.map(() => []);
  for (const e of edges) { adj[e.a].push(e.b); adj[e.b].push(e.a); }
  const seen = new Set([0]);
  const q = [0];
  while (q.length) {
    const u = q.shift();
    for (const v of adj[u]) if (!seen.has(v)) { seen.add(v); q.push(v); }
  }
  return seen.size === nodes.length;
}
