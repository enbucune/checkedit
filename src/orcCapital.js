// Kinh đô Orc 石州 (vùng 7 石原): bộ điều phối ghép các khu trong src/orc/.
// Tìm tâm kinh đô, tạo ctx dùng chung, gọi lần lượt các khu, dựng InstancedMesh và chạy phần động.
// Tọa độ cục bộ tính từ tâm kinh đô, -z là hướng bắc, +x là hướng đông.
import * as THREE from 'three';
import { heightAt, masksAt, world, srcToWorld } from './world.js';
import { layout, distance } from './atlas.js';
import { instancedMaterial } from './models.js';
import { VIEW_DIST, ANIM_DIST, yawOf, orcRiverX } from './orc/common.js';
import * as fortress from './orc/fortress.js';
import * as barracks from './orc/barracks.js';
import * as arena from './orc/arena.js';
import * as market from './orc/market.js';
import * as east from './orc/east.js';
import * as forge from './orc/forge.js';
import * as farms from './orc/farms.js';
import * as backdrop from './orc/backdrop.js';

const ZONES = [fortress, barracks, arena, market, east, forge, farms, backdrop];

// Gộp toàn bộ mẫu hình học từ các khu trong src/orc/
export function orcModels() {
  const out = {};
  for (const mod of ZONES) Object.assign(out, mod.models());
  return out;
}

// Tìm thành phố vùng 7 là kinh đô và quy hoạch atlas của nó
function orcSite() {
  const cities = world.meta?.cities ?? [];
  for (let i = 0; i < cities.length; i++) {
    const c = cities[i];
    if (c.region !== 7) continue;
    const L = layout(c, i);
    if (!L.cap) continue;
    const [cx, cz] = srcToWorld(c.x, c.y);
    return { c, i, L, cx, cz };
  }
  return null;
}

// Mạng đường đất chính theo quy hoạch mới:
// trục chính từ cầu gỗ (+55, +55) xuyên chợ lên cổng nam đấu trường (0, -55),
// cộng nhánh lên pháo đài chúa, nhánh sang đại doanh và nhánh xuống khu rèn.
function buildRoads(riverX) {
  const brX = riverX(55);
  const main = [
    [brX + 24, 55],
    [brX, 55],
    [22, 32],
    [2, 0],
    [-4, -32],
    [0, -55],
  ];
  const routes = [
    main,
    [[-4, -32], [45, -45], [96, -74]], // nhánh lên pháo đài đông bắc
    [[-4, -32], [-35, -52], [-62, -75]], // nhánh sang cổng ngà đại doanh
    [[2, 0], [-45, 22], [-80, 48]], // nhánh xuống khu lò rèn tây nam
    [[22, 32], [58, -5]], // nhánh vào sảnh yến đỏ
  ];
  return { main, routes };
}

/** Bố trí thuần (không tạo mesh) để kiểm thử: trả về danh sách vật tĩnh, vùng và phần động. */
export function layoutOrcCapital(realm) {
  const site = orcSite();
  if (!site) return null;
  const { cx, cz } = site;
  const statics = [];
  const zones = {};
  const blocked = [];
  const smokes = [];
  const steams = [];
  const extras = {};
  const roads = buildRoads(orcRiverX);
  const { routes } = roads;

  const H = (x, z) => heightAt(cx + x, cz + z);
  const worldH = (wx, wz) => heightAt(wx, wz);
  const dry = (x, z) => H(x, z) > 0.45 && masksAt(cx + x, cz + z).river < 0.12;
  const roadGap = (x, z) => {
    let d = 1e9;
    routes.forEach((p, j) => {
      for (let q = 1; q < p.length; q++) {
        d = Math.min(d, distance(x, z, p[q - 1], p[q]) - (j === 0 ? 2.4 : 1.3));
      }
    });
    return d;
  };
  const free = (x, z, r) => blocked.every((b) => Math.hypot(x - b.x, z - b.z) > r + b.r);
  const ok = (x, z, r, road = true) => dry(x, z) && free(x, z, r) && (!road || roadGap(x, z) > r);
  const spot = (x, z, r, reach = 22, road = true) => {
    for (let k = 0; k < 400; k++) {
      const a = k * 2.399, d = Math.sqrt(k) * (reach / 20);
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (ok(px, pz, r, road)) return [px, pz];
    }
    return null;
  };
  const foot = (x, z, r) => Math.min(H(x, z), H(x + r * 0.7, z), H(x - r * 0.7, z), H(x, z + r * 0.7), H(x, z - r * 0.7));
  const put = (type, x, z, yaw = 0, s = 1, color = 0xffffff, y = null) => {
    const sc = Array.isArray(s) ? s : [s, s, s];
    statics.push({ type, x: cx + x, z: cz + z, y: y ?? foot(x, z, 1.2 * sc[0]) - 0.08, yaw, s: sc, color });
  };
  const reserve = (x, z, r, zone) => {
    blocked.push({ x, z, r });
    if (zone) (zones[zone] ||= []).push([x, z]);
  };
  const face = (x, z, tx, tz) => yawOf(tx - x, tz - z);
  // Tìm tâm x và nửa bề rộng nhánh sông tại độ sâu z (nếu mask sông trống trong test phẳng thì trả về ORC_RIVER)
  const riverMid = (z) => {
    const guess = orcRiverX(z);
    let a = null, b = null;
    for (let x = guess - 20; x <= guess + 20; x += 0.5) {
      const wet = !dry(x, z);
      if (wet && a === null) a = x;
      if (wet) b = x;
      else if (a !== null && x - b > 3) break;
    }
    return a === null ? { mid: guess, half: 6 } : { mid: (a + b) / 2, half: (b - a) / 2 };
  };
  const rnd = (() => {
    let s = 7177;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  })();

  const ctx = {
    cx, cz, realm, H, worldH, dry, free, ok, spot, foot, put, reserve, face, rnd,
    riverMid, riverX: orcRiverX, roads, routes, smokes, steams, zones, extras,
  };

  // Gọi lần lượt từng khu, gom các đối tượng động trả về
  const dynamics = [];
  for (const mod of ZONES) {
    const res = mod.place(ctx);
    if (!res) continue;
    if (Array.isArray(res)) dynamics.push(...res);
    else dynamics.push(res);
  }

  return {
    center: [cx, cz],
    statics,
    zones,
    smokes,
    steams,
    railPts: extras.railPts ?? [],
    caravanPath: extras.caravanPath ?? [],
    wheel: extras.wheel ?? null,
    dynamics,
  };
}

