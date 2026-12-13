// Trong main.js, import { Countryside } from './countryside.js'; sau createWonders thêm const countryside = new Countryside(settlements); scene.add(countryside.group); trong updateScene gọi countryside.update(camera, time).
import * as THREE from 'three';
import { farmAt, fieldAt, heightAt, masksAt, mulberry } from './world.js';
import { part, merge, instancedMaterial, swapBlend } from './models.js';
import { inField } from './settlements.js';

const CELL = 16, RANGE = 80, TAU = Math.PI * 2;
const terrain = { heightAt, masksAt, farmAt, fieldAt };
const ring = Array.from({ length: 8 }, (_, i) => [Math.sin(i * TAU / 8), Math.cos(i * TAU / 8)]);
const pick = (list, random) => list[Math.floor(random() * list.length)];
const roadside = ['marker', 'marker', 'tree', 'tree', 'shrine', 'tea', 'wall', 'lantern', 'cart'];
const meadow = ['tree', 'tree', 'boulder', 'boulder', 'wall', 'hay', 'gate', 'shed', 'well',
  'flowers', 'flowers', 'flowers', 'flowers', 'flowers'];
const boundary = ['wall', 'wall', 'gate', 'bridge', 'hay', 'shed', 'well'];
const petals = [0xffcf49, 0xb18ce0, 0xfff3df];
const shades = [0xfff5df, 0xe9ebd9, 0xf1dfcb, 0xffffff, 0xe3e8dd];

// Bán kính bao cả phần nhô ra, trước khi nhân tỷ lệ.
const footprint = { marker: .43, tree: 1.95, shrine: 1, tea: 1.55, wall: .81, lantern: .48,
  cart: 1.55, boulder: 1, hay: .84, gate: 1.14, shed: 1.55, scarecrow: .55, well: .75,
  bridge: 2.58, flowers: .63 };

function rural(m) {
  return m.road < .18 && m.river < .12 && m.forest < .42 && m.desert < .35 && m.flat < .32 && m.cold < .55;
}

// Hướng từ lề vào tim đường, lấy trung bình ở hai khoảng cách.
function roadFacing(x, z, land) {
  let dx = 0, dz = 0;
  for (const [nx, nz] of ring) {
    for (const reach of [3, 6]) {
      const weight = land.masksAt(x + nx * reach, z + nz * reach).road - .33;
      if (weight > 0) { dx += nx * weight / reach; dz += nz * weight / reach; }
    }
  }
  return Math.hypot(dx, dz) > .012 ? Math.atan2(dx, dz) : null;
}

