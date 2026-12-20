import { sizeOf } from '../src/worldScale.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CellScatter } from '../src/scatter.js';
import { CAPS, CELL, LAND, Terraces, planTerraceCell, terraceModels } from '../src/terraces.js';
import { heightAt, masksAt, world } from '../src/world.js';

const warmMask = { forest: 0.12, desert: 0, red: 0.05, flat: 0.05, cold: 0.08, road: 0, river: 0 };
const village = { x: -95, z: 20, r: 10 };
const hillside = {
  heightAt: (x, z) => 16 - 0.18 * (x - 20) - 0.07 * (z - 20),
  masksAt: () => warmMask,
};

const ALL_TYPES = [
  'terraceBank', 'paddySurface', 'riceClump', 'planter', 'planterTorso',
  'buffalo', 'harrow', 'bambooPipe', 'waterJet', 'watchHut',
  'scarecrow', 'scarecrowCloth', 'egretStanding', 'egretFlying',
];

const of = (items, type) => items.filter((p) => p.type === type);
const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const close = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) <= eps, `${a} khác ${b} (eps=${eps})`);
const at = (x, y, z, matrix) => new THREE.Vector3(x, y, z).applyMatrix4(matrix);
const pose = (p) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(p.x, p.y, p.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx || 0, p.yaw || 0, p.rz || 0)),
    new THREE.Vector3(p.s ?? 1, (p.s ?? 1) * (p.sy ?? 1), p.s ?? 1),
  );

// Tìm một seed mẫu trúng xác suất 1/6 ở ô (0, 0)
const SAMPLE_SEED = (() => {
  for (let s = 1; s < 200; s++) {
    if (planTerraceCell(0, 0, { seed: s, clearings: [village], land: hillside }).length) return s;
  }
  throw new Error('Không tìm thấy seed mẫu cho ô (0, 0)');
})();

const OTHER_SEED = (() => {
  for (let s = SAMPLE_SEED + 1; s < 400; s++) {
    if (planTerraceCell(0, 0, { seed: s, clearings: [village], land: hillside }).length) return s;
  }
  throw new Error('Không tìm thấy seed mẫu thứ hai cho ô (0, 0)');
})();

const sample = (land = hillside, ctx = {}) =>
  planTerraceCell(0, 0, { seed: SAMPLE_SEED, clearings: [village], land, ...ctx });

test('tất định theo seed, thưa khoảng 1/6 ô phù hợp, đủ 4-8 bậc, 2-4 người cấy và 3 mùa', () => {
  assert.equal(LAND.heightAt, heightAt);
  assert.equal(LAND.masksAt, masksAt);

  const a = sample();
  const b = sample(hillside, { seed: OTHER_SEED });
  assert.ok(a.length > 0 && b.length > 0);
  assert.notDeepEqual(a, b);

  // Ghé các ô khác rồi gọi lại vẫn ra y hệt
  planTerraceCell(-3, 5, { seed: SAMPLE_SEED, clearings: [{ x: -220, z: 220, r: 9 }], land: hillside });
  assert.deepEqual(sample(), a);

  const stepCounts = new Set();
  const planterCounts = new Set();
  const paddyColors = new Set();
  let populated = 0;
  const totalCells = 24 * 20;

  for (let cx = -12; cx < 12; cx++) {
    for (let cz = -10; cz < 10; cz++) {
      const ox = cx * CELL, oz = cz * CELL;
      const localClearing = { x: ox - 95, z: oz + 20, r: 10 };
      const localLand = {
        heightAt: (x, z) => hillside.heightAt(x - ox, z - oz),
        masksAt: () => warmMask,
      };
      const items = planTerraceCell(cx, cz, { seed: 19, clearings: [localClearing], land: localLand });
      if (!items.length) continue;
      populated++;

      const paddies = of(items, 'paddySurface');
      stepCounts.add(paddies.length);
      planterCounts.add(of(items, 'planter').length);
      const clusterSeasons = new Set(paddies.map((p) => p.color));
      assert.equal(clusterSeasons.size, 1, 'mỗi cụm ruộng chỉ có một mùa thống nhất');
      paddyColors.add(paddies[0].color);

      for (const p of items) {
        assert.equal(Math.floor(p.x / CELL), cx);
        assert.equal(Math.floor(p.z / CELL), cz);
        const d = dist2D(p, localClearing);
        assert.ok(d >= 60 && d <= 200, `khoảng cách tới làng ${d} ngoài [60, 200]`);
      }
    }
  }

  const rate = populated / totalCells;
  assert.ok(rate > 0.12 && rate < 0.21, `tỉ lệ ô có ruộng bậc thang ${rate} phải xấp xỉ 1/6`);
  assert.deepEqual(stepCounts, new Set([4, 5, 6, 7, 8]));
  assert.deepEqual(planterCounts, new Set([2, 3, 4]));
  assert.equal(paddyColors.size, 3);
});

