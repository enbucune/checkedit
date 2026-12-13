import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  Critters,
  planCritters,
  isWaterAt,
  CELL,
  RANGE,
  WATER_LEVEL,
  RIVER_THRESHOLD,
  MIN_LAND_HEIGHT,
} from '../src/critters.js';
import { world } from '../src/world.js';

// Địa hình tổng hợp đa sinh cảnh:
// - Đồng cỏ hoa ấm áp: x in [-96, -8], z in [-96, 96], height ~ 1.8..2.8, forest = 0.2, desert = 0, cold = 0
// - Hồ nước êm: x in [8, 96], z in [-48, 48], height = -0.35 (< 0.4 -> mặt nước ở y = 0.4)
// - Bờ hồ thoải: x in [-8, 8], chuyển tiếp mượt từ đất (1.8) xuống lòng hồ (-0.35)
// - Sông chảy chậm trên đất cao: dải quanh z = 72 (|z - 72| < 7, x < 0), height = 1.6, river = 0.78 (> 0.46)
// - Sa mạc khô nóng: z < -110, height = 2.5, desert = 0.85
// - Vùng băng giá: z > 110, height = 3.0, cold = 0.85
// - Rừng rậm: x < -110, height = 3.2, forest = 0.82
const mosaicLand = {
  heightAt(x, z) {
    if (z < -110) return 2.5 + Math.sin(x * 0.05) * 0.3;
    if (z > 110) return 3.0 + Math.cos(x * 0.05) * 0.3;
    if (x < -110) return 3.2 + Math.sin(z * 0.04) * 0.3;
    if (Math.abs(z - 72) < 9 && x < 4) return 1.55;
    if (z >= -52 && z <= 52) {
      if (x >= 8) return -0.35;
      if (x <= -8) return 1.9 + Math.sin(x * 0.06) * 0.25 + Math.cos(z * 0.06) * 0.2;
      // Bờ dốc thoải từ x = -8 (h = 1.9) xuống x = 8 (h = -0.35)
      const t = (x + 8) / 16;
      return 1.9 * (1 - t) + -0.35 * t;
    }
    return 1.9 + Math.sin(x * 0.05) * 0.25 + Math.cos(z * 0.05) * 0.2;
  },
  masksAt(x, z) {
    if (z < -110) {
      return { forest: 0, desert: 0.85, red: 0.2, flat: 0.4, cold: 0, road: 0, river: 0 };
    }
    if (z > 110) {
      return { forest: 0.15, desert: 0, red: 0, flat: 0.3, cold: 0.85, road: 0, river: 0 };
    }
    if (x < -110) {
      return { forest: 0.82, desert: 0, red: 0, flat: 0.2, cold: 0, road: 0, river: 0 };
    }
    const dRiver = Math.abs(z - 72);
    const river = x < 4 && dRiver < 9 ? Math.max(0, 0.88 - (dRiver / 9) * 0.65) : 0;
    return { forest: 0.2, desert: 0, red: 0, flat: 0.4, cold: 0, road: 0, river };
  },
};

test('planCritters thuần tất định với mulberry theo ô lưới 24 đơn vị và sinh đủ 5 loài', () => {
  assert.equal(CELL, 24);

  // Gọi lặp lại hoặc xen kẽ thứ tự ô khác nhau vẫn cho kết quả y hệt
  const meadowA = planCritters(-2, 0, mosaicLand);
  const lakeOther = planCritters(1, 0, mosaicLand);
  const meadowB = planCritters(-2, 0, mosaicLand);
  assert.deepEqual(meadowA, meadowB);
  assert.notDeepEqual(meadowA, lakeOther);

  const all = [];
  for (let cz = -2; cz <= 3; cz++) {
    for (let cx = -3; cx <= 2; cx++) {
      const cellItems = planCritters(cx, cz, mosaicLand);
      for (const it of cellItems) {
        assert.ok(
          it.x >= cx * CELL && it.x < (cx + 1) * CELL && it.z >= cz * CELL && it.z < (cz + 1) * CELL,
          `${it.type} vượt ngoài phạm vi ô (${cx}, ${cz}) kích thước 24: (${it.x}, ${it.z})`,
        );
      }
      all.push(...cellItems);
    }
  }

  const kinds = new Set(all.map((it) => it.type));
  for (const k of ['butterfly', 'dragonfly', 'fish', 'duck', 'bee']) {
    assert.ok(kinds.has(k), `Thiếu loài sinh vật: ${k}`);
  }
});

