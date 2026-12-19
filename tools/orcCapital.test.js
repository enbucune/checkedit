import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { world, srcToWorld } from '../src/world.js';
import { layoutOrcCapital, orcModels } from '../src/orcCapital.js';

const ROOT = path.resolve(import.meta.dirname, '..');

// Thế giới giả phẳng (cao 6, không sông) nhưng dùng đúng danh sách thành phố thật
function fakeWorld(t) {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/world.json'), 'utf8'));
  const saved = { ...world };
  t.after(() => {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  });
  const W = 64;
  Object.assign(world, {
    W,
    H: W,
    sizeX: 2400,
    sizeZ: 2400,
    unitsPerSrcPx: 2400 / meta.srcWidth,
    heights: new Float32Array(W * W).fill(6),
    mask0: new Uint8Array(W * W * 4),
    mask1: new Uint8Array(W * W * 4),
    regionIds: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
    meta: { ...meta, roads: [] },
  });
  return meta;
}

test('kinh đô Orc 石州: đủ các khu theo ảnh tham khảo, đúng phía so với tâm', (t) => {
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
  const [[fx, fz]] = one('fortress');
  assert.ok(fx > 20 && fz < -25, 'pháo đài ở đông bắc');
  const [[ax, az]] = one('arena');
  assert.ok(Math.abs(ax) < 20 && az < -25, 'đấu trường giữa phía bắc');
  assert.ok(one('furnace').every(([x]) => x < -40), 'lò rèn ở phía tây');
  assert.ok(one('granary').every(([x]) => x > 30), 'kho tròn ở phía đông nam');
  assert.ok(one('standingStone').every(([x]) => x > 60), 'vòng đá dựng ở phía đông');
  assert.ok(one('longhouse').length >= 4, 'ít nhất 4 nhà dài quanh đấu trường');
  assert.ok(one('stall').length + one('tent').length >= 80, 'chợ lều dày đặc');
  for (const type of ['feastHall', 'pool', 'mine', 'rail', 'archSpan', 'coveredSpan', 'field', 'mammoth', 'waterfall', 'banner', 'smithy']) one(type);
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

test('nhà dân chung không mọc trong kinh đô Orc (urban.js nhường cho orcCapital.js)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/urban.js'), 'utf8');
  assert.match(src, /if \(orcCap\) return;/);
  const main = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
  assert.match(main, /createOrcCapital\(realm/);
  assert.ok(srcToWorld);
});
