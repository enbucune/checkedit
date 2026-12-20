import { sizeOf } from '../src/worldScale.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAPS, CELL, LAND, Fishing, fishingModels, planFishingCell } from '../src/fishing.js';
import { CellScatter } from '../src/scatter.js';
import { heightAt, masksAt, world } from '../src/world.js';

const lake = {
  heightAt: (x, z) => 0.10 * (Math.hypot(x - 16, z - 16) - 10),
  masksAt: () => ({ river: 0 }),
};
const river = {
  heightAt: (x, z) => 6 + 0.006 * x + 0.003 * z,
  masksAt: (x, z) => ({ river: Math.max(0, Math.min(1, 1.8 - 0.21 * Math.abs(x - 16 + 0.42 * (z - 16)))) }),
};
const clearings = [{ x: 49, z: 16, r: 9 }];
const sample = (land = lake, ctx = {}) => planFishingCell(0, 0, { seed: 8, land, clearings, ...ctx });
const close = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, `${a} khác ${b}`);
const of = (items, type) => items.find(p => p.type === type);
const surface = (land, p) => Math.max(0, land.heightAt(p.x, p.z));
const wet = (land, p) => land.heightAt(p.x, p.z) <= 0 || land.masksAt(p.x, p.z).river > 0.46;
const offset = (p, u, v) => ({
  x: p.x + u * Math.cos(p.yaw) + v * Math.sin(p.yaw),
  z: p.z - u * Math.sin(p.yaw) + v * Math.cos(p.yaw),
});

test('cùng ô và seed tái hiện bến, khoảng một phần năm ô bờ phù hợp có bến', () => {
  assert.equal(LAND.heightAt, heightAt);
  assert.equal(LAND.masksAt, masksAt);
  const a = sample(), b = sample(lake, { seed: 21 });
  assert.ok(a.length && b.length);
  assert.notDeepEqual(a, b);
  const shore = { heightAt: x => (Math.abs(x) - 16) * 0.1, masksAt: () => ({}) };
  let occupied = 0;
  for (let cz = -256; cz < 256; cz++) {
    const ctx = { seed: 8, land: shore, clearings: [{ x: 48, z: (cz + 0.5) * CELL, r: 10 }] };
    if (planFishingCell(0, cz, ctx).length) occupied++;
  }
  const rate = occupied / 512;
  assert.ok(rate > 0.16 && rate < 0.24, `tỉ lệ ${rate}`);
  assert.deepEqual(sample(), a);
});

test('cần cả bờ và nước yên đủ rộng, trong tầm làng và ngoài khu nhà', () => {
  const uniform = (h, river) => ({ heightAt: () => h, masksAt: () => ({ river }) });
  const steep = { ...river, heightAt: (x, z) => 18 + 0.4 * z };
  const stream = { ...river, masksAt: x => ({ river: Math.abs(x - 16) < 1.1 ? 1 : 0 }) };
  const cliff = { ...lake, heightAt: x => x < 16 ? -1 : 5 };
  const openSea = { ...lake, heightAt: x => (x - 16) * 0.1 };
  for (const land of [uniform(-1, 0), uniform(0, 0), uniform(0.12, 0), uniform(5, 1), steep, stream, cliff, openSea]) {
    assert.deepEqual(sample(land), []);
  }
  for (const villages of [[], [{ x: 800, z: 16, r: 9 }], [{ x: 16, z: 16, r: 25 }]]) {
    assert.deepEqual(sample(lake, { clearings: villages }), []);
  }
  assert.deepEqual(sample(lake, { sites: [{ wx: 16, wz: 16, radius: 18 }] }), []);
});

test('bến nối bờ với nước, thuyền, phao và sen nằm đúng mặt hồ hoặc mặt sông cao', () => {
  for (const land of [lake, river]) {
    const items = sample(land), dock = of(items, 'dock'), boat = of(items, 'boat');
    assert.ok(dock && boat);
    assert.ok(wet(land, dock));
    for (const u of [-0.62, 0.62]) {
      assert.ok(!wet(land, offset(dock, u, -1.6)));
      assert.ok(wet(land, offset(dock, u, 1.6)));
    }
    assert.ok(dock.y > surface(land, dock) && dock.y - surface(land, dock) < 0.8);
    const piles = items.filter(p => p.type === 'pile');
    assert.equal(piles.length, 6);
    for (const p of piles) {
      assert.ok(p.y < dock.y && p.y - p.sy < land.heightAt(p.x, p.z));
    }
    for (const type of ['boat', 'float', 'fish', 'ripple', 'lotus']) {
      for (const p of items.filter(it => it.type === type)) {
        assert.ok(wet(land, p), type);
        close(p.y, surface(land, p), type === 'lotus' ? 0.03 : 1e-8);
      }
    }
    for (const z of [-1.3, -0.8, 0, 0.8, 1.3]) {
      for (const x of [-0.48, 0, 0.48]) assert.ok(wet(land, offset(boat, x, z)));
    }
    const hut = of(items, 'fishingHut'), rack = of(items, 'dryingRack');
    for (const p of [hut, rack]) {
      close(p.y, land.heightAt(p.x, p.z));
      for (const x of [-0.81, 0, 0.81]) {
        for (const z of [-0.49, 0.49]) assert.ok(!wet(land, offset(p, x, z)));
      }
    }
    for (const x of [-0.68, 0.68]) {
      for (const z of [2.4, 3.76]) assert.ok(wet(land, offset(hut, x, z)));
    }
  }
});

