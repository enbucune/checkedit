import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4 } from 'three';
import { sizeOf } from '../src/worldScale.js';
import { CAPS, CELL, LAND, Market, marketModels, planMarketCell } from '../src/market.js';
import { farmAt, heightAt, masksAt, world } from '../src/world.js';

const village = { x: 0, z: 0, r: 11 };
const stallTypes = ['fruitStall', 'vegetableStall', 'fishStall', 'riceStall', 'potteryStall', 'flowerStall', 'phoStall'];
const shoppers = ['basketShopper', 'shoulderCarrier', 'mother', 'runningChild', 'bikePusher'];
const ground = (c = village, angle = 0) => {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return {
    heightAt: (x, z) => 3 + (x - c.x) * 0.014 - (z - c.z) * 0.035,
    masksAt: (x, z) => {
      const u = x - c.x, v = z - c.z;
      return { road: +(u * cos + v * sin > 5 && Math.abs(-u * sin + v * cos) < 2),
        river: 0, forest: 0, desert: 0, cold: 0, red: 0, flat: 0 };
    },
    farmAt: () => 0,
  };
};
const flatLand = () => ({ ...ground(), heightAt: () => 3 });
const cellsAround = (c, ctx) => {
  const plans = [];
  for (let cx = Math.floor((c.x - 90) / CELL); cx <= Math.floor((c.x + 90) / CELL); cx++) {
    for (let cz = Math.floor((c.z - 90) / CELL); cz <= Math.floor((c.z + 90) / CELL); cz++) {
      const items = planMarketCell(cx, cz, ctx);
      if (items.length) plans.push(items);
    }
  }
  return plans;
};
const all = (land, extra = {}) => cellsAround(village, { clearings: [village], land, ...extra }).flat();
const byType = (items, type) => items.filter(it => it.type === type);
const only = (items, type) => {
  const matches = byType(items, type);
  assert.equal(matches.length, 1, type);
  return matches[0];
};
const close = (a, b, tolerance = 1e-5) => assert.ok(Math.abs(a - b) < tolerance, `${a} ≉ ${b}`);

test('cùng làng, cùng địa hình cho một kế hoạch tất định, kể cả khi chợ vắt qua ranh giới ô', () => {
  assert.deepEqual(LAND, { heightAt, masksAt, farmAt });
  const ctx = { clearings: [village], land: ground() };
  const plans = cellsAround(village, ctx);
  assert.equal(plans.length, 1);
  assert.deepEqual(plans, cellsAround(village, ctx));
  assert.ok(new Set(plans[0].map(p => Math.floor(p.x / CELL))).size > 1);
  assert.deepEqual(planMarketCell(-30, 91, ctx), []);
  assert.deepEqual(planMarketCell(0, 0, {}), []);
});

test('khoảng một phần ba số làng trên đất hợp lệ có chợ, mỗi chợ đủ sạp và khách', () => {
  let count = 0;
  const sizes = new Set(), crowds = new Set();
  for (let i = -100; i < 100; i++) {
    const c = { x: i * 240, z: -120, r: 11 };
    const plans = cellsAround(c, { clearings: [c], land: { ...ground(c), heightAt: () => 3 } });
    assert.ok(plans.length <= 1);
    for (const items of plans) {
      const n = items.filter(it => stallTypes.includes(it.type)).length;
      const k = items.filter(it => shoppers.includes(it.type)).length;
      assert.ok(n >= 6 && n <= 10 && k >= 5 && k <= 9);
      assert.equal(new Set(items.filter(it => stallTypes.includes(it.type)).map(it => it.type)).size, 7);
      only(items, 'marketGate'); only(items, 'mother'); only(items, 'runningChild'); only(items, 'bikePusher');
      for (const type of Object.keys(CAPS)) assert.ok(byType(items, type).length <= CAPS[type]);
      sizes.add(n); crowds.add(k); count++;
    }
  }
  assert.ok(count >= 48 && count <= 84, `${count}/200 làng có chợ`);
  assert.ok(sizes.size > 1 && crowds.size > 1);
});

