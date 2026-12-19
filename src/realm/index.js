// Bộ điều phối hệ thống quy hoạch vương quốc 12 bước (vòng 33: bước 1→12, cân nhà theo dân số + motte + kiến trúc).
import { analyzeTerrain } from './terrain.js';
import { RACE_PROFILE } from './profiles.js';
import { choosePurpose } from './purpose.js';
import { planEconomy } from './economy.js';
import { choosePowerSeat } from './power.js';
import { chooseStructure, buildRoadNetwork } from './roads.js';
import { assignDistricts } from './districts.js';
import { subdivideLots } from './lots.js';
import { validatePlan } from './validate.js';
import { hashSeed } from './rng.js';

export { syntheticTerrain } from './terrain.js';
export { RACE_PROFILE } from './profiles.js';
export { STRUCTURES, isGraphConnected } from './roads.js';
export { DISTRICT_COLORS } from './districts.js';
export { mulberry32, hashSeed } from './rng.js';
export { designBuilding, buildingSignature } from './architecture.js';

const GARDEN_KINDS = ['garden', 'yard', 'field', 'pasture'];

// Cân bằng chính xác số nhà ở theo ceil(hộ / householdsPerLot) và gán đúng hạn ngạch công trình chức năng
function balanceLotsAndQuotas(lots, economy, profile) {
  const hhPerLot = profile.householdsPerLot ?? 1.4;
  const demand = Math.ceil(economy.households / hhPerLot);
  const funcCounts = { workshop: 0, market: 0, granary: 0, barracks: 0, temple: 0 };
  const surplusConverted = [];

  // 1. Khởi tạo lại tất cả lô built thành nhà ở hoặc đất chức năng
  for (const lot of lots) {
    lot.func = lot.empty ? 'garden' : (lot.housing ? 'house' : lot.district);
    lot.empty = lot.func === 'garden';
  }

  // 2. Gán đúng hạn ngạch công trình chức năng từ các lô ưu tiên (không phải đất trống)
  const wantMap = [
    ['temple', ['religion', 'noble', 'common']],
    ['barracks', ['military', 'common']],
    ['market', ['market', 'service', 'common']],
    ['granary', ['storage', 'farm', 'common']],
    ['workshop', ['industry', 'mining', 'common']],
  ];
  const taken = new Set();
  for (const [fn, prefs] of wantMap) {
    const need = economy.quotas[fn] ?? 0;
    for (const pref of prefs) {
      if (funcCounts[fn] >= need) break;
      for (const lot of lots) {
        if (funcCounts[fn] >= need) break;
        if (taken.has(lot.id) || lot.district !== pref) continue;
        lot.func = fn;
        lot.housing = false;
        lot.empty = false;
        taken.add(lot.id);
        funcCounts[fn]++;
      }
    }
    // Nếu vẫn thiếu, lấy thêm bất kỳ lô trống nào chưa gán
    for (const lot of lots) {
      if (funcCounts[fn] >= need) break;
      if (taken.has(lot.id)) continue;
      lot.func = fn;
      lot.housing = false;
      lot.empty = false;
      taken.add(lot.id);
      funcCounts[fn]++;
    }
  }

  // 3. Cân số lô nhà ở đúng theo demand (lô thừa đổi thành garden/yard/field/pasture có reason)
  const avail = lots.filter((l) => !taken.has(l.id));
  let builtHouses = 0;
  for (let i = 0; i < avail.length; i++) {
    const lot = avail[i];
    if (builtHouses < demand) {
      lot.housing = true;
      lot.empty = false;
      lot.func = profile.id === 'dwarf' ? 'rockHouse' : 'house';
      builtHouses++;
    } else {
      const gKind = GARDEN_KINDS[i % GARDEN_KINDS.length];
      lot.housing = false;
      lot.empty = true;
      lot.func = gKind;
      lot.reason = 'dư so với dân số';
      surplusConverted.push(lot.id);
    }
  }

  return { demand, builtHouses, surplusCount: surplusConverted.length, funcCounts };
}

/** Chạy toàn bộ quy trình 1→8→12 cho một địa hình, tộc và hạt giống (seed). */
export function planRealm({ terrain, race = 'human', seed = 1, purpose: forcedPurpose = null, size = 320, cell = 4 }) {
  const profile = RACE_PROFILE[race] ?? RACE_PROFILE.human;
  const x0 = -size * 0.5;
  const z0 = -size * 0.5;

  const grid = analyzeTerrain({
    height: terrain.height,
    water: terrain.water,
    x0, z0, size, cell,
    maxSlope: profile.maxSlope,
    treeDensity: terrain.treeDensity,
    stoneRichness: terrain.stoneRichness,
    fertility: terrain.fertility,
  });

  const purposeRes = forcedPurpose
    ? { purpose: forcedPurpose, scores: {}, reasons: [`Chỉ định mục đích: ${forcedPurpose}.`] }
    : choosePurpose(grid);

  const economy = planEconomy(grid, purposeRes.purpose, profile);
  const seat = choosePowerSeat(grid, profile, economy);

  const structRes = chooseStructure(purposeRes.purpose, profile, grid);
  let chosenStruct = structRes.structure;
  let roads, blocks, lots, extraReason = null;
  const hhPerLot = profile.householdsPerLot ?? 1.4;
  const demand = Math.ceil(economy.households / hhPerLot);
  const q = economy.quotas;
  const funcNeed = (q.workshop ?? 0) + (q.market ?? 0) + (q.granary ?? 0) + (q.barracks ?? 0) + (q.temple ?? 0);
  const attempts = [
    { st: chosenStruct, rMul: 1.0 },
    { st: chosenStruct, rMul: 1.18 },
    { st: 'grid', rMul: 1.15 },
    { st: 'radial', rMul: 1.2 },
    { st: 'grid', rMul: 1.32 },
  ];
  for (let ai = 0; ai < attempts.length; ai++) {
    const att = attempts[ai];
    const ecoTry = { ...economy, urbanRadius: Math.min(size * 0.46, economy.urbanRadius * att.rMul) };
    roads = buildRoadNetwork(att.st, grid, seat, ecoTry, profile, hashSeed(seed, 'roads'));
    blocks = assignDistricts(grid, seat, roads, purposeRes.purpose, ecoTry, profile, hashSeed(seed, 'districts'));
    lots = subdivideLots(blocks, roads, profile, grid);
    chosenStruct = att.st;
    if (ai > 0) extraReason = `Nới bố cục (${att.st}, r×${att.rMul}) để đủ lô cho ${demand} nhà ở + ${funcNeed} công trình chức năng.`;
    if (lots.length >= demand + funcNeed) break;
  }

  const balance = balanceLotsAndQuotas(lots, economy, profile);

  const plan = {
    seed,
    race: profile.id,
    terrainKind: terrain.kind ?? 'custom',
    grid,
    profile,
    purpose: purposeRes.purpose,
    purposeScores: purposeRes.scores,
    economy,
    seat,
    terrainEdits: seat.terrainEdits ?? [],
    structure: chosenStruct,
    roads,
    blocks,
    lots,
    balance,
    funcCounts: balance.funcCounts,
    reasons: [
      ...purposeRes.reasons,
      economy.reason,
      seat.reason,
      structRes.reason,
      `Cân bằng dân số: ${balance.builtHouses}/${balance.demand} nhà ở, ${balance.surplusCount} lô dư đổi thành vườn/sân/ruộng.`,
      ...(extraReason ? [extraReason] : []),
    ],
  };

  plan.errors = validatePlan(plan, { strictQuotas: true });
  return plan;
}
