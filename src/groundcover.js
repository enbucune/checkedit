// Lớp phủ mặt đất gần camera: cỏ, hoa, bụi cây, lau sậy, đá cuội.
import * as THREE from 'three';
import { heightAt, masksAt, mulberry, farmAt, fieldAt } from './world.js';
import { part, merge, instancedMaterial, swapBlend } from './models.js';
import { clearings, inField } from './settlements.js';
import { TieredInstances } from './lodSwitch.js';

const CELL = 24;
const SPACING = 0.68;
const RADIUS = 90;
const DETAIL_RADIUS = 28;
// gần camera đổi sang mẫu Blender chi tiết: bụi dựng trên khung TreeGen, khóm hoa dại anime
const NEAR_SWAP = {
  bush: { radius: 42, pick: (x, z) => (((x * 7.3 + z * 3.1) & 3) === 0 ? 'azaleaGen' : 'bushGen') },
  flower: { radius: 9, pick: () => 'flowerGen' }, // xa hơn thân hoa mảnh bị viền nét phủ đen
  grain: { radius: 26, pick: () => 'grainGen' },
  veg: { radius: 30, pick: () => 'vegGen' },
  reed: { radius: 34, pick: () => 'reedGen' },
  fern: { radius: 26, pick: () => 'fernGen' },
  toadstools: { radius: 26, pick: () => 'shroomGen' },
  wildIris: { radius: 26, pick: () => 'irisGen' },
  agave: { radius: 30, pick: () => 'agaveGen' },
  snowRock: { radius: 34, pick: () => 'snowRockGen' },
  nurseLog: { radius: 30, pick: () => 'logGen' },
  shelfStump: { radius: 30, pick: () => 'stumpGen' },
  bulrush: { radius: 30, pick: () => 'bulrushGen' },
  pebble: { radius: 26, pick: () => 'pebbleGen' },
  // cỏ ba tầng: gần mẫu Blender, giữa lá 3 khúc, xa lá 1 tam giác
  grass: { radius: 16, pick: () => 'grassGen', far: { radius: 34, type: 'grassFar' } },
};
const FAR_TYPES = new Set(Object.values(NEAR_SWAP).filter((s) => s.far).map((s) => s.far.type));
const BUSH_GEN = { bushGen: 'cGenBush', azaleaGen: 'cGenAzalea', flowerGen: 'cGenFlowers', grainGen: 'cGenGrain', vegGen: 'cGenVeg', reedGen: 'cGenReed', fernGen: 'cGenFern', shroomGen: 'cGenShroom', irisGen: 'cGenIris', agaveGen: 'cGenAgave', snowRockGen: 'cGenRockSnow', logGen: 'cGenLog', stumpGen: 'cGenStump', bulrushGen: 'cGenReed', pebbleGen: 'cGenPebbles', grassGen: 'cGenGrass' };
const GEN_BASE = { bushGen: 'bush', azaleaGen: 'bush', flowerGen: 'flower', grainGen: 'grain', vegGen: 'veg', reedGen: 'reed', fernGen: 'fern', shroomGen: 'toadstools', irisGen: 'wildIris', agaveGen: 'agave', snowRockGen: 'snowRock', logGen: 'nurseLog', stumpGen: 'shelfStump', bulrushGen: 'bulrush', pebbleGen: 'pebble', grassGen: 'grass' };
const ACCENTS = { shelfStump: 96, nurseLog: 80, wildIris: 180, fern: 900, toadstools: 320, agave: 480, snowRock: 520, bulrush: 600 };
const CAP = { ...ACCENTS, bushGen: 2500, azaleaGen: 1200, flowerGen: 4000, grainGen: 14000, vegGen: 3000, reedGen: 3000, fernGen: 900, shroomGen: 320, irisGen: 180, agaveGen: 480, snowRockGen: 520, logGen: 80, stumpGen: 96, bulrushGen: 600, pebbleGen: 1500, grassGen: 9000, grain: 70000, veg: 12000, grass: 80000, grassFar: 80000, flower: 9000, bush: 9000, reed: 7000, pebble: 5000 };

