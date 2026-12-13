// Kiểm thử lớp Roadside: tất định với mulberry, đồ chỉ ở gần đường, đúng vùng giữa/mép đường,
// không dưới nước, tránh clearings/inField, signpost tối đa 1 mỗi ô ở khúc rẽ, không vượt CAPS.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  Roadside,
  planRoadCell,
  roadsideModels,
  roadInfo,
  CELL,
  CAPS,
} from '../src/roadside.js';
import { CellScatter } from '../src/scatter.js';
import { inField } from '../src/settlements.js';
import { world } from '../src/world.js';

const CENTER_TYPES = ['ruts', 'puddle', 'pebbles'];
const VERGE_TYPES = [
  'signpost', 'bench', 'stoneLantern', 'roadShrine',
  'fence', 'milestone', 'fallenLeaves', 'wildflowers', 'haycart',
];
const ALL_TYPES = [...CENTER_TYPES, ...VERGE_TYPES];

// Mặt nạ đường thẳng chạy dọc trục Z tại x = 8, bán kính lề 3.4 đơn vị.
function straightLand({ forest = 0.65, h = 2.4 } = {}) {
  return {
    heightAt: (x, z) => (typeof h === 'function' ? h(x, z) : h + 0.02 * Math.sin(z * 0.2) + 0.01 * Math.cos(x * 0.3)),
    masksAt: (x) => ({
      forest,
      desert: 0,
      red: 0,
      flat: 0,
      cold: 0.1,
      river: 0,
      road: Math.max(0, 1 - Math.abs(x - 8) / 3.4),
    }),
  };
}

// Đường uốn khúc và có nhánh rẽ chữ T để kiểm tra signpost ở chỗ đường rẽ.
function windingForkLand() {
  return {
    heightAt: (x, z) => 2.2 + 0.03 * Math.sin(x * 0.15) + 0.03 * Math.cos(z * 0.15),
    masksAt: (x, z) => {
      const mainCenter = 8 + 5.5 * Math.sin(z * 0.11);
      const dMain = Math.abs(x - mainCenter) / 3.4;
      // Nhánh phụ tách ngang dọc z = 24 về phía +x
      const dBranch = x >= mainCenter - 1 ? Math.abs(z - 24) / 3.2 : Infinity;
      const road = Math.max(0, 1 - Math.min(dMain, dBranch));
      return { forest: 0.6, desert: 0, red: 0, flat: 0, cold: 0.05, river: 0, road };
    },
  };
}

test('tất định với mulberry và bỏ qua ô không có đường', () => {
  const land = straightLand();
  const ctx = { towns: [{ wx: 8, wz: 16 }] };

  const a = planRoadCell(0, 1, ctx, land);
  const other = planRoadCell(0, 4, ctx, land);
  const b = planRoadCell(0, 1, ctx, land);

  assert.ok(a.length >= 6, `ô có đường phải sinh đủ chi tiết: ${a.length}`);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, other);

  // Ô nằm xa đường (x = 80..96) hoàn toàn trống
  for (let cz = -3; cz <= 3; cz++) {
    assert.equal(planRoadCell(5, cz, ctx, land).length, 0);
  }
});