export function planCountrysideCell(cx, cz, settlements, land = terrain) {
  const rnd = mulberry(Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ 0x91d5c7);
  const mx = (cx + .5) * CELL, mz = (cz + .5) * CELL;
  const near = (x, z, r) => Math.abs(mx - x) <= CELL + r && Math.abs(mz - z) <= CELL + r;
  const clearings = settlements.clearings.filter(c => near(c.x, c.z, c.r) || inField(c, mx, mz, CELL));
  const towns = settlements.sites.filter(s => near(s.wx, s.wz, s.radius * 1.2));
  const items = [];

  function place(kind, x, z, yaw, size, color = pick(shades, rnd)) {
    const r = footprint[kind] * size;
    if (towns.some(s => Math.hypot(s.wx - x, s.wz - z) <= s.radius * 1.2 + r)) return;
    if (clearings.some(c => inField(c, x, z, r) || Math.hypot(c.x - x, c.z - z) <= c.r + r ||
      (c.noFarm && Math.abs(c.x - x) <= c.r + r && Math.abs(c.z - z) <= c.r + r))) return;
    let low = land.heightAt(x, z), high = low;
    if (low <= .4 || low > 32 || !rural(land.masksAt(x, z))) return;
    for (const [dx, dz] of ring) {
      const px = x + dx * r, pz = z + dz * r;
      if (!rural(land.masksAt(px, pz))) return;
      const h = land.heightAt(px, pz);
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
    const relief = kind === 'bridge' ? .065 : kind === 'boulder' || kind === 'tree' ? .42 : .16;
    if (low <= .4 || high - low > relief * size) return;
    items.push({ kind, x, y: low, z, yaw, size, color, tone: .9 + rnd() * .16 });
  }

  function populate(kind, x, z, yaw) {
    const size = .84 + rnd() * .32;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    if (kind === 'wall') {
      // Mỗi đoạn tường có chân riêng để men theo mặt đất.
      const n = 3 + Math.floor(rnd() * 4);
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * 1.34 * size;
        place(kind, x + u * c, z - u * s, yaw, size);
      }
    } else if (kind === 'boulder') {
      for (let i = 0; i < 4; i++) {
        const a = yaw + i * 2.4, d = i * .49;
        place(kind, x + Math.cos(a) * d, z + Math.sin(a) * d, a, size * (1.1 - i * .15));
      }
    } else if (kind === 'flowers') {
      const color = pick(petals, rnd), length = 7 + rnd() * 3, width = 1.3 + rnd() * .8;
      for (let i = 0; i < 30; i++) {
        const u = ((i + rnd()) / 30 - .5) * length;
        const v = Math.sin(u * .68) * .55 + (rnd() - .5) * width * Math.sqrt(1 - (2 * u / length) ** 2);
        const px = x + u * c + v * s, pz = z - u * s + v * c;
        const m = land.masksAt(px, pz);
        if (land.farmAt(px, pz, m) > .5 && land.fieldAt(px, pz).on) continue;
        place(kind, px, pz, rnd() * TAU, .77 + rnd() * .49, color);
      }
    } else {
      place(kind, x, z, yaw, size);
    }
  }

  // Ba điểm dò giúp bắt cả hai lề của những con đường hẹp.
  let open = null;
  for (let i = 0; i < 3; i++) {
    const x = mx + (rnd() - .5) * 7, z = mz + (rnd() - .5) * 7;
    const m = land.masksAt(x, z), h = land.heightAt(x, z);
    if (!rural(m) || h <= .4 || h > 32) continue;
    const facing = roadFacing(x, z, land);
    if (facing !== null) {
      populate(pick(roadside, rnd), x, z, facing + (rnd() - .5) * .14);
      if (items.length) return items;
    } else {
      open ??= { x, z, m };
    }
  }
  if (!open || rnd() > .63) return items;
  const { x, z, m } = open;
  if (land.farmAt(x, z, m) > .5) {
    const f = land.fieldAt(x, z);
    if (f.on && f.edge > .45) {
      populate(f.fr >= .55 && f.fr < .8 ? 'hay' : 'scarecrow', x, z, f.axis * Math.PI / 2 + rnd() * .24);
      return items;
    }
    if (f.edge < .45) {
      // Trục X của tường chạy theo tiếp tuyến bờ thửa.
      const dx = land.fieldAt(x + .12, z).edge - land.fieldAt(x - .12, z).edge;
      const dz = land.fieldAt(x, z + .12).edge - land.fieldAt(x, z - .12).edge;
      const yaw = Math.atan2(dx, dz);
      const kind = pick(boundary, rnd);
      populate(kind, x, z, kind === 'bridge' ? yaw + Math.PI / 2 : yaw);
      return items;
    }
  }
  populate(pick(meadow, rnd), x, z, rnd() * TAU);
  return items;
}

const wood = 0x715037, dark = 0x503d2d, straw = 0xc69e59, stone = 0x989687;
const box = (w, h, d, color, x, y, z, tilt = 0) =>
  part(new THREE.BoxGeometry(w, h, d).rotateZ(tilt), color, { x, y, z, tint: 1 });
