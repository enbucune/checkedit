import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, LAND, circling, meadowOk, pastureModels, planPastureCell } from '../src/pasture.js';

const meadow = (extra = {}, farm = 0) => ({
  heightAt: () => 2,
  masksAt: () => ({ forest: 0, cold: 0, desert: 0, river: 0, road: 0, red: 0, ...extra }),
  farmAt: () => farm,
});
// làng ở gốc toạ độ, xét các ô trong vành 45..160
const plans = (land, ctx = {}) => {
  const out = [];
  for (let cx = -4; cx < 4; cx++) for (let cz = -4; cz < 4; cz++) out.push(planPastureCell(cx, cz, { clearings: [{ x: 0, z: 0, r: 11 }], ...ctx, land }));
  return out.filter((p) => p.length);
};

test('bãi chăn trâu xác định và dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.farmAt, 'function');
  assert.deepEqual(plans(meadow()), plans(meadow()));
});

test('bãi chăn trâu chỉ ở bãi cỏ trống gần làng', () => {
  assert.ok(plans(meadow()).length >= 2);
  for (const mask of [{ forest: 0.5 }, { desert: 0.5 }, { river: 0.2 }, { road: 0.3 }, { cold: 0.8 }]) assert.equal(plans(meadow(mask)).length, 0, JSON.stringify(mask));
  assert.equal(plans(meadow({}, 0.5)).length, 0, 'không chăn trâu trên ruộng');
  assert.equal(plans(meadow(), { clearings: [{ x: 5000, z: 0 }] }).length, 0);
  assert.equal(plans(meadow(), { avoid: () => true }).length, 0);
  const steep = { ...meadow(), heightAt: (x) => x * 0.5 };
  assert.equal(meadowOk(10, 10, steep), false);
});

test('mỗi bãi có trâu, đủ loại chi tiết, không chồng lên nhau', () => {
  const all = plans(meadow());
  for (const items of all) {
    assert.ok(items.some((it) => it.type === 'buffaloRider'), 'thiếu em bé cưỡi trâu');
    const ground = items.filter((it) => it.type !== 'egretFlight');
    for (let i = 0; i < ground.length; i++)
      for (let j = i + 1; j < ground.length; j++) assert.ok(Math.hypot(ground[i].x - ground[j].x, ground[i].z - ground[j].z) > 0.4);
  }
  const seen = new Set(all.flat().map((it) => it.type));
  for (const t of Object.keys(CAPS)) assert.ok(seen.has(t), `thiếu ${t}`);
  const models = pastureModels();
  models.kiteFlyer.computeBoundingBox();
  assert.ok(models.kiteFlyer.boundingBox.max.y > 12, 'diều phải bay cao');
});

test('cò bay vòng tròn quanh tâm bãi theo hướng tiếp tuyến', () => {
  const [x0, , z0] = circling(0, 8, 0, 0, 0);
  const [x1, , z1, dir] = circling(0, 8, 0, 0, 0.1);
  assert.ok(Math.abs(Math.hypot(x0, z0) - 9) < 1e-9);
  const vx = x1 - x0, vz = z1 - z0;
  const fx = Math.sin(dir), fz = Math.cos(dir);
  assert.ok((vx * fx + vz * fz) / Math.hypot(vx, vz) > 0.95, 'cò phải bay về phía trước');
});

test('chỉ dựng bãi chăn trâu ở làng nghề herding hoặc rice', () => {
  assert.equal(plans(meadow(), { clearings: [{ x: 0, z: 0, r: 11, roles: new Set(['farming']) }] }).length, 0);
  assert.ok(plans(meadow(), { clearings: [{ x: 0, z: 0, r: 11, roles: new Set(['herding']) }] }).length >= 2);
  assert.ok(plans(meadow(), { clearings: [{ x: 0, z: 0, r: 11, roles: new Set(['rice']) }] }).length >= 2);
});