test('ô mẫu đủ chi tiết, người ngồi trên ghế ở đầu cầu, dây nối ngọn cần với phao', () => {
  const items = sample(), geos = fishingModels();
  const types = ['dock', 'pile', 'stool', 'bucket', 'angler', 'rod', 'line', 'float', 'dragonfly',
    'boat', 'fish', 'ripple', 'reeds', 'lotus', 'fishingHut', 'dryingRack'].sort();
  assert.deepEqual([...new Set(items.map(p => p.type))].sort(), types);
  assert.deepEqual(Object.keys(CAPS).sort(), types);
  assert.deepEqual(Object.keys(geos).sort(), types);
  for (const [type, g] of Object.entries(geos)) {
    g.computeBoundingBox();
    g.computeBoundingSphere();
    assert.ok(Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius > 0, type);
    for (const attr of ['normal', 'color', 'fx']) assert.equal(g.attributes[attr].count, g.attributes.position.count);
  }
  const dock = of(items, 'dock'), stool = of(items, 'stool'), angler = of(items, 'angler');
  const boards = new THREE.Mesh(geos.dock);
  boards.position.set(dock.x, dock.y, dock.z);
  boards.rotation.y = dock.yaw;
  boards.updateMatrixWorld();
  for (const prop of [stool, of(items, 'bucket')]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(prop.x, prop.y + 1, prop.z), new THREE.Vector3(0, -1, 0));
    const [hit] = ray.intersectObject(boards);
    assert.ok(hit);
    close(hit.point.y, prop.y);
    assert.ok(wet(lake, prop) && Math.hypot(prop.x - dock.x, prop.z - dock.z) > 0.85);
  }
  close(angler.x, stool.x);
  close(angler.z, stool.z);
  close(angler.y, stool.y + geos.stool.boundingBox.max.y * sizeOf('stool'));
  const rod = of(items, 'rod'), line = of(items, 'line'), float = of(items, 'float');
  const fly = of(items, 'dragonfly');
  function distanceToRod(p) {
    const pos = geos.rod.attributes.position;
    let nearest = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const vertex = offset(rod, pos.getX(i) * sizeOf('rod'), pos.getZ(i) * sizeOf('rod'));
      nearest = Math.min(nearest, Math.hypot(vertex.x - p.x, vertex.z - p.z, rod.y + pos.getY(i) * sizeOf('rod') - p.y));
    }
    return nearest;
  }
  assert.ok(distanceToRod(fly) < 0.035);
  assert.ok(distanceToRod({ ...line, y: line.y + line.sy }) < 0.02);
  close(line.x, float.x);
  close(line.z, float.z);
  assert.ok(line.y < float.y && fly.y > angler.y);
  const hull = geos.boat, glow = hull.attributes.fx, pos = hull.attributes.position;
  const lit = Array.from({ length: glow.count }, (_, i) => i).filter(i => glow.getX(i) > 0);
  assert.ok(lit.length && lit.every(i => glow.getX(i) < 0.5 && pos.getZ(i) > 0.6 && pos.getY(i) > 0.5));
  assert.ok(hull.boundingBox.min.y < 0 && hull.boundingBox.max.y > 0.85);
});

