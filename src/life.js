// Sinh vật & con người chuyển động: khách bộ hành, xe ngựa, đàn thú, cá heo, cá voi, bướm.
import { StagHerd } from './stag.js';
import * as THREE from 'three';
import { world, heightAt, masksAt, regionAt, srcToWorld, mulberry } from './world.js';
import { part, merge, instancedMaterial } from './models.js';
import { clearings } from './settlements.js';
import { critterAvoid } from './critters.js';

// vùng cấm người đi đường, bướm (vd. sân đấu trường Orc)
const avoided = (x, z) => critterAvoid.some((a) => Math.hypot(x - a.x, z - a.z) < a.r);

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, sx = 1, sy = 1, sz = 1, detail = 1) => new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz);
const rod = (top, bottom, h, n = 5) => new THREE.CylinderGeometry(top, bottom, h, n);

// mọi mô hình quay mặt về +x
function quadruped({ body, dark, len = 0.46, h = 0.2, tall = 0.24, neck = 0.1, horns = null, humps = 0, antlers = false }) {
  const y = tall + h / 2;
  const parts = [
    part(ball(0.5, len * 1.12, h * 1.12, h), body, { y, tint: 1 }),
    part(rod(0.042, 0.065, neck + 0.12, 6), body, { x: len / 2, y: y + neck * 0.6, tint: 1 }),
    part(ball(0.07, 1.3, 0.9, 0.9), body, { x: len / 2 + 0.05, y: y + neck + 0.08, tint: 1 }),
    part(ball(0.036, 1, 0.9, 1.1, 0), dark, { x: len / 2 + 0.14, y: y + neck + 0.06 }),
    ...[-0.05, 0.05].map((z) => part(new THREE.ConeGeometry(0.022, 0.07, 4), body, { x: len / 2 + 0.01, y: y + neck + 0.16, z, tint: 1 })),
    part(box(0.04, 0.14, 0.04), dark, { x: -len / 2 - 0.02, y }),
  ];
  for (const x of [-len / 2 + 0.07, len / 2 - 0.07]) for (const z of [-h * 0.3, h * 0.3]) parts.push(part(rod(0.036, 0.022, tall + h * 0.2), dark, { x, y: (tall + h * 0.2) / 2, z }));
  if (horns) for (const z of [-0.08, 0.08]) parts.push(part(box(0.04, 0.04, 0.12), horns, { x: len / 2 + 0.05, y: y + neck + 0.16, z }));
  if (antlers) for (const z of [-0.07, 0.07]) parts.push(part(box(0.03, 0.2, 0.03), 0x8a6a48, { x: len / 2 + 0.02, y: y + neck + 0.24, z }), part(box(0.1, 0.03, 0.03), 0x8a6a48, { x: len / 2 + 0.06, y: y + neck + 0.3, z }));
  for (let i = 0; i < humps; i++) parts.push(part(new THREE.IcosahedronGeometry(0.11, 0), body, { x: -0.1 + i * 0.2, y: y + h / 2 + 0.03, tint: 1 }));
  return merge(parts);
}

function person(x = 0) {
  return [
    part(rod(0.05, 0.085, 0.21, 7), 0xffffff, { x, y: 0.25, tint: 1 }),
    part(ball(0.055), 0xe8b98c, { x, y: 0.405 }),
    ...[-0.08, 0.08].map((z) => part(rod(0.02, 0.018, 0.15, 4), 0xffffff, { x, y: 0.26, z, tint: 1 })),
    part(new THREE.ConeGeometry(0.11, 0.07, 6), 0xd8c078, { x, y: 0.48 }),
    part(rod(0.028, 0.022, 0.16), 0x3a3a44, { x, y: 0.08, z: -0.035 }),
    part(rod(0.028, 0.022, 0.16), 0x3a3a44, { x, y: 0.08, z: 0.035 }),
  ];
}

