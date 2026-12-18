import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, CELL, RING, GROUND, LAND, odoriModels, planOdoriCell } from '../src/bonodori.js';

const flat = (extra = {}) => ({
  heightAt: () => 2,
  masksAt: (x, z) => ({ forest: 0, cold: 0, desert: 0, river: 0, road: ((x % 1000) + 1500) % 1000 - 500 > 5 && Math.abs(z) < 2 ? 1 : 0, ...extra }),
});
const villages = Array.from({ length: 60 }, (_, i) => ({ x: i * 1000, z: 0, r: 11 }));
const all = (l, ctx = {}) => {
  const out = [];
  for (const v of ctx.clearings ?? villages)
    for (let cx = Math.floor((v.x - 80) / CELL); cx <= Math.floor((v.x + 80) / CELL); cx++)
      for (let cz = -3; cz <= 2; cz++) out.push(...planOdoriCell(cx, cz, { clearings: [v], ...ctx, land: l }));
  return out;
};

test('hội xác định, dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.masksAt, 'function');
  assert.deepEqual(all(flat()), all(flat()));
});

test('khoảng một phần năm làng có hội, mỗi hội đúng một lầu trống, đủ chi tiết, không trên đường', () => {
  const items = all(flat());
  const towers = items.filter((it) => it.type === 'yagura');
  const yards = items.filter((it) => it.type === 'odoriGround');
  assert.ok(yards.length >= 6 && yards.length <= 25, `số bãi hội ${yards.length}`);
  assert.equal(towers.length, yards.length);
  for (const t of Object.keys(CAPS)) assert.ok(items.some((it) => it.type === t), `thiếu ${t}`);
  for (const y of yards) {
    const d = Math.hypot(((y.x % 1000) + 1500) % 1000 - 500, y.z);
    assert.ok(Math.abs(d - RING) < 1, 'bãi hội phải cách tâm làng RING');
  }
  for (const it of items) {
    const lx = ((it.x % 1000) + 1500) % 1000 - 500;
    assert.ok(!(lx > 5 && Math.abs(it.z) < 2), `${it.type} nằm trên đường`);
  }
});

test('không có hội ở sa mạc, vùng lạnh, trên sông, đất dốc hay chỗ avoid chặn', () => {
  assert.equal(all(flat({ desert: 0.6 })).length, 0);
  assert.equal(all(flat({ cold: 0.6 })).length, 0);
  assert.equal(all(flat({ river: 0.3 })).length, 0);
  assert.equal(all(flat(), { avoid: () => true }).length, 0);
  const steep = { heightAt: (x, z) => 2 + Math.abs(z) * 0.3 + (((x % 1000) + 1500) % 1000) * 0.3, masksAt: flat().masksAt };
  assert.equal(all(steep).length, 0);
});

test('mẫu đứng trên mặt đất, người múa lệch tâm thành vòng, dây đèn cao hơn đầu người', () => {
  const m = odoriModels();
  for (const t of Object.keys(CAPS)) {
    m[t].computeBoundingBox();
    assert.ok(m[t].boundingBox.min.y > (t === 'odoriGround' ? -1.3 : -0.05), `${t} lún ${m[t].boundingBox.min.y}`);
  }
  assert.ok(m.dancerOut.boundingBox.max.x > 7, 'vòng múa ngoài phải rộng');
  assert.ok(m.lanternLines.boundingBox.max.y > 7.5);
  assert.ok(m.yagura.boundingBox.max.y > 7.5, 'lầu phải có cột treo dây đèn');
});

test('chỉ làng lễ hội có sân bằng ngay bên đầu phố', () => {
  const c = { x: 0, z: 0, r: 13, kind: 'village', axis: Math.PI / 3 };
  const build = (role, extra = {}) => all(flat({ road: 0 }), { clearings: [{ ...c, roles: new Set([role]), ...extra }] });
  assert.deepEqual(build('farming'), []);
  assert.deepEqual(build('festival', { kind: 'hamlet' }), []);
  const items = build('festival'), yard = items.find(p => p.type === 'odoriGround');
  const along = yard.x * Math.cos(c.axis) + yard.z * Math.sin(c.axis);
  const side = -yard.x * Math.sin(c.axis) + yard.z * Math.cos(c.axis);
  assert.ok(Math.abs(along) > c.r && Math.abs(along) < c.r + 22);
  assert.ok(Math.abs(side) > GROUND && Math.abs(side) < GROUND + 7);
  assert.ok(items.every(p => Math.hypot(p.x, p.z) > c.r));
});
