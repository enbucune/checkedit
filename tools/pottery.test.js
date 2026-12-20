import { sizeOf } from '../src/worldScale.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAPS, CELL, LAND, Pottery, planPotteryCell, potteryModels } from '../src/pottery.js';
import { CellScatter } from '../src/scatter.js';
import { heightAt, masksAt, world } from '../src/world.js';

const baseMask = { forest: 0.10, desert: 0, red: 0.05, flat: 0.08, cold: 0.06, road: 0, river: 0 };
const village = { x: -75, z: 20, r: 10 };

// Sông chảy dọc phía tây ô (0, 0): bờ sông tại x = -2 (khoảng cách tới tâm ô x=20 là 22 ∈ [8, 40]),
// địa hình dốc nhẹ lên khỏi bờ sông (grade ≈ 0.136).
function riverMaskAt(x, bankX = -2) {
  const d = bankX - x; // d >= 0 là trong lòng sông, d < 0 là trên bờ khô
  const river = Math.max(0, Math.min(1, 0.45 + 0.25 * d));
  return { ...baseMask, river };
}

const riverside = {
  heightAt: (x, z) => 4.5 + 0.12 * (x + 2) + 0.065 * (z - 20),
  masksAt: (x) => riverMaskAt(x, -2),
};

const ALL_TYPES = [
  'kilnMouth', 'kilnChamber', 'kilnChimney', 'kilnSmoke',
  'dryingYard', 'potJar', 'potVat', 'potVase', 'potBasin',
  'bambooShed', 'potter', 'potterWheel', 'wheelPot', 'dryingShelf',
  'woodPile', 'clayMound', 'wheelbarrow', 'carrier',
];
const POT_TYPES = ['potJar', 'potVat', 'potVase', 'potBasin'];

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

// Tìm hai seed mẫu trúng xác suất 1/5 ở ô (0, 0)
const SAMPLE_SEED = (() => {
  for (let s = 1; s < 200; s++) {
    if (planPotteryCell(0, 0, { seed: s, clearings: [village], land: riverside }).length) return s;
  }
  throw new Error('Không tìm thấy seed mẫu cho ô (0, 0)');
})();

const OTHER_SEED = (() => {
  for (let s = SAMPLE_SEED + 1; s < 400; s++) {
    if (planPotteryCell(0, 0, { seed: s, clearings: [village], land: riverside }).length) return s;
  }
  throw new Error('Không tìm thấy seed mẫu thứ hai cho ô (0, 0)');
})();

const sample = (land = riverside, ctx = {}) =>
  planPotteryCell(0, 0, { seed: SAMPLE_SEED, clearings: [village], land, ...ctx });

test('tất định theo seed, thưa khoảng 1/5 ô phù hợp, cách làng 40-160, đủ 4-6 khoang lò và hàng chục đồ gốm', () => {
  assert.equal(LAND.heightAt, heightAt);
  assert.equal(LAND.masksAt, masksAt);

  const a = sample();
  const b = sample(riverside, { seed: OTHER_SEED });
  assert.ok(a.length > 0 && b.length > 0);
  assert.notDeepEqual(a, b);

  // Ghé ô khác rồi gọi lại vẫn ra kết quả y hệt (hỗ trợ cả ctx.land và tham số land thứ 4)
  planPotteryCell(-4, 7, { seed: SAMPLE_SEED, clearings: [{ x: -240, z: 260, r: 10 }] }, riverside);
  assert.deepEqual(planPotteryCell(0, 0), []);
  assert.deepEqual(sample(), a);

  const chamberCounts = new Set();
  const potCounts = new Set();
  let populated = 0;
  const totalCells = 24 * 20;

  for (let cx = -12; cx < 12; cx++) {
    for (let cz = -10; cz < 10; cz++) {
      const ox = cx * CELL, oz = cz * CELL;
      const localClearing = { x: ox - 75, z: oz + 20, r: 10 };
      const localLand = {
        heightAt: (x, z) => riverside.heightAt(x - ox, z - oz),
        masksAt: (x) => riverside.masksAt(x - ox),
      };
      const items = planPotteryCell(cx, cz, { seed: 23, clearings: [localClearing], land: localLand });
      if (!items.length) continue;
      populated++;

      chamberCounts.add(of(items, 'kilnChamber').length);
      const yardPots = items.filter((p) => POT_TYPES.includes(p.type));
      potCounts.add(yardPots.length);
      assert.ok(yardPots.length >= 24, `sân phơi phải có hàng chục chum vại bình chậu (${yardPots.length})`);

      for (const p of items) {
        assert.equal(Math.floor(p.x / CELL), cx);
        assert.equal(Math.floor(p.z / CELL), cz);
        const dVillage = dist2D(p, localClearing);
        assert.ok(dVillage >= 40 && dVillage <= 160, `khoảng cách tới làng ${dVillage} ngoài [40, 160]`);
        // Bờ sông local tại x - ox = -2 => khoảng cách tới bờ sông là (p.x - ox) - (-2)
        const dBank = p.x - ox + 2;
        assert.ok(dBank >= 8 && dBank <= 40, `khoảng cách tới bờ sông ${dBank} ngoài [8, 40]`);
      }
    }
  }

  const rate = populated / totalCells;
  assert.ok(rate > 0.15 && rate < 0.25, `tỉ lệ ô có xưởng gốm ${rate} phải xấp xỉ 1/5`);
  assert.deepEqual(chamberCounts, new Set([4, 5, 6]));
  assert.deepEqual(potCounts, new Set([24, 28, 32]));
});

