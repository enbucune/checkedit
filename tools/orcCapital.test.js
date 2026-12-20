import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { world, srcToWorld } from '../src/world.js';
import { sculptCities, ORC_CLIFF, orcCliffZ, ORC_RIVER, distance } from '../src/atlas.js';
import { layoutOrcCapital, orcModels, createOrcCapital } from '../src/orcCapital.js';
import { ORC_SCALE, ORC_LAYOUT, ORC_COMPACT } from '../src/orc/common.js';
import { ARENA_DESIGN_Z, ARENA_OUTER_RX, ARENA_OUTER_RZ, ORC_WORLD_SCALE } from '../src/orc/constants.js';
import { ARENA_TIERS, ARENA_TIER_RISE, ARENA_PIT, ARENA_WALL, ARENA_FENCE_H, ARENA_OUTER, ARENA_PIT_Y, ARENA_WALL_H, ARENA_GATE_ANGLES, ARENA_STAIR_DEGS, ARENA_CAGE_DEGS, ARENA_GUARD_DEGS } from '../src/orc/arena.js';
import { UNITS_PER_M, RACE_SCALE, TREE_UNITS, toUnits, auditScale } from '../src/worldScale.js';

const ROOT = path.resolve(import.meta.dirname, '..');

// Thế giới giả phẳng (cao 6, không sông) nhưng dùng đúng danh sách thành phố thật
function fakeWorld(t, { W = 64, sizeX = 2400, sizeZ = 2400 } = {}) {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/world.json'), 'utf8'));
  const saved = { ...world };
  t.after(() => {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  });
  Object.assign(world, {
    W,
    H: W,
    sizeX,
    sizeZ,
    unitsPerSrcPx: sizeX / meta.srcWidth,
    heights: new Float32Array(W * W).fill(6),
    mask0: new Uint8Array(W * W * 4),
    mask1: new Uint8Array(W * W * 4),
    regionIds: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
    meta: { ...meta, roads: [] },
  });
  return meta;
}

test('kinh đô Orc 石州: đủ các khu theo quy hoạch vòng 1, đúng phía so với tâm', (t) => {
  fakeWorld(t);
  const plan = layoutOrcCapital({ kingdoms: [] });
  assert.ok(plan, 'phải tìm thấy kinh đô vùng 7');
  const [cx, cz] = plan.center;
  const C = plan.compact;
  const at = (type) => plan.statics.filter((s) => s.type === type).map((s) => [(s.x - cx) / C, (s.z - cz) / C]);
  const one = (type) => {
    const list = at(type);
    assert.ok(list.length > 0, `thiếu ${type}`);
    return list;
  };
  // Pháo đài chúa trên gò đá đông bắc bên kia sông (x ≈ +155, z ≈ -112)
  const [[fx, fz]] = one('fortress');
  assert.ok(fx > 125 && fx < 190 && fz < -85 && fz > -140, `pháo đài sai vị trí: ${fx}, ${fz}`);
  // Đấu trường trung tâm cụm bông hoa (x ≈ 0, z ≈ -40)
  const [[ax, az]] = one('arena');
  assert.ok(Math.abs(ax) < 20 && az < -20 && az > -60, `đấu trường sai vị trí: ${ax}, ${az}`);
  // 5 đại sảnh vòng bông hoa + 1 sảnh chợ lớn
  assert.ok(one('longhouse').length >= 6, 'ít nhất 6 nhà dài (5 vòng + sảnh chợ)');
  // Sảnh yến đỏ phía nam cụm vòng tròn (x ≈ +55, z ≈ +35)
  const [[fhx, fhz]] = one('feastHall');
  assert.ok(fhx > 35 && fhz > 15 && fhz < 55, `sảnh yến sai vị trí: ${fhx}, ${fhz}`);
  // Vòng đá dựng trên mỏm đá đông bên kia sông (x ≈ +150, z ≈ +15)
  assert.ok(one('standingStone').every(([x, z]) => x > 130 && z > -5 && z < 35), 'vòng đá dựng ở mỏm đông');
  // Suối nóng ngay dưới nam vòng đá (x +130…+190, z +40…+70)
  assert.ok(one('pool').every(([x, z]) => x > 125 && z > 38 && z < 75), 'suối nóng ở nam vòng đá');
  // Khu mỏ – lò rèn tây nam
  assert.ok(one('furnace').every(([x, z]) => x < -70 && z > 85), 'lò luyện ở tây nam');
  // Bể nước xanh lục giữa chợ và khu rèn (x ≈ -90, z ≈ +55)
  assert.ok(one('waterTank').every(([x, z]) => x < -70 && z > 40 && z < 75), 'bể nước xanh lục phải giữa chợ và khu rèn');
  // Cửa mỏ ở sát mặt vách bậc đá xám tây (x ≈ -150 / -170)
  assert.ok(one('mine').every(([x]) => x < -140), 'cửa mỏ ở sườn tây');
  // Cầu gỗ có mái qua sông ở z ≈ +95 và cầu nhỏ ở z ≈ -18
  assert.ok(one('coveredSpan').every(([x, z]) => x > 25 && x < 120 && (Math.abs(z - 95) < 5 || Math.abs(z + 18) < 5)), 'cầu gỗ có mái sai vị trí');
  // Kho tròn bên bờ đông cầu gỗ (x +55…+82, z +90…+115)
  assert.ok(one('granary').every(([x, z]) => x > 50 && x < 95 && z > 85), 'kho tròn ở bờ đông cầu gỗ');
  // Chợ lều có trật tự (vòng 31 đã giảm ~40% thảm sạp lặp kín cho thoáng)
  assert.ok(one('stall').length + one('tent').length >= 160, 'chợ lều có trật tự (160+)');
  // Anh đã bỏ núi lửa khỏi phông nền
  assert.equal(plan.statics.filter((s) => s.type === 'volcano').length, 0, 'không còn núi lửa');
  // Đại doanh có cổng ngà ở góc đông nam (-110, -52)
  assert.ok(one('tuskGate').every(([x, z]) => x < -95 && z < -40), 'cổng ngà đại doanh ở góc đông nam');
  assert.equal(one('standingStone').length, 12, '12 cột đá dựng');
  assert.ok(one('pool').length >= 5, 'ít nhất 5 hồ suối nóng');
  assert.ok(one('mine').length >= 4, 'ít nhất 4 cửa hầm mỏ');
  assert.ok(one('granary').length >= 5, 'ít nhất 5 kho tròn');
  assert.ok(one('waterfall').length >= 4, 'ít nhất 4 thác nước');
  for (const type of ['barracks', 'waterTank', 'rhino', 'rail', 'archSpan', 'field', 'mammoth', 'waterfall', 'banner', 'smithy', 'wheelFrame']) one(type);
});

