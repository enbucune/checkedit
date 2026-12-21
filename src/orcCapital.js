// Kinh đô Orc 石州 (vùng 7 石原): bộ điều phối ghép các khu trong src/orc/.
// Tìm tâm kinh đô, dựng đồ thị mạng đường có thứ bậc (chính / nhánh / ngõ chợ / cầu),
// tạo ctx dùng chung, gọi lần lượt các khu, dựng InstancedMesh, dải đường bám địa hình và phần động.
// Tọa độ cục bộ tính từ tâm kinh đô, -z là hướng bắc, +x là hướng đông.
import { createArenaProps } from './orc/arenaProps.js';
import * as THREE from 'three';
import { carvedSpaces } from './controls.js';
import { heightAt, masksAt, world, srcToWorld } from './world.js';
import { layout, distance } from './atlas.js';
import { instancedMaterial, merge, part } from './models.js';
import { critterAvoid } from './critters.js';
import { VIEW_DIST, ANIM_DIST, ORC_SCALE, ORC_LAYOUT, ORC_K, ORC_COMPACT, yawOf, orcRiverX } from './orc/common.js';
import * as fortress from './orc/fortress.js';
import { floorAt } from './orc/courtPlan.js';
import { addCourtLights } from './orc/courtLights.js';
import { attachGate } from './orc/gate.js';
import * as barracks from './orc/barracks.js';
import * as arena from './orc/arena.js';
import * as market from './orc/market.js';
import * as east from './orc/east.js';
import * as forge from './orc/forge.js';
import * as farms from './orc/farms.js';
import * as backdrop from './orc/backdrop.js';
import * as outerWards from './orc/outerWards.js';

const ZONES = [fortress, barracks, arena, market, east, forge, farms, backdrop, outerWards];

// Gộp toàn bộ mẫu hình học từ các khu trong src/orc/
export function orcModels() {
  const out = {};
  for (const mod of ZONES) Object.assign(out, mod.models());
  return out;
}

// Tìm thành phố vùng 7 là kinh đô và quy hoạch atlas của nó
function orcSite() {
  const cities = world.meta?.cities ?? [];
  for (let i = 0; i < cities.length; i++) {
    const c = cities[i];
    if (c.region !== 7) continue;
    const L = layout(c, i);
    if (!L.cap) continue;
    const [cx, cz] = srcToWorld(c.x, c.y);
    return { c, i, L, cx, cz };
  }
  return null;
}

