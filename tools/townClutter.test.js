import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildingModels, instancedMaterial } from '../src/models.js';
import { inField } from '../src/settlements.js';
import { heightAt, masksAt, world } from '../src/world.js';
import { TownClutter, yardLayout } from '../src/townClutter.js';

const site = { wx: 0, wz: 0, radius: 34 };
const house = { kind: 'house', x: 0, z: 0, yaw: 0, size: 1, site };
const models = buildingModels();
const base = instancedMaterial({ build: true });

function terrain({ height = () => 2, road = () => 0, river = () => 0 } = {}) {
  const W = 256, H = 256, size = 64;
  const heights = new Float32Array(W * H);
  const mask0 = new Uint8Array(W * H * 4), mask1 = new Uint8Array(W * H * 4);
  for (let i = 0; i < heights.length; i++) {
    const x = ((i % W + .5) / W - .5) * size, z = ((Math.floor(i / W) + .5) / H - .5) * size;
    heights[i] = height(x, z);
    mask0[i * 4 + 3] = 255;
    mask1[i * 4 + 1] = Math.round(road(x, z) * 255);
    mask1[i * 4 + 2] = Math.round(river(x, z) * 255);
  }
  Object.assign(world, { W, H, sizeX: size, sizeZ: size, mask0, mask1, heights, noise: new Uint8Array(256 * 256 * 4) });
}

function fixture(buildings, { sites = [site], clearings = [], streets = [] } = {}) {
  const group = new THREE.Group();
  for (const [type, x, z, yaw = 0, material = base] of buildings) {
    const mesh = new THREE.InstancedMesh(models[type], material, 1);
    mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 2, z));
    group.add(mesh);
  }
  return new TownClutter({ group, sites, clearings, streets });
}

function settle(town, x = 0, z = 0) {
  const camera = { position: new THREE.Vector3(x, 6, z) };
  // Cả cụm thử nghiệm có ít hơn 60 nhà, kể cả khi chỉ kịp nạp một nhà mỗi lượt.
  for (let i = 0; i < 64; i++) town.update(camera, i);
  return town.group.children.flatMap(mesh => Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4(), color = new THREE.Color();
    mesh.getMatrixAt(i, matrix);
    mesh.getColorAt(i, color);
    return { type: mesh.name, matrix, color };
  }));
}

function visitFootprints(town, items, check) {
  const point = new THREE.Vector3();
  for (const { type, matrix } of items) {
    const { min, max } = town.meshes[type].geometry.boundingBox;
    for (const x of [min.x, 0, max.x]) for (const z of [min.z, 0, max.z]) {
      point.set(x, 0, z).applyMatrix4(matrix);
      check(point, type);
    }
  }
}

test('Bố cục theo vị trí, lối đá theo góc cửa, sạp chỉ ở lõi phố', () => {
  const layout = yardLayout(house);
  assert.deepEqual(yardLayout(house), layout);
  const rotated = yardLayout({ ...house, yaw: Math.PI / 2 });
  layout.forEach((p, i) => {
    assert.equal(p.type, rotated[i].type);
    assert.ok(Math.hypot(rotated[i].x - p.z, rotated[i].z + p.x) < 1e-8);
  });
  const steps = layout.filter(p => p.type === 'stone');
  assert.ok(steps.length >= 3 && steps.every(p => Math.abs(p.x + .27) < .02 && p.z > .54));
  const center = [], edge = [];
  for (let i = 0; i < 50; i++) {
    center.push(...yardLayout({ ...house, z: i / 10 }));
    edge.push(...yardLayout({ ...house, x: 30, z: i / 10 }));
  }
  assert.ok(center.length > edge.length && center.some(p => p.type === 'stall'));
  assert.ok(edge.every(p => p.type !== 'stall'));
});