export function createOrcCapital(realm, _ctx = {}) {
  const group = new THREE.Group();
  group.name = 'orcCapital';
  const plan = layoutOrcCapital(realm);
  if (!plan) return { group, places: [], plan: null, update() {} };
  const geos = orcModels();
  const mat = instancedMaterial({ build: true });
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Dựng InstancedMesh theo loại vật tĩnh
  const byType = {};
  for (const it of plan.statics) (byType[it.type] ||= []).push(it);
  for (const [type, list] of Object.entries(byType)) {
    const mesh = new THREE.InstancedMesh(geos[type], mat, list.length);
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.yaw, 0);
      dummy.scale.set(...it.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(it.color));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }

  // Phần động chung: khói lò, khói bếp, khói núi lửa và hơi suối nóng dùng billboard mềm bán trong suốt
  // (thay khối cầu đặc hình ky bowling ở bản cũ)
  const puffsPer = 10;
  const sources = [...plan.smokes, ...plan.steams];
  const puffCount = Math.max(1, sources.length * puffsPer);
  const puffGeo = new THREE.PlaneGeometry(2.2, 2.2);
  const puffAlpha = new Float32Array(puffCount);
  const puffColor = new Float32Array(puffCount * 3);
  puffGeo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(puffAlpha, 1));
  puffGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(puffColor, 3));
  sources.forEach((s, i) => {
    color.set(s.c);
    for (let k = 0; k < puffsPer; k++) {
      const idx = (i * puffsPer + k) * 3;
      puffColor[idx] = color.r;
      puffColor[idx + 1] = color.g;
      puffColor[idx + 2] = color.b;
    }
  });
  const puffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {},
    vertexShader: `
      attribute float aAlpha;
      attribute vec3 aColor;
      varying vec2 vUv;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sc = length(instanceMatrix[0].xyz);
        mvPos.xy += position.xy * sc;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float soft = smoothstep(1.0, 0.15, d);
        float a = soft * soft * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
  });
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, puffCount);
  puffs.frustumCulled = false;
  puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(puffs);

  // Phần động do từng khu đăng ký (bánh xe nước, xe quặng, đoàn voi…)
  const dynMeshes = plan.dynamics.map((d) => {
    const mesh = new THREE.InstancedMesh(geos[d.type], mat, d.count);
    for (let i = 0; i < d.count; i++) mesh.setColorAt(i, color.set(d.color ?? 0xffffff));
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    return { d, mesh };
  });

  let animated = false;
  function update(camera, time = 0) {
    const [cx, cz] = plan.center;
    const dist = Math.hypot(camera.position.x - cx, camera.position.z - cz);
    group.visible = dist < VIEW_DIST;
    if (!group.visible) return;
    const near = dist < ANIM_DIST + 200;
    if (!near && animated) return;
    animated = true;

    sources.forEach((s, i) => {
      const dark = s.c === 0x2c2a2a || s.thick === true;
      const thick = s.thick === true;
      const steam = s.c === 0xf4f6f8;
      const volcano = s.volcano === true;
      for (let k = 0; k < puffsPer; k++) {
        const idx = i * puffsPer + k;
        const speed = volcano ? 0.05 : steam ? 0.16 : thick ? 0.095 : 0.11;
        const t = (time * speed + k / puffsPer + i * 0.37) % 1;
        const driftX = Math.sin(time * 0.45 + k * 1.7 + i) * (volcano ? 14 : thick ? 4.2 : dark ? 2.5 : 1.1) + t * (volcano ? 36 : thick ? 14.0 : dark ? 7.5 : 1.8);
        const driftZ = -t * (volcano ? 18 : thick ? 5.5 : dark ? 3.2 : 1.0);
        const rise = t * (volcano ? 95 : thick ? 38 : dark ? 20 : steam ? 6.5 : 11);
        const baseScale = volcano ? 16 : thick ? 3.6 : dark ? 2.0 : steam ? 1.5 : 1.2;
        const expand = volcano ? 4.2 : thick ? 3.8 : dark ? 3.2 : steam ? 2.2 : 2.5;
        dummy.position.set(s.x + driftX, s.y + rise, s.z + driftZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(baseScale * (0.55 + t * expand));
        dummy.updateMatrix();
        puffs.setMatrixAt(idx, dummy.matrix);
        // Mờ dần vào lúc sinh và tan dần khi bay cao
        const fadeIn = Math.min(1, t / 0.12);
        const fadeOut = Math.pow(Math.max(0, 1 - t), thick ? 1.25 : 1.45);
        const peak = volcano ? 0.58 : thick ? 0.72 : dark ? 0.48 : steam ? 0.28 : 0.32;
        puffAlpha[idx] = fadeIn * fadeOut * peak;
      }
    });
    puffGeo.attributes.aAlpha.needsUpdate = true;
    puffs.instanceMatrix.needsUpdate = true;

    for (const { d, mesh } of dynMeshes) d.update(time, dummy, mesh, camera);
  }

  return { group, plan, places: [], update };
}