test('camera đứng yên vẫn thấy phao nhấp nhô, thuyền lắc, cá nhảy theo parabol rồi vòng sóng lan và mờ', t => {
  const saved = { ...world };
  t.after(() => {
    for (const key in world) if (!(key in saved)) delete world[key];
    Object.assign(world, saved);
  });
  // Một hồ nằm gọn trong ô (0, 0), nạp qua LAND thật với lưới độ cao giả, không cần renderer.
  const W = 128, size = 256;
  Object.assign(world, { W, H: W, sizeX: size, sizeZ: size,
    heights: Float32Array.from({ length: W * W }, (_, i) =>
      lake.heightAt(((i % W + 0.5) / W - 0.5) * size, ((Math.floor(i / W) + 0.5) / W - 0.5) * size)),
    mask0: new Uint8Array(W * W * 4), mask1: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4).fill(128) });
  const layer = new Fishing({ seed: 8, clearings });
  assert.ok(layer instanceof CellScatter);
  const camera = { position: new THREE.Vector3(16, 4, 16) };
  function update(time) {
    layer.update(camera, time);
    for (let i = 0; layer.queue.length && i < 100; i++) layer.update(camera, time);
    assert.equal(layer.queue.length, 0);
  }
  update(0);
  for (const [type, mesh] of Object.entries(layer.meshes)) {
    assert.ok(mesh.isInstancedMesh && mesh.count > 0 && mesh.count <= CAPS[type], type);
    assert.equal(mesh.instanceMatrix.count, CAPS[type]);
  }
  const { fish, ripple, float, boat, dock } = layer.meshes;
  assert.equal(fish.count, 1);
  assert.equal(ripple.count, 1);
  assert.ok(ripple.material.transparent && !ripple.material.depthWrite);
  const matrix = mesh => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(0, m);
    return m;
  };
  const position = m => new THREE.Vector3().setFromMatrixPosition(m);
  const radius = m => new THREE.Vector3().setFromMatrixColumn(m, 0).length();
  const dockPose = matrix(dock), floatStart = position(matrix(float)), boatStart = matrix(boat);
  const frames = [];
  for (let i = 0; i < 440; i++) {
    update(i / 20);
    const f = matrix(fish), r = matrix(ripple);
    frames.push({ jumping: radius(f) > 0, fish: position(f), center: position(r), radius: radius(r),
      opacity: ripple.instanceColor.getX(0), floatY: position(matrix(float)).y });
  }
  const start = frames.findIndex((f, i) => i > 0 && f.jumping && !frames[i - 1].jumping);
  assert.ok(start > 0);
  const splash = frames.findIndex((f, i) => i > start && !f.jumping);
  assert.ok(splash > start);
  const air = frames.slice(start, splash), mid = air[Math.floor(air.length / 2)];
  assert.ok(air.length > 10 && air.length < 30 && air.every(f => f.opacity === 0));
  assert.ok(mid.fish.y > air[0].fish.y + 0.55 && mid.fish.y > air.at(-1).fish.y + 0.55);
  const speed = air[1].fish.clone().sub(air[0].fish);
  const secondDiff = i => air[i + 1].fish.y + air[i - 1].fish.y - 2 * air[i].fish.y;
  assert.ok(Math.hypot(speed.x, speed.z) > 0.04 && secondDiff(1) < -0.008);
  for (let i = 1; i < air.length - 1; i++) {
    close(air[i + 1].fish.x - air[i].fish.x, speed.x);
    close(air[i + 1].fish.z - air[i].fish.z, speed.z);
    close(secondDiff(i), secondDiff(1));
    assert.ok(wet(LAND, air[i].fish));
  }
  const end = frames.findIndex((f, i) => i > splash && f.opacity === 0);
  const rings = frames.slice(splash, end);
  assert.ok(end > splash + 8 && frames[end].radius === 0);
  assert.ok(rings[0].center.distanceTo(air.at(-1).fish) < 0.18);
  for (let i = 1; i < rings.length; i++) {
    assert.ok(rings[i].radius > rings[i - 1].radius && rings[i].opacity < rings[i - 1].opacity);
    close(rings[i].center.distanceTo(rings[0].center), 0);
  }
  assert.ok(frames.filter(f => f.jumping).length < frames.length * 0.18);
  const levels = frames.map(f => f.floatY);
  assert.ok(Math.max(...levels) - Math.min(...levels) > 0.06 && Math.max(...levels.map(Math.abs)) < 0.05);
  close(position(matrix(float)).x, floatStart.x);
  close(position(matrix(float)).z, floatStart.z);
  assert.ok(Math.abs(boatStart.elements[13] - matrix(boat).elements[13]) > 0.001);
  assert.notDeepEqual(boatStart.elements.slice(0, 12), matrix(boat).elements.slice(0, 12));
  assert.deepEqual(matrix(dock), dockPose);

  // Dỡ ô, quay về đúng thời điểm giữa cú nhảy rồi giữa vòng sóng.
  camera.position.set(-95, 4, -95);
  update(0);
  assert.equal(fish.count, 0);
  camera.position.set(16, 4, 16);
  update((start + 5) / 20);
  assert.deepEqual(position(matrix(fish)), frames[start + 5].fish);
  update((splash + 5) / 20);
  close(radius(matrix(ripple)), rings[5].radius);
  close(ripple.instanceColor.getX(0), rings[5].opacity);
});

test('chỉ dựng bến câu ở làng nghề fishing', () => {
  assert.deepEqual(sample(lake, { clearings: [{ ...clearings[0], roles: new Set(['farming']) }] }), []);
  assert.ok(sample(lake, { clearings: [{ ...clearings[0], roles: new Set(['fishing']) }] }).length > 0);
});
