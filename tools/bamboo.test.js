import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, CELL, LAND, RING, bambooModels, planBambooCell, villageRing } from '../src/bamboo.js';

const flat = (extra = {}, roadAt = () => 0) => ({
  heightAt: () => 3,
  masksAt: (x, z) => ({ forest: 0, cold: 0, desert: 0, river: 0, road: roadAt(x, z), ...extra }),
});
// tìm một làng mà vòng tre không bị bỏ ngẫu nhiên
const village = (land) => {
  for (let i = 0; i < 40; i++) {
    const c = { x: 37 + i * 211, z: -59 + i * 97, r: 11 };
    if (villageRing(c, land).length) return c;
  }
  throw new Error('không làng nào có lũy tre');
};

test('lũy tre xác định theo làng và dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.heightAt, 'function');
  const land = flat(), c = village(land);
  assert.deepEqual(villageRing(c, land), villageRing(c, land));
});

test('bụi tre nằm trong dải vòng quanh làng, có lối hở, đủ loại', () => {
  const land = flat(), c = village(land);
  const ring = villageRing(c, land);
  const clumps = ring.filter((it) => it.type === 'bambooClump' || it.type === 'bambooYoung');
  assert.ok(clumps.length >= 15, `chỉ ${clumps.length} bụi`);
  for (const it of clumps) {
    const d = Math.hypot(it.x - c.x, it.z - c.z);
    assert.ok(d > RING[0] - 1.5 && d < RING[1] + 1.5, `bụi tre cách tâm ${d}`);
  }
  // có ít nhất một khoảng hở lớn (lối vào)
  const angles = clumps.map((it) => Math.atan2(it.z - c.z, it.x - c.x)).sort((a, b) => a - b);
  const gaps = angles.map((a, i) => (i ? a - angles[i - 1] : a + 2 * Math.PI - angles[angles.length - 1]));
  assert.ok(Math.max(...gaps) > 0.35, 'không có lối vào');
  const seen = new Set(ring.map((it) => it.type));
  for (const t of Object.keys(CAPS)) assert.ok(seen.has(t), `thiếu ${t}`);
});

test('không có tre ở sa mạc, vùng lạnh, trên đường hay dưới sông', () => {
  for (const mask of [{ desert: 0.6 }, { cold: 0.6 }]) {
    const land = flat(mask);
    for (let i = 0; i < 20; i++) assert.equal(villageRing({ x: i * 300, z: i * 170, r: 11 }, land).length, 0);
  }
  const c = village(flat());
  // đường chạy ngang phía đông làng: tre không đặt lên đường và chừa lối vào ở đó
  const road = flat({}, (x) => (x > c.x + 15 ? 1 : 0));
  for (const it of villageRing(c, road)) assert.ok(it.x <= c.x + 15, 'tre mọc trên đường');
  assert.equal(villageRing(c, flat({ river: 0.3 })).length, 0);
});

test('ô lưới chia vòng tre không trùng lặp, mẫu đứng trên mặt đất', () => {
  const land = flat(), c = village(land);
  let total = 0;
  for (let cx = Math.floor((c.x - 40) / CELL); cx <= Math.floor((c.x + 40) / CELL); cx++)
    for (let cz = Math.floor((c.z - 40) / CELL); cz <= Math.floor((c.z + 40) / CELL); cz++) total += planBambooCell(cx, cz, { clearings: [c], land }).length;
  assert.equal(total, villageRing(c, land).length);
  const models = bambooModels();
  for (const t of Object.keys(CAPS)) {
    models[t].computeBoundingBox();
    assert.ok(models[t].boundingBox.min.y > -0.5, `${t} lún`);
  }
  models.bambooClump.computeBoundingBox();
  assert.ok(models.bambooClump.boundingBox.max.y > 6, 'tre phải cao vút');
});

test('chỉ trồng lũy tre ở làng nghề forestry thuộc vùng ấm', () => {
  const land = flat(), c = village(land);
  const cx = Math.floor(c.x / CELL), cz = Math.floor(c.z / CELL);
  const countInRange = (clearing) => {
    let total = 0;
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let z = cz - 1; z <= cz + 1; z++) total += planBambooCell(x, z, { clearings: [clearing], land }).length;
    return total;
  };
  assert.equal(countInRange({ ...c, roles: new Set(['farming']), region: 4 }), 0);
  assert.equal(countInRange({ ...c, roles: new Set(['forestry']), region: 1 }), 0);
  assert.ok(countInRange({ ...c, roles: new Set(['forestry']), region: 4 }) > 0);
});
