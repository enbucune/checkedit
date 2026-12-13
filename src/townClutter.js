// Trong main.js, import { TownClutter } from './townClutter.js'; sau createWonders đặt const yards = new TownClutter(settlements); scene.add(yards.group); trong updateScene gọi yards.update(camera, time).
import * as THREE from 'three';
import { buildingModels, instancedMaterial, merge, part, swapBlend } from './models.js';
import { inField } from './settlements.js';
import { heightAt, masksAt, mulberry } from './world.js';

const CELL = 16, RANGE = 84;
const CAP = { stone: 1200, fence: 380, pantry: 120, well: 35, cart: 64, beds: 96,
  flowers: 200, laundry: 64, bench: 100, stall: 55, lantern: 140, cargo: 110 };
const WOOD = 0x78563c, BAMBOO = 0xab975f, STONE = 0xa5a39a;
const LINEN = [0xbc6e56, 0x6a9794, 0xc59a57, 0x7784a6];
const PETALS = [0xe7a0a7, 0xe8c56a, 0xbca1c9, 0xf0e1c9];
const EARTH = [0xffeed8, 0xf2f5dc, 0xe4d5c6, 0xfffbef];

function yardModels() {
  const box = (w, h, d, color, x, y, z, tilt = 0) =>
    part(new THREE.BoxGeometry(w, h, d), color, { x, y, z, rx: tilt, tint: 1 });
  const cylinder = (rt, rb, h, color, x, y, z, sides = 8) =>
    part(new THREE.CylinderGeometry(rt, rb, h, sides), color, { x, y, z, tint: 1 });
  const lathe = (profile, color, x, y, z) => part(
    new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 10),
    color, { x, y, z, tint: 1 });
  const tuft = (x, y, z, w, h, d, color, tint = 1) =>
    part(new THREE.IcosahedronGeometry(1).scale(w, h, d), color, { x, y, z, tint });
  const post = (x, z, h) => box(.035, h, .035, WOOD, x, h / 2, z);
  const jar = (x, z, s) => lathe([[.08, 0], [.13, .05], [.15, .16], [.10, .24],
    [.078, .25], [.085, .28], [.061, .28], [.057, .22]].map(([r, h]) => [r * s, h * s]),
    0xa05e42, x, 0, z);
  const fence = [];
  for (const x of [-.32, 0, .32]) {
    fence.push(cylinder(.021, .026, .31, BAMBOO, x, .155, 0, 6));
    for (const y of [.12, .23]) fence.push(cylinder(.030, .030, .026, WOOD, x, y, 0, 6));
  }
  for (const y of [.12, .23]) fence.push(box(.68, .028, .03, BAMBOO, 0, y, -.018));

  const pantry = [jar(-.16, .01, 1), jar(-.02, -.13, .65)];
  for (const [x, y] of [[.09, .052], [.18, .052], [.27, .052], [.14, .13], [.23, .13]]) {
    pantry.push(part(new THREE.CylinderGeometry(.048, .052, .29, 7), WOOD, { x, y, rx: Math.PI / 2, tint: 1 }),
      part(new THREE.CircleGeometry(.043, 7), 0xc59d6e, { x, y, z: .146, tint: 1 }));
  }
  const well = [
    lathe([[.29, 0], [.29, .18], [.31, .20], [.31, .25], [.22, .25], [.22, .08]], STONE, 0, 0, 0),
    cylinder(.221, .221, .015, 0x457b7b, 0, .105, 0), post(-.26, 0, .62), post(.26, 0, .62),
    box(.55, .055, .055, WOOD, 0, .58, 0), cylinder(.009, .009, .29, BAMBOO, .055, .423, .018),
    lathe([[.048, 0], [.065, .09], [.051, .09], [.04, .018]], 0x896647, .055, .23, .018),
  ];
  const cart = [box(.40, .045, .30, WOOD, -.10, .21, 0)];
  for (const z of [-.15, .15]) {
    cart.push(box(.42, .11, .027, 0xa27c53, -.10, .27, z), box(.60, .032, .028, WOOD, .12, .19, z),
      box(.028, .18, .027, WOOD, .15, .09, z));
    const wheelZ = z * 1.2;
    cart.push(part(new THREE.TorusGeometry(.125, .017, 4, 12), 0x514437, { x: -.16, y: .142, z: wheelZ, tint: 1 }));
    for (let i = 0; i < 3; i++) cart.push(part(new THREE.BoxGeometry(.24, .016, .016).rotateZ(i * Math.PI / 3),
      BAMBOO, { x: -.16, y: .142, z: wheelZ, tint: 1 }));
  }
  cart.push(box(.027, .11, .3, WOOD, -.30, .27, 0));
  const beds = [], flowers = [];
  for (const z of [-.105, .105]) {
    beds.push(box(.62, .052, .17, 0x795b44, 0, .022, z));
    for (const x of [-.21, -.07, .07, .21]) beds.push(tuft(x, .082, z, .073, .066, .071, 0x73934f),
      tuft(x + .016, .118, z, .049, .045, .044, 0xa3b96a));
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .062, z = Math.sin(i * 2.4) * .069, h = .14 + (i % 3) * .028;
    flowers.push(tuft(x, .044, z, .079, .063, .069, 0x577c47, 0),
      cylinder(.008, .009, h, 0x627f48, x, h / 2, z, 4),
      tuft(x, h, z, .041, .029, .042, 0xfff4e0), tuft(x, h + .02, z, .017, .014, .017, 0xe9b94f, 0));
  }
  const laundry = [post(-.48, 0, .67), post(.48, 0, .67)];
  for (const side of [-1, 1]) laundry.push(part(new THREE.BoxGeometry(.486, .014, .014).rotateZ(side * .09),
    WOOD, { x: side * .24, y: .634, tint: 1 }));
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * .27, top = .61 + Math.abs(x) * .09, h = [.24, .32, .21][i];
    laundry.push(part(new THREE.BoxGeometry(.20, h, .018), [0xf4e6cd, 0xffffff, 0x899ea5][i],
      { x, y: top - h / 2, tint: i === 1 ? 1 : 0, rx: .06 }));
  }
  const bench = [box(.42, .046, .19, 0xb18b64, -.11, .18, 0),
    ...[-.26, .04].map(x => box(.062, .16, .15, STONE, x, .08, 0)),
    cylinder(.11, .073, .14, 0xa66d4e, .25, .07, 0),
    cylinder(.021, .029, .14, WOOD, .25, .19, 0),
    tuft(.24, .28, 0, .146, .086, .11, 0x678b52), tuft(.30, .35, .01, .093, .065, .079, 0x83a466)];
  const stall = [box(.67, .23, .34, WOOD, 0, .145, 0), box(.72, .04, .38, 0xc59c69, 0, .28, 0)];
  for (const x of [-.32, .32]) for (const z of [-.17, .17]) stall.push(post(x, z, z < 0 ? .81 : .73));
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .157;
    stall.push(part(new THREE.BoxGeometry(.158, .027, .51), i % 2 ? 0xf3e5c8 : 0xffffff,
      { x, y: .774, rx: .20, tint: i % 2 ? 0 : 1 }),
    part(new THREE.BoxGeometry(.158, .084, .019), i % 2 ? 0xf3e5c8 : 0xffffff,
      { x, y: .687, z: .246, tint: i % 2 ? 0 : 1 }),
    tuft(x * .84, .336, .02, .068, .05, .076, i < 2 ? 0xc27c42 : 0x88a156, 0));
  }
  const lantern = [cylinder(.137, .153, .075, STONE, 0, .037, 0, 6),
    cylinder(.06, .08, .24, 0x858980, 0, .18, 0, 6), cylinder(.115, .072, .06, STONE, 0, .32, 0, 4),
    part(new THREE.BoxGeometry(.12, .13, .12), 0xe6bc79, { y: .411, glow: .72 }),
    cylinder(.045, .17, .105, 0x747e74, 0, .524, 0, 4), cylinder(.029, .04, .047, STONE, 0, .60, 0, 6)];
  for (const x of [-.063, .063]) for (const z of [-.063, .063]) lantern.push(box(.019, .14, .019, STONE, x, .413, z));
  const cargo = [];
  for (const [x, y] of [[-.13, .10], [.13, .10], [-.10, .30]]) {
    cargo.push(box(.244, .195, .22, 0xa78159, x, y, 0));
    for (const dx of [-.085, .085]) cargo.push(box(.025, .20, .231, WOOD, x + dx, y, 0));
  }
  cargo.push(tuft(.16, .093, .16, .13, .11, .096, 0xb5a278),
    cylinder(.032, .020, .034, BAMBOO, .16, .20, .16));
  const stone = [part(new THREE.CylinderGeometry(1, .95, .045, 7).scale(.143, 1, .094), STONE, { y: .017, tint: 1 })];
  return Object.fromEntries(Object.entries({ fence, pantry, well, cart, beds, flowers, laundry,
    bench, stall, lantern, cargo, stone }).map(([kind, pieces]) => [kind, merge(pieces)]));
}

