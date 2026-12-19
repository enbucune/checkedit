import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ANIM_DIST,
  MAX_SOLDIERS,
  TILE_CULL_DIST,
  armyModels,
  createArmy,
  isWater,
  layoutArmy,
  resolvePassKingdoms,
} from '../src/army.js';
import { CAPITAL } from '../src/kingdom.js';
import { world } from '../src/world.js';

// Tạo thế giới giả với vùng đất cao (h=6), sông (river>0.15) và biển sâu (h=-2.5)
function fakeWorld(t, { withSea = false, withRiver = false } = {}) {
  const saved = { ...world };
  t.after(() => {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  });
  const W = 64;
  const sizeX = 2400;
  const sizeZ = 2400;
  const heights = new Float32Array(W * W).fill(6);
  const mask0 = new Uint8Array(W * W * 4);
  const mask1 = new Uint8Array(W * W * 4);

  for (let iy = 0; iy < W; iy++) {
    for (let ix = 0; ix < W; ix++) {
      const idx = iy * W + ix;
      const wx = (ix / (W - 1) - 0.5) * sizeX;
      const wz = (iy / (W - 1) - 0.5) * sizeZ;
      if (withSea && wx > 480) {
        heights[idx] = wx > 495 ? -2.5 : 0.1;
      }
      if (withRiver && Math.abs(wz - 120) < 28) {
        mask1[idx * 4 + 2] = 200; // river = 200/255 > 0.15
      }
    }
  }

  Object.assign(world, {
    W,
    H: W,
    sizeX,
    sizeZ,
    heights,
    mask0,
    mask1,
    noise: new Uint8Array(256 * 256 * 4).fill(128),
  });
}

function makeKingdom({ region = 1, name = 'Trung Hòa', color = 0x7a4a9a, x = 0, z = 0, axis = 0.2, withCamp = true, withHarbor = false } = {}) {
  const W = CAPITAL.wallR;
  const ux = Math.cos(axis);
  const uz = Math.sin(axis);
  const gates = [0, 1, 2, 3].map((i) => {
    const a = axis + (i * Math.PI) / 2;
    return { a, x: x + Math.cos(a) * W, z: z + Math.sin(a) * W, road: i, main: i === 0 };
  });
  const avenues = [
    { a: [x - ux * W, z - uz * W], b: [x + ux * W, z + uz * W] },
    { a: [x + uz * W, z - ux * W], b: [x - uz * W, z + ux * W] },
  ];
  return {
    region,
    name,
    color,
    x,
    z,
    axis,
    citadel: {
      x,
      z,
      half: CAPITAL.citadel,
      yaw: axis,
      gate: [x + ux * CAPITAL.citadel, z + uz * CAPITAL.citadel],
    },
    wallR: W,
    outerR: CAPITAL.outerR,
    fieldR: CAPITAL.fieldR,
    gates,
    avenues,
    wards: [],
    suburbs: [],
    camp: withCamp ? { x: x + 340, z: z - 80, yaw: 0.4, toward: null } : null,
    harbor: withHarbor ? { x: 465, z: 0, yaw: 0 } : null,
    trade: { bazaar: { x, z, r: 20 }, fair: null, warehouses: { x, z, a: 0, river: false } },
  };
}

test('mỗi vương quốc có đại doanh đều được dựng đúng tại tọa độ k.camp và xuất places kiểu Nhật', (t) => {
  fakeWorld(t);
  const k1 = makeKingdom({ region: 1, name: 'Trung Hòa', color: 0x7a4a9a, x: 0, z: 0, withCamp: true });
  const k2 = makeKingdom({ region: 2, name: 'Bắc Vân', color: 0x2e6da4, x: -500, z: 0, withCamp: false });
  const realm = { kingdoms: [k1, k2], passes: [], beacons: [], trade: { routes: [], inns: [] } };

  const layout = layoutArmy(realm);
  // Kiểm tra các hạng mục đại doanh dựng quanh k1.camp
  const campStatics = layout.statics.filter((s) => s.kind === 'camp');
  assert.ok(campStatics.some((s) => s.type === 'generalTent'));
  assert.ok(campStatics.some((s) => s.type === 'officerTent'));
  assert.ok(campStatics.some((s) => s.type === 'longBarrack'));
  assert.ok(campStatics.some((s) => s.type === 'granary'));
  assert.ok(campStatics.some((s) => s.type === 'stable'));
  assert.ok(campStatics.some((s) => s.type === 'horse'));
  assert.ok(campStatics.some((s) => s.type === 'target'));
  assert.ok(campStatics.filter((s) => s.type === 'palisade').length >= 40);
  assert.ok(campStatics.filter((s) => s.type === 'watchtower').length >= 6);

  // Tướng quân, sĩ quan, cung thủ, và đội hình tập đều có mặt quanh k1.camp
  const campGuards = layout.guards.filter((g) => g.kind === 'camp');
  assert.ok(campGuards.some((g) => g.rank === 'general'));
  assert.ok(campGuards.some((g) => g.rank === 'officer'));
  assert.ok(campGuards.some((g) => g.rank === 'archer'));
  for (const s of campStatics) {
    assert.ok(Math.hypot(s.x - k1.camp.x, s.z - k1.camp.z) < 48, 'công trình đại doanh phải nằm gần k.camp');
  }

  // places chỉ chứa k1 (có camp), không chứa k2 (camp = null)
  assert.equal(layout.places.length, 1);
  assert.equal(layout.places[0].name, '中和大営');
  assert.equal(layout.places[0].wx, k1.camp.x);
  assert.equal(layout.places[0].wz, k1.camp.z);
});

