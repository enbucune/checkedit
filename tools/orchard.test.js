import assert from 'node:assert/strict';
import test from 'node:test';
import { CELL, CAPS, LAND, Orchard, orchardModels, planOrchardCell } from '../src/orchard.js';
import { CellScatter } from '../src/scatter.js';
import { heightAt, world } from '../src/world.js';

const village = { x: -6, z: 15, r: 7 };
const town = { x: 984, y: 527, wx: -24, wz: 15, radius: 22 };
const hill = {
  heightAt: (x, z) => 7 + 0.002 * ((x - 44) ** 2 + (z - 39) ** 2),
  masksAt: () => ({ cold: 0.1, desert: 0, river: 0, road: 0 }),
};
const fruitTypes = ['appleTree', 'orangeTree', 'peachTree'];
const allTypes = [...fruitTypes, 'ladder', 'fruitBasket', 'fencePost', 'fenceRails',
  'vinePost', 'grapeVine', 'teaBush', 'teaPicker', 'beehive', 'bee'];
const sample = (land = hill) => planOrchardCell(0, 0, { clearings: [village], land });
const ofType = (items, type) => items.filter(p => p.type === type);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearly = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) <= eps, `${a} khác ${b}`);

test('cùng seed dựng lại cùng vườn, kể cả sau khi ghé ô khác', () => {
  const land = { ...hill, heightAt: () => 5 };
  const ctx = { seed: 917, clearings: [village], land };
  const first = planOrchardCell(0, 0, ctx);
  const other = planOrchardCell(-1, 0, { ...ctx, clearings: [{ ...village, x: village.x - CELL }] });
  assert.ok(first.length && other.length);
  assert.ok(other.every(p => p.x >= -CELL && p.x < 0 && p.z >= 0 && p.z < CELL));
  assert.notDeepEqual(other.map(p => ({ ...p, x: p.x + CELL })), first);
  assert.deepEqual(planOrchardCell(0, 0, ctx), first);
  const reseeded = planOrchardCell(0, 0, { ...ctx, seed: 918 });
  assert.ok(reseeded.length);
  assert.notDeepEqual(reseeded, first);
});

test('vườn nằm ngoài khu nhà và ruộng có sẵn, gần clearing hoặc site theo tọa độ thế giới', () => {
  assert.ok(sample().length > 0);
  const items = planOrchardCell(0, 0, { sites: [town] }, hill);
  assert.ok(fruitTypes.every(type => ofType(items, type).length));
  assert.ok(items.every(p => Math.hypot(p.x - town.wx, p.z - town.wz) > town.radius));
  assert.deepEqual(planOrchardCell(0, 0, {}, hill), []);
  assert.deepEqual(planOrchardCell(6, -4, { sites: [town], clearings: [village] }, hill), []);
  assert.deepEqual(planOrchardCell(0, 0, { sites: [{ wx: 16, wz: 16, radius: 24 }] }, hill), []);
  const tree = ofType(sample(), 'appleTree')[0];
  const occupied = planOrchardCell(0, 0, { clearings: [{ ...village, field: tree }] }, hill);
  assert.ok(occupied.length > 0);
  assert.ok(occupied.every(p => Math.abs(p.x - tree.x) >= 2.3 || Math.abs(p.z - tree.z) >= 2.3));
});

test('loại đất ngập, lòng sông, sa mạc, tuyết, đường và vách dốc', () => {
  for (const [name, change] of Object.entries({
    sea: { heightAt: () => -0.1 }, river: { masksAt: () => ({ river: 0.9 }) },
    desert: { masksAt: () => ({ desert: 0.85 }) }, snow: { masksAt: () => ({ cold: 0.88 }) },
    alpine: { heightAt: () => 80 }, road: { masksAt: () => ({ road: 0.9 }) },
    cliff: { heightAt: (x, z) => 12 + 0.54 * (x - 16) + 0.55 * (z - 16) },
  })) assert.deepEqual(sample({ ...hill, ...change }), [], name);

  // Vệt nước hoặc tuyết cắt ngang một nhịp giàn mà không chạm hai chân cọc.
  const bay = ofType(sample(), 'grapeVine')[0];
  for (const patch of [
    { heightAt: (x, z) => distance({ x, z }, bay) < 0.45 ? -2 : hill.heightAt(x, z) },
    { masksAt: (x, z) => distance({ x, z }, bay) < 0.45 ? { cold: 1 } : {} },
  ]) {
    const mixed = sample({ ...hill, ...patch });
    assert.ok(ofType(mixed, 'appleTree').length > 0);
    assert.ok(mixed.every(p => distance(p, bay) >= 0.45));
    assert.ok(ofType(mixed, 'grapeVine').length < ofType(sample(), 'grapeVine').length);
  }
});

test('cây táo, cam, đào thẳng hàng, cách đều theo cả hai trục của lưới', () => {
  const items = sample(), rows = fruitTypes.map(type => ofType(items, type));
  assert.ok(rows.every(r => r.length === 3));
  const [a, b] = rows[0], step = distance(a, b);
  assert.ok(step > 2.4);
  const dx = (b.x - a.x) / step, dz = (b.z - a.z) / step;
  const along = p => (p.x - a.x) * dx + (p.z - a.z) * dz;
  const across = p => (p.z - a.z) * dx - (p.x - a.x) * dz;
  for (const row of rows) {
    row.sort((p, q) => along(p) - along(q));
    for (let j = 0; j < row.length; j++) {
      nearly(along(row[j]), j * step);
      nearly(across(row[j]), across(row[0]));
      nearly(row[j].y, hill.heightAt(row[j].x, row[j].z));
    }
  }
  const lanes = rows.map(row => across(row[0])).sort((p, q) => p - q);
  assert.ok(lanes[1] - lanes[0] > 2.4);
  nearly(lanes[1] - lanes[0], lanes[2] - lanes[1]);
  for (const prop of items.filter(p => p.type === 'ladder' || p.type === 'fruitBasket')) {
    assert.ok(Math.min(...rows.flat().map(tree => distance(prop, tree))) <= 1.1);
  }
});

