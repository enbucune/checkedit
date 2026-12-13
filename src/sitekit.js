// Công cụ chung để đặt địa điểm: tìm đất bằng, gom công trình theo nơi để ẩn khi ở xa.
import * as THREE from 'three';
import { heightAt, masksAt, srcToWorld } from './world.js';

export const dry = (x, z) => heightAt(x, z) > 0.4 && masksAt(x, z).river < 0.15 && masksAt(x, z).road < 0.2;
export const ring = (x, z, r, n = 12) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.2832) * r, z + Math.sin((i / n) * 6.2832) * r]);

export function createSiteKit(settlements, geos, group, materialFor) {
  const { clearings } = settlements;
  const holders = [];
  const dummy = new THREE.Object3D();

  const away = (x, z, r) =>
    settlements.sites.every((s) => Math.hypot(s.wx - x, s.wz - z) > s.radius * 1.2 + r) &&
    clearings.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r + 2);

  // tìm bãi đất bằng gần điểm mong muốn (xoắn ốc từ trong ra)
  function flatSite(at, r, ok = null) {
    const [ox, oz] = srcToWorld(...at);
    let best = null;
    for (let i = 0; i < 2400; i++) {
      const d = Math.sqrt(i) * 3.2, a = i * 2.39996;
      const x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d;
      if (!dry(x, z) || !away(x, z, r) || (ok && !ok(x, z))) continue;
      const pts = [...ring(x, z, r), ...ring(x, z, r * 0.5)];
      if (!pts.every(([px, pz]) => dry(px, pz))) continue;
      const hs = pts.map(([px, pz]) => heightAt(px, pz));
      const spread = Math.max(...hs) - Math.min(...hs);
      const score = spread + d * 0.004;
      if (!best || score < best.score) best = { x, z, score, spread, top: Math.max(...hs), low: Math.min(...hs) };
      if (spread < 0.8) break;
    }
    return best;
  }

  function holder(x, z, { always = false, range = 900 } = {}) {
    const list = {};
    const g = new THREE.Group();
    group.add(g);
    holders.push({ g, x, z, always, range });
    return {
      add(type, px, py, pz, rot = 0, s = 1, color = 0xffffff, sy = s, sz = s, tilt = 0) {
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, rot, tilt, 'YXZ');
        dummy.scale.set(s, sy, sz);
        dummy.updateMatrix();
        (list[type] ||= []).push({ m: dummy.matrix.clone(), c: new THREE.Color(color) });
      },
      build() {
        for (const [type, items] of Object.entries(list)) {
          const mesh = new THREE.InstancedMesh(geos[type], materialFor(type), items.length);
          items.forEach((it, i) => {
            mesh.setMatrixAt(i, it.m);
            mesh.setColorAt(i, it.c);
          });
          mesh.name = type;
          mesh.computeBoundingSphere();
          g.add(mesh);
        }
        return g;
      },
    };
  }

  const cull = (cam) => {
    for (const h of holders) h.g.visible = h.always || (Math.abs(h.x - cam.x) < h.range && Math.abs(h.z - cam.z) < h.range);
  };

  // lưới instance cho vật chuyển động, đổ lại mỗi khung hình
  const color = new THREE.Color();
  const movers = [];
  function mover(geo, material, capacity) {
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, capacity));
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.count = 0;
    group.add(m);
    movers.push(m);
    return m;
  }
  function put(mesh, x, y, z, yaw, s, c = 0xffffff, pitch = 0, roll = 0) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const i = mesh.count++;
    dummy.position.set(x, y, z);
    dummy.rotation.set(roll, yaw, pitch, 'YZX');
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(c));
    dummy.rotation.order = 'XYZ';
  }
  const begin = () => movers.forEach((m) => (m.count = 0));
  const end = () => {
    for (const m of movers) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  };

  return { flatSite, holder, away, cull, mover, put, begin, end };
}