test('item chỉ ở gần đường, đúng ngưỡng giữa đường (> 0.6) và mép đường (0.15–0.55, h >= 0.5)', () => {
  const land = windingForkLand();
  const towns = [{ wx: 10, wz: 20 }];
  const all = [];

  for (let cz = -18; cz <= 18; cz++) {
    for (let cx = -1; cx <= 2; cx++) {
      const cellItems = planRoadCell(cx, cz, { towns }, land);
      // Không ô nào vượt CAPS của bất kỳ loại nào
      const perCell = {};
      for (const it of cellItems) {
        perCell[it.type] = (perCell[it.type] ?? 0) + 1;
        assert.ok(perCell[it.type] <= CAPS[it.type], `${it.type} vượt CAPS trong một ô`);
      }
      all.push(...cellItems);
    }
  }

  const found = new Set(all.map((it) => it.type));
  for (const type of ALL_TYPES) {
    assert.ok(found.has(type), `thiếu loại chi tiết ven đường: ${type}`);
  }

  for (const it of all) {
    const r = land.masksAt(it.x, it.z).road;
    const h = land.heightAt(it.x, it.z);
    assert.ok(r >= 0.15, `${it.type} đặt quá xa đường: road=${r}`);
    assert.ok(h >= 0.4, `${it.type} đặt dưới mực nước: h=${h}`);

    if (CENTER_TYPES.includes(it.type)) {
      assert.ok(r > 0.6, `${it.type} phải ở giữa đường (road > 0.6), nhận ${r}`);
    } else {
      assert.ok(r >= 0.15 && r <= 0.55, `${it.type} phải ở mép đường (0.15–0.55), nhận ${r}`);
      assert.ok(h >= 0.5, `${it.type} ở mép đường phải có heightAt >= 0.5, nhận ${h}`);
    }
  }

  // Miếu ven đường và xe chở rơm bỏ lại là vật hiếm
  const shrines = all.filter((i) => i.type === 'roadShrine').length;
  const carts = all.filter((i) => i.type === 'haycart').length;
  const flowers = all.filter((i) => i.type === 'wildflowers').length;
  assert.ok(shrines >= 1 && shrines * 8 < flowers, `roadShrine phải hiếm (shrines=${shrines}, flowers=${flowers})`);
  assert.ok(carts >= 1 && carts * 8 < flowers, `haycart phải hiếm (carts=${carts}, flowers=${flowers})`);
});

test('signpost tối đa 1 mỗi ô và chỉ xuất hiện ở chỗ đường rẽ', () => {
  // Đường thẳng tắp không được cắm cột chỉ đường ở ngã rẽ
  const straight = straightLand();
  let straightSigns = 0;
  for (let cz = -20; cz < 20; cz++) {
    const items = planRoadCell(0, cz, {}, straight);
    straightSigns += items.filter((i) => i.type === 'signpost').length;
  }
  assert.equal(straightSigns, 0, 'đường thẳng không có khúc rẽ thì không đặt signpost');

  // Đường uốn khúc / ngã rẽ: có signpost nhưng mỗi ô tối đa 1 cây
  const curvy = windingForkLand();
  let totalSigns = 0;
  for (let cz = -20; cz <= 20; cz++) {
    for (let cx = -1; cx <= 2; cx++) {
      const items = planRoadCell(cx, cz, {}, curvy);
      const signs = items.filter((i) => i.type === 'signpost');
      assert.ok(signs.length <= 1, `ô (${cx},${cz}) có tới ${signs.length} signpost (tối đa 1)`);
      for (const s of signs) {
        assert.ok(roadInfo(s.x, s.z, curvy).isTurn, 'signpost phải nằm tại chỗ đường rẽ');
      }
      totalSigns += signs.length;
    }
  }
  assert.ok(totalSigns >= 4, `đường nhiều khúc rẽ phải có signpost, nhận ${totalSigns}`);
});

test('hướng đường từ gradient: vết bánh xe & hàng rào song song đường, ghế & đèn quay mặt vào đường', () => {
  // Đường chạy ngang song song trục X tại z = 8 -> vector tiếp tuyến đường là (±1, 0), sin(yaw) ≈ ±1
  const eastWestRoad = {
    heightAt: () => 2.5,
    masksAt: (x, z) => ({
      forest: 0.2, desert: 0, cold: 0, river: 0,
      road: Math.max(0, 1 - Math.abs(z - 8) / 3.4),
    }),
  };
  const items = [];
  for (let cx = -15; cx <= 15; cx++) {
    items.push(...planRoadCell(cx, 0, { towns: [{ wx: 0, wz: 8 }] }, eastWestRoad));
  }

  const parallel = items.filter((i) => i.type === 'ruts' || i.type === 'fence');
  assert.ok(parallel.length >= 10);
  for (const it of parallel) {
    assert.ok(Math.abs(Math.sin(it.yaw)) > 0.96, `${it.type} phải chạy song song trục X, yaw=${it.yaw}`);
  }

  const facing = items.filter((i) => i.type === 'bench' || i.type === 'stoneLantern');
  assert.ok(facing.length >= 4);
  for (const it of facing) {
    // Ở lề bắc (z < 8) phải nhìn về +Z (cos > 0); lề nam (z > 8) nhìn về -Z (cos < 0)
    const wantSign = it.z < 8 ? 1 : -1;
    assert.ok(Math.cos(it.yaw) * wantSign > 0.92, `${it.type} phải hướng mặt về tim đường`);
  }
});