test('vịt và cá chỉ ở nơi là nước (river > 0.46 hoặc heightAt < 0.4), cả trên hồ lẫn trên sông', () => {
  const all = [];
  for (let cz = -3; cz <= 4; cz++) {
    for (let cx = -4; cx <= 3; cx++) {
      all.push(...planCritters(cx, cz, mosaicLand));
    }
  }

  const ducks = all.filter((it) => it.type === 'duck');
  const fish = all.filter((it) => it.type === 'fish');
  assert.ok(ducks.length > 0, 'Phải sinh được vịt trên mặt nước');
  assert.ok(fish.length > 0, 'Phải sinh được cá trên mặt nước');

  let riverWaterCritters = 0;
  let lakeWaterCritters = 0;

  for (const it of [...ducks, ...fish]) {
    const h = mosaicLand.heightAt(it.x, it.z);
    const r = mosaicLand.masksAt(it.x, it.z).river;
    const onLake = h < WATER_LEVEL;
    const onRiver = r > RIVER_THRESHOLD;
    assert.ok(
      onLake || onRiver,
      `${it.type} đặt trên cạn tại (${it.x.toFixed(2)}, ${it.z.toFixed(2)}): h=${h.toFixed(3)}, river=${r.toFixed(3)}`,
    );
    if (onLake) {
      lakeWaterCritters++;
      assert.equal(it.y, WATER_LEVEL, `${it.type} trên hồ/biển phải có mặt nước y = 0.4`);
    }
    if (onRiver && !onLake) {
      riverWaterCritters++;
    }
  }

  assert.ok(lakeWaterCritters > 0, 'Phải có vịt/cá trên hồ (heightAt < 0.4)');
  assert.ok(riverWaterCritters > 0, 'Phải có vịt/cá trên sông (river > 0.46)');

  // Ô hoàn toàn khô ráo không có sông hay hồ: tuyệt đối không có vịt hay cá
  const dryItems = planCritters(-3, 0, mosaicLand);
  assert.equal(dryItems.filter((it) => it.type === 'duck' || it.type === 'fish').length, 0);
});

test('bướm và ong chỉ trên đất khô (heightAt >= 0.5, không trên mặt nước)', () => {
  const all = [];
  for (let cz = -4; cz <= 4; cz++) {
    for (let cx = -4; cx <= 3; cx++) {
      all.push(...planCritters(cx, cz, mosaicLand));
    }
  }

  const butterflies = all.filter((it) => it.type === 'butterfly');
  const bees = all.filter((it) => it.type === 'bee');
  assert.ok(butterflies.length > 0, 'Phải có bướm trên đồng cỏ');
  assert.ok(bees.length > 0, 'Phải có ong vàng quanh khóm hoa');

  for (const it of [...butterflies, ...bees]) {
    const h = mosaicLand.heightAt(it.x, it.z);
    const m = mosaicLand.masksAt(it.x, it.z);
    assert.ok(
      h >= MIN_LAND_HEIGHT,
      `${it.type} đặt ở độ cao ${h.toFixed(3)} < 0.5`,
    );
    assert.ok(
      m.river <= RIVER_THRESHOLD && !isWaterAt(it.x, it.z, mosaicLand),
      `${it.type} bị đặt trên mặt nước (river=${m.river.toFixed(3)}, h=${h.toFixed(3)})`,
    );
  }

  // Giữa lòng hồ không được có bướm hay ong
  const lakeCenter = planCritters(2, 0, mosaicLand);
  assert.equal(lakeCenter.filter((it) => it.type === 'butterfly' || it.type === 'bee').length, 0);
});