test('bậc ruộng là dải cong nối tiếp theo đường đồng mức và giảm độ cao dần theo dốc', () => {
  const slopes = [
    [0.18, 0],
    [-0.04, 0.22],
    [0.13, -0.14],
  ];
  const geos = terraceModels();

  // Kiểm tra hình học mặt ruộng là dải cong thực sự (giữa vồng ra so với hai đầu)
  const paddyPos = geos.paddySurface.getAttribute('position');
  let zCenter = -Infinity, zEnd = -Infinity;
  for (let i = 0; i < paddyPos.count; i++) {
    const x = paddyPos.getX(i), y = paddyPos.getY(i), z = paddyPos.getZ(i);
    assert.ok(y >= -0.001 && y <= 0.01);
    if (Math.abs(x) < 0.35) zCenter = Math.max(zCenter, z);
    if (Math.abs(Math.abs(x) - 4.2) < 0.35) zEnd = Math.max(zEnd, z);
  }
  assert.ok(zCenter - zEnd > 0.4, `dải ruộng phải uốn cong rõ rệt (${zCenter - zEnd})`);

  for (const [gx, gz] of slopes) {
    const plane = {
      heightAt: (x, z) => 18 + gx * (x - 20) + gz * (z - 20),
      masksAt: () => warmMask,
    };
    const items = sample(plane);
    assert.ok(items.length > 0);
    const banks = of(items, 'terraceBank');
    const paddies = of(items, 'paddySurface');
    assert.ok(banks.length >= 4 && banks.length <= 8);
    assert.equal(banks.length, paddies.length);

    const grade = Math.hypot(gx, gz);
    const downX = -gx / grade, downZ = -gz / grade;

    for (let i = 0; i < paddies.length; i++) {
      const pad = paddies[i], bank = banks[i];
      close(pad.x, bank.x);
      close(pad.y, bank.y);
      close(pad.z, bank.z);
      // Hướng bậc ruộng quay xuống dốc (-gx, -gz)
      close(Math.sin(pad.yaw), downX, 1e-3);
      close(Math.cos(pad.yaw), downZ, 1e-3);

      const hGround = plane.heightAt(pad.x, pad.z);
      // Mặt ruộng cao hơn địa hình bên dưới vừa đủ (không chìm), bờ đất cắm xuống dưới chân dốc (không nổi)
      assert.ok(pad.y > hGround && pad.y < hGround + 0.55);
      const bankMatrix = pose(bank);
      const bankPos = geos.terraceBank.getAttribute('position');
      let minClearance = Infinity;
      for (let k = 0; k < bankPos.count; k++) {
        const v = new THREE.Vector3().fromBufferAttribute(bankPos, k).applyMatrix4(bankMatrix);
        if (bankPos.getY(k) < -0.95) {
          minClearance = Math.min(minClearance, v.y - plane.heightAt(v.x, v.z));
        }
      }
      assert.ok(minClearance <= 0, `chân bờ đất không được nổi lơ lửng (${minClearance})`);

      if (i > 0) {
        const prev = paddies[i - 1];
        assert.ok(pad.y < prev.y - 0.15, `bậc ${i} phải thấp hơn bậc ${i - 1}`);
        assert.ok(plane.heightAt(pad.x, pad.z) < plane.heightAt(prev.x, prev.z) - 0.15);
        const alongDown = (pad.x - prev.x) * downX + (pad.z - prev.z) * downZ;
        assert.ok(alongDown > 1.5 && alongDown < 2.2, 'các bậc nối tiếp nhau theo chiều xuống dốc');
      }
    }
  }

  // Kiểm tra trên đồi nón cong: các bậc ruộng tự xoay theo đường đồng mức cong
  const coneHill = {
    heightAt: (x, z) => 24 - 0.19 * Math.hypot(x + 25, z - 10),
    masksAt: () => warmMask,
  };
  const coneItems = sample(coneHill);
  assert.ok(coneItems.length > 0);
  const conePaddies = of(coneItems, 'paddySurface');
  for (let i = 1; i < conePaddies.length; i++) {
    assert.ok(conePaddies[i].y < conePaddies[i - 1].y);
  }
});

