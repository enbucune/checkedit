import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { world, srcToWorld } from '../src/world.js';
import { sculptCities, ORC_CLIFF, orcCliffZ, ORC_RIVER, distance } from '../src/atlas.js';
import { layoutOrcCapital, orcModels } from '../src/orcCapital.js';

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
  const at = (type) => plan.statics.filter((s) => s.type === type).map((s) => [s.x - cx, s.z - cz]);
  const one = (type) => {
    const list = at(type);
    assert.ok(list.length > 0, `thiếu ${type}`);
    return list;
  };
  // Pháo đài chúa trên gò đá đông bắc (x ≈ +120, z ≈ -95)
  const [[fx, fz]] = one('fortress');
  assert.ok(fx > 95 && fx < 145 && fz < -75 && fz > -115, `pháo đài sai vị trí: ${fx}, ${fz}`);
  // Đấu trường giữa phía bắc (x ≈ 0, z ≈ -75)
  const [[ax, az]] = one('arena');
  assert.ok(Math.abs(ax) < 20 && az < -55 && az > -95, `đấu trường sai vị trí: ${ax}, ${az}`);
  // 4 đại sảnh nhà dài quanh đấu trường
  assert.ok(one('longhouse').length >= 4, 'ít nhất 4 nhà dài quanh đấu trường');
  // Sảnh yến đỏ phía đông trung tâm (x ≈ +58, z ≈ -5)
  const [[fhx, fhz]] = one('feastHall');
  assert.ok(fhx > 40 && Math.abs(fhz) < 25, `sảnh yến sai vị trí: ${fhx}, ${fhz}`);
  // Vòng đá dựng trên gò đông (x ≈ +140, z ≈ -30)
  assert.ok(one('standingStone').every(([x, z]) => x > 120 && z < -10), 'vòng đá dựng ở gò đông');
  // Suối nóng bậc thang đông nam
  assert.ok(one('pool').every(([x, z]) => x > 105 && z > 5), 'suối nóng ở đông nam');
  // Khu mỏ – lò rèn tây nam
  assert.ok(one('furnace').every(([x, z]) => x < -55 && z > 35), 'lò luyện ở tây nam');
  // Bể nước xanh lục đặt ở khu mỏ – luyện (tây nam), không nằm giữa chợ
  assert.ok(one('waterTank').every(([x, z]) => x < -80 && z > 25), 'bể nước xanh lục phải ở khu mỏ tây nam');
  // Cửa mỏ ở sát mặt vách bậc đá xám tây nam (x ≈ -112 / -132)
  assert.ok(one('mine').every(([x]) => x < -108), 'cửa mỏ ở sườn tây nam');
  // Cầu gỗ có mái qua sông ở z ≈ +55 và cầu nhỏ ở z ≈ +12
  assert.ok(one('coveredSpan').every(([x, z]) => x > 35 && x < 95 && (Math.abs(z - 55) < 5 || Math.abs(z - 12) < 5)), 'cầu gỗ có mái sai vị trí');
  // Kho tròn bên kia sông (đông nam)
  assert.ok(one('granary').every(([x, z]) => x > 75 && z > 45), 'kho tròn ở đông nam');
  // Chợ lều dày đặc có trật tự theo ô phố quanh quảng trường
  assert.ok(one('stall').length + one('tent').length >= 160, 'chợ lều dày đặc (160+)');
  // Núi lửa đẩy ra xa đông bắc (cách tâm >= 450)
  const [[vx, vz]] = one('volcano');
  assert.ok(Math.hypot(vx, vz) >= 450 && vx > 200 && vz < -300, `núi lửa phải xa đông bắc: ${vx}, ${vz}`);
  // Đại doanh có cổng ngà, chậu lửa và tường thành
  assert.ok(one('tuskGate').every(([x, z]) => x < -40 && z < -40), 'cổng ngà đại doanh ở tây bắc');
  assert.equal(one('standingStone').length, 12, '12 cột đá dựng');
  assert.ok(one('pool').length >= 5, 'ít nhất 5 hồ suối nóng');
  assert.ok(one('mine').length >= 4, 'ít nhất 4 cửa hầm mỏ');
  assert.ok(one('granary').length >= 5, 'ít nhất 5 kho tròn');
  assert.ok(one('waterfall').length >= 4, 'ít nhất 4 thác nước');
  for (const type of ['barracks', 'waterTank', 'rhino', 'volcano', 'rail', 'archSpan', 'field', 'mammoth', 'waterfall', 'banner', 'smithy', 'wheelFrame']) one(type);
});

