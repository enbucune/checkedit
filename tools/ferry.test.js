import { sizeOf } from '../src/worldScale.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAPS, CELL, LAND, Ferry, ferryModels, planFerryCell } from '../src/ferry.js';
import { CellScatter } from '../src/scatter.js';
import { farmAt, heightAt, masksAt, world } from '../src/world.js';

const village = { x: -44, z: CELL / 2, r: 9 };
const seed = 1;
const clamp = x => Math.min(1, Math.max(0, x));
const of = (items, type) => items.filter(p => p.type === type);
const close = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) <= eps, `${a} khác ${b}`);
const vector = p => new THREE.Vector3(p.x, p.y, p.z);
function matrix(p) {
  return new THREE.Matrix4().compose(vector(p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx ?? 0, p.yaw ?? 0, p.rz ?? 0)),
    new THREE.Vector3(1, p.sy ?? 1, 1));
}

// Bề rộng thật đo bằng tọa độ có dấu d theo pháp tuyến; bờ dốc nhẹ theo chiều dòng chảy.
function channel({ angle = 0, width = 24, level = 0, ox = 0, oz = 0, mask = () => ({}) } = {}) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const d = (x, z) => (x - ox - CELL / 2) * dx + (z - oz - CELL / 2) * dz;
  const heightAt = (x, z) => {
    const across = d(x, z), along = (x - ox) * dz - (z - oz) * dx;
    const surface = level > 0 ? level + 0.10 * Math.sin(across / 3) + 0.013 * along : -1.25;
    return Math.abs(across) <= width / 2 ? surface
      : Math.max(0.1, surface) + 0.32 + 0.025 * (Math.abs(across) - width / 2) + 0.001 * along;
  };
  return { d, heightAt, masksAt(x, z) {
    return { forest: 0.10, desert: 0, red: 0, cold: 0, flat: 0, road: 0,
      river: clamp(0.45 + 0.5 * (width / 2 - Math.abs(d(x, z)))), ...mask(x, z) };
  } };
}
const riverVillage = angle => ({ ...village, roles: new Set(['ferry']), x: CELL / 2 - 76 * Math.cos(angle), z: CELL / 2 - 76 * Math.sin(angle) });
const plan = (land, extra = {}) => planFerryCell(0, 0, { land, seed, clearings: [village], ...extra });

test('kế hoạch đò xác định, làng chưa quy hoạch giữ mật độ cũ', () => {
  assert.deepEqual(LAND, { heightAt, masksAt, farmAt });
  assert.deepEqual(planFerryCell(0, 0), []);
  const land = channel(), sample = plan(land);
  assert.ok(sample.length);
  assert.notDeepEqual(plan(land, { seed: 2 }), sample);
  let populated = 0;
  for (let cx = -12; cx < 12; cx++) {
    for (let cz = -9; cz <= 9; cz++) {
      const ox = cx * CELL, oz = cz * CELL;
      const clearing = { ...village, x: ox + village.x, z: oz + village.z };
      const items = planFerryCell(cx, cz, { land: channel({ ox, oz }), seed: 29, clearings: [clearing] });
      if (!items.length) continue;
      populated++;
      for (const p of items) {
        const distance = Math.hypot(p.x - clearing.x, p.z - clearing.z);
        assert.ok(distance >= 20 && distance <= 140);
      }
    }
  }
  const rate = populated / (24 * 19);
  assert.ok(rate > 0.15 && rate < 0.25, `tỉ lệ làng có đò = ${rate}`);
  assert.deepEqual(plan(land), sample);
});

