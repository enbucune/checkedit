import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ForestFloor } from '../src/forestFloor.js';
import { world, heightAt, masksAt, NOISE_SIZE } from '../src/world.js';
import { inField } from '../src/settlements.js';

const side = 128, pixels = side ** 2;
let floor;

beforeEach(() => {
  Object.assign(world, {
    W: side, H: side, sizeX: side * 2, sizeZ: side * 2,
    heights: new Float32Array(pixels).fill(5),
    noise: new Uint8Array(NOISE_SIZE ** 2 * 4).fill(128),
    mask0: new Uint8Array(pixels * 4), mask1: new Uint8Array(pixels * 4),
    regionIds: new Uint8Array(pixels * 4).fill(32), meta: { regions: [{ id: 1 }, { id: 4 }] },
  });
  for (let i = 0; i < pixels; i++) world.mask0[4 * i] = 255;
  floor = new ForestFloor({ clearings: [] });
});

function patch(radius) {
  const items = [];
  for (let z = -radius; z <= radius; z++) {
    for (let x = -radius; x <= radius; x++) items.push(...floor.buildCell(x, z));
  }
  return items;
}

const origin = item => new THREE.Vector3().setFromMatrixPosition(item.matrix);

test('Cùng ô có cùng bố cục và màu, kể cả khi dựng các ô theo thứ tự khác', () => {
  const first = floor.buildCell(-2, 1);
  assert.ok(first.length > 0);
  floor.buildCell(0, 3);
  assert.deepEqual(floor.buildCell(-2, 1), first);
  assert.notDeepEqual(floor.buildCell(-2, 0), first);

  const items = patch(3);
  const kinds = new Set(items.map(p => p.type));
  assert.deepEqual(kinds, new Set(floor.group.children.map(m => m.name).filter(name => name !== 'driftwood')));
  const sizes = items.filter(p => p.type === 'sapling').map(p => p.matrix.elements[5]);
  assert.ok(Math.max(...sizes) / Math.min(...sizes) > 3);
});

test('Lá rừng phong ngả cam, giữ nguyên vị trí khi chỉ đổi vùng', () => {
  const leaves = () => floor.buildCell(0, 0).filter(p => p.type === 'leafDrift');
  const brown = leaves();
  world.regionIds.fill(4 * 32);
  const maple = leaves();
  assert.ok(brown.length > 0);
  assert.deepEqual(maple.map(p => p.matrix), brown.map(p => p.matrix));
  assert.ok(maple.every((p, i) => p.color.r > brown[i].color.r && p.color.b < brown[i].color.b));
});

test('Loại nước nông, sông, đường và địa hình ngoài rừng', () => {
  assert.ok(floor.buildCell(0, 0).length > 0);
  for (const [mask, channel, value] of [[world.mask0, 0, 100], [world.mask1, 1, 52], [world.mask1, 2, 39]]) {
    const saved = mask[channel];
    for (let i = 0; i < pixels; i++) mask[i * 4 + channel] = value;
    assert.deepEqual(floor.buildCell(0, 0), []);
    for (let i = 0; i < pixels; i++) mask[i * 4 + channel] = saved;
  }
  world.heights.fill(0.30);
  assert.ok(heightAt(5, 5) <= 0.4);
  assert.deepEqual(floor.buildCell(0, 0), []);
});

test('Chừa cả tán và gỗ nằm ngang ở bìa đất khai hoang và ruộng tách khỏi làng', () => {
  const before = patch(2);
  floor.clearings.push({ x: 0, z: 0, r: 8, field: { x: 38, z: 14 } }, { x: -22, z: 20, r: 5, noFarm: true });
  const after = patch(2);
  assert.ok(after.length > 0 && after.length < before.length);
  for (const p of after) {
    const { x, z } = origin(p), pad = floor.footprints[p.type].radius * p.matrix.elements[5];
    const [village, site] = floor.clearings;
    assert.ok(Math.hypot(x, z) > village.r + pad);
    assert.ok(!inField(village, x, z, pad));
    assert.ok(Math.abs(x - site.x) > site.r + pad || Math.abs(z - site.z) > site.r + pad);
  }
});

test('Gỗ dạt chỉ ở bờ khô, dấu chân mẫu tránh cả lòng suối và đường', () => {
  for (let i = 0; i < pixels; i++) {
    const x = (i % side + 0.5) * 2 - side, z = (Math.floor(i / side) + 0.5) * 2 - side;
    if (x >= 0 && x < 10) world.mask1[i * 4 + 2] = 255;
    if (z >= 13 && z < 18) world.mask1[i * 4 + 1] = 255;
  }
  floor.inStream = (x, z) => z < -17 && z > -22;
  const items = patch(3);
  const logs = items.filter(p => p.type === 'driftwood');
  assert.ok(logs.length > 0);
  for (const log of logs) {
    const { x, z } = origin(log);
    assert.ok((x > -6 && x < 16) || (z > -27 && z < -12));
  }
  const v = new THREE.Vector3();
  for (const item of items) {
    const points = floor.meshes[item.type].geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i).applyMatrix4(item.matrix);
      const m = masksAt(v.x, v.z);
      assert.ok(m.road < 0.2 && m.river < 0.15 && !floor.inStream(v.x, v.z));
    }
  }
});

test('Thảm lá và thân bật rễ bám sườn nghiêng suốt chiều dài', () => {
  for (let i = 0; i < pixels; i++) {
    const x = (i % side + 0.5) * 2 - side, z = (Math.floor(i / side) + 0.5) * 2 - side;
    world.heights[i] = 5 + x * 0.04 - z * 0.026;
  }
  const items = patch(1).filter(p => p.type === 'windthrow' || p.type === 'leafDrift');
  assert.equal(new Set(items.map(p => p.type)).size, 2);
  for (const p of items) {
    const box = floor.meshes[p.type].geometry.boundingBox;
    for (const x of [box.min.x, 0, box.max.x]) {
      for (const z of [box.min.z, 0, box.max.z]) {
        const v = new THREE.Vector3(x, 0, z).applyMatrix4(p.matrix);
        assert.ok(Math.abs(v.y - heightAt(v.x, v.z)) < 1e-5);
      }
    }
  }
});

test('Tải ô gần trước, giới hạn bộ đệm và tái tạo đúng sau khi bay về', () => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(3, 10, 4);
  floor.update(camera, 0);
  assert.ok(floor.cache.has('0,0') && floor.pending.length > 0);
  const settle = () => {
    for (let i = 0; i < 150 && floor.pending.length; i++) floor.update(camera, i / 60);
    assert.equal(floor.pending.length, 0);
  };
  settle();
  const counts = () => floor.group.children.map(m => m.count);
  const first = counts(), cells = floor.cache.size;
  assert.ok(first.some(n => n > 0) && first.length <= 12);
  for (const m of floor.group.children) assert.ok(m.isInstancedMesh && m.count <= m.instanceMatrix.count);
  const versions = () => floor.group.children.map(m => m.instanceMatrix.version);
  const ready = versions();
  camera.position.x += 1;
  floor.update(camera, 1);
  assert.deepEqual(versions(), ready);

  camera.position.x = 600;
  floor.update(camera, 2);
  assert.ok(!floor.cache.has('0,0') && counts().every(n => n === 0));
  camera.position.x = 3;
  floor.update(camera, 3);
  settle();
  assert.equal(floor.cache.size, cells);
  assert.deepEqual(counts(), first);
});
