import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, CELL, RING, LAND, gardenModels, planGardenCell } from '../src/garden.js';

const flat = (extra = {}) => ({
  heightAt: () => 2,
  masksAt: (x, z) => ({ forest: 0, cold: 0, desert: 0, river: 0, road: ((x % 1000) + 1500) % 1000 - 500 > 5 && Math.abs(z) < 2 ? 1 : 0, ...extra }),
});
const villages = Array.from({ length: 50 }, (_, i) => ({ x: i * 1000, z: 0, r: 11 }));
const all = (l, ctx = {}) => {
  const out = [];
  for (const v of ctx.clearings ?? villages)
    for (let cx = Math.floor((v.x - 60) / CELL); cx <= Math.floor((v.x + 60) / CELL); cx++)
      for (let cz = -2; cz <= 1; cz++) out.push(...planGardenCell(cx, cz, { clearings: [v], ...ctx, land: l }));
  return out;
};

test('vườn Nhật xác định, dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.masksAt, 'function');
  assert.deepEqual(all(flat()), all(flat()));
});

test('khoảng một phần tư làng có vườn, đủ chi tiết, mỗi vườn đúng một ao, không trên đường', () => {
  const items = all(flat());
  const ponds = items.filter((it) => it.type === 'gardenPond');
  assert.ok(ponds.length >= 6 && ponds.length <= 25, `số vườn ${ponds.length}`);
  for (const t of Object.keys(CAPS)) assert.ok(items.some((it) => it.type === t), `thiếu ${t}`);
  assert.equal(items.filter((it) => it.type === 'koi').length, ponds.length * 6);
  for (const p of ponds) {
    const d = Math.hypot(((p.x % 1000) + 1500) % 1000 - 500, p.z);
    assert.ok(Math.abs(d - RING) < 1, 'vườn phải cách tâm làng RING');
  }
  for (const it of items) {
    const lx = ((it.x % 1000) + 1500) % 1000 - 500;
    assert.ok(!(lx > 5 && Math.abs(it.z) < 2), `${it.type} nằm trên đường`);
  }
});

test('không có vườn ở sa mạc, vùng lạnh, trên sông, đất dốc hay chỗ avoid chặn', () => {
  assert.equal(all(flat({ desert: 0.6 })).length, 0);
  assert.equal(all(flat({ cold: 0.6 })).length, 0);
  assert.equal(all(flat({ river: 0.3 })).length, 0);
  assert.equal(all(flat(), { avoid: () => true }).length, 0);
  const steep = { heightAt: (x, z) => 2 + Math.abs(z) * 0.3 + (((x % 1000) + 1500) % 1000) * 0.3, masksAt: flat().masksAt };
  assert.equal(all(steep).length, 0);
});

test('mẫu đứng trên mặt đất, cá koi lệch tâm để bơi vòng, cầu cong vồng lên', () => {
  const m = gardenModels();
  // lòng ao và đá cảnh cố ý cắm xuống đất để lấp chỗ đất dốc nhẹ
  for (const t of Object.keys(CAPS)) {
    m[t].computeBoundingBox();
    assert.ok(m[t].boundingBox.min.y > (t === 'gardenPond' ? -0.3 : -0.25), `${t} lún`);
  }
  assert.ok(m.koi.boundingBox.min.x > 1.5, 'koi phải lệch tâm');
  assert.ok(m.taikoBridge.boundingBox.max.y > 1.4, 'cầu phải cong vồng');
});

test('chỉ làng vườn cảnh có ao bên phố, chuyển sang phía đối diện khi vướng ruộng', () => {
  const c = { x: 0, z: 0, r: 20, kind: 'village', axis: 0, fields: [{ x: 0, z: RING }] };
  const build = (role, extra = {}) => all(flat(), { clearings: [{ ...c, roles: new Set([role]), ...extra }] });
  assert.deepEqual(build('farming'), []);
  assert.deepEqual(build('garden', { kind: 'hamlet' }), []);
  const items = build('garden'), pond = items.find(p => p.type === 'gardenPond');
  assert.ok(Math.abs(pond.x) < 1e-6 && Math.abs(pond.z + RING) < 1e-6);
  assert.ok(items.every(p => Math.hypot(p.x, p.z) > c.r));
});
