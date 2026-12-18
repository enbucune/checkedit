import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, LAND, along, bridgeModels, crossing, planBridgeCell } from '../src/monkeybridge.js';

// lạch sông chạy dọc trục z, rộng 8 (|x| < 4), bờ cao 1.5; làng ở (40, 0)
const land = (width = 8, extra = {}) => ({
  heightAt: (x) => (Math.abs(x) < width / 2 ? -0.5 : 1.5),
  masksAt: (x) => ({ forest: 0, cold: 0, desert: 0, road: 0, river: Math.abs(x) < width / 2 ? 0.9 : 0, ...extra }),
});
const village = { clearings: [{ x: 40, z: 0, r: 11 }] };
const plansNear = (l, ctx = village) => {
  const out = [];
  for (let cx = -1; cx <= 0; cx++) for (let cz = -3; cz <= 2; cz++) out.push(planBridgeCell(cx, cz, { ...ctx, land: l }));
  return out.filter((p) => p.length);
};

test('cầu khỉ xác định và dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.heightAt, 'function');
  assert.deepEqual(plansNear(land()), plansNear(land()));
});

test('cầu bắc vuông góc qua lạch, hai đầu chạm hai bờ khô', () => {
  const cr = crossing(0, 5, land());
  assert.ok(Math.abs(Math.abs(cr.dx) - 1) < 1e-6, 'phải bắc theo hướng x');
  assert.ok(cr.width >= 7.5 && cr.width <= 9);
  assert.ok(Math.abs(cr.a[0]) > 4 && Math.abs(cr.b[0]) > 4 && Math.sign(cr.a[0]) !== Math.sign(cr.b[0]));
  const plans = plansNear(land());
  assert.ok(plans.length >= 1, 'không có cầu nào');
  for (const items of plans) {
    const spans = items.filter((it) => it.type === 'bridgeSpan');
    assert.ok(spans.length >= 4);
    const xs = spans.map((it) => it.x);
    assert.ok(Math.min(...xs) < -2.5 && Math.max(...xs) > 2.5, 'cầu phải băng qua cả lạch');
    for (const it of spans) assert.ok(it.y > -0.5 + 0.8, 'mặt cầu phải cao hơn mặt nước');
    assert.ok(items.some((it) => it.type === 'bridgeKid'));
  }
  const seen = new Set(plans.flat().map((it) => it.type));
  for (const t of Object.keys(CAPS)) assert.ok(seen.has(t), `thiếu ${t}`);
});

test('không bắc cầu khi lạch quá rộng, xa làng hay ở vùng lạnh', () => {
  assert.equal(plansNear(land(40)).length, 0);
  assert.equal(plansNear(land(), { clearings: [{ x: 600, z: 0, r: 11 }] }).length, 0);
  assert.equal(plansNear(land(8, { cold: 0.8 })).length, 0);
});

test('đường đi trên cầu võng xuống ở giữa và trở về hai đầu', () => {
  const span = { a: [-5, 2, 0], b: [5, 2, 0] };
  assert.deepEqual(along(span, 0), [-5, 2, 0]);
  assert.deepEqual(along(span, 1), [5, 2, 0]);
  assert.ok(along(span, 0.5)[1] < 2);
  const models = bridgeModels();
  for (const t of Object.keys(CAPS)) assert.ok(models[t].attributes.position.count > 0);
});

test('mỗi làng tối đa một cầu khỉ và bỏ qua xóm nhỏ', () => {
  assert.equal(plansNear(land(), { clearings: [{ x: 40, z: 0, r: 6, kind: 'hamlet', roles: new Set(['farming']) }] }).length, 0);
  assert.equal(plansNear(land(), { clearings: [{ x: 40, z: 0, r: 11, kind: 'village', roles: new Set(['farming']) }] }).length, 1);
});