test('không có bướm ở sa mạc, vùng lạnh hoặc rừng rậm (forest >= 0.5)', () => {
  const desertItems = [];
  const coldItems = [];
  const denseForestItems = [];

  for (let k = -3; k <= 2; k++) {
    desertItems.push(...planCritters(k, -6, mosaicLand)); // z in [-144, -120]: desert = 0.85
    coldItems.push(...planCritters(k, 5, mosaicLand)); // z in [120, 144]: cold = 0.85
    denseForestItems.push(...planCritters(-6, k, mosaicLand)); // x in [-144, -120]: forest = 0.82
  }

  assert.equal(
    desertItems.filter((it) => it.type === 'butterfly').length,
    0,
    'Sa mạc không được có bướm',
  );
  assert.equal(
    coldItems.filter((it) => it.type === 'butterfly').length,
    0,
    'Vùng lạnh không được có bướm',
  );
  assert.equal(
    denseForestItems.filter((it) => it.type === 'butterfly').length,
    0,
    'Rừng rậm (forest >= 0.5) không được có bướm',
  );

  // Kiểm tra thêm với sa mạc nhẹ (desert = 0.35)
  const mildDesert = {
    heightAt: () => 2.2,
    masksAt: () => ({ forest: 0.1, desert: 0.35, red: 0.2, flat: 0.5, cold: 0, road: 0, river: 0 }),
  };
  assert.equal(
    planCritters(0, 0, mildDesert).filter((it) => it.type === 'butterfly').length,
    0,
    'Sa mạc nhẹ cũng không được có bướm',
  );
});

