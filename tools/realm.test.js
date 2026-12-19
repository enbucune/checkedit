// Kiểm thử hệ thống quy hoạch vương quốc src/realm/ (5 seed × 4 địa hình × 5 tộc = 100 kế hoạch).
import assert from 'node:assert/strict';
import test from 'node:test';
import { planRealm, syntheticTerrain, RACE_PROFILE, STRUCTURES, isGraphConnected, designBuilding, buildingSignature } from '../src/realm/index.js';
import { buildRealm3D } from '../src/realm/build3d.js';
import { auditScale } from '../src/worldScale.js';
import { buildRoadNetwork } from '../src/realm/roads.js';
import { analyzeTerrain } from '../src/realm/terrain.js';
import { validatePlan } from '../src/realm/validate.js';

const SEEDS = [11, 29, 73, 101, 257];
const TERRAINS = ['plainRiver', 'coast', 'mountainSlope', 'forest'];
const RACES = ['human', 'elf', 'orc', 'dwarf', 'undead'];

test('100 kế hoạch (5 seed × 4 địa hình × 5 tộc): không lỗi validate, nhanh < 20s', () => {
  const t0 = performance.now();
  let count = 0;
  for (const kind of TERRAINS) {
    for (const race of RACES) {
      for (const seed of SEEDS) {
        const plan = planRealm({ terrain: syntheticTerrain(kind, seed), race, seed });
        assert.deepEqual(plan.errors, [], `lỗi validate (${kind}, ${race}, seed=${seed}): ${plan.errors.join('; ')}`);
        assert.ok(plan.blocks.length >= 4, `quá ít khu phố (${kind}, ${race}): ${plan.blocks.length}`);
        assert.ok(plan.lots.length >= 6, `quá ít lô đất (${kind}, ${race}): ${plan.lots.length}`);
        assert.ok(
          plan.seat.prom >= 1.0 || plan.terrainEdits.some((e) => e.kind === 'motte'),
          `ghế quyền lực thiếu độ nhô và không đắp gò (${kind}, ${race}, seed=${seed}): prom=${plan.seat.prom}`,
        );
        count++;
      }
    }
  }
  const dt = performance.now() - t0;
  assert.equal(count, 100);
  assert.ok(dt < 20000, `100 kế hoạch chạy quá chậm: ${dt.toFixed(0)} ms`);
});

test('tính tất định: cùng seed → cùng kết quả; khác seed → khác kết quả', () => {
  const p1 = planRealm({ terrain: syntheticTerrain('plainRiver', 42), race: 'human', seed: 42 });
  const p2 = planRealm({ terrain: syntheticTerrain('plainRiver', 42), race: 'human', seed: 42 });
  const p3 = planRealm({ terrain: syntheticTerrain('plainRiver', 99), race: 'human', seed: 99 });
  assert.deepEqual(p1.roads.nodes, p2.roads.nodes);
  assert.deepEqual(p1.lots.map((l) => [l.cx, l.cz, l.area]), p2.lots.map((l) => [l.cx, l.cz, l.area]));
  assert.notDeepEqual(p1.roads.nodes, p3.roads.nodes);
});

test('mỗi tộc sinh ra ít nhất 3 kiểu cấu trúc khác nhau trên các địa hình', () => {
  const structs = new Set();
  for (const kind of TERRAINS) {
    for (const race of RACES) {
      structs.add(planRealm({ terrain: syntheticTerrain(kind, 11), race, seed: 11 }).structure);
    }
  }
  assert.ok(structs.size >= 3, `chỉ có ${structs.size} kiểu cấu trúc: ${[...structs].join(', ')}`);
});

test('dân số lớn hơn → bán kính đô thị lớn hơn (cùng tộc)', () => {
  const sparse = planRealm({ terrain: syntheticTerrain('mountainSlope', 7), race: 'human', seed: 7 });
  const rich = planRealm({ terrain: syntheticTerrain('plainRiver', 7), race: 'human', seed: 7 });
  assert.ok(rich.economy.population >= sparse.economy.population, 'đồng bằng có sông phải nuôi được nhiều dân hơn núi');
  assert.ok(rich.economy.urbanRadius >= sparse.economy.urbanRadius, 'dân đông hơn phải có bán kính lớn hơn');
});

test('đủ 8 kiểu cấu trúc đường đều sinh được đồ thị liên thông', () => {
  const terrain = syntheticTerrain('plainRiver', 17);
  const grid = analyzeTerrain({ ...terrain, x0: -160, z0: -160, size: 320, cell: 4 });
  const seat = { x: 0, z: 0, h: 6 };
  const eco = { urbanRadius: 85 };
  for (const st of STRUCTURES) {
    const graph = buildRoadNetwork(st, grid, seat, eco, RACE_PROFILE.human, 17);
    assert.ok(graph.nodes.length >= 6, `${st}: quá ít nút (${graph.nodes.length})`);
    assert.ok(graph.edges.length >= graph.nodes.length - 1, `${st}: quá ít cạnh`);
    assert.ok(isGraphConnected(graph), `${st}: đồ thị đường không liên thông`);
  }
});

test('bờ biển luôn chọn mục đích port', () => {
  for (const seed of SEEDS) {
    const p = planRealm({ terrain: syntheticTerrain('coast', seed), race: 'human', seed });
    assert.equal(p.purpose, 'port', `coast seed=${seed} phải ra port, nhận ${p.purpose}`);
  }
});