function models() {
  // một lá = một tam giác mảnh
  const blade = (x, z, h, lean, ry, color) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.035, 0, 0, 0.035, 0, 0, lean, h, 0], 3));
    return part(g, color, { x, z, ry });
  };
  const tuft = (n, h, spread, color1, color2) =>
    merge(Array.from({ length: n }, (_, i) => {
      const a = i * 2.4;
      return blade(Math.cos(a) * spread * (i / n), Math.sin(a) * spread * (i / n), h * (0.7 + ((i * 7) % 5) / 10), ((i % 3) - 1) * 0.09, a, i % 2 ? color1 : color2);
    }));
  // cỏ anime: lá cong ba khúc thon dần, gốc sẫm ngọn sáng
  const curved = (x, z, h, bend, ry, color, w = 0.045, segs = 3) => {
    const pts = [];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, half = w * (1 - t * 0.92) * 0.5, off = bend * t * t;
      if (k < segs) pts.push([-half + off, h * t, 0], [half + off, h * t, 0]);
      else pts.push([off, h, 0]);
    }
    const idx = [];
    for (let k = 0; k < segs - 1; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    idx.push(2 * (segs - 1), 2 * (segs - 1) + 1, 2 * segs);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.setIndex(idx);
    const out = part(g.toNonIndexed(), color, { x, z, ry });
    const c = out.attributes.color, pos = out.attributes.position;
    for (let i = 0; i < c.count; i++) {
      const k = 0.5 + 0.75 * Math.min(1, pos.getY(i) / h); // gốc tối, ngọn sáng
      c.setXYZ(i, Math.min(1, c.getX(i) * k + 0.04 * k), Math.min(1, c.getY(i) * k + 0.04 * k), c.getZ(i) * k);
    }
    return out;
  };
  const animeTuft = (n, h, spread, cols, segs = 3) =>
    merge(Array.from({ length: n }, (_, i) => {
      const a = i * 2.4, r = spread * Math.sqrt((i + 0.5) / n);
      const hh = h * (0.6 + ((i * 7) % 6) / 10);
      return curved(Math.cos(a) * r, Math.sin(a) * r, hh, (0.05 + ((i * 3) % 4) * 0.03) * (i % 2 ? 1 : -1), a + 1.2, cols[i % cols.length], 0.045, segs);
    }));
  const bloom = (x, z, y) => [
    blade(x, z, y, 0, 0.4, 0x4d7a2c),
    part(new THREE.OctahedronGeometry(0.065, 0), 0xffffff, { x, y, z, tint: 1 }),
  ];
  const shrub = new THREE.IcosahedronGeometry(0.26, 0);
  shrub.scale(1, 0.75, 1);
  // khóm lúa/lúa mì: lá mảnh cao, bông trĩu (màu theo instance: chín vàng hoặc còn xanh)
  const grain = merge([
    ...Array.from({ length: 7 }, (_, i) => {
      const a = i * 2.4, r = 0.05 * (i / 7);
      return blade(Math.cos(a) * r, Math.sin(a) * r, 0.42 + (i % 3) * 0.05, ((i % 3) - 1) * 0.06, a, i % 2 ? 0xd8d4b0 : 0xc8c4a0);
    }),
    ...[0, 2.1, 4.2].map((a) => part(new THREE.ConeGeometry(0.02, 0.1, 4).rotateZ(0.35), 0xe8e0b0, { x: Math.cos(a) * 0.04, y: 0.44, z: Math.sin(a) * 0.04, ry: a })),
  ]);
  // rau: búp lá xoè sát đất
  const leaf = new THREE.OctahedronGeometry(0.09, 0).scale(1.3, 0.45, 0.8);
  const veg = merge([0, 1.26, 2.5, 3.8, 5.0].map((a) => part(leaf.clone().translate(0.06, 0, 0).rotateZ(-0.35), 0x6aa040, { y: 0.06, ry: a })).concat([part(new THREE.IcosahedronGeometry(0.07, 0), 0x8cc058, { y: 0.09 })]));
  return {
    grain,
    veg,
    grass: animeTuft(13, 0.3, 0.22, [0x9cbc52, 0x82a842, 0xb0c860, 0x74983c]),
    // cùng khóm ấy nhưng mỗi lá một tam giác, cho cỏ ở xa (13 thay vì 65 tam giác)
    grassFar: animeTuft(13, 0.3, 0.22, [0x9cbc52, 0x82a842, 0xb0c860, 0x74983c], 1),
    flower: merge([...bloom(0, 0, 0.24), ...bloom(0.17, 0.09, 0.18), ...bloom(-0.12, 0.14, 0.2), ...bloom(0.04, -0.17, 0.16)]),
    // bụi: ba bốn chùm tròn lệch nhau, chùm dưới sẫm, chùm trên sáng
    bush: merge([
      [0, 0.16, 0, 0.24, 0x4a7a2e], [0.2, 0.11, 0.08, 0.17, 0x568a34], [-0.17, 0.1, -0.06, 0.16, 0x44702a], [0.03, 0.27, -0.02, 0.15, 0x6a9c3e],
    ].map(([x, y, z, r, c]) => part(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.8, 1), c, { x, y, z }))),
    reed: merge([tuft(9, 0.75, 0.2, 0x9aa656, 0x7d8c40), part(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 4), 0x6e4a2a, { y: 0.66 })]),
    pebble: merge([part(new THREE.DodecahedronGeometry(0.12, 0), 0x9a9286, { y: 0.04, tint: 1 })]),
  };
}

