// Bước 9 (Vòng 33 B1): Ngữ pháp kiến trúc thuần dữ liệu (không three.js) cho 5 tộc.
// Mọi chiều cao lấy từ STRUCTURES trong src/worldScale.js, đổi sang đơn vị thế giới bằng toUnits(m, race).
import { STRUCTURES, toUnits } from '../worldScale.js';
import { mulberry32, hashSeed } from './rng.js';

// Ánh xạ chức năng lô → khoá chuẩn trong worldScale.js STRUCTURES
const FUNC_TO_KIND = {
  house: 'house',
  rockHouse: 'house',
  temple: 'temple',
  barracks: 'barracks',
  market: 'stall',
  granary: 'granary',
  workshop: 'furnace',
  palace: 'greatHall',
  noble: 'house',
  common: 'house',
  poor: 'hut',
  service: 'house',
};

const RACE_GRAMMAR = {
  human: {
    roofs: ['gable', 'hip'],
    wallCols: ['#c8bfa8', '#b8a890', '#d4cab6', '#a89a84', '#c2b29a'],
    roofCols: ['#8e3c2c', '#7a3424', '#a44834', '#6e3a28', '#984e32'],
    trimCols: ['#4a3624', '#5c422c', '#3d2c1e'],
    featurePool: ['chimney', 'balcony', 'lantern', 'dormer', 'shutter'],
    floors: [1, 3],
    pitch: [0.55, 0.78],
  },
  elf: {
    roofs: ['cone', 'spire'],
    wallCols: ['#dce4dc', '#ced8ce', '#e6e0cc', '#c8d6cc', '#d4dcd4'],
    roofCols: ['#4e7c58', '#5c8c64', '#3f6a4a', '#6c9868', '#4a7664'],
    trimCols: ['#b8c4c0', '#8fa892', '#c8c8bc'],
    featurePool: ['vine', 'balcony', 'lantern', 'archTrim', 'leafCanopy'],
    floors: [1, 4],
    pitch: [0.75, 1.05],
  },
  orc: {
    roofs: ['thatch', 'gable'],
    wallCols: ['#524a42', '#5c5046', '#66584a', '#48423b', '#6e5c4c'],
    roofCols: ['#8e4e2c', '#7a3c22', '#9c5a34', '#a3261e', '#6e3a20'],
    trimCols: ['#3b2a1c', '#4a3220', '#e0d4b8'],
    featurePool: ['spikes', 'tusks', 'banner', 'skull', 'totem'],
    floors: [1, 2],
    pitch: [0.35, 0.52],
  },
  dwarf: {
    roofs: ['flat', 'hip'],
    wallCols: ['#625c54', '#565048', '#70685e', '#4c4640', '#7a7266'],
    roofCols: ['#9c783c', '#826230', '#48443e', '#b08844', '#5c5650'],
    trimCols: ['#c8a84e', '#3b3631', '#a8843c'],
    featurePool: ['chimney', 'buttress', 'archDoor', 'rune', 'bronzeTrim'],
    floors: [1, 3],
    pitch: [0.18, 0.32],
  },
  undead: {
    roofs: ['spire', 'gable'],
    wallCols: ['#2c2832', '#36303c', '#26222a', '#403a48', '#302a36'],
    roofCols: ['#523c6c', '#3c2e50', '#62487e', '#2e2638', '#48385c'],
    trimCols: ['#d4ccb8', '#6a6274', '#b8ae9a'],
    featurePool: ['buttress', 'ruinedEdge', 'skull', 'gargoyle', 'pointedArch'],
    floors: [1, 3],
    pitch: [0.85, 1.15],
  },
};

function jitterHex(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((n >> 16) & 255) + amount);
  const g = clamp(((n >> 8) & 255) + amount);
  const b = clamp((n & 255) + amount);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Sinh mô tả kiến trúc thuần dữ liệu cho 1 lô đất theo tộc và chức năng. */