// Dựng mạng đường hình BÔNG HOA theo ảnh chụp từ trên cao (anh-tren-cao.webp):
// - Trung tâm: đấu trường (0, -40) có đường vòng bao quanh.
// - 5 khu đại sảnh tròn xung quanh, mỗi khu có đường vòng riêng tiếp xúc/nối nhau.
// - 2 khu tròn phía nam: sảnh chợ lớn (-40, 15) và sảnh yến đỏ (55, 35).
// - Đại lộ chính (rộng 6.2): cầu gỗ có mái (z=95) → giữa chợ → cổng nam đấu trường.
// - Đường nhánh nối đại doanh (cổng ĐN), pháo đài (qua cầu nhỏ z=-18), vòng đá, suối nóng, kho tròn, ruộng, khu rèn.
function buildRoadGraph(riverMid) {
  const rv95 = riverMid(95);
  const brX = rv95.mid ?? orcRiverX(95);
  const brHalf = Math.max(11, Math.ceil(((rv95.half ?? 7) + 4) / 4) * 4);
  const rvSm = riverMid(-18);
  const smX = rvSm.mid ?? orcRiverX(-18);
  const smHalf = Math.max(8, (rvSm.half ?? 5.5) + 3);

  const rings = [
    // Vòng bao ngoài đấu trường: bầu dục 48×40 m (1:1 thực tế → / ORC_COMPACT) để tuyệt đối không cắt qua khán đài 43×35 m
    { id: 'arena', cx: 0, cz: -40, rx: 48 / ORC_COMPACT, rz: 40 / ORC_COMPACT, width: 3.8, kind: 'branch', segs: 24 },
    { id: 'ringN', cx: -42, cz: -138, r: 21, width: 2.8, kind: 'lane', segs: 12 },
    { id: 'ringNW', cx: -75, cz: -90, r: 21, width: 2.8, kind: 'lane', segs: 12 },
    { id: 'ringNE', cx: 70, cz: -95, r: 21, width: 2.8, kind: 'lane', segs: 12 },
    { id: 'ringW', cx: -96, cz: -25, r: 21, width: 2.8, kind: 'lane', segs: 12 },
    { id: 'ringE', cx: 94, cz: -30, r: 21, width: 2.8, kind: 'lane', segs: 12 },
    { id: 'ringMarketHall', cx: -46, cz: 34, r: 18, width: 2.8, kind: 'lane', segs: 12 },
    { id: 'ringFeast', cx: 55, cz: 35, r: 20, width: 3.0, kind: 'branch', segs: 12 },
  ];

  const nodes = {
    plaza: [0, 38],
    avenueMid: [16, 62],
    // Cổng vào 180° nằm ngay mép nam bầu dục đấu trường (dùng ORC_COMPACT từ constants.js)
    arenaGate: [0, -40 + 35 / ORC_COMPACT],
    bridgeWest: [brX - brHalf, 95],
    bridgeEast: [brX + brHalf, 95],
    farms: [72, 102],
    fields: [108, 128],
    pasture: [158, 86],
    barracksGate: [-110, -52],
    smallBridgeW: [smX - smHalf, -18],
    smallBridgeE: [smX + smHalf, -18],
    fortressFoot: [128, -72],
    stones: [148, 15],
    springs: [154, 52],
    marketWest: [-125, 32],
    marketSouth: [-58, 62],
    forgeYard: [-105, 108],
  };

  const edges = [
    // Đại lộ chính (main, rộng 6.2) từ cầu gỗ có mái qua chợ tới cổng nam đấu trường
    { a: 'bridgeWest', b: 'avenueMid', width: 6.2, kind: 'main' },
    { a: 'avenueMid', b: 'plaza', width: 6.2, kind: 'main' },
    { a: 'plaza', b: 'arenaGate', width: 6.2, kind: 'main' },
    { a: 'bridgeWest', b: 'bridgeEast', width: 5.4, kind: 'bridge' },

    // Đường nối cầu gỗ bờ đông → kho tròn → ruộng → đồng cỏ
    { a: 'bridgeEast', b: 'farms', width: 4.0, kind: 'branch' },
    { a: 'farms', b: 'fields', width: 3.6, kind: 'branch' },
    { a: 'farms', b: 'pasture', width: 3.4, kind: 'branch' },

    // Đường nhánh từ chợ & đại lộ sang các khu trọng điểm
    { a: 'plaza', b: 'ringMarketHall_0', width: 3.6, kind: 'branch' },
    { a: 'avenueMid', b: 'ringFeast_6', width: 3.8, kind: 'branch' },
    { a: 'plaza', b: 'marketSouth', width: 3.2, kind: 'branch' },
    { a: 'marketSouth', b: 'forgeYard', width: 3.8, kind: 'branch' },
    { a: 'marketSouth', b: 'marketWest', width: 2.8, kind: 'lane' },
    { a: 'marketWest', b: 'barracksGate', width: 3.2, kind: 'branch' },
    { a: 'barracksGate', b: 'ringW_6', width: 3.8, kind: 'branch' },
    { a: 'barracksGate', b: 'ringNW_5', width: 3.4, kind: 'branch' },

    // Cầu nhỏ qua sông nối cụm sảnh đông với chân cầu thang pháo đài, vòng đá và suối nóng
    { a: 'ringE_0', b: 'smallBridgeW', width: 3.6, kind: 'branch' },
    { a: 'smallBridgeW', b: 'smallBridgeE', width: 3.6, kind: 'bridge' },
    { a: 'smallBridgeE', b: 'fortressFoot', width: 3.8, kind: 'branch' },
    { a: 'smallBridgeE', b: 'stones', width: 3.6, kind: 'branch' },
    { a: 'stones', b: 'springs', width: 3.4, kind: 'branch' },
    { a: 'springs', b: 'pasture', width: 3.2, kind: 'lane' },

    // Các đoạn ngắn nối 5 vòng đại sảnh thành mạng bông hoa quanh đấu trường (dùng vòng bầu dục 24 đoạn)
    { a: 'arena_18', b: 'ringN_3', width: 3.2, kind: 'branch' },
    { a: 'arena_15', b: 'ringNW_2', width: 3.0, kind: 'branch' },
    { a: 'arena_21', b: 'ringNE_5', width: 3.0, kind: 'branch' },
    { a: 'arena_12', b: 'ringW_0', width: 3.0, kind: 'branch' },
    { a: 'arena_0', b: 'ringE_6', width: 3.0, kind: 'branch' },
    { a: 'ringW_9', b: 'ringNW_3', width: 2.6, kind: 'lane' },
    { a: 'ringNW_0', b: 'ringN_6', width: 2.6, kind: 'lane' },
    { a: 'ringN_0', b: 'ringNE_6', width: 2.6, kind: 'lane' },
    { a: 'ringNE_3', b: 'ringE_9', width: 2.6, kind: 'lane' },
    { a: 'ringE_3', b: 'ringFeast_9', width: 2.8, kind: 'branch' },
    { a: 'ringW_3', b: 'ringMarketHall_9', width: 2.6, kind: 'lane' },
    { a: 'ringW_6', b: 'marketWest', width: 2.6, kind: 'lane' },
    { a: 'ringMarketHall_6', b: 'marketWest', width: 2.6, kind: 'lane' },
    { a: 'ringMarketHall_3', b: 'marketSouth', width: 2.6, kind: 'lane' },
    // Đường vòng bắc nối mượt qua đỉnh 3 vòng bắc (thay đường thẳng ngang mép trên)
    { a: 'ringNW_9', b: 'ringN_9', width: 2.8, kind: 'lane' },
    { a: 'ringN_9', b: 'ringNE_9', width: 2.8, kind: 'lane' },
  ];

  // Sinh các nút và cạnh cho 8 đường vòng tròn / bầu dục
  for (const ring of rings) {
    const rx = ring.rx ?? ring.r;
    const rz = ring.rz ?? ring.r;
    for (let i = 0; i < ring.segs; i++) {
      const a = (i / ring.segs) * Math.PI * 2;
      nodes[`${ring.id}_${i}`] = [ring.cx + Math.cos(a) * rx, ring.cz + Math.sin(a) * rz];
    }
    for (let i = 0; i < ring.segs; i++) {
      edges.push({
        a: `${ring.id}_${i}`,
        b: `${ring.id}_${(i + 1) % ring.segs}`,
        width: ring.width,
        kind: ring.kind,
      });
    }
  }
  // Nối cổng nam đấu trường (180°) ra đại lộ (không chạy xuyên qua khán đài)
  edges.push({ a: 'arenaGate', b: 'arena_6', width: 5.0, kind: 'main' });

  // Chặn mọi cạnh đường vô tình cắt vào bầu dục đấu trường 86×70 + 2m (trừ đúng cạnh nối cổng 180°)
  const safeEdges = edges.filter((e) => {
    if ((e.a === 'arenaGate' && e.b === 'arena_6') || (e.a === 'plaza' && e.b === 'arenaGate')) return true;
    const pA = nodes[e.a], pB = nodes[e.b];
    if (!pA || !pB) return false;
    for (let s = 1; s <= 7; s++) {
      const t = s / 8;
      const dx = (pA[0] + (pB[0] - pA[0]) * t) * ORC_COMPACT;
      const dz = (pA[1] + (pB[1] - pA[1]) * t + 40) * ORC_COMPACT;
      if ((dx / 45) ** 2 + (dz / 37) ** 2 < 1) return false;
    }
    return true;
  });

  const main = ['bridgeEast', 'bridgeWest', 'avenueMid', 'plaza', 'arenaGate'].map((id) => nodes[id]);
  const routes = [
    main,
    ['plaza', 'arenaGate', 'arena_0', 'ringE_6', 'ringE_0', 'smallBridgeW', 'smallBridgeE', 'fortressFoot'].map((id) => nodes[id]),
    ['plaza', 'ringMarketHall_0', 'ringMarketHall_3', 'marketSouth', 'marketWest', 'barracksGate'].map((id) => nodes[id]),
    ['plaza', 'marketSouth', 'forgeYard'].map((id) => nodes[id]),
    ['avenueMid', 'ringFeast_6', 'ringFeast_9', 'ringE_3', 'ringE_0', 'smallBridgeW', 'smallBridgeE', 'stones', 'springs'].map((id) => nodes[id]),
  ];

  return {
    nodes,
    edges: safeEdges,
    rings,
    main,
    routes,
    plaza: { center: [0, 38], radius: 10 },
    bridge: { x: brX, z: 95, half: brHalf },
    smallBridge: { x: smX, z: -18, half: smHalf },
  };
}

