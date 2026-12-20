// Quy tắc tỉ lệ chung cho CẢ THẾ GIỚI (docs/quy-tac-the-gioi.md).
// Bảng tính bằng MÉT thật; đổi sang đơn vị thế giới bằng toUnits(). Người cao 1,8 là thước đo; mọi loài, cây, công trình lấy cỡ từ bảng này,
// không phóng to "cho dễ thấy". Kiểm tra bằng tools/worldScale.test.js.

export const HUMAN = 1.8;

// Thước đo của thế giới lấy theo CÂY CHUNG (anh chốt 20/12/2026): cây thông chung cao ~2,7 đơn vị (đo 2,3–3,8).
//  - Người cao bằng 1/3 cây → 1,8 m ≈ 0,9 đơn vị → UNITS_PER_M = 0,5.
//  - Orc cao tối đa bằng cây: các tộc to có hệ số riêng RACE_SCALE (orc 1,5 → orc 2,1 m ≈ 1,6 đơn vị ≈ 0,6 cây).
// Cây chung giữ nguyên, không phóng to cây.
export const TREE_UNITS = 2.7;
export const UNITS_PER_M = 0.5;
export const RACE_SCALE = { human: 1, elf: 1, dwarf: 1, lizard: 1, mermaid: 1, fairy: 1, orc: 1.5, giant: 1 };

/** Đổi mét thật sang đơn vị thế giới. */
export const toUnits = (m, race = 'human') => m * UNITS_PER_M * (RACE_SCALE[race] ?? 1);

// [cao tối thiểu, cao tối đa] (m) — chiều cao khi đứng / tới đỉnh vai với thú bốn chân, tới ngọn với cây
export const SPECIES = {
  // — các tộc người
  person: [1.6, 1.9], // người thường
  elf: [1.8, 2.0], // tiên: cao gầy
  orc: [1.9, 2.3], // orc: to vạm vỡ
  dwarf: [1.2, 1.45], // người lùn
  lizard: [1.8, 2.1], // người thằn lằn
  mermaid: [1.6, 2.0], // người cá (thân trên + đuôi)
  fairy: [0.15, 0.3], // tiên nhỏ có cánh
  giant: [6, 9], // người khổng lồ

  // — thú lớn
  mammoth: [3.4, 4.2],
  elephant: [2.8, 3.4],
  rhino: [1.6, 2.0], // tê giác lông
  camel: [1.9, 2.3],
  horse: [1.5, 1.75],
  buffalo: [1.5, 1.8],
  cow: [1.3, 1.6],
  bear: [1.0, 1.5], // bốn chân; đứng thẳng ~2,5
  polarbear: [1.3, 1.6],
  tiger: [0.9, 1.1],
  deer: [1.0, 1.3],
  boar: [0.8, 1.0],
  warg: [1.0, 1.3], // sói khổng lồ cho orc cưỡi
  wolf: [0.7, 0.85],
  panda: [0.7, 0.9],
  sheep: [0.7, 0.9],
  croc: [0.4, 0.6], // dài 4–5
  // — thú nhỏ
  fox: [0.35, 0.45],
  monkey: [0.4, 0.6],
  rabbit: [0.2, 0.3],
  penguin: [0.6, 1.0],
  // — chim, côn trùng, cá (cao/thân)
  crane: [1.2, 1.5],
  flamingo: [1.0, 1.4],
  egret: [0.8, 1.0],
  peacock: [0.9, 1.2],
  duck: [0.3, 0.45],
  frog: [0.05, 0.1],
  butterfly: [0.05, 0.1],
  bee: [0.015, 0.03],
  dragonfly: [0.05, 0.1],
  fish: [0.2, 0.6],
  dolphin: [2.0, 3.0], // dài
  whale: [15, 25], // dài
  // — sinh vật huyền thoại
  wyvern: [3, 5],
  phoenix: [1.5, 2.5],
  dragon: [8, 14],

  // — cây cỏ
  pine: [12, 25], // thông, tùng
  broadleaf: [8, 18], // cây lá rộng
  giantTree: [30, 50], // cây cổ thụ khổng lồ (đa, cây tiên)
  palm: [8, 15],
  fruitTree: [3, 6], // táo, cam, đào
  bamboo: [8, 15],
  sunflower: [1.5, 3],
  bush: [0.8, 2.5],
  rice: [0.6, 1.2],
  grass: [0.1, 0.6],
  reed: [1.5, 3],
  mushroom: [0.05, 0.3], // nấm thường; nấm phát sáng tộc tiên 2–5
};