export function designBuilding(lot, race = 'human', func = null, seed = 1) {
  const fn = func ?? lot.func ?? 'house';
  const kind = FUNC_TO_KIND[fn] ?? 'house';
  const g = RACE_GRAMMAR[race] ?? RACE_GRAMMAR.human;
  const rng = mulberry32(hashSeed(seed, `bldg_${lot.id}`));

  const [hMin, hMax] = STRUCTURES[kind] ?? STRUCTURES.house;
  const rawH = hMin + (hMax - hMin) * (0.18 + rng() * 0.64);
  const worldH = toUnits(rawH, race);

  // Số tầng theo tộc và loại công trình
  let floors = g.floors[0] + Math.floor(rng() * (g.floors[1] - g.floors[0] + 1));
  if (kind === 'stall' || kind === 'hut' || kind === 'granary') floors = 1;
  if (lot.district === 'noble' && race === 'human') floors = Math.max(2, floors);

  // Phân chia chiều cao tường và mái (tổng = rawH trong bảng mét thiết kế, khớp auditScale)
  const roofFrac = fn === 'temple' ? 0.36 : (g.roofs[0] === 'flat' ? 0.14 : 0.28 + rng() * 0.08);
  const wallH = +(rawH * (1 - roofFrac)).toFixed(2);
  const roofH = +(rawH * roofFrac).toFixed(2);

  // Diện tích móng (trừ lề nhẹ bên trong lô)
  const pad = 0.72 + rng() * 0.16;
  const w = +Math.max(2.6, Math.min(lot.w * pad, 14)).toFixed(2);
  const d = +Math.max(2.6, Math.min(lot.d * pad, 14)).toFixed(2);

  const roofType = fn === 'temple' && race !== 'dwarf'
    ? 'spire'
    : g.roofs[Math.floor(rng() * g.roofs.length)];
  const pitch = +(g.pitch[0] + rng() * (g.pitch[1] - g.pitch[0])).toFixed(2);

  // Chọn 2–3 chi tiết đặc trưng không trùng lặp để đảm bảo độ đa dạng cao (≤ 15% trùng hệt)
  const featCount = 1 + Math.floor(rng() * 3);
  const features = [];
  for (let i = 0; i < featCount; i++) {
    const f = g.featurePool[Math.floor(rng() * g.featurePool.length)];
    if (!features.includes(f)) features.push(f);
  }
  // Lệch nhẹ yaw ±4° cho sinh động tự nhiên
  const yawJitter = (rng() - 0.5) * ((8 * Math.PI) / 180);
  const shade = Math.round((rng() - 0.5) * 28);

  return {
    lotId: lot.id,
    race,
    func: fn,
    kind,
    cx: lot.cx,
    cz: lot.cz,
    footprint: { w, d },
    floors,
    totalH: +rawH.toFixed(2),
    worldH: +worldH.toFixed(3),
    wallH,
    roof: { type: roofType, h: roofH, pitch },
    material: {
      wall: jitterHex(g.wallCols[Math.floor(rng() * g.wallCols.length)], shade),
      roof: jitterHex(g.roofCols[Math.floor(rng() * g.roofCols.length)], shade),
      trim: g.trimCols[Math.floor(rng() * g.trimCols.length)],
    },
    features,
    yaw: +(lot.doorYaw + yawJitter).toFixed(4),
    doorAt: [+(lot.cx + Math.sin(lot.doorYaw) * d * 0.5).toFixed(2), +(lot.cz + Math.cos(lot.doorYaw) * d * 0.5).toFixed(2)],
  };
}

/** Chuỗi chữ ký để đo % công trình trùng hệt (kind, floors, roof, features, kích thước làm tròn 0.5). */
export function buildingSignature(b) {
  const r = (v) => (Math.round(v * 2) / 2).toFixed(1);
  return `${b.kind}|${b.floors}|${b.roof.type}|${r(b.footprint.w)}x${r(b.footprint.d)}|${b.material.wall}|${b.features.slice().sort().join(',')}`;
}