function models() {
  const wheel = () => new THREE.CylinderGeometry(0.15, 0.15, 0.04, 8);
  const dolphinBody = new THREE.IcosahedronGeometry(0.16, 1);
  dolphinBody.scale(2.8, 0.9, 0.85);
  const whaleBody = new THREE.IcosahedronGeometry(1, 1);
  whaleBody.scale(3.2, 0.75, 1);
  const wing = (s) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.04, 0, 0, -0.07, 0, 0, -0.02, 0.03, 0.12 * s], 3));
    return part(g, 0xffffff, { tint: 1 });
  };
  return {
    person: merge(person()),
    cart: merge([
      part(box(0.55, 0.14, 0.34), 0x8a5a34, { x: -0.35, y: 0.24 }),
      part(box(0.4, 0.18, 0.3), 0xffffff, { x: -0.4, y: 0.4, tint: 1 }),
      part(wheel(), 0x4a3020, { x: -0.38, y: 0.15, z: 0.2, rx: Math.PI / 2 }),
      part(wheel(), 0x4a3020, { x: -0.38, y: 0.15, z: -0.2, rx: Math.PI / 2 }),
      part(box(0.4, 0.17, 0.16), 0x7a4c2c, { x: 0.28, y: 0.29 }),
      part(box(0.13, 0.16, 0.1), 0x7a4c2c, { x: 0.52, y: 0.42 }),
      ...[0.14, 0.42].flatMap((x) => [-0.05, 0.05].map((z) => part(box(0.045, 0.22, 0.045), 0x3a2618, { x, y: 0.11, z }))),
      ...person(-0.12),
    ]),
    cow: quadruped({ body: 0xf2ede4, dark: 0x3a302a, horns: 0xd8cfb8 }),
    buffalo: quadruped({ body: 0x55504e, dark: 0x2a2624, len: 0.52, h: 0.24, tall: 0.2, horns: 0xc8bca0 }),
    sheep: quadruped({ body: 0xf4f1ea, dark: 0x403a36, len: 0.3, h: 0.19, tall: 0.12, neck: 0.04 }),
    deer: quadruped({ body: 0xb07a45, dark: 0x5a3c24, len: 0.38, h: 0.16, tall: 0.28, neck: 0.18, antlers: true }),
    horse: quadruped({ body: 0x8a5230, dark: 0x32201a, len: 0.46, h: 0.18, tall: 0.28, neck: 0.18 }),
    camel: merge([quadruped({ body: 0xc89a5e, dark: 0x8a6438, len: 0.5, h: 0.2, tall: 0.34, neck: 0.24, humps: 2 })]),
    dolphin: merge([
      part(dolphinBody, 0x6f8ea6, {}),
      part(new THREE.ConeGeometry(0.08, 0.2, 4), 0x5a768c, { y: 0.17 }),
      part(box(0.1, 0.03, 0.3), 0x5a768c, { x: -0.48 }),
      part(new THREE.ConeGeometry(0.06, 0.2, 5).rotateZ(-Math.PI / 2), 0x8aa6bc, { x: 0.5 }),
    ]),
    whale: merge([
      part(whaleBody, 0x35485c, {}),
      part(box(0.7, 0.12, 2.0), 0x2c3c4e, { x: -3.5, y: 0.15 }),
      part(box(1.0, 0.1, 0.8), 0x2c3c4e, { x: 0.6, y: -0.3, z: 1.2 }),
      part(box(1.0, 0.1, 0.8), 0x2c3c4e, { x: 0.6, y: -0.3, z: -1.2 }),
    ]),
    spout: merge([part(new THREE.ConeGeometry(0.4, 1.6, 6, 1, true).rotateX(Math.PI), 0xeaf4ff, { y: 0.8 })]),
    duck: merge([
      part(new THREE.IcosahedronGeometry(0.1, 1).scale(1.35, 0.7, 0.95), 0xffffff, { y: 0.05, tint: 1 }),
      part(new THREE.IcosahedronGeometry(0.052, 1), 0xffffff, { x: 0.1, y: 0.145, tint: 1 }),
      part(box(0.035, 0.07, 0.035), 0xffffff, { x: 0.085, y: 0.095, tint: 1 }),
      part(new THREE.ConeGeometry(0.022, 0.065, 5).rotateZ(-Math.PI / 2), 0xf09a20, { x: 0.17, y: 0.14 }),
      part(new THREE.ConeGeometry(0.045, 0.11, 5).rotateZ(Math.PI / 2 - 0.5), 0xffffff, { x: -0.14, y: 0.09, tint: 1 }),
    ]),
    sampan: merge([
      part(box(0.8, 0.1, 0.3), 0x7a5232, { y: 0.06 }),
      part(box(0.2, 0.07, 0.18), 0x7a5232, { x: 0.48, y: 0.1 }),
      part(box(0.2, 0.07, 0.18), 0x7a5232, { x: -0.48, y: 0.1 }),
      part(box(0.28, 0.14, 0.26), 0xc8a860, { x: -0.18, y: 0.18 }),
      part(box(0.025, 0.025, 0.7), 0x5a3c24, { x: 0.2, y: 0.24 }),
      ...person(0.2),
    ]),
    wingL: merge([wing(1)]),
    wingR: merge([wing(-1)]),
  };
}