// Mặt tiền quay về +Z cục bộ. Độ lệch cửa lấy theo các mẫu nhà cận cảnh.
const DOOR = { house: [-.27, .54], shop: [0, .78], longhouse: [0, .52], adobe: [-.22, .74], tent: [0, .78] };

export function yardLayout(house) {
  const { x, z, kind, size, site, village } = house;
  const rnd = mulberry(Math.imul(Math.round(x * 1024), 73856093) ^ Math.imul(Math.round(z * 1024), 19349663));
  const pick = list => list[Math.floor(rnd() * list.length)];
  let ox = x, oz = z, yaw = house.yaw, centrality = 0;
  if (village) {
    const dx = x - village.x, dz = z - village.z, d = Math.hypot(dx, dz);
    if (d < village.r - 5.5) return [];
    yaw = Math.atan2(dx, dz);
    ox = village.x + Math.sin(yaw) * (village.r + 1.35);
    oz = village.z + Math.cos(yaw) * (village.r + 1.35);
  } else {
    centrality = Math.max(0, 1 - Math.hypot(x - site.wx, z - site.wz) / site.radius);
  }
  const result = [], cs = Math.cos(yaw), sn = Math.sin(yaw);
  const put = (type, u, v, turn = 0, jitter = .10) => {
    const colors = type === 'flowers' ? PETALS : type === 'stall' || type === 'laundry' ? LINEN : EARTH;
    result.push({ type, x: ox + u * cs + v * sn, z: oz - u * sn + v * cs,
      yaw: yaw + turn + (rnd() - .5) * jitter, scale: .86 + rnd() * .22, color: pick(colors) });
  };
  const side = rnd() < .5 ? -1 : 1;
  if (!village) {
    const [doorX, doorZ] = DOOR[kind];
    for (let i = 0; i < 5; i++) put('stone', doorX * size + (rnd() - .5) * .032, doorZ * size + .135 + i * .222, 0, .24);
    put(pick(['flowers', 'flowers', 'lantern']), (doorX + .55) * size, doorZ * size + .24);
  }
  const width = kind === 'longhouse' ? 1.25 : .7;
  const sideX = village ? .64 : width * size + .32;
  put(pick(['beds', 'pantry', 'cargo', 'laundry', 'cart', 'well', 'bench']), side * sideX, .03, Math.PI / 2);
  if (rnd() < .30 + .68 * centrality) {
    put(centrality > .52 && rnd() < .32 ? 'stall' : pick(['bench', 'pantry', 'flowers', 'cargo', 'lantern']),
      -side * sideX, .18, Math.PI / 2);
  }
  if (rnd() < (village ? .42 : .28 + centrality * .46)) {
    const gateX = village ? 0 : DOOR[kind][0] * size;
    for (const s of [-1, 1]) {
      put('fence', gateX + s * .87, 1.14, Math.PI / 2, 0);
      put('fence', gateX + s * .56, 1.56, 0, 0);
    }
  }
  return result;
}

