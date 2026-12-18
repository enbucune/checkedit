import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAPS, CELL, LAND, Steppe, planSteppeCell, steppeModels } from '../src/steppe.js';
import { CellScatter } from '../src/scatter.js';
import { heightAt, masksAt, world } from '../src/world.js';

const grass = { flat: 0.86, forest: 0.07, desert: 0, cold: 0.16, river: 0, road: 0 };
const plain = { heightAt: () => 7, masksAt: () => grass };
const slope = { ...plain, heightAt: (x, z) => 6 + 0.035 * x - 0.021 * z };
const sample = (land = plain, ctx = {}) => planSteppeCell(0, 0, {
  seed: 35, clearings: [{ x: 210, z: 20, r: 9 }], land, ...ctx,
});
const of = (items, type) => items.filter(p => p.type === type);
const close = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, `${a} khác ${b}`);
const at = (x, y, z, matrix) => new THREE.Vector3(x, y, z).applyMatrix4(matrix);
const pose = p => new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx, p.yaw, p.rz)), new THREE.Vector3().setScalar(p.s));

test('cùng seed tái hiện trại và khoảng một phần tám số ô đồng cỏ có trại', () => {
  assert.equal(LAND.heightAt, heightAt);
  assert.equal(LAND.masksAt, masksAt);
  const a = sample(), b = sample(plain, { seed: 31 });
  assert.ok(a.length && b.length);
  assert.notDeepEqual(a, b);
  const totals = { yurt: new Set(), sheep: new Set(), horse: new Set() };
  let camps = 0;
  for (let cx = -20; cx < 20; cx++) {
    for (let cz = -16; cz < 16; cz++) {
      const items = planSteppeCell(cx, cz, {
        land: plain, seed: 17, clearings: [{ x: cx * CELL + 210, z: cz * CELL + 20, r: 9, roles: new Set(['herding']) }],
      });
      if (!items.length) continue;
      camps++;
      for (const [type, counts] of Object.entries(totals)) counts.add(of(items, type).length);
      for (const p of items) {
        assert.equal(Math.floor(p.x / CELL), cx);
        assert.equal(Math.floor(p.z / CELL), cz);
      }
    }
  }
  const rate = camps / 1280;
  assert.ok(rate > 0.10 && rate < 0.15, `tỉ lệ ${rate}`);
  assert.deepEqual(totals.yurt, new Set([2, 3, 4]));
  assert.deepEqual(totals.sheep, new Set([8, 9, 10, 11, 12, 13, 14, 15, 16]));
  assert.deepEqual(totals.horse, new Set([2, 3]));
  assert.deepEqual(sample(), a);
});

test('tránh nước, rừng, sa mạc, đường, đồng dốc, vùng lạnh và đất làng', () => {
  assert.ok(sample().length);
  for (const mask of [{ red: 0.9 }, { forest: 0.8 }, { desert: 0.75 }, { cold: 0.83 }, { road: 0.8 }, { river: 0.9 }]) {
    assert.deepEqual(sample({ ...plain, masksAt: () => ({ ...grass, ...mask }) }), [], JSON.stringify(mask));
  }
  for (const h of [-2, 0, 0.05]) assert.deepEqual(sample({ ...plain, heightAt: () => h }), []);
  assert.deepEqual(sample({ ...plain, heightAt: (x, z) => 20 + 0.28 * x - 0.17 * z }), []);
  assert.deepEqual(sample(plain, { clearings: [{ x: CELL / 2 + 60, z: CELL / 2, r: 9 }] }), []);
  assert.deepEqual(sample(plain, { sites: [{ wx: CELL / 2, wz: CELL / 2, radius: 18 }] }), []);
  assert.deepEqual(sample(plain, { clearings: [{ x: 210, z: 20, r: 9 }] }), sample());

  // Tâm vẫn khô, chỉ mép lều hoặc chân cọc buộc ngựa lọt vào dải nước hẹp.
  const items = sample();
  const hazards = [at(1.53, 0, 0, pose(of(items, 'yurt')[0])),
    at(0.25, 0, 1.52, pose(of(items, 'horse')[0]))];
  // Mép lều lọt nước thì bỏ cả trại; chân cọc ngựa lọt nước thì chỉ bỏ con ngựa đó.
  hazards.forEach((p, i) => {
    const inside = (x, z) => Math.hypot(x - p.x, z - p.z) < 0.06;
    for (const land of [{ ...plain, masksAt: (x, z) => inside(x, z) ? { ...grass, river: 1 } : grass },
      { ...plain, heightAt: (x, z) => inside(x, z) ? 5 : 7 }]) {
      const got = sample(land);
      if (i === 0) assert.deepEqual(got, []);
      else {
        assert.equal(of(got, 'horse').length, of(items, 'horse').length - 1);
        assert.equal(of(got, 'yurt').length, of(items, 'yurt').length);
      }
    }
  });
});

