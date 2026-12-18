import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, CELL, R0, R1, LAND, toriiModels, planToriiCell, hillside } from '../src/torii.js';

// làng ở gốc toạ độ, đường đất theo trục +x, đồi dốc lên về phía -x
const land = (extra = {}) => ({
  heightAt: (x) => 2 + Math.max(0, -x) * 0.08,
  masksAt: (x, z) => ({ forest: 0, cold: 0, desert: 0, river: 0, road: x > 5 && Math.abs(z) < 2 ? 1 : 0, ...extra }),
});
const villages = Array.from({ length: 40 }, (_, i) => ({ x: i * 1000, z: 0, r: 11 }));
const all = (l, ctx = {}) => {
  const out = [];
  for (const v of ctx.clearings ?? villages) {
    for (let cx = Math.floor((v.x - 90) / CELL); cx <= Math.floor((v.x + 90) / CELL); cx++)
      for (let cz = -3; cz <= 2; cz++) out.push(...planToriiCell(cx, cz, { clearings: [v], ...ctx, land: l }));
  }
  return out;
};
const shift = (l) => ({ heightAt: (x, z) => l.heightAt(((x % 1000) + 1500) % 1000 - 500, z), masksAt: (x, z) => l.masksAt(((x % 1000) + 1500) % 1000 - 500, z) });

test('đền torii xác định, dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.heightAt, 'function');
  assert.deepEqual(all(shift(land())), all(shift(land())));
});

test('đường torii leo lên sườn đồi, tránh hướng đường vào làng', () => {
  const l = land();
  const a = hillside({ x: 0, z: 0 }, l);
  assert.ok(Math.abs(Math.cos(a) + 1) < 0.1, 'phải đi về phía dốc lên (-x)');
  const items = all(shift(l));
  const halls = items.filter((it) => it.type === 'honden');
  assert.ok(halls.length >= 4 && halls.length <= 22, `số đền ${halls.length} không hợp lý (~30% làng)`);
  const gates = items.filter((it) => it.type === 'torii');
  assert.ok(gates.length / halls.length > 18, 'đường hầm torii phải dày');
  for (const t of Object.keys(CAPS)) if (t !== 'pilgrim') assert.ok(items.some((it) => it.type === t), `thiếu ${t}`);
  for (const it of items) {
    const lx = ((it.x % 1000) + 1500) % 1000 - 500;
    assert.ok(!(lx > 5 && Math.abs(it.z) < 2), `${it.type} nằm trên đường`);
  }
  // mỗi đền một điện, điện cao hơn chân đường
  for (const h of halls) assert.ok(h.y > 2 + R1 * 0.08 - 0.5);
});

test('không có đền ở sa mạc, vùng lạnh, trên sông hay chỗ avoid chặn', () => {
  assert.equal(all(shift(land({ desert: 0.6 }))).length, 0);
  assert.equal(all(shift(land({ cold: 0.6 }))).length, 0);
  assert.equal(all(shift(land({ river: 0.3 }))).length, 0);
  assert.equal(all(shift(land()), { avoid: () => true }).length, 0);
});

test('mẫu đứng trên mặt đất, torii nhỏ đủ cao để đi qua, cổng lớn to hơn', () => {
  const m = toriiModels();
  for (const t of Object.keys(CAPS)) {
    m[t].computeBoundingBox();
    assert.ok(m[t].boundingBox.min.y > -0.1, `${t} lún`);
  }
  assert.ok(m.torii.boundingBox.max.y > 2.2 && m.torii.boundingBox.max.x * 2 > 1.5);
  assert.ok(m.toriiBig.boundingBox.max.y > m.torii.boundingBox.max.y + 1);
  assert.ok(R1 - R0 > 20);
});

test('chỉ làng thần xã có bậc torii leo theo hướng đồi đã khảo sát', () => {
  const c = { x: 0, z: 0, r: 12, kind: 'village', hill: { a: Math.PI - 0.2, rise: 3 } };
  const build = (role, extra = {}) => all(land(), { clearings: [{ ...c, roles: new Set([role]), ...extra }] });
  assert.deepEqual(build('farming'), []);
  assert.deepEqual(build('shrine', { kind: 'hamlet' }), []);
  const items = build('shrine'), hall = items.find(p => p.type === 'honden');
  assert.ok(Math.abs(Math.atan2(hall.z, hall.x) - c.hill.a) < 1e-6);
  assert.ok(hall.y > items.find(p => p.type === 'toriiBig').y);
});