test('không đặt trên nước, sông, rừng rậm, sa mạc, đường, đất bằng, vách dốc, vùng lạnh hay ngoài tầm làng', () => {
  assert.ok(sample().length > 0);

  // Loại theo mask sinh cảnh / hạ tầng
  for (const badMask of [
    { river: 0.7 },
    { forest: 0.75 },
    { desert: 0.65 },
    { road: 0.6 },
    { cold: 0.7 },
    { flat: 0.85 },
  ]) {
    assert.deepEqual(
      sample({ ...hillside, masksAt: () => ({ ...warmMask, ...badMask }) }),
      [],
      JSON.stringify(badMask),
    );
  }

  // Loại nước / ngập trũng và núi tuyết quá cao
  for (const offset of [-18, -16, 42]) {
    assert.deepEqual(
      sample({ ...hillside, heightAt: (x, z) => hillside.heightAt(x, z) + offset }),
      [],
      `offset=${offset}`,
    );
  }
  for (const h of [-3, 0, 0.2]) {
    assert.deepEqual(sample({ ...hillside, heightAt: () => h }), []);
  }

  // Loại đất bằng phẳng và vách quá dốc
  for (const [gx, gz] of [[0, 0], [0.03, 0.02], [0.42, 0.20], [0, -0.75]]) {
    assert.deepEqual(
      sample({ ...hillside, heightAt: (x, z) => 14 + gx * (x - 20) + gz * (z - 20) }),
      [],
      `slope=${gx},${gz}`,
    );
  }

  // Khoảng cách từ ctx.clearings phải trong [60, 200] và tránh thành phố (ctx.sites)
  assert.deepEqual(sample(hillside, { clearings: [] }), []);
  assert.deepEqual(sample(hillside, { clearings: [{ x: 20, z: 20, r: 8 }] }), []);
  assert.deepEqual(sample(hillside, { clearings: [{ x: -20, z: 20, r: 8 }] }), []); // d = 40 < 60
  assert.deepEqual(sample(hillside, { clearings: [{ x: -210, z: 20, r: 8 }] }), []); // d = 230 > 200
  assert.deepEqual(
    sample(hillside, { sites: [{ wx: 20, wz: 20, radius: 22 }] }),
    [],
  );

  // Dải sông hẹp cắt qua một bậc ruộng thì bỏ vị trí đó hoặc toàn cụm không đè lên sông
  const pad = of(sample(), 'paddySurface').at(-1);
  const riverCut = {
    ...hillside,
    masksAt: (x, z) => (Math.hypot(x - pad.x, z - pad.z) < 0.8 ? { ...warmMask, river: 1 } : warmMask),
  };
  const rerouted = sample(riverCut);
  for (const p of rerouted) {
    assert.ok(riverCut.masksAt(p.x, p.z).river < 0.12);
  }
});