test('một trại đủ lều, gia súc, đồ nghề và năm màu cờ, các mẫu dùng màu theo đỉnh', () => {
  const items = sample(), geos = steppeModels();
  const expected = { yurt: 4, smoke: 12, sheep: 16, sheepHead: 16, goat: 3, horse: 3, horseTail: 3,
    hitchingPost: 3, dog: 1, ovoo: 1, flag: 5, dryingLine: 1, cart: 1, milkPail: 1, haystack: 1, shepherd: 1 };
  assert.deepEqual(new Set(items.map(p => p.type)), new Set(Object.keys(expected)));
  assert.deepEqual(Object.keys(geos).sort(), Object.keys(expected).sort());
  assert.deepEqual(Object.keys(CAPS).sort(), Object.keys(expected).sort());
  for (const [type, count] of Object.entries(expected)) {
    assert.equal(of(items, type).length, count, type);
    assert.ok(count <= CAPS[type]);
    const g = geos[type];
    g.computeBoundingSphere();
    assert.ok(Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius > 0, type);
    for (const key of ['color', 'normal', 'fx']) assert.equal(g.attributes[key].count, g.attributes.position.count);
  }
  assert.equal(new Set(of(items, 'horse').map(p => p.color)).size, 3);
  assert.equal(new Set(of(items, 'flag').map(p => p.color)).size, 5);
  for (const type of ['horse', 'flag']) assert.ok(geos[type].attributes.fx.array.some((v, i) => i % 2 === 1 && v === 1));
});

test('đáy lều, chân thú, bánh xe và cọc chạm cùng mặt dốc, chừa khoảng trống quanh mỗi vật', () => {
  const geos = steppeModels();
  const parts = new Set(['sheepHead', 'horseTail', 'hitchingPost', 'smoke', 'flag']);
  for (const seed of [3, 31, 35, 37]) {
    const items = sample(slope, { seed }), ground = items.filter(p => !parts.has(p.type));
    assert.ok(ground.length);
    for (const p of ground) {
      close(p.y, slope.heightAt(p.x, p.z));
      const matrix = pose(p), pos = geos[p.type].attributes.position;
      let bottom = Infinity;
      for (let i = 0; i < pos.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(matrix);
        bottom = Math.min(bottom, v.y - slope.heightAt(v.x, v.z));
      }
      close(bottom, 0, 0.015);
      if (p.type === 'horse' || p.type === 'cart') {
        const contacts = p.type === 'horse' ? [[0.25, 1.52], [-0.155, 0.35], [0.155, -0.35]] : [[-0.58, 0], [0.58, 0]];
        for (const [x, z] of contacts) {
          const v = at(x, 0, z, matrix);
          close(v.y, slope.heightAt(v.x, v.z));
        }
      }
    }
    // Khoảng trống bao cả cọc buộc ngựa, mõm cừu đang cúi và càng xe.
    const radius = { sheep: 0.74, goat: 0.54, horse: 1.60, shepherd: 0.37, dog: 0.49, yurt: 1.65,
      ovoo: 1.04, dryingLine: 1.38, haystack: 0.72, cart: 1.58, milkPail: 0.235 };
    for (const [i, a] of ground.entries()) {
      for (const b of ground.slice(i + 1)) {
        const distance = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(distance > radius[a.type] * a.s + radius[b.type] * b.s + 0.25, a.type + ' / ' + b.type);
        if (a.type === 'yurt' && b.type === 'yurt') assert.ok(distance > 5);
      }
    }
  }
});

