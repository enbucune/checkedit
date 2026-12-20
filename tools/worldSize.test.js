import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Matrix4, Vector3 } from 'three';
import { attachLevels } from '../src/lodSimplify.js';
import { world } from '../src/world.js';
import { SIZE, sizeOf } from '../src/worldScale.js';
import { Bamboo } from '../src/bamboo.js';
import { Banyan } from '../src/banyan.js';
import { BonOdori } from '../src/bonodori.js';
import { Castle } from '../src/castle.js';
import { Coracles } from '../src/coracles.js';
import { Ferry } from '../src/ferry.js';
import { Fishing } from '../src/fishing.js';
import { Garden } from '../src/garden.js';
import { Highlands, planHighCell } from '../src/highlands.js';
import { Hotsprings } from '../src/hotsprings.js';
import { Market } from '../src/market.js';
import { MonkeyBridge } from '../src/monkeybridge.js';
import { Orchard } from '../src/orchard.js';
import { Pasture } from '../src/pasture.js';
import { Pottery } from '../src/pottery.js';
import { Riverside, planRiverCell } from '../src/riverside.js';
import { Roadside, planRoadCell } from '../src/roadside.js';
import { Ruins } from '../src/ruins.js';
import { Sacred, planSacredCell } from '../src/sacred.js';
import { SaltFields } from '../src/saltfields.js';
import { Shoreline, planShoreCell } from '../src/shoreline.js';
import { Steppe } from '../src/steppe.js';
import { Sunflowers } from '../src/sunflowers.js';
import { Temple } from '../src/temple.js';
import { Terraces } from '../src/terraces.js';
import { Torii } from '../src/torii.js';
import { Wetlands, planWetCell } from '../src/wetlands.js';
import { Workcamps } from '../src/workcamps.js';

const dry = { road: 0, river: 0, cold: 0, desert: 0, forest: 0, flat: 0, red: 0 };
function terrain(heightAt = () => 3, mask = () => ({})) {
  return { heightAt, masksAt: (x, z) => ({ ...dry, ...mask(x, z) }), farmAt: () => 0 };
}
function village(x, z, role, extra = {}) {
  return { x, z, r: 10, roles: new Set([role]), ...extra };
}
function site(land, clearing, seed = 1) {
  return { land, clearings: clearing ? [clearing] : [], sites: [], seed };
}
const flat = terrain();
const road = terrain(() => 3, (x, z) => ({ road: +(x > 5 && Math.abs(z) < 2) }));
const coast = terrain(x => x < 0 ? -3 : 0.6);
const creek = terrain(x => Math.abs(x) < 4 ? -0.5 : 1.5, x => ({ river: +(Math.abs(x) < 4) }));
const river = terrain(x => 3 + Math.abs(x - 8) * 0.05, x => ({ river: Math.max(0, 1 - Math.abs(x - 8) / 6) }));
const hillside = terrain((x, z) => 16 - 0.18 * (x - 20) - 0.07 * (z - 20));
const crossing = terrain(x => Math.abs(x - 32) < 12 ? -1 : 1, x => ({ river: +(Math.abs(x - 32) < 12) }));
const clay = terrain((x, z) => 4.5 + 0.12 * (x + 2) + 0.065 * (z - 20),
  x => ({ river: Math.min(1, Math.max(0, 0.45 + 0.25 * (-2 - x))) }));

