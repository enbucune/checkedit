import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  Festival,
  planFestival,
  catenaryPoint,
  RANGE,
  MIN_DRY_HEIGHT,
  MAX_SKY_LANTERNS,
  KITE_MIN_ALT,
  KITE_MAX_ALT,
} from '../src/festival.js';

// Địa hình giả lập có đồi thoải, hồ nước trũng (height < 0.4) cắt qua một phần làng ven biển và một vùng ngập hoàn toàn.
const dryLand = {
  heightAt: (x, z) => 2.4 + Math.sin(x * 0.04) * 0.9 + Math.cos(z * 0.05) * 0.7,
  masksAt: () => ({ forest: 0, desert: 0, red: 0, flat: 1, cold: 0, road: 0, river: 0 }),
};

const mixedLand = {
  heightAt: (x, z) => {
    // Vùng ngập hoàn toàn quanh (900, 900)
    if (Math.hypot(x - 900, z - 900) < 80) return -1.5;
    // Vịnh nước cắt qua nửa đông thị trấn ven biển tại (200, -150): x > 203 có độ cao < 0.4
    if (Math.hypot(x - 214, z + 150) < 16) return 0.15 - (x - 200) * 0.08;
    return 1.8 + Math.sin(x * 0.03 + z * 0.02) * 0.6;
  },
  masksAt: () => ({ forest: 0, desert: 0, red: 0, flat: 0.8, cold: 0, road: 0, river: 0 }),
};

const sampleSites = [
  { wx: 0, wz: 0, wy: dryLand.heightAt(0, 0), radius: 34, kind: 'capital' },
  { wx: -320, wz: 180, wy: dryLand.heightAt(-320, 180), radius: 22, kind: 'city' },
  { wx: 520, wz: -410, wy: dryLand.heightAt(520, -410), radius: 18, kind: 'village' },
  { wx: -760, wz: -620, wy: dryLand.heightAt(-760, -620), radius: 22, kind: 'town' },
];

test('planFestival tất định với mulberry và tạo đủ các thành phần lễ hội', () => {
  const first = planFestival(sampleSites, dryLand);
  const second = planFestival(sampleSites, dryLand);
  assert.deepEqual(first, second);
  assert.ok(first.length > 0);

  const types = new Set(first.map((it) => it.type));
  for (const required of ['kite', 'skyLantern', 'garland', 'redLantern', 'pennant', 'flagpole']) {
    assert.ok(types.has(required), `Thiếu loại vật thể lễ hội: ${required}`);
  }
});

test('chỉ đặt vật thể gần các sites (trong bán kính của từng làng/thị trấn)', () => {
  const items = planFestival(sampleSites, dryLand);
  for (const it of items) {
    const site = sampleSites[it.site];
    assert.ok(site, `Chỉ số site không hợp lệ: ${it.site}`);
    const dist = Math.hypot(it.x - site.wx, it.z - site.wz);
    assert.ok(dist <= site.radius + 1e-6, `${it.type} đặt quá xa tâm làng (${dist.toFixed(2)} > ${site.radius})`);

    if (it.type === 'kite') {
      const anchorDist = Math.hypot(it.anchorX - site.wx, it.anchorZ - site.wz);
      assert.ok(anchorDist <= site.radius + 1e-6, `Cọc dây diều quá xa site (${anchorDist.toFixed(2)})`);
    }
    if (it.type === 'garland') {
      assert.ok(Math.hypot(it.ax - site.wx, it.az - site.wz) <= site.radius + 1e-6);
      assert.ok(Math.hypot(it.bx - site.wx, it.bz - site.wz) <= site.radius + 1e-6);
    }
  }
});

