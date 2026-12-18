import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAPS, CELL, LAND, Hotsprings, hotspringModels, planHotspringCell } from '../src/hotsprings.js';
import { CellScatter } from '../src/scatter.js';
import { heightAt, masksAt, world } from '../src/world.js';

const hill = {
  heightAt: (x, z) => 28 + 0.08 * x - 0.05 * z,
  masksAt: () => ({ cold: 0.85 }),
};
const level = (h, cold) => ({ heightAt: () => h, masksAt: () => ({ cold }) });
const village = { kind: 'village', x: -6, z: 18, r: 10, hill: { a: 0, rise: 2 }, roles: new Set(['onsen']) };
const sample = (land = hill, seed = 3, clearings = [village]) => planHotspringCell(0, 0, { land, seed, clearings });
const ofType = (items, type) => items.filter(p => p.type === type);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const near = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, `${a} khác ${b}`);
const types = ['poolWater', 'basin', 'rim', 'snow', 'spillway', 'steam', 'bambooSpout', 'waterJet',
  'fence', 'shelter', 'bench', 'towel', 'bucket', 'lantern', 'bathingMonkey', 'seatedMonkey'];

test('mỗi làng suối nóng có một cụm hồ xác định theo hạt giống và tọa độ làng', () => {
  const land = level(32, 0.8), first = sample(land), second = sample(land, 13);
  assert.ok(first.length && second.length);
  assert.notDeepEqual(first, second);
  const sizes = new Set();
  for (let i = 0; i < 30; i++) {
    const c = { ...village, x: village.x + i * CELL, z: village.z - i * CELL };
    const items = planHotspringCell(i, -i, { seed: 3, land, clearings: [c] });
    sizes.add(ofType(items, 'poolWater').length);
    assert.equal(ofType(items, 'shelter').length, 1);
    for (const p of items) {
      assert.equal(Math.floor(p.x / CELL), i);
      assert.ok(Math.floor(p.z / CELL) === -i);
    }
  }
  assert.deepEqual([...sizes].sort(), [2, 3, 4]);
  assert.deepEqual(sample(land), first);
});

test('chỉ nhận đất vừa cao có khí hậu lạnh hoặc đất núi, loại biển, sông và vách dốc', () => {
  assert.equal(LAND.heightAt, heightAt);
  assert.equal(LAND.masksAt, masksAt);
  for (const land of [level(10, 0.85), level(15, 0.85), level(35, 0)]) assert.ok(sample(land).length);
  for (const land of [level(-1, 1), level(3, 1), level(15, 0.1),
    { ...hill, masksAt: () => ({ cold: 1, river: 0.8 }) },
    { ...hill, heightAt: (x, z) => 45 + 0.22 * x - 0.23 * z }]) {
    assert.deepEqual(sample(land), []);
  }
  assert.equal(ofType(sample(level(35, 0.2)), 'snow').length, 0);
});

test('một nhánh sông hoặc vách cắt ngang mép hồ cũng loại cả cụm', () => {
  const pools = ofType(sample(), 'poolWater'), last = pools.at(-1);
  const edge = { x: last.x + 2.1 * last.s * Math.cos(last.yaw), z: last.z - 2.1 * last.s * Math.sin(last.yaw) };
  const atEdge = (x, z) => Math.hypot(x - edge.x, z - edge.z) < 0.34;
  assert.ok(pools.every(p => !atEdge(p.x, p.z)));
  const lands = [
    { ...hill, masksAt: (x, z) => ({ cold: 0.85, river: atEdge(x, z) ? 1 : 0 }) },
    ...[-60, 4].map(delta => ({ ...hill, heightAt: (x, z) => hill.heightAt(x, z) + (atEdge(x, z) ? delta : 0) })),
  ];
  for (const land of lands) {
    const moved = ofType(sample(land), 'poolWater');
    assert.ok(moved.every(p => pools.every(q => dist(p, q) > 0.1)));
    assert.ok(moved.every(p => dist(p, edge) > 2.3));
  }
});

