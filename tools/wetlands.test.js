// Kiểm thử lớp Wetlands: đầm lầy và đồng tuyết xác định, đúng sinh cảnh, tránh biển/đường/làng/ruộng, hình học hợp lệ.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  Wetlands,
  planWetCell,
  wetlandModels,
  CAPS,
  CELL,
  SWAMP_MIN_H,
  SWAMP_MAX_H,
  SNOW_MIN_H,
  SNOW_MAX_H,
} from '../src/wetlands.js';
import { CellScatter } from '../src/scatter.js';
import { inField } from '../src/settlements.js';
import { world } from '../src/world.js';

const SWAMP_TYPES = ['stump', 'snag', 'reeds', 'glowShroom', 'frogPad', 'mossPool', 'plankBridge', 'stiltHut'];
const SNOW_TYPES = ['snowDrift', 'snowPine', 'snowRock', 'tracks', 'iceRock', 'snowman', 'sled', 'deadCamp'];

test('đầm lầy ven nước và bãi bồi sông: xác định, đủ 8 loại chi tiết, không lấn biển', () => {
  // Địa hình giả: x < 0 là hồ/biển (h = -0.5), x >= 0 thoải nhẹ từ 0.5 lên 2.6; thêm dải mặt nạ sông nhẹ ở xa bờ
  const swampLand = {
    heightAt: (x, z) => (x < 0 ? -0.5 : 0.55 + Math.min(2.1, x * 0.015) + 0.03 * Math.sin(z * 0.25)),
    masksAt: (x) => ({
      forest: 0.85,
      desert: 0,
      red: 0,
      flat: 0,
      cold: 0.1,
      road: 0,
      river: x > 40 ? 0.22 : 0,
    }),
  };

  // Tính xác định với mulberry dù gọi theo thứ tự bất kỳ
  const a = planWetCell(0, 2, {}, swampLand);
  const other = planWetCell(3, -4, {}, swampLand);
  const b = planWetCell(0, 2, {}, swampLand);
  assert.ok(a.length > 10, `ô ven nước quá ít đồ: ${a.length}`);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, other);

  // Gom nhiều ô để kiểm tra đủ cả 8 loại đồ đầm lầy và không lẫn đồ đồng tuyết
  const all = [];
  for (let cz = -12; cz < 12; cz++) {
    all.push(...planWetCell(0, cz, {}, swampLand)); // đầm lầy gần mặt nước (x: 0..20, river = 0)
    all.push(...planWetCell(3, cz, {}, swampLand)); // đầm lầy theo river mask 0.22 (x: 60..80, xa hồ)
  }
  const kinds = new Set(all.map((it) => it.type));
  for (const k of SWAMP_TYPES) assert.ok(kinds.has(k), `thiếu mẫu đầm lầy: ${k}`);
  for (const k of SNOW_TYPES) assert.ok(!kinds.has(k), `lẫn mẫu đồng tuyết vào đầm lầy: ${k}`);

  for (const it of all) {
    const h = swampLand.heightAt(it.x, it.z);
    assert.ok(h >= SWAMP_MIN_H && h <= SWAMP_MAX_H, `${it.type} sai độ cao đầm lầy: ${h}`);
  }
});

test('đầm lầy bỏ qua rừng khô xa nước, lòng sông sâu và vùng không có rừng', () => {
  // Rừng thấp nhưng xa mặt nước và không có river mask
  const dryLowForest = {
    heightAt: () => 1.5,
    masksAt: () => ({ forest: 0.9, desert: 0, cold: 0, road: 0, river: 0 }),
  };
  assert.equal(planWetCell(5, 5, {}, dryLowForest).length, 0);

  // Rừng gần sông nhưng độ cao > 3
  const highForest = {
    heightAt: () => 4.2,
    masksAt: () => ({ forest: 0.9, desert: 0, cold: 0, road: 0, river: 0.2 }),
  };
  assert.equal(planWetCell(0, 0, {}, highForest).length, 0);

  // Giữa lòng sông sâu (river > 0.4) hoặc đồng trống không rừng (forest thấp)
  const deepRiver = {
    heightAt: () => 1.2,
    masksAt: () => ({ forest: 0.9, desert: 0, cold: 0, road: 0, river: 0.65 }),
  };
  const openFlat = {
    heightAt: () => 1.2,
    masksAt: () => ({ forest: 0.2, desert: 0, cold: 0, road: 0, river: 0.2 }),
  };
  assert.equal(planWetCell(0, 0, {}, deepRiver).length, 0);
  assert.equal(planWetCell(0, 0, {}, openFlat).length, 0);
});