// Hình chữ nhật xoay; w và d là nửa bề rộng và nửa chiều sâu.
function footprint(x, z, yaw, w, d) {
  return { x, z, w, d, c: Math.cos(yaw), s: Math.sin(yaw) };
}

function reach(rect, dx, dz) {
  return Math.abs(dx * rect.c - dz * rect.s) * rect.w + Math.abs(dx * rect.s + dz * rect.c) * rect.d;
}

function overlaps(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const apart = (ux, uz, half) => Math.abs(dx * ux + dz * uz) > half + reach(b, ux, uz);
  if (apart(a.c, -a.s, a.w) || apart(a.s, a.c, a.d)) return false;
  return Math.abs(dx * b.c - dz * b.s) <= b.w + reach(a, b.c, -b.s)
    && Math.abs(dx * b.s + dz * b.c) <= b.d + reach(a, b.s, b.c);
}

class Grid {
  constructor(step) {
    this.step = step;
    this.bins = new Map();
  }

  visit(x, z, rx, rz, visitBin) {
    for (let j = Math.floor((z - rz) / this.step); j <= Math.floor((z + rz) / this.step); j++) {
      for (let i = Math.floor((x - rx) / this.step); i <= Math.floor((x + rx) / this.step); i++) visitBin(i + ',' + j);
    }
  }

  add(item, rx = 0, rz = 0) {
    this.visit(item.x, item.z, rx, rz, key => {
      if (!this.bins.has(key)) this.bins.set(key, []);
      this.bins.get(key).push(item);
    });
  }