test('gần sông (8-40 đơn vị từ bờ sông) nhưng không trên nước, tránh đường, rừng rậm, sa mạc, vùng lạnh, đất bằng và vách dốc', () => {
  assert.ok(sample().length > 0);

  // Không có sông hoặc bờ sông quá xa (> 40 đơn vị từ mọi điểm trong ô [0, 40])
  assert.deepEqual(sample({ ...riverside, masksAt: () => baseMask }), []);
  assert.deepEqual(sample({ ...riverside, masksAt: (x) => riverMaskAt(x, -44) }), []);

  // Quá sát sông (< 8 đơn vị từ bờ sông tới khắp ô: hai nhánh sông kẹp ở x <= 14 và x >= 26)
  const pinchedByRiver = {
    ...riverside,
    masksAt: (x) => ({
      ...baseMask,
      river: x <= 14 || x >= 26 ? 0.85 : 0,
    }),
  };
  assert.deepEqual(sample(pinchedByRiver), []);

  // Khi bờ sông cắt qua x = 8 trong ô (0, 0), xưởng tự dời sang phần đất khô x ∈ [16, 40] cách bờ >= 8
  const riverInCell = {
    heightAt: (x, z) => (x < 8 ? -0.4 : 2.2 + 0.11 * (x - 8) + 0.05 * (z - 20)),
    masksAt: (x) => riverMaskAt(x, 8),
  };
  const shifted = sample(riverInCell);
  assert.ok(shifted.length > 0);
  for (const p of shifted) {
    const dBank = p.x - 8;
    assert.ok(dBank >= 8 && dBank <= 40, `vật tại x=${p.x} cách bờ ${dBank}`);
    assert.ok(riverInCell.heightAt(p.x, p.z) > 0.45);
    assert.ok(riverInCell.masksAt(p.x).river < 0.14);
  }

  // Không đặt trên mặt nước (h <= 0 hoặc ngập trũng) hay núi quá cao
  for (const h of [-2, 0, 0.25]) {
    assert.deepEqual(sample({ ...riverside, heightAt: () => h }), []);
  }
  for (const offset of [-10, 48]) {
    assert.deepEqual(
      sample({ ...riverside, heightAt: (x, z) => riverside.heightAt(x, z) + offset }),
      [],
      `offset=${offset}`,
    );
  }

  // Không đặt trên đường, rừng rậm, sa mạc, vùng lạnh hay lòng sông
  for (const badMask of [
    { road: 0.65 },
    { forest: 0.75 },
    { desert: 0.60 },
    { cold: 0.70 },
    { river: 0.80 },
  ]) {
    assert.deepEqual(
      sample({
        ...riverside,
        masksAt: (x) => (x <= -2 ? { ...baseMask, river: 0.9 } : { ...baseMask, ...badMask }),
      }),
      [],
      JSON.stringify(badMask),
    );
  }

  // Không đặt trên đồng hoàn toàn phẳng (lò rồng cần sườn dốc nhẹ) hoặc vách dốc đứng
  for (const [gx, gz] of [[0, 0], [0.015, 0.01], [0.38, 0.22], [0, -0.65]]) {
    assert.deepEqual(
      sample({ ...riverside, heightAt: (x, z) => 8 + gx * (x - 20) + gz * (z - 20) }),
      [],
      `slope=${gx},${gz}`,
    );
  }

  // Kiểm tra khoảng cách làng [40, 160], ruộng làng (inField) và thành phố (ctx.sites)
  assert.deepEqual(sample(riverside, { clearings: [] }), []);
  assert.deepEqual(sample(riverside, { clearings: [{ x: 20, z: 20, r: 10 }] }), []);
  assert.deepEqual(sample(riverside, { clearings: [{ x: -10, z: 20, r: 9 }] }), []); // d ~ 30 < 40
  assert.deepEqual(sample(riverside, { clearings: [{ x: -165, z: 20, r: 9 }] }), []); // d ~ 185 > 160
  assert.deepEqual(sample(riverside, { sites: [{ wx: 20, wz: 20, radius: 22 }] }), []);

  // Nhánh lạch nước nhỏ đâm vào vị trí một khoang lò thì xưởng tự né hoặc bỏ, không bao giờ đè lên nước
  const chLast = of(sample(), 'kilnChamber').at(-1);
  const creekCut = {
    ...riverside,
    heightAt: (x, z) => (Math.hypot(x - chLast.x, z - chLast.z) < 0.9 ? -0.3 : riverside.heightAt(x, z)),
  };
  const rerouted = sample(creekCut);
  for (const p of rerouted) {
    assert.ok(creekCut.heightAt(p.x, p.z) > 0.45);
  }
});

