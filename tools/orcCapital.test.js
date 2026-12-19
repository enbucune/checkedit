import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { world, srcToWorld } from '../src/world.js';
import { sculptCities, ORC_CLIFF, orcCliffZ, ORC_RIVER, distance } from '../src/atlas.js';
import { layoutOrcCapital, orcModels, createOrcCapital } from '../src/orcCapital.js';
import { ORC_SCALE, ORC_LAYOUT } from '../src/orc/common.js';
import { UNITS_PER_M } from '../src/worldScale.js';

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
  const K = plan.k;
  const at = (type) => plan.statics.filter((s) => s.type === type).map((s) => [(s.x - cx) / K, (s.z - cz) / K]);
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
  // Chợ lều dày đặc có trật tự theo đường vòng và ô phố
  assert.ok(one('stall').length + one('tent').length >= 160, 'chợ lều dày đặc (160+)');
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
  const cx = ((cap.x + pad) / meta.srcWidth) * W - 0.5;
  const cz = (cap.y / meta.srcHeight) * H - 0.5;
  const L = ORC_LAYOUT;
  const sample = (dx, dz) => {
    const k = Math.max(0, Math.min(W - 1, Math.round(cx + (dx * L * W) / sizeX)));
    const j = Math.max(0, Math.min(H - 1, Math.round(cz + (dz * L * H) / sizeZ)));
    const idx = j * W + k;
    return { h: world.heights[idx], river: world.mask1[idx * 4 + 2] / 255 };
  };

  // Vách bắc: chân vách thiết kế z ≈ -150, dốc gần đứng (chênh cao >= 15 đơn vị thế giới trong <= 8 đơn vị ngang)
  assert.ok(Math.abs(ORC_CLIFF.toe + 150) <= 2, 'chân vách ở z ≈ -150');
  const toe = orcCliffZ(0);
  const foot = sample(0, toe + 2);
  const top = sample(0, toe - 12);
  assert.ok(14 * L <= 8, 'khoảng ngang kiểm tra dốc phải <= 8 đơn vị');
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
  assert.ok(plan.statics.length >= 8652 && plan.statics.length < 15000, `số công trình vòng 23 phải >= 6× vòng 22 (~8652) và < 15000: ${plan.statics.length}`);
  const geos = orcModels();
  const types = new Set(plan.statics.map((s) => s.type));
  assert.ok(types.size <= 30, 'tối đa 30 loại mesh');
  for (const type of types) assert.ok(geos[type]?.attributes.position.count > 0, `mẫu ${type} rỗng`);
  for (const s of plan.statics) assert.ok(Number.isFinite(s.x + s.y + s.z + s.yaw), `${s.type} có tọa độ hỏng`);
});

test('mạng đường Orc: liên thông, cầu khớp nút, lều/sạp không đè đường, ray kết thúc ở bến quặng', (t) => {
  fakeWorld(t);
  const plan = layoutOrcCapital({ kingdoms: [] });
  const [cx, cz] = plan.center;
  const K = plan.k;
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
    const lx = (s.x - cx) / K, lz = (s.z - cz) / K;
    const gap = roadGap(lx, lz);
    assert.ok(gap >= 0.4, `${s.type} tại (${lx.toFixed(1)}, ${lz.toFixed(1)}) đè lên đường (gap=${gap.toFixed(2)})`);
  }
  // Quảng trường trống trước cổng nam đấu trường [0, 6] bán kính 14
  const inPlaza = plan.statics.filter((s) => Math.hypot((s.x - cx) / K, (s.z - cz) / K - 6) < 14);
  assert.equal(inPlaza.length, 0, `quảng trường trước cổng đấu trường phải trống: còn ${inPlaza.length} vật`);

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

test('tỉ lệ kinh đô Orc sau khi thu nhỏ theo ORC_SCALE khớp cây chung thế giới', (t) => {
  fakeWorld(t);
  assert.equal(ORC_SCALE, UNITS_PER_M, 'ORC_SCALE phải bằng UNITS_PER_M (0.2)');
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

  // Kiểm tra kích thước THẾ GIỚI = thiết kế × ORC_SCALE
  const arenaD = designDim('arena');
  const arenaW = worldDim('arena');
  assert.ok(arenaD.x >= 80 && arenaD.x <= 90 && arenaD.z >= 64 && arenaD.z <= 72, `đấu trường thiết kế sai cỡ: ${arenaD.x.toFixed(1)}×${arenaD.z.toFixed(1)}`);
  assert.ok(Math.abs(arenaW.x - arenaD.x * ORC_SCALE) < 1e-6);

  // Voi ma mút thế giới ≤ 1/3 cây thông chung lớn (3.6)
  const mamW = worldDim('mammoth');
  assert.ok(mamW.y <= 3.6 / 3, `voi ma mút thế giới (${mamW.y.toFixed(3)}) phải ≤ 1/3 cây thông chung lớn (1.2)`);

  // Người thế giới (walker gốc cao 1.7, scale 1.12..1.24) trong khoảng 0.3–0.45
  geos.walker.computeBoundingBox();
  const walkerH = (geos.walker.boundingBox.max.y - geos.walker.boundingBox.min.y) * 1.18 * ORC_SCALE;
  assert.ok(walkerH >= 0.3 && walkerH <= 0.45, `người thế giới sai cỡ: ${walkerH.toFixed(3)}`);

  // Bề rộng kinh đô thế giới (bounding box statics) 160–230 đơn vị
  const [cx, cz] = plan.center;
  let minX = Infinity, maxX = -Infinity;
  for (const s of plan.statics) {
    const wx = (s.x - cx) * ORC_SCALE;
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
  }
  const worldW = maxX - minX;
  assert.ok(worldW >= 160 && worldW <= 230, `bề rộng kinh đô thế giới phải trong 160–230: ${worldW.toFixed(1)}`);

  // Không có ô trống > 25×25 đơn vị thế giới bên trong tường ngoài
  const cell = 25;
  for (let wx = -80; wx <= 80; wx += cell) {
    for (let wz = -60; wz <= 60; wz += cell) {
      const dx = (wx + cell / 2) / ORC_LAYOUT, dz = (wz + cell / 2) / ORC_LAYOUT;
      if ((dx / 165) ** 2 + (dz / 120) ** 2 > 1 || dz < -118) continue;
      const count = plan.statics.filter((s) => {
        const sx = (s.x - cx) * ORC_SCALE, sz = (s.z - cz) * ORC_SCALE;
        return sx >= wx && sx < wx + cell && sz >= wz && sz < wz + cell;
      }).length;
      assert.ok(count > 0, `phát hiện ô trống 25×25 trong tường tại world (${wx}, ${wz})`);
    }
  }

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