test('Critters: InstancedMesh trong 60 đơn vị quanh camera, cập nhật ma trận mỗi khung và chu kỳ ngày/đêm', () => {
  assert.equal(RANGE, 60);

  // Kiểm tra khởi tạo không tham số new Critters() an toàn không cần WebGL
  Object.assign(world, {
    W: 8,
    H: 8,
    sizeX: 192,
    sizeZ: 192,
    heights: new Float32Array(64).fill(1.6),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
    mask0: new Uint8Array(64 * 4),
    mask1: new Uint8Array(64 * 4),
  });
  const defaultCritters = new Critters();
  assert.ok(defaultCritters.group instanceof THREE.Group);
  assert.ok(defaultCritters.group.children.length > 0);
  assert.ok(defaultCritters.group.children.every((m) => m.isInstancedMesh));
  defaultCritters.update({ position: new THREE.Vector3(0, 4, 0) }, 2.0, 12);
  assert.ok(defaultCritters.meshes.butterflyBody.count > 0);
  assert.ok(defaultCritters.meshes.beeBody.count > 0);

  // Kiểm tra đầy đủ hành vi cả 5 loài quanh bờ hồ & đồng cỏ hoa trên mosaicLand
  const critters = new Critters(mosaicLand);
  assert.equal(critters.meshes.dragonflyWingL.material.transparent, true);
  assert.equal(critters.meshes.duckWake.material.transparent, true);
  assert.equal(critters.meshes.fishRipple.material.transparent, true);

  // Đặt camera ngay vùng giao giữa đồng cỏ hoa (x < -8), bờ hồ (-8..8) và mặt hồ (x > 8)
  const cam = { position: new THREE.Vector3(0, 6, 0) };
  critters.update(cam, 1.2, 12);
  assert.equal(critters.group.visible, true);

  const m = critters.meshes;
  assert.ok(m.butterflyBody.count > 0, 'Ban ngày 12h phải có bướm');
  assert.equal(m.butterflyWingL.count, m.butterflyBody.count, 'Mỗi con bướm phải có cánh trái');
  assert.equal(m.butterflyWingR.count, m.butterflyBody.count, 'Mỗi con bướm phải có cánh phải');
  assert.ok(m.dragonflyBody.count > 0, 'Ban ngày phải có chuồn chuồn ven hồ/sông');
  assert.equal(m.dragonflyWingL.count, m.dragonflyBody.count);
  assert.ok(m.duck.count > 0, 'Ban ngày phải có vịt mẹ trên hồ');
  assert.ok(m.duckling.count >= m.duck.count * 2, 'Vịt con phải bơi theo sau vịt mẹ');
  assert.ok(m.duckWake.count >= m.duck.count, 'Vịt bơi phải có vệt sóng chữ V phía sau');
  assert.ok(m.beeBody.count > 0, 'Ban ngày phải có ong vàng quanh khóm hoa');
  assert.equal(m.beeWingL.count, m.beeBody.count);

  // Cá nhảy + vòng sóng tròn + tia nước trắng xuất hiện trong chu kỳ vài giây
  let sawFish = 0;
  let sawRipple = 0;
  let sawSplash = 0;
  for (let t = 0; t < 5; t += 0.2) {
    critters.update(cam, t, 12);
    sawFish = Math.max(sawFish, m.fish.count);
    sawRipple = Math.max(sawRipple, m.fishRipple.count);
    sawSplash = Math.max(sawSplash, m.fishSplash.count);
  }
  assert.ok(sawFish > 0, 'Phải có cá nhảy vọt lên mặt nước');
  assert.ok(sawRipple > 0, 'Phải có vòng sóng tròn loang ra khi cá nhảy');
  assert.ok(sawSplash > 0, 'Phải có tia nước trắng bắn lên khi cá chạm nước');

  // Mọi instance đang vẽ đều phải nằm chặt trong bán kính 60 đơn vị quanh camera và đúng môi trường đất/nước
  critters.update(cam, 1.5, 12);
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  for (const [name, mesh] of Object.entries(m)) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, mat);
      pos.setFromMatrixPosition(mat);
      const dist = pos.distanceTo(cam.position);
      assert.ok(
        dist <= RANGE + 1e-4,
        `Instance ${name}[${i}] vượt quá bán kính 60 đơn vị quanh camera: ${dist.toFixed(3)}`,
      );
      if (name === 'duck' || name === 'duckling' || name === 'fish') {
        assert.ok(isWaterAt(pos.x, pos.z, mosaicLand), `${name} lúc chuyển động bị lệch lên cạn`);
      }
      if (name === 'butterflyBody' || name === 'beeBody') {
        assert.ok(
          mosaicLand.heightAt(pos.x, pos.z) >= MIN_LAND_HEIGHT && !isWaterAt(pos.x, pos.z, mosaicLand),
          `${name} lúc bay lượn bị lấn ra mặt nước`,
        );
      }
    }
  }

  // Cập nhật ma trận mỗi khung hình: thân bướm bay đi và góc xoay cánh thay đổi giữa hai thời điểm
  const bodySnap0 = m.butterflyBody.instanceMatrix.array.slice(0, 16);
  const wingSnap0 = m.butterflyWingL.instanceMatrix.array.slice(0, 16);
  critters.update(cam, 1.56, 12);
  const bodySnap1 = m.butterflyBody.instanceMatrix.array.slice(0, 16);
  const wingSnap1 = m.butterflyWingL.instanceMatrix.array.slice(0, 16);
  assert.notDeepEqual(bodySnap0, bodySnap1, 'Ma trận thân bướm phải cập nhật mỗi khung');
  assert.notDeepEqual(wingSnap0, wingSnap1, 'Ma trận cánh bướm vỗ nhanh phải cập nhật mỗi khung');

  // Trước 7h sáng (6h20): bướm chưa bay ra (bướm chỉ 7h–18h), nhưng vịt/chuồn chuồn/ong đã hoạt động
  critters.update(cam, 2.0, 6.35);
  assert.equal(m.butterflyBody.count, 0, 'Ngoài khung 7h–18h không được có bướm');
  assert.equal(m.butterflyWingL.count, 0);
  assert.ok(m.duck.count > 0);

  // (6) Ban đêm (22h và 2h sáng): CHỈ còn cá nhảy (cùng sóng/tia nước của cá), toàn bộ sinh vật khác nghỉ
  for (const nightHour of [22, 2]) {
    let nightFish = 0;
    for (let t = 0; t < 4; t += 0.25) {
      critters.update(cam, t, nightHour);
      nightFish = Math.max(nightFish, m.fish.count);
      assert.equal(m.butterflyBody.count, 0);
      assert.equal(m.butterflyWingL.count, 0);
      assert.equal(m.butterflyWingR.count, 0);
      assert.equal(m.dragonflyBody.count, 0);
      assert.equal(m.dragonflyWingL.count, 0);
      assert.equal(m.dragonflyWingR.count, 0);
      assert.equal(m.duck.count, 0);
      assert.equal(m.duckling.count, 0);
      assert.equal(m.duckWake.count, 0);
      assert.equal(m.beeBody.count, 0);
      assert.equal(m.beeWingL.count, 0);
      assert.equal(m.beeWingR.count, 0);
    }
    assert.ok(nightFish > 0, `Ban đêm (${nightHour}h) vẫn phải có cá nhảy`);
  }

  // Khi camera bay lên rất cao quá 60 đơn vị so với mặt đất/mặt nước: toàn bộ nhóm tự ẩn
  critters.update({ position: new THREE.Vector3(0, 120, 0) }, 3.0, 12);
  assert.equal(critters.group.visible, false);
  for (const mesh of Object.values(m)) {
    assert.equal(mesh.count, 0);
    assert.equal(mesh.visible, false);
  }
});

