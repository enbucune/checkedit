// Quy hoạch vương quốc dựa trên atlas.js: đọc vị trí hoàng thành, đại doanh, chợ, xưởng và đồng ruộng cho 8 vùng.
import { world, heightAt, masksAt, regionAt, srcToWorld } from './world.js';
import { layout } from './atlas.js';
import { ORC_REALM_RADIUS } from './orc/constants.js';

export const BEACON_GAP = 170;
export const HARBOR_REACH = 420; // kinh đô cách biển dưới mức này thì có thủy trại
export const INN_GAP = 230; // trạm dừng chân dọc đường buôn

const TAU = Math.PI * 2;

function roadsWorld() {
  return world.meta.roads.map((road) => road.map((p) => srcToWorld(...p)));
}

// Đất có dựng được không: khô, không sông, không quá dốc trong bán kính r
function buildable(x, z, r) {
  const h = heightAt(x, z);
  if (h < 0.5 || masksAt(x, z).river > 0.1) return false;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    const ph = heightAt(px, pz);
    if (ph < 0.4 || masksAt(px, pz).river > 0.15 || Math.abs(ph - h) > r * 0.14) return false;
  }
  return true;
}

// Tìm chỗ dựng gần (x, z) theo xoắn ốc
function nearestBuildable(x, z, r, maxD = 60) {
  for (let i = 0; i < 900; i++) {
    const d = Math.sqrt(i) * 2.2;
    const a = i * 2.39996;
    if (d > maxD) break;
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    if (buildable(px, pz, r) && masksAt(px, pz).road < 0.2) return { x: px, z: pz };
  }
  return null;
}

// Chỗ đường cái vượt biên giới giữa hai vương quốc
function findPasses(roads) {
  const passes = [];
  for (const road of roads) {
    let prev = null;
    for (let i = 0; i < road.length; i += 2) {
      const [x, z] = road[i];
      const reg = regionAt(x, z)?.id ?? 0;
      if (reg && prev && prev.reg && reg !== prev.reg) {
        const mx = (x + prev.x) / 2;
        const mz = (z + prev.z) / 2;
        const j = Math.min(road.length - 1, i + 2);
        const k = Math.max(0, i - 4);
        const yaw = Math.atan2(road[j][1] - road[k][1], road[j][0] - road[k][0]);
        if (!passes.some((p) => Math.hypot(p.x - mx, p.z - mz) < 60)) passes.push({ x: mx, z: mz, yaw, regions: [prev.reg, reg] });
      }
      if (reg) prev = { x, z, reg };
    }
  }
  return passes;
}