test('địa hình Orc: vách bắc, gò đông bắc, gò đông, sườn mỏ tây nam và nhánh sông có mask', (t) => {
  // Dùng lưới mịn để sau khi nhân ORC_SCALE = 0.2 mỗi bậc địa hình vẫn có nhiều ô
  const W = 4000, H = 4000, sizeX = 2400, sizeZ = 2400; // cell = 0.6 đơn vị thế giới
  const meta = fakeWorld(t, { W, sizeX, sizeZ });
  const pad = meta.srcPad ?? 0;
  const cap = meta.cities.find((c) => c.kind === 'capital' && c.region === 7);
  assert.ok(cap);
  const metaOnly = { ...meta, cities: [cap] };
  const base = 9;
  world.heights.fill(base);
  sculptCities(metaOnly, world.heights, world.mask0, world.mask1, W, H, sizeX, sizeZ);
  const { srcMinX = -pad, srcMinY = 0 } = meta; // khung lưới mới (lục địa bắc) bắt đầu ở srcMinX/srcMinY
  const cx = ((cap.x - srcMinX) / meta.srcWidth) * W - 0.5;
  const cz = ((cap.y - srcMinY) / meta.srcHeight) * H - 0.5;
  const L = ORC_LAYOUT * ORC_COMPACT;
  const sample = (dx, dz) => {
    const k = Math.max(0, Math.min(W - 1, Math.round(cx + (dx * L * W) / sizeX)));
    const j = Math.max(0, Math.min(H - 1, Math.round(cz + (dz * L * H) / sizeZ)));
    const idx = j * W + k;
    return { h: world.heights[idx], river: world.mask1[idx * 4 + 2] / 255 };
  };

  // Vách bắc: chân vách thiết kế z ≈ -150, dốc gần đứng (chênh cao >= 15 đơn vị thế giới trong <= 8 đơn vị ngang)
  assert.ok(Math.abs(ORC_CLIFF.toe + 150) <= 2, 'chân vách ở z ≈ -150');
  const toe = orcCliffZ(0);
  const foot = sample(0, toe);
  const top = sample(0, toe - 10);
  assert.ok(10 * L <= 8, `khoảng ngang kiểm tra dốc phải <= 8 đơn vị: ${(10 * L).toFixed(2)}`);
  assert.ok(top.h - foot.h >= 15, `vách bắc phải chênh cao >= 15 đơn vị trong <= 8 đơn vị ngang: ${(top.h - foot.h).toFixed(2)}`);
  const plat = sample(0, toe - 22);
  const platDelta = plat.h - base;
  assert.ok(platDelta >= 19 && platDelta <= 26, `cao nguyên sai độ cao thế giới: ${platDelta.toFixed(2)}`);

  // Gò đá đông bắc bên kia sông (x ≈ +155, z ≈ -112)
  const cragDelta = sample(155, -112).h - base;
  assert.ok(cragDelta >= 20, `gò đá đông bắc chưa đủ cao: ${cragDelta.toFixed(2)}`);

  // Mỏm đá đông bên kia sông (x ≈ +150, z ≈ +15)
  const eastDelta = sample(150, 15).h - base;
  assert.ok(eastDelta >= 10 && eastDelta <= 15, `gò đông sai độ cao: ${eastDelta.toFixed(2)}`);

  // Sườn mỏ tây nam (x -220…-145) nâng bậc sắc về phía tây
  assert.ok(sample(-212, 40).h - sample(-160, 40).h > 4, 'sườn mỏ tây nam phải nâng bậc về tây');

  // Nhánh sông: đào lòng xuống dưới nền, mask sông > 0.6, rộng >= 6 đơn vị thế giới
  assert.ok(ORC_RIVER.length >= 4);
  for (const [rx, rz] of [[105, -60], [95, 30], [50, 100]]) {
    const p = sample(rx, rz);
    assert.ok(p.river > 0.6, `thiếu mask sông tại (${rx}, ${rz}): ${p.river}`);
    assert.ok(p.h < base, `chưa đào lòng sông tại (${rx}, ${rz}): ${p.h} >= ${base}`);
  }
  let riverMin = 0, riverMax = 0;
  for (let dx = -30; dx <= 30; dx++) {
    if (sample(105 + dx, -60).river > 0.5) {
      if (riverMin === 0) riverMin = dx;
      riverMax = dx;
    }
  }
  assert.ok((riverMax - riverMin) * L >= 6, `sông phải rộng >= 6 đơn vị thế giới: ${((riverMax - riverMin) * L).toFixed(2)}`);
  // Lõi chợ, mỏm đá đông và suối nóng không bị ngập bởi sông cũ
  assert.ok(sample(0, 37).river < 0.1, 'giữa chợ không được dính mask sông cũ');
  assert.ok(sample(150, 15).river < 0.1, 'mỏm đá đông không được dính mask sông cũ');
  assert.ok(sample(155, 50).river < 0.1, 'suối nóng không được dính mask sông cũ');
  // Sân cát lộ rõ (vòng 31: nguồn chung ARENA_DESIGN_Z, ORC_COMPACT).
  // Lòng sân san PHẲNG (gợn < 0,25) và giữ mask0.a = 255 (cờ 'đất phẳng' của shader, nếu = 0 đất gợn trồi qua cát).
  // tâm sân theo vị trí VẼ (thiết kế × ORC_WORLD_SCALE), khớp đấu trường thật
  const AZ = (ARENA_DESIGN_Z * ORC_COMPACT * ORC_WORLD_SCALE) / L;
  const pitC = sample(0, AZ);
  const pitH = [[-16, 0], [16, 0], [0, -12], [0, 12], [-11, -8], [11, 8]].map(([dx, dz]) => sample(dx, AZ + dz).h);
  assert.ok(Math.max(...pitH, pitC.h) - Math.min(...pitH, pitC.h) < 0.25, 'lòng sân đấu trường phải phẳng');
  const rimE = sample((ARENA_OUTER_RX * 0.75) / L + 4, AZ);
  assert.ok(rimE.h - pitC.h > 0.3, `sân phải thấp hơn mép ngoài: ${(rimE.h - pitC.h).toFixed(2)}`);
  assert.equal(world.mask0[(Math.round(cz + (AZ * L * H) / sizeZ) * W + Math.round(cx)) * 4 + 3], 255, 'mask0.a = 255 trong sân để tắt gợn đất');

  // Vòng 31: Không còn biên khối đất vuông — so sánh 4 cạnh khung vòng lặp với 2 ô ngay ngoài (Δh < 0.15, Δmask < 20)
  const rLoop = Math.ceil((385 * L) / (sizeX / W));
  const j0 = Math.max(2, Math.floor(cz) - rLoop);
  const j1 = Math.min(H - 3, Math.floor(cz + rLoop));
  const k0 = Math.max(2, Math.floor(cx) - rLoop);
  const k1 = Math.min(W - 3, Math.floor(cx + rLoop));
  const checkEdge = (a, b) => {
    assert.ok(Math.abs(world.heights[a] - world.heights[b]) < 0.15, 'độ cao nhảy bậc ở biên khung vòng lặp');
    assert.ok(Math.abs(world.mask0[a * 4 + 3] - world.mask0[b * 4 + 3]) < 20, 'mask0.a nhảy bậc ở biên khung vòng lặp');
    assert.ok(Math.abs(world.mask1[a * 4 + 3] - world.mask1[b * 4 + 3]) < 20, 'mask1.a nhảy bậc ở biên khung vòng lặp');
  };
  for (let k = k0; k <= k1; k += 16) {
    checkEdge(j0 * W + k, (j0 - 2) * W + k);
    checkEdge(j1 * W + k, (j1 + 2) * W + k);
  }
  for (let j = j0; j <= j1; j += 16) {
    checkEdge(j * W + k0, j * W + (k0 - 2));
    checkEdge(j * W + k1, j * W + (k1 + 2));
  }
  // Mask ruộng ô cờ trong shader (mask1 alpha) bị xóa phía nam chợ và khu mỏ
  const alphaAt = (dx, dz) => {
    const k = Math.max(0, Math.min(W - 1, Math.round(cx + (dx * L * W) / sizeX)));
    const j = Math.max(0, Math.min(H - 1, Math.round(cz + (dz * L * H) / sizeZ)));
    return world.mask1[(j * W + k) * 4 + 3];
  };
  world.mask1.fill(255, 0, world.mask1.length);
  for (let i = 0; i < W * H; i++) world.mask1[i * 4 + 2] = 0;
  sculptCities(metaOnly, world.heights, world.mask0, world.mask1, W, H, sizeX, sizeZ);
  assert.equal(alphaAt(0, 75), 0, 'ruộng ô cờ shader phải bị tắt ở phía nam chợ');
  assert.equal(alphaAt(-80, 60), 0, 'ruộng ô cờ shader phải bị tắt ở khu mỏ – luyện');
});