test('lò rồng bậc thang leo dọc sườn dốc nhẹ: mỗi khoang cao hơn khoang trước theo đúng heightAt, cửa lò rực cam, cuối lò có ống khói', () => {
  const geos = potteryModels();

  // Kiểm tra cửa lò có phần họng lửa màu cam phát sáng (glow > 0.4)
  const mouthCol = geos.kilnMouth.getAttribute('color');
  const mouthFx = geos.kilnMouth.getAttribute('fx');
  let glowingOrangeVertices = 0;
  for (let i = 0; i < mouthFx.count; i++) {
    const glow = mouthFx.getX(i);
    if (glow > 0.4 && mouthCol.getX(i) > 0.9 && mouthCol.getY(i) > 0.3) glowingOrangeVertices++;
  }
  assert.ok(glowingOrangeVertices >= 12, 'cửa lò phải có họng lửa rực cam phát sáng nhẹ');

  const slopes = [
    [0.12, 0.04],
    [-0.06, 0.15],
    [0.09, -0.11],
  ];

  for (const [gx, gz] of slopes) {
    const plane = {
      heightAt: (x, z) => 9 + gx * (x - 20) + gz * (z - 20),
      masksAt: riverside.masksAt,
    };
    const items = sample(plane);
    assert.ok(items.length > 0, `slope=${gx},${gz}`);

    const mouth = of(items, 'kilnMouth')[0];
    const chambers = of(items, 'kilnChamber');
    const chimney = of(items, 'kilnChimney')[0];
    const smokes = of(items, 'kilnSmoke');

    assert.ok(chambers.length >= 4 && chambers.length <= 6);
    assert.equal(smokes.length, 4);

    const grade = Math.hypot(gx, gz);
    const upX = gx / grade, upZ = gz / grade;

    const chain = [mouth, ...chambers, chimney];
    for (let i = 0; i < chain.length; i++) {
      const cur = chain[i];
      close(cur.y, plane.heightAt(cur.x, cur.z), 1e-6);
      if (i > 0) {
        const prev = chain[i - 1];
        assert.ok(
          cur.y > prev.y + 0.04,
          `hạng mục lò ${i} (${cur.type}, y=${cur.y}) phải cao hơn ${i - 1} (${prev.type}, y=${prev.y})`,
        );
        close(cur.y - prev.y, plane.heightAt(cur.x, cur.z) - plane.heightAt(prev.x, prev.z), 1e-6);
        const stepUp = (cur.x - prev.x) * upX + (cur.z - prev.z) * upZ;
        assert.ok(stepUp > 0.75 * sizeOf('kilnChamber') && stepUp < 1.10 * sizeOf('kilnChamber'), `khoảng nối tiếp lên dốc ${stepUp}`);
      }
    }

    // Khói đặt đúng miệng ống khói gạch cuối lò (y cục bộ = 1.96)
    const flueTop = at(0, 1.96 * sizeOf('kilnChimney'), 0, pose(chimney));
    for (const sm of smokes) {
      close(flueTop.distanceTo(new THREE.Vector3(sm.x, sm.y, sm.z)), 0, 1e-4);
    }
  }

  // Kiểm tra trên sườn đồi cong hình nón: các khoang lò vẫn cao dần nghiêm ngặt theo heightAt
  const curvedHill = {
    heightAt: (x, z) => 18 - 0.14 * Math.hypot(x - 55, z - 25),
    masksAt: riverside.masksAt,
  };
  const curvedItems = sample(curvedHill);
  assert.ok(curvedItems.length > 0);
  const curvedChambers = of(curvedItems, 'kilnChamber');
  for (let i = 1; i < curvedChambers.length; i++) {
    assert.ok(curvedChambers[i].y > curvedChambers[i - 1].y);
    close(curvedChambers[i].y, curvedHill.heightAt(curvedChambers[i].x, curvedChambers[i].z), 1e-6);
  }
});