test('đèn đá chỉ trong 45 đơn vị quanh thị trấn và lá rừng rơi chỉ khi forest > 0.4', () => {
  const noForestLand = straightLand({ forest: 0.2 });
  const forestLand = straightLand({ forest: 0.75 });
  const town = { wx: 8, wz: 0 };

  const openItems = [];
  const woodItems = [];
  for (let cz = -12; cz <= 12; cz++) {
    openItems.push(...planRoadCell(0, cz, { towns: [town] }, noForestLand));
    woodItems.push(...planRoadCell(0, cz, { towns: [town] }, forestLand));
  }

  assert.equal(openItems.filter((i) => i.type === 'fallenLeaves').length, 0, 'forest <= 0.4 không được có lá rừng rơi');
  assert.ok(woodItems.some((i) => i.type === 'fallenLeaves'), 'forest > 0.4 phải có lá rừng rơi');

  const lanterns = [...openItems, ...woodItems].filter((i) => i.type === 'stoneLantern');
  assert.ok(lanterns.length >= 2, 'gần thị trấn phải có đèn đá');
  for (const l of lanterns) {
    const dist = Math.hypot(l.x - town.wx, l.z - town.wz);
    assert.ok(dist <= 45, `stoneLantern đặt ngoài bán kính 45 đơn vị từ thị trấn: ${dist}`);
  }

  // Không có thị trấn thì không có đèn đá
  const remote = [];
  for (let cz = -10; cz <= 10; cz++) remote.push(...planRoadCell(0, cz, { towns: [] }, forestLand));
  assert.equal(remote.filter((i) => i.type === 'stoneLantern').length, 0);
});

test('không đặt dưới nước (heightAt < 0.4) và không lọt vào clearings / inField', () => {
  // Nửa z < 6 ngập dưới nước (h = 0.25); phần z >= 6 là đất khô nhưng có dải bờ trung gian h = 0.45 ở 6..12
  const coastRoad = straightLand({
    h: (_x, z) => (z < 6 ? 0.25 : z < 12 ? 0.45 : 2.0),
  });
  const village = { x: 8, z: 24, r: 7, field: { x: 9.5, z: 40 } };

  const items = [];
  for (let cz = -2; cz <= 4; cz++) {
    items.push(...planRoadCell(0, cz, { clearings: [village] }, coastRoad));
  }
  assert.ok(items.length > 10);

  for (const it of items) {
    const h = coastRoad.heightAt(it.x, it.z);
    assert.ok(h >= 0.4, `${it.type} bị đặt dưới nước: h=${h}`);
    if (VERGE_TYPES.includes(it.type)) {
      assert.ok(h >= 0.5, `${it.type} ở mép đường nhưng h < 0.5: h=${h}`);
    }
    assert.ok(Math.hypot(it.x - village.x, it.z - village.z) >= village.r, `${it.type} lọt vào vùng clearings`);
    assert.ok(!inField(village, it.x, it.z, 0.2), `${it.type} đè lên thửa ruộng inField`);
  }
});