test('camera đứng yên vẫn thấy cừu cúi đầu lệch pha, cờ bay, đuôi ve vẩy và khói bốc', t => {
  const saved = { ...world };
  t.after(() => {
    for (const key in world) if (!(key in saved)) delete world[key];
    Object.assign(world, saved);
  });
  const W = 16;
  Object.assign(world, { W, H: W, sizeX: 512, sizeZ: 512, heights: new Float32Array(W * W).fill(7),
    mask0: new Uint8Array(W * W * 4), mask1: new Uint8Array(W * W * 4), noise: new Uint8Array(256 * 256 * 4) });
  const land = { ...plain, masksAt: (x, z) => x > 0 && x < CELL && z > 0 && z < CELL ? grass : { ...grass, forest: 1 } };
  const layer = new Steppe({ land, seed: 35, clearings: [{ x: 210, z: 20, r: 9, roles: new Set(['herding']) }] }), camera = { position: new THREE.Vector3(20, 9, 20) };
  assert.ok(layer instanceof CellScatter);
  const update = time => {
    layer.update(camera, time);
    for (let i = 0; layer.queue.length && i < 100; i++) layer.update(camera, time);
    assert.equal(layer.queue.length, 0);
  };
  const matrix = (type, i = 0) => {
    const m = new THREE.Matrix4();
    layer.meshes[type].getMatrixAt(i, m);
    return m;
  };
  update(0);
  for (const [type, mesh] of Object.entries(layer.meshes)) {
    assert.ok(mesh.isInstancedMesh && mesh.count > 0 && mesh.count <= CAPS[type], type);
    assert.equal(mesh.instanceMatrix.count, CAPS[type]);
  }
  const body = matrix('sheep'), neck = at(0, 0.51, 0.27, body), horse = matrix('horse');
  const flag = matrix('flag'), topCorner = at(-0.16, 0, 0, flag), ends = [], smoke = [], muzzle = [], otherMuzzle = [], tail = [];
  for (let i = 0; i < 100; i++) {
    update(i / 20);
    const head = matrix('sheepHead'), cloth = matrix('flag'), swish = matrix('horseTail');
    close(at(0, 0, 0, head).distanceTo(neck), 0);
    close(at(-0.16, 0, 0, cloth).distanceTo(topCorner), 0);
    close(at(0, 0, 0, swish).distanceTo(at(0, 0.90, -0.52, horse)), 0);
    muzzle.push(at(0, -0.025, 0.44, head).y);
    otherMuzzle.push(at(0, -0.025, 0.44, matrix('sheepHead', 1)).y);
    ends.push(at(0, -0.50, 0.20, cloth));
    tail.push(at(0, -0.55, -0.17, swish));
    smoke.push(at(0, 0, 0, matrix('smoke')).y);
  }
  const minimum = values => values.indexOf(Math.min(...values));
  assert.ok(Math.max(...muzzle) - Math.min(...muzzle) > 0.24);
  assert.ok(Math.min(...muzzle) > 7 && Math.min(...muzzle) < 7.11);
  assert.ok(Math.abs(minimum(muzzle) - minimum(otherMuzzle)) > 3);
  for (const points of [ends, tail]) assert.ok(points.some(p => p.distanceTo(points[0]) > 0.13));
  assert.ok(Math.max(...smoke) - Math.min(...smoke) > 0.9);
  assert.deepEqual(matrix('sheep'), body);
  assert.deepEqual(matrix('horse'), horse);
  const before = matrix('sheepHead');
  camera.position.set(-160, 9, -160);
  update(0);
  assert.equal(layer.meshes.sheep.count, 0);
  camera.position.set(20, 9, 20);
  update(99 / 20);
  assert.deepEqual(matrix('sheepHead'), before);
});

test('chỉ dựng trại du mục quanh làng nghề herding', () => {
  assert.deepEqual(sample(plain, { clearings: [{ x: 210, z: 20, r: 9, roles: new Set(['farming']) }] }), []);
  assert.ok(sample(plain, { clearings: [{ x: 210, z: 20, r: 9, roles: new Set(['herding']) }] }).length > 0);
});
