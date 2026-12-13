import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  NightSky,
  normalizeHour,
  nightFactor,
  deepNightFactor,
  auroraIntensity,
  shootingStarAt,
  scheduleShootingStars,
  MIN_METEOR_INTERVAL,
  MILKY_WAY_STAR_COUNT,
} from '../src/nightsky.js';

test('nightFactor và deepNightFactor: 0 vào buổi trưa, 1 vào nửa đêm, chuyển tiếp mượt lúc hoàng hôn và bình minh', () => {
  // Chuẩn hóa giờ âm hoặc vượt 24h
  assert.equal(normalizeHour(0), 0);
  assert.equal(normalizeHour(24), 0);
  assert.equal(normalizeHour(-4.5), 19.5);
  assert.equal(normalizeHour(36), 12);

  // Ban ngày (bao gồm chính trưa 12h) bằng 0 hoàn toàn
  for (const h of [6.5, 9, 12, 15, 17.9]) {
    assert.equal(nightFactor(h), 0, `nightFactor(${h}) phải bằng 0 ban ngày`);
    assert.equal(deepNightFactor(h), 0, `deepNightFactor(${h}) phải bằng 0 ban ngày`);
  }

  // Nửa đêm và khung đêm chính (19h30 - 5h) đạt 1
  for (const h of [19.5, 21, 23.5, 0, 2.5, 5.0, 24]) {
    assert.equal(nightFactor(h), 1, `nightFactor(${h}) phải bằng 1 ban đêm`);
  }
  assert.equal(deepNightFactor(0), 1);
  assert.equal(deepNightFactor(24), 1);
  assert.equal(deepNightFactor(22), 1);

  // Chuyển tiếp tăng đơn điệu và mượt lúc hoàng hôn (18h00 -> 19h30)
  let prevDusk = nightFactor(18.0);
  assert.equal(prevDusk, 0);
  for (let h = 18.05; h <= 19.5; h += 0.05) {
    const cur = nightFactor(h);
    assert.ok(cur >= prevDusk, `Hoàng hôn phải tăng đơn điệu tại ${h.toFixed(2)}h`);
    assert.ok(cur - prevDusk < 0.12, `Hoàng hôn chuyển tiếp quá gắt tại ${h.toFixed(2)}h`);
    prevDusk = cur;
  }
  assert.ok(nightFactor(18.75) > 0.3 && nightFactor(18.75) < 0.7);

  // Chuyển tiếp giảm đơn điệu và mượt lúc bình minh (5h00 -> 6h20)
  let prevDawn = nightFactor(5.0);
  assert.equal(prevDawn, 1);
  for (let h = 5.05; h <= 6.35; h += 0.05) {
    const cur = nightFactor(h);
    assert.ok(cur <= prevDawn, `Bình minh phải giảm đơn điệu tại ${h.toFixed(2)}h`);
    assert.ok(prevDawn - cur < 0.14, `Bình minh chuyển tiếp quá gắt tại ${h.toFixed(2)}h`);
    prevDawn = cur;
  }
  assert.equal(prevDawn, 0);

  // Dải Ngân Hà chỉ hiện khi trời thật tối (chạng vạng 18h45 chưa hiện Ngân Hà dù trời đêm đã bắt đầu lên)
  assert.ok(nightFactor(18.75) > 0.4);
  assert.equal(deepNightFactor(18.75), 0);
  assert.ok(nightFactor(5.5) > 0.4);
  assert.equal(deepNightFactor(5.5), 0);
});

test('auroraIntensity: tăng đơn điệu theo độ lạnh (cold), mạnh hơn khi ở cao, và tắt hẳn ban ngày', () => {
  const coldLevels = [0, 0.15, 0.35, 0.6, 0.85, 1.0];

  for (const altitude of [5, 60, 180]) {
    let prev = -1;
    for (const cold of coldLevels) {
      const val = auroraIntensity(cold, altitude, 0);
      assert.ok(val > prev, `Cường độ cực quang phải tăng theo cold=${cold} ở độ cao ${altitude} (${val} <= ${prev})`);
      assert.ok(val > 0 && val <= 1, `Cường độ ngoài đoạn (0, 1]: ${val}`);
      prev = val;
    }
  }

  // Ở cùng vùng ấm/trung bình, bay lên núi cao nhìn thấy cực quang rõ hơn dưới thấp
  assert.ok(auroraIntensity(0.2, 220, 23) > auroraIntensity(0.2, 5, 23));
  assert.equal(auroraIntensity({ cold: 0.7, altitude: 50, hour: 0 }), auroraIntensity(0.7, 50, 0));

  // Ban ngày phải bằng 0 dù ở vùng băng giá hay núi cao
  assert.equal(auroraIntensity(1.0, 500, 12), 0);
});

