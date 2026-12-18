import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, CELL, LAND, planSaltCell, saltModels, seaward, walkOffset } from '../src/saltfields.js';

// bờ biển thẳng: x < 0 là biển sâu, x >= 0 là bãi phẳng cao 0.6
const coast = (extra = {}) => ({
  heightAt: (x) => (x < 0 ? -2 : 0.6),
  masksAt: () => ({ forest: 0, cold: 0, desert: 0, river: 0, road: 0, ...extra }),
});
const cellsNearCoast = () => {
  const out = [];
  for (let cz = -20; cz < 20; cz++) out.push([0, cz]);
  return out;
};
const saltVillages = () => cellsNearCoast().map(([cx, cz]) => ({
  x: cx * CELL + 65, z: cz * CELL + 20, r: 10, roles: new Set(['salt']),
}));
const plansFor = (land, ctx = {}) =>
  cellsNearCoast().map(([cx, cz]) => planSaltCell(cx, cz, { clearings: saltVillages(), ...ctx, land }));

test('ruộng muối xác định theo ô và dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.heightAt, 'function');
  assert.equal(typeof LAND.masksAt, 'function');
  const land = coast();
  const clearings = [{ x: 65, z: 3 * CELL + 20, r: 10, roles: new Set(['salt']) }];
  assert.deepEqual(planSaltCell(0, 3, { land, clearings }), planSaltCell(0, 3, { land, clearings }));
});

test('ruộng muối chỉ có ở bờ biển phẳng, không ở rừng, vùng lạnh, sông, trong làng hay xa biển', () => {
  const found = plansFor(coast()).filter((p) => p.length);
  assert.ok(found.length >= 3, `chỉ ${found.length} ô có ruộng muối`);
  for (const mask of [{ forest: 0.6 }, { cold: 0.6 }, { river: 0.2 }, { road: 0.3 }]) {
    assert.equal(plansFor(coast(mask)).filter((p) => p.length).length, 0, JSON.stringify(mask));
  }
  const inland = { heightAt: () => 0.6, masksAt: coast().masksAt };
  assert.equal(plansFor(inland).filter((p) => p.length).length, 0);
  const village = cellsNearCoast().map(([cx, cz]) => ({ x: cx * CELL + 20, z: cz * CELL + 20, r: 40 }));
  assert.equal(plansFor(coast(), { clearings: village }).filter((p) => p.length).length, 0);
});

test('ô ruộng nằm trên đất liền, hướng biển đúng, đủ loại chi tiết', () => {
  const land = coast();
  assert.ok(Math.abs(Math.sin(seaward(10, 0, land).yaw) + 1) < 1e-6, 'biển ở phía -x');
  const seen = new Set();
  for (const items of plansFor(land)) {
    for (const it of items) {
      seen.add(it.type);
      assert.ok(it.x >= 0, `${it.type} nằm dưới biển`);
      if (it.type.startsWith('pan')) assert.ok(Math.abs(it.y - 0.61) < 1e-6);
    }
    const pans = items.filter((it) => it.type.startsWith('pan'));
    if (items.length) assert.ok(pans.length >= 6);
    for (const [t, n] of Object.entries(items.reduce((a, it) => ((a[it.type] = (a[it.type] ?? 0) + 1), a), {}))) assert.ok(n <= CAPS[t]);
  }
  for (const t of ['panBrine', 'panSalt', 'saltPile', 'saltShed', 'saltBasket', 'saltRake', 'saltRaker', 'saltCarrier']) assert.ok(seen.has(t), `thiếu ${t}`);
  const models = saltModels();
  for (const t of Object.keys(CAPS)) {
    models[t].computeBoundingBox();
    assert.ok(models[t].boundingBox.min.y > -0.12, `${t} lún xuống đất`);
  }
});

test('người gánh đi qua lại và quay đầu ở hai đầu đường', () => {
  const xs = [], dirs = new Set();
  for (let t = 0; t < 14; t += 0.25) {
    const [off, dir] = walkOffset(t, 0.3, 5, 0.55);
    xs.push(off);
    dirs.add(dir);
  }
  assert.ok(Math.max(...xs) > 4.5 && Math.min(...xs) < -4.5);
  assert.deepEqual([...dirs].sort(), [-1, 1]);
});

test('chỉ dựng ruộng muối ở làng có vai trò salt', () => {
  const farming = cellsNearCoast().map(([cx, cz]) => ({
    x: cx * CELL + 65, z: cz * CELL + 20, r: 10, roles: new Set(['farming']),
  }));
  assert.equal(plansFor(coast(), { clearings: farming }).filter((p) => p.length).length, 0);
  assert.ok(plansFor(coast()).filter((p) => p.length).length >= 3);
});
