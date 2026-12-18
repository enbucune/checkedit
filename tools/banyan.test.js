import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPS, CELL, GATE_R, LAND, banyanModels, planBanyanCell, villageGate } from '../src/banyan.js';

// làng ở gốc toạ độ, đường đất chạy theo trục +x (dải |z| < 2, x > 5)
const land = (extra = {}) => ({
  heightAt: () => 2,
  masksAt: (x, z) => ({ forest: 0, cold: 0, desert: 0, river: 0, road: x > 5 && Math.abs(z) < 2 ? 1 : 0, ...extra }),
});
const all = (l, ctx = {}) => {
  const out = [];
  for (let cx = -3; cx <= 2; cx++) for (let cz = -3; cz <= 2; cz++) out.push(...planBanyanCell(cx, cz, { clearings: [{ x: 0, z: 0, r: 11 }], ...ctx, land: l }));
  return out;
};

test('cây đa đầu làng xác định và dùng LAND thật mặc định', () => {
  assert.equal(typeof LAND.masksAt, 'function');
  assert.deepEqual(all(land()), all(land()));
});

test('đầu làng ở đúng hướng đường đất, cây đa và quán nước hai bên đường', () => {
  const l = land();
  assert.ok(Math.abs(villageGate({ x: 0, z: 0 }, l)) < 0.2);
  const items = all(l);
  const trees = items.filter((it) => it.type === 'banyanTree');
  assert.equal(trees.length, 1, 'mỗi làng đúng một cây đa');
  const stall = items.find((it) => it.type === 'teaStall');
  assert.ok(stall, 'thiếu quán nước');
  assert.ok(trees[0].x > GATE_R - 4 && stall.x > GATE_R - 4, 'phải ở đầu làng phía đường');
  assert.ok(Math.sign(trees[0].z) !== Math.sign(stall.z), 'cây đa và quán nước phải ở hai bên đường');
  for (const it of items) assert.ok(!(it.x > 5 && Math.abs(it.z) < 2), `${it.type} nằm trên đường`);
  for (const t of ['banyanTree', 'banyanShrine', 'incense', 'teaStall', 'teaBench', 'elder']) assert.ok(items.some((it) => it.type === t), `thiếu ${t}`);
});

test('không có cây đa khi làng không có đường, ở sa mạc, vùng lạnh hay trên sông', () => {
  const noRoad = { heightAt: () => 2, masksAt: () => ({ forest: 0, cold: 0, desert: 0, river: 0, road: 0 }) };
  assert.equal(all(noRoad).length, 0);
  assert.equal(all(land({ desert: 0.6 })).length, 0);
  assert.equal(all(land({ cold: 0.6 })).length, 0);
  assert.equal(all(land({ river: 0.3 })).length, 0);
});

test('mẫu cây đa cao rộng, các mẫu đứng trên mặt đất, không vượt sức chứa', () => {
  const models = banyanModels();
  models.banyanTree.computeBoundingBox();
  const b = models.banyanTree.boundingBox;
  assert.ok(b.max.y > 7 && b.max.x - b.min.x > 10, 'cây đa phải cao và tán rộng');
  for (const t of Object.keys(CAPS)) {
    models[t].computeBoundingBox();
    assert.ok(models[t].boundingBox.min.y > -0.3, `${t} lún`);
  }
  assert.equal(CELL, 40);
});

test('chỉ làng có vai trò cây đa mới dựng cây và quán ở đầu phố gần đường hơn', () => {
  const c = { x: 0, z: 0, r: 13, kind: 'village', axis: Math.PI / 2 };
  const l = { ...land(), masksAt: (x, z) => ({ road: +(Math.abs(x) < 2 && z < -5), river: 0 }) };
  const build = (role, extra = {}) => all(l, { clearings: [{ ...c, roles: new Set([role]), ...extra }] });
  assert.deepEqual(build('farming'), []);
  assert.deepEqual(build('banyan', { kind: 'hamlet' }), []);
  const items = build('banyan'), tree = items.find(p => p.type === 'banyanTree'), stall = items.find(p => p.type === 'teaStall');
  assert.ok(tree.z < -c.r && stall.z < -c.r && tree.x * stall.x < 0);
  assert.ok(items.every(p => Math.hypot(p.x, p.z) > c.r));
});