  nearby(x, z, radius) {
    const items = new Set();
    this.visit(x, z, radius, radius, key => {
      for (const item of this.bins.get(key) || []) items.add(item);
    });
    return items;
  }
}

function indexSettlement(settlements, homes, solids) {
  // Mesh gốc không có tên. Đối chiếu đỉnh một lần cho mỗi geometry dùng chung.
  const models = buildingModels();
  const kinds = new Map();
  const villages = settlements.clearings.filter(c => !c.noFarm);
  const addSolid = rect => solids.add(rect, reach(rect, 1, 0), reach(rect, 0, 1));
  for (const mesh of settlements.group.children) {
    if (!mesh.isInstancedMesh || !mesh.material.uniforms?.uBuild?.value) continue;
    const g = mesh.geometry;
    if (!kinds.has(g)) {
      const pos = g.attributes.position.array;
      kinds.set(g, Object.keys(DOOR).find(k => {
        const ref = models[k].attributes.position.array;
        return ref.length === pos.length && ref.every((v, i) => v === pos[i]);
      }));
      if (!g.boundingBox) g.computeBoundingBox();
    }
    const kind = kinds.get(g), box = g.boundingBox;
    const w = Math.max(-box.min.x, box.max.x), d = Math.max(-box.min.z, box.max.z);
    const m = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count * 16; i += 16) {
      const x = m[i + 12], z = m[i + 14], yaw = Math.atan2(m[i + 8], m[i + 10]);
      const sx = Math.hypot(m[i], m[i + 2]), sz = Math.hypot(m[i + 8], m[i + 10]);
      addSolid(footprint(x, z, yaw, w * sx, d * sz));
      if (!kind) continue;
      const site = settlements.sites.find(st => Math.hypot(st.wx - x, st.wz - z) <= st.radius + .25);
      const village = !site && villages.find(v => Math.abs(v.x - x) <= v.r && Math.hypot(v.x - x, v.z - z) <= v.r);
      if (site || village) homes.add({ x, z, yaw, kind, size: sx, site, village });
    }
  }
  for (const g of Object.values(models)) g.dispose();
  // Chừa dải đi bộ thực của dân phố, kể cả khi mask đường liên tỉnh bằng 0.
  for (const { a, b } of settlements.streets) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    addSolid(footprint((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -Math.atan2(dz, dx), Math.hypot(dx, dz) / 2, .66));
  }
}

function reserved(rect, clearings) {
  const pad = Math.hypot(rect.w, rect.d);
  return clearings.some(c => {
    if (inField(c, rect.x, rect.z, pad)) return true;
    const dx = Math.abs(c.x - rect.x), dz = Math.abs(c.z - rect.z);
    return c.noFarm ? dx <= c.r + reach(rect, 1, 0) && dz <= c.r + reach(rect, 0, 1)
      : Math.hypot(dx, dz) <= c.r + pad;
  });
}

// Lấy mẫu cả mép chân đế. Đá lát, luống và rào đi theo dốc; đồ đứng dùng chân thấp nhất.
function groundMatrix(rect, item) {
  const { x, z, w, d, c, s } = rect;
  const samples = [];
  for (const v of [-d, 0, d]) for (const u of [-w, 0, w]) {
    const px = x + u * c + v * s, pz = z - u * s + v * c;
    const mask = masksAt(px, pz);
    if (mask.river >= .15 || mask.road >= .2) return null;
    const h = heightAt(px, pz);
    if (h <= .4) return null;
    samples.push(h);
  }
  const conform = item.type === 'stone' || item.type === 'fence' || item.type === 'beds';
  const du = conform ? (samples[5] - samples[3]) / (2 * w) : 0;
  const dv = conform ? (samples[7] - samples[1]) / (2 * d) : 0;
  if (Math.hypot(du, dv) > .36) return null;
  const levels = samples.map((h, i) => h - du * (i % 3 - 1) * w - dv * (Math.floor(i / 3) - 1) * d);
  const y = Math.min(...levels);
  if (Math.max(...levels) - y > (conform ? .02 : .054) * item.scale) return null;
  const k = item.scale;
  return new THREE.Matrix4().set(c * k, 0, s * k, x, du * k, k, dv * k, y - .004,
    -s * k, 0, c * k, z, 0, 0, 0, 1);
}