test('Đọc nhà thật, bỏ qua bản LOD lặp, tải lại đúng màu và ma trận', () => {
  terrain();
  const buildings = Array.from({ length: 37 }, (_, i) => ['house', (i % 7 - 3) * 4, (Math.floor(i / 7) - 2) * 4, i * .21]);
  const near = instancedMaterial();
  const town = fixture([...buildings, ['house', 0, 0, 0, near], ['hall', 0, 8]]);
  assert.equal(town.group.children.length, 12);
  const camera = { position: new THREE.Vector3(0, 7, 0) };
  town.update(camera, 0);
  const first = town.group.children.reduce((sum, m) => sum + m.count, 0);
  const before = settle(town);
  assert.ok(first > 0 && first < before.length);
  assert.equal(town.wanted.length, buildings.length);
  assert.ok(town.group.children.every(m => m.isInstancedMesh && m.count <= m.instanceMatrix.count));
  const versions = town.group.children.map(m => m.instanceMatrix.version);
  town.update({ position: new THREE.Vector3(1, 6, 1) }, 99);
  assert.deepEqual(town.group.children.map(m => m.instanceMatrix.version), versions);
  assert.deepEqual(settle(town, 280, -180), []);
  assert.deepEqual(settle(town), before);
});

test('Không vượt mép sông, đường hoặc biển; đá lát tiếp đất trên dốc', () => {
  const rise = (x, z) => 1 + .07 * x - .026 * z;
  terrain({ height: rise, road: (x, z) => Number(z > 2), river: x => Number(x > 2) });
  const town = fixture([['house', 0, 0], ['house', 1.7, -3], ['house', -8, -2], ['shop', -1, 1.5]]);
  const items = settle(town);
  assert.ok(items.filter(p => p.type === 'stone').length >= 3);
  visitFootprints(town, items, (p, type) => {
    const h = heightAt(p.x, p.z), m = masksAt(p.x, p.z);
    assert.ok(h > .4 && m.river < .15 && m.road < .2);
    assert.ok(p.y <= h + 1e-5);
    if (type === 'stone') assert.ok(Math.abs(p.y - h) < .006);
  });
  for (const blocked of [{ height: () => .39 }, { road: () => .25 }, { river: () => .16 }]) {
    terrain(blocked);
    assert.deepEqual(settle(fixture([['house', 0, 0]])), []);
  }
});

test('Lối đá dừng ở phố đi bộ và không mọc lại bên kia vật cản', () => {
  terrain();
  const buildings = [['house', 0, 0]];
  const free = settle(fixture(buildings)).filter(p => p.type === 'stone');
  const streets = [{ a: [-2, 1.68], b: [2, 1.68] }];
  const town = fixture(buildings, { streets });
  const items = settle(town);
  const path = items.filter(p => p.type === 'stone');
  assert.ok(path.length > 0 && path.length < free.length);
  assert.deepEqual(path, free.slice(0, path.length));
  visitFootprints(town, items, p => assert.ok(Math.abs(p.z - 1.68) > .66));
});

test('Sân làng ở rìa ngoài, tránh ruộng lệch tâm và cả góc khu noFarm', () => {
  terrain();
  const village = { x: 0, z: 0, r: 11, field: { x: 13, z: 1 } };
  const reserve = { x: -12.7, z: 1.5, r: 1.8, noFarm: true };
  const buildings = Array.from({ length: 11 }, (_, i) =>
    ['house', 8 * Math.cos(i * 2 * Math.PI / 11), 8 * Math.sin(i * 2 * Math.PI / 11), i]);
  const town = fixture(buildings, { sites: [], clearings: [village, reserve] });
  const items = settle(town);
  assert.ok(items.length >= 5 && items.length < settle(fixture(buildings)).length);
  visitFootprints(town, items, p => {
    assert.ok(Math.hypot(p.x, p.z) > 11 && Math.hypot(p.x, p.z) < 16);
    assert.equal(inField(village, p.x, p.z), false);
    assert.ok(Math.abs(p.x - reserve.x) > reserve.r || Math.abs(p.z - reserve.z) > reserve.r);
  });
});
