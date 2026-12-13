import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Countryside, planCountrysideCell } from '../src/countryside.js';
import { world } from '../src/world.js';

const villages = { clearings: [], sites: [] };
const grass = { road: 0, river: 0, forest: 0, desert: 0, flat: 0, cold: 0 };
const plain = {
  heightAt: () => 2, masksAt: () => grass, farmAt: () => 0,
  fieldAt: () => ({ on: false, fr: .2, edge: 1, axis: 0 }),
};
const road = { ...plain, masksAt: (x, z) => ({ ...grass, road: Math.max(0, 1 - Math.abs(z) / 3) }) };
function sample(land, zMin = -2, zMax = 2, settlements = villages) {
  const result = [];
  for (let cx = -80; cx < 80; cx++) {
    for (let cz = zMin; cz <= zMax; cz++) result.push(...planCountrysideCell(cx, cz, settlements, land));
  }
  return result;
}

test('Một ô giữ nguyên vị trí, màu, góc xoay và kích thước khi quay về', () => {
  const cells = [-11, -3, -1, 0, 5, 12];
  const first = cells.map(cx => planCountrysideCell(cx, -1, villages, road));
  assert(first.flat().length > 2);
  assert.deepEqual(cells.toReversed().map(cx => planCountrysideCell(cx, -1, villages, road)).reverse(), first);
  for (const key of ['yaw', 'size', 'tone']) assert(new Set(first.flat().map(p => p[key])).size > 1);
});

test('Đồ ven đường xuất hiện ở cả hai lề và quay mặt về đường', () => {
  const objects = sample(road, -1, 0);
  for (const kind of ['marker', 'tree', 'shrine', 'tea', 'wall', 'lantern', 'cart']) {
    const verge = objects.filter(p => p.kind === kind && Math.abs(p.z) < 9);
    assert.deepEqual(new Set(verge.map(p => Math.sign(p.z))), new Set([-1, 1]), kind);
  }
  for (const p of objects) {
    assert(road.masksAt(p.x, p.z).road < .18);
    if (['marker', 'shrine', 'tea', 'lantern', 'cart'].includes(p.kind)) {
      assert(Math.cos(p.yaw) * Math.sign(p.z) < -.65, p.kind);
    }
  }
});

test('Loại biển, sông, đường, rừng, sa mạc, thị trấn và đất dốc', () => {
  for (const masks of [{ river: .75 }, { road: .9 }, { forest: .8 }, { desert: .65 }, { flat: .75 }, { cold: .85 }]) {
    assert.equal(sample({ ...plain, masksAt: () => ({ ...grass, ...masks }) }, 0, 0).length, 0);
  }
  assert.equal(sample({ ...plain, heightAt: () => .4 }, 0, 0).length, 0);
  const cliff = { ...plain, heightAt: (x, z) => 2 + z };
  assert.equal(sample(cliff, 0, 0).length, 0);
});

test('Kiểm tra cả mép vật thể khi gặp nước, phạm vi thị trấn hoặc ruộng của làng', () => {
  const site = sample(road, -1, 0).find(p => p.kind === 'tea');
  assert(site);
  const { x, z, size } = site;
  const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
  const retained = (settlements, land) =>
    planCountrysideCell(cx, cz, settlements, land).some(p => p.x === x && p.z === z);
  const offset = 1.3 * size;
  assert(retained(villages, road));
  assert(!retained({ ...villages, sites: [{ wx: x + 12 + offset, wz: z, radius: 10 }] }, road));
  assert(!retained({ ...villages, clearings: [{ x: x + 3 + offset, z, r: 3 }] }, road));
  assert(!retained({ ...villages, clearings: [{ x: x + 40, z, r: 2, field: { x: x + 2.3 + offset, z } }] }, road));
  assert(!retained(villages, { ...road, heightAt: px => px > x + offset ? .3 : 2 }));
  for (const mask of ['river', 'road']) {
    const land = { ...road, masksAt: (px, pz) => px > x + offset ? { ...grass, [mask]: 1 } : road.masksAt(px, pz) };
    assert(!retained(villages, land));
  }
});