test('đo vuông góc bờ ngay cả khi sông chảy chéo, nhận cả hai giới hạn 8 và 40', () => {
  for (const angle of [0, 0.54, 1.28, 2.38, Math.PI / 2]) {
    for (const width of [7.8, 8, 23.5, 40, 40.2]) {
      const land = channel({ width, angle }), items = plan(land, { clearings: [riverVillage(angle)] });
      if (width < 8 || width > 40) {
        assert.deepEqual(items, [], `góc ${angle}, rộng ${width}`);
        continue;
      }
      const docks = of(items, 'ferryDock');
      assert.equal(docks.length, 2);
      const positions = docks.map(p => land.d(p.x, p.z)).sort((a, b) => a - b);
      assert.ok(positions[0] < -width / 2 && positions[1] > width / 2);
      for (const p of docks) {
        const facing = Math.sin(p.yaw) * Math.cos(angle) + Math.cos(p.yaw) * Math.sin(angle);
        close(facing, -Math.sign(land.d(p.x, p.z)), 0.001);
      }
      for (const p of of(items, 'pierPiles')) assert.ok(land.masksAt(p.x, p.z).river > 0.45);
    }
  }
});

test('cần hai bờ khô gần làng, tránh đường và rừng cả bên kia sông lẫn giữa dòng', () => {
  assert.deepEqual(plan(channel(), { clearings: [] }), []);
  assert.deepEqual(plan(channel(), { clearings: [{ x: -160, z: 32 }] }), []);
  // Làng dọc toàn bờ phía tây; không thể dịch vị trí bến ra xa hơn 20.
  const nearby = [0, 16, 32, 48, 64].map(z => ({ x: 14, z, r: 6 }));
  assert.deepEqual(plan(channel(), { clearings: nearby }), []);
  for (const blocked of [{ road: 0.8 }, { forest: 0.86 }]) {
    for (const hit of [x => x < 20, x => x > 44, x => Math.abs(x - 32) < 1]) {
      assert.deepEqual(plan(channel({ mask: x => hit(x) ? blocked : {} })), []);
    }
  }
  const ordinary = channel();
  for (const bad of [
    { masksAt: () => ({ river: 0 }) }, { masksAt: () => ({ river: 1 }) },
    { masksAt: x => ({ river: x >= 20 ? 1 : 0 }) },
    { heightAt: (x, z) => x < 20 ? -1 : ordinary.heightAt(x, z) },
  ]) assert.deepEqual(plan({ ...ordinary, ...bad }), []);
});

test('hai bến đủ đồ, không chồng lấn trên bờ, dây võng nối đúng cọc và ba phao', () => {
  const land = channel({ angle: 0.63, level: 4 }), items = plan(land, { clearings: [riverVillage(0.63)] }), models = ferryModels();
  const counts = { ferryDock: 2, gangplank: 2, pierPiles: 2, shelter: 2, lanternPost: 2, bollard: 2,
    cable: 12, buoy: 3, ferrySign: 1, crate: 3, basket: 2, sleepingDog: 1,
    ferryBoat: 1, ferryman: 1, puntingPole: 1, basketCarrier: 1, passenger: 1, goat: 1, wake: 1 };
  assert.deepEqual(new Set(items.map(p => p.type)), new Set(Object.keys(counts)));
  assert.deepEqual(Object.keys(models).sort(), Object.keys(CAPS).sort());
  for (const [type, n] of Object.entries(counts)) {
    assert.equal(of(items, type).length, n, type);
    assert.ok(n <= CAPS[type]);
    const g = models[type], vertices = g.getAttribute('position').count;
    for (const attr of ['color', 'normal', 'fx']) assert.equal(g.getAttribute(attr).count, vertices, type);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    assert.ok(vertices >= 12 && Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius > 0);
  }
  const shore = items.filter(p => ['ferryDock', 'shelter', 'lanternPost', 'bollard', 'ferrySign', 'crate', 'basket', 'sleepingDog'].includes(p.type));
  for (const p of shore) {
    assert.ok(land.masksAt(p.x, p.z).river < 0.45);
    close(p.y, land.heightAt(p.x, p.z));
  }
  // Bao từng mẫu bằng hình chữ nhật trong hệ trục của bến để kiểm tra khoảng trống.
  const dockFrame = matrix(of(items, 'ferryDock')[0]).invert();
  const bounds = shore.map(p => models[p.type].boundingBox.clone().applyMatrix4(dockFrame.clone().multiply(matrix(p))));
  for (let i = 0; i < bounds.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = bounds[i], b = bounds[j];
      assert.ok(a.max.x < b.min.x || b.max.x < a.min.x || a.max.z < b.min.z || b.max.z < a.min.z,
        `${shore[i].type} đè lên ${shore[j].type}`);
    }
  }
  const cable = of(items, 'cable'), posts = of(items, 'bollard'), floats = of(items, 'buoy');
  const tip = p => new THREE.Vector3(0, 1, 0).applyMatrix4(matrix(p));
  const tie = p => vector(p).add(new THREE.Vector3(0, 0.58 * sizeOf('bollard'), 0));
  close(vector(cable[0]).distanceTo(tie(posts[0])), 0);
  close(tip(cable.at(-1)).distanceTo(tie(posts[1])), 0);
  for (let i = 1; i < cable.length; i++) close(tip(cable[i - 1]).distanceTo(vector(cable[i])), 0);
  for (const p of floats) {
    assert.ok(cable.some(link => tip(link).distanceTo(vector(p)) < 1e-4));
    close(p.y, land.heightAt(p.x, p.z) + 0.075);
  }
  assert.ok(floats[1].y < (tie(posts[0]).y + tie(posts[1]).y) / 2 - 0.2);
});