test('hai dãy đối diện, cổng hướng ra đường, tất cả mẫu ở cách tâm làng 35–90 đơn vị', () => {
  for (const angle of [0, 0.78, 2.63, -1.55]) {
    const land = { ...ground(village, angle), heightAt: (x, z) => 4 + 0.012 * x + 0.023 * z };
    const items = all(land), gate = only(items, 'marketGate'), rows = [[], []];
    const forward = [Math.sin(gate.yaw), Math.cos(gate.yaw)];
    assert.ok([1, 2, 3, 4, 5, 6].some(d => land.masksAt(gate.x + d * forward[0], gate.z + d * forward[1]).road));
    for (const it of items) {
      const d = Math.hypot(it.x, it.z);
      assert.ok(d >= 35 && d <= 90 && !land.masksAt(it.x, it.z).road, it.type);
      if (['aisleAwning', 'choppingArm', 'ladlingArm', 'stoveSteam'].includes(it.type)) continue;
      close(it.y, land.heightAt(it.x, it.z));
      if (!stallTypes.includes(it.type)) continue;
      const u = (it.x - gate.x) * forward[1] - (it.z - gate.z) * forward[0];
      const v = (it.x - gate.x) * forward[0] + (it.z - gate.z) * forward[1];
      assert.ok(v < 0 && Math.abs(u) > 2.5);
      const facing = Math.sin(it.yaw) * forward[1] - Math.cos(it.yaw) * forward[0];
      close(facing, -Math.sign(u));
      rows[+(u > 0)].push(v);
    }
    assert.ok(Math.abs(rows[0].length - rows[1].length) <= 1);
    for (const row of rows) {
      row.sort((a, b) => a - b);
      assert.ok(row.length >= 3 && row.every((v, i) => !i || v - row[i - 1] > 3));
    }
  }
});

test('phải có đường từ đầu làng tới sát chợ và cả bãi phải khô, thoải, ngoài ruộng', () => {
  const l = flatLand();
  for (const patch of [{ road: 0 }, { road: 1 }, { river: 0.2 }, { forest: 0.5 }, { desert: 0.5 }, { cold: 0.5 }]) {
    assert.deepEqual(all({ ...l, masksAt: (x, z) => ({ ...l.masksAt(x, z), ...patch }) }), [], JSON.stringify(patch));
  }
  for (const road of [(x, z) => x > 44 && Math.abs(z) < 2, (x, z) => x > 5 && x < 41 && Math.abs(z) < 2]) {
    assert.deepEqual(all({ ...l, masksAt: (x, z) => ({ ...l.masksAt(x, z), road: +road(x, z) }) }), []);
  }
  assert.deepEqual(all({ ...l, heightAt: () => -1 }), []);
  assert.deepEqual(all({ ...l, heightAt: (x, z) => 30 + 0.4 * z }), []);
  assert.deepEqual(all({ ...l, farmAt: () => 0.081 }), []);
  assert.ok(all({ ...l, farmAt: (x, z, m) => { assert.equal(m.flat, 0); return 0.08; } }).length);
  assert.deepEqual(all(l, { clearings: [] }), []);
  assert.deepEqual(all(l, { clearings: [{ ...village, noFarm: true }] }), []);
  assert.deepEqual(all(l, { sites: [{ wx: 60, wz: 0, radius: 48 }] }), []);
});

test('une bande interdite coupant uniquement les étals ou leur allée invalide la parcelle entière', () => {
  const l = flatLand();
  // Bande étroite des deux côtés de la route : les centres des parcelles restent sur terre.
  const band = (x, z) => Math.abs(z) >= 6 && Math.abs(z) <= 7.6;
  for (const name of ['road', 'river', 'forest', 'desert', 'cold']) {
    const land = { ...l, masksAt: (x, z) => {
      const m = l.masksAt(x, z);
      return band(x, z) ? { ...m, [name]: 1 } : m;
    } };
    assert.deepEqual(all(land), [], name);
  }
  assert.deepEqual(all({ ...l, farmAt: (x, z) => +band(x, z) }), []);
  assert.deepEqual(all({ ...l, heightAt: (x, z) => band(x, z) ? 4 : 3 }), []);
  assert.deepEqual(all(l, { avoid: band }), []);
  assert.deepEqual(all(l, { avoid: () => true }), []);

  const original = all(l), cage = only(original, 'roosterCage');
  const excluded = (x, z) => Math.hypot(x - cage.x, z - cage.z) < 0.05;
  const shifted = all(l, { avoid: excluded });
  assert.ok(shifted.length && shifted.every(it => !excluded(it.x, it.z)));
  assert.notDeepEqual(only(shifted, 'roosterCage'), cage);
  const market = new Market({ clearings: [village], land: l }, {}, band);
  assert.deepEqual(market.plan(0, 0), []);
});