/** Bố trí thuần (không tạo mesh) để kiểm thử: trả về danh sách vật tĩnh, vùng, đồ thị đường và phần động. */
export function layoutOrcCapital(realm) {
  const site = orcSite();
  if (!site) return null;
  const { cx, cz } = site;
  const statics = [];
  const zones = {};
  const blocked = [];
  const smokes = [];
  const steams = [];
  const extras = {};

  const S = ORC_SCALE;   // 0.75 — tỉ lệ vật & bố cục (orc ≈ 0.6 cây, người = 1/3 cây)
  const L = ORC_LAYOUT;  // 0.75 = ORC_SCALE (K = 1, không giãn bố cục)
  const C = ORC_COMPACT; // nguồn chung src/orc/constants.js (= 1.0 ở vòng 31, không nén chen chúc nữa)
  const K = ORC_K;       // 1
  const base = heightAt(cx, cz);
  const H = (x, z) => base + (heightAt(cx + x * L * C, cz + z * L * C) - base) / S;
  const worldH = (wx, wz) => base + (heightAt(cx + (wx - cx) * L * C, cz + (wz - cz) * L * C) - base) / S;
  const dry = (x, z) => heightAt(cx + x * L * C, cz + z * L * C) > 0.45 && masksAt(cx + x * L * C, cz + z * L * C).river < 0.12;
  // Tìm tâm x và nửa bề rộng nhánh sông tại độ sâu z (nếu mask sông trống trong test phẳng thì trả về ORC_RIVER)
  const riverMid = (z) => {
    const guess = orcRiverX(z);
    let a = null, b = null;
    for (let x = guess - 20; x <= guess + 20; x += 0.5) {
      const wet = !dry(x, z);
      if (wet && a === null) a = x;
      if (wet) b = x;
      else if (a !== null && x - b > 3) break;
    }
    return a === null ? { mid: guess, half: 6 } : { mid: (a + b) / 2, half: (b - a) / 2 };
  };

  const roadGraph = buildRoadGraph(riverMid);
  const { nodes, edges, routes, plaza } = roadGraph;

  // Khoảng cách rảnh tới mép ngoài đoạn đường gần nhất (âm nếu nằm trên đường)
  const roadGap = (x, z) => {
    let d = Math.hypot(x - plaza.center[0], z - plaza.center[1]) - plaza.radius;
    for (const e of edges) {
      if (e.kind === 'bridge') continue;
      d = Math.min(d, distance(x, z, nodes[e.a], nodes[e.b]) - e.width * 0.5);
    }
    return d;
  };
  const free = (x, z, r) => blocked.every((b) => Math.hypot(x - b.x, z - b.z) > r + b.r);
  const ok = (x, z, r, road = true) => dry(x, z) && free(x, z, r) && (!road || roadGap(x, z) > r);
  const spot = (x, z, r, reach = 22, road = true) => {
    for (let k = 0; k < 400; k++) {
      const a = k * 2.399, d = Math.sqrt(k) * (reach / 20);
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (ok(px, pz, r, road)) return [px, pz];
    }
    return null;
  };
  const foot = (x, z, r) => Math.min(H(x, z), H(x + r * 0.7, z), H(x - r * 0.7, z), H(x, z + r * 0.7), H(x, z - r * 0.7));
  const put = (type, x, z, yaw = 0, s = 1, color = 0xffffff, y = null) => {
    const sc = Array.isArray(s) ? s : [s, s, s];
    statics.push({ type, x: cx + x * C, z: cz + z * C, y: y ?? foot(x, z, 1.2 * sc[0]) - 0.08, yaw, s: sc, color });
  };
  const reserve = (x, z, r, zone) => {
    blocked.push({ x, z, r });
    if (zone) (zones[zone] ||= []).push([x, z]);
  };
  const face = (x, z, tx, tz) => yawOf(tx - x, tz - z);
  const rnd = (() => {
    let s = 7177;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  })();

  const ctx = {
    cx, cz, realm, H, worldH, dry, free, ok, spot, foot, put, reserve, face, rnd, roadGap,
    riverMid, riverX: orcRiverX, roads: roadGraph, roadGraph, routes, smokes, steams, zones, extras,
  };

  // Gọi lần lượt từng khu, gom các đối tượng động trả về
  const dynamics = [];
  for (const mod of ZONES) {
    const res = mod.place(ctx);
    if (!res) continue;
    if (Array.isArray(res)) dynamics.push(...res);
    else dynamics.push(res);
  }

  // Xoá sạch mọi vật lọt vào bầu dục ngoài đấu trường 86×70 + vành 6 m (49×41) hoặc quảng trường trước cổng nam (bán kính 14)
  // (giữ lại các mẫu riêng của đấu trường vòng 26: cổng hầm, ngà, đuốc, cờ, tháp canh)
  const arenaOwn = new Set(['arena', 'orcTunnelGate', 'orcTunnelGateOpen', 'orcTusk', 'orcBrazier', 'orcBanner', 'orcWatchtower', 'orcIronGate', 'orcRoyalBox', 'orcBullSkull', 'orcKing', 'orcAwning', 'orcArcadeBay', 'orcMainGate', 'orcCage', 'orcWarg', 'orcBoar', 'orcGladiator', 'orcGladiatorArm', 'orcGuard', 'orcPitDecor']);
  const arenaCx = cx;
  const arenaCz = cz + (-40) * C;
  const gateCz = arenaCz + 35; // cổng vào 180° ở mép nam đấu trường
  for (let i = statics.length - 1; i >= 0; i--) {
    const s = statics[i];
    if (arenaOwn.has(s.type)) continue;
    const dx = s.x - arenaCx;
    const dz = s.z - arenaCz;
    const inRing = (dx / 49) ** 2 + (dz / 41) ** 2 < 1;
    const inPlaza = Math.hypot(s.x - arenaCx, s.z - gateCz) < 14;
    if (inRing || inPlaza) statics.splice(i, 1);
  }

  // Thu gọn tọa độ smokes / steams / cliffRocks theo C (đồng bộ với put)
  const scaleList = (arr) => arr.map((p) => ({ ...p, x: cx + (p.x - cx) * C, z: cz + (p.z - cz) * C }));

  return {
    center: [cx, cz],
    base,
    scale: S,
    layoutScale: L,
    compact: C,
    k: K,
    statics,
    zones,
    smokes: scaleList(smokes),
    steams: scaleList(steams),
    roadGraph,
    cliffRocks: scaleList(extras.cliffRocks ?? []),
    railPts: extras.railPts ?? [],
    caravanPath: extras.caravanPath ?? [],
    wheel: extras.wheel ?? null,
    arenaSpectators: extras.arenaSpectators ?? [],
    arenaSeatStats: extras.arenaSeatStats ?? null,
    arenaLiving: extras.arenaLiving ?? null,
    dynamics,
  };
}

