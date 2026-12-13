// Khung chung rải đồ vật quanh camera theo ô lưới: mỗi ô có kế hoạch xác định (plan), dựng dần vài ô mỗi khung hình,
// gom vào InstancedMesh theo loại. Lớp con chỉ cần đưa hình (geos), sức chứa (caps) và hàm plan(cx, cz) → [{type,x,y,z,yaw,s,sy,tint}].
import * as THREE from 'three';
import { heightAt } from './world.js';
import { instancedMaterial, swapBlend } from './models.js';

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
  constructor({ name, geos, blend = {}, swap = {}, caps, cell = 20, range = 90, fade = 64, sway = 0 }) {
    this.group = new THREE.Group();
    this.group.name = name;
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
        const s = it.s ?? 1;
        this._e.set(it.rx || 0, it.yaw || 0, it.rz || 0);
        this._m.compose(this._v.set(it.x, it.y, it.z), this._q.setFromEuler(this._e), this._s.set(s, s * (it.sy ?? 1), s));
        this._m.toArray(mats, i * 16);
        this._c.set(it.color ?? 0xffffff).multiplyScalar(it.tint ?? 1).toArray(cols, i * 3);
      });
      batches[type] = { mats, cols, n: list.length };
    }
    return batches;
  }

  update(camera) {
    const { x, y, z } = camera.position;
    this.group.visible = y - Math.max(0, heightAt(x, z)) < this.range;
    if (!this.group.visible) return;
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
    for (const k of this.wanted) {
      const b = this.cache.get(k);
      if (!b) continue;
      for (const type in b) {
        const mesh = this.meshes[type], { mats, cols } = b[type];
        const n = Math.min(b[type].n, this.caps[type] - mesh.count);
        if (n <= 0) continue;
        mesh.instanceMatrix.array.set(mats.subarray(0, n * 16), mesh.count * 16);
        mesh.instanceColor.array.set(cols.subarray(0, n * 3), mesh.count * 3);
        mesh.count += n;
      }
    }
    for (const mesh of Object.values(this.meshes)) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
}