export function planKingdoms(sites) {
  const roads = roadsWorld();
  const passes = findPasses(roads);
  const kingdoms = [];

  for (const [ci, s] of sites.filter((c) => c.kind === 'capital').entries()) {
    const region = world.meta.regions.find((r) => r.id === s.region);
    const cx = s.wx;
    const cz = s.wz;
    const plan = layout(s, ci);

    // Hoàng thành / phủ chúa theo tọa độ atlas.seat
    const sx = cx + plan.seat[0];
    const sz = cz + plan.seat[1];
    const approach = plan.routes.find((p) => p.at(-1)[0] === plan.seat[0] && p.at(-1)[1] === plan.seat[1]) ?? plan.routes[0];
    const prevPt = approach?.at(-2) ?? [0, 0];
    const seatYaw = Math.atan2(prevPt[1] - plan.seat[1], prevPt[0] - plan.seat[0]);

    // Đại doanh đóng ngay tại vị trí quân sự (army) trong atlas cạnh kinh đô
    const ax = cx + plan.army[0];
    const az = cz + plan.army[1];
    const own = passes.filter((p) => p.regions.includes(s.region));
    const target = own.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))[0] ?? null;
    const campYaw = Math.atan2(-plan.army[1], -plan.army[0]);
    const camp = { x: ax, z: az, yaw: campYaw, toward: target };

    // Thủy trại: bờ biển gần nhất trong tầm HARBOR_REACH
    let harbor = null;
    for (let d = 60; d <= HARBOR_REACH && !harbor; d += 6) {
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * TAU;
        const x = cx + Math.cos(a) * d;
        const z = cz + Math.sin(a) * d;
        if (heightAt(x, z) < -0.6 && heightAt(x - Math.cos(a) * 6, z - Math.sin(a) * 6) > 0.4) {
          const land = nearestBuildable(x - Math.cos(a) * 10, z - Math.sin(a) * 10, 5, 14);
          if (land) harbor = { x: land.x, z: land.z, yaw: a };
          break;
        }
      }
    }

    // Giao thương theo atlas: chợ tại tâm [0, 0], kho hàng gần khu xưởng / bờ sông
    const wx = cx + plan.works[0];
    const wz = cz + plan.works[1];
    const fx = cx + plan.farm[0];
    const fz = cz + plan.farm[1];
    const bazaar = { x: cx, z: cz, r: 16 };
    const riverBankZ = cz + plan.bank(plan.works[0]) - 6;
    const nearRiver = masksAt(wx, riverBankZ).river > 0.2;
    const warehouses = {
      x: wx,
      z: nearRiver ? riverBankZ - 5 : wz,
      a: Math.atan2(plan.works[1], plan.works[0]),
      river: nearRiver || masksAt(wx, wz).river > 0.2,
    };

    kingdoms.push({
      region: s.region,
      name: region?.name ?? s.name,
      color: region?.color ?? '#ffffff',
      x: cx,
      z: cz,
      radius: 113,
      axis: seatYaw,
      seat: { x: sx, z: sz, yaw: seatYaw },
      citadel: { x: sx, z: sz, half: 10, yaw: seatYaw, gate: [sx + Math.cos(seatYaw) * 8, sz + Math.sin(seatYaw) * 8] },
      market: bazaar,
      garrison: camp,
      camp,
      works: { x: wx, z: wz },
      farm: { x: fx, z: fz },
      routes: plan.routes.map((path) => path.map(([px, pz]) => [cx + px, cz + pz])),
      harbor,
      trade: { bazaar, warehouses, fair: null },
    });
  }

  // Tháp lửa hiệu: dọc mọi đường cái, cách nhau BEACON_GAP, tránh trong thành
  const beacons = [];
  for (const road of roads) {
    let run = 0;
    for (let i = 1; i < road.length; i++) {
      run += Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]);
      if (run < BEACON_GAP) continue;
      const [x, z] = road[i];
      if (sites.some((s) => Math.hypot(s.wx - x, s.wz - z) < (s.kind === 'capital' ? 115 : (s.radius ?? 22)) + 20)) continue;
      if (passes.some((p) => Math.hypot(p.x - x, p.z - z) < 50) || beacons.some((b) => Math.hypot(b.x - x, b.z - z) < BEACON_GAP * 0.7)) continue;
      const j = Math.min(road.length - 1, i + 1);
      const dir = Math.atan2(road[j][1] - road[i - 1][1], road[j][0] - road[i - 1][0]);
      const nx = -Math.sin(dir);
      const nz = Math.cos(dir);
      const side = heightAt(x + nx * 8, z + nz * 8) > heightAt(x - nx * 8, z - nz * 8) ? 1 : -1;
      const site = nearestBuildable(x + nx * 8 * side, z + nz * 8 * side, 2.5, 12);
      if (!site) continue;
      beacons.push({ ...site, region: regionAt(site.x, site.z)?.id ?? 0 });
      run = 0;
    }
  }

  // Tuyến buôn: mỗi đường cái nối hai thành là một tuyến cho đoàn buôn; trạm dừng chân cách nhau INN_GAP
  const inns = [];
  const routes = roads.map((road) => {
    const ends = [road[0], road[road.length - 1]].map(([x, z]) =>
      sites.reduce((b, s) => (Math.hypot(s.wx - x, s.wz - z) < Math.hypot(b.wx - x, b.wz - z) ? s : b), sites[0]),
    );
    let run = INN_GAP / 2;
    for (let i = 1; i < road.length; i++) {
      run += Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]);
      if (run < INN_GAP) continue;
      const [x, z] = road[i];
      if (sites.some((s) => Math.hypot(s.wx - x, s.wz - z) < (s.kind === 'capital' ? 115 : (s.radius ?? 22)) + 25)) continue;
      if (beacons.some((b) => Math.hypot(b.x - x, b.z - z) < 30) || passes.some((p) => Math.hypot(p.x - x, p.z - z) < 40)) continue;
      const j = Math.min(road.length - 1, i + 1);
      const dir = Math.atan2(road[j][1] - road[i - 1][1], road[j][0] - road[i - 1][0]);
      const side = inns.length % 2 ? 1 : -1;
      const nx = -Math.sin(dir) * side;
      const nz = Math.cos(dir) * side;
      const site = nearestBuildable(x + nx * 9, z + nz * 9, 4, 14);
      if (!site) continue;
      inns.push({ ...site, yaw: Math.atan2(z - site.z, x - site.x), road: dir });
      run = 0;
    }
    return { from: ends[0].name, to: ends[1].name, points: road };
  });

  return { kingdoms, passes, beacons, trade: { routes, inns } };
}

// Giữ chỗ cho kinh đô, đại doanh, biên ải, trạm, tháp: rừng, ruộng, công trình làng không mọc đè lên
export function reserveRealm(realm, clearings) {
  for (const k of realm.kingdoms) {
    // Vùng 7 (kinh đô Orc 石州) mở rộng 1:1 vòng 31 từ nguồn chung ORC_REALM_RADIUS
    clearings.push({ x: k.x, z: k.z, r: k.region === 7 ? ORC_REALM_RADIUS : 95, kind: 'capital', noFarm: true });
    if (k.camp) clearings.push({ x: k.camp.x, z: k.camp.z, r: 22, kind: 'camp', noFarm: true });
    if (k.harbor) clearings.push({ x: k.harbor.x, z: k.harbor.z, r: 16, kind: 'harbor', noFarm: true });
  }
  for (const p of realm.passes) clearings.push({ x: p.x, z: p.z, r: 12, kind: 'pass', noFarm: true });
  for (const b of realm.beacons) clearings.push({ x: b.x, z: b.z, r: 4, kind: 'beacon', noFarm: true });
  for (const i of realm.trade.inns) clearings.push({ x: i.x, z: i.z, r: 8, kind: 'inn', noFarm: true });
}