const CAPS = { person: 2400, cart: 300, cow: 300, buffalo: 300, sheep: 400, deer: 300, horse: 200, camel: 300, dolphin: 120, whale: 12, spout: 12, wingL: 90, wingR: 90, duck: 500, sampan: 90 };
const CLOTHES = [0xc0392b, 0x2e6da4, 0x3f8f5a, 0xd9a030, 0x7a4a9a, 0xe8e0cc];
const HERD_CELL = 52;

export class Life {
  constructor(settlements, details = {}) {
    const mat = instancedMaterial();
    this.group = new THREE.Group();
    this.stags = new StagHerd(this.group, details, 64);
    this.meshes = {};
    for (const [name, geo] of Object.entries(models())) {
      const m = new THREE.InstancedMesh(geo, mat, CAPS[name]);
      m.name = `life_${name}`; // tên loại → hệ số cỡ chung (worldScale.applyWorldSize)
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.meshes[name] = m;
      this.group.add(m);
    }
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    this.herds = new Map();
    this.waters = new Map();
    this.boats = settlements.boatSpots;
    this.sites = settlements.sites;
    this.initRoads();
    this.initTown(settlements.streets);
    this.initSea();
    const rnd = mulberry(88);
    this.butterflies = Array.from({ length: 90 }, () => ({ x: 0, z: 0, set: false, p: rnd() * 20, h: 0.35 + rnd() * 0.8, c: [0xffd23a, 0xff7a3a, 0xffffff, 0x6ab8ff, 0xff6fa8][(rnd() * 5) | 0] }));
  }

  initRoads() {
    const rnd = mulberry(61);
    this.roads = world.meta.roads.map((road) => {
      const pts = road.map((p) => srcToWorld(...p));
      const acc = [0];
      for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      return { pts, acc, len: acc[acc.length - 1] };
    });
    this.travelers = [];
    for (const road of this.roads) {
      for (let s = rnd() * 10; s < road.len; s += 7 + rnd() * 16) {
        const cart = rnd() < 0.24;
        this.travelers.push({ road, s, cart, dir: rnd() < 0.5 ? 1 : -1, v: cart ? 1.5 + rnd() * 0.8 : 0.6 + rnd() * 0.5, c: CLOTHES[(rnd() * CLOTHES.length) | 0], p: rnd() * 9 });
      }
    }
  }

  initTown(streets) {
    const rnd = mulberry(73);
    this.town = this.sites.map(() => []);
    for (const st of streets) {
      const n = Math.round(st.len / 1.3);
      for (let i = 0; i < n; i++) {
        this.town[st.site].push({
          st, s: rnd() * st.len * 2, v: 0.35 + rnd() * 0.45, side: (rnd() - 0.5) * 0.9,
          size: rnd() < 0.18 ? 0.6 : 0.85 + rnd() * 0.2, // một ít trẻ con
          c: CLOTHES[(rnd() * CLOTHES.length) | 0], p: rnd() * 9, late: rnd() < 0.25,
        });
      }
    }
  }