// Dựng dải đường đất nện bám địa hình (có viền sẫm hai bên) + quảng trường trung tâm trống
function buildRoadMesh(plan) {
  const [cx, cz] = plan.center;
  const S = plan.scale ?? ORC_SCALE;
  const L = plan.layoutScale ?? ORC_LAYOUT;
  const C = plan.compact ?? ORC_COMPACT;
  const base = plan.base ?? heightAt(cx, cz);
  const designH = (lx, lz) => base + (heightAt(cx + lx * L * C, cz + lz * L * C) - base) / S;
  const { nodes, edges, plaza } = plan.roadGraph;
  const parts = [];
  const makeStrip = (a, b, w, yOff, col) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(2, Math.ceil(len / 4));
    const nx = -(b[1] - a[1]) / (len || 1);
    const nz = (b[0] - a[0]) / (len || 1);
    const verts = [];
    const indices = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      const lx = x - nx * (w * 0.5) / C, lz = z - nz * (w * 0.5) / C;
      const rx = x + nx * (w * 0.5) / C, rz = z + nz * (w * 0.5) / C;
      const ly = designH(lx, lz) + yOff;
      const ry = designH(rx, rz) + yOff;
      verts.push(cx + x * C - nx * (w * 0.5), ly, cz + z * C - nz * (w * 0.5), cx + x * C + nx * (w * 0.5), ry, cz + z * C + nz * (w * 0.5));
      if (i > 0) {
        const k = i * 2;
        indices.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const colors = new Float32Array(verts.length);
    const c = new THREE.Color(col);
    for (let i = 0; i < verts.length; i += 3) {
      colors[i] = c.r;
      colors[i + 1] = c.g;
      colors[i + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  };

  for (const e of edges) {
    if (e.kind === 'bridge') continue;
    const a = nodes[e.a], b = nodes[e.b];
    // Viền đá thấp màu xám nâu nhạt hai bên mép đường
    parts.push(makeStrip(a, b, e.width + 0.65, 0.13, 0x8e806f));
    // Lòng đường đất nện / lát đá màu be sáng theo cấp (như anh-tren-cao.webp)
    const roadCol = e.kind === 'main' ? 0xe6d4b5 : e.kind === 'branch' ? 0xdcc7a4 : 0xd2bc98;
    parts.push(makeStrip(a, b, e.width, 0.22, roadCol));
  }

  // Quảng trường chợ trung tâm + nền sân lát đá nhạt bên trong 8 vòng tròn (xóa cảm giác cỏ trống trong vòng)
  const disc = (cx0, cz0, r, yOff, col, segs = 24) => {
    const geo = new THREE.CircleGeometry(r, segs).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i), dz = pos.getZ(i);
      pos.setXYZ(i, cx + cx0 * C + dx, designH(cx0 + dx / C, cz0 + dz / C) + yOff, cz + cz0 * C + dz);
    }
    geo.computeVertexNormals();
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color(col);
    for (let i = 0; i < pos.count; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  };
  // Nền đất/đá xám đen cho khu công nghiệp lò rèn tây nam (x -160…+22, z +74…+148)
  const rectPad = (x0, x1, z0, z1, yOff, col) => {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 12, 8).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i) + mx;
      const lz = pos.getZ(i) + mz;
      pos.setXYZ(i, cx + lx, heightAt(cx + lx, cz + lz) + yOff, cz + lz);
    }
    geo.computeVertexNormals();
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color(col);
    for (let i = 0; i < pos.count; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  };

  // Nền lát đất be ấm phủ toàn lõi cụm vòng tròn (giữa các vòng và dưới nam đấu trường)
  // (bỏ: tấm nền phủ lưới thưa bị địa hình xuyên qua và ra màu đen — nền phải tô qua mask địa hình)
  // Nền đá xám sẫm cho bãi chợ phía tây đại lộ
  // Nền tro/đá xám không cỏ cho khu mỏ – luyện – rèn tây nam

  // Quảng trường chợ trung tâm + nền sân lát đá nhạt bên trong 8 vòng tròn
  parts.push(disc(plaza.center[0], plaza.center[1], plaza.radius + 0.65, 0.14, 0x8e806f));
  parts.push(disc(plaza.center[0], plaza.center[1], plaza.radius, 0.23, 0xe8d8bc));
  for (const ring of plan.roadGraph.rings ?? []) {
    if (ring.id === 'arena') continue; // đấu trường đã có sân cát riêng
    parts.push(disc(ring.cx, ring.cz, ring.r - 1.2, 0.09, 0xbfa987, ring.segs));
  }

  for (const g of parts) g.deleteAttribute('uv'); // dải đường không có uv, đĩa quảng trường có: bỏ hết để gộp được
  const mesh = new THREE.Mesh(
    merge(parts),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true }), // cảnh không dùng đèn Lambert chuẩn: tô màu thẳng để đường không bị đen
  );
  mesh.name = 'orcRoads';
  return mesh;
}

