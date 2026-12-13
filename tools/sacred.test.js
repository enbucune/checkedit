// Kiểm thử lớp Sacred: tất định với mulberry, hiếm (~1/6 ô), đúng đồi rừng (forest > 0.35, h 4–40, dốc vừa phải),
// không dưới nước, không trên đường, tránh clearings/inField, torii luôn đi theo chuỗi cách đều leo dốc,
// bậc thang theo gradient hơi lệch, hai hàng đèn đá glow về đêm, jizō mũ/yếm đỏ có tint, không vượt CAPS.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  Sacred,
  planSacredCell,
  sacredModels,
  heightGradient,
  CELL,
  CAPS,
  SEA_LEVEL,
  MIN_FOREST,
  MIN_HEIGHT,
  MAX_HEIGHT,
  MAX_ROAD,
  MIN_SLOPE,
  MAX_SLOPE,
} from '../src/sacred.js';
import { CellScatter } from '../src/scatter.js';
import { inField } from '../src/settlements.js';
import { world } from '../src/world.js';

const ALL_TYPES = [
  'torii',
  'stoneStep',
  'stoneLantern',
  'jizo',
  'sacredTree',
  'emaBoard',
  'waterBasin',
  'sacredRock',
];

// Sườn đồi rừng thoai thoải (dốc ~0.16, độ cao luôn nằm trong khoảng 8..34)
function slopedForestLand({ slopeX = 0.14, slopeZ = 0.08, forest = 0.78 } = {}) {
  return {
    heightAt: (x, z) => {
      // Sóng đồi tuần hoàn mượt có dốc vừa phải trong dải độ cao 9..31
      return 20 + 7.5 * Math.sin(x * (slopeX / 7.5)) + 4.5 * Math.sin(z * (slopeZ / 4.5));
    },
    masksAt: () => ({
      forest,
      desert: 0,
      red: 0,
      flat: 0,
      cold: 0.1,
      road: 0,
      river: 0,
    }),
  };
}

// Quần thể các đỉnh đồi tròn phủ rừng (có cả sườn đồi lẫn đỉnh đồi cao 6..28)
function domeHillsLand() {
  return {
    heightAt: (x, z) => {
      const gx = ((x % 72) + 72) % 72 - 36;
      const gz = ((z % 72) + 72) % 72 - 36;
      const r2 = gx * gx + gz * gz;
      return 6 + 21 * Math.exp(-r2 / 360);
    },
    masksAt: () => ({
      forest: 0.82,
      desert: 0,
      red: 0,
      flat: 0,
      cold: 0.05,
      road: 0,
      river: 0,
    }),
  };
}

test('tất định với mulberry, tỉ lệ hiếm ~1/6 ô đồi rừng và sinh đủ 8 loại chi tiết', () => {
  const land = slopedForestLand();

  // Tìm một ô có lối đền và kiểm tra tính tất định bất kể thứ tự gọi
  let activeCoords = null;
  let activeCount = 0;
  const totalCells = 20 * 20;
  const allItems = [];

  for (let cz = -10; cz < 10; cz++) {
    for (let cx = -10; cx < 10; cx++) {
      const cellItems = planSacredCell(cx, cz, {}, land);
      if (cellItems.length > 0) {
        activeCount++;
        if (!activeCoords) activeCoords = [cx, cz];
        allItems.push(...cellItems);
      }
    }
  }

  assert.ok(activeCoords, 'phải có các ô đồi rừng sinh lối lên đền');
  const ratio = activeCount / totalCells;
  assert.ok(
    ratio >= 0.09 && ratio <= 0.25,
    `tần suất xuất hiện phải hiếm quanh ~1/6 (~0.167), nhận ${activeCount}/${totalCells} (${ratio.toFixed(3)})`,
  );

  const [ax, az] = activeCoords;
  const first = planSacredCell(ax, az, {}, land);
  planSacredCell(ax + 5, az - 3, {}, land);
  const second = planSacredCell(ax, az, {}, land);
  assert.deepEqual(first, second, 'planSacredCell phải thuần tất định với mulberry');

  // Khác ô thì bố cục khác nhau
  let another = null;
  for (let cz = -6; cz <= 6 && !another; cz++) {
    for (let cx = -6; cx <= 6 && !another; cx++) {
      if (cx === ax && cz === az) continue;
      const res = planSacredCell(cx, cz, {}, land);
      if (res.length > 0) another = res;
    }
  }
  assert.ok(another);
  assert.notDeepEqual(first, another);

  // Đủ cả 8 loại chi tiết trong lối lên đền
  const kinds = new Set(allItems.map((it) => it.type));
  for (const type of ALL_TYPES) {
    assert.ok(kinds.has(type), `thiếu loại vật thể lối lên đền: ${type}`);
  }
});

