// Cây, xương rồng, đá mọc theo sinh thái quanh camera (chia ô, có bộ nhớ đệm).
import * as THREE from 'three';
import { world, heightAt, masksAt, regionAt, mulberry, farmAt } from './world.js';
import { clearings, inField } from './settlements.js';
import { treeModels, treeModelsFar, instancedMaterial, swapBlend } from './models.js';
import { TieredInstances } from './lodSwitch.js';
import { SIZE } from './worldScale.js';

const CELL = 64;
const SPACING = 1.62 * Math.sqrt(SIZE.tree) * 0.85; // cây to lên thì thưa ra theo (tán không chồng kín nhau)
const RADIUS = 440;
const NEAR = 100; // trong khoảng này dùng mô hình chi tiết
const CLOSE = 62; // ô gần hơn nữa dùng cây anime dựng trên khung cành TreeGen (public/models/treegen.glb)
// cây sát camera: loại → mẫu Blender; bạch dương và liễu là biến thể của cây lá rộng, ở xa vẽ như 'broad'
const GEN = { broad: 'cGenBroad', maple: 'cGenMaple', blossom: 'cGenBlossom', pine: 'cGenPine', snowPine: 'cGenSnowPine', palm: 'cGenPalm', bamboo: 'cGenBamboo', cypress: 'cGenCypress', rock: 'cGenRock', rockBare: 'cGenRockBare', cactus: 'cGenCactus', birch: 'cGenBirch', willow: 'cGenWillow' };
const BASE = { birch: 'broad', willow: 'broad', rockBare: 'rock' };
const CLOSE_CAP = 6000;
const CAP = { pine: 56000, snowPine: 26000, broad: 68000, palm: 10000, cactus: 3000, rock: 10000, blossom: 7000, maple: 9000, bamboo: 7000, cypress: 14000, giant: 1500 };

// đóng gói sẵn ma trận & màu theo loại để mỗi lần lấp chỉ cần sao chép
function pack(items) {
  const dummy = new THREE.Object3D();
  const by = {};
  for (const it of items) (by[it.type] ||= []).push(it);
  const out = {};
  for (const [type, list] of Object.entries(by)) {
    const m = new Float32Array(list.length * 16), c = new Float32Array(list.length * 3);
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.rot, 0);
      dummy.scale.setScalar(it.s);
      dummy.updateMatrix();
      dummy.matrix.toArray(m, i * 16);
      c.set(it.color, i * 3);
    });
    out[type] = { m, c, n: list.length };
  }
  return out;
}

export class Vegetation {
  constructor(assets = {}, inStream = null, gen = {}) {
    this.inStream = inStream;
    const mat = instancedMaterial({ fadeStart: RADIUS * 0.68, fadeEnd: RADIUS * 0.95, sway: 1 });
    const rockMat = instancedMaterial({ fadeStart: RADIUS * 0.45, fadeEnd: RADIUS * 0.7 });
    this.group = new THREE.Group();
    this.group.userData.sized = true; // cỡ cây áp trong buildCell (worldScale.SIZE.tree)
    const near = treeModels();
    if (assets.elderOak) near.giant = assets.elderOak;
    const ref = { ...near, birch: near.broad, willow: near.broad, rockBare: near.rock };
    const close = Object.fromEntries(Object.entries(swapBlend(ref, gen, GEN)).filter(([k, g]) => GEN[k] && g !== ref[k]));
    // cây sát camera đã duyệt giảm đa giác: mỗi cây vào đúng mốc khoảng cách của nó
    this.tiered = {};
    this.lods = [close, near, treeModelsFar()].map((models, lod) => {
      const meshes = {};
      for (const [name, geo] of Object.entries(models)) {
        if (lod === 0 && geo.userData.lod) {
          const t = (this.tiered[name] = new TieredInstances(geo, name === 'rock' || name === 'rockBare' ? rockMat : mat, CLOSE_CAP));
          t.meshes.forEach((m) => this.group.add(m));
          meshes[name] = t.meshes[0];
          continue;
        }
        const m = new THREE.InstancedMesh(geo, name === 'rock' || name === 'rockBare' ? rockMat : mat, lod ? CAP[name] : CLOSE_CAP);
        m.setColorAt(0, new THREE.Color(1, 1, 1));
        m.count = 0;
        m.frustumCulled = false;
        meshes[name] = m;
        this.group.add(m);
      }
      return meshes;
    });
    this.cache = new Map();
    this.queue = [];
    this.wanted = [];
    this.key = '';
    this.dirty = false;
    this.dir = new THREE.Vector3();
    this.filledDir = new THREE.Vector3();
  }