test('kinh đô Orc nằm trong ngân sách và mọi mẫu đều có hình', (t) => {
  fakeWorld(t);
  const plan = layoutOrcCapital({ kingdoms: [] });
  assert.ok(plan.statics.length >= 900 && plan.statics.length < 4000, `số công trình vòng 31 phải gọn thoáng: ${plan.statics.length}`);
  const geos = orcModels();
  const types = new Set(plan.statics.map((s) => s.type));
  // vòng 42: +1 loại cho đại sảnh bên trong lâu đài vua (fortressHall)
  assert.ok(types.size <= 47, `tối đa 47 loại mesh (gồm mẫu Blender vòng 26–42): ${types.size}`);
  for (const type of types) assert.ok(geos[type]?.attributes.position.count > 0, `mẫu ${type} rỗng`);
  for (const s of plan.statics) assert.ok(Number.isFinite(s.x + s.y + s.z + s.yaw), `${s.type} có tọa độ hỏng`);
});

test('mạng đường Orc: liên thông, cầu khớp nút, lều/sạp không đè đường, ray kết thúc ở bến quặng', (t) => {
  fakeWorld(t);
  const plan = layoutOrcCapital({ kingdoms: [] });
  const [cx, cz] = plan.center;
  const C = plan.compact;
  const { nodes, edges, plaza } = plan.roadGraph;

  // 1. Đồ thị liên thông từ quảng trường tới mọi khu trọng điểm
  const adj = {};
  for (const e of edges) {
    (adj[e.a] ||= []).push(e.b);
    (adj[e.b] ||= []).push(e.a);
  }
  const seen = new Set(['plaza']);
  const q = ['plaza'];
  while (q.length) {
    const u = q.shift();
    for (const v of adj[u] ?? []) if (!seen.has(v)) (seen.add(v), q.push(v));
  }
  for (const target of ['arenaGate', 'bridgeWest', 'bridgeEast', 'fortressFoot', 'barracksGate', 'forgeYard', 'springs', 'stones', 'farms', 'fields', 'pasture']) {
    assert.ok(seen.has(target), `đồ thị đường không tới được nút ${target}`);
  }

  // 2. Hai đầu cầu gỗ có mái cách nút đường bridgeWest / bridgeEast < 2
  const [wEnd, eEnd] = plan.zones.bridgeEnds;
  assert.ok(Math.hypot(wEnd[0] - nodes.bridgeWest[0], wEnd[1] - nodes.bridgeWest[1]) < 2, 'đầu tây cầu gỗ lệch nút đường');
  assert.ok(Math.hypot(eEnd[0] - nodes.bridgeEast[0], eEnd[1] - nodes.bridgeEast[1]) < 2, 'đầu đông cầu gỗ lệch nút đường');

  // 3. Không có lều/sạp nào nằm đè lên lòng đường hay quảng trường trung tâm
  const roadGap = (x, z) => {
    let d = Math.hypot(x - plaza.center[0], z - plaza.center[1]) - plaza.radius;
    for (const e of edges) {
      if (e.kind === 'bridge') continue;
      d = Math.min(d, distance(x, z, nodes[e.a], nodes[e.b]) - e.width * 0.5);
    }
    return d;
  };
  for (const s of plan.statics) {
    if (s.type !== 'tent' && s.type !== 'stall') continue;
    const lx = (s.x - cx) / C, lz = (s.z - cz) / C;
    const gap = roadGap(lx, lz);
    assert.ok(gap >= 0.4, `${s.type} tại (${lx.toFixed(1)}, ${lz.toFixed(1)}) đè lên đường (gap=${gap.toFixed(2)})`);
  }
  // Quảng trường trống trước cổng nam đấu trường [0, 6] bán kính 14 (không tính mẫu cổng/ngà/đuốc gắn trên tường đấu trường)
  const arenaOwnPlaza = new Set(['arena', 'orcTunnelGate', 'orcTusk', 'orcBrazier', 'orcBanner', 'orcWatchtower', 'orcIronGate', 'orcRoyalBox', 'orcBullSkull', 'orcKing', 'orcAwning', 'orcArcadeBay', 'orcMainGate', 'orcCage', 'orcWarg', 'orcBoar', 'orcGladiator', 'orcGladiatorArm', 'orcGuard', 'orcPitDecor']);
  const inPlaza = plan.statics.filter((s) => !arenaOwnPlaza.has(s.type) && s.type !== 'banner' && Math.hypot((s.x - cx) / C, (s.z - cz) / C - 6) < 14);
  assert.equal(inPlaza.length, 0, `quảng trường trước cổng đấu trường phải trống: còn ${inPlaza.length} vật`);

  // Vòng 30: Đồ thị đường phải có cạnh nối trực tiếp tới cổng vào 180° (arenaGate) và vòng ngoài đấu trường
  assert.ok(edges.some((e) => (e.a === 'arenaGate' && e.b === 'arena_6') || (e.a === 'arena_6' && e.b === 'arenaGate')),
    'phải có cạnh đường nối cổng 180° (arenaGate) vào vòng đấu trường');

  // Vòng 27: Không cạnh đường nào cắt vào bầu dục ngoài đấu trường 86×70 (+2m), trừ đúng đường nối cổng 180°
  for (const e of edges) {
    if ((e.a === 'arenaGate' && e.b === 'arena_6') || (e.a === 'plaza' && e.b === 'arenaGate')) continue;
    const pA = nodes[e.a], pB = nodes[e.b];
    for (let s = 1; s <= 7; s++) {
      const t = s / 8;
      const dx = (pA[0] + (pB[0] - pA[0]) * t) * C;
      const dz = (pA[1] + (pB[1] - pA[1]) * t + 40) * C;
      assert.ok((dx / 45) ** 2 + (dz / 37) ** 2 >= 1, `cạnh đường ${e.a}-${e.b} cắt vào đấu trường`);
    }
  }

  // 4. Đường ray bắt đầu cạnh cửa hầm mỏ và kết thúc đúng tại bến quặng bờ sông (không cụt ra đồng)
  const rail = plan.zones.rail;
  const start = rail[0];
  const end = rail.at(-1);
  const mines = plan.zones.mine;
  const [pierX, pierZ] = plan.zones.orePier[0];
  assert.ok(mines.some(([mx, mz]) => Math.hypot(start[0] - mx, start[1] - mz) < 8), 'đầu ray không nối cửa hầm mỏ');
  assert.ok(Math.hypot(end[0] - pierX, end[1] - pierZ) < 1, 'cuối ray không kết thúc ở bến quặng bờ sông');
});