// Công trình (cao) — cửa cao ≥ 2,2 để người đi qua
export const STRUCTURES = {
  tent: [3, 5],
  stall: [2.6, 4],
  hut: [3.5, 6],
  house: [5, 9],
  longhouse: [10, 16],
  greatHall: [16, 24],
  barracks: [6, 10],
  watchtower: [12, 20],
  temple: [10, 25],
  pagoda: [20, 40],
  castleKeep: [25, 45],
  fortress: [40, 60],
  arena: [14, 18], // tường; mặt bằng ngoài 80–90 × 64–72
  furnace: [9, 12],
  granary: [5, 9],
  windmill: [12, 18],
  waterwheel: [6, 10],
  bridge: [4, 10],
  wall: [6, 12],
  gate: [8, 14],
  menhir: [4, 8],
  torii: [6, 10],
};

// Thứ tự phải giữ (cao trung bình tăng dần)
export const ORDER = ['fox', 'person', 'mammoth', 'tent', 'house', 'pine', 'greatHall', 'fortress'];

const mid = ([a, b]) => (a + b) / 2;
const table = (k) => SPECIES[k] ?? STRUCTURES[k];

/** Chiều cao chuẩn (giữa khoảng) của một loài hay công trình. */
export function heightOf(kind) {
  const r = table(kind);
  if (!r) throw new Error(`worldScale: chưa có cỡ chuẩn cho "${kind}"`);
  return mid(r);
}

/** Hệ số scale để một mẫu cao modelHeight đạt cỡ chuẩn của kind (vary ∈ [-1,1] chọn trong khoảng). */
export function scaleFor(kind, modelHeight, vary = 0) {
  const [a, b] = table(kind);
  const t = (vary + 1) / 2;
  return (a + (b - a) * Math.min(1, Math.max(0, t))) / modelHeight;
}

/** Cao thật có nằm trong khoảng chuẩn không (cho test). tol: dung sai tương đối. */
export function fits(kind, height, tol = 0.08) {
  const [a, b] = table(kind);
  return height >= a * (1 - tol) && height <= b * (1 + tol);
}

// Logic bố trí chung (dùng trong test và khi đặt vật)
export const RULES = {
  doorMin: 2.2, // cửa tối thiểu
  roadClear: 0.35, // khoảng hở tối thiểu giữa vật và mép đường
  sinkMax: 0.3, // chân vật được chìm tối đa
  floatMax: 0.15, // chân vật được hở khỏi đất tối đa
  treeSpacing: (h) => h * 0.45, // cây cao h cần cách cây khác ≥ 0,45h
};

/**
 * Soát tỉ lệ một vương quốc: items = [{ kind, height, race? }] với height là chiều cao THẾ GIỚI (đơn vị).
 * Trả danh sách lỗi (rỗng = đạt). Mọi vương quốc mới phải đi qua hàm này trong test của nó.
 * Luật cứng ngoài bảng: người ≈ 1/3 cây; mọi sinh vật của tộc không cao quá cây trừ khi bảng cho phép (giant, mammoth...).
 */
export function auditScale(items, tol = 0.12) {
  const errors = [];
  for (const { kind, height, race = 'human', name = kind } of items) {
    const r = SPECIES[kind] ?? STRUCTURES[kind];
    if (!r) { errors.push(`${name}: "${kind}" chưa có trong bảng worldScale`); continue; }
    const k = UNITS_PER_M * (RACE_SCALE[race] ?? 1);
    const lo = r[0] * k * (1 - tol), hi = r[1] * k * (1 + tol);
    if (height < lo || height > hi) errors.push(`${name}: cao ${height.toFixed(2)} ngoài khoảng ${lo.toFixed(2)}–${hi.toFixed(2)} (${kind}, tộc ${race})`);
  }
  return errors;
}

// Mỗi vương quốc / kinh đô đăng ký ở đây: tên → tộc. Test tools/worldScale.test.js đòi mỗi mục có test auditScale riêng.
export const KINGDOMS = { orcCapital: 'orc' };

