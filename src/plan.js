// Quy hoạch thế giới: chọn chỗ dựng làng, xóm theo địa hình rồi gán cho mỗi làng đúng MỘT nghề chính và vài vai trò
// công cộng có hạn ngạch. Các lớp công trình (thành, chùa, đền, chợ, lò gốm, ruộng muối…) chỉ dựng ở làng mang
// vai trò của mình, nên không còn cảnh mỗi làng mọc đủ thứ. Chạy một lần khi tải, kết quả cố định theo hạt giống.
//
// Luật chọn chỗ (xem docs/quy-hoach.md):
//  - Làng cần đất bằng, có nước trong tầm đi bộ (sông, hồ, biển), đất màu mỡ; gần đường thì được cộng điểm.
//  - Sa mạc chỉ có làng ở ốc đảo (sát nước); núi tuyết cao gần như không có làng.
//  - Làng cách nhau ít nhất VILLAGE_GAP, cách thành phố một vành ngoại ô.
//  - Xóm nhỏ nằm dọc đường giữa hai làng, không có công trình công cộng.
import { world, heightAt, masksAt, regionAt, srcToWorld, mulberry } from './world.js';

export const STEP = 12; // bước lưới khảo sát địa hình
export const VILLAGE_GAP = 78; // khoảng cách tối thiểu giữa hai làng
export const HAMLET_GAP = 40;
export const CITY_GAP = 52; // làng cách mép thành phố
export const MAX_VILLAGES = 150;
export const MAX_HAMLETS = 90;

// Nghề chính: mỗi làng đúng một nghề.
export const ECONOMY = ['farming', 'rice', 'fishing', 'salt', 'herding', 'terraces', 'pottery', 'quarry', 'forestry', 'oasis', 'orchard', 'flowers'];
// Vai trò công cộng (tối đa vài làng mỗi loại, cách nhau xa).
export const CIVIC = {
  castle: { perRegion: 1, gap: 600 }, // thành lãnh chúa: một vùng một toà, trên đồi cao gần kinh đô
  temple: { perRegion: 2, gap: 380 }, // chùa lớn: làng tựa núi
  shrine: { perRegion: 5, gap: 170 }, // đền torii trên dốc sau làng
  garden: { perRegion: 1, gap: 500 }, // vườn cảnh: làng giàu gần kinh đô
  festival: { perRegion: 1, gap: 500 }, // sân lễ hội: làng lớn nhất vùng
  market: { perRegion: 2, gap: 300 }, // chợ phiên: làng ở ngã ba đường
  banyan: { perRegion: 3, gap: 220 }, // gốc đa đầu làng, quán nước
  ferry: { perRegion: 2, gap: 260 }, // bến đò: làng ven sông rộng chưa có cầu
  onsen: { perRegion: 1, gap: 500 }, // suối nóng: làng trên núi lạnh
};

// Có vai trò `role` không. Làng chưa qua quy hoạch (dữ liệu thử nghiệm cũ) được coi là có mọi vai trò.
export const hasRole = (c, role) => !c?.roles || c.roles.has(role);
// Làng thật (không phải xóm, trại tộc, đồn, kỳ cảnh).
export const isVillage = (c) => !!c && !c.noFarm && !c.reserve && c.kind !== 'hamlet';