test('cấm quân ở sân (0, half-12), lính gác cổng & ủng thành (wallR+5), và lính tuần', (t) => {
  fakeWorld(t);
  const k = makeKingdom({ axis: 0, withCamp: false });
  const realm = { kingdoms: [k], passes: [], beacons: [], trade: { routes: [], inns: [] } };
  const layout = layoutArmy(realm);

  // Sân tập cấm quân tại (half - 12, 0) với axis = 0
  const imperialDrill = layout.drills.find((d) => d.rank === 'imperialGuard');
  assert.ok(imperialDrill);
  assert.ok(Math.abs(imperialDrill.x - (CAPITAL.citadel - 12)) < 0.01);
  assert.ok(Math.abs(imperialDrill.z) < 0.01);

  // Hai hàng cấm quân cổng Ngọ
  const meridianGuards = layout.guards.filter((g) => g.kind === 'meridian' && g.rank === 'imperialGuard');
  assert.equal(meridianGuards.length, 10);

  // Lính gác cổng (2 mỗi cổng) và ủng thành (4 mỗi cổng tại wallR + 5)
  const gateGuards = layout.guards.filter((g) => g.kind === 'gate');
  const barbicanGuards = layout.guards.filter((g) => g.kind === 'barbican');
  assert.equal(gateGuards.length, k.gates.length * 2);
  assert.equal(barbicanGuards.length, k.gates.length * 4);
  for (const bg of barbicanGuards) {
    const r = Math.hypot(bg.x - k.x, bg.z - k.z);
    assert.ok(Math.abs(r - (k.wallR + 5)) < 2.0, 'tiểu đội ủng thành phải ở quanh bán kính wallR+5');
  }

  // Lính tuần trên tường (cao ground + 1.6) và đại lộ
  assert.equal(layout.patrols.filter((p) => p.mode === 'wall' && p.yOffset === 1.6).length, 2);
  assert.equal(layout.patrols.filter((p) => p.mode === 'avenue').length, 2);
});

test('cờ biên ải dùng đúng màu của cả hai vương quốc nhìn nhau', (t) => {
  fakeWorld(t);
  const kA = makeKingdom({ region: 1, name: 'Bắc Vân', color: 0x2e6da4, x: -400, z: 0, withCamp: false });
  const kB = makeKingdom({ region: 4, name: 'Hòa Dương', color: 0xc0392b, x: 400, z: 0, withCamp: false });
  const pass = { x: 0, z: 0, yaw: 0, regions: [1, 4] };
  const realm = { kingdoms: [kA, kB], passes: [pass], beacons: [], trade: { routes: [], inns: [] } };

  const resolved = resolvePassKingdoms(pass, realm.kingdoms);
  assert.equal(resolved.colorA, 0x2e6da4);
  assert.equal(resolved.colorB, 0xc0392b);

  const layout = layoutArmy(realm);
  const passBanners = layout.statics.filter((s) => s.kind === 'pass' && s.type === 'banner');
  assert.ok(passBanners.some((b) => b.side === 'A' && b.color === kA.color));
  assert.ok(passBanners.some((b) => b.side === 'B' && b.color === kB.color));
  assert.ok(layout.statics.some((s) => s.kind === 'pass' && s.type === 'passGate'));
  assert.ok(layout.statics.some((s) => s.kind === 'pass' && s.type === 'passWall'));
  assert.equal(layout.places[0].name, '北雲・和陽関');
});

test('tháp lửa hiệu chỉ có lửa vào ban đêm (night > 0.5) và lính tuần cầm đuốc ban đêm', (t) => {
  fakeWorld(t);
  const k = makeKingdom({ withCamp: false });
  const beacons = [
    { x: 40, z: 40, region: 1 },
    { x: -60, z: 50, region: 1 },
  ];
  const realm = { kingdoms: [k], passes: [], beacons, trade: { routes: [], inns: [] } };
  const army = createArmy(realm);
  const fireMesh = army.group.getObjectByName('ArmyBeaconFires');
  const torches = army.group.getObjectByName('PatrolTorches');
  const cam = { position: new THREE.Vector3(0, 30, 0) };

  // Ban ngày (night = 0.1): không có lửa, không có đuốc
  army.update(cam, 1.0, 0.1, 10);
  assert.equal(fireMesh.count, 0);
  assert.equal(torches.visible, false);

  // Ban đêm (night = 0.9): lửa cháy và đuốc sáng
  army.update(cam, 2.0, 0.9, 22);
  assert.equal(fireMesh.count, 2);
  assert.equal(torches.visible, true);
});

