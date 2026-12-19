// Bước 4: Tính dân số, số hộ, nghề nghiệp, hạn ngạch công trình và BÁN KÍNH ĐÔ THỊ từ sức chứa đất.
// Bán kính SUY TỪ dân số và mật độ tộc, tuyệt đối không đặt tay.

const PURPOSE_BONUS = {
  trade: 1.35,
  port: 1.4,
  agrarian: 1.25,
  mining: 1.15,
  fortress: 1.0,
  sacred: 0.85,
};

export function planEconomy(grid, purpose, profile) {
  const totalHa = (grid.size * grid.size) / 10000;
  const buildableHa = totalHa * Math.max(0.2, grid.stats.buildableRatio);
  const farmlandHa = Math.max(2, buildableHa * grid.stats.fertilityAvg * 2.4);

  // Sức chứa = đất canh tác × năng suất + thưởng giao thương/mục đích, điều chỉnh theo mật độ tộc
  const carrying = farmlandHa * 28 * (PURPOSE_BONUS[purpose] ?? 1) * (0.75 + profile.densityPerHa / 280);
  const population = Math.max(120, Math.round(carrying / 10) * 10);
  const households = Math.max(20, Math.round(population / profile.householdSize));

  // Tỉ trọng lao động theo mục đích
  const jobMix = {
    farm: purpose === 'agrarian' ? 0.50 : purpose === 'sacred' ? 0.30 : 0.32,
    craft: purpose === 'mining' ? 0.22 : 0.20,
    trade: purpose === 'trade' || purpose === 'port' ? 0.22 : 0.10,
    military: purpose === 'fortress' ? 0.22 : 0.08,
    religion: purpose === 'sacred' ? 0.22 : 0.05,
    mining: purpose === 'mining' ? 0.24 : 0.04,
    fishing: purpose === 'port' ? 0.18 : 0.03,
  };
  const sumW = Object.values(jobMix).reduce((a, b) => a + b, 0);
  const jobs = {};
  for (const [k, v] of Object.entries(jobMix)) jobs[k] = Math.round((population * 0.6 * v) / sumW);

  // Hạn ngạch công trình tính từ số hộ và dân số
  const quotas = {
    house: households,
    workshop: Math.max(2, Math.round(jobs.craft / 8)),
    market: Math.max(1, Math.round(population / 320)),
    granary: Math.max(1, Math.round(farmlandHa / 12)),
    barracks: Math.max(1, Math.round(jobs.military / 28)),
    temple: Math.max(1, Math.round(population / 520)),
    inn: Math.max(1, Math.round(jobs.trade / 35)),
    well: Math.max(2, Math.round(households / 22)),
    mine: purpose === 'mining' ? Math.max(1, Math.round(jobs.mining / 20)) : 0,
    dock: purpose === 'port' ? Math.max(1, Math.round(jobs.fishing / 18)) : 0,
  };

  // Bán kính đô thị (mét): từ diện tích = population / densityPerHa (ha) × 10000 m²
  const urbanAreaHa = population / profile.densityPerHa;
  const urbanRadius = Math.max(38, Math.min(grid.size * 0.44, Math.sqrt((urbanAreaHa * 10000) / Math.PI)));

  return {
    population,
    households,
    farmlandHa: +farmlandHa.toFixed(1),
    urbanAreaHa: +urbanAreaHa.toFixed(2),
    urbanRadius: +urbanRadius.toFixed(1),
    jobs,
    quotas,
    reason: `Sức chứa ${farmlandHa.toFixed(1)} ha (${purpose}, ${profile.id}) → ${population} dân / ${households} hộ; mật độ ${profile.densityPerHa} người/ha → bán kính ${urbanRadius.toFixed(1)} m.`,
  };
}