export function createOrcCapital(realm, _ctx = {}) {
  const group = new THREE.Group();
  group.name = 'orcCapital';
  const plan = layoutOrcCapital(realm);
  if (!plan) return { group, places: [], plan: null, update() {} };
  const S = plan.scale ?? ORC_SCALE;
  const [rcx, rcz] = plan.center;
  // Cấm bướm, ong của thế giới bay vào đấu trường (toạ độ thế giới, bán kính ≈ bầu dục ngoài 43 m × 0,75 + lề)
  const arenaSpot = plan.statics.find((s) => s.type === 'arena');
  // statics là toạ độ trước khi thu nhỏ: vị trí vẽ = tâm + (statics − tâm) × S
  if (arenaSpot) critterAvoid.push({ x: rcx + (arenaSpot.x - rcx) * S, z: rcz + (arenaSpot.z - rcz) * S, r: 34 });
  const rbase = plan.base ?? heightAt(rcx, rcz);
  // Toàn bộ kinh đô nằm dưới group con có ma trận: T(cx, base, cz) · Scale(S) · T(-cx, -base, -cz)
  // giúp giữ nguyên mọi công trình ở mét thiết kế mà thế giới hiển thị đúng tỉ lệ cây chung (1 đơn vị ≈ 5 m).
  const root = new THREE.Group();
  root.name = 'orcCapitalScaled';
  root.position.set(rcx * (1 - S), rbase * (1 - S), rcz * (1 - S));
  root.scale.setScalar(S);
  group.add(root);

  // Vòng 51: hầm + đại sảnh vua orc nằm trong núi địa hình — cho camera bay vào (sàn/trần theo mẫu fortress, local m)
  const fort = plan.statics.find((s) => s.type === 'fortress');
  let expandedCourt = false;
  if (fort) {
    const fs = fort.s?.[0] ?? 0.92;
    const toW = (yPlan) => rbase + (yPlan - rbase) * S;
    const c = Math.cos(fort.yaw), sn = Math.sin(fort.yaw);
    carvedSpaces.push((pos) => {
      const dx = rcx + (pos.x - rcx) / S - fort.x;
      const dz = rcz + (pos.z - rcz) / S - fort.z;
      const lx = (dx * c - dz * sn) / fs;
      const lz = (dx * sn + dz * c) / fs;
      const ly = (rbase + (pos.y - rbase) / S - fort.y) / fs;
      if (expandedCourt && lz >= 9.45) {
        const deck = floorAt(lx,lz);
        if (deck !== null) return {floor:toW(fort.y + deck*fs),ceil:Infinity};
      }
      if (ly < 7.5) return null;
      const inHall = Math.abs(lx) < 9.6 && lz > -17.6 && lz < 1.6 && ly < 26.5;
      const inTunnel = Math.abs(lx) < 2.7 && lz >= 1.2 && lz < 9.5 && ly < 18.3;
      if (!inHall && !inTunnel) return null;
      return { floor: toW(fort.y + 9.7 * fs), ceil: toW(fort.y + (inHall ? 26.5 : 18.3) * fs) };
    });
  }

  const geos = orcModels();
  const mat = instancedMaterial({ build: true });
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Dựng dải đường bám địa hình từ đồ thị đường
  root.add(buildRoadMesh(plan));

  // Dựng InstancedMesh theo loại vật tĩnh (tạm dùng mẫu code, sau khi tải xong orcarena.glb sẽ tự thay geometry)
  const byType = {};
  const meshesByType = {};
  for (const it of plan.statics) (byType[it.type] ||= []).push(it);
  for (const [type, list] of Object.entries(byType)) {
    const mesh = new THREE.InstancedMesh(geos[type], mat, list.length);
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.yaw, 0);
      dummy.scale.set(...it.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(it.color));
    });
    mesh.computeBoundingSphere();
    if (type === 'fortress') mesh.name = 'orcFortress';
    meshesByType[type] = mesh;
    root.add(mesh);
  }
  // Nạp bất đồng bộ mẫu Blender orcarena.glb (dynamic import để Node test không chạm lodApproved.json)
  if (typeof document !== 'undefined') {
    import('./blendModels.js').then(({ loadBlendModels }) =>
      loadBlendModels('models/orcarena.glb').then(async (blend) => {
        for (const [type, geo] of Object.entries(blend)) {
          if (!geo?.attributes?.position?.count) continue;
          if (meshesByType[type]) {
            meshesByType[type].geometry = geo;
            meshesByType[type].computeBoundingSphere();
          }
          for (const entry of dynMeshes) {
            if (entry.d.type === type) {
              entry.mesh.geometry = geo;
              entry.mesh.computeBoundingSphere();
            }
          }
        }
        const query = new URLSearchParams(location.search);
        // Đấu trường nướng sẵn bóng kẽ (tools/bake-arena.js); ?arenaShade=0 để so với bản cũ
        if (query.get('arenaShade') !== '0') {
          const shaded = await loadBlendModels('models/orc-arena.glb', { raw: true });
          for (const [type, geo] of Object.entries(shaded)) {
            const mesh = meshesByType[type];
            if (!mesh || !geo?.attributes?.position?.count) continue;
            mesh.geometry.dispose();
            mesh.geometry = geo;
            mesh.computeBoundingSphere();
          }
        }
        if (meshesByType.arena && query.get('arenaProps') !== '0') {
          const at = new THREE.Matrix4();
          meshesByType.arena.getMatrixAt(0, at);
          root.add(createArenaProps(await loadBlendModels('models/orc-props.glb', { raw: true }), mat, at));
        }
        const keep = meshesByType.fortress;
        if (!keep || !blend.fortress?.attributes?.position?.count) return;
        const original = keep.geometry;
        if (query.get('citadel') !== 'old') {
          const expanded = await loadBlendModels('models/orc-citadel.glb', {raw:true});
          if (expanded.fortress?.attributes?.position?.count) {
            keep.geometry = expanded.fortress;
            keep.material = instancedMaterial({ roofLines:false });
            keep.material.defines.ORC_CITADEL = 1;
            addCourtLights(keep);
            keep.computeBoundingSphere();
            keep.userData.expandedCourt = expandedCourt = true;
            original.dispose();
          }
        }
        if (query.get('orcGate') !== '0') await attachGate(keep);
      }),
    ).catch(error => console.warn('Giữ mẫu Orc hiện có vì không tải được chi tiết bổ sung', error));
  }

  // Phần động chung: khói lò, khói bếp, khói núi lửa và hơi suối nóng dùng billboard mềm bán trong suốt
  const puffsPer = 10;
  const sources = [...plan.smokes, ...plan.steams];
  const puffCount = Math.max(1, sources.length * puffsPer);
  const puffGeo = new THREE.PlaneGeometry(2.2, 2.2);
  const puffAlpha = new Float32Array(puffCount);
  const puffColor = new Float32Array(puffCount * 3);
  puffGeo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(puffAlpha, 1));
  puffGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(puffColor, 3));
  sources.forEach((s, i) => {
    color.set(s.c);
    for (let k = 0; k < puffsPer; k++) {
      const idx = (i * puffsPer + k) * 3;
      puffColor[idx] = color.r;
      puffColor[idx + 1] = color.g;
      puffColor[idx + 2] = color.b;
    }
  });
  const puffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {},
    vertexShader: `
      attribute float aAlpha;
      attribute vec3 aColor;
      varying vec2 vUv;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sc = length(instanceMatrix[0].xyz);
        mvPos.xy += position.xy * sc;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float soft = smoothstep(1.0, 0.15, d);
        float a = soft * soft * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
  });
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, puffCount);
  puffs.frustumCulled = false;
  puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(puffs);

  // Phần động do từng khu đăng ký (bánh xe nước, xe quặng, đoàn voi, người đi chợ nhiều màu áo…)
  const dynMeshes = plan.dynamics.map((d) => {
    const mesh = new THREE.InstancedMesh(geos[d.type], mat, d.count);
    for (let i = 0; i < d.count; i++) mesh.setColorAt(i, color.set(d.colors ? d.colors[i % d.colors.length] : (d.color ?? 0xffffff)));
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
    return { d, mesh };
  });

  // Thác nước động cuộn UV bám đúng sườn vách đá bắc (thay tấm chữ nhật trắng cứng)
  const wfUniforms = { uTime: { value: 0 } };
  const wfMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: wfUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        // Vân dòng nước chảy thẳng xuống theo thời gian
        float s1 = sin(vUv.x * 26.0 + sin(vUv.y * 8.0 + uTime * 3.0) * 0.8);
        float s2 = sin(vUv.x * 48.0 - sin(vUv.y * 12.0 + uTime * 4.5) * 0.6);
        float streak = smoothstep(-0.2, 0.9, s1 * 0.6 + s2 * 0.4 + sin(vUv.y * 18.0 + uTime * 6.0) * 0.35);
        // Nhạt dần ở hai mép bên và loe bọt trắng phía chân thác
        float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float bottom = smoothstep(0.0, 0.22, vUv.y);
        float foam = mix(0.65, 1.0, streak) * mix(1.0, 0.72, vUv.y);
        vec3 col = mix(vec3(0.45, 0.78, 0.90), vec3(0.95, 0.98, 1.0), foam * (1.0 - vUv.y * 0.25));
        float alpha = edge * mix(0.55, 0.88, streak) * mix(0.35, 1.0, bottom);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const wfParts = [];
  const [wfCx, wfCz] = plan.center;
  const L = plan.layoutScale ?? ORC_LAYOUT;
  const C = plan.compact ?? ORC_COMPACT;
  for (const [wx, toe] of plan.zones.waterfall ?? []) {
    const segs = 12;
    const verts = [];
    const uvs = [];
    const indices = [];
    const zTop = toe - 11.5;
    const zBot = toe + 2.4;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs; // 0 = chân, 1 = đỉnh
      const z = zBot + (zTop - zBot) * t;
      const y = rbase + (heightAt(wfCx + wx * L * C, wfCz + z * L * C) - rbase) / S + 0.55;
      const halfW = (1.6 + (1 - t) * 1.4) * 1.5;
      verts.push(wfCx + wx * C - halfW, y, wfCz + z * C, wfCx + wx * C + halfW, y, wfCz + z * C);
      uvs.push(0, t, 1, t);
      if (i > 0) {
        const k = i * 2;
        indices.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    wfParts.push(g);
  }
  if (wfParts.length) {
    const wfMesh = new THREE.Mesh(merge(wfParts), wfMat);
    wfMesh.name = 'orcWaterfalls';
    root.add(wfMesh);
  }

  // Lớp mesh đá bazan/đá phiến ốp kín mặt vách bắc, gò pháo đài và vách bậc mỏ tây (giữ cách nướng màu của Claude)
  if (plan.cliffRocks?.length) {
    const byColor = {};
    for (const rk of plan.cliffRocks) (byColor[rk.color] ||= []).push(rk);
    for (const [col, list] of Object.entries(byColor)) {
      const rockGeo = part(new THREE.IcosahedronGeometry(0.55, 0).scale(1, 0.9, 0.8), Number(col));
      const rockMesh = new THREE.InstancedMesh(rockGeo, mat, list.length);
      list.forEach((rk, i) => {
        dummy.position.set(rk.x, rk.y, rk.z);
        dummy.rotation.set(0, rk.yaw, 0);
        dummy.scale.set(rk.sx, rk.sy, rk.sz);
        dummy.updateMatrix();
        rockMesh.setMatrixAt(i, dummy.matrix);
      });
      rockMesh.computeBoundingSphere();
      rockMesh.name = 'orcCliffRocks';
      root.add(rockMesh);
    }
  }

  let animated = false;
  function update(camera, time = 0, night = 0) {
    const [cx, cz] = plan.center;
    // Tính khoảng cách camera ở không gian thế giới (đã mở rộng bố cục theo L = 0.6)
    const dist = Math.hypot(camera.position.x - cx, camera.position.z - cz);
    group.visible = dist < VIEW_DIST * Math.max(L, 0.8);
    if (!group.visible) return;
    const near = dist < (ANIM_DIST + 200) * Math.max(L, 0.8);
    if (!near && animated) return;
    animated = true;
    wfUniforms.uTime.value = time;

    sources.forEach((s, i) => {
      const dark = s.c === 0x2c2a2a || s.thick === true;
      const thick = s.thick === true;
      const steam = s.c === 0xf4f6f8;
      const dust = s.dust === true;
      const volcano = s.volcano === true;
      for (let k = 0; k < puffsPer; k++) {
        const idx = i * puffsPer + k;
        const speed = volcano ? 0.05 : dust ? 0.24 : steam ? 0.16 : thick ? 0.095 : 0.11;
        const t = (time * speed + k / puffsPer + i * 0.37) % 1;
        const driftX = Math.sin(time * 0.45 + k * 1.7 + i) * (volcano ? 14 : dust ? 1.8 : thick ? 4.2 : dark ? 2.5 : 1.1) + t * (volcano ? 36 : dust ? 2.4 : thick ? 14.0 : dark ? 7.5 : 1.8);
        const driftZ = dust ? Math.cos(time * 0.55 + k * 1.9 + i) * 1.8 : -t * (volcano ? 18 : thick ? 5.5 : dark ? 3.2 : 1.0);
        const rise = t * (volcano ? 95 : dust ? 2.6 : thick ? 38 : dark ? 20 : steam ? 6.5 : 11);
        const baseScale = volcano ? 16 : dust ? 1.4 : thick ? 3.6 : dark ? 2.0 : steam ? 1.5 : 1.2;
        const expand = volcano ? 4.2 : dust ? 2.6 : thick ? 3.8 : dark ? 3.2 : steam ? 2.2 : 2.5;
        dummy.position.set(s.x + driftX, s.y + rise, s.z + driftZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(baseScale * (0.55 + t * expand));
        dummy.updateMatrix();
        puffs.setMatrixAt(idx, dummy.matrix);
        const fadeIn = Math.min(1, t / 0.12);
        const fadeOut = Math.pow(Math.max(0, 1 - t), thick ? 1.25 : dust ? 1.8 : 1.45);
        const peak = volcano ? 0.58 : dust ? 0.18 : thick ? 0.72 : dark ? 0.48 : steam ? 0.28 : 0.32;
        puffAlpha[idx] = fadeIn * fadeOut * peak;
      }
    });
    puffGeo.attributes.aAlpha.needsUpdate = true;
    puffs.instanceMatrix.needsUpdate = true;

    for (const { d, mesh } of dynMeshes) {
      d.update(time, dummy, mesh, camera, night);
      // Thu gọn tọa độ ngang các thực thể động (người đi chợ, voi, xe quặng, bánh xe nước) theo C
      if (C !== 1) {
        const arr = mesh.instanceMatrix.array;
        for (let i = 0; i < d.count; i++) {
          const o = i * 16;
          arr[o + 12] = cx + (arr[o + 12] - cx) * C;
          arr[o + 14] = cz + (arr[o + 14] - cz) * C;
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  return { group, plan, places: [], update };
}