export class TownClutter {
  constructor(settlements, blend = {}) {
    this.group = new THREE.Group();
    this.group.name = 'TownClutter';
    this.meshes = {};
    this.homes = new Grid(CELL);
    this.solids = new Grid(4);
    this.clearings = settlements.clearings;
    indexSettlement(settlements, this.homes, this.solids);
    const material = instancedMaterial({ fadeStart: 58, fadeEnd: RANGE, roofLines: false });
    for (const [type, g] of Object.entries(swapBlend(yardModels(), blend, { well: 'pWell', stall: 'pStall', cart: 'pBarrow', pantry: 'pJars' }))) {
      g.computeBoundingBox();
      const mesh = new THREE.InstancedMesh(g, material, CAP[type]);
      mesh.name = type;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color());
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.meshes[type] = mesh;
    }
    this.cache = new Map();
    this.wanted = [];
    this.queue = [];
  }

  buildYard(house) {
    const layout = yardLayout(house);
    if (!layout.length) return [];
    const radius = Math.max(...layout.map(p => Math.hypot(p.x - house.x, p.z - house.z))) + 1;
    const solids = [...this.solids.nearby(house.x, house.z, radius)];
    const neighbors = [...this.homes.nearby(house.x, house.z, radius * 2)].filter(h =>
      h !== house && Math.hypot(h.x - house.x, h.z - house.z) <= radius * 2);
    const clearings = this.clearings.filter(c =>
      (Math.abs(c.x - house.x) <= c.r + radius && Math.abs(c.z - house.z) <= c.r + radius)
      || inField(c, house.x, house.z, radius));
    const result = [];
    let pathOpen = true;
    for (const item of layout) {
      const isStone = item.type === 'stone';
      if (isStone && !pathOpen) continue;
      const bounds = this.meshes[item.type].geometry.boundingBox;
      const rect = footprint(item.x, item.z, item.yaw, Math.max(-bounds.min.x, bounds.max.x) * item.scale,
        Math.max(-bounds.min.z, bounds.max.z) * item.scale);
      // Mỗi nhà chỉ dùng phần sân gần nó nhất, kể cả khi hai nhà ở hai ô khác nhau.
      const crossesLot = neighbors.some(h => {
        const dx = h.x - house.x, dz = h.z - house.z;
        const projection = (item.x - house.x) * dx + (item.z - house.z) * dz;
        return projection + reach(rect, dx, dz) >= (dx * dx + dz * dz) / 2;
      });
      if (isStone) pathOpen = false;
      if (crossesLot || reserved(rect, clearings) || solids.some(other => overlaps(rect, other))) continue;
      const matrix = groundMatrix(rect, item);
      if (!matrix) continue;
      if (isStone) pathOpen = true;
      solids.push(rect);
      result.push({ type: item.type, matrix, color: new THREE.Color(item.color) });
    }
    return result;
  }

  update(camera, time) {
    const { x, y, z } = camera.position;
    this.group.visible = y < RANGE || y - Math.max(0, heightAt(x, z)) < RANGE;
    if (!this.group.visible) return;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const moved = cx !== this.cx || cz !== this.cz;
    if (moved) {
      this.cx = cx;
      this.cz = cz;
      const ox = (cx + .5) * CELL, oz = (cz + .5) * CELL;
      const radius = RANGE + CELL * Math.SQRT1_2 + 9;
      const distance = h => Math.hypot(h.x - ox, h.z - oz);
      this.wanted = [...this.homes.nearby(ox, oz, radius)].filter(h => distance(h) <= radius)
        .sort((a, b) => distance(a) - distance(b));
      const keep = new Set(this.wanted);
      for (const h of this.cache.keys()) if (!keep.has(h)) this.cache.delete(h);
      this.queue = this.wanted.filter(h => !this.cache.has(h)).reverse();
    }
    if (!moved && !this.queue.length) return;
    // Ưu tiên nhà gần; chia đợt theo số nhà và thời gian còn lại của khung hình.
    const start = performance.now();
    for (let n = 0; n < 16 && this.queue.length; n++) {
      const h = this.queue.pop();
      this.cache.set(h, this.buildYard(h));
      if (performance.now() - start >= 2) break;
    }
    for (const m of this.group.children) m.count = 0;
    for (const h of this.wanted) {
      const items = this.cache.get(h);
      if (!items) continue;
      for (const { type, matrix, color } of items) {
        const m = this.meshes[type];
        if (m.count >= CAP[type]) continue;
        m.setMatrixAt(m.count, matrix);
        m.setColorAt(m.count++, color);
      }
    }
    for (const m of this.group.children) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      for (const attr of [m.instanceMatrix, m.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, m.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
}