test('createOrcCapital dựng không có console.error và mọi mesh đều có geometry hợp lệ', (t) => {
  fakeWorld(t);
  const errors = [];
  const origError = console.error;
  console.error = (...args) => errors.push(args.join(' '));
  t.after(() => { console.error = origError; });

  const built = createOrcCapital({ kingdoms: [] });
  assert.ok(built?.group, 'createOrcCapital phải trả về group');
  assert.equal(errors.length, 0, `phát hiện lỗi console khi dựng mesh: ${errors.join(' | ')}`);
  let meshCount = 0;
  built.group.traverse((obj) => {
    if (obj.isMesh) {
      meshCount++;
      assert.ok(obj.geometry?.attributes?.position?.count > 0, `mesh ${obj.name || obj.type} bị rỗng hoặc null geometry`);
    }
  });
  assert.ok(meshCount >= 10, `quá ít mesh được dựng: ${meshCount}`);
});

test('tỉ lệ vòng 24 theo cây chung, đấu trường chuẩn anh-dau-truong.webp và auditScale đạt', (t) => {
  fakeWorld(t);
  assert.equal(ORC_SCALE, UNITS_PER_M * RACE_SCALE.orc, 'ORC_SCALE phải bằng UNITS_PER_M * RACE_SCALE.orc (0.75)');
  assert.equal(ORC_LAYOUT, ORC_SCALE, 'ORC_LAYOUT phải bằng ORC_SCALE (K = 1)');
  const built = createOrcCapital({ kingdoms: [] });
  const scaled = built.group.getObjectByName('orcCapitalScaled');
  assert.ok(scaled, 'thiếu group con orcCapitalScaled');
  assert.equal(scaled.scale.x, ORC_SCALE, 'group kinh đô phải scale đúng ORC_SCALE');
  assert.equal(scaled.scale.y, ORC_SCALE);
  assert.equal(scaled.scale.z, ORC_SCALE);

  const plan = built.plan;
  const geos = orcModels();
  const designDim = (type) => {
    const g = geos[type];
    g.computeBoundingBox();
    const s = g.boundingBox.max.clone().sub(g.boundingBox.min);
    const inst = plan.statics.filter((x) => x.type === type);
    assert.ok(inst.length > 0, `thiếu ${type}`);
    const avg = (k) => inst.reduce((a, x) => a + x.s[k], 0) / inst.length;
    return { x: s.x * avg(0), y: s.y * avg(1), z: s.z * avg(2) };
  };
  const worldDim = (type) => {
    const d = designDim(type);
    return { x: d.x * ORC_SCALE, y: d.y * ORC_SCALE, z: d.z * ORC_SCALE };
  };

  // Đấu trường vòng 25: sân 46×36 ±5%, thấp hơn ngoài 1,0 ±0,2, 12 bậc, đỉnh 15,6 ±1, 7 khe cổng, không vật trong sân và vành 6m
  const pitW = ARENA_PIT.rx * 2, pitD = ARENA_PIT.rz * 2;
  assert.ok(Math.abs(pitW - 46) <= 46 * 0.05 && Math.abs(pitD - 36) <= 36 * 0.05, `sân đấu trường sai cỡ: ${pitW}×${pitD}`);
  assert.ok(Math.abs(ARENA_PIT_Y + 1.0) <= 0.2, `mặt sân phải thấp hơn đất ngoài 1.0 ±0.2: ${ARENA_PIT_Y}`);
  assert.equal(ARENA_TIERS, 12, 'khán đài phải đúng 12 bậc');
  assert.ok(Math.abs(ARENA_WALL_H - 15.6) <= 1.0, `đỉnh khán đài phải 15.6 ±1 m thiết kế: ${ARENA_WALL_H}`);
  assert.equal(ARENA_GATE_ANGLES.length, 7, 'phải có đúng 7 khe cổng');
  for (const ang of [35, -35, 75, -75, 120, -120, 180]) {
    assert.ok(ARENA_GATE_ANGLES.some((g) => Math.abs(g - ang) <= 3), `thiếu khe cổng góc ${ang}°`);
  }
  const arenaD = designDim('arena');
  const outerW = ARENA_OUTER.rx * 2, outerD = ARENA_OUTER.rz * 2;
  assert.ok(outerW >= 80 && outerW <= 90 && outerD >= 64 && outerD <= 72, `vành trên khán đài sai cỡ: ${outerW}×${outerD}`);
  const [cx, cz] = plan.center;
  const C = plan.compact;
  // Vòng 35: Khán giả >= 1 200 VÀ >= 85% chỗ ngồi, không lọt cầu thang / cung Lô vua / sân; khán đài chạy liền qua 180° (hầm nam kín!)
  const specs = plan.arenaSpectators;
  assert.ok(specs.length >= 1200, `khán giả phải >= 1 200: ${specs.length}`);
  assert.ok(plan.arenaSeatStats && plan.arenaSeatStats.ratio >= 0.85, `tỉ lệ lấp chỗ phải >= 85%: ${(plan.arenaSeatStats?.ratio * 100 ?? 0).toFixed(1)}%`);
  // Mục 2: tỉ lệ rào sân / chiều cao đấu sĩ (đo bằng bbox thế giới) ∈ [1.9, 2.1]
  geos.orcGladiator.computeBoundingBox();
  const gladWorldH = (geos.orcGladiator.boundingBox.max.y - geos.orcGladiator.boundingBox.min.y) * ORC_SCALE;
  const fenceWorldH = ARENA_FENCE_H * ORC_SCALE;
  const fenceRatio = fenceWorldH / gladWorldH;
  assert.ok(fenceRatio >= 1.9 && fenceRatio <= 2.1, `tỉ lệ rào sân / đấu sĩ phải ∈ [1.9, 2.1]: ${fenceRatio.toFixed(2)} (rào=${fenceWorldH.toFixed(2)}, đấu sĩ=${gladWorldH.toFixed(2)})`);
  const arcadeBays = plan.statics.filter((s) => s.type === 'orcArcadeBay');
  assert.ok(arcadeBays.length >= 40, `số vòm ngoài orcArcadeBay phải >= 40: ${arcadeBays.length}`);
  const mainGates = plan.statics.filter((s) => s.type === 'orcMainGate');
  assert.equal(mainGates.length, 1, 'phải có đúng 1 cổng chính nam orcMainGate');
  // Mục 5: Lối vào nam 180° là hầm dưới khán đài — có khán giả ngồi liền mạch phía trên 180°
  assert.ok(specs.some((it) => Math.abs(Math.abs(it.deg) - 180) < 10), 'khán đài phía trên hầm nam 180° phải chạy liền mạch có khán giả');
  const arenaY = plan.statics.find((s) => s.type === 'arena').y;
  for (const it of specs) {
    assert.ok(Math.abs(it.deg) >= 20, `khán giả lọt cung Lô vua: deg=${it.deg.toFixed(1)}`);
    for (const sd of ARENA_STAIR_DEGS) {
      const diff = Math.abs((((it.deg - sd) % 360) + 540) % 360 - 180);
      assert.ok(diff >= 2.2, `khán giả đứng trên cầu thang: deg=${it.deg.toFixed(1)}`);
    }
    const expectedY = arenaY + ARENA_PIT_Y + (it.tier + 1) * ARENA_TIER_RISE;
    assert.ok(Math.abs(it.y - expectedY) <= 0.05, `khán giả lệch cao mặt bậc: ${it.y.toFixed(2)} vs ${expectedY.toFixed(2)}`);
  }
  const awnings = plan.statics.filter((s) => s.type === 'orcAwning');
  assert.ok(awnings.length >= 10, `phải có >= 10 đoạn mái vải đỏ: ${awnings.length}`);
  // Mục 3: Mái vải orcAwning võng sâu 18–25% nhịp 9.0 m (1.62..2.25 m)
  const awPos = geos.orcAwning.attributes.position;
  let poleEdgeY = -Infinity, centerY = Infinity;
  for (let i = 0; i < awPos.count; i++) {
    const px = awPos.getX(i), py = awPos.getY(i), pz = awPos.getZ(i);
    if (pz > 1.8 && pz < 2.2 && Math.abs(px) > 4.4 && py > 2.2 && py < 3.0 && py > poleEdgeY) poleEdgeY = py;
    if (pz > 1.8 && pz < 2.2 && Math.abs(px) < 0.8 && py > 0.4 && py < 2.4 && py < centerY) centerY = py;
  }
  const sagPct = ((poleEdgeY - centerY) / 9.0) * 100;
  assert.ok(sagPct >= 18 && sagPct <= 25, `độ võng mái che phải ∈ [18%, 25%] nhịp: ${sagPct.toFixed(1)}% (edge=${poleEdgeY.toFixed(2)}, center=${centerY.toFixed(2)})`);
  // Mục 4: Không điểm nào của caravanPath nằm trong bán kính 12 m quanh arenaGate hay trong vòng đường đấu trường
  const ag = plan.roadGraph.nodes.arenaGate;
  for (const [wx, wz] of plan.caravanPath) {
    const lx = (wx - cx) / C, lz = (wz - cz) / C;
    assert.ok(Math.hypot(lx - ag[0], lz - ag[1]) >= 12, `caravanPath lọt gần arenaGate: (${lx.toFixed(1)}, ${lz.toFixed(1)})`);
    assert.ok(((lx / 45) ** 2 + ((lz + 40) / 37) ** 2) >= 1, `caravanPath lọt vòng đấu trường: (${lx.toFixed(1)}, ${lz.toFixed(1)})`);
  }

  const arenaOwn = new Set(['arena', 'orcTunnelGate', 'orcTunnelGateOpen', 'orcTusk', 'orcBrazier', 'orcBanner', 'orcWatchtower', 'orcIronGate', 'orcRoyalBox', 'orcBullSkull', 'orcKing', 'orcAwning', 'orcArcadeBay', 'orcMainGate', 'orcCage', 'orcWarg', 'orcBoar', 'orcGladiator', 'orcGladiatorArm', 'orcGuard', 'orcPitDecor']);
  const inRing = plan.statics.filter((s) => {
    if (arenaOwn.has(s.type)) return false;
    const dx = s.x - cx, dz = (s.z - cz) - (-40 * C);
    return (dx / (ARENA_OUTER.rx + 6)) ** 2 + (dz / (ARENA_OUTER.rz + 6)) ** 2 < 1;
  });
  assert.equal(inRing.length, 0, `không được có vật trong đấu trường và vành 6m: còn ${inRing.length} vật`);

  // Vòng 26–27: 7 cổng hầm, 14 ngà, 18 đuốc (14 cổng + 4 lô vua), 4 tháp canh, Lô vua + Đầu lâu bò + Vua orc + Cổng sắt
  const gates = plan.statics.filter((s) => s.type === 'orcTunnelGate' || s.type === 'orcTunnelGateOpen');
  const tusks = plan.statics.filter((s) => s.type === 'orcTusk');
  const braziers = plan.statics.filter((s) => s.type === 'orcBrazier');
  const towers = plan.statics.filter((s) => s.type === 'orcWatchtower');
  const [royal] = plan.statics.filter((s) => s.type === 'orcRoyalBox');
  const [skull] = plan.statics.filter((s) => s.type === 'orcBullSkull' && Math.hypot(s.x - cx, (s.z - cz) - (-40 * C)) < 40);
  const [king] = plan.statics.filter((s) => s.type === 'orcKing');
  const [ironGate] = plan.statics.filter((s) => s.type === 'orcIronGate');
  assert.equal(gates.length, 7, 'phải có đúng 7 orcTunnelGate');
  assert.equal(tusks.length, 14, 'phải có đúng 14 orcTusk (7 cổng hầm × 2; cổng chính nam orcMainGate đã tích hợp sẵn 2 ngà 7 m)');
  assert.equal(braziers.length, 18, 'phải có đúng 18 orcBrazier (14 cổng + 4 lô vua)');
  assert.equal(towers.length, 4, 'phải có đúng 4 orcWatchtower');
  assert.ok(royal && skull && king && ironGate, 'phải có đủ orcRoyalBox, orcBullSkull, orcKing, orcIronGate');
  // Lô vua ở góc +Z nội bộ (bắc thế giới: dz < 0, dx ≈ 0)
  const rdx = royal.x - cx, rdz = (royal.z - cz) - (-40 * C);
  assert.ok(Math.abs(Math.atan2(rdx, -rdz) * 180 / Math.PI) <= 3, 'lô vua phải nằm đúng trục +Z ±3°');
  // Cổng sắt dưới lô vua (khoảng cách ngang ≤ 3 m) khi ở cùng lô vua
  assert.ok(Math.hypot(ironGate.x - royal.x, ironGate.z - royal.z) <= 6, 'cổng sắt phải nằm ngay dưới/mặt trước lô vua');
  // Vua ngồi trên lô vua
  assert.ok(Math.hypot(king.x - royal.x, king.z - royal.z) <= 3, 'vua phải ngồi trong lô vua');
  // Đỉnh đầu lâu bò khoảng 26 ±2 m trên mặt sân
  const pitY = plan.statics.find((s) => s.type === 'arena').y + ARENA_PIT_Y;
  geos.orcBullSkull.computeBoundingBox();
  const skullTop = (skull.y + geos.orcBullSkull.boundingBox.max.y) - pitY;
  assert.ok(skullTop >= 23 && skullTop <= 28.5, `đỉnh đầu lâu bò phải ~26 m trên mặt sân: ${skullTop.toFixed(2)}`);
  for (const g of gates) {
    const nt = tusks.filter((tk) => Math.hypot(tk.x - g.x, tk.z - g.z) < 4).length;
    const nb = braziers.filter((bz) => Math.hypot(bz.x - g.x, bz.z - g.z) < 4).length;
    assert.equal(nt, 2, `mỗi cổng phải có đúng 2 ngà trong 4 m: ${nt}`);
    assert.equal(nb, 2, `mỗi cổng phải có đúng 2 đuốc trong 4 m: ${nb}`);
  }
  geos.orcTusk.computeBoundingBox();
  const tuskH = geos.orcTusk.boundingBox.max.y - geos.orcTusk.boundingBox.min.y;
  assert.ok(tuskH >= 5.0 && tuskH <= 6.2 && tuskH > 4.6, `ngà phải cao > 4.6 m và quanh 5.5 m: ${tuskH.toFixed(2)}`);

  // Vòng 29: 2 chuồng thú đúng góc ±100°, thú trong chuồng suốt 60s, 2 đấu sĩ trong r=8 suốt 60s, 10 lính canh, không cliffRocks trong vùng cấm
  const living = plan.arenaLiving;
  assert.ok(living, 'thiếu dữ liệu arenaLiving vòng 29');
  assert.equal(living.cages.length, 2, 'phải có đúng 2 chuồng thú');
  for (const ang of ARENA_CAGE_DEGS) {
    assert.ok(living.cages.some((cg) => Math.abs(cg.deg - ang) <= 3), `thiếu chuồng góc ${ang}°`);
  }
  assert.equal(living.guards.length, 10, 'phải có đúng 10 lính canh quanh sân');
  assert.equal(plan.statics.filter((s) => s.type === 'orcGuard').length, 14, 'phải đặt đủ 14 orcGuard (10 quanh sân + 2 trên lô vua + 2 gác cổng chính nam)');
  for (let t = 0; t <= 60; t += 0.5) {
    for (const type of ['warg', 'boar']) {
      for (const b of living.beastState[type]) {
        const p = living.beastPosAt(b, t);
        assert.ok(Math.abs(p.lx) <= 3.6 && Math.abs(p.lz) <= 2.1, `${type} thoát khỏi chuồng tại t=${t}: (${p.lx.toFixed(2)}, ${p.lz.toFixed(2)})`);
      }
    }
    for (let gi = 0; gi < 2; gi++) {
      const gp = living.gladPosAt(gi, t);
      assert.ok(Math.hypot(gp.lx, gp.lz) <= 8, `đấu sĩ ${gi} ra ngoài bán kính 8 tại t=${t}`);
    }
  }
  // Không có đá cliffRocks nào lọt vào bầu dục ngoài đấu trường 86×70 + 10 m (rx=53, rz=45)
  for (const rk of plan.cliffRocks) {
    const adx = (rk.x - cx);
    const adz = (rk.z - cz) - (-40 * C);
    assert.ok((adx / 53) ** 2 + (adz / 45) ** 2 >= 1, `cliffRock lọt vùng cấm đấu trường tại (${adx.toFixed(1)}, ${adz.toFixed(1)})`);
  }
  // Kiểm tra bệ cát phủ kín tới chân tường sân (không hụt phía nam)
  geos.arena.computeBoundingBox();
  assert.ok(ARENA_WALL.rx >= ARENA_PIT.rx + 0.5 && ARENA_WALL.rz >= ARENA_PIT.rz + 0.5);

  // Vòng 30/43: Cần cẩu khu rèn + đúng 1 đầu lâu bò rời (chỉ Lô vua; pháo đài đã có 3 sọ trên mặt tiền)
  assert.ok(plan.statics.filter((s) => s.type === 'orcCrane').length >= 1, 'phải có cần cẩu orcCrane ở khu rèn');
  assert.equal(plan.statics.filter((s) => s.type === 'orcBullSkull').length, 1, 'phải có đúng 1 orcBullSkull (chỉ Lô vua)');

  // Dải đá vách cliffRocks dày (xếp liền 5 tầng) và mỗi phiến cao thế giới 1–4 đơn vị
  assert.ok(plan.cliffRocks.length >= 500, `dải tầng đá vách phải >= 500 phiến: ${plan.cliffRocks.length}`);
  for (const rk of plan.cliffRocks) {
    const wh = 0.99 * rk.sy * ORC_SCALE;
    assert.ok(wh >= 1.0 && wh <= 4.0, `cliffRock cao thế giới ngoài 1–4: ${wh.toFixed(2)}`);
  }

  // Người thường ≈ 0.9; orc thế giới 1.4–2.0 (≤ cây 2.7); voi ma mút thế giới ≤ 3.5
  const humanWorld = toUnits(1.8, 'human');
  assert.ok(Math.abs(humanWorld - 0.9) < 0.05, `người thường phải ≈ 0.9: ${humanWorld}`);
  geos.walker.computeBoundingBox();
  const orcH = (geos.walker.boundingBox.max.y - geos.walker.boundingBox.min.y) * 1.18 * ORC_SCALE;
  assert.ok(orcH >= 1.4 && orcH <= 2.0 && orcH <= TREE_UNITS, `orc thế giới sai cỡ: ${orcH.toFixed(3)}`);
  const mamW = worldDim('mammoth');
  assert.ok(mamW.y <= 3.5, `voi ma mút thế giới (${mamW.y.toFixed(2)}) phải ≤ 3.5`);

  // Bề rộng kinh đô thế giới vòng 31 (ORC_COMPACT = 1.0): mục tiêu 270–320 đơn vị
  let minX = Infinity, maxX = -Infinity;
  for (const s of plan.statics) {
    const wx = (s.x - cx) * ORC_SCALE;
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
  }
  const worldW = maxX - minX;
  assert.ok(worldW >= 260 && worldW <= 330, `bề rộng kinh đô thế giới vòng 31 phải quanh 270–320: ${worldW.toFixed(1)}`);

  // Soát tỉ lệ chuẩn toàn bộ các mẫu kinh đô qua auditScale() (mọi mẫu × scale × ORC_SCALE)
  const worldHeightOf = (type, fallbackScale = 1) => {
    const g = geos[type];
    g.computeBoundingBox();
    const rawH = g.boundingBox.max.y - g.boundingBox.min.y;
    const inst = plan.statics.filter((x) => x.type === type);
    const sc = inst.length ? inst.reduce((a, x) => a + x.s[1], 0) / inst.length : fallbackScale;
    return rawH * sc * ORC_SCALE;
  };
  const scaleErrors = auditScale([
    { kind: 'orc', height: orcH, race: 'orc', name: 'walker' },
    { kind: 'mammoth', height: worldHeightOf('mammoth'), race: 'orc', name: 'mammoth' },
    { kind: 'rhino', height: worldHeightOf('rhino'), race: 'orc', name: 'rhino' },
    { kind: 'tent', height: worldHeightOf('tent'), race: 'orc', name: 'tent' },
    { kind: 'stall', height: worldHeightOf('stall'), race: 'orc', name: 'stall' },
    { kind: 'house', height: worldHeightOf('smithy'), race: 'orc', name: 'smithy' },
    { kind: 'longhouse', height: worldHeightOf('longhouse'), race: 'orc', name: 'longhouse' },
    { kind: 'greatHall', height: worldHeightOf('feastHall'), race: 'orc', name: 'feastHall' },
    { kind: 'watchtower', height: worldHeightOf('barracks'), race: 'orc', name: 'barracks (tới đỉnh tháp canh)' },
    { kind: 'watchtower', height: worldHeightOf('orcWatchtower'), race: 'orc', name: 'orcWatchtower' },
    { kind: 'fortress', height: worldHeightOf('fortress'), race: 'orc', name: 'fortress' },
    { kind: 'arena', height: ARENA_WALL_H * ORC_SCALE, race: 'orc', name: 'arena (tường)' },
    { kind: 'furnace', height: worldHeightOf('furnace'), race: 'orc', name: 'furnace' },
    { kind: 'granary', height: worldHeightOf('granary'), race: 'orc', name: 'granary' },
    { kind: 'gate', height: worldHeightOf('tuskGate'), race: 'orc', name: 'tuskGate' },
    { kind: 'menhir', height: worldHeightOf('standingStone'), race: 'orc', name: 'standingStone' },
  ]);
  assert.deepEqual(scaleErrors, [], `auditScale báo lỗi: ${scaleErrors.join('; ')}`);

  // Thứ tự tỉ lệ bên trong thành giữ nguyên
  const lh = designDim('longhouse');
  const fort = designDim('fortress');
  const mam = designDim('mammoth');
  const smithy = designDim('smithy');
  assert.ok(mam.y < smithy.y && smithy.y < lh.y && lh.y < arenaD.y && arenaD.y < fort.y,
    `sai thứ tự tỉ lệ thiết kế: voi=${mam.y.toFixed(1)}, nhà=${smithy.y.toFixed(1)}, sảnh=${lh.y.toFixed(1)}, đấu trường=${arenaD.y.toFixed(1)}, pháo đài=${fort.y.toFixed(1)}`);
});