function survey() {
  const x0 = world.originX - world.sizeX / 2, z0 = world.originZ - world.sizeZ / 2;
  const nx = Math.floor(world.sizeX / STEP), nz = Math.floor(world.sizeZ / STEP);
  const N = nx * nz;
  const h = new Float32Array(N), wet = new Uint8Array(N), sea = new Uint8Array(N);
  const m = { forest: new Float32Array(N), desert: new Float32Array(N), cold: new Float32Array(N), road: new Float32Array(N), river: new Float32Array(N), flat: new Float32Array(N) };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + (i + 0.5) * STEP, z = z0 + (j + 0.5) * STEP;
    const hh = heightAt(x, z), mk = masksAt(x, z);
    h[k] = hh;
    for (const key in m) m[key][k] = mk[key];
    sea[k] = hh < -0.3 ? 1 : 0;
    wet[k] = hh < 0.15 || mk.river > 0.35 ? 1 : 0;
  }
  // khoảng cách tới nước (ô lưới), lan hai lượt
  const dist = (src) => {
    const d = new Float32Array(N).fill(1e9);
    for (let k = 0; k < N; k++) if (src[k]) d[k] = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (i > 0) d[k] = Math.min(d[k], d[k - 1] + 1);
        if (j > 0) d[k] = Math.min(d[k], d[k - nx] + 1);
        if (i > 0 && j > 0) d[k] = Math.min(d[k], d[k - nx - 1] + 1.414);
        if (i < nx - 1 && j > 0) d[k] = Math.min(d[k], d[k - nx + 1] + 1.414);
      }
      for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
        const k = j * nx + i;
        if (i < nx - 1) d[k] = Math.min(d[k], d[k + 1] + 1);
        if (j < nz - 1) d[k] = Math.min(d[k], d[k + nx] + 1);
        if (i < nx - 1 && j < nz - 1) d[k] = Math.min(d[k], d[k + nx + 1] + 1.414);
        if (i > 0 && j < nz - 1) d[k] = Math.min(d[k], d[k + nx - 1] + 1.414);
      }
    }
    for (let k = 0; k < N; k++) d[k] *= STEP;
    return d;
  };
  const toWater = dist(wet), toSea = dist(sea);
  const at = (x, z) => {
    const i = Math.floor((x - x0) / STEP), j = Math.floor((z - z0) / STEP);
    return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i;
  };
  return { x0, z0, nx, nz, h, m, toWater, toSea, at };
}

// độ dốc lớn nhất quanh điểm trong bán kính r (đơn vị cao / đơn vị ngang)
function roughness(x, z, r) {
  const c = heightAt(x, z);
  let worst = 0;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    worst = Math.max(worst, Math.abs(heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) - c));
  }
  return worst / r;
}

// điểm cao nhô lên so với vành xung quanh (đồi giữ thế), và hướng dốc lên lớn nhất
function hillAround(x, z, r0, r1) {
  const c = heightAt(x, z);
  let best = { rise: -Infinity, a: 0 };
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const rise = heightAt(x + Math.cos(a) * r1, z + Math.sin(a) * r1) - heightAt(x + Math.cos(a) * r0, z + Math.sin(a) * r0);
    if (rise > best.rise) best = { rise, a };
  }
  return { ...best, base: c };
}

function roadPoints() {
  return world.meta.roads.map((road, id) => road.filter((_, i) => i % 3 === 0).map((p) => [...srcToWorld(...p), id]));
}

// hướng đường gần nhất (để phố làng chạy dọc theo đường), số đường khác nhau đi qua trong bán kính r
function roadsNear(roads, x, z, r) {
  let best = null, ids = new Set();
  for (const road of roads) {
    for (let i = 0; i < road.length; i++) {
      const [px, pz, id] = road[i];
      const d = Math.hypot(px - x, pz - z);
      if (d > r) continue;
      ids.add(id);
      if (!best || d < best.d) {
        const a = road[Math.max(0, i - 1)], b = road[Math.min(road.length - 1, i + 1)];
        best = { d, x: px, z: pz, dir: Math.atan2(b[1] - a[1], b[0] - a[0]) };
      }
    }
  }
  return { nearest: best, count: ids.size };
}