test('mặt hồ trên đất, bậc sau thấp hơn bậc trước và máng tràn chạm đúng hai hồ', () => {
  for (const [gx, gz] of [[0, 0], [0.08, 0.14], [0.12, -0.08], [-0.15, 0.09]]) {
    const land = { ...hill, heightAt: (x, z) => 32 + gx * x + gz * z };
    const items = sample(land), pools = ofType(items, 'poolWater'), basins = ofType(items, 'basin');
    assert.ok(pools.length >= 2 && pools.length <= 4);
    assert.equal(basins.length, pools.length);
    const spills = ofType(items, 'spillway');
    assert.equal(spills.length, pools.length - 1);
    for (const [i, p] of pools.entries()) {
      const basin = basins[i];
      for (let j = 0; j < 24; j++) {
        const a = j * Math.PI / 12, u = Math.sin(a) * 1.93 * p.s, v = Math.cos(a) * 1.46 * p.s;
        const ground = land.heightAt(p.x + Math.cos(p.yaw) * u + Math.sin(p.yaw) * v,
          p.z - Math.sin(p.yaw) * u + Math.cos(p.yaw) * v);
        assert.ok(p.y > ground && basin.y - basin.s * basin.sy < ground);
      }
      if (!i) continue;
      const upper = pools[i - 1], spill = spills[i - 1];
      assert.ok(upper.y - p.y > 0.2);
      if (gx || gz) assert.ok(land.heightAt(upper.x, upper.z) > land.heightAt(p.x, p.z));
      const direction = new THREE.Vector3(0, 0, spill.s).applyEuler(new THREE.Euler(spill.rx, spill.yaw, spill.rz));
      const end = new THREE.Vector3(spill.x, spill.y, spill.z).add(direction);
      near(spill.y, upper.y + 0.025);
      near(end.y, p.y + 0.025);
      assert.ok(dist(spill, upper) < 1.46 * upper.s && dist(end, p) < 1.46 * p.s);
      near(dist(upper, spill) + Math.hypot(direction.x, direction.z) + dist(end, p), dist(upper, p));
    }
  }
});

test('ô mẫu đủ vật dụng, từng hồ có đá phủ tuyết và hơi nước, khỉ ngồi trong hồ lẫn trên đá', () => {
  const items = sample(), geos = hotspringModels();
  assert.deepEqual(new Set(items.map(p => p.type)), new Set(types));
  assert.deepEqual(Object.keys(geos).sort(), [...types].sort());
  assert.deepEqual(Object.keys(CAPS).sort(), [...types].sort());
  for (const [type, g] of Object.entries(geos)) {
    g.computeBoundingBox();
    assert.ok(g.isBufferGeometry && g.attributes.position.count >= 6, type);
    assert.ok(Number.isFinite(g.boundingBox.max.y), type);
    for (const attr of ['color', 'normal', 'fx']) assert.equal(g.attributes[attr].count, g.attributes.position.count, type);
  }
  assert.ok(geos.poolWater.attributes.fx.getX(0) > 0 && geos.poolWater.attributes.fx.getX(0) < 0.5);
  const pools = ofType(items, 'poolWater');
  for (const p of pools) {
    for (const type of ['rim', 'snow']) {
      const ring = ofType(items, type).find(r => dist(p, r) === 0);
      assert.ok(ring && ring.y === p.y && ring.s === p.s && ring.yaw === p.yaw);
    }
    assert.equal(ofType(items, 'steam').filter(s => dist(s, p) < p.s && s.y > p.y).length, 3);
  }
  const spout = ofType(items, 'bambooSpout')[0], jet = ofType(items, 'waterJet')[0];
  for (const k of ['x', 'y', 'z', 'yaw', 's']) {
    assert.equal(jet[k], spout[k]);
    assert.equal(spout[k], pools[0][k]);
  }
  const deck = ofType(items, 'shelter')[0];
  for (const type of ['bench', 'towel', 'bucket', 'lantern']) {
    const prop = ofType(items, type)[0];
    assert.ok(dist(prop, deck) === 0 && prop.y === deck.y && prop.yaw === deck.yaw);
  }
  const bench = geos.bench.boundingBox, towel = geos.towel.boundingBox;
  assert.ok(towel.max.y >= bench.max.y && towel.min.y < bench.max.y);
  assert.ok(geos.bathingMonkey.boundingBox.min.y < 0 && geos.bathingMonkey.boundingBox.max.y > 0);
  const bathers = ofType(items, 'bathingMonkey');
  assert.ok(bathers.length >= 3 && bathers.length <= 6);
  assert.ok(bathers.every(m => pools.some(p => m.y === p.y && dist(m, p) < p.s)));
  const sitters = ofType(items, 'seatedMonkey');
  assert.equal(sitters.length, 2);
  const snowyBank = new THREE.Mesh(geos.snow);
  for (const m of sitters) {
    const p = pools.find(p => Math.abs(dist(p, m) - 1.93 * p.s) < 1e-5);
    assert.ok(p);
    snowyBank.position.set(p.x, p.y, p.z);
    snowyBank.scale.setScalar(p.s);
    snowyBank.rotation.y = p.yaw;
    snowyBank.updateMatrixWorld();
    const ray = new THREE.Raycaster(new THREE.Vector3(m.x, m.y + 1, m.z), new THREE.Vector3(0, -1, 0));
    const [hit] = ray.intersectObject(snowyBank);
    assert.ok(hit && Math.abs(hit.point.y - m.y) < 0.035);
  }
});

