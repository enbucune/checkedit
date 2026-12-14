// Đổi bản giảm đa giác theo khoảng cách camera cho mẫu Blender đã duyệt (4 mốc: sát, gần, vừa, xa).
// - TieredInstances: đàn instance (cây, bụi, cỏ gần camera) chia từng cây vào đúng mốc của nó.
// - LodSwitch: mọi mesh còn lại trong cảnh dùng mẫu đã duyệt; mesh lẻ theo khoảng cách của nó,
//   mesh instanced theo instance gần camera nhất (không bao giờ thô hơn chỗ gần nhất).
import * as THREE from 'three';
import { tierAt } from './lodSimplify.js';

/** Một đàn instance chia làm tối đa 4 InstancedMesh, mỗi mốc một bản (mốc trùng mức dùng chung). */
export class TieredInstances {
  constructor(geo, material, cap) {
    const { levels, radius } = geo.userData.lod;
    this.radius = radius;
    this.cap = cap;
    const unique = [...new Set(levels)];
    this.meshes = unique.map((g) => {
      const m = new THREE.InstancedMesh(g, material, cap);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.count = 0;
      m.frustumCulled = false;
      m.userData.lodManual = true; // LodSwitch bỏ qua, đàn này tự chia theo từng instance
      return m;
    });
    this.slot = levels.map((g) => unique.indexOf(g));
    this.counts = new Array(this.meshes.length).fill(0);
  }

  begin() {
    this.counts.fill(0);
  }

  /** Thêm instance từ mảng ma trận m (vị trí i) và màu c (vị trí j); trả false khi đầy. */
  push(m, i, c, j, cam) {
    const s = Math.hypot(m[i], m[i + 1], m[i + 2]);
    const d = Math.hypot(m[i + 12] - cam.x, m[i + 13] - cam.y, m[i + 14] - cam.z);
    const k = this.slot[tierAt(d, this.radius * s)];
    const at = this.counts[k];
    if (at >= this.cap) return false;
    const mesh = this.meshes[k];
    mesh.instanceMatrix.array.set(m.subarray(i, i + 16), at * 16);
    mesh.instanceColor.array.set(c.subarray(j, j + 3), at * 3);
    this.counts[k] = at + 1;
    return true;
  }

  end() {
    this.meshes.forEach((m, k) => {
      m.count = this.counts[k];
      for (const attr of [m.instanceMatrix, m.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, m.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    });
  }
}

const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

export class LodSwitch {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.frame = 0;
  }

  scan() {
    this.list = [];
    this.scene.traverse((o) => {
      if (!o.isMesh || o.userData.lodManual) return;
      const base = o.userData.lodBase ?? (o.geometry.userData.lod ? o.geometry : null);
      if (!base) return;
      o.userData.lodBase = base;
      this.list.push(o);
    });
  }

  update(camera) {
    // quét lại cảnh mỗi ~2 giây (làng, kỳ quan… được dựng dần); đổi mốc mỗi 4 khung hình
    if (this.frame % 120 === 0) this.scan();
    if (this.frame++ % 4) return;
    const cam = camera.position;
    for (const o of this.list) {
      if (!o.visible) continue;
      const { levels, radius } = o.userData.lodBase.userData.lod;
      o.matrixWorld.decompose(_v, _q, _s);
      const ws = Math.max(_s.x, _s.y, _s.z);
      let t;
      if (o.isInstancedMesh) {
        if (!o.count) continue;
        // instance gần camera nhất quyết định mốc của cả đàn
        const a = o.instanceMatrix.array, step = Math.max(1, Math.floor(o.count / 2048));
        let best = 3;
        for (let n = 0; n < o.count && best > 0; n += step) {
          _m.fromArray(a, n * 16).premultiply(o.matrixWorld);
          const e = _m.elements;
          const s = Math.hypot(e[0], e[1], e[2]);
          best = Math.min(best, tierAt(Math.hypot(e[12] - cam.x, e[13] - cam.y, e[14] - cam.z), radius * s));
        }
        t = step > 1 ? Math.max(0, best - 1) : best; // lấy mẫu thưa thì lùi một mốc cho chắc
      } else {
        const bs = o.userData.lodBase.boundingSphere;
        if (bs) _v.copy(bs.center).applyMatrix4(o.matrixWorld);
        t = tierAt(_v.distanceTo(cam), radius * ws);
      }
      const g = levels[t];
      if (o.geometry !== g) o.geometry = g;
    }
  }
}