export function buildPlan(sites) {
  const S = survey();
  const roads = roadPoints();
  const rnd = mulberry(91731);
  const capitals = sites.filter((s) => s.kind === 'capital');
  const nearCity = (x, z, gap) => sites.some((s) => Math.hypot(s.wx - x, s.wz - z) < (s.radius ?? 0) + gap);

  // ---- 1. chấm điểm từng ô lưới
  const cands = [];
  for (let j = 2; j < S.nz - 2; j++) for (let i = 2; i < S.nx - 2; i++) {
    const k = j * S.nx + i;
    const h = S.h[k];
    if (h < 0.7 || h > 26 || S.m.river[k] > 0.12 || S.m.road[k] > 0.25) continue;
    const x = S.x0 + (i + 0.5) * STEP + (rnd() - 0.5) * STEP * 0.6, z = S.z0 + (j + 0.5) * STEP + (rnd() - 0.5) * STEP * 0.6;
    const water = S.toWater[k], desert = S.m.desert[k], cold = S.m.cold[k];
    if (desert > 0.4 && water > 22) continue; // sa mạc: chỉ ốc đảo
    if (cold > 0.75 && h > 12) continue; // đỉnh tuyết
    if (water > 70) continue; // xa nước quá
    const rough = roughness(x, z, 7);
    if (rough > 0.22) continue;
    const flat = 1 - rough / 0.22;
    const fertile = Math.max(0.15, 1 - desert * 0.8 - cold * 0.6) * (0.75 + 0.25 * S.m.flat[k]);
    const nearWater = water < 10 ? 0.85 : 1.25 - water / 80; // sát mép nước hơi kém (lũ), vừa tầm thì tốt nhất
    const road = S.m.road[k] > 0.02 || roadsNear(roads, x, z, 26).nearest ? 1.35 : 1;
    const score = flat * fertile * nearWater * road * (0.85 + rnd() * 0.3);
    cands.push({ x, z, k, score, water, h });
  }
  cands.sort((a, b) => b.score - a.score);

  // ---- 2. chọn làng tham lam theo điểm, giữ khoảng cách; mỗi vùng một hạn ngạch theo diện tích đất ở được
  const villages = [];
  const grid = new Map();
  const key = (x, z, g) => `${Math.floor(x / g)},${Math.floor(z / g)}`;
  const tooClose = (x, z, gap) => {
    const gx = Math.floor(x / 100), gz = Math.floor(z / 100);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++)
      for (const v of grid.get(`${gx + dx},${gz + dz}`) ?? []) if (Math.hypot(v.x - x, v.z - z) < Math.max(gap, v.gap)) return true;
    return false;
  };
  const claim = (v) => {
    const kk = key(v.x, v.z, 100);
    if (!grid.has(kk)) grid.set(kk, []);
    grid.get(kk).push(v);
  };
  for (const c of cands) c.region = regionAt(c.x, c.z)?.id ?? 0;
  const land = new Map();
  for (const c of cands) land.set(c.region, (land.get(c.region) ?? 0) + 1);
  const total = [...land.values()].reduce((a, b) => a + b, 0);
  const quota = new Map([...land].map(([r, n]) => [r, Math.max(8, Math.round((MAX_VILLAGES * n) / total))]));
  const taken = new Map();
  for (const c of cands) {
    if ((taken.get(c.region) ?? 0) >= quota.get(c.region)) continue;
    if (nearCity(c.x, c.z, CITY_GAP) || tooClose(c.x, c.z, VILLAGE_GAP)) continue;
    const v = { x: c.x, z: c.z, r: 11, kind: 'village', gap: VILLAGE_GAP, score: c.score, cell: c.k };
    villages.push(v);
    claim(v);
    taken.set(c.region, (taken.get(c.region) ?? 0) + 1);
  }
  // cỡ làng theo thứ hạng trong vùng: 12% làng lớn, 30% làng vừa
  for (const r of quota.keys()) {
    const list = villages.filter((v) => (regionAt(v.x, v.z)?.id ?? 0) === r).sort((a, b) => b.score - a.score);
    list.forEach((v, i) => (v.rank = i / Math.max(1, list.length)));
  }

  // ---- 3. đặc điểm từng làng: đường, nước, đồi, vùng
  for (const v of villages) {
    const k = v.cell;
    const near = roadsNear(roads, v.x, v.z, 30);
    v.road = near.nearest; // đường gần nhất (phố chính chạy dọc theo)
    v.crossroads = roadsNear(roads, v.x, v.z, 40).count >= 2;
    v.toWater = S.toWater[k];
    v.toSea = S.toSea[k];
    v.desert = S.m.desert[k];
    v.cold = S.m.cold[k];
    v.forest = S.m.forest[k];
    v.h = S.h[k];
    v.hill = hillAround(v.x, v.z, 14, 34);
    const region = regionAt(v.x, v.z);
    v.region = region ? region.id : 0;
    v.size = v.crossroads || v.rank < 0.12 ? 'large' : v.rank < 0.42 ? 'medium' : 'small';
    v.roles = new Set();
  }

  // ---- 4. nghề chính (một nghề mỗi làng)
  for (const v of villages) {
    const warm = [3, 4, 5, 6].includes(v.region);
    let eco;
    if (v.desert > 0.35) eco = 'oasis';
    // ruộng muối cần bờ biển thấp, phẳng, ít rừng, nắng nóng
    else if (v.toSea < 20 && warm && v.hill.rise < 1.5 && v.h < 2.5 && v.forest < 0.3 && rnd() < 0.6) eco = 'salt';
    else if (v.toSea < 20) eco = 'fishing';
    // mỏ đá ở chân núi cao
    else if (v.hill.rise > 3.8 && (v.h > 5 || v.cold > 0.1)) eco = 'quarry';
    else if (v.hill.rise > 2.6 && v.cold < 0.3 && v.desert < 0.1) eco = 'terraces';
    // chăn nuôi: vùng lạnh, hoặc đồng cỏ trống không rừng ở vùng ôn đới
    else if (v.cold > 0.35 || (v.forest < 0.2 && v.h > 10) || (v.forest < 0.12 && v.desert < 0.1 && v.h > 3 && !warm && rnd() < 0.6)) eco = 'herding';
    else if (v.forest > 0.55) eco = 'forestry';
    else if (v.toWater < 30 && v.desert < 0.05 && (v.region === 4 || v.region === 5) && rnd() < 0.45) eco = 'pottery';
    else if (v.toWater < 40 && warm) {
      const r = rnd();
      eco = r < 0.62 ? 'rice' : r < 0.8 ? 'flowers' : 'orchard';
    } else eco = rnd() < 0.2 && warm ? 'flowers' : rnd() < 0.25 ? 'orchard' : 'farming';
    v.economy = eco;
    v.roles.add(eco);
  }

  // ---- 5. vai trò công cộng có hạn ngạch
  const capitalOf = (v) => capitals.find((c) => c.region === v.region);
  const distCap = (v) => {
    const c = capitalOf(v);
    return c ? Math.hypot(c.wx - v.x, c.wz - v.z) : 1e9;
  };
  const fit = {
    castle: (v) => (v.hill.rise > 2.5 && v.desert < 0.2 && distCap(v) < 520 ? v.hill.rise * 2 - distCap(v) / 260 : -1),
    temple: (v) => (v.hill.rise > 2 && v.desert < 0.2 && v.cold < 0.5 ? v.hill.rise : -1),
    shrine: (v) => (v.hill.rise > 0.8 && v.desert < 0.2 && v.cold < 0.3 ? v.hill.rise + rnd() : -1),
    garden: (v) => (v.desert < 0.2 && v.cold < 0.3 && distCap(v) < 600 ? 3 - distCap(v) / 300 + v.score : -1),
    festival: (v) => (v.size === 'large' && v.desert < 0.3 ? v.score + (v.crossroads ? 1 : 0) : -1),
    market: (v) => (v.crossroads ? 2 + v.score : v.road && v.size !== 'small' ? v.score : -1),
    banyan: (v) => ([4, 5, 6].includes(v.region) && v.road && v.desert < 0.2 ? v.score + rnd() : -1),
    ferry: (v) => (v.toWater < 16 && v.toSea > 60 && !v.crossroads ? 1 + rnd() : -1),
    onsen: (v) => (v.cold > 0.15 && v.h > 6 ? v.cold + v.h / 20 : -1),
  };
  for (const [role, rule] of Object.entries(CIVIC)) {
    const byRegion = new Map();
    const ranked = villages.map((v) => ({ v, s: fit[role](v) })).filter((e) => e.s > 0).sort((a, b) => b.s - a.s);
    const chosen = [];
    for (const { v } of ranked) {
      const n = byRegion.get(v.region) ?? 0;
      if (n >= rule.perRegion) continue;
      if (chosen.some((c) => Math.hypot(c.x - v.x, c.z - v.z) < rule.gap)) continue;
      // một làng không gánh quá hai công trình lớn
      if ([...v.roles].filter((r) => r in CIVIC).length >= 2) continue;
      if (role === 'castle' && (v.roles.has('temple') || v.roles.has('festival'))) continue;
      v.roles.add(role);
      chosen.push(v);
      byRegion.set(v.region, n + 1);
    }
  }

  // ---- 6. xóm nhỏ dọc đường giữa các làng
  const hamlets = [];
  for (const road of roads) {
    for (let i = 4; i < road.length - 4 && hamlets.length < MAX_HAMLETS; i += 5) {
      const [px, pz] = road[i];
      const a = road[i - 1], b = road[i + 1];
      const dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const side = rnd() < 0.5 ? 1 : -1;
      const x = px - Math.sin(dir) * 7 * side, z = pz + Math.cos(dir) * 7 * side;
      const h = heightAt(x, z), mk = masksAt(x, z);
      if (h < 0.7 || h > 22 || mk.river > 0.1 || mk.road > 0.25 || mk.desert > 0.35) continue;
      if (roughness(x, z, 5) > 0.2 || nearCity(x, z, 40) || tooClose(x, z, HAMLET_GAP)) continue;
      if (villages.some((v) => Math.hypot(v.x - x, v.z - z) < 60)) continue;
      const hm = { x, z, r: 6, kind: 'hamlet', gap: HAMLET_GAP, road: { x: px, z: pz, dir, d: 7 }, roles: new Set(['farming']), economy: 'farming', region: regionAt(x, z)?.id ?? 0, size: 'tiny' };
      hamlets.push(hm);
      claim(hm);
    }
  }

  // ---- 7. phế tích: chỗ từng ở được nhưng nay bỏ hoang, xa mọi làng xóm và thành phố, mỗi vùng tối đa 2
  const ruins = [];
  const ruinsBy = new Map();
  for (const c of cands) {
    if (c.score < 0.55) break;
    if ((ruinsBy.get(c.region) ?? 0) >= 2) continue;
    if (nearCity(c.x, c.z, 160) || tooClose(c.x, c.z, 140) || ruins.some((r) => Math.hypot(r.x - c.x, r.z - c.z) < 400)) continue;
    ruins.push({ x: c.x, z: c.z, r: 9, kind: 'ruin', region: c.region, roles: new Set(['ruins']) });
    ruinsBy.set(c.region, (ruinsBy.get(c.region) ?? 0) + 1);
  }

  return { villages, hamlets, ruins, survey: S };
}

// Thống kê để kiểm tra (gọi từ console: __world.settlements.plan.stats())
export function planStats(plan) {
  const count = (list, f) => list.reduce((o, v) => {
    for (const k of f(v)) o[k] = (o[k] ?? 0) + 1;
    return o;
  }, {});
  return {
    villages: plan.villages.length,
    hamlets: plan.hamlets.length,
    ruins: plan.ruins.length,
    economy: count(plan.villages, (v) => [v.economy]),
    civic: count(plan.villages, (v) => [...v.roles].filter((r) => r in CIVIC)),
    size: count(plan.villages, (v) => [v.size]),
  };
}