test('chỉ đặt trên đồi và sườn đồi có rừng (forest > 0.35, heightAt 4–40, dốc vừa phải)', () => {
  const lowForest = slopedForestLand({ forest: 0.25 });
  const flatForest = {
    heightAt: () => 14,
    masksAt: () => ({ forest: 0.9, desert: 0, cold: 0, road: 0, river: 0 }),
  };
  const cliffForest = {
    heightAt: (x) => 20 + x * 1.15, // dốc quá gắt > MAX_SLOPE
    masksAt: () => ({ forest: 0.9, desert: 0, cold: 0, road: 0, river: 0 }),
  };
  const tooLowHill = {
    heightAt: (x) => 2.0 + 0.12 * Math.sin(x * 0.5),
    masksAt: () => ({ forest: 0.9, desert: 0, cold: 0, road: 0, river: 0 }),
  };
  const tooHighMountain = {
    heightAt: (x) => 46 + 1.5 * Math.sin(x * 0.1),
    masksAt: () => ({ forest: 0.9, desert: 0, cold: 0, road: 0, river: 0 }),
  };

  for (let cz = -4; cz <= 4; cz++) {
    for (let cx = -4; cx <= 4; cx++) {
      assert.equal(planSacredCell(cx, cz, {}, lowForest).length, 0, 'forest <= 0.35 phải trống');
      assert.equal(planSacredCell(cx, cz, {}, flatForest).length, 0, 'đất phẳng không dốc phải trống');
      assert.equal(planSacredCell(cx, cz, {}, cliffForest).length, 0, 'vách dựng đứng phải trống');
      assert.equal(planSacredCell(cx, cz, {}, tooLowHill).length, 0, 'độ cao < 4 phải trống');
      assert.equal(planSacredCell(cx, cz, {}, tooHighMountain).length, 0, 'độ cao > 40 phải trống');
    }
  }

  // Trên địa hình đồi vòm (có sườn đồi dẫn lên đỉnh đồi), mọi vật thể phải tuân thủ forest > 0.35 và h ∈ [4, 40]
  const hills = domeHillsLand();
  const placed = [];
  for (let cz = -6; cz <= 6; cz++) {
    for (let cx = -6; cx <= 6; cx++) {
      placed.push(...planSacredCell(cx, cz, {}, hills));
    }
  }
  assert.ok(placed.length > 40, 'đồi vòm có rừng phải dựng được nhiều lối đền');
  for (const it of placed) {
    const h = hills.heightAt(it.x, it.z);
    const f = hills.masksAt(it.x, it.z).forest;
    assert.ok(h >= MIN_HEIGHT && h <= MAX_HEIGHT, `${it.type} nằm ngoài độ cao 4–40: h=${h}`);
    assert.ok(f > MIN_FOREST, `${it.type} nằm ngoài rừng: forest=${f}`);
  }
});

