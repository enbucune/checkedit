import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { bazaarStalls, caravanAt, coastalLanes, createTrade, onRoute, packAt, roadTracks, tradeLayout } from '../src/trade.js';

const flat = { heightAt: () => 2, masksAt: () => ({ river: 0 }), regionAt: x => ({ id: x > 10 ? 3 : 1 }) };
const camera = (x, z, y = 3) => ({ position: new THREE.Vector3(x, y, z) });
const bazaar = { x: -4, z: 5, r: 26 }, axis = 0.67;
const routes = [{ points: [[-35, 0], [-5, 0], [-5, 0], [-5, 21], [55, 21]] }];
const inns = [{ x: -20, z: 6, yaw: -Math.PI / 2 }];
const k = { region: 1, axis, trade: { bazaar, fair: { x: 74, z: -44, r: 16 }, warehouses: { x: 32, z: 46, a: 0, river: false } } };
const realm = { kingdoms: [k], trade: { routes, inns } };

test('bao cả góc mái quầy trong vòng chợ, có đủ bốn mặt hàng và lối giữa các dãy', () => {
  const stalls = bazaarStalls(bazaar, axis);
  assert.ok(stalls.length >= 200);
  assert.equal(new Set(stalls.map(s => s.type)).size, 4);
  assert.ok(new Set(stalls.map(s => s.color)).size >= 4);
  for (const s of stalls) {
    for (const u of [-0.73, 0.73]) for (const v of [-0.48, 0.48]) {
      const x = s.x + u * Math.cos(s.angle) - v * Math.sin(s.angle);
      const z = s.z + u * Math.sin(s.angle) + v * Math.cos(s.angle);
      assert.ok(Math.hypot(x - bazaar.x, z - bazaar.z) <= bazaar.r);
    }
  }
  const plan = tradeLayout(realm, {}, flat);
  assert.equal(plan.items.filter(it => it.type === 'hall').length, 1);
  assert.equal(plan.regions[1].stalls, stalls.length);
  for (const type of ['wall', 'longhouse', 'tent', 'cart', 'ox', 'well', 'fence', 'shop', 'stable']) {
    assert.ok(plan.items.some(it => it.type === type), type);
  }
  assert.ok(plan.places.every(p => /[一-龯ぁ-んァ-ヶ]/u.test(p.name)));
});

test('đoàn và ngựa thồ theo đúng từng đoạn gấp khúc, nghỉ ở trạm cả hai chiều', () => {
  const [road] = roadTracks({ routes, inns });
  assert.deepEqual(road.stops, [15]);
  const leg = road.length + 9;
  for (const t of [15.1, 20, 23.9, 2 * leg - 15.1, 2 * leg - 20]) {
    const pos = caravanAt(road, t, 1);
    assert.equal(pos.stopped, true);
    assert.equal(pos.distance, 15);
    assert.equal(pos.dir, t < leg ? 1 : -1);
  }
  for (let t = -8; t < 3 * leg; t += 0.43) {
    const p = caravanAt(road, t, 1);
    for (const gap of [0, 1.7]) {
      const { x, z } = onRoute(road, p.distance - gap * p.dir, p.dir);
      assert.ok((Math.abs(z) < 1e-8 && x >= -35 && x <= -5)
        || (Math.abs(x + 5) < 1e-8 && z >= 0 && z <= 21)
        || (Math.abs(z - 21) < 1e-8 && x >= -5 && x <= 55));
    }
  }
  assert.equal(packAt(flat, 9, 0), 'packHorse');
  assert.equal(packAt(flat, 11, 0), 'packCamel');
});

test('module thật đổi ngựa/lạc đà theo vị trí, chỉ di chuyển trong 600 và ẩn ô xa', () => {
  const tr = createTrade(realm, { land: flat });
  const mat = new THREE.Matrix4(), seen = new Set();
  const positions = () => {
    const list = [];
    for (const m of tr.group.children.filter(o => o.isInstancedMesh)) for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, mat);
      const x = mat.elements[12], z = mat.elements[14];
      list.push([m.name, x, z]);
      if (m.name.startsWith('pack')) {
        seen.add(m.name); assert.equal(m.name, x > 10 ? 'packCamel' : 'packHorse');
      }
    }
    return list;
  };
  tr.update(camera(0, 0), 0, 0, 12);
  const initial = positions();
  assert.equal(initial.length, 8);
  tr.update(camera(0, 0), 5, 0, 12);
  assert.notDeepEqual(positions(), initial);
  const frozen = positions();
  tr.update(camera(720, 0), 20, 0, 12);
  assert.deepEqual(positions(), frozen);
  assert.deepEqual(seen, new Set(['packHorse', 'packCamel']));
  tr.update(camera(5000, 5000), 40, 0, 12);
  assert.ok(tr.group.children.every(m => !m.visible));
});