test('số lượng đèn trời mỗi làng <= 12 và diều mỗi làng 2–5 con, cột cờ trung tâm = 1', () => {
  const manySites = Array.from({ length: 24 }, (_, i) => ({
    wx: (i % 6) * 140 - 350,
    wz: Math.floor(i / 6) * 140 - 210,
    radius: i % 5 === 0 ? 34 : 22,
    kind: i % 5 === 0 ? 'capital' : 'town',
  }));
  const items = planFestival(manySites, dryLand);

  manySites.forEach((_, idx) => {
    const mine = items.filter((it) => it.site === idx);
    const skyLanterns = mine.filter((it) => it.type === 'skyLantern');
    const kites = mine.filter((it) => it.type === 'kite');
    const poles = mine.filter((it) => it.type === 'flagpole');

    assert.ok(
      skyLanterns.length >= 1 && skyLanterns.length <= MAX_SKY_LANTERNS,
      `Site ${idx} có ${skyLanterns.length} đèn trời (vượt giới hạn 1..12)`,
    );
    assert.ok(
      kites.length >= 2 && kites.length <= 5,
      `Site ${idx} có ${kites.length} diều (phải trong 2..5)`,
    );
    assert.equal(poles.length, 1, `Site ${idx} phải có đúng 1 cột cờ lễ hội trung tâm`);
  });
});

test('diều bay cao hơn mặt đất 6–25 đơn vị cả lúc quy hoạch lẫn khi chuyển động theo gió', () => {
  const items = planFestival(sampleSites, dryLand);
  const kites = items.filter((it) => it.type === 'kite');
  assert.ok(kites.length >= sampleSites.length * 2);

  for (const k of kites) {
    const ground = dryLand.heightAt(k.x, k.z);
    const clearance = k.y - ground;
    assert.ok(
      clearance >= KITE_MIN_ALT && clearance <= KITE_MAX_ALT,
      `Độ cao diều ${clearance.toFixed(2)} nằm ngoài [6, 25]`,
    );
  }

  // Kiểm tra vị trí ma trận thực tế của diều khi bay lắc lư qua nhiều thời điểm ban ngày
  const fest = new Festival({ sites: [sampleSites[0]] }, dryLand);
  const camera = { position: new THREE.Vector3(0, 12, 0) };
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();

  for (const t of [0, 1.3, 4.7, 9.2, 18.5, 33.1]) {
    fest.update(camera, t, 11.5);
    assert.ok(fest.meshes.kite.count >= 2);
    for (let i = 0; i < fest.meshes.kite.count; i++) {
      fest.meshes.kite.getMatrixAt(i, mat);
      pos.setFromMatrixPosition(mat);
      const ground = dryLand.heightAt(pos.x, pos.z);
      const liveAlt = pos.y - ground;
      assert.ok(
        liveAlt >= KITE_MIN_ALT - 0.5 && liveAlt <= KITE_MAX_ALT + 0.5,
        `Độ cao động của diều ${liveAlt.toFixed(2)} vượt khoảng an toàn`,
      );
    }
  }
});

test('không đặt bất kỳ vật thể nào dưới nước (heightAt < 0.4)', () => {
  const coastalAndSubmergedSites = [
    { wx: 200, wz: -150, radius: 24, kind: 'town' }, // một nửa thị trấn ngập dưới 0.4
    { wx: 900, wz: 900, radius: 22, kind: 'village' }, // ngập hoàn toàn dưới nước (-1.5)
    { wx: -120, wz: 90, radius: 34, kind: 'capital' }, // khô ráo
  ];
  const items = planFestival(coastalAndSubmergedSites, mixedLand);

  // Làng ngập hoàn toàn không đặt vật thể nào
  assert.equal(items.filter((it) => it.site === 1).length, 0);
  // Thị trấn ven biển vẫn đặt được ở bờ khô
  assert.ok(items.some((it) => it.site === 0));

  for (const it of items) {
    const h = mixedLand.heightAt(it.x, it.z);
    assert.ok(h >= MIN_DRY_HEIGHT, `${it.type} đặt ở nơi ngập nước heightAt=${h.toFixed(3)} < 0.4`);
    if (it.type === 'kite') {
      assert.ok(mixedLand.heightAt(it.anchorX, it.anchorZ) >= MIN_DRY_HEIGHT, 'Neo dây diều bị đặt dưới nước');
    }
    if (it.type === 'garland') {
      assert.ok(mixedLand.heightAt(it.ax, it.az) >= MIN_DRY_HEIGHT, 'Đầu dây A đặt trên nước');
      assert.ok(mixedLand.heightAt(it.bx, it.bz) >= MIN_DRY_HEIGHT, 'Đầu dây B đặt trên nước');
    }
  }
});