test('lịch sao băng: tất định theo time và không bao giờ vượt quá 1 sao băng mỗi 3 giây', () => {
  const runA = scheduleShootingStars(-120, 1200);
  const runB = scheduleShootingStars(-120, 1200);
  assert.deepEqual(runA, runB, 'Lịch sao băng phải hoàn toàn tất định');
  assert.ok(runA.length > 140, `Cần đủ sao băng trong 22 phút (nhận ${runA.length})`);

  for (let i = 0; i < runA.length; i++) {
    const cur = runA[i];
    assert.ok(cur.duration >= 0.4 && cur.duration <= 1.2, `Thời lượng sao băng bất thường: ${cur.duration}`);
    assert.ok(cur.startDir[1] > 0.1 && cur.endDir[1] > 0.1, 'Sao băng phải nằm phía trên đường chân trời');

    if (i > 0) {
      const prev = runA[i - 1];
      const startGap = cur.startTime - prev.startTime;
      const clearGap = cur.startTime - prev.endTime;
      assert.ok(
        startGap >= MIN_METEOR_INTERVAL,
        `Hai sao băng bắt đầu cách nhau ${startGap.toFixed(3)}s (< 3s) tại slot ${prev.slot} -> ${cur.slot}`,
      );
      assert.ok(
        clearGap >= MIN_METEOR_INTERVAL,
        `Sao băng mới xuất hiện khi sao băng cũ tắt chưa đầy 3s (${clearGap.toFixed(3)}s)`,
      );
    }

    // Kiểm tra cửa sổ trượt [T, T + 3.0] không bao giờ chứa quá 1 sao băng
    const windowEnd = cur.startTime + 3.0;
    const inWindow = runA.filter((e) => e.startTime >= cur.startTime && e.startTime <= windowEnd);
    assert.equal(inWindow.length, 1, `Có ${inWindow.length} sao băng trong cửa sổ 3 giây từ t=${cur.startTime}`);

    // Khớp tuyệt đối với shootingStarAt(time) tại giữa quỹ đạo và ngoài quỹ đạo
    const mid = cur.startTime + cur.duration * 0.5;
    const liveA = shootingStarAt(mid);
    const liveB = shootingStarAt(mid);
    assert.deepEqual(liveA, liveB);
    assert.ok(liveA && liveA.slot === cur.slot);
    assert.ok(liveA.alpha > 0);
    assert.equal(shootingStarAt(cur.endTime + 0.5), null);
  }
});

test('NightSky: cấu trúc 3D, shader additive không fog, đi theo camera và ẩn hoàn toàn ban ngày', () => {
  let mockCold = 0.1;
  const sky = new NightSky({
    masksAt: () => ({ cold: mockCold }),
  });

  assert.ok(sky.group instanceof THREE.Group);
  assert.equal(sky.group.visible, false);
  assert.ok(sky.aurora instanceof THREE.Mesh);
  assert.ok(sky.shootingStar instanceof THREE.Mesh);
  assert.ok(sky.milkyWay instanceof THREE.Points);
  assert.equal(sky.milkyWay.geometry.attributes.position.count, MILKY_WAY_STAR_COUNT);

  // Kiểm tra vật liệu ShaderMaterial additive, transparent, depthWrite=false, fog=false
  for (const obj of [sky.aurora, sky.shootingStar, sky.milkyWay]) {
    assert.ok(obj.material instanceof THREE.ShaderMaterial);
    assert.equal(obj.material.transparent, true);
    assert.equal(obj.material.depthWrite, false);
    assert.equal(obj.material.blending, THREE.AdditiveBlending);
    assert.equal(obj.material.fog, false);
  }

  // Kiểm tra cực quang hướng về phương Bắc (-Z) và nằm trên chân trời (y > 0)
  const auroraPos = sky.aurora.geometry.attributes.position;
  let sumZ = 0;
  for (let i = 0; i < auroraPos.count; i++) {
    sumZ += auroraPos.getZ(i);
    assert.ok(auroraPos.getY(i) > 0, 'Đỉnh rèm cực quang phải ở phía trên chân trời');
  }
  assert.ok(sumZ / auroraPos.count < -400, 'Cực quang phải nằm ở phương Bắc (-Z)');

  const cam = { position: new THREE.Vector3(240, 35, -680), far: 80000 };

  // Ban ngày (12h trưa): tắt hoàn toàn
  sky.update(cam, 10, 12);
  assert.equal(sky.group.visible, false);
  assert.equal(sky.aurora.visible, false);
  assert.equal(sky.milkyWay.visible, false);
  assert.equal(sky.shootingStar.visible, false);

  // Nửa đêm (0h): nhóm bật, bám đúng tọa độ camera, cực quang tăng khi vào vùng lạnh
  const [firstMeteor] = scheduleShootingStars(0, 30);
  const activeTime = firstMeteor.startTime + firstMeteor.duration * 0.45;

  mockCold = 0.05;
  sky.update(cam, activeTime, 0);
  assert.equal(sky.group.visible, true);
  assert.deepEqual(sky.group.position.toArray(), [240, 35, -680]);
  assert.equal(sky.aurora.visible, true);
  assert.equal(sky.milkyWay.visible, true);
  assert.equal(sky.shootingStar.visible, true);
  const warmIntensity = sky.aurora.material.uniforms.uIntensity.value;

  mockCold = 0.95;
  cam.position.set(-120, 90, -1900);
  sky.update(cam, activeTime + 2.0, 0); // lúc sao băng đã tắt
  assert.deepEqual(sky.group.position.toArray(), [-120, 90, -1900]);
  const coldIntensity = sky.aurora.material.uniforms.uIntensity.value;
  assert.ok(coldIntensity > warmIntensity, 'Cực quang trong cảnh phải mạnh hơn khi camera vào vùng lạnh/cao');
  assert.equal(sky.shootingStar.visible, false);

  // Khởi tạo mặc định không tham số (khi world chưa nạp trong môi trường Node) vẫn an toàn
  const defaultSky = new NightSky();
  defaultSky.update(cam, activeTime, 23);
  assert.equal(defaultSky.group.visible, true);
  defaultSky.update(cam, activeTime, 13);
  assert.equal(defaultSky.group.visible, false);
});
