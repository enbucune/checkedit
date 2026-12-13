import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DesertDetail, planDesertCell } from '../src/desertDetail.js';
import { world } from '../src/world.js';

const sand = { desert: 1, flat: 0, river: 0, road: 0 };
const plain = { heightAt: () => 3, masksAt: () => sand };
const plan = (x, z, land = plain, clearings = []) => planDesertCell(x, z, clearings, land);

test('Ô âm và ô dương giữ nguyên bố cục khi đổi thứ tự ghé thăm', () => {
  const cells = [[-7, 4], [3, -2], [0, 0]];
  const first = cells.map(([x, z]) => plan(x, z));
  for (let i = cells.length - 1; i >= 0; i--) {
    assert.deepEqual(plan(...cells[i]), first[i]);
    assert(first[i].length > 10);
    assert(new Set(first[i].map(p => p.tint)).size > 1);
  }
  assert.notDeepEqual(first[0].map(p => p.type), first[1].map(p => p.type));
});

test('Chỉ rải trên cát khô, kiểm tra cả hai phía của mép nước và đường', () => {
  for (const patch of [{ desert: .5 }, { flat: .25 }, { river: .15 }, { road: .2 }]) {
    assert.deepEqual(plan(0, 0, { ...plain, masksAt: () => ({ ...sand, ...patch }) }), []);
  }
  for (const h of [-2, .4]) assert.deepEqual(plan(0, 0, { ...plain, heightAt: () => h }), []);
  // Chặn cả vòng quanh chân một mẫu có tâm vẫn khô.
  const target = plan(0, 0).find(p => p.type === 'sand');
  for (const obstacle of ['river', 'road', 'sea']) {
    const wet = (x, z) => {
      const d = Math.hypot(x - target.x, z - target.z);
      return d > .08 && d < 4;
    };
    const land = {
      masksAt: (x, z) => obstacle !== 'sea' && wet(x, z) ? { ...sand, [obstacle]: 1 } : sand,
      heightAt: (x, z) => obstacle === 'sea' && wet(x, z) ? .35 : 3,
    };
    const items = plan(0, 0, land);
    assert(items.length);
    assert(items.every(p => !wet(p.x, p.z)));
    assert(!items.some(p => p.x === target.x && p.z === target.z));
  }
});

test('Tránh làng, góc khu noFarm và ruộng nằm lệch tâm làng', () => {
  const clearing = { x: 5, z: 6, r: 5, field: { x: 18, z: 18 } };
  const square = { x: 18, z: 6, r: 4, noFarm: true };
  const blocked = p => Math.hypot(p.x - 5, p.z - 6) < 5 ||
    Math.abs(p.x - 18) < 2.3 && Math.abs(p.z - 18) < 2.3 ||
    Math.abs(p.x - 18) < 4 && Math.abs(p.z - 6) < 4;
  assert(plan(0, 0).some(blocked));
  const items = plan(0, 0, plain, [clearing, square]);
  assert(items.length);
  assert(!items.some(blocked));
  const field = plan(0, 0).find(p => p.x > 4 && p.x < 20 && p.z > 4 && p.z < 20);
  const detached = plan(0, 0, plain, [{ x: -50, z: -50, r: 2, field }]);
  assert(detached.length);
  assert(detached.every(p => Math.abs(p.x - field.x) >= 2.3 || Math.abs(p.z - field.z) >= 2.3));
});

test('Gợn cát và đoàn buôn bám dốc, đủ cả trại có và không có lạc đà', () => {
  const heightAt = (x, z) => 40 + x * .07 - z * .11;
  const land = { ...plain, heightAt };
  const found = new Set();
  let loneTent = false;
  for (let cx = -8; cx < 8; cx++) for (let cz = -8; cz < 8; cz++) {
    const items = plan(cx, cz, land);
    const types = new Set(items.map(p => p.type));
    if (types.has('camel')) assert(types.has('tent'));
    if (types.has('tent') && !types.has('camel')) loneTent = true;
    for (const p of items) {
      found.add(p.type);
      assert.equal(p.y, heightAt(p.x, p.z));
      assert(Math.abs(p.gx - .07) < 1e-10 && Math.abs(p.gz + .11) < 1e-10);
      if (p.type === 'sand') found.add(p.sy > p.sx ? 'dune' : 'ripple');
    }
  }
  assert(loneTent);
  assert.deepEqual(found, new Set(['dune', 'ripple', 'sand', 'snag', 'grass', 'cactus', 'rock', 'bones', 'ruin', 'trail', 'tent', 'camel']));
});