test('đồng tuyết: cold > 0.6 và độ cao 2–20, đủ 8 loại và người tuyết hiếm hoi', () => {
  const snowLand = {
    heightAt: (x, z) => 8 + 1.5 * Math.sin(x * 0.04) + 1.2 * Math.cos(z * 0.04),
    masksAt: () => ({ forest: 0.2, desert: 0, red: 0, flat: 0, cold: 0.85, road: 0, river: 0 }),
  };

  assert.deepEqual(planWetCell(-2, 4, {}, snowLand), planWetCell(-2, 4, {}, snowLand));

  const all = [];
  for (let cz = -10; cz < 10; cz++) {
    for (let cx = -4; cx < 4; cx++) {
      all.push(...planWetCell(cx, cz, {}, snowLand));
    }
  }
  const kinds = new Set(all.map((it) => it.type));
  for (const k of SNOW_TYPES) assert.ok(kinds.has(k), `thiếu mẫu đồng tuyết: ${k}`);
  for (const k of SWAMP_TYPES) assert.ok(!kinds.has(k), `lẫn mẫu đầm lầy vào đồng tuyết: ${k}`);

  const snowmen = all.filter((it) => it.type === 'snowman').length;
  const pines = all.filter((it) => it.type === 'snowPine').length;
  assert.ok(snowmen >= 1 && snowmen * 15 < pines, `người tuyết phải hiếm hoi (snowman=${snowmen}, snowPine=${pines})`);

  for (const it of all) {
    const h = snowLand.heightAt(it.x, it.z);
    assert.ok(h >= SNOW_MIN_H && h <= SNOW_MAX_H, `${it.type} sai độ cao đồng tuyết: ${h}`);
  }

  // Ngoài ngưỡng lạnh hoặc ngoài khoảng cao 2–20 thì trống
  const warmLand = { heightAt: () => 8, masksAt: () => ({ cold: 0.45, forest: 0, road: 0, river: 0 }) };
  const tooLowSnow = { heightAt: () => 1.2, masksAt: () => ({ cold: 0.9, forest: 0, road: 0, river: 0 }) };
  const tooHighSnow = { heightAt: () => 24, masksAt: () => ({ cold: 0.9, forest: 0, road: 0, river: 0 }) };
  assert.equal(planWetCell(0, 0, {}, warmLand).length, 0);
  assert.equal(planWetCell(0, 0, {}, tooLowSnow).length, 0);
  assert.equal(planWetCell(0, 0, {}, tooHighSnow).length, 0);
});

test('tránh đường, vùng làng clearings, ruộng inField và biển heightAt < 0.4', () => {
  // Đường chạy dọc z quanh x = 10; biển ở z < 0
  const land = {
    heightAt: (x, z) => (z < 0 ? 0.2 : 6),
    masksAt: (x) => ({
      forest: 0,
      desert: 0,
      cold: 0.85,
      river: 0,
      road: Math.abs(x - 10) < 2.2 ? 0.8 : 0,
    }),
  };

  const village = { x: 26, z: 12, r: 9, field: { x: 8, z: 30 } };
  const items = [];
  for (let cz = -1; cz <= 2; cz++) {
    for (let cx = 0; cx <= 2; cx++) {
      items.push(...planWetCell(cx, cz, { clearings: [village] }, land));
    }
  }
  assert.ok(items.length > 15);
  for (const it of items) {
    assert.ok(land.heightAt(it.x, it.z) >= 0.4, `${it.type} lấn ra biển`);
    assert.ok(land.masksAt(it.x, it.z).road <= 0.18, `${it.type} đè lên đường`);
    assert.ok(Math.hypot(it.x - village.x, it.z - village.z) >= village.r, `${it.type} lọt vào làng`);
    assert.ok(!inField(village, it.x, it.z, 0.25), `${it.type} đè lên ruộng làng`);
  }
});

test('lớp Wetlands kế thừa CellScatter: đủ 16 mẫu, nấm bật glow: 1, bụi sậy đung đưa', () => {
  const geos = wetlandModels();
  assert.equal(Object.keys(geos).length, 16);
  for (const [name, geo] of Object.entries(geos)) {
    assert.ok(geo.attributes.position.count > 0, `${name} rỗng`);
    assert.ok(geo.attributes.normal && geo.attributes.color && geo.attributes.fx, `${name} thiếu thuộc tính đỉnh`);
    assert.ok(CAPS[name] > 0, `${name} thiếu sức chứa CAPS`);
  }

  // Nấm đầm lầy có đỉnh phát sáng về đêm (glow = 1), lửa trại bỏ hoang không phát sáng
  const shroomFx = geos.glowShroom.attributes.fx;
  let glowVerts = 0;
  for (let i = 0; i < shroomFx.count; i++) if (shroomFx.getX(i) === 1) glowVerts++;
  assert.ok(glowVerts > 0, 'glowShroom phải dùng part(..., { glow: 1 })');

  const campFx = geos.deadCamp.attributes.fx;
  for (let i = 0; i < campFx.count; i++) assert.equal(campFx.getX(i), 0, 'lửa trại bỏ hoang không được phát sáng');

  assert.equal(geos.reeds.userData.sway, true);

  // Khởi tạo lớp Wetlands và thử dựng ô + cập nhật camera trên dữ liệu world tối giản
  Object.assign(world, {
    W: 16,
    H: 16,
    sizeX: 16 * CELL,
    sizeZ: 16 * CELL,
    heights: new Float32Array(256).fill(1.2),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
    mask0: new Uint8Array(256 * 4),
    mask1: new Uint8Array(256 * 4),
  });
  for (let i = 0; i < 256; i++) {
    world.mask0[i * 4] = 230; // forest cao
    world.mask1[i * 4 + 2] = 55; // river ~ 0.215
  }

  const wetlands = new Wetlands({ clearings: [] }, {});
  assert.ok(wetlands instanceof CellScatter);
  assert.equal(wetlands.group.name, 'Wetlands');
  assert.equal(Object.keys(wetlands.meshes).length, 16);
  assert.ok(wetlands.meshes.reeds.material.uniforms.uSway.value > 0);
  assert.equal(wetlands.meshes.stiltHut.material.uniforms.uSway.value, 0);

  const cam = new THREE.PerspectiveCamera();
  cam.position.set(5, 18, 5);
  for (let k = 0; k < 20 && (!wetlands.cx || wetlands.queue.length); k++) wetlands.update(cam);
  const totalInstances = Object.values(wetlands.meshes).reduce((sum, m) => sum + m.count, 0);
  assert.ok(totalInstances > 0, 'Wetlands.update(camera) phải dựng được các instance quanh camera');
});