test('không đặt dưới nước (heightAt < 0.4), không trên đường (road > 0.25), không trong clearings / inField', () => {
  // Địa hình có hồ/vịnh ngập nước (h = -0.8 khi z < 10), sườn đồi rừng ở z >= 10, và các tuyến đường cắt ngang dọc
  const hazardLand = {
    heightAt: (x, z) => {
      if (z < 10) return -0.8 + (z - 10) * 0.05; // vùng ngập dưới nước (< 0.4)
      // Vũng hồ trên núi tại quanh (-36, 60)
      if (Math.hypot(x + 36, z - 60) < 14) return 0.15;
      return 6 + Math.min(28, (z - 10) * 0.16) + 2.2 * Math.sin(x * 0.06);
    },
    masksAt: (x, z) => {
      // Hai con đường chạy dọc x = 18 và chéo theo x + z = 84
      const dRoad1 = Math.abs(x - 18) / 4.2;
      const dRoad2 = Math.abs(x + z - 84) / 5.0;
      const road = Math.max(0, 1 - Math.min(dRoad1, dRoad2));
      return {
        forest: 0.85,
        desert: 0,
        red: 0,
        flat: 0,
        cold: 0,
        river: 0,
        road,
      };
    },
  };

  const clearings = [
    { x: -12, z: 42, r: 11, field: { x: 4, z: 48 } },
    { x: 42, z: 72, r: 10, field: { x: 30, z: 58 } },
  ];

  const items = [];
  for (let cz = -3; cz <= 8; cz++) {
    for (let cx = -5; cx <= 5; cx++) {
      items.push(...planSacredCell(cx, cz, { clearings }, hazardLand));
    }
  }

  assert.ok(items.length > 30, `phải sinh được vật thể ở phần đồi rừng hợp lệ, nhận ${items.length}`);

  for (const it of items) {
    const h = hazardLand.heightAt(it.x, it.z);
    const m = hazardLand.masksAt(it.x, it.z);
    assert.ok(h >= SEA_LEVEL, `${it.type} đặt dưới nước: h=${h}`);
    assert.ok(h >= MIN_HEIGHT && h <= MAX_HEIGHT, `${it.type} sai ngưỡng cao độ: h=${h}`);
    assert.ok(m.road <= MAX_ROAD, `${it.type} đặt đè lên đường: road=${m.road}`);
    for (const c of clearings) {
      assert.ok(Math.hypot(it.x - c.x, it.z - c.z) >= c.r, `${it.type} lọt vào vùng trống làng clearings`);
      assert.ok(!inField(c, it.x, it.z, 0.2), `${it.type} đặt trong ruộng inField`);
    }
  }
});