test('Bù nhìn ở trong luống, cầu ở bờ ruộng và hoa mọc thành vệt trên đồng cỏ', () => {
  const farm = { ...plain, farmAt: () => 1, fieldAt: (x, z) => ({
    on: true, fr: .3, axis: 1, edge: Math.abs(z - Math.round(z / 4) * 4),
  }) };
  const crops = sample(farm);
  for (const kind of ['scarecrow', 'bridge', 'gate', 'wall', 'well', 'shed', 'hay']) {
    assert(crops.some(p => p.kind === kind), kind);
  }
  for (const p of crops) {
    assert.equal(p.y, 2);
    const field = farm.fieldAt(p.x, p.z);
    if (p.kind === 'scarecrow') assert(field.edge > .45 && field.on);
    if (p.kind === 'bridge') {
      assert(field.edge < .45);
      assert(Math.abs(Math.sin(p.yaw)) > .99);
    }
    assert.notEqual(p.kind, 'flowers');
  }
  const patches = [];
  for (let cx = -150; cx < 150; cx++) {
    const cell = planCountrysideCell(cx, 0, villages, plain);
    if (cell.some(p => p.kind === 'flowers')) patches.push(cell);
    assert(cell.every(p => p.kind !== 'scarecrow' && p.kind !== 'bridge'));
  }
  assert.equal(new Set(patches.flat().map(p => p.color)).size, 3);
  for (const patch of patches) {
    assert(patch.length >= 20);
    assert.equal(new Set(patch.map(p => p.color)).size, 1);
    assert(Math.hypot(patch.at(-1).x - patch[0].x, patch.at(-1).z - patch[0].z) > 6);
  }
});

test('Tải dần quanh camera, giữ giới hạn instance và phục hồi đúng cảnh sau khi bay xa', () => {
  const W = 8, H = 8;
  const saved = { ...world };
  Object.assign(world, { W, H, sizeX: 1000, sizeZ: 1000, heights: new Float32Array(W * H).fill(2),
    mask0: new Uint8Array(W * H * 4), mask1: new Uint8Array(W * H * 4), noise: new Uint8Array(256 * 256 * 4) });
  try {
    const scenery = new Countryside(villages);
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(3, 6, -8);
    const meshes = scenery.group.children;
    assert(meshes.length <= 12 && meshes.every(m => m.isInstancedMesh));
    const advance = () => scenery.update(camera, 0);
    const settle = () => { for (let i = 0; i < 160; i++) advance(); };
    const count = () => meshes.reduce((n, m) => n + m.count, 0);
    const snapshot = () => meshes.map(m => [
      m.instanceMatrix.array.slice(0, m.count * 16), m.instanceColor.array.slice(0, m.count * 3),
    ]);
    advance();
    const initial = count();
    settle();
    assert(count() > initial);
    const first = snapshot();
    for (const m of meshes) {
      assert(m.count <= m.instanceMatrix.count);
      for (let i = 0; i < m.count; i++) {
        const pos = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(m.instanceMatrix.array, i * 16));
        assert(pos.distanceTo(camera.position) < 120);
      }
    }
    const versions = meshes.map(m => m.instanceMatrix.version);
    camera.position.x += .5;
    advance();
    assert.deepEqual(meshes.map(m => m.instanceMatrix.version), versions);
    camera.position.y = 800;
    advance();
    assert(!scenery.group.visible);
    camera.position.set(1800, 6, 1800);
    advance();
    assert.equal(count(), 0);
    camera.position.set(3, 6, -8);
    settle();
    assert.deepEqual(snapshot(), first);
  } finally {
    for (const key in world) if (!(key in saved)) delete world[key];
    Object.assign(world, saved);
  }
});