test('tất cả loại sạp, động tác và đồ phụ có hình học màu, kích thước và sức chứa phù hợp', () => {
  const models = marketModels(), items = all(flatLand());
  const expected = [...stallTypes, ...shoppers, 'marketGate', 'aisleAwning', 'roosterCage', 'handBasket', 'crate',
    'cargoTricycle', 'sleepingDog', 'ladlingArm', 'choppingArm', 'stoveSteam'].sort();
  assert.deepEqual(Object.keys(models).sort(), expected);
  assert.deepEqual(Object.keys(CAPS).sort(), expected);
  assert.equal(byType(items, 'choppingArm').length, byType(items, 'fishStall').length);
  for (const type of ['ladlingArm', 'stoveSteam']) assert.equal(byType(items, type).length, byType(items, 'phoStall').length);
  for (const type of expected) {
    const geo = models[type], n = geo.getAttribute('position').count;
    assert.ok(byType(items, type).length > 0 && CAPS[type] >= byType(items, type).length, type);
    for (const attr of ['color', 'normal', 'fx']) assert.equal(geo.getAttribute(attr).count, n);
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    assert.ok(b.min.toArray().every(Number.isFinite) && b.max.toArray().every(Number.isFinite));
    assert.ok(n / 3 < 4000 && n > 0, type);
    if (stallTypes.includes(type)) assert.ok(b.min.y < 0.1 && b.max.y > 1.8 && b.max.x - b.min.x > 2.4);
  }
  assert.ok(models.runningChild.boundingBox.max.y < models.mother.boundingBox.max.y * 0.8);
  assert.ok(models.aisleAwning.boundingBox.max.x - models.aisleAwning.boundingBox.min.x > 6);
  assert.ok(models.marketGate.boundingBox.max.y > 2.5);
  // Les accessoires fixés en hauteur sont les seules superpositions intentionnelles.
  const fixed = items.filter(it => !shoppers.includes(it.type) && !['ladlingArm', 'choppingArm', 'stoveSteam', 'aisleAwning'].includes(it.type));
  const boxes = fixed.map(it => models[it.type].boundingBox.clone().applyMatrix4(new Matrix4().makeRotationY(it.yaw).setPosition(it.x, it.y, it.z)));
  for (let i = 0; i < boxes.length; i++) for (let j = 0; j < i; j++) {
    assert.ok(!boxes[i].intersectsBox(boxes[j]), fixed[i].type + ' / ' + fixed[j].type);
  }
});

