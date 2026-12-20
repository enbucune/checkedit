// Khung chung rải đồ vật quanh camera theo ô lưới: mỗi ô có kế hoạch xác định (plan), dựng dần vài ô mỗi khung hình,
// gom vào InstancedMesh theo loại. Lớp con chỉ cần đưa hình (geos), sức chứa (caps) và hàm plan(cx, cz) → [{type,x,y,z,yaw,s,sy,tint}].
import * as THREE from 'three';
import { heightAt } from './world.js';
import { instancedMaterial, swapBlend } from './models.js';
import { sizeOf } from './worldScale.js';

export const TAU = Math.PI * 2;
export const RING8 = Array.from({ length: 8 }, (_, i) => [Math.sin((i * TAU) / 8), Math.cos((i * TAU) / 8)]);

// Độ chênh cao trong bán kính r: dùng để tránh đặt đồ lên vách dốc.
export function relief(x, z, r, land = { heightAt }) {
  let lo = land.heightAt(x, z), hi = lo;
  for (const [dx, dz] of RING8) {
    const h = land.heightAt(x + dx * r, z + dz * r);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  return { lo, hi, d: hi - lo };
}

export class CellScatter {
  // anim: { loại: { pivot: [x,y,z] (tâm quay trong hệ của mẫu), spin: rad/giây quanh trục Z, spinY: quanh trục đứng, pulse: biên độ phập phồng } }
  constructor({ name, geos, blend = {}, swap = {}, caps, cell = 20, range = 90, fade = 64, sway = 0, anim = {} }) {
    this.anim = anim;
    this.live = {};
    this.group = new THREE.Group();
    this.group.name = name;
    this.group.userData.sized = true; // cỡ chung áp theo từng loại trong buildCell (worldScale.SIZE)
    this.sizes = {};
    this.cell = cell;
    this.range = range;
    this.caps = caps;
    this.meshes = {};
    this.cache = new Map();
    this.queue = [];
    this.wanted = [];
    const reach = Math.ceil(range / cell);
    this.offsets = [];
    for (let dz = -reach; dz <= reach; dz++)
      for (let dx = -reach; dx <= reach; dx++)
        if (cell * Math.hypot(Math.max(0, Math.abs(dx) - 1), Math.max(0, Math.abs(dz) - 1)) < range) this.offsets.push([dx, dz]);
    const solid = instancedMaterial({ fadeStart: fade, fadeEnd: range, roofLines: false });
    const soft = sway ? instancedMaterial({ fadeStart: fade, fadeEnd: range, sway, roofLines: false }) : solid;
    const all = swapBlend(geos, blend, swap, true);
    for (const [type, geo] of Object.entries(all)) {
      const mesh = new THREE.InstancedMesh(geo, geos[type]?.userData.sway ? soft : solid, caps[type]);
      mesh.name = type;
      mesh.setColorAt(0, new THREE.Color());
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      this.meshes[type] = mesh;
      this.group.add(mesh);
    }
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
  }

  // lớp con ghi đè
  // Vòng tròn bao các vật của ô (cx, cz), hoặc null; lưu tạm để lớp cây hỏi lại nhanh.
  footprint(cx, cz) {
    const key = `${cx},${cz}`;
    this.rings ??= new Map();
    if (!this.rings.has(key)) {
      const items = this.plan(cx, cz);
      let ring = null;
      if (items.length) {
        const x = items.reduce((a, p) => a + p.x, 0) / items.length, z = items.reduce((a, p) => a + p.z, 0) / items.length;
        ring = { x, z, r: Math.max(...items.map(p => Math.hypot(p.x - x, p.z - z))) + 3 };
      }
      this.rings.set(key, ring);
    }
    return this.rings.get(key);
  }

  // Điểm (x, z) có nằm trong vòng bao của một cụm nào không (xét ô chứa nó và 8 ô quanh).
  occupiedAt(x, z) {
    const cx = Math.floor(x / this.cell), cz = Math.floor(z / this.cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ring = this.footprint(cx + dx, cz + dz);
        if (ring && Math.hypot(ring.x - x, ring.z - z) < ring.r) return true;
      }
    }
    return false;
  }

  plan() {
    return [];
  }

  buildCell(cx, cz) {
    const items = this.plan(cx, cz);
    const out = {};
    for (const it of items) {
      if (!this.meshes[it.type]) continue;
      (out[it.type] ||= []).push(it);
    }
    const batches = {};
    for (const [type, list] of Object.entries(out)) {
      const mats = new Float32Array(list.length * 16), cols = new Float32Array(list.length * 3);
      list.forEach((it, i) => {
        const s = (it.s ?? 1) * (this.sizes[type] ??= sizeOf(type));
        this._e.set(it.rx || 0, it.yaw || 0, it.rz || 0);
        this._m.compose(this._v.set(it.x, it.y, it.z), this._q.setFromEuler(this._e), this._s.set(s, s * (it.sy ?? 1), s));
        this._m.toArray(mats, i * 16);
        this._c.set(it.color ?? 0xffffff).multiplyScalar(it.tint ?? 1).toArray(cols, i * 3);
      });
      // vật chuyển động: giữ vị trí, hướng, cỡ để dựng lại ma trận mỗi khung hình
      const params = this.anim[type] ? new Float32Array(list.flatMap((it) => [it.x, it.y, it.z, it.yaw || 0, (it.s ?? 1) * this.sizes[type]])) : null;
      batches[type] = { mats, cols, n: list.length, params };
    }
    return batches;
  }

  update(camera, time = performance.now() / 1000) {
    const { x, y, z } = camera.position;
    this.group.visible = y - Math.max(0, heightAt(x, z)) < this.range;
    if (!this.group.visible) return;
    this.animate(time);
    const cx = Math.floor(x / this.cell), cz = Math.floor(z / this.cell);
    const moved = cx !== this.cx || cz !== this.cz;
    if (moved) {
      this.cx = cx;
      this.cz = cz;
      this.wanted = this.offsets.map(([dx, dz]) => `${cx + dx},${cz + dz}`);
      const keep = new Set(this.wanted);
      for (const k of this.cache.keys()) if (!keep.has(k)) this.cache.delete(k);
      this.queue = this.wanted.filter((k) => !this.cache.has(k));
    }
    if (!moved && !this.queue.length) return;
    const start = performance.now();
    while (this.queue.length && performance.now() - start < 2.5) {
      const k = this.queue.shift();
      const [i, j] = k.split(',').map(Number);
      this.cache.set(k, this.buildCell(i, j));
    }
    for (const mesh of Object.values(this.meshes)) mesh.count = 0;
    for (const t in this.anim) this.live[t] = [];
    for (const k of this.wanted) {
      const b = this.cache.get(k);
      if (!b) continue;
      for (const type in b) {
        const mesh = this.meshes[type], { mats, cols } = b[type];
        const n = Math.min(b[type].n, this.caps[type] - mesh.count);
        if (n <= 0) continue;
        mesh.instanceMatrix.array.set(mats.subarray(0, n * 16), mesh.count * 16);
        mesh.instanceColor.array.set(cols.subarray(0, n * 3), mesh.count * 3);
        if (b[type].params) this.live[type].push(b[type].params.subarray(0, n * 5));
        mesh.count += n;
      }
    }
    for (const mesh of Object.values(this.meshes)) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    this.animate(time);
  }

  // dựng lại ma trận cho vật quay (bánh guồng) hoặc phập phồng (ngọn lửa)
  animate(time) {
    const m = this._m, q = this._q, e = this._e, v = this._v, sc = this._s;
    const local = this._local || (this._local = new THREE.Matrix4());
    for (const type in this.anim) {
      const mesh = this.meshes[type], parts = this.live[type];
      if (!mesh || !parts?.length) continue;
      const { pivot = [0, 0, 0], spin = 0, spinY = 0, pulse = 0 } = this.anim[type];
      let i = 0;
      for (const p of parts)
        for (let k = 0; k < p.length; k += 5, i++) {
          const [px, py, pz, yaw, s] = [p[k], p[k + 1], p[k + 2], p[k + 3], p[k + 4]];
          const phase = px * 0.37 + pz * 0.61;
          const f = pulse ? 1 + pulse * (Math.sin(time * 9 + phase) * 0.6 + Math.sin(time * 23 + phase * 3) * 0.4) : 1;
          m.compose(v.set(px, py, pz), q.setFromEuler(e.set(0, yaw, 0)), sc.set(s, s, s));
          local.compose(v.set(pivot[0], pivot[1], pivot[2]), q.setFromEuler(e.set(0, spinY ? spinY * time + phase : 0, spin ? spin * time + phase : 0)), sc.set(1, f, 1));
          m.multiply(local);
          m.toArray(mesh.instanceMatrix.array, i * 16);
        }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