  initSea() {
    const rnd = mulberry(99);
    this.whales = [];
    for (let t = 0; t < 20000 && this.whales.length < 12; t++) {
      const x = world.originX + (rnd() - 0.5) * world.sizeX * 1.1, z = world.originZ + (rnd() - 0.5) * world.sizeZ * 1.1;
      if (heightAt(x, z) > -12 || heightAt(x + 60, z) > -4 || heightAt(x - 60, z) > -4) continue;
      this.whales.push({ x, z, p: rnd() * 30, r: 20 + rnd() * 30 });
    }
  }

  add(type, x, y, z, yaw, scale, color = 0xffffff, pitch = 0, roll = 0) {
    const mesh = this.meshes[type];
    const i = mesh.count;
    if (i >= CAPS[type]) return;
    const d = this.dummy;
    d.position.set(x, y, z);
    d.rotation.set(roll, yaw, pitch, 'YZX');
    d.scale.setScalar(scale);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    mesh.setColorAt(i, this.color.set(color));
    mesh.count = i + 1;
  }

  herdAt(cx, cz) {
    const k = `${cx},${cz}`;
    let herd = this.herds.get(k);
    if (herd !== undefined) return herd;
    herd = [];
    const rnd = mulberry(((cx * 4256249) ^ (cz * 9737357)) >>> 0);
    if (rnd() < 0.6) {
      const hx = (cx + 0.2 + rnd() * 0.6) * HERD_CELL, hz = (cz + 0.2 + rnd() * 0.6) * HERD_CELL;
      const m = masksAt(hx, hz);
      const h = heightAt(hx, hz);
      const nearCity = this.sites.some((s) => Math.hypot(s.wx - hx, s.wz - hz) < 30) || clearings.some((c) => c.noFarm && Math.hypot(c.x - hx, c.z - hz) < c.r + 12);
      if (h > 0.5 && h < 30 && m.river < 0.2 && !nearCity) {
        const region = regionAt(hx, hz);
        let type;
        if (m.desert > 0.5) type = 'camel';
        else if (m.forest > 0.4 || m.cold > 0.5) type = 'deer';
        else if (region && region.id === 4) type = rnd() < 0.6 ? 'horse' : 'sheep';
        else type = ['cow', 'buffalo', 'sheep', 'horse'][(rnd() * 4) | 0];
        const n = type === 'camel' ? 4 + ((rnd() * 6) | 0) : 5 + ((rnd() * 10) | 0);
        for (let i = 0; i < n; i++) {
          // lạc đà đi thành đoàn nối đuôi, thú khác tản ra
          const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 9;
          herd.push({
            type, p: rnd() * 40, s: (0.85 + rnd() * 0.3) * 1.15,
            x: type === 'camel' ? hx : hx + Math.cos(a) * d,
            z: type === 'camel' ? hz : hz + Math.sin(a) * d,
            lag: i * 1.1, r: type === 'camel' ? 17 : 0.7 + rnd() * 2,
            w: type === 'camel' ? 0.055 : 0.09 + rnd() * 0.12,
          });
        }
      }
    }
    this.herds.set(k, herd);
    if (this.herds.size > 900) this.herds.delete(this.herds.keys().next().value);
    return herd;
  }