test('update déplace les instances au sol et les retourne en bout d’allée sans séparer la famille', t => {
  // CellScatter utilise la carte globale pour la seule altitude de la caméra. Placer
  // la caméra hors de cette mini-carte; le marché utilise ensuite LAND injecté.
  const saved = Object.getOwnPropertyDescriptors(world);
  Object.assign(world, { sizeX: 2, sizeZ: 2 });
  t.after(() => {
    for (const key of ['sizeX', 'sizeZ']) {
      if (saved[key]) Object.defineProperty(world, key, saved[key]);
      else delete world[key];
    }
  });
  const land = ground(village, 0.78), items = all(land), gate = only(items, 'marketGate');
  const ctx = { clearings: [village], land }, market = new Market(ctx);
  const camera = { position: { x: gate.x, y: 7, z: gate.z } };
  do { market.update(camera, 0); } while (market.queue.length);
  assert.ok(market.occupiedAt(gate.x, gate.z));
  assert.equal(market.occupiedAt(gate.x + 400, gate.z), false);
  const matrix = new Matrix4();
  function pose(type, index = 0) {
    market.meshes[type].getMatrixAt(index, matrix);
    const e = matrix.elements;
    return { x: e[12], y: e[13], z: e[14], dx: e[8] / sizeOf(type), dz: e[10] / sizeOf(type) };
  }
  for (const [type, mesh] of Object.entries(market.meshes)) {
    assert.ok(mesh.isInstancedMesh);
    assert.equal(mesh.count, byType(items, type).length);
  }
  const gateAtStart = pose('marketGate');
  const smoke = new Set(), chop = new Set(), ladle = new Set();
  const extents = new Map(), prev = new Map();
  const sin = Math.sin(gate.yaw), cos = Math.cos(gate.yaw);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  for (let step = 0; step <= 200; step++) {
    market.update(camera, step * 0.125);
    const positions = [];
    for (const type of shoppers) {
      for (let i = 0; i < market.meshes[type].count; i++) {
        const key = type + i, p = pose(type, i);
        const across = (p.x - gate.x) * cos - (p.z - gate.z) * sin;
        const along = -((p.x - gate.x) * sin + (p.z - gate.z) * cos);
        const dir = p.dx * sin + p.dz * cos;
        assert.ok(Math.abs(across) < 1.4 && along > 1.2 && along < 15, key);
        const h = land.heightAt(p.x, p.z);
        assert.ok(p.y >= h - 1e-5 && p.y <= h + 0.066 && !land.masksAt(p.x, p.z).road, key);
        if (type === 'bikePusher') close(p.y, h);
        const e = extents.get(key) ?? { lo: along, hi: along, minDir: dir, maxDir: dir };
        e.lo = Math.min(e.lo, along); e.hi = Math.max(e.hi, along);
        e.minDir = Math.min(e.minDir, dir); e.maxDir = Math.max(e.maxDir, dir);
        extents.set(key, e);
        if (prev.has(key)) {
          const q = prev.get(key), d = distance(p, q);
          assert.ok(d > 0.03 && d < 0.25, key);
          assert.ok(((p.x - q.x) * p.dx + (p.z - q.z) * p.dz) / d > 0.98, key + ' quay sai hướng');
        }
        for (const q of positions) assert.ok(distance(p, q) > 0.70, key + ' va khách khác');
        positions.push(p); prev.set(key, p);
      }
    }
    const mother = pose('mother'), child = pose('runningChild');
    assert.ok(distance(mother, child) < 1.32);
    assert.ok((mother.x - child.x) * child.dx + (mother.z - child.z) * child.dz > 0.5);
    smoke.add(pose('stoveSteam').y.toFixed(2));
    chop.add(pose('choppingArm').dz.toFixed(4)); ladle.add(pose('ladlingArm').dz.toFixed(4));
  }
  for (const e of extents.values()) assert.ok(e.hi - e.lo > 9 && e.minDir < -0.99 && e.maxDir > 0.99);
  assert.ok(smoke.size > 10 && chop.size > 10 && ladle.size > 10);
  assert.deepEqual(pose('marketGate'), gateAtStart);
  camera.position.x += CELL * 12;
  do { market.update(camera, 30); } while (market.queue.length);
  assert.ok(Object.values(market.meshes).every(mesh => mesh.count === 0));
});

test('chỉ làng chợ có cổng ngay ngoài đầu phố và đổi đầu khi gặp ruộng', () => {
  const c = { ...village, kind: 'village', axis: 0.8, r: 16 };
  const land = { ...flatLand(), masksAt: () => ({ road: 0, river: 0, forest: 0, desert: 0, cold: 0 }) };
  const build = (role, extra = {}) => all(land, { clearings: [{ ...c, roles: new Set([role]), ...extra }] });
  assert.deepEqual(build('farming'), []);
  assert.deepEqual(build('market', { kind: 'hamlet' }), []);
  const gate = only(build('market'), 'marketGate');
  const along = p => p.x * Math.cos(c.axis) + p.z * Math.sin(c.axis);
  close(Math.abs(along(gate)), c.r + 2);
  close(gate.x * Math.sin(c.axis) - gate.z * Math.cos(c.axis), 0);
  const moved = build('market', { fields: [{ x: gate.x, z: gate.z }] });
  assert.ok(along(only(moved, 'marketGate')) * along(gate) < 0);
  assert.ok(moved.every(p => Math.hypot(p.x, p.z) > c.r));
});
