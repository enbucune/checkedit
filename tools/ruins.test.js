import { sizeOf } from '../src/worldScale.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAPS, CELL, LAND, Ruins, planRuinCell, ruinModels } from '../src/ruins.js';
import { CellScatter } from '../src/scatter.js';
import { heightAt, masksAt, world } from '../src/world.js';

const forest = { heightAt: () => 12, masksAt: () => ({ forest: 0.85 }) };
const sample = (land = forest, ctx = {}) => planRuinCell(0, 0, { seed: 4, land, ...ctx });
const ofType = (items, type) => items.filter(p => p.type === type);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const close = (actual, expected, eps = 1e-5) => assert.ok(Math.abs(actual - expected) < eps, `${actual} ≠ ${expected}`);

test('cùng seed tái tạo cùng di tích, khoảng một phần tám số ô rừng bằng phẳng có di tích', () => {
  const first = sample(), other = sample(forest, { seed: 8 });
  assert.ok(first.length && other.length);
  assert.notDeepEqual(first, other);
  let occupied = 0;
  for (let cz = -16; cz < 16; cz++) {
    for (let cx = -16; cx < 16; cx++) {
      const items = planRuinCell(cx, cz, { seed: 4, land: forest });
      if (items.length) occupied++;
      for (const p of items) {
        assert.equal(Math.floor(p.x / CELL), cx);
        assert.equal(Math.floor(p.z / CELL), cz);
      }
    }
  }
  const rate = occupied / 1024;
  assert.ok(rate > 0.10 && rate < 0.15, `tỉ lệ ${rate}`);
  assert.deepEqual(sample(), first);
});

test('chỉ chọn rừng rậm trên đất tương đối bằng, tránh nước, cát và tuyết dày', () => {
  assert.equal(LAND.heightAt, heightAt);
  assert.equal(LAND.masksAt, masksAt);
  const slope = (gx, gz) => ({ ...forest, heightAt: (x, z) => 12 + gx * (x - 18) + gz * (z - 18) });
  assert.ok(sample(slope(-0.06, 0.04)).length);
  assert.deepEqual(sample(slope(0.19, -0.16)), []);
  for (const h of [-3, 0, 80]) assert.deepEqual(sample({ ...forest, heightAt: () => h }), []);
  for (const masks of [{}, { forest: 0 }, { forest: 0.42 }, { forest: 1, river: 0.8 },
    { forest: 1, desert: 0.8 }, { forest: 1, cold: 0.9 }]) {
    assert.deepEqual(sample({ ...forest, masksAt: () => masks }), []);
  }
});

test('loại cả di tích khi một chân vòm chạm mép nước, ra khỏi rừng hoặc gặp hố sụt', () => {
  const [arch] = ofType(sample(), 'arch');
  const pier = { x: arch.x + 1.57 * Math.cos(arch.yaw), z: arch.z - 1.57 * Math.sin(arch.yaw) };
  const patch = (x, z) => distance({ x, z }, pier) < 0.12;
  for (const mask of [{ forest: 0.1 }, { forest: 0.9, river: 1 }, { forest: 0.9, desert: 1 }, { forest: 0.9, cold: 1 }]) {
    assert.deepEqual(sample({ ...forest, masksAt: (x, z) => patch(x, z) ? mask : forest.masksAt() }), []);
  }
  for (const h of [-1, 8.5]) assert.deepEqual(sample({ ...forest, heightAt: (x, z) => patch(x, z) ? h : 12 }), []);
});

test('toàn bộ di tích cách mép khoảnh làng gần nhất hơn 80 đơn vị', () => {
  const items = sample(), [arch] = ofType(items, 'arch');
  const outsideGate = d => ({ x: arch.x + Math.sin(arch.yaw) * d, z: arch.z + Math.cos(arch.yaw) * d, r: 11 });
  const far = outsideGate(104);
  assert.deepEqual(sample(forest, { clearings: [far] }), items);
  for (const village of [outsideGate(0), outsideGate(80), outsideGate(90)]) {
    assert.deepEqual(sample(forest, { clearings: [far, village] }), []);
  }
  assert.ok(items.every(p => distance(p, far) - far.r > 80));
});

