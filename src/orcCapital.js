// Kinh đô Orc 石州 (vùng 7 石原): bộ điều phối ghép các khu trong src/orc/.
// Tìm tâm kinh đô, dựng đồ thị mạng đường có thứ bậc (chính / nhánh / ngõ chợ / cầu),
// tạo ctx dùng chung, gọi lần lượt các khu, dựng InstancedMesh, dải đường bám địa hình và phần động.
// Tọa độ cục bộ tính từ tâm kinh đô, -z là hướng bắc, +x là hướng đông.
import * as THREE from 'three';
import { heightAt, masksAt, world, srcToWorld } from './world.js';
import { layout, distance } from './atlas.js';
import { instancedMaterial, merge } from './models.js';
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

// Dựng mạng đường có thứ bậc (đồ thị nút–cạnh):
// - main (rộng 6): cầu gỗ có mái (tây) → quảng trường → cổng nam đấu trường
// - branch (rộng 4): quảng trường → pháo đài / đại doanh / khu lò rèn / sảnh yến → cầu nhỏ → suối nóng & vòng đá; bờ đông cầu gỗ → kho tròn & ruộng
// - lane (rộng 2): lưới ngõ hơi cong chia chợ thành các ô phố quanh quảng trường trung tâm (bán kính 12)
function buildRoadGraph(riverMid) {
  const rv55 = riverMid(55);
  const brX = rv55.mid ?? orcRiverX(55);
  const brHalf = Math.max(10, Math.ceil(((rv55.half ?? 7) + 4) / 4) * 4);
  const rv12 = riverMid(12);
  const smX = rv12.mid ?? orcRiverX(12);
  const smHalf = Math.max(7, (rv12.half ?? 5.5) + 2.5);

  const nodes = {
    plaza: [0, 0],
    plazaSouth: [14, 18],
    plazaNorth: [-2, -26],
    arenaGate: [0, -49],
    bridgeWest: [brX - brHalf, 55],
    bridgeEast: [brX + brHalf, 55],
    farms: [98, 66],
    fields: [128, 92],
    fortMid1: [30, -20],
    fortMid2: [64, -36],
    fortressFoot: [95, -52],
    barMid1: [-24, -24],
    barMid2: [-46, -50],
    barracksGate: [-62, -75],
    forgeMid: [-36, 26],
    forgeYard: [-74, 52],
    feastHall: [46, -5],
    smallBridgeW: [smX - smHalf, 12],
    smallBridgeE: [smX + smHalf, 12],
    springs: [122, 24],
    stonesMid: [108, -8],
    stones: [134, -22],
    // Nút ngõ chợ hơi cong chia ô phố quanh quảng trường
    nw1: [-36, -12], nw2: [-68, -10],
    w1: [-36, 12], w2: [-68, 14],
    sw1: [-22, 32],
    n1: [-34, -32], n2: [24, -34],
    s1: [0, 34], s2: [24, 34],
    e1: [28, -4], e2: [32, 16],
  };

  const edges = [
    // Đường chính (main, rộng 6)
    { a: 'bridgeWest', b: 'plazaSouth', width: 6, kind: 'main' },
    { a: 'plazaSouth', b: 'plaza', width: 6, kind: 'main' },
    { a: 'plaza', b: 'plazaNorth', width: 6, kind: 'main' },
    { a: 'plazaNorth', b: 'arenaGate', width: 6, kind: 'main' },
    { a: 'bridgeWest', b: 'bridgeEast', width: 5.2, kind: 'bridge' },

    // Đường nhánh lớn (branch, rộng 4)
    { a: 'bridgeEast', b: 'farms', width: 4, kind: 'branch' },
    { a: 'farms', b: 'fields', width: 3.6, kind: 'branch' },
    { a: 'plaza', b: 'fortMid1', width: 4, kind: 'branch' },
    { a: 'fortMid1', b: 'fortMid2', width: 4, kind: 'branch' },
    { a: 'fortMid2', b: 'fortressFoot', width: 4, kind: 'branch' },
    { a: 'plaza', b: 'barMid1', width: 4, kind: 'branch' },
    { a: 'barMid1', b: 'barMid2', width: 4, kind: 'branch' },
    { a: 'barMid2', b: 'barracksGate', width: 4, kind: 'branch' },
    { a: 'plaza', b: 'forgeMid', width: 4, kind: 'branch' },
    { a: 'forgeMid', b: 'forgeYard', width: 4, kind: 'branch' },
    { a: 'plaza', b: 'e1', width: 4, kind: 'branch' },
    { a: 'e1', b: 'feastHall', width: 4, kind: 'branch' },
    { a: 'feastHall', b: 'smallBridgeW', width: 3.6, kind: 'branch' },
    { a: 'smallBridgeW', b: 'smallBridgeE', width: 3.4, kind: 'bridge' },
    { a: 'smallBridgeE', b: 'springs', width: 3.6, kind: 'branch' },
    { a: 'smallBridgeE', b: 'stonesMid', width: 3.4, kind: 'branch' },
    { a: 'stonesMid', b: 'stones', width: 3.4, kind: 'branch' },

    // Ngõ chợ (lane, rộng 2) — chia chợ thành các ô phố có trật tự quanh quảng trường
    { a: 'plaza', b: 'nw1', width: 2.2, kind: 'lane' },
    { a: 'nw1', b: 'nw2', width: 2.2, kind: 'lane' },
    { a: 'nw1', b: 'w1', width: 2.2, kind: 'lane' },
    { a: 'nw2', b: 'w2', width: 2.2, kind: 'lane' },
    { a: 'w1', b: 'w2', width: 2.2, kind: 'lane' },
    { a: 'w1', b: 'forgeMid', width: 2.2, kind: 'lane' },
    { a: 'nw1', b: 'n1', width: 2.2, kind: 'lane' },
    { a: 'n1', b: 'barMid1', width: 2.2, kind: 'lane' },
    { a: 'n1', b: 'plazaNorth', width: 2.2, kind: 'lane' },
    { a: 'plazaNorth', b: 'n2', width: 2.2, kind: 'lane' },
    { a: 'n2', b: 'fortMid1', width: 2.2, kind: 'lane' },
    { a: 'plazaSouth', b: 's1', width: 2.2, kind: 'lane' },
    { a: 's1', b: 'sw1', width: 2.2, kind: 'lane' },
    { a: 'sw1', b: 'forgeMid', width: 2.2, kind: 'lane' },
    { a: 'plazaSouth', b: 's2', width: 2.2, kind: 'lane' },
    { a: 's2', b: 'e2', width: 2.2, kind: 'lane' },
    { a: 'e2', b: 'e1', width: 2.2, kind: 'lane' },
  ];

  // Các tuyến đường chính/phụ dạng mảng điểm để tương thích với API cũ
  const main = ['bridgeEast', 'bridgeWest', 'plazaSouth', 'plaza', 'plazaNorth', 'arenaGate'].map((id) => nodes[id]);
  const routes = [
    main,
    ['plaza', 'fortMid1', 'fortMid2', 'fortressFoot'].map((id) => nodes[id]),
    ['plaza', 'barMid1', 'barMid2', 'barracksGate'].map((id) => nodes[id]),
    ['plaza', 'forgeMid', 'forgeYard'].map((id) => nodes[id]),
    ['plaza', 'e1', 'feastHall', 'smallBridgeW', 'smallBridgeE', 'springs'].map((id) => nodes[id]),
  ];

  return {
    nodes,
    edges,
    main,
    routes,
    plaza: { center: [0, 0], radius: 12 },
    bridge: { x: brX, z: 55, half: brHalf },
    smallBridge: { x: smX, z: 12, half: smHalf },
  };
}