const drum = (rt, rb, h, sides, color, x, y, z) =>
  part(new THREE.CylinderGeometry(rt, rb, h, sides), color, { x, y, z, tint: 1 });
const lump = (w, h, d, color, x, y, z) =>
  part(new THREE.IcosahedronGeometry(1).scale(w, h, d), color, { x, y, z, tint: 1 });
const roof = (w, h, d, color, y) =>
  part(new THREE.CylinderGeometry(.26, 1, h, 4).rotateY(Math.PI / 4).scale(w / Math.SQRT2, 1, d / Math.SQRT2),
    color, { y, tint: 1 });

function oxCart() {
  const parts = [box(1.05, .12, .60, wood, -.56, .39, 0), box(.15, .09, .82, dark, -.62, .33, 0)];
  for (const side of [-1, 1]) {
    const z = side * .36;
    parts.push(part(new THREE.TorusGeometry(.29, .041, 4, 12), dark, { x: -.62, y: .32, z, tint: 1 }));
    for (let i = 0; i < 3; i++) parts.push(box(.54, .032, .04, wood, -.62, .32, z, i * Math.PI / 3));
    parts.push(box(1.06, .17, .055, 0xa37a4c, -.56, .53, side * .28),
      box(1.20, .045, .048, wood, .52, .44, side * .22));
    for (const x of [.53, .93]) parts.push(box(.092, .32, .085, 0x825b3b, x, .15, side * .13));
    parts.push(part(new THREE.ConeGeometry(.047, .24, 5).rotateZ(-side * .6), 0xd4c4a2,
      { x: 1.16, y: .73, z: side * .13, rx: side * .75 }));
  }
  parts.push(lump(.44, .24, .23, 0x9d7045, .73, .42, 0), lump(.19, .20, .17, 0x90613c, 1.13, .55, 0),
    lump(.105, .11, .14, 0x73543d, 1.30, .49, 0), box(.1, .09, .58, dark, .95, .56, 0),
    lump(.35, .23, .25, 0xc8a567, -.65, .58, 0), lump(.23, .16, .2, 0xd4b47a, -.29, .54, .03));
  return merge(parts);
}

function flowerClump() {
  const parts = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4, d = .47 * Math.sqrt(i / 10);
    const x = Math.cos(a) * d, z = Math.sin(a) * d, h = .24 + (i % 4) * .045;
    const stem = new THREE.BufferGeometry();
    stem.setAttribute('position', new THREE.Float32BufferAttribute([
      -.025, -.06, 0, .025, -.06, 0, 0, h, 0, 0, .05, 0, .105, .17, .025, .045, .07, 0,
    ], 3));
    parts.push(part(stem, 0x648343, { x, z, ry: a }));
    const fan = [];
    for (let j = 0; j < 10; j++) {
      const point = k => {
        const angle = a + k * TAU / 10, r = k % 2 ? .052 : .102;
        return [r * Math.cos(angle), k % 2 ? .016 : .045, r * Math.sin(angle)];
      };
      fan.push(0, 0, 0, ...point(j + 1), ...point(j));
    }
    const bloom = new THREE.BufferGeometry();
    bloom.setAttribute('position', new THREE.Float32BufferAttribute(fan, 3));
    parts.push(part(bloom, 0xffffff, { x, y: h, z, tint: 1 }));
  }
  return merge(parts);
}

