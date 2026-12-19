// Quy hoạch vương quốc: tính sẵn mọi vị trí của kinh đô và quân đội, các lớp dựng hình chỉ đọc dữ liệu này.
// Xem docs/vuong-quoc.md. Mọi số đo theo đơn vị thế giới (1 đơn vị = 2 km).
//
// kingdom = {
//   region, name, color, x, z,                tâm kinh đô
//   axis,                                     góc trục chính (hướng cổng chính, đo như Math.atan2(dz, dx))
//   citadel: { x, z, half, yaw, gate },       hoàng thành vuông, nửa cạnh `half`, cổng quay theo `yaw`
//   wallR, outerR, fieldR,                    bán kính tường kinh thành, mép ngoại thành, mép vành ruộng
//   gates: [{ a, x, z, road, main }],         cổng mở đúng chỗ đường đi ra; a = góc từ tâm
//   avenues: [{ a, b }],                      hai đại lộ chữ thập (đoạn thẳng [x, z] từ cổng tới cổng)
//   wards: [{ kind, a0, a1, r0, r1 }],        phường theo hình quạt: palace | nobles | market | artisans | temple | commons
//   suburbs: [[x, z], ...][],                 đường ngoại thành: điểm dọc mỗi con đường từ cổng ra outerR
//   camp: { x, z, yaw, toward },              đại doanh ngoài cổng hướng về biên giới gần nhất
//   harbor: { x, z, yaw } | null,             thủy trại (kinh đô gần biển)
// }
// passes: [{ x, z, yaw, regions: [a, b] }]    biên ải: chỗ đường cái vượt biên giới
// beacons: [{ x, z, region }]                 tháp lửa hiệu dọc đường, cách nhau BEACON_GAP
// trade: { routes: [{ from, to, points }],    tuyến đoàn buôn theo đường cái
//          inns: [{ x, z, yaw, road }] }      trạm dừng chân (quán trọ, tàu ngựa, giếng), yaw nhìn ra đường
// kingdom.trade = { bazaar: { x, z, r }, fair: { x, z, r } | null, warehouses: { x, z, a, river } }
import { world, heightAt, masksAt, regionAt, srcToWorld } from './world.js';

export const CAPITAL = { citadel: 42, wallR: 160, outerR: 290, fieldR: 400 };
export const CAMP_DIST = [320, 380]; // đại doanh cách tâm kinh đô (gần biên ải hơn thì lùi vào)
export const BEACON_GAP = 170;
export const HARBOR_REACH = 420; // kinh đô cách biển dưới mức này thì có thủy trại
export const INN_GAP = 230; // trạm dừng chân dọc đường buôn

const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function roadsWorld() {
  return world.meta.roads.map((road) => road.map((p) => srcToWorld(...p)));
}

// đất có dựng được không: khô, không sông, không quá dốc trong bán kính r
function buildable(x, z, r) {
  const h = heightAt(x, z);
  if (h < 0.5 || masksAt(x, z).river > 0.1) return false;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    const ph = heightAt(px, pz);
    if (ph < 0.4 || masksAt(px, pz).river > 0.15 || Math.abs(ph - h) > r * 0.14) return false;
  }
  return true;
}

// tìm chỗ dựng gần (x, z) theo xoắn ốc
function nearestBuildable(x, z, r, maxD = 60) {
  for (let i = 0; i < 900; i++) {
    const d = Math.sqrt(i) * 2.2, a = i * 2.39996;
    if (d > maxD) break;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (buildable(px, pz, r) && masksAt(px, pz).road < 0.2) return { x: px, z: pz };
  }
  return null;
}

// đi dọc đường từ điểm gần tâm nhất ra ngoài, trả về các điểm theo thứ tự xa dần
function outward(road, cx, cz) {
  let best = 0, bd = Infinity;
  road.forEach(([x, z], i) => {
    const d = Math.hypot(x - cx, z - cz);
    if (d < bd) [bd, best] = [d, i];
  });
  const fwd = road.slice(best), back = road.slice(0, best + 1).reverse();
  return { start: bd, legs: [fwd, back].filter((l) => l.length > 1) };
}