test('Ốc đảo có bờ cao hơn mặt nước ngang và có cọ bén rễ ngoài mép vũng', () => {
  const delta = v => v - (Math.floor(v / 24) + .5) * 24;
  const heightAt = (x, z) => 3 + .05 * Math.min(20, delta(x) ** 2 + delta(z) ** 2);
  const bowl = { ...plain, heightAt };
  let checked = 0;
  for (let cx = -4; cx <= 4; cx++) for (let cz = -4; cz <= 4; cz++) {
    const items = plan(cx, cz, bowl), pool = items.find(p => p.type === 'pool');
    if (!pool) continue;
    checked++;
    assert(!plan(cx, cz).some(p => p.type === 'pool'));
    assert(pool.y > heightAt(pool.x, pool.z));
    assert.equal(pool.gx, 0);
    assert.equal(pool.gz, 0);
    const r = 2.25 * pool.sx;
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * i / 8;
      assert(pool.y < heightAt(pool.x + r * Math.cos(a), pool.z + r * Math.sin(a)));
    }
    const palms = items.filter(p => p.type === 'palm');
    assert(palms.length >= 1);
    for (const p of palms) {
      assert(Math.hypot(p.x - pool.x, p.z - pool.z) > r);
      assert.equal(p.y, heightAt(p.x, p.z));
    }
  }
  assert(checked > 0);
});

test('Tải dần quanh camera, giữ giới hạn lưới và phục hồi khi bay về', t => {
  const original = { ...world };
  t.after(() => {
    for (const k of Object.keys(world)) delete world[k];
    Object.assign(world, original);
  });
  Object.assign(world, {
    W: 4, H: 4, sizeX: 2048, sizeZ: 2048, heights: new Float32Array(16).fill(3),
    noise: new Uint8Array(256 * 256 * 4), mask0: new Uint8Array(64), mask1: new Uint8Array(64),
  });
  for (let i = 1; i < 64; i += 4) world.mask0[i] = 255;
  const layer = new DesertDetail({ clearings: [] }), camera = new THREE.PerspectiveCamera();
  camera.position.set(-2, 6, 3);
  const meshes = layer.group.children;
  assert(layer.group.isGroup && meshes.length <= 12 && meshes.every(m => m.isInstancedMesh));
  const tick = () => layer.update(camera, 0);
  const counts = () => meshes.map(m => m.count);
  const versions = () => meshes.map(m => m.instanceMatrix.version);
  const fill = () => { for (let i = 0; i < 100; i++) tick(); };
  tick();
  const initial = counts();
  assert(initial.some(n => n > 0));
  fill();
  const loaded = counts(), snapshot = versions();
  assert(loaded.some((n, i) => n > initial[i]));
  assert(meshes.every(m => m.count <= m.instanceMatrix.count));
  camera.position.x += .5;
  tick();
  assert.deepEqual(versions(), snapshot);
  const matrices = meshes.map(m => m.instanceMatrix.array.slice(0, 16 * m.count));
  camera.position.set(520, 6, -510);
  fill();
  for (const mesh of meshes) for (let i = 0; i < mesh.count; i++) {
    const e = mesh.instanceMatrix.array, j = 16 * i;
    assert(Math.hypot(e[j + 12] - camera.position.x, e[j + 14] - camera.position.z) < 110);
  }
  camera.position.set(-2, 6, 3);
  fill();
  assert.deepEqual(counts(), loaded);
  meshes.forEach((m, i) => assert.deepEqual(m.instanceMatrix.array.subarray(0, 16 * m.count), matrices[i]));
  camera.position.y = 150;
  tick();
  assert(!layer.group.visible);
});