  // một chỗ nước ngọt đủ rộng trong ô: đàn vịt hoặc thuyền nan chạy vòng
  waterAt(cx, cz) {
    const k = `${cx},${cz}`;
    let spot = this.waters.get(k);
    if (spot !== undefined) return spot;
    spot = null;
    const rnd = mulberry(((cx * 6542989) ^ (cz * 2357947)) >>> 0);
    const wet = (x, z) => masksAt(x, z).river > 0.6 && heightAt(x, z) > 0.05 && heightAt(x, z) < 20;
    for (let t = 0; t < 60 && !spot; t++) {
      const x = (cx + rnd()) * HERD_CELL, z = (cz + rnd()) * HERD_CELL;
      if (!wet(x, z)) continue;
      const r = [3, 1.6, 0.7].find((r) => Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2).every((a) => wet(x + Math.cos(a) * r, z + Math.sin(a) * r)));
      if (!r) continue;
      const boat = r > 1 && rnd() < 0.45;
      spot = { x, z, r, boat, n: boat ? 1 : 4 + ((rnd() * 6) | 0), p: rnd() * 40, dir: rnd() < 0.5 ? 1 : -1 };
    }
    this.waters.set(k, spot);
    if (this.waters.size > 900) this.waters.delete(this.waters.keys().next().value);
    return spot;
  }

  update(camera, time, night) {
    const cam = camera.position;
    for (const k in this.meshes) this.meshes[k].count = 0;
    const alt = cam.y - Math.max(heightAt(cam.x, cam.z), 0);
    this.group.visible = alt < 420;
    if (!this.group.visible) return;

    this.stags.begin();
    // khách bộ hành và xe
    for (const t of this.travelers) {
      const { road } = t;
      let s = (t.s + t.dir * t.v * time) % road.len;
      if (s < 0) s += road.len;
      let lo = 0, hi = road.acc.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (road.acc[mid] <= s) lo = mid;
        else hi = mid;
      }
      const a = road.pts[lo], b = road.pts[hi];
      const u = (s - road.acc[lo]) / Math.max(1e-3, road.acc[hi] - road.acc[lo]);
      let x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
      if (Math.abs(x - cam.x) > 220 || Math.abs(z - cam.z) > 220) continue;
      if (avoided(x, z)) continue;
      const dx = (b[0] - a[0]) * t.dir, dz = (b[1] - a[1]) * t.dir;
      const len = Math.hypot(dx, dz) || 1;
      x += (-dz / len) * 0.35; // đi bên phải đường
      z += (dx / len) * 0.35;
      const water = masksAt(x, z).river > 0.38;
      const ground = heightAt(x, z);
      // Đoạn đường chìm dưới hồ (không phải cầu qua sông): không vẽ người, xe lội trên mặt nước.
      if (!water && ground < 0.08) continue;
      const y = Math.max(ground, 0) + (water ? 0.62 : 0) + Math.abs(Math.sin(time * 6 + t.p)) * (t.cart ? 0.012 : 0.04);
      this.add(t.cart ? 'cart' : 'person', x, y, z, Math.atan2(-dz, dx), t.cart ? 1.25 : 1.2, t.c);
    }

    // cư dân trong phố, đi tới đi lui; ban đêm vắng hơn
    this.sites.forEach((site, i) => {
      if (Math.hypot(site.wx - cam.x, site.wz - cam.z) > site.radius + 120) return;
      for (const w of this.town[i]) {
        if (night > 0.5 && !w.late) continue;
        const { a, b, len } = w.st;
        const s = (w.s + w.v * time) % (len * 2);
        const back = s > len;
        const u = (back ? len * 2 - s : s) / len;
        const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
        const x = a[0] + (b[0] - a[0]) * u - dz * w.side, z = a[1] + (b[1] - a[1]) * u + dx * w.side;
        if (Math.abs(x - cam.x) > 130 || Math.abs(z - cam.z) > 130) continue;
        const dir = back ? -1 : 1;
        this.add('person', x, heightAt(x, z) + Math.abs(Math.sin(time * 7 + w.p)) * 0.035, z, Math.atan2(-dz * dir, dx * dir), w.size, w.c);
      }
    });

    // nông dân làm đồng quanh làng (ban ngày): đi một đoạn rồi cúi xuống
    if (night < 0.5) {
      for (const v of clearings) {
        if (v.noFarm) continue;
        if (Math.abs(v.x - cam.x) > 110 || Math.abs(v.z - cam.z) > 110) continue;
        for (let i = 0; i < 7; i++) {
          const seed = v.x * 0.37 + v.z * 0.61 + i * 2.4;
          const a = seed % (Math.PI * 2), d = v.r * (0.55 + (i % 3) * 0.17);
          const t = time * 0.5 + seed;
          const move = Math.sin(t * 0.4) * 1.1;
          let x = v.x + Math.cos(a) * d - Math.sin(a) * move, z = v.z + Math.sin(a) * d + Math.cos(a) * move;
          const dir = Math.cos(t * 0.4) >= 0 ? 1 : -1;
          let yaw = Math.atan2(-Math.cos(a) * dir, -Math.sin(a) * dir);
          const f = v.field;
          if (f && i < 5) {
            // đi dọc rãnh giữa hai luống
            const off = (i - 2) * 0.7, along = Math.sin(t * 0.4 + i) * 1.6;
            x = f.x + (f.alongX ? along : off);
            z = f.z + (f.alongX ? off : along);
            const fwd = Math.cos(t * 0.4 + i) >= 0 ? 1 : -1;
            yaw = f.alongX ? (fwd > 0 ? 0 : Math.PI) : (-fwd * Math.PI) / 2;
          }
          const y = heightAt(x, z);
          const ground = masksAt(x, z);
          if (y < 0.35 || ground.river > 0.2 || ground.road > 0.2) continue;
          const walking = Math.abs(Math.cos(t * 0.4 + (f && i < 5 ? i : 0))) > 0.55;
          const bend = walking ? 0 : -0.75 - Math.sin(time * 3 + seed) * 0.25;
          this.add('person', x, y, z, yaw, 0.95, CLOTHES[i % CLOTHES.length], bend);
        }
      }
    }

    // đàn thú gặm cỏ
    const ccx = Math.floor(cam.x / HERD_CELL), ccz = Math.floor(cam.z / HERD_CELL);
    const R = 4;
    for (let j = -R; j <= R; j++) {
      for (let i = -R; i <= R; i++) {
        for (const an of this.herdAt(ccx + i, ccz + j)) {
          // đi một đoạn rồi dừng ăn
          const t = time + an.p;
          const eat = an.type !== 'camel';
          const moved = eat ? t + Math.sin(t * 0.5) * 1.9 : t - an.lag / (an.w * an.r);
          const ang = moved * an.w;
          const x = an.x + Math.cos(ang) * an.r, z = an.z + Math.sin(ang) * an.r;
          const y = heightAt(x, z);
          if (y < 0.25 || masksAt(x, z).river > 0.25) continue;
          const walking = eat ? Math.max(0, 1 + Math.cos(t * 0.5) * 0.95) : 1;
          if (an.type === 'deer' && this.stags.put(cam, an, ang, walking, 0xb97a48)) continue;
          const head = eat && walking < 0.4 ? -0.16 : 0;
          this.add(an.type, x, y - 0.02 + Math.abs(Math.sin(moved * 5)) * 0.025 * walking, z, Math.atan2(-Math.cos(ang), -Math.sin(ang)), an.s, 0xffffff, head);
        }
      }
    }

    this.stags.end();

    // vịt bơi và thuyền nan trên sông hồ
    for (let j = -R; j <= R; j++) {
      for (let i = -R; i <= R; i++) {
        const w = this.waterAt(ccx + i, ccz + j);
        if (!w) continue;
        for (let n = 0; n < w.n; n++) {
          const ang = (w.dir * (time * (w.boat ? 0.5 : 0.22) - n * 0.38)) / Math.max(w.r, 1) + w.p;
          const r = w.r * (w.boat ? 0.9 : 0.75 + (n % 3) * 0.1);
          const x = w.x + Math.cos(ang) * r, z = w.z + Math.sin(ang) * r;
          // nổi trên mặt nước: sông vẽ ngay trên mặt đất, ra cửa biển thì mặt nước ở 0
          const y = Math.max(heightAt(x, z), 0) + 0.02 + Math.sin(time * 2.2 + n + w.p) * 0.012;
          const yaw = Math.atan2(-Math.cos(ang) * w.dir, -Math.sin(ang) * w.dir);
          if (w.boat) this.add('sampan', x, y, z, yaw, 1.15, CLOTHES[(w.p | 0) % CLOTHES.length]);
          else this.add('duck', x, y, z, yaw, n ? 1.1 : 1.4, w.p > 20 ? 0xf4f1ea : 0x9a7448);
        }
      }
    }

    // cá heo nhảy theo thuyền
    for (let b = 0; b < this.boats.length; b += 2) {
      const boat = this.boats[b];
      if (Math.abs(boat.x - cam.x) > 260 || Math.abs(boat.z - cam.z) > 260) continue;
      for (let i = 0; i < 3; i++) {
        const cycle = (time * 0.28 + boat.phase + i * 0.07) % 1;
        const ang = time * 0.16 + boat.phase + i * 0.35;
        const r = 4.5 + i * 0.6;
        const bt = (time * boat.dir * 1.1) / boat.r + boat.phase;
        const x = boat.x + Math.cos(bt) * boat.r + Math.cos(ang) * r, z = boat.z + Math.sin(bt) * boat.r + Math.sin(ang) * r;
        if (heightAt(x, z) > -0.6 || cycle > 0.32) continue;
        const k = cycle / 0.32;
        this.add('dolphin', x, Math.sin(k * Math.PI) * 1.2 - 0.25, z, Math.atan2(-Math.cos(ang), -Math.sin(ang)), 1.1, 0xffffff, Math.cos(k * Math.PI) * 0.9);
      }
    }

    // cá voi trồi lên thở
    for (const w of this.whales) {
      if (Math.hypot(w.x - cam.x, w.z - cam.z) > 700) continue;
      const ang = time * 0.035 + w.p;
      const x = w.x + Math.cos(ang) * w.r, z = w.z + Math.sin(ang) * w.r;
      const rise = Math.sin(time * 0.35 + w.p);
      const yaw = Math.atan2(-Math.cos(ang), -Math.sin(ang));
      this.add('whale', x, -0.75 + rise * 0.7, z, yaw, 1.25, 0xffffff, Math.cos(time * 0.35 + w.p) * 0.08);
      if (rise > 0.75) this.add('spout', x + Math.cos(yaw) * 2.4, 0.4, z - Math.sin(yaw) * 2.4, 0, (rise - 0.75) * 6);
    }

    // bướm ban ngày
    if (alt < 40 && night < 0.5) {
      for (const f of this.butterflies) {
        if (!f.set || Math.hypot(f.x - cam.x, f.z - cam.z) > 34) {
          const a = Math.random() * Math.PI * 2, d = 4 + Math.random() * 28;
          f.x = cam.x + Math.cos(a) * d;
          f.z = cam.z + Math.sin(a) * d;
          const m = masksAt(f.x, f.z);
          f.set = true;
          f.ok = m.desert < 0.5 && m.cold < 0.5 && heightAt(f.x, f.z) > 0.4 && !avoided(f.x, f.z);
          f.y = heightAt(f.x, f.z);
        }
        if (!f.ok) continue;
        const t = time * 0.7 + f.p;
        const x = f.x + Math.sin(t) * 1.4 + Math.sin(t * 2.3) * 0.4, z = f.z + Math.cos(t * 0.8) * 1.4;
        const y = f.y + f.h + Math.sin(t * 3.1) * 0.18;
        const flap = Math.sin(time * 17 + f.p) * 1.1;
        const yaw = Math.atan2(Math.sin(t * 0.8), Math.cos(t));
        this.add('wingL', x, y, z, yaw, 1.3, f.c, 0, -flap);
        this.add('wingR', x, y, z, yaw, 1.3, f.c, 0, flap);
      }
    }

    for (const k in this.meshes) {
      const m = this.meshes[k];
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }
}