function pointAtRadius(leg, cx, cz, r) {
  for (let i = 1; i < leg.length; i++) {
    const d0 = Math.hypot(leg[i - 1][0] - cx, leg[i - 1][1] - cz), d1 = Math.hypot(leg[i][0] - cx, leg[i][1] - cz);
    if (d0 <= r && d1 >= r) {
      const t = (r - d0) / Math.max(1e-6, d1 - d0);
      return [leg[i - 1][0] + (leg[i][0] - leg[i - 1][0]) * t, leg[i - 1][1] + (leg[i][1] - leg[i - 1][1]) * t];
    }
  }
  return null;
}

// chỗ đường cái vượt biên giới giữa hai vương quốc
function findPasses(roads) {
  const passes = [];
  for (const road of roads) {
    let prev = null;
    for (let i = 0; i < road.length; i += 2) {
      const [x, z] = road[i];
      const reg = regionAt(x, z)?.id ?? 0;
      if (reg && prev && prev.reg && reg !== prev.reg) {
        const mx = (x + prev.x) / 2, mz = (z + prev.z) / 2;
        const j = Math.min(road.length - 1, i + 2), k = Math.max(0, i - 4);
        const yaw = Math.atan2(road[j][1] - road[k][1], road[j][0] - road[k][0]);
        if (!passes.some((p) => Math.hypot(p.x - mx, p.z - mz) < 60)) passes.push({ x: mx, z: mz, yaw, regions: [prev.reg, reg] });
      }
      if (reg) prev = { x, z, reg };
    }
  }
  return passes;
}