// Các khu đời đầu nhận địa hình ở hàm lập kế hoạch; các khu còn lại nhận qua constructor.
const samples = [
  [Bamboo, 0, -2, site(flat, village(37, -59, 'forestry'))],
  [Banyan, 0, 0, site(road, village(0, 0, 'banyan'))],
  [BonOdori, -1, 0, site(flat, village(0, 0, 'festival', { axis: 1 }))],
  [Castle, 1, 0, site(terrain((x, z) => 4 + 0.02 * x + 0.012 * z), village(0, 0, 'castle', { hill: { a: 0, rise: 2 } }))],
  [Coracles, 0, 7, site(coast, village(55, 220, 'fishing'))],
  [Ferry, 0, 0, site(crossing, village(-44, 32, 'ferry'))],
  [Fishing, 0, 0, site(terrain((x, z) => 0.1 * (Math.hypot(x - 16, z - 16) - 10)), village(49, 16, 'fishing'), 8)],
  [Garden, 0, 0, site(flat, village(0, 0, 'garden', { axis: 0 }))],
  [Highlands, -3, 0, site(terrain(() => 38)), (x, z, ctx) => planHighCell(x, z, ctx.land)],
  [Hotsprings, 0, 0, site(terrain((x, z) => 28 + 0.08 * x - 0.05 * z, () => ({ cold: 0.85 })),
    village(-6, 18, 'onsen', { hill: { a: 0, rise: 2 } }), 3)],
  [Market, 1, 0, site(road, village(0, 0, 'market'))],
  [MonkeyBridge, 0, 0, site(creek, village(40, 0, 'farming'))],
  [Orchard, -1, 1, site(terrain((x, z) => 7 + 0.002 * ((x - 44) ** 2 + (z - 39) ** 2)), village(-6, 15, 'orchard'), 0)],
  [Pasture, -3, 0, site(flat, village(0, 0, 'herding'))],
  [Pottery, 0, 0, site(clay, village(-75, 20, 'pottery'), 9)],
  [Riverside, 0, -5, site(river), (x, z, ctx) => planRiverCell(x, z, ctx, ctx.land)],
  [Roadside, 0, 0, site(terrain(() => 2.4, x => ({ road: Math.max(0, 1 - Math.abs(x - 8) / 3.4) }))),
    (x, z, ctx) => planRoadCell(x, z, ctx, ctx.land)],
  [Ruins, -2, -1, site(terrain(() => 12, () => ({ forest: 0.85 })), null, 4)],
  [Sacred, -3, -4, site(terrain((x, z) => 20 + 0.14 * x + 0.08 * z, () => ({ forest: 0.78 }))),
    (x, z, ctx) => planSacredCell(x, z, ctx, ctx.land)],
  [SaltFields, 0, 3, site(coast, village(65, 140, 'salt'))],
  [Shoreline, 0, 1, site(coast), (x, z, ctx) => planShoreCell(x, z, ctx.clearings, ctx.land)],
  [Steppe, 0, 0, site(terrain(() => 7, () => ({ flat: 0.86 })), village(210, 20, 'herding'), 35)],
  [Sunflowers, -2, -1, site(terrain((x, z) => 6 + 0.04 * x - 0.03 * z), village(-50, 20, 'flowers'))],
  [Temple, 0, 1, site(terrain((x, z) => 2 + 0.02 * z), village(0, 0, 'temple', { hill: { a: Math.PI / 2, rise: 3 } }))],
  [Terraces, 0, 0, site(hillside, village(-95, 20, 'terraces'), 5)],
  [Torii, -2, 0, site(terrain(x => 2 + Math.max(0, -x) * 0.08), village(0, 0, 'shrine', { hill: { a: Math.PI - 0.2, rise: 3 } }))],
  [Wetlands, 0, -5, site(terrain(x => x < 0 ? -0.5 : 0.65, () => ({ forest: 0.85 }))),
    (x, z, ctx) => planWetCell(x, z, ctx, ctx.land)],
  [Workcamps, 0, 0, site(terrain((x, z) => 13 + 0.22 * x + 0.09 * z), village(-80, 16, 'quarry'), 2)],
];

// Với mỗi mảnh, chọn vật chủ trong kế hoạch cỡ gốc trước khi chúng di chuyển.
const joints = {
  Banyan: { incense: 'banyanShrine', elder: 'teaBench' },
  BonOdori: { lanternLines: 'yagura' },
  Castle: { castlePetals: 'castleSakura', ninja: 'tenshu' },
  Ferry: { ferryman: 'ferryBoat', passenger: 'ferryBoat', goat: 'ferryBoat', basketCarrier: 'ferryBoat', puntingPole: 'ferryman' },
  Fishing: { angler: 'stool', rod: 'angler', dragonfly: 'rod' },
  Garden: { feeder: 'taikoBridge' },
  Hotsprings: { snow: 'rim', waterJet: 'bambooSpout', seatedMonkey: 'rim', towel: 'bench' },
  Market: { choppingArm: 'fishStall', ladlingArm: 'phoStall' },
  Orchard: { fenceRails: 'fencePost', grapeVine: 'vinePost' },
  Pottery: { potterWheel: 'potter', wheelPot: 'potterWheel' },
  Riverside: { rim: 'wheel', spill: 'wheel', flow: 'wheel', foam: 'wheel' },
  Ruins: { crystal: 'altar', floweringVines: 'arch' },
  Steppe: { sheepHead: 'sheep', horseTail: 'horse', hitchingPost: 'horse', flag: 'ovoo' },
  Sunflowers: { woodenFence: 'fencePost', sunflowerHead: 'sunflowerStalk', sunflowerSmall: 'sunflowerStalk', sunflowerBud: 'sunflowerStalk' },
  Temple: { petals: 'sakura' },
  Terraces: { harrow: 'buffalo', planterTorso: 'planter', scarecrowCloth: 'scarecrow' },
  Torii: { shimenawa: 'honden' },
  Workcamps: { hangingStone: 'crane', stoneTools: 'stoneStack' },
};