test('torii luôn đi theo chuỗi cách đều trên dốc, bậc thang bám gradient hơi lệch, hai hàng đèn đá hai bên', () => {
  const land = domeHillsLand();
  let checkedCells = 0;

  for (let cz = -8; cz <= 8; cz++) {
    for (let cx = -8; cx <= 8; cx++) {
      const cellItems = planSacredCell(cx, cz, {}, land);
      if (!cellItems.length) continue;

      const torii = cellItems.filter((i) => i.type === 'torii');
      const steps = cellItems.filter((i) => i.type === 'stoneStep');
      const lanterns = cellItems.filter((i) => i.type === 'stoneLantern');

      // (1) Torii luôn đi theo chuỗi (>= 3 cổng), thẳng hàng theo hướng lên dốc, cách đều nhau, leo dần lên cao
      assert.ok(torii.length >= 3, `ô (${cx},${cz}) có torii lẻ loi (${torii.length} < 3)`);

      const yaw = torii[0].yaw;
      const ux = Math.sin(yaw), uz = Math.cos(yaw);
      const rx = uz, rz = -ux;

      let baseSpacing = null;
      for (let k = 0; k < torii.length; k++) {
        const g = torii[k];
        assert.ok(Math.abs(g.yaw - yaw) < 1e-6, 'các cổng torii trong chuỗi phải cùng hướng dốc');

        // Mỗi cổng torii phải nằm trên sườn dốc hợp lệ và hướng cổng trùng hướng gradient độ cao
        const [gx, gz] = heightGradient(g.x, g.z, land);
        const slope = Math.hypot(gx, gz);
        assert.ok(
          slope >= MIN_SLOPE && slope <= MAX_SLOPE,
          `torii phải nằm trên dốc vừa phải, nhận slope=${slope}`,
        );
        const align = (gx * ux + gz * uz) / slope;
        assert.ok(align > 0.72, `chuỗi torii phải hướng lên dốc theo gradient, cos=${align}`);

        // Thẳng hàng (độ lệch ngang = 0)
        const lat = (g.x - torii[0].x) * rx + (g.z - torii[0].z) * rz;
        assert.ok(Math.abs(lat) < 1e-4, `torii thứ ${k} lệch khỏi trục chuỗi: ${lat}`);

        if (k > 0) {
          const prev = torii[k - 1];
          const dist = Math.hypot(g.x - prev.x, g.z - prev.z);
          if (baseSpacing === null) baseSpacing = dist;
          assert.ok(Math.abs(dist - baseSpacing) < 1e-4, `torii phải cách đều nhau (${dist} vs ${baseSpacing})`);
          assert.ok(
            land.heightAt(g.x, g.z) > land.heightAt(prev.x, prev.z),
            'chuỗi torii phải nối tiếp leo lên đồi theo chiều cao tăng dần',
          );
        }
      }

      // (2) Bậc thang đá chạy theo hướng gradient và mỗi bậc là phiến đá hơi lệch tự nhiên
      assert.ok(steps.length >= 6, `lối đền phải có dãy bậc thang đá đủ dài (${steps.length})`);
      let yawVariance = 0;
      for (const st of steps) {
        assert.ok(Math.cos(st.yaw - yaw) > 0.97, 'bậc thang đá phải hướng theo gradient của heightAt');
        yawVariance += Math.abs(st.yaw - yaw);
      }
      assert.ok(yawVariance > 0.02, 'các bậc thang phải là những phiến đá hơi lệch tự nhiên');
      assert.ok(steps[steps.length - 1].y > steps[0].y, 'dãy bậc thang phải leo từ thấp lên cao');

      // (3) Hai hàng đèn đá đối xứng hai bên bậc thang
      let leftRow = 0, rightRow = 0;
      for (const lan of lanterns) {
        const lat = (lan.x - torii[0].x) * rx + (lan.z - torii[0].z) * rz;
        if (lat < -0.7) leftRow++;
        if (lat > 0.7) rightRow++;
      }
      assert.ok(leftRow >= 2 && rightRow >= 2, `phải có hai hàng đèn đá hai bên bậc thang (trái=${leftRow}, phải=${rightRow})`);

      checkedCells++;
    }
  }

  assert.ok(checkedCells >= 12, `số ô lối đền được kiểm tra quá ít: ${checkedCells}`);
});