test('luống chè và giàn nho uốn theo đường đồng mức trên sườn cong', () => {
  const items = sample(), bushes = ofType(items, 'teaBush');
  const rowIds = new Set(bushes.map(p => p.row));
  assert.equal(rowIds.size, 4);
  for (const id of rowIds) {
    const row = bushes.filter(p => p.row === id);
    assert.ok(row.length >= 5);
    const heights = row.map(p => hill.heightAt(p.x, p.z));
    assert.ok(Math.max(...heights) - Math.min(...heights) < 0.025);
    const [a] = row, b = row.at(-1), mid = row[Math.floor(row.length / 2)];
    const bend = Math.abs((b.x - a.x) * (mid.z - a.z) - (b.z - a.z) * (mid.x - a.x)) / distance(a, b);
    assert.ok(bend > 0.13, `luống chè chạy thẳng qua sườn cong: ${bend}`);
  }
  for (const picker of ofType(items, 'teaPicker')) {
    const nearest = Math.min(...bushes.map(p => distance(picker, p)));
    assert.ok(nearest > 0.7 && nearest < 1.3, 'người hái đứng trong lối giữa hai luống');
  }
  const posts = ofType(items, 'vinePost'), vines = ofType(items, 'grapeVine');
  assert.ok(vines.length >= 6);
  for (const bay of vines) {
    const ends = [-1, 1].map(dir => ({
      x: bay.x + dir * Math.cos(bay.yaw) * Math.cos(bay.rz) * bay.s,
      z: bay.z - dir * Math.sin(bay.yaw) * Math.cos(bay.rz) * bay.s,
    }));
    assert.ok(ends.every(end => posts.some(p => distance(p, end) < 1e-7)));
    nearly(hill.heightAt(ends[0].x, ends[0].z), hill.heightAt(ends[1].x, ends[1].z), 0.025);
  }
  const flat = sample({ ...hill, heightAt: () => 4 });
  assert.ok(ofType(flat, 'grapeVine').length && ofType(flat, 'appleTree').length);
  assert.equal(ofType(flat, 'teaBush').length, 0);
});

test('một ô vườn mẫu đủ cây, dụng cụ, giàn, người hái, tổ ong và ong', () => {
  const items = sample(), models = orchardModels();
  assert.deepEqual(new Set(items.map(p => p.type)), new Set(allTypes));
  assert.deepEqual(Object.keys(models).sort(), [...allTypes].sort());
  for (const type of allTypes) {
    const count = models[type].getAttribute('position').count;
    assert.ok(count > 0);
    for (const attr of ['normal', 'color', 'fx']) assert.equal(models[type].getAttribute(attr).count, count, type);
    assert.ok(ofType(items, type).length <= CAPS[type]);
  }
  for (const p of items) assert.ok(p.x >= 0 && p.z >= 0 && p.x < CELL && p.z < CELL);
  const hives = ofType(items, 'beehive');
  for (const bee of ofType(items, 'bee')) assert.ok(hives.some(h => distance(bee, h) < 1.5 && bee.y > h.y));
});

test('update(camera) dựng InstancedMesh có giới hạn, ong bay quanh tổ khi camera đứng yên', () => {
  const saved = { ...world }, W = 32, size = W * 8;
  Object.assign(world, {
    W, H: W, sizeX: size, sizeZ: size,
    heights: Float32Array.from({ length: W * W }, (_, i) => 9 + 0.09 * ((Math.floor(i / W) + 0.5) * 8 - size / 2)),
    mask0: new Uint8Array(W * W * 4), mask1: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
  });
  const grove = LAND.grove;
  LAND.grove = () => 0; // địa hình giả: không có lùm cây
  try {
    const layer = new Orchard({ clearings: [village] });
    assert.ok(layer instanceof CellScatter);
    const camera = { position: { x: 16, y: heightAt(16, 16) + 3, z: 16 } };
    layer.update(camera);
    for (let i = 0; layer.queue.length && i < 150; i++) layer.update(camera, 0);
    assert.equal(layer.queue.length, 0);
    layer.update(camera, 0);
    for (const [type, mesh] of Object.entries(layer.meshes)) {
      assert.ok(mesh.isInstancedMesh && mesh.count > 0 && mesh.count <= CAPS[type], type);
    }
    const positions = mesh => Array.from({ length: mesh.count }, (_, i) => {
      const m = mesh.instanceMatrix.array, start = i * 16 + 12;
      return { x: m[start], y: m[start + 1], z: m[start + 2] };
    });
    const bees = positions(layer.meshes.bee), hives = positions(layer.meshes.beehive);
    const pickerMatrices = layer.meshes.teaPicker.instanceMatrix.array.slice();
    layer.update(camera, 0.6);
    positions(layer.meshes.bee).forEach((p, i) => {
      assert.ok(distance(p, bees[i]) > 0.2);
      assert.ok(hives.some(h => distance(p, h) < 1.5 && p.y > h.y));
    });
    assert.deepEqual(layer.meshes.teaPicker.instanceMatrix.array, pickerMatrices);
    camera.position.x += 1000;
    layer.update(camera);
    assert.ok(Object.values(layer.meshes).every(mesh => mesh.count === 0));
  } finally {
    LAND.grove = grove;
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  }
});