test('địa hình Orc: vách bắc, gò đông bắc, gò đông, sườn mỏ tây nam và nhánh sông có mask', (t) => {
  const W = 800, H = 800, sizeX = 2400, sizeZ = 2400; // cell ≈ 3 đơn vị, gần thế giới thật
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
  const sample = (dx, dz) => {
    const k = Math.max(0, Math.min(W - 1, Math.round(cx + (dx * W) / sizeX)));
    const j = Math.max(0, Math.min(H - 1, Math.round(cz + (dz * H) / sizeZ)));
    const idx = j * W + k;
    return { h: world.heights[idx], river: world.mask1[idx * 4 + 2] / 255 };
  };

  // Vách bắc: chân vách z ≈ -110, cao nguyên cao hơn nền ~18–22
  assert.ok(Math.abs(ORC_CLIFF.toe + 110) <= 2, 'chân vách ở z ≈ -110');
  const toe = orcCliffZ(0);
  const plat = sample(0, toe - 20);
  assert.ok(plat.h - base >= 17 && plat.h - base <= 24, `cao nguyên sai độ cao: ${plat.h - base}`);

  // Gò đá đông bắc (x ≈ +120, z ≈ -95) cao ~25, đỉnh phẳng
  const crag = sample(120, -95);
  assert.ok(crag.h - base >= 22, `gò đá đông bắc chưa đủ cao: ${crag.h - base}`);

  // Gò đông (x ≈ +140, z ≈ -30) cao ~12
  const eastHill = sample(140, -30);
  assert.ok(eastHill.h - base >= 10 && eastHill.h - base <= 15, `gò đông sai độ cao: ${eastHill.h - base}`);

  // Sườn mỏ tây nam (x -180…-110, z -20…+80) tăng dần về phía tây
  assert.ok(sample(-170, 30).h > sample(-135, 30).h + 2, 'sườn mỏ tây nam phải nâng bậc về tây');

  // Nhánh sông: đào lòng xuống dưới nền và có mask sông > 0.5 dọc đường ORC_RIVER
  assert.ok(ORC_RIVER.length >= 4);
  for (const [rx, rz] of [[90, -40], [70, 30], [45, 80]]) {
    const p = sample(rx, rz);
    assert.ok(p.river > 0.6, `thiếu mask sông tại (${rx}, ${rz}): ${p.river}`);
    assert.ok(p.h < base, `chưa đào lòng sông tại (${rx}, ${rz}): ${p.h} >= ${base}`);
  }
  // Lõi chợ, gò đông và suối nóng không bị ngập bởi sông cũ
  assert.ok(sample(0, 37).river < 0.1, 'giữa chợ không được dính mask sông cũ');
  assert.ok(sample(140, -30).river < 0.1, 'gò đông không được dính mask sông cũ');
  assert.ok(sample(130, 20).river < 0.1, 'suối nóng không được dính mask sông cũ');
  // Mask ruộng ô cờ trong shader (mask1 alpha) bị xóa phía nam chợ và khu mỏ
  const alphaAt = (dx, dz) => {
    const k = Math.max(0, Math.min(W - 1, Math.round(cx + (dx * W) / sizeX)));
    const j = Math.max(0, Math.min(H - 1, Math.round(cz + (dz * H) / sizeZ)));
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
  assert.ok(plan.statics.length < 2000, `quá nhiều vật: ${plan.statics.length}`);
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
  for (const target of ['arenaGate', 'bridgeWest', 'bridgeEast', 'fortressFoot', 'barracksGate', 'forgeYard', 'feastHall', 'springs', 'stones', 'farms', 'fields']) {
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
    const lx = s.x - cx, lz = s.z - cz;
    const gap = roadGap(lx, lz);
    assert.ok(gap >= 0.4, `${s.type} tại (${lx.toFixed(1)}, ${lz.toFixed(1)}) đè lên đường (gap=${gap.toFixed(2)})`);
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

test('nhà dân chung không mọc trong kinh đô Orc (urban.js nhường cho orcCapital.js)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/urban.js'), 'utf8');
  assert.match(src, /if \(orcCap\) return;/);
  const main = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
  assert.match(main, /createOrcCapital\(realm/);
  assert.ok(srcToWorld);
});