test('một ô mẫu có đủ mọi loại chi tiết, người cấy và trâu đứng đúng trên mặt ruộng, không đè nhau', () => {
  const items = sample();
  const geos = terraceModels();

  assert.deepEqual(new Set(items.map((p) => p.type)), new Set(ALL_TYPES));
  assert.deepEqual(Object.keys(geos).sort(), [...ALL_TYPES].sort());
  assert.deepEqual(Object.keys(CAPS).sort(), [...ALL_TYPES].sort());

  for (const type of ALL_TYPES) {
    const list = of(items, type);
    assert.ok(list.length > 0 && list.length <= CAPS[type], type);
    const g = geos[type];
    g.computeBoundingSphere();
    g.computeBoundingBox();
    assert.ok(Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius > 0, type);
    const vCount = g.getAttribute('position').count;
    assert.ok(vCount >= 6, type);
    for (const attr of ['normal', 'color', 'fx']) {
      assert.equal(g.getAttribute(attr).count, vCount, `${type}.${attr}`);
    }
  }

  const paddies = of(items, 'paddySurface');
  const planters = of(items, 'planter');
  const torsos = of(items, 'planterTorso');
  const buffaloes = of(items, 'buffalo');
  const harrows = of(items, 'harrow');
  const huts = of(items, 'watchHut');
  const scarecrows = of(items, 'scarecrow');
  const cloths = of(items, 'scarecrowCloth');
  const pipes = of(items, 'bambooPipe');
  const jets = of(items, 'waterJet');
  const standingEgrets = of(items, 'egretStanding');
  const flyingEgrets = of(items, 'egretFlying');
  const rice = of(items, 'riceClump');

  assert.ok(planters.length >= 2 && planters.length <= 4);
  assert.equal(planters.length, torsos.length);
  assert.equal(buffaloes.length, 1);
  assert.equal(harrows.length, 1);
  assert.equal(huts.length, 1);
  assert.equal(scarecrows.length, 1);
  assert.equal(cloths.length, 1);
  assert.equal(pipes.length, paddies.length - 1);
  assert.equal(jets.length, paddies.length - 1);
  assert.ok(rice.length >= 24);

  // Chòi canh đặt trên bậc cao nhất
  close(huts[0].y, paddies[0].y);
  assert.ok(dist2D(huts[0], paddies[0]) < 4.5);

  // Người cấy, trâu, bừa, lúa, bù nhìn, chòi canh và cò đứng đều chạm đúng mặt ruộng của bậc đó (không nổi, không chìm)
  const standingTypes = ['planter', 'buffalo', 'harrow', 'watchHut', 'scarecrow', 'egretStanding', 'riceClump'];
  for (const type of standingTypes) {
    const minLocalY = geos[type].boundingBox.min.y;
    close(minLocalY, 0, 0.015);
    for (const p of of(items, type)) {
      const matchingStep = paddies.find((pad) => Math.abs(pad.y - p.y) < 1e-4 && dist2D(pad, p) < 4.6);
      assert.ok(matchingStep, `${type} phải đứng trên mặt một bậc ruộng`);
      const m = pose(p);
      const pos = geos[type].getAttribute('position');
      let bottom = Infinity;
      for (let i = 0; i < pos.count; i++) {
        bottom = Math.min(bottom, new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m).y);
      }
      close(bottom, matchingStep.y, 0.015);
    }
  }

  // Khớp thân người cấy gắn đúng hông chân; dải vải gắn đúng tay bù nhìn
  planters.forEach((leg, i) => {
    const hip = at(0, 0.42, 0, pose(leg));
    close(hip.distanceTo(new THREE.Vector3(torsos[i].x, torsos[i].y, torsos[i].z)), 0);
  });
  const armTip = at(0.52, 1.04, 0, pose(scarecrows[0]));
  close(armTip.distanceTo(new THREE.Vector3(cloths[0].x, cloths[0].y, cloths[0].z)), 0);

  // Tia nước nối đúng từ miệng ống tre bậc trên xuống mặt nước bậc dưới
  pipes.forEach((pipe, i) => {
    close(pipe.y, paddies[i].y);
    const mouth = at(0, -0.10 * sizeOf('bambooPipe'), 0.44 * sizeOf('bambooPipe'), pose(pipe));
    const jet = jets[i];
    close(jet.y, paddies[i + 1].y);
    close(jet.x, mouth.x);
    close(jet.z, mouth.z);
    const jetTop = at(0, 1.0, 0, pose(jet));
    close(jetTop.y, mouth.y, 0.02);
  });

  // Cò bay ở trên không cao hơn bậc cao nhất
  for (const bird of flyingEgrets) {
    assert.ok(bird.y > paddies[0].y + 2.0);
  }

  // Kiểm tra không đè nhau và chạm đúng mặt ruộng trên nhiều seed (đủ mọi tổ hợp 4-8 bậc và 2-4 người cấy)
  let checkedSeeds = 0;
  for (let s = 1; s < 160 && checkedSeeds < 16; s++) {
    const cluster = planTerraceCell(0, 0, { seed: s, clearings: [village], land: hillside });
    if (!cluster.length) continue;
    checkedSeeds++;
    const pads = of(cluster, 'paddySurface');
    for (const type of standingTypes) {
      for (const p of of(cluster, type)) {
        assert.ok(pads.some((pad) => Math.abs(pad.y - p.y) < 1e-4 && dist2D(pad, p) < 4.6));
      }
    }
    const props = [
      ...of(cluster, 'watchHut').map((p) => ({ ...p, r: 0.9 })),
      ...of(cluster, 'buffalo').map((p) => ({ ...p, r: 0.42 })),
      ...of(cluster, 'harrow').map((p) => ({ ...p, r: 0.35 })),
      ...of(cluster, 'scarecrow').map((p) => ({ ...p, r: 0.45 })),
      ...of(cluster, 'planter').map((p) => ({ ...p, r: 0.35 })),
      ...of(cluster, 'egretStanding').map((p) => ({ ...p, r: 0.25 })),
      ...of(cluster, 'riceClump').map((p) => ({ ...p, r: 0.16 })),
    ];
    for (let i = 0; i < props.length; i++) {
      for (let j = i + 1; j < props.length; j++) {
        const a = props[i], b = props[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        assert.ok(d >= a.r * sizeOf(a.type) + b.r * sizeOf(b.type) - 0.05, `seed=${s}: ${a.type} đè lên ${b.type} (d=${d})`);
      }
    }
  }
  assert.equal(checkedSeeds, 16);
});