test('lớp Sacred kế thừa CellScatter: kiểm tra glow đèn đá, tint mũ/yếm jizō, swap Blender và giới hạn CAPS', () => {
  const geos = sacredModels();
  assert.deepEqual(Object.keys(geos).sort(), [...ALL_TYPES].sort());

  for (const [name, geo] of Object.entries(geos)) {
    assert.ok(geo.attributes.position.count > 0, `${name} rỗng`);
    assert.ok(geo.attributes.normal && geo.attributes.color && geo.attributes.fx, `${name} thiếu thuộc tính đỉnh`);
    assert.ok(CAPS[name] > 0, `${name} thiếu CAPS`);
  }

  // Đèn đá có buồng sáng phát glow về đêm (fx.x === 1)
  const lanternFx = geos.stoneLantern.attributes.fx;
  let glowVerts = 0;
  for (let i = 0; i < lanternFx.count; i++) if (lanternFx.getX(i) > 0.5) glowVerts++;
  assert.ok(glowVerts > 0, 'stoneLantern phải có phần đèn sáng (glow) về đêm');

  // Tượng Jizō có cả phần đá không nhuộm (fx.y === 0) lẫn mũ & yếm đỏ nhận tint (fx.y === 1)
  const jizoFx = geos.jizo.attributes.fx;
  const jizoCol = geos.jizo.attributes.color;
  let redTintVerts = 0, stoneVerts = 0;
  for (let i = 0; i < jizoFx.count; i++) {
    if (jizoFx.getY(i) > 0.5) {
      redTintVerts++;
      assert.ok(jizoCol.getX(i) > jizoCol.getY(i) * 1.8, 'phần nhận tint của jizō phải là mũ và yếm màu đỏ');
    } else {
      stoneVerts++;
    }
  }
  assert.ok(redTintVerts > 0 && stoneVerts > 0, 'jizō phải có thân đá và mũ/yếm đỏ bật tint');

  // Kiểm tra swap mẫu Blender tùy chọn và cập nhật quanh camera không vượt CAPS
  const swapEntries = [
    ['torii', 'sTorii'],
    ['stoneStep', 'sStoneStep'],
    ['stoneLantern', 'sStoneLantern'],
    ['jizo', 'sJizo'],
    ['sacredTree', 'sSacredTree'],
    ['emaBoard', 'sEmaBoard'],
    ['waterBasin', 'sWaterBasin'],
    ['sacredRock', 'sSacredRock'],
  ];
  const blend = {};
  for (const [, blendName] of swapEntries) {
    const g = new THREE.BoxGeometry(0.5, 0.5, 0.5).toNonIndexed();
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setAttribute('fx', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    blend[blendName] = g;
  }

  const saved = { ...world };
  const W = 48, H = 48;
  Object.assign(world, {
    W,
    H,
    sizeX: W * 8,
    sizeZ: H * 8,
    heights: new Float32Array(W * H),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
    mask0: new Uint8Array(W * H * 4),
    mask1: new Uint8Array(W * H * 4),
  });
  // Phủ kín toàn bộ bản đồ bằng sườn đồi rừng đẹp nhất để thử tải cực đại so với CAPS
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const wx = (x / (W - 1) - 0.5) * world.sizeX;
      const wz = (y / (H - 1) - 0.5) * world.sizeZ;
      world.heights[i] = 20 + 8 * Math.sin(wx * 0.025) + 6 * Math.cos(wz * 0.025);
      world.mask0[i * 4] = 230; // forest ~ 0.9
    }
  }

  try {
    const sacred = new Sacred({ clearings: [], sites: [] }, blend);
    assert.ok(sacred instanceof CellScatter);
    assert.equal(sacred.group.name, 'Sacred');

    for (const [key, blendName] of swapEntries) {
      assert.equal(
        sacred.meshes[key].geometry.attributes.position.count,
        blend[blendName].attributes.position.count,
        `chưa swap mẫu Blender ${blendName} cho ${key}`,
      );
    }

    // Kiểm tra từng ô riêng lẻ không vượt CAPS và cập nhật toàn vùng quanh camera không vượt CAPS
    const defaultSacred = new Sacred();
    for (let cz = -4; cz <= 4; cz++) {
      for (let cx = -4; cx <= 4; cx++) {
        const list = defaultSacred.plan(cx, cz);
        const counts = {};
        for (const it of list) {
          counts[it.type] = (counts[it.type] ?? 0) + 1;
          assert.ok(counts[it.type] <= CAPS[it.type], `${it.type} vượt CAPS trong một ô`);
        }
      }
    }

    const cam = new THREE.PerspectiveCamera();
    cam.position.set(12, 32, 12);
    for (let k = 0; k < 50 && (!defaultSacred.cx || defaultSacred.queue.length); k++) {
      defaultSacred.update(cam, k * 0.1);
    }

    let totalInstances = 0;
    for (const [type, mesh] of Object.entries(defaultSacred.meshes)) {
      assert.ok(mesh.count <= CAPS[type], `${type} vượt CAPS (${mesh.count} > ${CAPS[type]})`);
      totalInstances += mesh.count;
    }
    assert.ok(totalInstances > 0, 'Sacred.update(camera) phải dựng được lối đền quanh camera');
  } finally {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  }
});