/** Bố trí thuần (không tạo mesh) để kiểm thử: trả về danh sách vật tĩnh, vùng, đồ thị đường và phần động. */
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

  const H = (x, z) => heightAt(cx + x, cz + z);
  const worldH = (wx, wz) => heightAt(wx, wz);
  const dry = (x, z) => H(x, z) > 0.45 && masksAt(cx + x, cz + z).river < 0.12;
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

  const roadGraph = buildRoadGraph(riverMid);
  const { nodes, edges, routes, plaza } = roadGraph;

  // Khoảng cách rảnh tới mép ngoài đoạn đường gần nhất (âm nếu nằm trên đường)
  const roadGap = (x, z) => {
    let d = Math.hypot(x - plaza.center[0], z - plaza.center[1]) - plaza.radius;
    for (const e of edges) {
      if (e.kind === 'bridge') continue;
      d = Math.min(d, distance(x, z, nodes[e.a], nodes[e.b]) - e.width * 0.5);
    }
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
  const rnd = (() => {
    let s = 7177;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  })();

  const ctx = {
    cx, cz, realm, H, worldH, dry, free, ok, spot, foot, put, reserve, face, rnd, roadGap,
    riverMid, riverX: orcRiverX, roads: roadGraph, roadGraph, routes, smokes, steams, zones, extras,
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
    roadGraph,
    railPts: extras.railPts ?? [],
    caravanPath: extras.caravanPath ?? [],
    wheel: extras.wheel ?? null,
    dynamics,
  };
}