test('sân mẫu có nền nứt, hàng cột, vòm hoa, đầu tượng nửa chìm và bậc lên bệ pha lê', () => {
  const items = sample(), models = ruinModels();
  const types = ['paver', 'crackedPaver', 'roots', 'column', 'brokenColumn', 'fallenColumn', 'arch',
    'floweringVines', 'statueHead', 'stairs', 'altar', 'crystal', 'wisp', 'rubble'].sort();
  assert.deepEqual([...new Set(items.map(p => p.type))].sort(), types);
  assert.deepEqual(Object.keys(models).sort(), types);
  assert.deepEqual(Object.keys(CAPS).sort(), types);
  for (const type of types) {
    const g = models[type], n = g.attributes.position.count;
    assert.ok(g.isBufferGeometry && n >= 6, type);
    for (const attr of ['normal', 'fx', 'color']) assert.equal(g.attributes[attr].count, n, type);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    assert.ok(Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius > 0, type);
    assert.ok(ofType(items, type).length <= CAPS[type], type);
  }
  const atSamePose = (p, q) => ['x', 'y', 'z', 'yaw'].every(k => p[k] === q[k]);
  assert.ok(ofType(items, 'crackedPaver').some(p => p.rx > 0 && p.y < 12));
  for (const root of ofType(items, 'roots')) assert.ok(ofType(items, 'paver').some(p => atSamePose(root, p)));
  assert.ok(ofType(items, 'column').length >= 2 && ofType(items, 'brokenColumn').length >= 2);
  assert.equal(ofType(items, 'fallenColumn').length, 1);
  const fallen = models.fallenColumn.boundingBox.getSize(new THREE.Vector3());
  assert.ok(fallen.x > 2 * fallen.y);
  assert.ok(models.brokenColumn.boundingBox.max.y < 0.6 * models.column.boundingBox.max.y);
  const head = models.statueHead.boundingBox, [statue] = ofType(items, 'statueHead');
  assert.equal(statue.y, forest.heightAt(statue.x, statue.z));
  assert.ok(head.min.y < -1 && head.max.y > 1.5);

  const [arch] = ofType(items, 'arch'), [vines] = ofType(items, 'floweringVines');
  assert.ok(atSamePose(arch, vines));
  const gate = new THREE.Mesh(models.arch);
  const throughGate = y => new THREE.Raycaster(new THREE.Vector3(0, y, 3), new THREE.Vector3(0, 0, -1)).intersectObject(gate);
  assert.equal(throughGate(1.5).length, 0);
  assert.ok(throughGate(4.05).length > 0);
  assert.ok(models.floweringVines.boundingBox.min.y < models.arch.boundingBox.max.y - 1);

  const [altar] = ofType(items, 'altar'), [stairs] = ofType(items, 'stairs'), [crystal] = ofType(items, 'crystal');
  assert.ok(atSamePose(altar, stairs));
  assert.equal(distance(altar, crystal), 0);
  assert.ok(crystal.y > altar.y + models.altar.boundingBox.max.y * sizeOf('altar'));
  const steps = new THREE.Mesh(models.stairs);
  const treads = [2.25, 1.75, 1.15].map(z => {
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 3, z), new THREE.Vector3(0, -1, 0));
    return ray.intersectObject(steps)[0].point.y;
  });
  assert.ok(treads[0] > 0 && treads[1] > treads[0] + 0.15 && treads[2] > treads[1] + 0.15);
  for (const type of ['crystal', 'wisp']) {
    const glow = models[type].attributes.fx.getX(0);
    assert.ok(glow > 0 && glow < 0.5, type);
  }
  const wisps = ofType(items, 'wisp');
  assert.ok(wisps.length >= 3 && wisps.every(p => distance(p, crystal) < 1.5 && p.y > crystal.y));
});

test('update xoay và làm pha lê phập phồng, đom đóm bay quanh bệ khi camera đứng yên', t => {
  const saved = { ...world }, W = 4;
  t.after(() => {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  });
  Object.assign(world, { W, H: W, sizeX: 360, sizeZ: 360, heights: new Float32Array(W * W).fill(12),
    mask0: Uint8Array.from({ length: W * W * 4 }, (_, i) => [220, 0, 0, 255][i % 4]),
    mask1: new Uint8Array(W * W * 4), noise: new Uint8Array(256 * 256 * 4) });
  const layer = new Ruins({ seed: 4 }), camera = { position: { x: CELL / 2, y: 16, z: CELL / 2 } };
  assert.ok(layer instanceof CellScatter);
  layer.update(camera, 0);
  for (let i = 0; layer.queue.length && i < 100; i++) layer.update(camera, 0);
  assert.equal(layer.queue.length, 0);
  for (const [type, mesh] of Object.entries(layer.meshes)) {
    assert.ok(mesh.isInstancedMesh && mesh.count > 0 && mesh.count <= CAPS[type], type);
    assert.equal(mesh.instanceMatrix.count, CAPS[type]);
  }
  const { crystal, wisp, altar } = layer.meshes;
  const matrix = (mesh, i = 0) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(i, m);
    return m;
  };
  wisp.geometry.computeBoundingBox();
  const center = wisp.geometry.boundingBox.getCenter(new THREE.Vector3());
  const lights = () => Array.from({ length: wisp.count }, (_, i) => center.clone().applyMatrix4(matrix(wisp, i)));
  const axis = m => new THREE.Vector3().setFromMatrixColumn(m, 0);
  const height = m => new THREE.Vector3().setFromMatrixColumn(m, 1).length();
  const start = matrix(crystal), fixed = matrix(altar), before = lights();
  layer.update(camera, 1);
  const end = matrix(crystal), after = lights();
  close(new THREE.Vector3().setFromMatrixPosition(start).distanceTo(new THREE.Vector3().setFromMatrixPosition(end)), 0);
  const turn = axis(start).angleTo(axis(end));
  assert.ok(turn > 0.1 && turn < 0.7);
  assert.ok(Math.abs(height(start) - height(end)) > 0.0001);
  assert.ok(after.every((p, i) => p.distanceTo(before[i]) > 0.025 && p.distanceTo(before[i]) < 0.48));
  assert.ok(after.some((p, i) => Math.abs(p.y - before[i].y) > 0.07));
  assert.deepEqual(matrix(altar), fixed);
  layer.update(camera, 0);
  assert.deepEqual(matrix(crystal), start);
  assert.deepEqual(lights(), before);
});

test('khi có ctx.plan thì dùng ctx.plan.ruins và bỏ qua ctx.clearings', () => {
  const clearings = [{ x: 18, z: 18, r: 11, roles: new Set(['farming']) }];
  assert.deepEqual(sample(forest, { plan: { ruins: [] }, clearings }), []);
  const items = sample(forest, {
    plan: { ruins: [{ x: 18, z: 18, r: 9, kind: 'ruin', roles: new Set(['ruins']) }] },
    clearings,
  });
  assert.ok(items.length > 0);
});