function models() {
  const shelter = [
    roof(2.50, .49, 1.65, straw, 1.54), roof(2.55, .11, 1.7, 0xb39154, 1.28),
    box(.72, .07, .16, wood, 0, 1.81, 0),
  ];
  for (const x of [-.97, .97]) for (const z of [-.58, .58])
    shelter.push(drum(.052, .072, 1.51, 6, wood, x, .63, z));
  const well = [];
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    well.push(part(new THREE.BoxGeometry(.29, .45, .16), i % 3 ? stone : 0xb1a99a,
      { x: .42 * Math.sin(a), y: .16, z: .42 * Math.cos(a), ry: a, tint: 1 }));
  }
  well.push(drum(.39, .39, .03, 10, 0x426965, 0, .095, 0),
    ...[-.46, .46].map(x => box(.09, 1.29, .10, wood, x, .58, 0)),
    box(1.14, .095, .11, dark, 0, 1.20, 0), box(.023, .73, .023, straw, .12, .80, 0),
    drum(.14, .11, .20, 8, wood, .12, .39, 0));
  // Hai bờ đất nổi ôm lấy mương tưới dưới cầu.
  const bridge = [box(.67, .14, 4.8, 0x648580, 0, .026, 0)];
  for (const side of [-1, 1]) {
    bridge.push(lump(.39, .23, 2.56, 0x857754, side * .49, .015, 0),
      box(.22, .34, .91, dark, side * .83, .05, 0),
      box(2.02, .09, .10, wood, 0, .17, side * .31));
  }
  for (let i = -4; i <= 4; i++) bridge.push(box(.205, .075, .92 - (i % 2) * .025,
    i % 3 ? 0xa38359 : 0xb7986a, i * .219, .244, 0));
  return {
    beam: box(1, 1, 1, 0xffffff, 0, 0, 0),
    stone: part(new THREE.DodecahedronGeometry(1).rotateZ(.13), 0xffffff, { tint: 1 }),
    tree: merge([drum(.12, .28, 1.98, 7, dark, 0, .90, 0),
      box(.16, 1.36, .18, wood, -.36, 1.70, .05, .64), box(.18, 1.31, .18, wood, .37, 1.86, 0, -.71),
      lump(1.17, .77, 1.05, 0x608249, -.73, 2.42, .06), lump(1.13, .83, .98, 0x73934f, .75, 2.56, -.16),
      lump(1.30, .96, 1.14, 0x86a459, .04, 3.01, .14), lump(.74, .48, .78, 0x506f40, .05, 2.24, .65)]),
    shrine: merge([box(1.32, .24, 1.04, stone, 0, .05, 0), box(1, .81, .71, 0xb99d7a, 0, .52, -.07),
      box(.69, .60, .035, 0x573d32, 0, .54, .30), lump(.15, .24, .10, 0xc29b63, 0, .52, .34),
      roof(1.48, .42, 1.12, 0x985744, 1.10), box(.45, .085, .10, 0xcb9660, 0, 1.33, 0),
      drum(.11, .08, .15, 7, 0x957047, 0, .23, .42)]),
    shelter: merge(shelter),
    lantern: merge([drum(.25, .37, .27, 6, stone, 0, .075, 0), drum(.14, .18, .76, 6, stone, 0, .55, 0),
      drum(.28, .19, .14, 6, stone, 0, .94, 0),
      part(new THREE.BoxGeometry(.30, .29, .30), 0xe5c898, { y: 1.11, glow: .85 }),
      ...[-.16, .16].flatMap(x => [-.16, .16].map(z => box(.055, .33, .055, dark, x, 1.11, z))),
      roof(.65, .22, .65, 0x767d71, 1.37), lump(.09, .10, .09, stone, 0, 1.52, 0)]),
    cart: oxCart(),
    hay: merge([drum(.69, .78, .65, 9, straw, 0, .25, 0), drum(.49, .71, .37, 9, 0xd6b86e, 0, .70, 0),
      drum(.065, .52, .44, 9, 0xe1c278, 0, 1.08, 0), drum(.035, .045, .26, 5, wood, 0, 1.29, 0)]),
    scarecrow: merge([box(.065, 1.29, .075, wood, 0, .56, 0), box(.99, .055, .07, wood, 0, .94, 0, .055),
      drum(.17, .25, .42, 5, 0x778e95, 0, .79, 0),
      ...[-1, 1].map(s => box(.26, .145, .14, 0x829aa0, s * .25, .91, 0, s * -.17)),
      lump(.15, .17, .15, straw, 0, 1.15, 0), drum(.035, .27, .17, 8, 0xc9a66b, 0, 1.33, 0),
      box(.075, .22, .065, 0xa95842, .11, .94, .12, .22)]),
    well: merge(well), bridge: merge(bridge), flowers: flowerClump(),
  };
}