function mockWorld(t) {
  const saved = { ...world };
  t.after(() => {
    for (const k of Object.keys(world)) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  });
  Object.assign(world, { W: 4, H: 4, sizeX: 1024, sizeZ: 1024, heights: new Float32Array(16),
    mask0: new Uint8Array(64), mask1: new Uint8Array(64), noise: new Uint8Array(256 * 256 * 4) });
}

for (const level of [0, 5.5]) {
  test(`Ferry.update qua lại, dừng từng bến, tải và sóng theo đò trên mặt nước mức ${level}`, t => {
    mockWorld(t);
    const land = channel({ level, angle: 0.52, mask: (x, z) => (
      x < 0 || z < 0 || x >= CELL || z >= CELL ? { forest: 1 } : {}
    ) });
    const layer = new Ferry({ seed, land, clearings: [village] });
    assert.ok(layer instanceof CellScatter);
    const planned = layer.plan(0, 0), dock = of(planned, 'ferryDock')[0];
    assert.ok(layer.occupiedAt(dock.x, dock.z));
    assert.equal(layer.occupiedAt(-500, 500), false);
    const camera = { position: new THREE.Vector3(32, 16, 32) };
    const flush = time => {
      layer.update(camera, time);
      for (let i = 0; layer.queue.length && i < 120; i++) layer.update(camera, time);
      assert.equal(layer.queue.length, 0);
    };
    const read = (type, i = 0) => {
      const m = new THREE.Matrix4();
      layer.meshes[type].getMatrixAt(i, m);
      return m;
    };
    flush(0);
    for (const [type, mesh] of Object.entries(layer.meshes)) {
      assert.ok(mesh.isInstancedMesh);
      assert.equal(mesh.count, of(planned, type).length);
      assert.equal(mesh.instanceMatrix.count, CAPS[type]);
    }
    const aboard = ['ferryman', 'basketCarrier', 'passenger', 'goat'];
    const sized = type => matrix(of(planned, type)[0]).scale(new THREE.Vector3().setScalar(sizeOf(type)));
    const home = sized('ferryBoat').invert();
    const locals = aboard.map(type => home.clone().multiply(sized(type)));
    const fixed = read('ferryDock'), direction = new THREE.Vector3(Math.sin(dock.yaw), 0, Math.cos(dock.yaw));
    const origin = vector(dock), positions = [], pauses = [0, 0], motion = new Set(), angles = new Set();
    const tips = of(planned, 'gangplank').map(p => new THREE.Vector3(0, 1, 0).applyMatrix4(matrix(p)));
    const ends = tips.map((p, i) => p.sub(origin).dot(direction) + (i ? -1 : 1) * 1.40 * sizeOf('ferryBoat'));
    let held = 0, bobLo = Infinity, bobHi = -Infinity, poleLo = Infinity, poleHi = -Infinity;
    for (let tick = 0; tick <= 480; tick++) {
      layer.update(camera, tick / 8);
      const m = read('ferryBoat'), boat = new THREE.Vector3().setFromMatrixPosition(m);
      const d = boat.clone().sub(origin).dot(direction), h = Math.max(0, land.heightAt(boat.x, boat.z));
      const bob = boat.y - h;
      bobLo = Math.min(bobLo, bob);
      bobHi = Math.max(bobHi, bob);
      angles.add(m.elements[5].toFixed(5));
      assert.ok(bob > 0 && bob < 0.075);
      assert.ok(d >= ends[0] - 0.02 && d <= ends[1] + 0.02);
      for (const x of [-0.49, 0.49]) {
        for (const z of [-1.4, 1.4]) {
          const deck = new THREE.Vector3(x, 0.29, z).applyMatrix4(m);
          assert.ok(land.masksAt(deck.x, deck.z).river >= 0.45);
          assert.ok(deck.y > Math.max(0, land.heightAt(deck.x, deck.z)));
        }
      }
      aboard.forEach((type, i) => {
        const expected = m.clone().multiply(locals[i]), actual = read(type);
        actual.elements.forEach((v, j) => close(v, expected.elements[j]));
      });
      const pole = read('ferryman').invert().multiply(read('puntingPole'));
      close(pole.elements[12], 0);
      close(pole.elements[13], 0.60);
      close(pole.elements[14], 0);
      const poleTip = new THREE.Vector3(-0.39, -1.0, -0.32).applyMatrix4(pole);
      poleLo = Math.min(poleLo, poleTip.z);
      poleHi = Math.max(poleHi, poleTip.z);
      const wake = read('wake'), foam = new THREE.Vector3().setFromMatrixPosition(wake);
      const spread = new THREE.Vector3().setFromMatrixColumn(wake, 0).length();
      if (tick) {
        const delta = d - positions.at(-1);
        if (spread < 1e-7 && Math.abs(delta) < 1e-5) {
          const side = d < (ends[0] + ends[1]) / 2 ? 0 : 1;
          close(d, ends[side], 0.12);
          pauses[side] = Math.max(pauses[side], ++held);
        } else {
          held = 0;
        }
        if (spread > 0.1) {
          const dir = Math.sign(delta);
          motion.add(dir);
          assert.ok(foam.clone().sub(boat).dot(direction) * dir < -1.3 * sizeOf('ferryBoat'));
          const tail = new THREE.Vector3(0, 0, -0.6).applyMatrix4(wake);
          assert.ok(tail.sub(foam).dot(direction) * dir < 0);
          close(foam.y, Math.max(0, land.heightAt(foam.x, foam.z)) + 0.035);
        }
      }
      positions.push(d);
    }
    assert.deepEqual(motion, new Set([-1, 1]));
    assert.ok(pauses.every(ticks => ticks / 8 >= 3), `thời gian dừng: ${pauses}`);
    assert.ok(bobHi - bobLo > 0.025 && angles.size > 3);
    assert.ok(poleHi - poleLo > 0.7, 'người lái vung sào khi đò chạy');
    assert.deepEqual(read('ferryDock'), fixed);
    const before = read('ferryBoat');
    camera.position.set(390, 16, 390);
    flush(60);
    assert.equal(layer.meshes.ferryBoat.count, 0);
    camera.position.set(32, 16, 32);
    flush(60);
    assert.deepEqual(read('ferryBoat'), before);
  });
}

test('chỉ làng bến đò được mở một tuyến dù sông chảy qua nhiều ô', () => {
  const land = channel();
  const build = (role, extra = {}) => {
    const c = { ...village, kind: 'village', roles: new Set([role]), ...extra };
    const items = [];
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++)
      items.push(...planFerryCell(x, z, { clearings: [c], land, seed }));
    return items;
  };
  assert.deepEqual(build('farming'), []);
  assert.deepEqual(build('ferry', { kind: 'hamlet' }), []);
  assert.equal(of(build('ferry'), 'ferryBoat').length, 1);
  const remote = { ...village, x: -250, roles: new Set(['ferry']) };
  assert.deepEqual(plan(land, { clearings: [remote, { ...village, roles: new Set(['farming']) }] }), []);
});
