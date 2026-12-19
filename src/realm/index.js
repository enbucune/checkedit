// Bộ điều phối hệ thống quy hoạch vương quốc 12 bước (vòng 32: bước 1 → 8 → 12, thuần dữ liệu).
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

/** Chạy toàn bộ quy trình 1→8→12 cho một địa hình, tộc và hạt giống (seed). */
export function planRealm({ terrain, race = 'human', seed = 1, purpose: forcedPurpose = null, size = 320, cell = 4 }) {
  const profile = RACE_PROFILE[race] ?? RACE_PROFILE.human;
  const x0 = -size * 0.5;
  const z0 = -size * 0.5;

  // Bước 1: Phân tích địa hình
  const grid = analyzeTerrain({
    height: terrain.height,
    water: terrain.water,
    x0, z0, size, cell,
    maxSlope: profile.maxSlope,
    treeDensity: terrain.treeDensity,
    stoneRichness: terrain.stoneRichness,
    fertility: terrain.fertility,
  });

  // Bước 2: Mục đích hình thành
  const purposeRes = forcedPurpose
    ? { purpose: forcedPurpose, scores: {}, reasons: [`Chỉ định mục đích: ${forcedPurpose}.`] }
    : choosePurpose(grid);

  // Bước 4: Dân số, kinh tế, bán kính suy từ mật độ tộc
  const economy = planEconomy(grid, purposeRes.purpose, profile);

  // Bước 5: Trung tâm quyền lực
  const seat = choosePowerSeat(grid, profile);

  // Bước 6–8: Nếu thiếu lô nhà ở (do địa hình hẹp), tự nới bán kính/đổi sang lưới dày hơn và ghi lý do
  const structRes = chooseStructure(purposeRes.purpose, profile, grid);
  let chosenStruct = structRes.structure;
  let roads, blocks, lots, extraReason = null;
  const attempts = [
    { st: chosenStruct, rMul: 1.0 },
    { st: chosenStruct, rMul: 1.18 },
    { st: 'grid', rMul: 1.15 },
    { st: 'radial', rMul: 1.2 },
  ];
  for (let ai = 0; ai < attempts.length; ai++) {
    const att = attempts[ai];
    const ecoTry = { ...economy, urbanRadius: Math.min(size * 0.46, economy.urbanRadius * att.rMul) };
    roads = buildRoadNetwork(att.st, grid, seat, ecoTry, profile, hashSeed(seed, 'roads'));
    blocks = assignDistricts(grid, seat, roads, purposeRes.purpose, ecoTry, profile, hashSeed(seed, 'districts'));
    lots = subdivideLots(blocks, roads, profile, grid);
    const errs = validatePlan({ grid, profile, economy: ecoTry, roads, lots });
    chosenStruct = att.st;
    if (ai > 0) extraReason = `Nới bố cục (${att.st}, r×${att.rMul}) để đủ lô nhà ở cho ${economy.households} hộ.`;
    if (!errs.some((e) => e.startsWith('Thiếu lô nhà ở'))) break;
  }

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
    structure: chosenStruct,
    roads,
    blocks,
    lots,
    reasons: [
      ...purposeRes.reasons,
      economy.reason,
      seat.reason,
      structRes.reason,
      ...(extraReason ? [extraReason] : []),
    ],
  };

  // Bước 12: Kiểm tra toàn vẹn
  plan.errors = validatePlan(plan);
  return plan;
}
