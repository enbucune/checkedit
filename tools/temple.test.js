import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, CELL, RING, LAND, templeModels, planTempleCell } from '../src/temple.js';

const flat = (extra = {}) => ({
  heightAt: () => 2,
  masksAt: (x, z) => ({ forest: 0, cold: 0, desert: 0, river: 0, road: ((x % 1000) + 1500) % 1000 - 500 > 5 && Math.abs(z) < 2 ? 1 : 0, ...extra }),
});
const villages = Array.from({ length: 60 }, (_, i) => ({ x: i * 1000, z: 0, r: 11 }));
const all = (l, ctx = {}) => {
  const out = [];
  for (const v of ctx.clearings ?? villages)
    for (let cx = Math.floor((v.x - 80) / CELL); cx <= Math.floor((v.x + 80) / CELL); cx++)
      for (let cz = -3; cz <= 2; cz++) out.push(...planTempleCell(cx, cz, { clearings: [v], ...ctx, land: l }));
  return out;
};

test('chùa xác định, dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.masksAt, 'function');
  assert.deepEqual(all(flat()), all(flat()));
});

test('khoảng một phần năm làng có chùa, mỗi chùa đúng một tháp, đủ chi tiết, không trên đường', () => {
  const items = all(flat());
  const towers = items.filter((it) => it.type === 'pagoda');
  const yards = items.filter((it) => it.type === 'templeYard');
  assert.ok(yards.length >= 6 && yards.length <= 25, `số chùa ${yards.length}`);
  assert.equal(towers.length, yards.length);
  for (const t of Object.keys(CAPS)) assert.ok(items.some((it) => it.type === t), `thiếu ${t}`);
  for (const y of yards) {
    const d = Math.hypot(((y.x % 1000) + 1500) % 1000 - 500, y.z);
    assert.ok(Math.abs(d - RING) < 1, 'chùa phải cách tâm làng RING');
  }
  for (const it of items) {
    const lx = ((it.x % 1000) + 1500) % 1000 - 500;
    assert.ok(!(lx > 5 && Math.abs(it.z) < 2), `${it.type} nằm trên đường`);
  }
});

test('không có chùa ở sa mạc, vùng lạnh, trên sông, đất dốc hay chỗ avoid chặn', () => {
  assert.equal(all(flat({ desert: 0.6 })).length, 0);
  assert.equal(all(flat({ cold: 0.6 })).length, 0);
  assert.equal(all(flat({ river: 0.3 })).length, 0);
  assert.equal(all(flat(), { avoid: () => true }).length, 0);
  const steep = { heightAt: (x, z) => 2 + Math.abs(z) * 0.3 + (((x % 1000) + 1500) % 1000) * 0.3, masksAt: flat().masksAt };
  assert.equal(all(steep).length, 0);
});

test('mẫu đứng trên mặt đất, tháp cao vượt chính điện, cánh hoa lệch khỏi gốc để xoay', () => {
  const m = templeModels();
  for (const t of Object.keys(CAPS)) {
    m[t].computeBoundingBox();
    assert.ok(m[t].boundingBox.min.y > (t === 'templeYard' ? -1.3 : -0.05), `${t} lún`);
  }
  assert.ok(m.pagoda.boundingBox.max.y > 18, `tháp cao ${m.pagoda.boundingBox.max.y}`);
  assert.ok(m.pagoda.boundingBox.max.y > m.hondo.boundingBox.max.y + 6);
  assert.ok(m.petals.boundingBox.max.x > 3, 'cánh hoa phải tỏa quanh tán');
});

test('chỉ làng chùa có sân trên sườn sau làng, tránh cả thửa ruộng thứ hai', () => {
  const c = { x: 0, z: 0, r: 19, kind: 'village', hill: { a: Math.PI / 2, rise: 3 } };
  const land = { ...flat(), heightAt: (x, z) => 2 + 0.02 * z };
  const fields = [{ x: -100, z: -100 }, { x: 0, z: RING }];
  const build = (role, extra = {}) => all(land, { clearings: [{ ...c, roles: new Set([role]), ...extra }] });
  assert.deepEqual(build('farming'), []);
  assert.deepEqual(build('temple', { kind: 'hamlet' }), []);
  const first = build('temple').find(p => p.type === 'templeYard');
  assert.ok(Math.abs(first.x) < 1e-6 && Math.abs(first.z - RING) < 1e-6);
  const items = build('temple', { fields });
  assert.equal(items.filter(p => p.type === 'templeYard').length, 1);
  assert.ok(items.every(p => p.z > 0 && Math.hypot(p.x, p.z) > c.r));
  assert.ok(items.every(p => Math.abs(p.x) > 2.3 || Math.abs(p.z - RING) > 2.3));
});