test('validate bắt được mọi lỗi phá cố ý', () => {
  const base = planRealm({ terrain: syntheticTerrain('plainRiver', 42), race: 'human', seed: 42 });
  assert.deepEqual(validatePlan(base), []);
  const clone = (p) => ({
    ...p,
    roads: { ...p.roads, nodes: p.roads.nodes.map((n) => ({ ...n })), edges: p.roads.edges.map((e) => ({ ...e })) },
    lots: p.lots.map((l) => ({ ...l })),
  });

  // 1. Cạnh đường đi qua nước không phải cầu
  const wetRoad = clone(base);
  const nA = wetRoad.roads.nodes.length;
  wetRoad.roads.nodes.push({ id: nA, x: -90, z: 0 }, { id: nA + 1, x: 90, z: 0 });
  wetRoad.roads.edges.push({ a: nA, b: nA + 1, width: 5, rank: 'street', kind: 'road' });
  assert.ok(validatePlan(wetRoad).some((e) => e.includes('đi qua nước')), 'phải bắt cạnh đi qua nước');

  // 2. Cầu dài quá 40 m
  const longBridge = clone(base);
  const bA = longBridge.roads.nodes.length;
  longBridge.roads.nodes.push({ id: bA, x: -40, z: 0 }, { id: bA + 1, x: 40, z: 0 });
  longBridge.roads.edges.push({ a: bA, b: bA + 1, width: 5, rank: 'bridge', kind: 'bridge' });
  assert.ok(validatePlan(longBridge).some((e) => e.includes('Cầu') && e.includes('quá dài')), 'phải bắt cầu > 40 m');

  // 3. Hai cạnh đường cắt chéo không có nút
  const cross = clone(base);
  const cA = cross.roads.nodes.length;
  cross.roads.nodes.push({ id: cA, x: 100, z: 100 }, { id: cA + 1, x: 120, z: 120 }, { id: cA + 2, x: 100, z: 120 }, { id: cA + 3, x: 120, z: 100 });
  cross.roads.edges.push(
    { a: cA, b: cA + 1, width: 5, rank: 'street', kind: 'road' },
    { a: cA + 2, b: cA + 3, width: 5, rank: 'street', kind: 'road' },
  );
  assert.ok(validatePlan(cross).some((e) => e.includes('cắt nhau')), 'phải bắt 2 cạnh cắt chéo');

  // 4. Lô cách đường quá xa (> setback + 2.5 m)
  const farLot = clone(base);
  farLot.lots[0].distToRoad = 12;
  assert.ok(validatePlan(farLot).some((e) => e.includes('cách đường quá xa')), 'phải bắt lô xa đường');

  // 5. Hai lô khác ô phố chồng lấn nhau
  const overlapLot = clone(base);
  overlapLot.lots[1].blockId = 9999;
  overlapLot.lots[1].cx = overlapLot.lots[0].cx;
  overlapLot.lots[1].cz = overlapLot.lots[0].cz;
  assert.ok(validatePlan(overlapLot).some((e) => e.includes('chồng lấn')), 'phải bắt lô chồng lấn xuyên ô phố');

  // 6. Thiếu lô nhà ở
  const noHousing = clone(base);
  noHousing.lots = noHousing.lots.slice(0, 2);
  assert.ok(validatePlan(noHousing).some((e) => e.includes('Thiếu lô nhà ở')), 'phải bắt thiếu lô nhà ở');
});

test('kiến trúc 3D (vòng 33): auditScale sạch, % trùng <= 15%, 5 tộc khác nhau rõ rệt', () => {
  const raceStyleSets = {};
  for (const r of RACES) raceStyleSets[r] = new Set();

  for (const kind of TERRAINS) {
    for (const race of RACES) {
      const plan = planRealm({ terrain: syntheticTerrain(kind, 11), race, seed: 11 });
      const builtLots = plan.lots.filter((l) => !l.empty);
      const blds = builtLots.map((lot) => designBuilding(lot, race, lot.func, 11));

      const scaleErrs = auditScale(blds.map((b) => ({ kind: b.kind, height: b.worldH, race: b.race })));
      assert.deepEqual(scaleErrs, [], `auditScale lỗi (${kind}, ${race}): ${scaleErrs.join('; ')}`);

      const seen = new Set();
      let dups = 0;
      for (const b of blds) {
        const sig = buildingSignature(b);
        if (seen.has(sig)) dups++;
        else seen.add(sig);
        raceStyleSets[race].add(`${b.roof.type}|${b.material.wall}`);
      }
      const dupPct = blds.length ? (dups / blds.length) * 100 : 0;
      assert.ok(dupPct <= 15, `tỉ lệ trùng kiến trúc quá cao (${kind}, ${race}): ${dupPct.toFixed(1)}%`);
    }
  }

  // Mỗi cặp tộc phải có tập (kiểu mái | màu tường) khác nhau
  for (let i = 0; i < RACES.length; i++) {
    for (let j = i + 1; j < RACES.length; j++) {
      const a = raceStyleSets[RACES[i]], b = raceStyleSets[RACES[j]];
      const same = a.size === b.size && [...a].every((x) => b.has(x));
      assert.ok(!same, `tộc ${RACES[i]} và ${RACES[j]} có ngữ pháp kiến trúc giống hệt nhau`);
    }
  }
});

test('buildRealm3D (vòng 33): chạy được trong Node, InstancedMesh <= 60, chân móng |diff| <= 0.3', () => {
  for (const kind of TERRAINS) {
    for (const race of RACES) {
      const plan = planRealm({ terrain: syntheticTerrain(kind, 29), race, seed: 29 });
      const group = buildRealm3D(plan);
      const { meshCount, baseAudit } = group.userData;
      assert.ok(meshCount >= 1 && meshCount <= 60, `số InstancedMesh không hợp lệ (${kind}, ${race}): ${meshCount}`);
      for (const a of baseAudit) {
        assert.ok(Math.abs(a.diff) <= 0.3, `chân móng lệch cao độ (${kind}, ${race}, lot=${a.lotId}): diff=${a.diff}`);
      }
    }
  }
});
