import { sizeOf } from '../src/worldScale.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CellScatter } from '../src/scatter.js';
import { CELL, CAPS, Workcamps, planWorkcampCell, workcampModels } from '../src/workcamps.js';
import { world } from '../src/world.js';

const village = { x: -80, z: 16, r: 11 };
const quarry = {
  heightAt: (x, z) => 13 + 0.22 * x + 0.09 * z,
  masksAt: () => ({ forest: 0.1 }),
};
const forestEdge = {
  heightAt: () => 8,
  masksAt: (x, z) => ({ forest: z < 16 ? 0.85 : 0.2 }),
};
const quarryTypes = ['cutFace', 'stoneStack', 'stoneTools', 'stoneCart', 'crane', 'hangingStone', 'stoneDust'];
const loggingTypes = ['logPile', 'ringedStump', 'sawbuck', 'axe', 'buffaloCart', 'bambooShelter', 'campfire', 'smoke'];
const sample = (land, ctx = {}) => planWorkcampCell(0, 0, { seed: 2, clearings: [village], land, ...ctx });
const ofType = (items, type) => items.filter(p => p.type === type);
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} khác ${b}`);

test('cùng seed tái tạo cùng trại sau khi ghé ô khác, đổi seed cho bố cục khác', () => {
  for (const land of [quarry, forestEdge]) {
    const a = sample(land), b = sample(land, { seed: 3 });
    assert.ok(a.length > 0 && b.length > 0);
    planWorkcampCell(-1, 1, { seed: 2, clearings: [village] }, land);
    assert.deepEqual(sample(land), a);
    assert.notDeepEqual(b, a);
  }
});

test('mỗi loại chiếm khoảng một phần năm số ô thích hợp, gồm cả ô tọa độ âm', () => {
  for (const land of [quarry, forestEdge]) {
    let populated = 0;
    for (let cz = -10; cz < 10; cz++) {
      for (let cx = -10; cx < 10; cx++) {
        const x = cx * CELL, z = cz * CELL;
        const nearby = { ...village, x: village.x + x, z: village.z + z };
        const local = {
          heightAt: (px, pz) => land.heightAt(px - x, pz - z),
          masksAt: (px, pz) => land.masksAt(px - x, pz - z),
        };
        const items = planWorkcampCell(cx, cz, { seed: 2, clearings: [nearby] }, local);
        if (items.length) populated++;
        for (const p of items) {
          assert.ok(p.x >= x && p.x < x + CELL && p.z >= z && p.z < z + CELL);
          assert.ok(distance(p, nearby) >= 40 && distance(p, nearby) <= 160);
        }
      }
    }
    const rate = populated / 400;
    assert.ok(rate > 0.15 && rate < 0.25, `tỉ lệ trại ${rate}`);
  }
});

test('đo khoảng cách từ làng gần nhất và chừa khu thành phố theo wx/wz', () => {
  const center = { x: 16, z: 16, r: 11 };
  const town = { x: 1000, y: 920, wx: 16, wz: 16, radius: 23 };
  for (const land of [quarry, forestEdge]) {
    assert.ok(sample(land).length);
    for (const clearings of [[], [center, village], [{ x: -161, z: 16, r: 11 }]]) {
      assert.deepEqual(sample(land, { clearings }), []);
    }
    assert.deepEqual(sample(land, { sites: [town] }), []);
    assert.ok(sample(land, { sites: [{ ...town, x: 16, y: 16, wx: 1000, wz: 920 }] }).length);
    // Kiểm tra các ô bị hai ranh giới 40/160 cắt ngang, thay vì chỉ thử ở tâm ô.
    for (const villageX of [-28, -140]) {
      const v = { x: villageX, z: 16, r: 11 };
      let count = 0;
      for (let seed = 0; seed < 64; seed++) {
        for (const p of sample(land, { seed, clearings: [v] })) {
          assert.ok(distance(p, v) >= 40 && distance(p, v) <= 160);
          count++;
        }
      }
      assert.ok(count > 0);
    }
  }
});

test('cả hai trại tránh biển, sông, cát, tuyết dày và đường', () => {
  for (const land of [quarry, forestEdge]) {
    for (const key of ['river', 'desert', 'cold', 'road']) {
      assert.deepEqual(sample({ ...land, masksAt: (x, z) => ({ ...land.masksAt(x, z), [key]: 0.95 }) }), [], key);
    }
    // Dời nguyên địa hình theo Y để độ dốc vẫn phù hợp nếu bỏ qua nước/tuyết.
    for (const offset of [-40, 78]) {
      assert.deepEqual(sample({ ...land, heightAt: (x, z) => land.heightAt(x, z) + offset }), []);
    }
    const type = land === quarry ? 'stoneCart' : 'bambooShelter';
    const prop = ofType(sample(land), type)[0];
    const patch = { x: prop.x + 1.44, z: prop.z };
    for (const key of ['river', 'desert', 'cold']) {
      const mixed = { ...land, masksAt: (x, z) => ({
        ...land.masksAt(x, z), [key]: distance({ x, z }, patch) < 0.16 ? 1 : 0,
      }) };
      assert.ok(ofType(sample(mixed), type).every(p => distance(p, prop) > 0.1), `mép ${type} trên ${key}`);
    }
  }
});

test('mỏ chỉ trên sườn thoáng dốc vừa, bậc đá hướng lên dốc, xe đứng theo mặt đất', () => {
  const plane = (gx, gz) => ({ ...quarry, heightAt: (x, z) => 18 + gx * (x - 16) + gz * (z - 16) });
  for (const [gx, gz] of [[0, 0], [0.06, 0.06], [0.43, -0.43], [0.9, 0]]) {
    assert.deepEqual(sample(plane(gx, gz)), []);
  }
  for (const [gx, gz] of [[0.24, 0], [-0.02, -0.31], [-0.14, 0.14]]) {
    const items = sample(plane(gx, gz));
    assert.deepEqual(new Set(items.map(p => p.type)), new Set(quarryTypes));
    const face = ofType(items, 'cutFace')[0], grade = Math.hypot(gx, gz);
    close(Math.sin(face.yaw), gx / grade);
    close(Math.cos(face.yaw), gz / grade);
    const cart = ofType(items, 'stoneCart')[0];
    const up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(cart.rx, cart.yaw, cart.rz));
    close(up.distanceTo(new THREE.Vector3(-gx, 1, -gz).normalize()), 0);
  }
  assert.deepEqual(sample({ ...quarry, masksAt: () => ({ forest: 0.85 }) }), []);
});

test('trại gỗ nằm ở phía nhiều cây của bìa rừng bằng phẳng', () => {
  const logging = sample(forestEdge);
  assert.deepEqual(new Set(logging.map(p => p.type)), new Set(loggingTypes));
  for (const p of logging) assert.ok(forestEdge.masksAt(p.x, p.z).forest >= 0.5);
  for (const cover of [0, 0.35, 1]) {
    assert.deepEqual(sample({ ...forestEdge, masksAt: () => ({ forest: cover }) }), []);
  }
  assert.deepEqual(sample({ ...forestEdge, heightAt: x => 9 + 0.12 * x }), []);
  // Cùng ô có sườn dốc vừa ở cả hai phía. Chỉ phía thưa cây đủ điều kiện làm mỏ.
  const hillside = sample({ ...forestEdge, heightAt: x => 9 + 0.33 * x });
  assert.deepEqual(new Set(hillside.map(p => p.type)), new Set(quarryTypes));
  assert.ok(hillside.every(p => forestEdge.masksAt(p.x, p.z).forest < 0.5));
});

test('hai ô mẫu đủ mô hình, bậc đá và tầng gỗ, các chi tiết ghép đúng điểm tựa', () => {
  const models = workcampModels(), types = [...quarryTypes, ...loggingTypes].sort();
  assert.deepEqual(Object.keys(models).sort(), types);
  assert.deepEqual(Object.keys(CAPS).sort(), types);
  const mine = sample(quarry), camp = sample(forestEdge);
  for (const type of types) {
    const count = ofType([...mine, ...camp], type).length, g = models[type];
    assert.ok(count > 0 && count <= CAPS[type], type);
    const vertices = g.getAttribute('position').count;
    assert.ok(g.isBufferGeometry && vertices >= 6, type);
    for (const attr of ['normal', 'color', 'fx']) assert.equal(g.getAttribute(attr).count, vertices, type);
    g.computeBoundingSphere();
    assert.ok(Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius > 0);
  }
  const rock = ofType(mine, 'stoneStack')[0], tools = ofType(mine, 'stoneTools')[0];
  assert.equal(distance(rock, tools), 0);
  const stump = ofType(camp, 'ringedStump').find(p => distance(p, ofType(camp, 'axe')[0]) === 0);
  assert.ok(stump);
  const yTop = (type, x, z) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 4, z), new THREE.Vector3(0, -1, 0));
    const hits = ray.intersectObject(new THREE.Mesh(models[type]), false);
    assert.ok(hits.length, type);
    return hits[0].point.y;
  };
  for (const [z, level] of [[-0.8, 0.48], [-0.35, 0.96], [0.30, 1.44]]) close(yTop('cutFace', 0.22, z), level);
  const lower = yTop('logPile', 0, -0.50), middle = yTop('logPile', 0, -0.25), upper = yTop('logPile', 0, 0);
  assert.ok(lower > 0.3 && middle > lower + 0.28 && upper > middle + 0.28);
  const top = yTop('ringedStump', 0, 0);
  models.axe.computeBoundingBox();
  assert.ok(models.axe.boundingBox.min.y < top && models.axe.boundingBox.max.y > top + 0.5);
  const fire = ofType(camp, 'campfire')[0], smoke = ofType(camp, 'smoke');
  assert.equal(smoke.length, 3);
  assert.ok(smoke.every(p => distance(p, fire) === 0 && p.y > fire.y));
});

test('update bằng dữ liệu world thực thi CellScatter, lắc tải quanh ròng rọc và nâng khói khi camera đứng yên', () => {
  const saved = { ...world }, W = 100, size = 200;
  Object.assign(world, { W, H: W, sizeX: size, sizeZ: size,
    heights: new Float32Array(W * W), mask0: new Uint8Array(W * W * 4), mask1: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4),
  });
  try {
    for (let i = 0; i < W * W; i++) {
      const x = (i % W + 0.5) * 2 - size / 2, z = (Math.floor(i / W) + 0.5) * 2 - size / 2;
      world.heights[i] = Math.max(1, 19 + 0.24 * Math.min(0, x));
      world.mask0[4 * i] = x > 0 && z < 16 ? 220 : 20;
      world.mask0[4 * i + 3] = 255;
    }
    const layer = new Workcamps({ seed: 2, clearings: [village] });
    assert.ok(layer instanceof CellScatter);
    const camera = { position: { x: 16, y: 23, z: 16 } };
    function refresh(time) {
      layer.update(camera, time);
      for (let i = 0; layer.queue.length && i < 160; i++) layer.update(camera, time);
      assert.equal(layer.queue.length, 0);
    }
    refresh(0);
    const matrices = type => {
      const mesh = layer.meshes[type];
      return Array.from({ length: mesh.count }, (_, i) => new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, i * 16));
    };
    for (const [type, mesh] of Object.entries(layer.meshes)) {
      assert.ok(mesh.isInstancedMesh && mesh.count > 0 && mesh.count <= CAPS[type], type);
      assert.equal(mesh.instanceMatrix.count, CAPS[type]);
    }
    assert.ok(layer.meshes.smoke.material.transparent && !layer.meshes.smoke.material.depthWrite);
    const load = matrices('hangingStone'), cranes = matrices('crane'), buffalo = matrices('buffaloCart'), smoke = matrices('smoke');
    layer.update(camera, 0.42);
    assert.deepEqual(matrices('crane'), cranes);
    assert.deepEqual(matrices('buffaloCart'), buffalo);
    const origin = m => new THREE.Vector3().setFromMatrixPosition(m);
    matrices('hangingStone').forEach((m, i) => {
      close(origin(m).distanceTo(origin(cranes[i])), 0);
      const tip = matrix => new THREE.Vector3(0, -1.43, 0).applyMatrix4(matrix);
      const swing = tip(m).distanceTo(tip(load[i]));
      assert.ok(swing > 0.00001 && swing < 0.19);
      close(tip(m).distanceTo(origin(m)), 1.43 * sizeOf('hangingStone'));
    });
    const risen = matrices('smoke').filter((m, i) => origin(m).y - origin(smoke[i]).y > 0.15);
    assert.ok(risen.length >= smoke.length * 2 / 3);
    camera.position.x += 1000;
    refresh(0);
    assert.ok(Object.values(layer.meshes).every(mesh => mesh.count === 0));
    camera.position.x -= 1000;
    refresh(0);
    assert.deepEqual(matrices('hangingStone'), load);
    assert.deepEqual(matrices('smoke'), smoke);
  } finally {
    for (const k of Object.keys(world)) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  }
});

test('mỏ đá chỉ dựng ở làng nghề quarry và trại gỗ chỉ dựng ở làng nghề forestry', () => {
  assert.deepEqual(sample(quarry, { clearings: [{ ...village, roles: new Set(['farming']) }] }), []);
  assert.deepEqual(sample(quarry, { clearings: [{ ...village, roles: new Set(['forestry']) }] }), []);
  assert.ok(sample(quarry, { clearings: [{ ...village, roles: new Set(['quarry']) }] }).length > 0);

  assert.deepEqual(sample(forestEdge, { clearings: [{ ...village, roles: new Set(['farming']) }] }), []);
  assert.deepEqual(sample(forestEdge, { clearings: [{ ...village, roles: new Set(['quarry']) }] }), []);
  assert.ok(sample(forestEdge, { clearings: [{ ...village, roles: new Set(['forestry']) }] }).length > 0);
});