test('update với camera đứng yên làm hơi nước bốc lên, nở ra và lặp lại', () => {
  const saved = { ...world }, W = 32;
  Object.assign(world, { W, H: W, sizeX: 256, sizeZ: 256, heights: new Float32Array(W * W).fill(32),
    mask0: new Uint8Array(W * W * 4), mask1: new Uint8Array(W * W * 4).map((_, i) => i % 4 === 0 ? 220 : 0),
    noise: new Uint8Array(256 * 256 * 4).fill(128) });
  try {
    const layer = new Hotsprings({ seed: 3, clearings: [village] }), camera = { position: { x: 18, y: 36, z: 18 } };
    assert.ok(layer instanceof CellScatter);
    layer.update(camera, 0);
    for (let i = 0; layer.queue.length && i < 100; i++) layer.update(camera, 0);
    assert.equal(layer.queue.length, 0);
    for (const [type, mesh] of Object.entries(layer.meshes)) {
      assert.ok(mesh.isInstancedMesh && mesh.count > 0 && mesh.count <= CAPS[type], type);
      assert.equal(mesh.instanceMatrix.count, CAPS[type]);
    }
    const { steam, poolWater } = layer.meshes;
    assert.ok(steam.material.transparent && !steam.material.depthWrite);
    const start = steam.instanceMatrix.array.slice(), water = poolWater.instanceMatrix.array.slice();
    const opacity = steam.instanceColor.array.slice();
    layer.update(camera, 0.5);
    let rising = 0;
    for (let i = 0; i < steam.count; i++) {
      const k = i * 16, now = steam.instanceMatrix.array;
      if (now[k + 13] <= start[k + 13]) continue; // Cụm đã sang chu kỳ kế tiếp.
      assert.ok(now[k + 13] > start[k + 13] + 0.1 && now[k] > start[k] && now[k + 5] > start[k + 5]);
      rising++;
    }
    assert.ok(rising > steam.count * 0.6);
    assert.notDeepEqual(steam.instanceColor.array, opacity);
    assert.deepEqual(poolWater.instanceMatrix.array, water);
    layer.update(camera, 1 / 0.33);
    for (let i = 0; i < steam.count; i++) {
      near(steam.instanceMatrix.array[i * 16 + 13], start[i * 16 + 13]);
      near(steam.instanceMatrix.array[i * 16], start[i * 16]);
      near(steam.instanceColor.getX(i), opacity[i * 3]);
    }
  } finally {
    for (const key in world) if (!(key in saved)) delete world[key];
    Object.assign(world, saved);
  }
});

test('suối nóng chỉ ở ngoài nhà của làng onsen, mỗi làng một cụm', () => {
  const build = (role, extra = {}) => {
    const c = { ...village, roles: new Set([role]), ...extra }, items = [];
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++)
      items.push(...planHotspringCell(x, z, { clearings: [c], land: hill, seed: 3 }));
    return items;
  };
  assert.deepEqual(sample(hill, 3, []), []);
  assert.deepEqual(build('farming'), []);
  assert.deepEqual(build('onsen', { kind: 'hamlet' }), []);
  const field = { x: 18, z: 18 }, items = build('onsen', { fields: [field] });
  assert.equal(ofType(items, 'shelter').length, 1);
  assert.ok(items.every(p => dist(p, village) > village.r && dist(p, village) < village.r + 45));
  assert.ok(items.every(p => Math.abs(p.x - field.x) > 2.3 || Math.abs(p.z - field.z) > 2.3));
});