export function planKingdoms(sites, survey = null) {
  const roads = roadsWorld();
  const passes = findPasses(roads);
  const kingdoms = [];
  for (const s of sites.filter((c) => c.kind === 'capital')) {
    const region = world.meta.regions.find((r) => r.id === s.region);
    const cx = s.wx, cz = s.wz;
    // cổng: mỗi nhánh đường rời kinh đô cắt tường ở đâu thì mở cổng ở đó
    const gates = [];
    roads.forEach((road, ri) => {
      const { start, legs } = outward(road, cx, cz);
      if (start > CAPITAL.wallR * 0.8) return;
      for (const leg of legs) {
        const p = pointAtRadius(leg, cx, cz, CAPITAL.wallR);
        if (!p) continue;
        const a = Math.atan2(p[1] - cz, p[0] - cx);
        const far = pointAtRadius(leg, cx, cz, CAPITAL.outerR + 60);
        if (gates.some((g) => Math.abs(wrap(g.a - a)) < 0.45)) continue;
        gates.push({ a, x: p[0], z: p[1], road: ri, leg, reach: far ? 1 : 0, length: leg.length });
      }
    });
    // cổng chính: con đường dài nhất (đường buôn chính)
    gates.sort((a, b) => b.length - a.length);
    if (!gates.length) gates.push({ a: 0, x: cx + CAPITAL.wallR, z: cz, road: -1, leg: null, length: 0 });
    gates[0].main = true;
    // kinh thành vuông vức: đủ bốn hướng, thiếu hướng nào thêm cổng phụ ở hướng đó
    for (let q = 1; q < 4; q++) {
      const a = gates[0].a + (q * Math.PI) / 2;
      if (!gates.some((g) => Math.abs(wrap(g.a - a)) < 0.6)) gates.push({ a, x: cx + Math.cos(a) * CAPITAL.wallR, z: cz + Math.sin(a) * CAPITAL.wallR, road: -1, leg: null, length: 0 });
    }
    const axis = gates[0].a;
    s.base = axis; // shader địa hình vẽ ô phố theo trục này (terrain.setCities)
    const ux = Math.cos(axis), uz = Math.sin(axis);
    const W = CAPITAL.wallR;
    const avenues = [
      { a: [cx - ux * W, cz - uz * W], b: [cx + ux * W, cz + uz * W] },
      { a: [cx + uz * W, cz - ux * W], b: [cx - uz * W, cz + ux * W] },
    ];
    // phường theo hình quạt quanh trục; góc đo tương đối so với trục chính
    const q = (k) => axis + (k * Math.PI) / 2;
    const wards = [
      { kind: 'palace', a0: 0, a1: TAU, r0: 0, r1: CAPITAL.citadel * 1.45 },
      { kind: 'nobles', a0: q(1), a1: q(3), r0: CAPITAL.citadel * 1.45, r1: W * 0.55 }, // nửa sau hoàng thành
      { kind: 'market', a0: q(-1), a1: q(0), r0: CAPITAL.citadel * 1.45, r1: W }, // góc bên phải cổng chính
      { kind: 'artisans', a0: q(0), a1: q(1), r0: W * 0.55, r1: W }, // góc bên trái cổng chính: thợ thủ công
      { kind: 'temple', a0: q(1.5), a1: q(2.5), r0: W * 0.55, r1: W }, // phía sau, đối diện cổng chính
      { kind: 'commons', a0: q(1), a1: q(1.5), r0: W * 0.55, r1: W },
      { kind: 'commons', a0: q(2.5), a1: q(3), r0: W * 0.55, r1: W },
      { kind: 'commons', a0: q(0), a1: q(1), r0: CAPITAL.citadel * 1.45, r1: W * 0.55 },
    ];
    // ngoại thành: điểm dọc các con đường từ cổng ra mép ngoại thành
    const suburbs = gates.filter((g) => g.leg).map((g) => {
      const pts = [];
      for (let r = W + 4; r <= CAPITAL.outerR; r += 4) {
        const p = pointAtRadius(g.leg, cx, cz, r);
        if (p) pts.push(p);
      }
      return pts;
    });
    // đại doanh: ra cổng gần hướng biên ải gần nhất, cách tâm CAMP_DIST, cạnh đường
    const own = passes.filter((p) => p.regions.includes(s.region));
    const target = own.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))[0];
    const toward = target ? Math.atan2(target.z - cz, target.x - cx) : axis + Math.PI;
    const gate = gates.reduce((b, g) => (Math.abs(wrap(g.a - toward)) < Math.abs(wrap(b.a - toward)) ? g : b), gates[0]);
    let camp = null;
    // không vượt quá biên ải: đại doanh nằm giữa kinh đô và cửa ải
    const passD = target ? Math.hypot(target.x - cx, target.z - cz) : Infinity;
    const campDs = [CAMP_DIST[0], (CAMP_DIST[0] + CAMP_DIST[1]) / 2, CAMP_DIST[1]].map((d) => Math.max(CAPITAL.outerR + 25, Math.min(d, passD - 90)));
    for (const d of campDs) {
      const on = gate.leg ? pointAtRadius(gate.leg, cx, cz, d) : [cx + Math.cos(gate.a) * d, cz + Math.sin(gate.a) * d];
      if (!on) continue;
      for (const side of [1, -1]) {
        const a = gate.a + (side * Math.PI) / 2;
        const site = nearestBuildable(on[0] + Math.cos(a) * 34, on[1] + Math.sin(a) * 34, 22, 50);
        if (site) {
          camp = { ...site, yaw: Math.atan2(on[1] - site.z, on[0] - site.x), toward: target ?? null };
          break;
        }
      }
      if (camp) break;
    }
    // thủy trại: bờ biển gần nhất trong tầm
    let harbor = null;
    for (let d = CAPITAL.outerR; d <= HARBOR_REACH && !harbor; d += 6) {
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * TAU, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        if (heightAt(x, z) < -0.6 && heightAt(x - Math.cos(a) * 6, z - Math.sin(a) * 6) > 0.4) {
          const land = nearestBuildable(x - Math.cos(a) * 10, z - Math.sin(a) * 10, 5, 14);
          if (land) harbor = { x: land.x, z: land.z, yaw: a };
          break;
        }
      }
    }
    // giao thương trong kinh đô: chợ lớn giữa phường chợ, hội chợ ngoài cổng chính, khu kho ven sông hoặc cạnh cổng
    const mid = axis - Math.PI / 4;
    // chợ lớn giữa phường chợ; tâm rơi xuống sông thì dời tới chỗ đất khô gần nhất trong phường
    const br = W * 0.16;
    let bazaar = { x: cx + Math.cos(mid) * W * 0.55, z: cz + Math.sin(mid) * W * 0.55, r: br };
    if (!buildable(bazaar.x, bazaar.z, br * 0.5)) {
      let best = null;
      for (let i = 0; i < 400 && !best; i++) {
        const t = Math.sqrt(i) * 3, a = i * 2.39996;
        const x = bazaar.x + Math.cos(a) * t, z = bazaar.z + Math.sin(a) * t;
        const d = Math.hypot(x - cx, z - cz), ang = wrap(Math.atan2(z - cz, x - cx) - axis);
        if (d < CAPITAL.citadel * 1.6 + br || d > W - br - 4 || ang > 0.05 || ang < -Math.PI / 2 - 0.05) continue; // ở lại trong phường chợ
        if (buildable(x, z, br * 0.5)) best = { x, z, r: br };
      }
      if (best) bazaar = best;
    }
    const mainLeg = gates[0].leg;
    const fairOn = mainLeg ? pointAtRadius(mainLeg, cx, cz, W + 34) : [cx + ux * (W + 34), cz + uz * (W + 34)];
    const fair = fairOn ? nearestBuildable(fairOn[0] - uz * 26, fairOn[1] + ux * 26, 16, 40) : null;
    let warehouses = null;
    for (let r = W * 0.6; r <= W && !warehouses; r += 4) {
      for (let k2 = 0; k2 < 24; k2++) {
        const a = (k2 / 24) * TAU, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (masksAt(x, z).river > 0.3) {
          warehouses = { x: cx + Math.cos(a) * (r - 14), z: cz + Math.sin(a) * (r - 14), a, river: true };
          break;
        }
      }
    }
    if (!warehouses) warehouses = { x: cx + Math.cos(axis - 0.35) * W * 0.82, z: cz + Math.sin(axis - 0.35) * W * 0.82, a: axis - 0.35, river: false };
    kingdoms.push({
      region: s.region, name: region?.name ?? s.name, color: region?.color ?? '#ffffff', x: cx, z: cz, axis,
      citadel: { x: cx, z: cz, half: CAPITAL.citadel, yaw: axis, gate: [cx + ux * CAPITAL.citadel, cz + uz * CAPITAL.citadel] },
      wallR: W, outerR: CAPITAL.outerR, fieldR: CAPITAL.fieldR,
      gates: gates.map(({ a, x, z, road, main }) => ({ a, x, z, road, main: !!main })),
      avenues, wards, suburbs, camp, harbor,
      trade: { bazaar, fair: fair ? { ...fair, r: 16 } : null, warehouses },
    });
  }
  // tháp lửa hiệu: dọc mọi đường cái, cách nhau BEACON_GAP, tránh trong thành, đặt lệch lên bên cao hơn
  const beacons = [];
  for (const road of roads) {
    let run = 0;
    for (let i = 1; i < road.length; i++) {
      run += Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]);
      if (run < BEACON_GAP) continue;
      const [x, z] = road[i];
      if (sites.some((s) => Math.hypot(s.wx - x, s.wz - z) < (s.kind === 'capital' ? CAPITAL.outerR : (s.radius ?? 22)) + 25)) continue;
      if (passes.some((p) => Math.hypot(p.x - x, p.z - z) < 50) || beacons.some((b) => Math.hypot(b.x - x, b.z - z) < BEACON_GAP * 0.7)) continue;
      const j = Math.min(road.length - 1, i + 1);
      const dir = Math.atan2(road[j][1] - road[i - 1][1], road[j][0] - road[i - 1][0]);
      const nx = -Math.sin(dir), nz = Math.cos(dir);
      const side = heightAt(x + nx * 8, z + nz * 8) > heightAt(x - nx * 8, z - nz * 8) ? 1 : -1;
      const site = nearestBuildable(x + nx * 8 * side, z + nz * 8 * side, 2.5, 12);
      if (!site) continue;
      beacons.push({ ...site, region: regionAt(site.x, site.z)?.id ?? 0 });
      run = 0;
    }
  }
  // tuyến buôn: mỗi đường cái nối hai thành là một tuyến cho đoàn buôn; trạm dừng chân cách nhau INN_GAP
  const inns = [];
  const routes = roads.map((road) => {
    const ends = [road[0], road[road.length - 1]].map(([x, z]) => sites.reduce((b, s) => (Math.hypot(s.wx - x, s.wz - z) < Math.hypot(b.wx - x, b.wz - z) ? s : b), sites[0]));
    let run = INN_GAP / 2;
    for (let i = 1; i < road.length; i++) {
      run += Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]);
      if (run < INN_GAP) continue;
      const [x, z] = road[i];
      if (sites.some((s) => Math.hypot(s.wx - x, s.wz - z) < (s.kind === 'capital' ? CAPITAL.outerR : (s.radius ?? 22)) + 30)) continue;
      if (beacons.some((b) => Math.hypot(b.x - x, b.z - z) < 30) || passes.some((p) => Math.hypot(p.x - x, p.z - z) < 40)) continue;
      const j = Math.min(road.length - 1, i + 1);
      const dir = Math.atan2(road[j][1] - road[i - 1][1], road[j][0] - road[i - 1][0]);
      const side = inns.length % 2 ? 1 : -1, nx = -Math.sin(dir) * side, nz = Math.cos(dir) * side;
      const site = nearestBuildable(x + nx * 9, z + nz * 9, 4, 14);
      if (!site) continue;
      inns.push({ ...site, yaw: Math.atan2(z - site.z, x - site.x), road: dir });
      run = 0;
    }
    return { from: ends[0].name, to: ends[1].name, points: road };
  });
  return { kingdoms, passes, beacons, trade: { routes, inns } };
}

