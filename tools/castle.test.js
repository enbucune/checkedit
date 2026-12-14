import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, CELL, RING, LAND, castleModels, planCastleCell } from '../src/castle.js';

const flat = (extra = {}) => ({
  heightAt: () => 2,
  masksAt: (x, z) => ({ forest: 0, cold: 0, desert: 0, river: 0, road: ((x % 1000) + 1500) % 1000 - 500 > 5 && Math.abs(z) < 2 ? 1 : 0, ...extra }),
});
const villages = Array.from({ length: 80 }, (_, i) => ({ x: i * 1000, z: 0, r: 11 }));
const all = (l, ctx = {}) => {
  const out = [];
  for (const v of villages)
    for (let cx = Math.floor((v.x - 120) / CELL); cx <= Math.floor((v.x + 120) / CELL); cx++)
      for (let cz = -3; cz <= 2; cz++) out.push(...planCastleCell(cx, cz, { clearings: [v], ...ctx, land: l }));
  return out;
};

test('thành xác định, dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.masksAt, 'function');
  assert.deepEqual(all(flat()), all(flat()));
});

test('khoảng một phần năm làng có thành, mỗi thành một thiên thủ, đủ chi tiết, không trên đường', () => {
  const items = all(flat());
  const keeps = items.filter((it) => it.type === 'tenshu');
  const moats = items.filter((it) => it.type === 'moat');
  assert.ok(moats.length >= 6 && moats.length <= 28, `số thành ${moats.length}`);
  assert.equal(keeps.length, moats.length);
  for (const t of Object.keys(CAPS)) assert.ok(items.some((it) => it.type === t), `thiếu ${t}`);
  for (const m of moats) {
    const d = Math.hypot(((m.x % 1000) + 1500) % 1000 - 500, m.z);
    assert.ok(Math.abs(d - RING) < 1, 'thành phải cách tâm làng RING');
  }
  for (const it of items) {
    const lx = ((it.x % 1000) + 1500) % 1000 - 500;
    assert.ok(!(lx > 5 && Math.abs(it.z) < 2), `${it.type} nằm trên đường`);
  }
});

test('không có thành ở sa mạc, vùng lạnh, trên sông, đất dốc hay chỗ avoid chặn', () => {
  assert.equal(all(flat({ desert: 0.6 })).length, 0);
  assert.equal(all(flat({ cold: 0.6 })).length, 0);
  assert.equal(all(flat({ river: 0.3 })).length, 0);
  assert.equal(all(flat(), { avoid: () => true }).length, 0);
  const steep = { heightAt: (x, z) => 2 + Math.abs(z) * 0.3 + (((x % 1000) + 1500) % 1000) * 0.3, masksAt: flat().masksAt };
  assert.equal(all(steep).length, 0);
});

test('thiên thủ cao vượt tường thành, nền đá loe chân, hào nằm dưới mặt đất', () => {
  const m = castleModels();
  for (const t of Object.keys(CAPS)) {
    m[t].computeBoundingBox();
    const floor = t === 'moat' || t === 'ishigaki' ? -2.1 : t === 'castleBridge' ? -0.9 : -0.05;
    assert.ok(m[t].boundingBox.min.y > floor, `${t} lún ${m[t].boundingBox.min.y}`);
  }
  assert.ok(m.tenshu.boundingBox.max.y > 17, `thiên thủ cao ${m.tenshu.boundingBox.max.y}`);
  assert.ok(m.ishigaki.boundingBox.max.x > 11.5, 'nền đá phải loe chân');
});