  buildCell(cx, cz) {
    const rnd = mulberry(((cx * 73856093) ^ (cz * 19349663)) >>> 0);
    const items = [];
    const n = Math.floor(CELL / SPACING);
    const step = CELL / n;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = cx * CELL + (i + rnd()) * step;
        const z = cz * CELL + (j + rnd()) * step;
        const roll = rnd(), pick = rnd(), size = rnd(), rot = rnd() * Math.PI * 2;
        const m = masksAt(x, z);
        if (m.river > 0.2 || m.road > 0.2 || m.flat > 0.45) continue;
        if (clearings.some((c) => (Math.abs(c.x - x) < c.r && Math.abs(c.z - z) < c.r && Math.hypot(c.x - x, c.z - z) < c.r) || inField(c, x, z, 1.5))) continue;
        if (this.avoid?.(x, z)) continue;
        const h = heightAt(x, z);
        if (h < 0.5) continue;
        const meters = h / 0.017;
        const slope = Math.hypot(heightAt(x + 1, z) - h, heightAt(x, z + 1) - h);
        // không mọc giữa ruộng shader đã vẽ; chỉ chừa vài cây lẻ trên bờ
        const farm = m.forest < 0.3 && slope < 0.5 ? farmAt(x, z, m) : 0;
        if (farm > 0.3 && roll > 0.012) continue;
        let type = null, scale = 0.75 + size * 0.75, tint = 0.82 + rnd() * 0.36;
        const region = regionAt(x, z);
        // ngoài rừng: cây mọc thành từng lùm, xen vài cây lẻ
        const grove = Math.sin(x * 0.087 + Math.sin(z * 0.031) * 3) * Math.sin(z * 0.073 + Math.sin(x * 0.043) * 3);
        const density = Math.max(m.forest * 0.95, m.desert > 0.5 ? 0 : grove > 0.22 ? 0.62 : 0.1);
        // loài đặc trưng mọc thành đám (nhiễu tần số thấp)
        const patch = Math.sin(x * 0.047 + Math.sin(z * 0.029) * 2.5) * Math.sin(z * 0.053 + Math.sin(x * 0.019) * 2.5);
        if (m.desert > 0.5) {
          if (roll < 0.006 && slope < 0.6) type = 'cactus';
          else if (roll < 0.02) type = 'rock';
          else if (roll < 0.075 && Math.sin(x * 0.021) * Math.sin(z * 0.027) > 0.86 && h < 12) type = 'palm'; // ốc đảo
        } else if (roll < density && slope < 1.3 && meters < 3600) {
          const cold = m.cold;
          const coastal = region && region.id === 6;
          if (cold > 0.45) type = meters > 1500 || pick < 0.35 ? 'snowPine' : 'pine';
          else if (meters > 1800) type = 'pine';
          else if (coastal && h < 4 && pick < 0.5) type = 'palm';
          else if (region && region.id === 7) type = pick < 0.65 ? 'pine' : 'broad';
          else {
            // rừng hỗn giao: mỗi khoảnh một loài trội (nhiễu tần số thấp), 30% cây xen loài khác
            const mix = Math.sin(x * 0.011 + Math.sin(z * 0.008) * 2.2) * Math.sin(z * 0.013 + Math.sin(x * 0.007) * 2.2);
            if (pick < 0.7) type = mix > 0.45 ? 'pine' : mix > 0.3 ? 'birch' : mix > -0.25 ? 'broad' : mix > -0.45 ? 'cypress' : 'maple';
            else type = ['broad', 'pine', 'birch', 'cypress', 'broad', 'pine'][Math.min(5, Math.floor(((pick - 0.7) / 0.3) * 6))];
            if (type === 'maple' && (region?.id ?? 0) !== 4 && size < 0.88) type = 'broad'; // phong đỏ ngoài vùng 4: lác đác, không phủ cả khoảnh
          }
          if (cold <= 0.45 && meters < 1800) {
            const id = region ? region.id : 0;
            if (id === 4 && (patch > 0.25 || pick > 0.82)) type = 'maple';
            else if (patch > 0.62 && (id === 5 || id === 2) && h < 9 && size > (patch - 0.62) * 0.9) type = 'blossom'; // đào mọc xen, dày dần vào giữa đám
            else if (patch < -0.55 && (id === 2 || id === 6 || id === 5) && h < 8) type = 'bamboo';
            else if (id === 7 && patch > 0.5) type = 'cypress';
            else if (id === 5 && pick > 0.965) type = 'cypress';
            if (type === 'broad' && pick > 0.988) type = 'giant';
          }
          if (m.red > 0.5) tint *= 1.08;
        } else if (slope > 0.8 && roll > 0.965) {
          type = 'rock';
          scale *= 1.4;
        }
        if (!type) continue;
        // mỗi khoảnh rừng một sắc (cây già sẫm, cây non vàng xanh), cây to nhỏ không đều
        const stand = Math.sin(x * 0.031 + Math.sin(z * 0.017) * 2.1) * Math.sin(z * 0.027 + Math.sin(x * 0.013) * 2.3);
        const age = Math.sin(x * 0.11 + z * 0.07) * Math.sin(z * 0.13 - x * 0.05);
        if (type === 'broad' || type === 'pine' || type === 'giant') scale *= 0.86 + age * 0.22 + (rnd() < 0.08 ? 0.35 : 0);
        let color = [tint, tint, tint * 0.95];
        if (type === 'broad' || type === 'giant') {
          const k = stand * 0.5 + 0.5;
          color = [tint * (0.6 + k * 0.5), tint * (0.74 + k * 0.28), tint * (0.86 - k * 0.24)];
          if (age < -0.4) color = color.map((c) => c * 0.8);
          else if (rnd() < 0.05) color = [tint * 1.18, tint * 1.05, tint * 0.6]; // vài cây ngả vàng
        } else if (type === 'pine') {
          const k = stand * 0.5 + 0.5;
          color = [tint * (0.84 + k * 0.12), tint * (0.9 + k * 0.08), tint * (0.95 - k * 0.04)];
        }
        if (type === 'broad' && m.red > 0.5) color = [tint * 1.25, tint * 0.95, tint * 0.7];
        if (type === 'rock') color = m.desert > 0.5 || m.red > 0.5 ? [1.25 * tint, 0.9 * tint, 0.68 * tint] : [tint, tint, tint];
        if (this.inStream?.(x, z)) continue;
        if (type === 'rock' && (m.desert > 0.5 || m.red > 0.5 || m.cold > 0.45)) type = 'rockBare'; // sa mạc, núi tuyết: đá trơn không rêu
        if (type === 'broad') {
          const hash = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
          if (m.river > 0.12 && hash < 0.55) type = 'willow'; // liễu rủ ven sông
          else if (hash > 0.8 && !(m.red > 0.5)) type = 'birch';
        }
        if (type !== 'rock' && type !== 'rockBare') scale *= SIZE.tree;
        items.push({ type, x, y: h - 0.08, z, s: scale, rot, color });
      }
    }
    return pack(items);
  }

  update(camera) {
    const cam = camera.position;
    const high = cam.y > RADIUS * 0.9;
    this.group.visible = !high;
    if (high) return;
    const ccx = Math.floor(cam.x / CELL), ccz = Math.floor(cam.z / CELL);
    const key = `${ccx},${ccz}`;
    if (key !== this.key) {
      this.key = key;
      const r = Math.ceil(RADIUS / CELL);
      this.wanted = [];
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const d = Math.hypot(dx, dz) * CELL;
          if (d > RADIUS + CELL * 0.5) continue;
          this.wanted.push({ cx: ccx + dx, cz: ccz + dz, d, k: `${ccx + dx},${ccz + dz}` });
        }
      }
      this.wanted.sort((a, b) => a.d - b.d);
      this.queue = this.wanted.filter((c) => !this.cache.has(c.k));
      this.dirty = true;
      if (this.cache.size > 600) {
        const keep = new Set(this.wanted.map((c) => c.k));
        for (const k of this.cache.keys()) if (!keep.has(k)) this.cache.delete(k);
      }
    }
    const start = performance.now();
    while (this.queue.length && performance.now() - start < 5) {
      const c = this.queue.shift();
      this.cache.set(c.k, this.buildCell(c.cx, c.cz));
      this.dirty = true;
    }
    camera.getWorldDirection(this.dir);
    if (this.dir.dot(this.filledDir) < 0.99) this.dirty = true;
    this.since = (this.since || 0) + 1;
    if (this.dirty && (!this.queue.length || this.since > 8)) this.fill(camera);
    else if (this.closeOrigin && this.closeOrigin.distanceTo(cam) > 3) this.fillClose(cam);
  }

  // chỉ chia lại cây sát camera vào các mốc (không đụng tới hàng vạn cây xa)
  fillClose(cam) {
    this.closeOrigin.copy(cam);
    for (const t of Object.values(this.tiered)) t.begin();
    for (const [type, src, n] of this.closeItems) {
      const t = this.tiered[type];
      for (let i = 0; i < n; i++) t.push(src.m, i * 16, src.c, i * 3, cam);
    }
    for (const t of Object.values(this.tiered)) t.end();
  }

  // chỉ đưa vào GPU những ô nằm trong tầm nhìn (có nới biên khi xoay)
  fill(camera) {
    this.dirty = false;
    this.since = 0;
    this.filledDir.copy(this.dir);
    const cam = camera.position;
    const halfV = (camera.fov * Math.PI) / 360;
    const halfDiag = Math.atan(Math.tan(halfV) * Math.hypot(1, camera.aspect)) + 0.16;
    const counts = [{}, {}, {}];
    this.closeItems = [];
    this.closeOrigin = (this.closeOrigin || new THREE.Vector3()).copy(cam);
    for (const t of Object.values(this.tiered)) t.begin();
    for (const c of this.wanted) {
      const items = this.cache.get(c.k);
      if (!items) continue;
      const vx = (c.cx + 0.5) * CELL - cam.x, vz = (c.cz + 0.5) * CELL - cam.z;
      const ground = Math.max(heightAt(vx + cam.x, vz + cam.z), 0);
      const vy = ground - cam.y;
      const len = Math.hypot(vx, vy, vz);
      if (len > CELL) {
        const cos = (vx * this.dir.x + vy * this.dir.y + vz * this.dir.z) / len;
        if (Math.acos(Math.min(1, Math.max(-1, cos))) > halfDiag + Math.asin(Math.min(1, (CELL * 0.8) / len))) continue;
      }
      const want = len < CLOSE ? 0 : len < NEAR ? 1 : 2;
      for (const t in items) {
        const src = items[t];
        const lod = want === 0 && this.lods[0][t] && (counts[0][t] || 0) + src.n <= CLOSE_CAP ? 0 : Math.max(1, want);
        const type = lod ? BASE[t] || t : t;
        const mesh = this.lods[lod][type];
        const at = counts[lod][type] || 0;
        const n = Math.min(src.n, (lod ? CAP[type] : CLOSE_CAP) - at);
        if (n <= 0) continue;
        counts[lod][type] = at + n;
        if (lod === 0 && this.tiered[type]) {
          this.closeItems.push([type, src, n]);
          for (let i = 0; i < n; i++) this.tiered[type].push(src.m, i * 16, src.c, i * 3, cam);
          continue;
        }
        mesh.instanceMatrix.array.set(src.m.subarray(0, n * 16), at * 16);
        mesh.instanceColor.array.set(src.c.subarray(0, n * 3), at * 3);
        counts[lod][type] = at + n;
      }
    }
    for (const t of Object.values(this.tiered)) t.end();
    this.lods.forEach((meshes, lod) => {
      for (const type in meshes) {
        if (lod === 0 && this.tiered[type]) continue;
        const m = meshes[type];
        m.count = counts[lod][type] || 0;
        for (const attr of [m.instanceMatrix, m.instanceColor]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, m.count * attr.itemSize);
          attr.needsUpdate = true;
        }
      }
    });
  }
}