test('đoàn xuất phát ngoài tầm nhìn vẫn đến trạm khi camera đứng yên', () => {
  const route = { points: [[0, 0], [10000, 0]] }, inn = { x: 2500, z: 5, yaw: -Math.PI / 2 };
  const tr = createTrade({ kingdoms: [], trade: { routes: [route], inns: [inn] } }, { land: flat });
  const cart = tr.group.children.find(m => m.name === 'oxCart');
  tr.update(camera(2500, 0), 0, 0, 12);
  assert.equal(cart.count, 0);
  const phase = 0.24 * 2 * (10000 / 1.6 + 9) / 4;
  const arrival = 2500 / 1.6 - phase;
  const matrix = new THREE.Matrix4();
  for (const t of [arrival + 1, arrival + 8]) {
    tr.update(camera(2500, 0), t, 0, 12);
    assert.ok(Array.from({ length: cart.count }, (_, i) => {
      cart.getMatrixAt(i, matrix);
      return Math.abs(matrix.elements[12] - 2500) < 0.001;
    }).some(Boolean));
  }
});

test('bỏ nền ướt kể cả khi tâm mái khô, hội chợ vắng mặt và đường cụt', () => {
  const bank = { ...flat, masksAt: x => ({ river: x > 1 ? 1 : 0 }) };
  const small = { kingdoms: [{ region: 1, trade: { bazaar: { x: 0, z: 0, r: 26 }, fair: null } }], trade: { routes: [{ points: [[1, 0], [1, 0]] }] } };
  const p = tradeLayout(small, {}, bank);
  assert.equal(p.regions[1].halls, 0);
  assert.ok(p.regions[1].stalls > 0);
  assert.ok(p.items.every(it => it.x + 0.73 <= 1 && it.type.startsWith('stall')));
  assert.equal(roadTracks(small.trade).length, 0);
  assert.equal(tradeLayout(realm, {}, { ...flat, heightAt: () => -1 }).items.length, 0);
});

test('kho sông có cẩu, bến, thuyền neo và luồng tàu chạy trong nước', () => {
  const land = { ...flat, masksAt: x => ({ river: x >= 12 && x <= 25 ? 1 : 0 }) };
  const p = tradeLayout({ kingdoms: [{ region: 1, trade: { warehouses: { x: 0, z: 0, a: 0, river: true } } }] }, {}, land);
  for (const type of ['longhouse', 'crane', 'dock', 'cargoBoat']) assert.ok(p.items.some(it => it.type === type));
  assert.ok(p.items.filter(it => it.type === 'longhouse' || it.type === 'crane').every(it => it.x < 12));
  assert.ok(p.items.filter(it => it.type === 'cargoBoat').every(it => land.masksAt(it.x, it.z).river === 1));
  assert.ok(p.lanes[0].length > 4);
  for (const [x, z] of p.lanes[0]) assert.equal(land.masksAt(x, z).river, 1);
});

test('cảng tỉnh và tuyến ven biển nối bến quanh mũi đất', () => {
  const land = { ...flat, heightAt: (x, z) => z < 0 || (Math.abs(x) <= 21 && z < 108) ? 2 : -2 };
  const sites = [-80, 80].map(wx => ({ kind: 'city', wx, wz: -10, radius: 20, region: 1 }));
  const map = { kingdoms: [], trade: {} };
  const p = tradeLayout(map, { settlements: { sites: [...sites, { kind: 'capital', wx: 115, wz: -8 }] } }, land);
  assert.equal(p.places.filter(p => p.name === '商港').length, 2);
  assert.equal(p.items.filter(i => i.type === 'dock').length, 2);
  assert.ok(p.items.filter(i => i.type === 'longhouse').length >= 2);
  assert.equal(p.lanes.length, 1);
  const path = p.lanes[0];
  assert.ok(path.some(([, z]) => z >= 108));
  for (let i = 1; i < path.length; i++) for (let u = 0; u <= 1; u += 0.02) {
    const [x, z] = path[i - 1], [bx, bz] = path[i];
    assert.ok(land.heightAt(x + u * (bx - x), z + u * (bz - z)) < 0);
  }
  assert.equal(coastalLanes([[-80, 2], [80, 2]], { ...flat, heightAt: x => Math.abs(x) < 10 ? 3 : -2 }).length, 0);
});