// Gỗ xẻ và đá hộc dùng chung cho cổng, tường, cột mốc và nội thất.
function assemblies(geos) {
  const piece = (mesh, color = 0xffffff, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, tilt = 0) => {
    const local = new THREE.Matrix4().makeRotationZ(tilt);
    local.scale(new THREE.Vector3(sx, sy, sz)).setPosition(x, y, z);
    return { mesh, local, color: new THREE.Color(color) };
  };
  const beam = (...args) => piece('beam', ...args);
  const rock = (...args) => piece('stone', ...args);
  const types = Object.fromEntries(Object.keys(geos).map(k => [k, [piece(k)]]));
  types.boulder = [rock(0x8e9282, 0, .23, 0, .98, .87, .77, -.16)];
  types.wall = [
    rock(0x848374, -.34, .10, 0, .45, .31, .30), rock(0x9c9987, .34, .10, 0, .44, .32, .28, .06),
    rock(0xaaa391, -.50, .34, 0, .24, .19, .22), rock(0x929580, .02, .35, 0, .41, .19, .24, -.08),
    rock(0x899179, .49, .35, 0, .26, .19, .21),
  ];
  types.marker = [
    rock(0x949183, 0, .045, 0, .39, .22, .30), beam(0xb0ac97, 0, .39, 0, .39, .85, .26),
    rock(0xbcb9a1, 0, .80, 0, .23, .16, .16), beam(0xa5563e, 0, .68, .137, .34, .065, .018),
    beam(0x66665b, -.035, .46, .137, .025, .19, .02), beam(0x66665b, .049, .48, .137, .024, .13, .02),
  ];
  types.gate = [
    ...[-.97, .97].map(x => beam(dark, x, .42, 0, .15, 1.12, .18)),
    ...[.29, .71].map(y => beam(0x9a7954, 0, y, 0, 1.89, .11, .09)),
    beam(wood, 0, .5, .065, 1.85, .095, .07, .24),
  ];
  types.tea = [piece('shelter'),
    beam(wood, 0, .46, -.22, 1.64, .09, .52), beam(0x9e704a, 0, .23, -.34, 1.31, .46, .22),
    beam(wood, .05, .25, .56, 1.03, .08, .21),
    ...[-.32, .42].map(x => beam(dark, x, .095, .56, .14, .28, .19)),
    rock(0x956d4f, -.39, .66, -.21, .17, .18, .16), rock(0x624a3c, -.39, .82, -.21, .09, .035, .09),
    ...[.05, .24, .43].map(x => beam(0xe8d6ad, x, .55, -.06, .078, .073, .078)),
  ];
  types.shed = [piece('shelter'),
    ...[.25, .55, .85].flatMap(y => [beam(0x977b57, 0, y, -.58, 2, .18, .07),
      ...[-.97, .97].map(x => beam(wood, x, y, 0, .08, .12, 1.18))]),
    beam(wood, -.55, .43, .58, .86, .11, .08), piece('hay', 0xe2d1a9, -.53, 0, -.03, .50, .55, .50),
  ];
  return types;
}

const capacity = { beam: 1200, stone: 1800, tree: 160, shrine: 100, shelter: 140, lantern: 120,
  cart: 100, hay: 180, scarecrow: 160, well: 100, bridge: 100, flowers: 1500 };