const FLOWERS = [[1.0, 0.85, 0.12], [0.95, 0.2, 0.25], [0.85, 0.85, 0.9], [0.55, 0.25, 0.85], [1.0, 0.4, 0.62]];

export class GroundCover {
  constructor(accents = {}, inStream = null, gen = {}) {
    this.inStream = inStream;
    const mat = instancedMaterial({ fadeStart: RADIUS * 0.6, fadeEnd: RADIUS * 0.95, sway: 3.5 });
    const rockMat = instancedMaterial({ fadeStart: RADIUS * 0.6, fadeEnd: RADIUS * 0.95 });
    // hoa: chỉ phần cánh nhận màu riêng
    const flowerMat = instancedMaterial({ fadeStart: RADIUS * 0.6, fadeEnd: RADIUS * 0.95 });
    this.group = new THREE.Group();
    this.meshes = {};
    for (const [name, geo] of Object.entries(models())) {
      const m = new THREE.InstancedMesh(geo, name === 'pebble' ? rockMat : name === 'flower' ? flowerMat : mat, CAP[name]);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.count = 0;
      m.frustumCulled = false;
      this.meshes[name] = m;
      this.group.add(m);
    }
    // bụi gần camera: mẫu Blender cGenBush / cGenAzalea, cao bằng bụi thường
    const base = models();
    this.tiered = {};
    for (const [name, blendName] of Object.entries(BUSH_GEN)) {
      const ref = base[GEN_BASE[name]] ?? accents[GEN_BASE[name]];
      if (!ref) continue;
      const geo = swapBlend({ [name]: ref }, gen, { [name]: blendName })[name];
      if (geo === ref) continue;
      const genMat = name === 'flowerGen' ? flowerMat
        : name === 'fernGen' || name === 'shroomGen' || name === 'irisGen' || name === 'agaveGen' || name === 'snowRockGen' || name === 'logGen' || name === 'stumpGen' || name === 'bulrushGen' || name === 'pebbleGen' ? instancedMaterial({ fadeStart: 17, fadeEnd: DETAIL_RADIUS, sway: name === 'shroomGen' || name === 'agaveGen' || name === 'snowRockGen' || name === 'logGen' || name === 'stumpGen' || name === 'pebbleGen' ? 0 : 2.5 }) : mat;
      // mẫu đã duyệt giảm đa giác: mỗi khóm vào đúng mốc khoảng cách của nó
      if (geo.userData.lod) {
        const t = (this.tiered[name] = new TieredInstances(geo, genMat, CAP[name]));
        t.meshes.forEach((m) => this.group.add(m));
        this.meshes[name] = t.meshes[0];
        continue;
      }
      const m = new THREE.InstancedMesh(geo, genMat, CAP[name]);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.count = 0;
      m.frustumCulled = false;
      this.meshes[name] = m;
      this.group.add(m);
    }
    for (const name of Object.keys(ACCENTS)) {
      if (!accents[name]) continue;
      const sway = name === 'fern' || name === 'bulrush' || name === 'wildIris' ? 2.5 : 0;
      const detail = new THREE.InstancedMesh(accents[name], instancedMaterial({ fadeStart: 17, fadeEnd: DETAIL_RADIUS, sway }), CAP[name]);
      detail.setColorAt(0, new THREE.Color());
      detail.count = 0;
      detail.frustumCulled = false;
      this.meshes[name] = detail;
      this.group.add(detail);
    }
    this.cache = new Map();
    this.queue = [];
    this.wanted = [];
    this.key = '';
  }