test('không đặt công trình hay lính lên nước (trừ chiến thuyền ngoài khơi heightAt < -1)', (t) => {
  fakeWorld(t, { withSea: true, withRiver: true });
  const k = makeKingdom({ withCamp: false, withHarbor: true });
  // Đặt thêm một tháp lửa rơi đúng vào dải sông wz = 120 để kiểm tra lọc nước
  const beacons = [
    { x: 50, z: 120, region: 1 },
    { x: 50, z: -40, region: 1 },
  ];
  const realm = { kingdoms: [k], passes: [], beacons, trade: { routes: [], inns: [] } };
  const layout = layoutArmy(realm);

  for (const s of layout.statics) {
    assert.equal(isWater(s.x, s.z), false, `công trình ${s.type} không được đặt trên nước`);
  }
  for (const g of layout.guards) {
    assert.equal(isWater(g.x, g.z), false, `lính gác ${g.rank} không được đặt trên nước`);
  }
  assert.equal(layout.beaconFires.length, 1, 'tháp lửa trên sông phải bị loại');

  // Thủy trại phải có 4–6 chiến thuyền neo ở nơi nước sâu heightAt < -1
  assert.ok(layout.ships.length >= 4 && layout.ships.length <= 6);
  for (const ship of layout.ships) {
    assert.ok(world.heights.length > 0);
    assert.equal(isWater(ship.x, ship.z), true, 'chiến thuyền phải nằm trên nước');
  }
});

test('ngân sách <= 1500 lính toàn cõi, ẩn ô 96×96 khi xa > 900 và chỉ hoạt ảnh trong 600', (t) => {
  fakeWorld(t);
  // Tạo 8 vương quốc, 10 biên ải, 80 tháp lửa sát nhau để kiểm tra tổng ngân sách
  const kingdoms = Array.from({ length: 8 }, (_, i) =>
    makeKingdom({ region: i + 1, name: `Vương ${i}`, x: (i % 4) * 380 - 570, z: Math.floor(i / 4) * 380 - 190, withCamp: true }),
  );
  const passes = Array.from({ length: 10 }, (_, i) => ({ x: -400 + i * 80, z: 320, yaw: 0, regions: [1, 2] }));
  const beacons = Array.from({ length: 80 }, (_, i) => ({ x: -500 + (i % 10) * 90, z: -400 + Math.floor(i / 10) * 90, region: 1 }));
  const realm = { kingdoms, passes, beacons, trade: { routes: [], inns: [] } };

  const army = createArmy(realm);
  const rankNames = ['ArmySoldiers', 'ArmyImperialGuard', 'ArmyOfficers', 'ArmyArchers', 'ArmyGenerals'];
  const camCenter = { position: new THREE.Vector3(0, 50, 0) };
  army.update(camCenter, 5.0, 0.8, 22);

  const countAt = (cam) => {
    army.update(cam, 5.0, 0.8, 22);
    return rankNames.reduce((sum, n) => sum + army.group.getObjectByName(n).count, 0);
  };

  const totalNear = countAt(camCenter);
  assert.ok(totalNear > 0 && totalNear <= MAX_SOLDIERS, `tổng số lính (${totalNear}) phải <= ${MAX_SOLDIERS}`);

  // Khi camera đi xa > 900 khỏi toàn bộ bản đồ, mọi ô tĩnh và lính đều ẩn
  const farCam = { position: new THREE.Vector3(3000, 50, 3000) };
  assert.equal(countAt(farCam), 0);
  const tileGroups = army.group.children.filter((c) => c.type === 'Group');
  assert.ok(tileGroups.length > 0);
  assert.ok(tileGroups.every((g) => g.visible === false), `mọi ô xa > ${TILE_CULL_DIST} phải ẩn`);

  // Khi camera ở khoảng 750 (> ANIM_DIST 600 nhưng <= 900), đội hình vẫn hiện nhưng không hoạt ảnh theo time
  const midCam = { position: new THREE.Vector3(0, 50, 750) };
  army.update(midCam, 0, 0, 12);
  const m0 = new THREE.Matrix4();
  const m1 = new THREE.Matrix4();
  const soldierMesh = army.group.getObjectByName('ArmySoldiers');
  if (soldierMesh.count > 0) {
    soldierMesh.getMatrixAt(0, m0);
    army.update(midCam, 12.34, 0, 12);
    soldierMesh.getMatrixAt(0, m1);
    assert.deepEqual(m0.elements, m1.elements, `ngoài ${ANIM_DIST} đơn vị không được hoạt ảnh`);
  }

  // Kiểm tra bộ hình học khởi tạo đầy đủ
  const geos = armyModels();
  assert.ok(geos.imperialGuard && geos.general && geos.officer && geos.archer && geos.warship);
});