// ===================== HỆ SỐ KÍCH THƯỚC CHUNG CỦA CẢ THẾ GIỚI =====================
// Đổi một số ở đây là cả thế giới đổi theo (anh chốt 20/12/2026: cây ×2,4, công trình ×0,85, giống loài ×0,75).
//  - tree: cây rừng (vegetation.js) và cây trong mọi khu (sakura, tùng thiêng, tre, đa, cây ăn trái...)
//  - structure: nhà, chùa, quán, hàng rào, đồ vật... (mặc định cho mọi loại có tên chưa xếp nhóm)
//  - creature: người mọi tộc và thú
// Áp ở ba chỗ: CellScatter.buildCell (các khu), Vegetation (rừng), applyWorldSize(scene) trong main.js (mọi InstancedMesh còn lại).
// Kinh đô orc (orcCapital) và vương quốc realm có tỉ lệ riêng đã kiểm bằng test → không đụng.
export const SIZE = { tree: 2.4, structure: 0.85, creature: 0.75 };
// Thử nhanh không sửa code: thêm ?size=cây,công trình,giống loài vào đường dẫn (vd ?size=1,1,1 là cỡ cũ)
if (typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search).get('size');
  if (q) q.split(',').map(Number).forEach((v, i) => { if (v > 0) SIZE[['tree', 'structure', 'creature'][i]] = v; });
}

const TREE_NAMES = new Set([
  'tree', 'pine', 'snowPine', 'broad', 'maple', 'blossom', 'palm', 'bamboo', 'cypress', 'birch', 'willow', 'cactus',
  'sakura', 'castleSakura', 'petals', 'castlePetals', 'sacredTree', 'sacredCedar', 'momiji', 'niwaki', 'banyanTree',
  'bambooClump', 'bambooYoung', 'appleTree', 'orangeTree', 'peachTree', 'deadtree', 'snag', 'splitSnag', 'beeTree', 'sapling', 'hazel', 'world_tree',
]);
// ('giant' là người khổng lồ của races; cây cổ thụ 'giant' trong rừng do Vegetation tự nhân SIZE.tree)
const CREATURE_NAMES = new Set([
  // người
  'person', 'monk', 'worshipper', 'miko', 'pilgrim', 'teaPicker', 'sunHatGirl', 'shepherd', 'festivalKid', 'dancerIn', 'dancerOut',
  'samurai', 'ninja', 'basketShopper', 'mother', 'runningChild', 'shoulderCarrier', 'bikePusher', 'ferryman', 'basketCarrier',
  'passenger', 'buffaloRider', 'bridgeKid', 'washer', 'elder', 'cyclist', 'coracleRower', 'coracleCaster', 'saltRaker', 'saltCarrier',
  'potter', 'carrier', 'angler', 'hermit', 'bather', 'ArmySoldiers', 'ArmyImperialGuard', 'ArmyOfficers', 'ArmyArchers', 'ArmyGenerals',
  // thú
  'goat', 'dog', 'buffalo', 'egret', 'egretStanding', 'egretFlying', 'egretFlight', 'sleepingDog', 'bathingMonkey', 'seatedMonkey',
  'koi', 'deer', 'camel', 'turtle', 'packHorse', 'packCamel', 'cow', 'dolphin',
  // quân đội, các tộc (races.js), thú hoang (wildlife.js) — soát bởi Anti 20/12/2026
  'soldier', 'imperialGuard', 'officer', 'archer', 'general',
  'elf', 'orc', 'dwarf', 'lizard', 'mermaid', 'fairy', 'giant', 'warg',
  'tiger', 'panda', 'bear', 'polarbear', 'wolf', 'fox', 'boar', 'rabbit', 'elephant', 'monkey', 'penguin', 'flamingo',
  'croc', 'scorpion', 'peacock', 'frog', 'duckling',
  // người và thú đi lại của Life (tên 'life_…' để không lẫn với ngựa/cừu/vịt ghép mảnh ở steppe, critters)
  'life_person', 'life_cow', 'life_buffalo', 'life_sheep', 'life_deer', 'life_horse', 'life_camel', 'life_duck', 'life_dolphin',
]);
// Công trình bị regex KEEP bắt nhầm (flow·basin·stack)
const STRUCTURE_EXACT = new Set(['flowerStall', 'haystack', 'potBasin', 'life_cart', 'life_sampan']);
// Không co giãn: vật bám mặt đất/mặt nước (đặt theo địa hình), và các con ghép nhiều mảnh có khớp tính sẵn (co từng mảnh sẽ rời ra)
const KEEP = /pool|paddy|pond|moat|ishigaki|bank|dock|pier|bridge|span|plank|flow|foam|ripple|wake|surface|yard|ground|gravel|step|paver|trail|ruts|puddle|cobble|lily|lotus|leaf|litter|drift|tracks|scorch|cable|line|string|garland|cord|spill|basin|rim|water|jet|steam|smoke|mesa|root|arch|stack|seaArch|block|beam|face|kite|stag|sheep|horse|planter|scarecrow|sunflower|^bee$|^beeBody|^beeWing|butterfly|dragonfly|^fish$|^fishSplash|^fishRipple|duck|wisp|flame|petal|^spout$|^wing[LR]$|^windmill$|^blades$|^flag$|^crop$/i; // cối xay + cánh quạt, cờ trên tháp: đặt khớp nhau theo cỡ gốc
// Các nhịp và lớp phủ này được đo theo địa hình hoặc theo hai điểm neo cố định.
const KEEP_EXACT = new Set([
  'wheel', 'pile', 'panSalt', 'panBrine',
  'woodenFence', 'fencePost', 'fenceRails', 'vinePost', 'grapeVine',
  // phủ mặt đất (soát bởi Anti)
  'lane', 'stairs', 'pathStone', 'fallenLeaves', 'sand', 'mossSlab', 'scree', 'stoneDust', 'pebbles', 'frogPad',
  // con ghép mảnh: cá voi + cột nước, rồng + chân, wyvern/phượng + cánh
  'life_whale', 'life_spout', 'life_wingL', 'life_wingR', 'loong_head', 'loong_body', 'loong_leg', 'wyvern', 'phoenix',
]);
// Những mảnh có khớp nằm ngay trong hình học phải lấy cỡ của vật chủ.
const PART_OWNER = new Map([
  ['puntingPole', 'ferryman'], ['harrow', 'buffalo'], ['lanternLines', 'yagura'],
  ['choppingArm', 'fishStall'], ['ladlingArm', 'phoStall'],
  ['hitchingPost', 'horse'], ['stoneTools', 'stoneStack'], ['floweringVines', 'arch'],
  ['bambooSpout', 'waterJet'], ['snow', 'rim'],
]);