test('một ô mẫu có đủ 18 loại chi tiết, gốm 4 dáng 3 màu men nhiều cỡ, mọi vật chạm đúng mặt đất không nổi không chìm, không đè nhau', () => {
  const items = sample();
  const geos = potteryModels();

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
    assert.ok(vCount >= 12, type);
    for (const attr of ['normal', 'color', 'fx']) {
      assert.equal(g.getAttribute(attr).count, vCount, `${type}.${attr}`);
    }
  }

  // Sân phơi có đủ 4 dáng gốm (chum, vại, bình, chậu), 3 màu men (nâu đất, xanh ngọc, lam trắng) và nhiều cỡ
  const yard = of(items, 'dryingYard')[0];
  const yardPots = items.filter((p) => POT_TYPES.includes(p.type));
  assert.ok(yardPots.length >= 24);
  for (const pt of POT_TYPES) {
    assert.ok(of(items, pt).length >= 6, `${pt} phải có mặt thành hàng`);
  }
  assert.equal(new Set(yardPots.map((p) => p.color)).size, 3, 'đủ 3 dòng màu nâu đất, men xanh ngọc, men lam trắng');
  assert.ok(new Set(yardPots.map((p) => p.s.toFixed(3))).size >= 8, 'gốm trên sân phơi có nhiều cỡ khác nhau');
  for (const pot of yardPots) {
    assert.ok(dist2D(pot, yard) < 2.2, 'gốm xếp gọn trên nền sân phơi đất nện');
  }

  // Lán tre mái rạ che thợ gốm ngồi bên bàn xoay, chiếc bình đặt đúng đỉnh mặt bàn xoay (y = 0.50)
  const shed = of(items, 'bambooShed')[0];
  const potter = of(items, 'potter')[0];
  const wheel = of(items, 'potterWheel')[0];
  const wheelPot = of(items, 'wheelPot')[0];
  assert.ok(dist2D(potter, shed) < 0.9 && dist2D(wheel, shed) < 0.9, 'thợ và bàn xoay nằm dưới mái lán tre');
  close(dist2D(potter, wheel), 0.48 * sizeOf('potter'), 0.03);
  const wheelTopPos = at(0, 0.50 * sizeOf('potterWheel'), 0, pose(wheel));
  close(wheelTopPos.distanceTo(new THREE.Vector3(wheelPot.x, wheelPot.y, wheelPot.z)), 0, 1e-4);

  // Bánh trước và hai chân sau của xe cút kít, cùng 4 chân cột lán tre đều chạm đúng mặt dốc
  const wbM = pose(of(items, 'wheelbarrow')[0]);
  for (const [lx, lz] of [[0, 0.44], [-0.22, -0.32], [0.22, -0.32]]) {
    const pt = at(lx, 0, lz, wbM);
    close(pt.y, riverside.heightAt(pt.x, pt.z), 1e-4);
  }
  const shedM = pose(shed);
  for (const [lx, lz] of [[-1.05, -0.78], [1.05, -0.78], [-1.05, 0.78], [1.05, 0.78]]) {
    const pt = at(lx, 0, lz, shedM);
    close(pt.y, riverside.heightAt(pt.x, pt.z), 1e-4);
  }

  // Kiểm tra chạm đúng độ cao địa hình (không nổi, không chìm) và không đè nhau trên 12 seed khác nhau
  const groundTypes = ALL_TYPES.filter((t) => t !== 'kilnSmoke' && t !== 'wheelPot');
  for (const type of groundTypes) {
    close(geos[type].boundingBox.min.y, 0, 1e-3);
  }

  const solidRadii = {
    kilnMouth: 0.36,
    kilnChamber: 0.46,
    kilnChimney: 0.36,
    potJar: 0.15,
    potVat: 0.14,
    potVase: 0.12,
    potBasin: 0.16,
    potter: 0.20,
    potterWheel: 0.22,
    dryingShelf: 0.55,
    woodPile: 0.52,
    clayMound: 0.52,
    wheelbarrow: 0.48,
    carrier: 0.52,
  };

  let checkedSeeds = 0;
  for (let s = 1; s < 160 && checkedSeeds < 12; s++) {
    const cluster = planPotteryCell(0, 0, { seed: s, clearings: [village], land: riverside });
    if (!cluster.length) continue;
    checkedSeeds++;

    for (const p of cluster) {
      if (p.type === 'kilnSmoke' || p.type === 'wheelPot') continue;
      close(p.y, riverside.heightAt(p.x, p.z), 1e-6);
      const m = pose(p);
      const pos = geos[p.type].getAttribute('position');
      let minClearance = Infinity;
      for (let i = 0; i < pos.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m);
        minClearance = Math.min(minClearance, v.y - riverside.heightAt(v.x, v.z));
      }
      close(minClearance, 0, 0.015);
    }

    // Kiểm tra mọi vật thể rắn không đè lên nhau (kể cả 4 cột góc của lán tre)
    const colliders = [];
    for (const p of cluster) {
      if (solidRadii[p.type]) {
        colliders.push({ label: p.type, x: p.x, z: p.z, r: solidRadii[p.type] * (p.s ?? 1) * sizeOf(p.type) });
      } else if (p.type === 'bambooShed') {
        const sm = pose(p).scale(new THREE.Vector3().setScalar(sizeOf(p.type)));
        for (const sx of [-1.05, 1.05]) {
          for (const sz of [-0.78, 0.78]) {
            const post = at(sx, 0, sz, sm);
            colliders.push({ label: 'shedPost', x: post.x, z: post.z, r: 0.08 * sizeOf(p.type) });
          }
        }
      }
    }

    for (let i = 0; i < colliders.length; i++) {
      for (let j = i + 1; j < colliders.length; j++) {
        const a = colliders[i], b = colliders[j];
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(d >= a.r + b.r - 0.03, `seed=${s}: ${a.label} đè lên ${b.label} (d=${d})`);
      }
    }
  }
  assert.equal(checkedSeeds, 12);
});