test('tuyến cong catenary khớp hai đầu mút và võng đúng độ sâu ở giữa nhịp', () => {
  const a = [2, 5, -3];
  const b = [10, 7, 1];
  const sag = 0.65;
  const p0 = catenaryPoint(a, b, sag, 0);
  const p1 = catenaryPoint(a, b, sag, 1);
  const pm = catenaryPoint(a, b, sag, 0.5);

  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(p0[i] - a[i]) < 1e-9);
    assert.ok(Math.abs(p1[i] - b[i]) < 1e-9);
  }
  assert.ok(Math.abs(pm[1] - ((a[1] + b[1]) * 0.5 - sag)) < 1e-9);
});

test('Festival: InstancedMesh, chu kỳ ngày/đêm (19h–2h cho đèn trời) và cắt tỉa ngoài 400 đơn vị', () => {
  // Khởi tạo mặc định không tham số hoạt động an toàn
  const empty = new Festival();
  assert.ok(empty.group instanceof THREE.Group);
  empty.update({ position: new THREE.Vector3(0, 10, 0) }, 1, 12);
  assert.equal(empty.group.visible, false);

  // Hai thị trấn cách xa nhau 1200 đơn vị để kiểm tra chỉ tính toán quanh camera <= 400 đơn vị
  const twoSites = [
    { wx: 0, wz: 0, wy: dryLand.heightAt(0, 0), radius: 34, kind: 'capital' },
    { wx: 1200, wz: 1200, wy: dryLand.heightAt(1200, 1200), radius: 22, kind: 'city' },
  ];
  const fest = new Festival({ sites: twoSites }, dryLand);
  assert.ok(fest.group.children.every((m) => m.isInstancedMesh));

  const nearCam = { position: new THREE.Vector3(10, 12, 10) };

  // Ban ngày (12h): diều bay + dây diều + đuôi diều + cờ/đèn lồng trung tâm hiện, đèn trời tắt, chỉ tính site 0
  fest.update(nearCam, 10, 12);
  assert.equal(fest.group.visible, true);
  assert.ok(fest.meshes.kite.count >= 2 && fest.meshes.kite.count <= 5);
  assert.equal(fest.meshes.kiteTail.count, fest.meshes.kite.count * 7);
  assert.equal(fest.meshes.kiteString.count, fest.meshes.kite.count * 6);
  assert.equal(fest.meshes.skyLantern.count, 0);
  assert.equal(fest.meshes.skyLantern.visible, false);
  assert.equal(fest.meshes.flagpole.count, 1);
  assert.equal(fest.meshes.banner.count, 1);
  assert.ok(fest.meshes.redLantern.count > 0);
  assert.ok(fest.meshes.pennant.count > 0);

  // Ban đêm 21h30 (trong khung 19h–2h): đèn trời bay lên (<= 12 cho site gần), diều nghỉ, đèn lồng đỏ bật sáng
  fest.update(nearCam, 15, 21.5);
  assert.equal(fest.meshes.kite.count, 0);
  assert.equal(fest.meshes.kite.visible, false);
  assert.ok(fest.meshes.skyLantern.count > 0 && fest.meshes.skyLantern.count <= MAX_SKY_LANTERNS);
  assert.equal(fest.meshes.skyLantern.visible, true);
  assert.equal(fest.nightUniform.value, 1);

  // Rạng sáng 1h15 vẫn còn trong khung 19h–2h
  fest.update(nearCam, 22, 1.25);
  assert.ok(fest.meshes.skyLantern.count > 0);

  // 3h30 sáng (ngoài khung 19h–2h): đèn trời đã tắt, đèn lồng phố vẫn sáng về đêm
  fest.update(nearCam, 22, 3.5);
  assert.equal(fest.meshes.skyLantern.count, 0);
  assert.equal(fest.meshes.kite.count, 0);
  assert.equal(fest.nightUniform.value, 1);

  // Khi camera bay ra xa quá 400 đơn vị: toàn bộ nhóm ẩn và không vẽ instance nào
  const farCam = { position: new THREE.Vector3(-550, 80, -550) };
  fest.update(farCam, 25, 21);
  assert.equal(fest.group.visible, false);
  for (const mesh of Object.values(fest.meshes)) {
    assert.equal(mesh.count, 0);
    assert.equal(mesh.visible, false);
  }
  assert.equal(RANGE, 400);
});
