import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAPS, CELL, LAND, Sunflowers, planSunflowerCell, sunflowerModels } from '../src/sunflowers.js';
import { farmAt, heightAt, masksAt, world } from '../src/world.js';

const grass = { forest: 0.05, desert: 0, red: 0, flat: 0.2, cold: 0.05, road: 0, river: 0 };
const gentle = { heightAt: (x, z) => 6 + 0.04 * x - 0.03 * z, masksAt: () => grass, farmAt: () => 0 };
const village = { x: CELL / 2 - 70, z: CELL / 2, r: 10 };
const of = (items, type) => items.filter(p => p.type === type);

// Seed đầu tiên cho ô (0, 0) có thửa hoa (xác suất 1/6 mỗi seed).
const SEED = (() => {
  for (let s = 1; s < 400; s++) if (planSunflowerCell(0, 0, { seed: s, clearings: [village], land: gentle }).length) return s;
  throw new Error('không tìm thấy seed mẫu');
})();
const sample = (land = gentle, ctx = {}) => planSunflowerCell(0, 0, { seed: SEED, clearings: [village], land, ...ctx });

test('LAND dùng địa hình thật và kế hoạch tất định theo seed', () => {
  assert.equal(LAND.heightAt, heightAt);
  assert.equal(LAND.masksAt, masksAt);
  assert.equal(LAND.farmAt, farmAt);
  const a = sample();
  assert.ok(a.length > 80);
  assert.deepEqual(sample(), a);
  for (const p of a) {
    assert.equal(Math.floor(p.x / CELL), 0);
    assert.equal(Math.floor(p.z / CELL), 0);
  }
});

test('tránh nước, đường, rừng, sa mạc, vùng lạnh, ruộng và chỗ xa làng', () => {
  for (const mask of [{ river: 0.9 }, { road: 0.9 }, { forest: 0.9 }, { desert: 0.9 }, { cold: 0.9 }]) {
    assert.deepEqual(sample({ ...gentle, masksAt: () => ({ ...grass, ...mask }) }), [], JSON.stringify(mask));
  }
  assert.deepEqual(sample({ ...gentle, heightAt: () => -1 }), []);
  assert.deepEqual(sample({ ...gentle, farmAt: () => 0.9 }), []);
  assert.deepEqual(planSunflowerCell(0, 0, { seed: SEED, clearings: [{ x: 2000, z: 2000, r: 10 }], land: gentle }), []);
  assert.deepEqual(planSunflowerCell(0, 0, { seed: SEED, clearings: [], land: gentle }), []);
});

test('một thửa có đủ mọi loại chi tiết, hoa đứng đúng mặt đất', () => {
  const items = sample(), geos = sunflowerModels();
  for (const type of Object.keys(CAPS)) {
    assert.ok(geos[type], `thiếu mẫu ${type}`);
    assert.ok(of(items, type).length > 0, `thiếu ${type}`);
    assert.ok(of(items, type).length <= CAPS[type], `${type} vượt CAPS`);
  }
  const stalks = of(items, 'sunflowerStalk');
  assert.ok(stalks.length >= 80 && stalks.length <= 160, `số cây ${stalks.length}`);
  for (const p of stalks) assert.ok(Math.abs(p.y - gentle.heightAt(p.x, p.z)) < 0.12, `thân cây lệch đất ${p.y}`);
});

// Hướng mặt hoa (trục +z của bông) sau khi update ở giờ cho trước.
function faces(hour) {
  const layer = new Sunflowers({ clearings: [village], seed: SEED, land: gentle });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(CELL / 2, 10, CELL / 2);
  camera.updateMatrixWorld();
  for (let i = 0; i < 40; i++) layer.update(camera, 1, hour);
  const mesh = layer.meshes.sunflowerHead, m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const sum = new THREE.Vector3();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    sum.add(new THREE.Vector3(0, 0, 1).applyQuaternion(q));
  }
  return { n: mesh.count, dir: sum.normalize() };
}

test('hoa quay theo mặt trời: sáng nhìn về đông, chiều nhìn về tây', (t) => {
  // CellScatter.update đọc heightAt thật để biết camera ở gần mặt đất: nạp một bản đồ độ cao nhỏ.
  const saved = { ...world };
  t.after(() => {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  });
  const W = 64, size = 512;
  Object.assign(world, {
    W, H: W, sizeX: size, sizeZ: size,
    heights: new Float32Array(W * W).fill(6),
    mask0: new Uint8Array(W * W * 4), mask1: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
  });
  const morning = faces(8), evening = faces(17);
  assert.ok(morning.n > 0);
  assert.ok(morning.dir.x > 0.3, `sáng x=${morning.dir.x}`);
  assert.ok(evening.dir.x < -0.3, `chiều x=${evening.dir.x}`);
});

test('chỉ dựng đồng hướng dương ở làng có vai trò flowers', () => {
  assert.deepEqual(sample(gentle, { clearings: [{ ...village, roles: new Set(['farming']) }] }), []);
  assert.ok(sample(gentle, { clearings: [{ ...village, roles: new Set(['flowers']) }] }).length > 0);
});