/** Hệ số kích thước của một loại theo tên (1 = giữ nguyên). */
export function sizeOf(name) {
  if (!name) return 1;
  name = PART_OWNER.get(name) ?? name;
  if (TREE_NAMES.has(name)) return SIZE.tree;
  if (CREATURE_NAMES.has(name)) return SIZE.creature;
  if (STRUCTURE_EXACT.has(name)) return SIZE.structure;
  if (KEEP_EXACT.has(name) || KEEP.test(name)) return 1;
  return SIZE.structure;
}

/**
 * Co giãn mọi InstancedMesh có tên dưới root (trừ nhánh đã tự áp: userData.sized) quanh gốc mẫu — đáy mẫu ở y≈0 nên vẫn chạm đất.
 * Bỏ qua mẫu không đặt đáy ở gốc (lún sâu < -0,6 hay nổi > 0,5: hồ, vách, rễ địa hình). Trả thống kê để soát sót.
 */
export function applyWorldSize(root) {
  const done = new WeakSet();
  const stat = { tree: 0, structure: 0, creature: 0, keep: 0, unnamed: 0 };
  const visit = (o) => {
    if (o.userData?.sized || /^(orcCapital|realm3d_)/.test(o.name || '')) return; // kinh đô orc, realm: tỉ lệ riêng đã kiểm bằng test
    if (o.isInstancedMesh) {
      const g = o.geometry;
      if (!o.name) stat.unnamed++;
      else if (!done.has(g)) {
        done.add(g);
        g.computeBoundingBox();
        const s = sizeOf(o.name);
        const y0 = g.boundingBox.min.y;
        if (s === 1 || y0 < -0.6 || y0 > 0.5) stat.keep++;
        else {
          g.scale(s, s, s);
          g.computeBoundingSphere();
          const owner = PART_OWNER.get(o.name) ?? o.name;
          stat[TREE_NAMES.has(owner) ? 'tree' : CREATURE_NAMES.has(owner) ? 'creature' : 'structure']++;
        }
      }
    }
    for (const c of o.children) visit(c);
  };
  visit(root);
  return stat;
}