test('chuyển động chi tiết: cánh bướm xoay quanh thân, chuồn chuồn bay vút-lơ lửng, cá nhảy vòng cung, vịt con nối đuôi mẹ', () => {
  const critters = new Critters(mosaicLand);
  const cam = { position: new THREE.Vector3(0, 6, 0) };
  const m = critters.meshes;
  const matBody = new THREE.Matrix4();
  const matWingL = new THREE.Matrix4();
  const matWingR = new THREE.Matrix4();
  const pBody = new THREE.Vector3();
  const pWingL = new THREE.Vector3();
  const pWingR = new THREE.Vector3();
  const qBody = new THREE.Quaternion();
  const qWingL = new THREE.Quaternion();
  const sTmp = new THREE.Vector3();

  // (1) Bản lề hai cánh bướm gắn sát lưng thân bướm và góc xoay quanh thân đổi liên tục
  const relAngles = [];
  for (const t of [1.0, 1.04, 1.08, 1.12]) {
    critters.update(cam, t, 12);
    m.butterflyBody.getMatrixAt(0, matBody);
    m.butterflyWingL.getMatrixAt(0, matWingL);
    m.butterflyWingR.getMatrixAt(0, matWingR);
    matBody.decompose(pBody, qBody, sTmp);
    matWingL.decompose(pWingL, qWingL, sTmp);
    pWingR.setFromMatrixPosition(matWingR);

    assert.ok(pWingL.distanceTo(pWingR) < 1e-6, 'Hai cánh bướm phải chung trục bản lề trên lưng');
    assert.ok(pWingL.distanceTo(pBody) < 0.06, 'Bản lề cánh phải gắn sát thân bướm');

    const qRel = qBody.clone().invert().multiply(qWingL);
    relAngles.push(2 * Math.acos(Math.min(1, Math.abs(qRel.w))));
  }
  assert.ok(Math.max(...relAngles) - Math.min(...relAngles) > 0.35, 'Cánh bướm phải vỗ đập biên độ lớn quanh thân');

  // (2) Chuồn chuồn có pha lao vút nhanh và pha đứng lơ lửng tốc độ rất thấp
  const dfSpeeds = [];
  let prevDf = null;
  const dt = 0.05;
  for (let i = 0; i <= 45; i++) {
    critters.update(cam, i * dt, 12);
    m.dragonflyBody.getMatrixAt(0, matBody);
    const cur = new THREE.Vector3().setFromMatrixPosition(matBody);
    if (prevDf) dfSpeeds.push(cur.distanceTo(prevDf) / dt);
    prevDf = cur;
  }
  assert.ok(Math.max(...dfSpeeds) > 1.2, 'Chuồn chuồn phải có lúc bay vút nhanh');
  assert.ok(Math.min(...dfSpeeds) < 0.25, 'Chuồn chuồn phải có lúc đứng lơ lửng trên mặt nước/bờ hồ');

  // (3) Cá nhảy cao hơn mặt nước theo vòng cung
  let maxFishClearance = 0;
  for (let t = 0; t < 4; t += 0.1) {
    critters.update(cam, t, 22);
    for (let i = 0; i < m.fish.count; i++) {
      m.fish.getMatrixAt(i, matBody);
      pBody.setFromMatrixPosition(matBody);
      const surface = mosaicLand.heightAt(pBody.x, pBody.z) < WATER_LEVEL
        ? WATER_LEVEL
        : mosaicLand.heightAt(pBody.x, pBody.z);
      maxFishClearance = Math.max(maxFishClearance, pBody.y - surface);
    }
  }
  assert.ok(maxFishClearance > 0.35, `Cá phải nhảy vọt lên khỏi mặt nước (max=${maxFishClearance.toFixed(2)})`);

  // (4) Vịt con thứ nhất bơi ngay phía sau hướng bơi của vịt mẹ
  critters.update(cam, 2.5, 12);
  m.duck.getMatrixAt(0, matBody);
  matBody.decompose(pBody, qBody, sTmp);
  const momForward = new THREE.Vector3(0, 0, 1).applyQuaternion(qBody);
  m.duckling.getMatrixAt(0, matWingL);
  const pChick = new THREE.Vector3().setFromMatrixPosition(matWingL);
  const toChick = pChick.clone().sub(pBody);
  assert.ok(toChick.length() > 0.2 && toChick.length() < 1.2, 'Vịt con phải bơi gần sau mẹ');
  assert.ok(toChick.dot(momForward) < 0, 'Vịt con phải nối đuôi ở phía sau lưng vịt mẹ');
});

