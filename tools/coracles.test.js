import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, CELL, LAND, bob, coracleModels, planCoracleCell, seaward } from '../src/coracles.js';

// bờ biển thẳng: x < -8 biển sâu, -8..0 nước nông, x >= 0 bãi cát cao 0.5
const coast = (extra = {}) => ({
  heightAt: (x) => (x < -8 ? -3 : x < 0 ? -0.6 : 0.5),
  masksAt: () => ({ forest: 0, cold: 0, desert: 0, river: 0, road: 0, ...extra }),
});
const fishingVillages = () => {
  const out = [];
  for (let cz = -30; cz < 30; cz++) out.push({ x: 55, z: cz * CELL + 20, r: 10, roles: new Set(['fishing']) });
  return out;
};
const plans = (land, ctx = {}) => {
  const out = [];
  for (let cz = -30; cz < 30; cz++) out.push(planCoracleCell(0, cz, { clearings: fishingVillages(), ...ctx, land }));
  return out;
};

test('thuyền thúng xác định theo ô và dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.heightAt, 'function');
  const clearings = [{ x: 55, z: 5 * CELL + 20, r: 10, roles: new Set(['fishing']) }];
  assert.deepEqual(planCoracleCell(0, 5, { land: coast(), clearings }), planCoracleCell(0, 5, { land: coast(), clearings }));
});

test('thuyền thúng chỉ ở bãi biển, không ở rừng, vùng lạnh, chỗ bị tránh hay xa biển', () => {
  assert.ok(plans(coast()).filter((p) => p.length).length >= 5);
  for (const mask of [{ forest: 0.7 }, { cold: 0.7 }, { river: 0.3 }]) assert.equal(plans(coast(mask)).filter((p) => p.length).length, 0);
  assert.equal(plans(coast(), { avoid: () => true }).filter((p) => p.length).length, 0);
  const inland = { heightAt: () => 0.5, masksAt: coast().masksAt };
  assert.equal(plans(inland).filter((p) => p.length).length, 0);
});

test('thúng trên bãi nằm trên cát, thúng ngoài biển nổi trên chỗ nước sâu, đủ loại', () => {
  const land = coast();
  assert.ok(Math.abs(Math.sin(seaward(5, 0, land).yaw) + 1) < 1e-6);
  const seen = new Set();
  for (const items of plans(land)) {
    for (const it of items) {
      seen.add(it.type);
      if (['coracleSea', 'coracleRower', 'coracleCaster', 'netFloat'].includes(it.type)) {
        assert.ok(it.x < -8, `${it.type} ở chỗ nước nông`);
        assert.equal(it.y, 0);
      } else assert.ok(it.x >= 0, `${it.type} nằm dưới nước`);
    }
    for (const [t, n] of Object.entries(items.reduce((a, it) => ((a[it.type] = (a[it.type] ?? 0) + 1), a), {}))) assert.ok(n <= CAPS[t]);
  }
  for (const t of Object.keys(CAPS)) assert.ok(seen.has(t), `thiếu ${t}`);
  const models = coracleModels();
  for (const t of Object.keys(CAPS)) assert.ok(models[t].attributes.position.count > 0);
  assert.equal(CELL, 40);
});

test('thúng bập bềnh trong biên độ nhỏ và thay đổi theo thời gian', () => {
  const a = bob(0, 1), b = bob(2, 1);
  assert.notDeepEqual(a, b);
  for (let t = 0; t < 20; t += 0.5) for (const v of bob(t, 0.4).slice(0, 3)) assert.ok(Math.abs(v) <= 0.07 + 1e-9);
});

test('chỉ đặt thuyền thúng gần làng nghề fishing', () => {
  const farming = Array.from({ length: 60 }, (_, i) => ({
    x: 55, z: (i - 30) * CELL + 20, r: 10, roles: new Set(['farming']),
  }));
  assert.equal(plans(coast(), { clearings: farming }).filter((p) => p.length).length, 0);
  assert.ok(plans(coast()).filter((p) => p.length).length >= 5);
});