// Dựng dải đường đất nện bám địa hình (có viền sẫm hai bên) + quảng trường trung tâm trống
function buildRoadMesh(plan) {
  const [cx, cz] = plan.center;
  const { nodes, edges, plaza } = plan.roadGraph;
  const parts = [];
  const makeStrip = (a, b, w, yOff, col) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(2, Math.ceil(len / 4));
    const nx = -(b[1] - a[1]) / (len || 1);
    const nz = (b[0] - a[0]) / (len || 1);
    const verts = [];
    const indices = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      const lx = x - nx * (w * 0.5), lz = z - nz * (w * 0.5);
      const rx = x + nx * (w * 0.5), rz = z + nz * (w * 0.5);
      const ly = heightAt(cx + lx, cz + lz) + yOff;
      const ry = heightAt(cx + rx, cz + rz) + yOff;
      verts.push(cx + lx, ly, cz + lz, cx + rx, ry, cz + rz);
      if (i > 0) {
        const k = i * 2;
        indices.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const colors = new Float32Array(verts.length);
    const c = new THREE.Color(col);
    for (let i = 0; i < verts.length; i += 3) {
      colors[i] = c.r;
      colors[i + 1] = c.g;
      colors[i + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  };

  for (const e of edges) {
    if (e.kind === 'bridge') continue;
    const a = nodes[e.a], b = nodes[e.b];
    // Viền đá tối hai bên mép đường
    parts.push(makeStrip(a, b, e.width + 0.9, 0.11, 0x5c4a38));
    // Lòng đường đất nện sáng hơn ở giữa
    const roadCol = e.kind === 'main' ? 0xc29e70 : e.kind === 'branch' ? 0xb49064 : 0xa58359;
    parts.push(makeStrip(a, b, e.width, 0.16, roadCol));
  }

  // Quảng trường chợ trung tâm hình tròn lát đất sáng + viền đá
  const disc = (r, yOff, col) => {
    const geo = new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i) + plaza.center[0];
      const lz = pos.getZ(i) + plaza.center[1];
      pos.setXYZ(i, cx + lx, heightAt(cx + lx, cz + lz) + yOff, cz + lz);
    }
    geo.computeVertexNormals();
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color(col);
    for (let i = 0; i < pos.count; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  };
  parts.push(disc(plaza.radius + 0.8, 0.12, 0x5c4a38));
  parts.push(disc(plaza.radius, 0.17, 0xc8a678));

  const mesh = new THREE.Mesh(
    merge(parts),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  mesh.name = 'orcRoads';
  return mesh;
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

  // Dựng dải đường bám địa hình từ đồ thị đường
  group.add(buildRoadMesh(plan));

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

  // Phần động do từng khu đăng ký (bánh xe nước, xe quặng, đoàn voi, người đi chợ…)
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