test('Pottery.update anim theo time: bàn xoay và bình cùng quay, khói bay lên từ ống khói, người gánh gốm đi qua lại bám đất', (t) => {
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
      heights[j * W + i] = Math.max(2, riverside.heightAt(x, z));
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

  // Chỉ bật duy nhất ô (0, 0) hợp lệ để đo chính xác ma trận từng vật thể
  const singleCellLand = {
    heightAt: riverside.heightAt,
    masksAt: (x, z) =>
      x <= 0
        ? riverside.masksAt(x)
        : x > 0 && x < CELL && z >= 0 && z < CELL
          ? riverside.masksAt(x)
          : { ...baseMask, forest: 1 },
  };

  const layer = new Pottery({ seed: SAMPLE_SEED, clearings: [village], land: singleCellLand });
  assert.ok(layer instanceof CellScatter);

  const planned = planPotteryCell(0, 0, { seed: SAMPLE_SEED, clearings: [village], land: singleCellLand });
  const shedPlan = of(planned, 'bambooShed')[0];
  assert.equal(layer.occupiedAt(shedPlan.x, shedPlan.z), true);
  assert.equal(layer.occupiedAt(220, 220), false);

  const camera = { position: new THREE.Vector3(20, 18, 20) };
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

  const staticShed0 = matAt('bambooShed', 0);
  const staticChamber0 = matAt('kilnChamber', 0);
  const staticPotter0 = matAt('potter', 0);
  const wheelPivot0 = at(0, 0, 0, matAt('potterWheel', 0));
  const wheelTop0 = at(0, 0.50, 0, matAt('potterWheel', 0));
  const flueMouth0 = at(0, 1.96, 0, matAt('kilnChimney', 0));

  const wheelRimTrack = [];
  const potHandleTrack = [];
  const smokeHeights = [];
  const carrierPositions = [];
  const carrierHeadings = [];

  for (let step = 0; step < 80; step++) {
    const time = step * 0.25;
    layer.update(camera, time);

    // 1. Bàn xoay và cái bình trên đó quay đồng tốc quanh đúng tâm trục, không trôi khỏi bệ
    const wheelM = matAt('potterWheel', 0);
    const potM = matAt('wheelPot', 0);
    close(at(0, 0, 0, wheelM).distanceTo(wheelPivot0), 0, 1e-4);
    close(at(0, 0, 0, potM).distanceTo(wheelTop0), 0, 1e-4);
    const wheelSpokeDir = at(1, 0, 0, wheelM).sub(at(0, 0, 0, wheelM)).normalize();
    const potHandleDir = at(1, 0, 0, potM).sub(at(0, 0, 0, potM)).normalize();
    assert.ok(wheelSpokeDir.dot(potHandleDir) > 0.9999, 'bàn xoay và bình phải quay cùng góc');
    wheelRimTrack.push(at(0.22, 0.48, 0, wheelM));
    potHandleTrack.push(at(0.11, 0.21, 0, potM));

    // 2. Khói xám bay lên cao dần từ miệng ống khói cuối lò
    for (let k = 0; k < 4; k++) {
      const smPos = at(0, 0, 0, matAt('kilnSmoke', k));
      assert.ok(smPos.y > flueMouth0.y + 0.04, 'khói phải bay cao hơn miệng ống khói');
      smokeHeights.push(smPos.y - flueMouth0.y);
    }

    // 3. Người gánh gốm đi chậm qua lại, luôn bám đúng mặt đất heightAt và không va vào đồ tĩnh
    const carM = matAt('carrier', 0);
    const carPos = at(0, 0, 0, carM);
    const hGround = singleCellLand.heightAt(carPos.x, carPos.z);
    assert.ok(
      carPos.y >= hGround - 1e-4 && carPos.y <= hGround + 0.02,
      `người gánh gốm không được nổi hay chìm (y=${carPos.y}, h=${hGround})`,
    );
    for (const p of planned) {
      if (['carrier', 'kilnSmoke', 'wheelPot', 'dryingYard', 'bambooShed'].includes(p.type)) continue;
      assert.ok(Math.hypot(carPos.x - p.x, carPos.z - p.z) > 0.68, `người gánh va vào ${p.type}`);
    }
    carrierPositions.push(carPos);
    const fwd = at(0, 0, 1, carM).sub(carPos);
    carrierHeadings.push(Math.atan2(fwd.x, fwd.z));
  }

  const maxWheelSweep = Math.max(...wheelRimTrack.map((p) => p.distanceTo(wheelRimTrack[0])));
  const maxPotSweep = Math.max(...potHandleTrack.map((p) => p.distanceTo(potHandleTrack[0])));
  assert.ok(maxWheelSweep > 0.40 * sizeOf('potterWheel'), `mép bàn xoay phải quay tròn (${maxWheelSweep})`);
  assert.ok(maxPotSweep > 0.20 * sizeOf('wheelPot'), `chiếc bình trên bàn xoay phải quay tròn (${maxPotSweep})`);

  assert.ok(
    Math.max(...smokeHeights) - Math.min(...smokeHeights) > 1.0,
    'khói ống khói phải bốc lên theo chu kỳ',
  );

  const carrierSpan = Math.max(
    ...carrierPositions.flatMap((p) => carrierPositions.map((q) => p.distanceTo(q))),
  );
  assert.ok(carrierSpan > 2.1 && carrierSpan < 2.7, `người gánh gốm đi chậm qua lại (${carrierSpan})`);
  // Có lúc đi xuôi và có lúc quay đầu đi ngược lại
  const cosDiffs = carrierHeadings.map((h) => Math.cos(h - carrierHeadings[0]));
  assert.ok(Math.min(...cosDiffs) < -0.9, 'người gánh gốm phải quay đầu khi đi qua lại');

  // Công trình tĩnh giữ nguyên ma trận
  assert.deepEqual(matAt('bambooShed', 0), staticShed0);
  assert.deepEqual(matAt('kilnChamber', 0), staticChamber0);
  assert.deepEqual(matAt('potter', 0), staticPotter0);

  // Bay ra xa tắt hiển thị, quay lại khôi phục tất định
  const snapshot = matAt('carrier', 0);
  camera.position.set(850, 18, 850);
  flush(0);
  assert.equal(layer.meshes.kilnChamber.count, 0);
  camera.position.set(20, 18, 20);
  flush(79 * 0.25);
  assert.deepEqual(matAt('carrier', 0), snapshot);
});

test('chỉ dựng xưởng gốm ở làng có vai trò pottery', () => {
  assert.deepEqual(sample(riverside, { clearings: [{ ...village, roles: new Set(['farming']) }] }), []);
  assert.ok(sample(riverside, { clearings: [{ ...village, roles: new Set(['pottery']) }] }).length > 0);
});