test('Terraces.update anim theo time: lúa đung đưa, người cấy cúi lệch pha, trâu kéo bừa qua lại, tia nước, vải bay và cò lượn', (t) => {
  const saved = { ...world };
  t.after(() => {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  });

  const W = 64, size = 512;
  const heights = new Float32Array(W * W);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const x = ((i + 0.5) / W - 0.5) * size;
      const z = ((j + 0.5) / W - 0.5) * size;
      heights[j * W + i] = Math.max(2, 22 - 0.17 * (x - 20));
    }
  }
  Object.assign(world, {
    W,
    H: W,
    sizeX: size,
    sizeZ: size,
    heights,
    mask0: new Uint8Array(W * W * 4),
    mask1: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
  });

  // Chỉ bật một ô (0, 0) hợp lệ để kiểm tra chính xác từng chuyển động của cụm mẫu
  const singleCellLand = {
    heightAt: hillside.heightAt,
    masksAt: (x, z) => (x >= 0 && x < CELL && z >= 0 && z < CELL ? warmMask : { ...warmMask, forest: 1 }),
  };
  const layer = new Terraces({ seed: SAMPLE_SEED, clearings: [village], land: singleCellLand });
  assert.ok(layer instanceof CellScatter);

  const camera = { position: new THREE.Vector3(20, 22, 20) };
  const flush = (time) => {
    layer.update(camera, time);
    for (let i = 0; layer.queue.length && i < 120; i++) layer.update(camera, time);
    assert.equal(layer.queue.length, 0);
  };
  const matAt = (type, i = 0) => {
    const m = new THREE.Matrix4();
    layer.meshes[type].getMatrixAt(i, m);
    return m;
  };

  flush(0);
  for (const type of ALL_TYPES) {
    const mesh = layer.meshes[type];
    assert.ok(mesh?.isInstancedMesh && mesh.count > 0 && mesh.count <= CAPS[type], type);
    assert.equal(mesh.instanceMatrix.count, CAPS[type]);
  }

  const staticHut0 = matAt('watchHut');
  const staticPad0 = matAt('paddySurface', 0);
  const staticPad1 = matAt('paddySurface', 1);
  const plowLevel = staticPad1.elements[13];
  const leg0 = matAt('planter', 0);
  const hip0 = at(0, 0.42, 0, leg0);
  const sc0 = matAt('scarecrow', 0);
  const clothKnot = at(0.52, 1.04, 0, sc0);
  const riceBase0 = at(0, 0, 0, matAt('riceClump', 0));
  const jetBase0 = at(0, 0, 0, matAt('waterJet', 0));
  const jetTop0 = at(0, 1, 0, matAt('waterJet', 0));

  const riceTips = [];
  const hat0Y = [], hat1Y = [];
  const buffaloPositions = [];
  const jetWidths = [];
  const clothTips = [];
  const egretPositions = [];

  for (let step = 0; step < 80; step++) {
    const time = step * 0.25;
    layer.update(camera, time);

    // Gốc lúa đứng yên, ngọn lúa đung đưa nhẹ
    const riceM = matAt('riceClump', 0);
    close(at(0, 0, 0, riceM).distanceTo(riceBase0), 0);
    riceTips.push(at(0, 0.32, 0, riceM));

    // Người cấy giữ khớp hông cố định trên chân, đầu đội nón lá cúi lên xuống lệch pha
    const torso0 = matAt('planterTorso', 0);
    const torso1 = matAt('planterTorso', 1);
    close(at(0, 0, 0, torso0).distanceTo(hip0), 0);
    hat0Y.push(at(0, 0.45, 0.25, torso0).y);
    hat1Y.push(at(0, 0.45, 0.25, torso1).y);

    // Trâu và bừa đi qua lại trên bậc ruộng 1, giữ nguyên cao độ mặt ruộng và khoảng cách dây kéo
    const bufM = matAt('buffalo', 0);
    const harM = matAt('harrow', 0);
    const bufPos = at(0, 0, 0, bufM);
    const harPos = at(0, 0, 0, harM);
    assert.ok(bufPos.y >= plowLevel - 1e-4 && bufPos.y <= plowLevel + 0.025);
    close(harPos.y, plowLevel, 1e-4);
    close(Math.hypot(bufPos.x - harPos.x, bufPos.z - harPos.z), 0.92 * sizeOf('buffalo') * staticPad1.elements[5], 0.01);
    // Càng bừa luôn hướng thẳng về phía trâu phía trước
    const harNose = at(0, 0, 1, harM).sub(harPos).normalize();
    const toBuf = bufPos.clone().setY(harPos.y).sub(harPos).normalize();
    assert.ok(harNose.dot(toBuf) > 0.999);
    buffaloPositions.push(bufPos);

    // Tia nước co giãn dòng chảy nhưng vẫn nối miệng ống với mặt nước bậc dưới
    const jetM = matAt('waterJet', 0);
    close(at(0, 0, 0, jetM).distanceTo(jetBase0), 0);
    close(at(0, 1, 0, jetM).y, jetTop0.y, 1e-4);
    jetWidths.push(new THREE.Vector3().setFromMatrixScale(jetM).x);

    // Dải vải bù nhìn bay quanh nút buộc
    const clothM = matAt('scarecrowCloth', 0);
    close(at(0, 0, 0, clothM).distanceTo(clothKnot), 0);
    clothTips.push(at(0, -0.45, 0.18, clothM));

    // Cò bay lượn chậm trên không quanh ruộng
    egretPositions.push(at(0, 0, 0, matAt('egretFlying', 0)));
  }

  assert.ok(riceTips.some((p) => p.distanceTo(riceTips[0]) > 0.03 * sizeOf('riceClump')), 'lúa phải đung đưa theo time');
  assert.ok(Math.max(...hat0Y) - Math.min(...hat0Y) > 0.14, 'người cấy phải cúi lên xuống rõ rệt');
  const minIdx = (arr) => arr.indexOf(Math.min(...arr));
  assert.notEqual(minIdx(hat0Y), minIdx(hat1Y), 'hai người cấy phải cúi lên xuống lệch pha');

  const maxBuffaloSpan = Math.max(...buffaloPositions.map((p) => p.distanceTo(buffaloPositions[0])));
  assert.ok(maxBuffaloSpan > 1.8 && maxBuffaloSpan < 4.0, `trâu đi qua lại trên bậc ruộng (${maxBuffaloSpan})`);

  assert.ok(Math.max(...jetWidths) - Math.min(...jetWidths) > 0.25, 'tia nước phải anim dòng chảy');
  assert.ok(clothTips.some((p) => p.distanceTo(clothTips[0]) > 0.12), 'dải vải bù nhìn phải bay');
  assert.ok(
    Math.max(...egretPositions.map((p) => p.distanceTo(egretPositions[0]))) > 4.0,
    'cò trắng phải bay lượn quanh ruộng',
  );

  // Đồ tĩnh giữ nguyên ma trận
  assert.deepEqual(matAt('watchHut'), staticHut0);
  assert.deepEqual(matAt('paddySurface', 0), staticPad0);
  assert.deepEqual(matAt('planter', 0), leg0);

  // Bay ra xa tắt hiển thị, quay lại phục hồi tất định
  const snapshot = matAt('planterTorso', 0);
  camera.position.set(800, 22, 800);
  flush(0);
  assert.equal(layer.meshes.paddySurface.count, 0);
  camera.position.set(20, 22, 20);
  flush(79 * 0.25);
  assert.deepEqual(matAt('planterTorso', 0), snapshot);
  layer.update(camera);
  assert.ok(layer.meshes.paddySurface.count > 0);
});

test('chỉ dựng ruộng bậc thang ở làng có vai trò terraces', () => {
  assert.deepEqual(sample(hillside, { clearings: [{ ...village, roles: new Set(['farming']) }] }), []);
  assert.ok(sample(hillside, { clearings: [{ ...village, roles: new Set(['terraces']) }] }).length > 0);
});