// phường của điểm (x, z) trong kinh đô k, hoặc null nếu ngoài tường
export function wardAt(k, x, z) {
  const d = Math.hypot(x - k.x, z - k.z);
  if (d > k.wallR) return null;
  const a = Math.atan2(z - k.z, x - k.x);
  for (const w of k.wards) {
    if (d < w.r0 || d > w.r1) continue;
    if (w.a1 - w.a0 >= TAU - 1e-6) return w.kind;
    const t = ((a - w.a0) % TAU + TAU) % TAU;
    if (t <= ((w.a1 - w.a0) % TAU + TAU) % TAU) return w.kind;
  }
  return 'commons';
}

// giữ chỗ cho kinh đô, đại doanh, biên ải, trạm, tháp: rừng, ruộng, công trình làng không mọc đè lên
export function reserveRealm(realm, clearings) {
  for (const k of realm.kingdoms) {
    clearings.push({ x: k.x, z: k.z, r: k.wallR + 6, kind: 'capital', noFarm: true });
    if (k.camp) clearings.push({ x: k.camp.x, z: k.camp.z, r: 40, kind: 'camp', noFarm: true });
    if (k.harbor) clearings.push({ x: k.harbor.x, z: k.harbor.z, r: 16, kind: 'harbor', noFarm: true });
    if (k.trade.fair) clearings.push({ x: k.trade.fair.x, z: k.trade.fair.z, r: k.trade.fair.r + 4, kind: 'fair', noFarm: true });
  }
  for (const p of realm.passes) clearings.push({ x: p.x, z: p.z, r: 12, kind: 'pass', noFarm: true });
  for (const b of realm.beacons) clearings.push({ x: b.x, z: b.z, r: 4, kind: 'beacon', noFarm: true });
  for (const i of realm.trade.inns) clearings.push({ x: i.x, z: i.z, r: 8, kind: 'inn', noFarm: true });
}