  buildCell(cx, cz) {
    const rnd = mulberry(((cx * 92837111) ^ (cz * 689287499)) >>> 0);
    const wood = mulberry((cx * 7393 ^ cz * 56479 ^ 0x7719) >>> 0);
    const extra = mulberry((cx * 17389 ^ cz * 99371 ^ 0x4312) >>> 0);
    const by = {};
    const dummy = new THREE.Object3D();
    const push = (type, x, y, z, s, color, random = rnd) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, random() * Math.PI * 2, 0);
      if (this.inStream?.(x, z) || this.avoid?.(x, z)) return;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      const list = (by[type] ||= { m: [], c: [] });
      list.m.push(...dummy.matrix.elements);
      list.c.push(...color);
    };
    const n = Math.floor(CELL / SPACING);
    const step = CELL / n;
    const centre = masksAt((cx + 0.5) * CELL, (cz + 0.5) * CELL);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = cx * CELL + (i + rnd()) * step;
        const z = cz * CELL + (j + rnd()) * step;
        const roll = rnd(), size = 0.7 + rnd() * 0.8, tint = 0.85 + rnd() * 0.3;
        const m = masksAt(x, z);
        if (m.road > 0.25 || m.river > 0.42 || clearings.some((c) => inField(c, x, z) || (c.noFarm && Math.abs(c.x - x) < c.r && Math.abs(c.z - z) < c.r))) continue;
        const h = heightAt(x, z);
        if (h < 0.22 || h > 52) continue;
        // không mọc trên vách dốc
        if (h > 6 && Math.hypot(heightAt(x + 0.8, z) - h, heightAt(x, z + 0.8) - h) > 0.9) continue;
        if (m.forest > .56 && m.cold < .45 && m.desert < .2 && m.flat < .16 && wood() < .009 &&
            farmAt(x, z, m) <= .3 && Math.hypot(heightAt(x + .65, z) - h, heightAt(x, z + .65) - h) < .14) {
          const kind = m.river > .055 ? 'wildIris' : wood() < .54 ? 'shelfStump' : 'nurseLog';
          if (this.meshes[kind]) push(kind, x, h - .046, z, .77 + size * .24, [tint, tint, tint], wood);
        }
        // Dùng chuỗi ngẫu nhiên riêng để giữ nguyên cây cỏ cũ khi thiếu GLB.
        if (m.flat < 0.25 && centre.flat < 0.8 && extra() < 0.065 &&
            Math.hypot(heightAt(x + 0.4, z) - h, heightAt(x, z + 0.4) - h) < 0.17) {
          let kind;
          if (m.cold > 0.55) kind = 'snowRock';
          else if (m.desert > 0.5 && h > 0.5) kind = 'agave';
          else if (m.river > 0.12 || h < 0.42) kind = 'bulrush';
          else if (m.forest > 0.48 && farmAt(x, z, m) <= 0.5) {
            kind = Math.sin(x * 0.73) * Math.cos(z * 0.49) > 0.36 ? 'toadstools' : 'fern';
          }
          if (kind && this.meshes[kind]) push(kind, x, h - 0.022, z, size, [tint, tint, tint], extra);
        }
        const flower = Math.sin(x * 0.19 + Math.sin(z * 0.11) * 2) * Math.sin(z * 0.17 + Math.sin(x * 0.07) * 2);
        if (m.river > 0.12 || h < 0.42) {
          if (roll < 0.55 && m.desert < 0.5) push('reed', x, h - 0.05, z, size * 0.75, [tint, tint, tint]);
        } else if (m.flat > 0.35 || centre.flat > 0.8) {
          if (roll < 0.04) push('grass', x, h - 0.03, z, size * 0.8, [tint, tint, tint]);
        } else if (m.desert > 0.5) {
          if (roll < 0.025) push('grass', x, h - 0.04, z, size * 0.8, [1.7 * tint, 1.25 * tint, 0.8 * tint]);
          else if (roll < 0.04) push('pebble', x, h - 0.02, z, size, [1.2, 0.9, 0.65]);
        } else {
          let col = [tint, tint, tint];
          if (m.red > 0.5) col = [1.55 * tint, 1.05 * tint, 0.75 * tint];
          if (m.cold > 0.5) col = [1.25 * tint, 1.3 * tint, 1.7 * tint];
          // ruộng shader đã vẽ: lúa, lúa mì, rau mọc thẳng theo luống, bờ ruộng để cỏ
          const slope = Math.hypot(heightAt(x + 0.8, z) - h, heightAt(x, z + 0.8) - h) / 0.8;
          const f = slope < 0.35 && farmAt(x, z, m) > 0.5 ? fieldAt(x, z) : null;
          if (f && f.on && f.edge > 0.4) {
            if (f.fr >= 0.55 && f.fr < 0.8) {
              if (roll < 0.05) push('grass', x, h - 0.04, z, size * 0.6, col);
              continue; // ruộng vừa cày
            }
            // dồn vào giữa luống sáng (sọc furrow của shader, chu kỳ 1/1.6)
            const snap = (c) => (Math.floor(c * 1.6) + 0.75) / 1.6;
            const sx = f.axis === 0 ? snap(x) : x, sz = f.axis === 1 ? snap(z) : z;
            const hs = heightAt(sx, sz);
            if (f.fr < 0.55) {
              const ripe = f.fr < 0.3;
              const c = ripe ? [1.15 * tint, 0.82 * tint, 0.26 * tint] : [0.34 * tint, 0.78 * tint, 0.2 * tint];
              const sc = ripe ? 0.9 + size * 0.25 : 0.65 + size * 0.2;
              // hai khóm mỗi điểm, xếp dọc theo luống
              for (const o of [-0.17, 0.17]) {
                const px = f.axis === 0 ? sx : sx + o, pz = f.axis === 1 ? sz : sz + o;
                push('grain', px, heightAt(px, pz) - 0.03, pz, sc, c);
              }
            }
            else if (roll < 0.7) push('veg', sx, hs - 0.02, sz, 0.8 + size * 0.3, [tint, tint, tint]);
            continue;
          }
          if (f && f.on && roll < 0.6) {
            push('grass', x, h - 0.04, z, size * 1.2, col);
            continue;
          }
          if (flower > 0.45 && roll < 0.42 && m.cold < 0.5) push('flower', x, h - 0.03, z, size, FLOWERS[(Math.floor(x / 17) * 3 + Math.floor(z / 17)) & 3 || (rnd() < 0.5 ? 0 : 4)]);
          else if (roll < 0.74) push('grass', x, h - 0.04, z, size * (1 + m.forest * 0.3), col);
          else if (roll < 0.74 + 0.04 + m.forest * 0.16) push('bush', x, h - 0.05, z, size, col);
          else if (roll > 0.992) push('pebble', x, h - 0.02, z, size * 1.4, [tint, tint, tint]);
        }
      }
    }
    const out = {};
    for (const k in by) out[k] = { m: new Float32Array(by[k].m), c: new Float32Array(by[k].c) };
    return out;
  }

  update(camera) {
    const cam = camera.position;
    const above = cam.y - Math.max(heightAt(cam.x, cam.z), 0);
    this.group.visible = above < RADIUS * 0.75;
    if (!this.group.visible) return;
    // tâm vùng phủ đặt lệch về phía trước camera
    const dir = camera.getWorldDirection(this.dir || (this.dir = new THREE.Vector3()));
    const fx = cam.x + dir.x * RADIUS * 0.45, fz = cam.z + dir.z * RADIUS * 0.45;
    const ccx = Math.floor(fx / CELL), ccz = Math.floor(fz / CELL);
    const ax = Math.floor(cam.x / CELL), az = Math.floor(cam.z / CELL);
    const key = `${ccx},${ccz},${ax},${az}`;
    if (key !== this.key) {
      this.key = key;
      const r = Math.ceil((RADIUS * 0.65) / CELL);
      this.wanted = [];
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.hypot(dx, dz) > r + 0.3) continue;
          this.wanted.push({ cx: ccx + dx, cz: ccz + dz, d: Math.hypot(dx, dz), k: `${ccx + dx},${ccz + dz}` });
        }
      }
      // Ưu tiên ô ngay dưới chân, kể cả khi camera nhìn ngang.
      for (const c of this.wanted) c.near = Math.hypot(c.cx - ax, c.cz - az) <= 2.24;
      this.wanted.sort((a, b) => Number(b.near) - Number(a.near) || a.d - b.d);
      this.queue = this.wanted.filter((c) => !this.cache.has(c.k));
      this.dirty = true;
      if (this.cache.size > 200) {
        const keep = new Set(this.wanted.map((c) => c.k));
        for (const k of this.cache.keys()) if (!keep.has(k)) this.cache.delete(k);
      }
    }
    // Chỉ cập nhật nhóm chi tiết khi đi thêm 4 đơn vị (để khóm gần đổi mốc kịp) hoặc ô mới tải xong.
    const moved = !this.detailOrigin || this.detailOrigin.distanceTo(cam) >= 4;
    const start = performance.now();
    while (this.queue.length && performance.now() - start < 4) {
      const c = this.queue.shift();
      this.cache.set(c.k, this.buildCell(c.cx, c.cz));
      this.dirty = true;
    }
    this.since = (this.since || 0) + 1;
    if (this.dirty && (!this.queue.length || this.since > 6)) this.fill(cam);
    else if (moved) this.fill(cam, true);
  }

  fill(cam, onlyDetails = false) {
    if (!onlyDetails) {
      this.dirty = false;
      this.since = 0;
    }
    this.detailOrigin ??= new THREE.Vector3();
    this.detailOrigin.copy(cam);
    const counts = {};
    for (const t of Object.values(this.tiered)) t.begin();
    for (const c of this.wanted) {
      const items = this.cache.get(c.k);
      if (!items) continue;
      for (const type in items) {
        const detail = type in ACCENTS;
        const swap = NEAR_SWAP[type];
        const split = swap && this.meshes[swap.pick(0.5, 0.5)] ? swap : null;
        if (detail ? !c.near : onlyDetails && !split) continue;
        const src = items[type], mesh = this.meshes[type];
        const at = counts[type] || 0;
        if (split) {
          // gần camera: mẫu chi tiết (bụi: 1/4 là đỗ quyên nở hoa), xa: mẫu thường
          for (let i = 0; i < src.m.length; i += 16) {
            const dx = src.m[i + 12] - cam.x, dy = src.m[i + 13] - cam.y, dz = src.m[i + 14] - cam.z;
            let t = type;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < split.radius ** 2) t = split.pick(src.m[i + 12], src.m[i + 14]);
            else if (split.far && d2 > split.far.radius ** 2) t = split.far.type;
            if (!this.meshes[t]) t = type;
            const k = counts[t] || 0;
            if (k >= CAP[t]) continue;
            const j0 = (i / 16) * 3;
            if (this.tiered[t]) {
              if (this.tiered[t].push(src.m, i, src.c, j0, cam)) counts[t] = k + 1;
              continue;
            }
            this.meshes[t].instanceMatrix.array.set(src.m.subarray(i, i + 16), k * 16);
            const j = (i / 16) * 3;
            this.meshes[t].instanceColor.array.set(src.c.subarray(j, j + 3), k * 3);
            counts[t] = k + 1;
          }
          continue;
        }
        if (detail) {
          let next = at;
          for (let i = 0; i < src.m.length && next < CAP[type]; i += 16) {
            const dx = src.m[i + 12] - cam.x, dy = src.m[i + 13] - cam.y, dz = src.m[i + 14] - cam.z;
            if (dx * dx + dy * dy + dz * dz > (DETAIL_RADIUS + 6) ** 2) continue;
            mesh.instanceMatrix.array.set(src.m.subarray(i, i + 16), next * 16);
            const j = (i / 16) * 3;
            mesh.instanceColor.array.set(src.c.subarray(j, j + 3), next++ * 3);
          }
          counts[type] = next;
          continue;
        }
        const n = Math.min(src.c.length / 3, CAP[type] - at);
        if (n <= 0) continue;
        mesh.instanceMatrix.array.set(src.m.subarray(0, n * 16), at * 16);
        mesh.instanceColor.array.set(src.c.subarray(0, n * 3), at * 3);
        counts[type] = at + n;
      }
    }
    for (const t of Object.values(this.tiered)) t.end();
    for (const type in this.meshes) {
      if (this.tiered[type]) continue;
      if (onlyDetails && !(type in ACCENTS) && !(type in NEAR_SWAP) && !(type in BUSH_GEN) && !FAR_TYPES.has(type)) continue;
      const m = this.meshes[type];
      m.count = counts[type] || 0;
      for (const attr of [m.instanceMatrix, m.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, m.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
}