test('lớp Roadside kế thừa CellScatter: hình học có tint/glow, hỗ trợ swap Blender và không vượt CAPS', () => {
  const geos = roadsideModels();
  assert.deepEqual(Object.keys(geos).sort(), [...ALL_TYPES].sort());

  for (const [name, geo] of Object.entries(geos)) {
    assert.ok(geo.attributes.position.count > 0, `${name} rỗng`);
    assert.ok(geo.attributes.normal && geo.attributes.color && geo.attributes.fx, `${name} thiếu thuộc tính đỉnh`);
    assert.ok(CAPS[name] > 0, `${name} thiếu CAPS`);
  }

  // Đèn đá và miếu ven đường đều có đỉnh phát sáng (glow > 0); các mẫu có đỉnh nhận tint
  for (const glowType of ['stoneLantern', 'roadShrine']) {
    const fx = geos[glowType].attributes.fx;
    let glowCount = 0;
    for (let i = 0; i < fx.count; i++) if (fx.getX(i) > 0.5) glowCount++;
    assert.ok(glowCount > 0, `${glowType} phải có phần glow sáng về đêm`);
  }
  for (const tintType of ['ruts', 'puddle', 'signpost', 'bench', 'fence', 'wildflowers', 'haycart']) {
    const fx = geos[tintType].attributes.fx;
    let tintCount = 0;
    for (let i = 0; i < fx.count; i++) if (fx.getY(i) > 0.5) tintCount++;
    assert.ok(tintCount > 0, `${tintType} phải dùng tint`);
  }
  assert.equal(geos.wildflowers.userData.sway, true);

  // Kiểm tra swap tên mẫu Blender tùy chọn
  const swapKeys = [
    ['signpost', 'rSignpost'],
    ['bench', 'rBench'],
    ['stoneLantern', 'rStoneLantern'],
    ['roadShrine', 'rRoadShrine'],
    ['fence', 'rFence'],
    ['haycart', 'rHaycart'],
  ];
  const blend = {};
  for (const [, blendName] of swapKeys) {
    const g = new THREE.BoxGeometry(0.5, 0.5, 0.5).toNonIndexed();
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setAttribute('fx', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    blend[blendName] = g;
  }

  const saved = { ...world };
  const W = 32, H = 32;
  Object.assign(world, {
    W,
    H,
    sizeX: W * CELL,
    sizeZ: H * CELL,
    heights: new Float32Array(W * H).fill(2.2),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
    mask0: new Uint8Array(W * H * 4),
    mask1: new Uint8Array(W * H * 4),
  });
  // Vẽ nhiều tuyến đường đan nhau dày đặc để kiểm tra giới hạn CAPS khi dựng toàn bộ vùng quanh camera
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4;
      world.mask0[idx] = 180; // forest > 0.4
      const onGridRoad = (x % 3 === 1) || (y % 4 === 2);
      world.mask1[idx + 1] = onGridRoad ? 235 : 0;
    }
  }

  try {
    const roadside = new Roadside({ clearings: [], sites: [{ wx: 10, wz: 10, radius: 18 }] }, blend);
    assert.ok(roadside instanceof CellScatter);
    assert.equal(roadside.group.name, 'Roadside');

    for (const [key, blendName] of swapKeys) {
      assert.equal(
        roadside.meshes[key].geometry.attributes.position.count,
        blend[blendName].attributes.position.count,
        `chưa swap mẫu Blender ${blendName} cho ${key}`,
      );
    }

    const cam = new THREE.PerspectiveCamera();
    cam.position.set(10, 18, 10);
    for (let k = 0; k < 40 && (!roadside.cx || roadside.queue.length); k++) {
      roadside.update(cam, k * 0.1);
    }

    let total = 0;
    for (const [type, mesh] of Object.entries(roadside.meshes)) {
      assert.ok(mesh.count <= CAPS[type], `${type} vượt CAPS (${mesh.count} > ${CAPS[type]})`);
      total += mesh.count;
    }
    assert.ok(total > 0, 'Roadside.update(camera) phải dựng được các instance quanh camera');
  } finally {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  }
});