function frames(Layer, cx, cz, ctx, planner, times) {
  // Khách trên đò vẫn phải đi cùng đò khi mẫu thay thế có nhiều mức chi tiết.
  let blend;
  if (Layer === Ferry) {
    const passenger = new BoxGeometry(0.2, 0.8, 0.2);
    const far = passenger.clone();
    blend = { passenger: attachLevels(passenger, [passenger, far, far, far]) };
  }
  const layer = new Layer(ctx, blend);
  if (planner) layer.plan = (x, z) => planner(x, z, ctx);
  layer.offsets = [[0, 0]];
  const cell = layer.buildCell(cx, cz);
  assert.ok(Object.keys(cell).length, 'ô mẫu phải có vật');
  layer.cache.set(`${cx},${cz}`, cell);
  const camera = { position: new Vector3((cx + 0.5) * layer.cell, 3, (cz + 0.5) * layer.cell) };
  const byType = (read) => Object.fromEntries(Object.entries(cell).map(([type, batch]) => {
    assert.ok(batch.n <= layer.caps[type], type);
    return [type, Array.from({ length: batch.n }, (_, i) => read(type, batch, i))];
  }));
  const rest = byType((type, batch, i) => new Matrix4().fromArray(batch.mats, i * 16));
  const poses = times.map(time => {
    layer.update(camera, time);
    return byType((type, batch, i) => {
      const mesh = layer.meshes[type];
      assert.equal(mesh.count, batch.n, type);
      const m = new Matrix4();
      mesh.getMatrixAt(i, m);
      return m;
    });
  });
  return { rest, poses };
}

const point = m => new Vector3().setFromMatrixPosition(m);
const scale = m => new Vector3().setFromMatrixColumn(m, 0).length();
const timedScale = new Set(['wake', 'fish', 'ripple', 'stoveSteam', 'kilnSmoke', 'smoke', 'steam', 'waterJet', 'butterfly', 'wisp']);

function checkJoints(pairs, rest, reference, current) {
  for (const [child, owner] of Object.entries(pairs ?? {})) {
    assert.ok(rest[child]?.length && rest[owner]?.length, `${owner}/${child}`);
    rest[child].forEach((m, i) => {
      const childOrigin = point(m);
      const distances = rest[owner].map(parent => point(parent).distanceTo(childOrigin));
      const j = distances.indexOf(Math.min(...distances));
      const gap = pose => point(pose[owner][j]).distanceTo(point(pose[child][i]));
      const limit = gap(reference) * sizeOf(owner) + 0.05;
      const actual = gap(current);
      assert.ok(actual <= limit, `${owner}[${j}]/${child}[${i}]: ${actual} > ${limit}`);
    });
  }
}

for (const [Layer, cx, cz, ctx, planner] of samples) {
  test(`${Layer.name} giữ cỡ instance và khoảng cách khớp sau hai lần update`, t => {
    const original = { ...world };
    t.after(() => {
      for (const key of Object.keys(world)) if (!(key in original)) delete world[key];
      Object.assign(world, original);
    });
    Object.assign(world, { W: 4, H: 4, sizeX: 2048, sizeZ: 2048, heights: new Float32Array(16),
      mask0: new Uint8Array(64), mask1: new Uint8Array(64), noise: new Uint8Array(256 * 256 * 4) });

    // Đò đang chạy ở cả hai mốc; cá nhảy ở mốc đầu, vòng sóng hiện ở mốc sau.
    const times = Layer === Ferry || Layer === Fishing ? [6.5, 8] : [1.25, 3.75];
    const saved = { ...SIZE };
    let base;
    try {
      Object.assign(SIZE, { tree: 1, structure: 1, creature: 1 });
      base = frames(Layer, cx, cz, ctx, planner, times);
    } finally {
      Object.assign(SIZE, saved);
    }
    const current = frames(Layer, cx, cz, ctx, planner, times);
    const anchors = {
      ...joints[Layer.name],
      ...(Layer === Pottery && { kilnSmoke: 'kilnChimney' }),
      ...(Layer === Steppe && { smoke: 'yurt' }),
      ...(Layer === Market && { stoveSteam: 'phoStall' }),
    };
    checkJoints(anchors, base.rest, base.rest, current.rest);
    for (const [type, matrices] of Object.entries(current.rest)) {
      matrices.forEach((m, i) => {
        const s = scale(m);
        assert.ok(s >= 0.05 && s <= 50 && Math.abs(s - scale(base.rest[type][i]) * sizeOf(type)) < 1e-5, type);
      });
    }
    current.poses.forEach((pose, frame) => {
      for (const [type, matrices] of Object.entries(pose)) {
        matrices.forEach((m, i) => {
          const s = scale(m), label = `${type}[${i}], t=${times[frame]}, scale=${s}`;
          // Cá và vòng sóng ẩn luân phiên bằng ma trận có scale đúng bằng 0.
          if (Layer === Fishing && (type === 'fish' || type === 'ripple') && !scale(base.poses[frame][type][i])) {
            assert.equal(s, 0, label);
            return;
          }
          assert.ok(s >= 0.05 && s <= 50, label);
          if (!timedScale.has(type)) {
            assert.ok(Math.abs(s - scale(base.poses[frame][type][i]) * sizeOf(type)) < 1e-5, label);
          }
        });
      }
      checkJoints(joints[Layer.name], base.rest, base.poses[frame], pose);
    });
  });
}