// Lấy cả ô có thể lọt vào tầm nhìn khi camera đi sát cạnh ô hiện tại.
const offsets = [];
const reach = Math.ceil(RANGE / CELL);
for (let dz = -reach; dz <= reach; dz++) {
  for (let dx = -reach; dx <= reach; dx++) {
    if (CELL * Math.hypot(Math.max(0, Math.abs(dx) - 1), Math.max(0, Math.abs(dz) - 1)) < RANGE)
      offsets.push({ dx, dz, distance: dx * dx + dz * dz });
  }
}
offsets.sort((a, b) => a.distance - b.distance);

export class Countryside {
  constructor(settlements, blend = {}) {
    this.settlements = settlements;
    this.group = new THREE.Group();
    this.group.name = 'Countryside';
    // mẫu Blender cận cảnh (props.glb) thay cho bản dựng bằng mã nếu có
    const geos = swapBlend(models(), blend, { shrine: 'pShrine', scarecrow: 'pScarecrow', well: 'pWell', cart: 'pBarrow' });
    this.types = assemblies(geos);
    this.meshes = {};
    const material = instancedMaterial({ fadeStart: 56, fadeEnd: RANGE, roofLines: false });
    for (const [key, geo] of Object.entries(geos)) {
      const mesh = new THREE.InstancedMesh(geo, material, capacity[key]);
      mesh.name = key;
      mesh.setColorAt(0, new THREE.Color());
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      this.meshes[key] = mesh;
      this.group.add(mesh);
    }
    this.cache = new Map();
    this.root = new THREE.Object3D();
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
  }

  buildCell(cx, cz) {
    const batches = {};
    for (const item of planCountrysideCell(cx, cz, this.settlements)) {
      this.root.position.set(item.x, item.y, item.z);
      this.root.rotation.y = item.yaw;
      this.root.scale.setScalar(item.size);
      this.root.updateMatrix();
      for (const p of this.types[item.kind]) {
        const b = batches[p.mesh] ??= { matrices: [], colors: [] };
        this.matrix.multiplyMatrices(this.root.matrix, p.local).toArray(b.matrices, b.matrices.length);
        this.color.setHex(item.color).multiply(p.color).multiplyScalar(item.tone).toArray(b.colors, b.colors.length);
      }
    }
    for (const b of Object.values(batches)) {
      b.matrices = new Float32Array(b.matrices);
      b.colors = new Float32Array(b.colors);
    }
    return batches;
  }

  update(camera, time) {
    const { x, y, z } = camera.position;
    this.group.visible = y - Math.max(0, heightAt(x, z)) < RANGE;
    if (!this.group.visible) return;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const moved = cx !== this.cx || cz !== this.cz;
    if (moved) {
      this.cx = cx;
      this.cz = cz;
      this.wanted = offsets.map(({ dx, dz }) => ({ x: cx + dx, z: cz + dz, key: `${cx + dx},${cz + dz}` }));
      const keep = new Set(this.wanted.map(c => c.key));
      for (const k of this.cache.keys()) if (!keep.has(k)) this.cache.delete(k);
      this.queue = this.wanted.filter(c => !this.cache.has(c.key));
    }
    if (!moved && !this.queue.length) return;
    const start = performance.now();
    for (let i = 0; i < 4 && this.queue.length; i++) {
      const c = this.queue.shift();
      this.cache.set(c.key, this.buildCell(c.x, c.z));
      if (performance.now() - start >= 2) break;
    }
    for (const mesh of this.group.children) mesh.count = 0;
    for (const c of this.wanted) {
      const batches = this.cache.get(c.key);
      if (!batches) continue;
      for (const key in batches) {
        const mesh = this.meshes[key], b = batches[key];
        const n = Math.min(b.colors.length / 3, capacity[key] - mesh.count);
        if (!n) continue;
        mesh.instanceMatrix.array.set(b.matrices.subarray(0, n * 16), mesh.count * 16);
        mesh.instanceColor.array.set(b.colors.subarray(0, n * 3), mesh.count * 3);
        mesh.count += n;
      }
    }
    for (const mesh of this.group.children) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
}