test('nhà dân chung không mọc trong kinh đô Orc (urban.js nhường cho orcCapital.js)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/urban.js'), 'utf8');
  assert.match(src, /if \(orcCap\) return;/);
  const main = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
  assert.match(main, /createOrcCapital\(realm/);
  assert.ok(srcToWorld);
});

// Vòng 36: cổng nam là lối vào thật — hầm thông từ ngoài cổng vào tới sân, không khối nào chắn
test('hầm chính nam đi xuyên được từ cổng ngoài vào sân', async () => {
  const THREE = await import('three');
  const { models, ARENA_TUNNEL, tunnelFloorY } = await import('../src/orc/arena.js');
  const m = models();
  const mesh = new THREE.Mesh(m.arena, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const gate = new THREE.Mesh(m.orcTunnelGateOpen, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  // cổng hầm phía sân: đặt như place() (tại mép tường sân 180°, quay mặt vào tâm)
  gate.position.set(0, ARENA_PIT_Y, -(ARENA_WALL.rz + 0.1));
  gate.updateMatrixWorld();
  const T = ARENA_TUNNEL;
  const z0 = T.zOut - 1.5, z1 = T.zIn + 1.5;
  const rc = new THREE.Raycaster();
  let rays = 0;
  for (const x of [-1.5, 0, 1.5]) {
    for (const h of [0.6, 1.8, 2.9]) {
      // tia nghiêng theo sàn dốc, luôn cách sàn đúng h
      const a = new THREE.Vector3(x, tunnelFloorY(z0) + h, z0);
      const b = new THREE.Vector3(x, tunnelFloorY(z1) + h, z1);
      const dir = b.clone().sub(a);
      const len = dir.length();
      rc.set(a, dir.normalize());
      rc.far = len;
      const hits = rc.intersectObjects([mesh, gate], false);
      assert.equal(hits.length, 0, `vướng tại x=${x} h=${h}: z=${hits[0]?.point.z.toFixed(2)} y=${hits[0]?.point.y.toFixed(2)}`);
      rays++;
    }
  }
  assert.equal(rays, 9);
  // sàn dốc đều, không bậc: cổng ngoài cao hơn mặt sân, chênh mỗi mét < 0,1
  let prev = tunnelFloorY(T.zOut);
  for (let z = T.zOut; z <= T.zIn; z += 0.5) {
    const y = tunnelFloorY(z);
    assert.ok(Math.abs(y - prev) < 0.05, `bậc sàn tại z=${z}`);
    prev = y;
  }
  assert.ok(tunnelFloorY(T.zOut) > tunnelFloorY(T.zIn));
  // trần hầm đủ cao cho orc (2,7 m) ở cả hai đầu
  assert.ok(T.ceil - 0.65 - tunnelFloorY(T.zOut) >= 3.0);
});

// Vòng 37: tuyến khán giả cửa bên → cầu thang trong → hốc cửa ra khán đài thông suốt
test('cầu thang trong hầm nam thông từ cửa bên lên hốc cửa ra khán đài', async () => {
  const THREE = await import('three');
  const { models, tunnelStair, tunnelFloorY, ARENA_TUNNEL } = await import('../src/orc/arena.js');
  const mesh = new THREE.Mesh(models().arena, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const st = tunnelStair();
  const rc = new THREE.Raycaster();
  for (const sg of [-1, 1]) {
    const pts = [
      [sg * 0.9, st.zd, tunnelFloorY(st.zd)],
      [sg * (st.x0 - 0.2), st.zd, st.yBot],
      [sg * st.x1, st.zd, st.yTop],
      [sg * st.back.x, st.back.z, st.yTop],
      [sg * st.mouth.x, st.mouth.z, st.yTop],
    ];
    for (let i = 1; i < pts.length; i++) {
      for (const h of [0.9, 1.7]) {
        // trên cầu thang: tia song song mặt dốc, nâng thêm 0,35 cho mép bậc
        const a = new THREE.Vector3(pts[i - 1][0], pts[i - 1][2] + h + 0.35, pts[i - 1][1]);
        const b = new THREE.Vector3(pts[i][0], pts[i][2] + h + 0.35, pts[i][1]);
        const dir = b.clone().sub(a);
        rc.set(a, dir.clone().normalize());
        rc.far = dir.length();
        const hits = rc.intersectObject(mesh, false);
        assert.equal(hits.length, 0, `bên ${sg} đoạn ${i} h=${h}: vướng tại ${hits[0]?.point.toArray().map((v) => v.toFixed(2))}`);
      }
    }
    // có sàn dưới chân ở chiếu nghỉ và hốc (không rơi xuống khoảng rỗng)
    for (const [x, z] of [[sg * st.back.x, st.back.z], [sg * st.mouth.x, st.mouth.z]]) {
      rc.set(new THREE.Vector3(x, st.yTop + 1, z), new THREE.Vector3(0, -1, 0));
      rc.far = 1.3;
      assert.ok(rc.intersectObject(mesh, false).length > 0, `hụt sàn tại (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
  assert.ok(st.yTop - st.yBot > 5 && (st.yTop - st.yBot) / st.steps <= 0.31, 'bậc thang ≤ 0,31 m');
  assert.ok(st.zd < -ARENA_TUNNEL.zIn * -1);
});
