// Thủ đô, thành phố, bến thuyền. Mỗi quốc gia có phong cách kiến trúc riêng.
import * as THREE from 'three';
import { world, heightAt, masksAt, regionAt, srcToWorld, mulberry } from './world.js';
import { buildingModels, instancedMaterial } from './models.js';
import { shared } from './shaders.js';

// quầng sáng ấm đèn đường hắt xuống đất, chỉ hiện về đêm
function createLampGlow(lamps) {
  const geo = new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uNight: shared.uNight },
    vertexShader: `
      varying vec2 vUv; varying float vDist;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        vDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uNight; varying vec2 vUv; varying float vDist;
      void main() {
        float a = max(0.0, 1.0 - dot(vUv, vUv));
        a *= a * uNight * (1.0 - smoothstep(200.0, 340.0, vDist));
        gl_FragColor = vec4(vec3(1.0, 0.58, 0.2) * a * 0.55, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, lamps.length);
  const m = new THREE.Matrix4();
  lamps.forEach((it, i) => mesh.setMatrixAt(i, m.makeTranslation(it.m.elements[12], it.m.elements[13] + 0.14, it.m.elements[14])));
  mesh.computeBoundingSphere();
  return mesh;
}

// Chùm sáng mờ dần theo chiều dài, một lượt vẽ chung cho các hải đăng.
function createBeaconSweep(towers) {
  const geometry = new THREE.CylinderGeometry(1.7, 0.105, 20, 24, 12, true);
  const position = geometry.attributes.position;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const f = (position.getY(i) + 10) / 20;
    const glow = (1 - f) ** 2 * (0.65 + 0.35 * Math.cos(f * Math.PI));
    colors.push(glow, glow * 0.81, glow * 0.46);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.translate(0, 10, 0).rotateZ(-Math.PI / 2 - 0.09).translate(0, 3.42, 0);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, towers.length);
  mesh.name = 'BeaconSweep';
  mesh.frustumCulled = false;
  mesh.visible = false;
  const transform = new THREE.Matrix4();
  const origin = new THREE.Vector3();
  const tint = new THREE.Color();
  function update(time, camera) {
    material.opacity = shared.uNight.value * 0.18;
    mesh.count = 0;
    if (material.opacity > 0.002) {
      for (const { m } of towers) {
        origin.setFromMatrixPosition(m);
        const d = camera ? origin.distanceTo(camera.position) : 0;
        if (d >= 245) continue;
        const gain = 1 - THREE.MathUtils.smoothstep(d, 135, 245);
        transform.makeRotationY(time * 0.54 + origin.x * 0.27).premultiply(m);
        mesh.setMatrixAt(mesh.count, transform);
        mesh.setColorAt(mesh.count++, tint.setRGB(gain, gain, gain));
      }
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return { mesh, update };
}

// Mẫu Blender trong wonders.glb và accents.glb.
const MOVING_DETAIL = { boat: 'coaster', blades: 'rotor' };
const DETAIL = {
  bridge: 'stoneSpan', dock: 'pier', lighthouse: 'beacon', windmill: 'mill', tent: 'nomad', crop: 'greens',
  redlamp: 'silkLamp', fence: 'ropeFence', hay: 'sheaves', adobe: 'c_adobe', garden: 'c_garden', lamp: 'c_lamp', cart: 'c_cart', crates: 'c_crates', house: 'c_house', shop: 'c_shop', longhouse: 'c_longhouse', well: 'c_well', hall: 'bm_hall', pagoda: 'bm_pagoda', wall: 'bm_wall', tower: 'bm_tower', stall: 'bm_stall' };
const DETAIL_NEAR = 42;
const CHUNK = 48;

const STYLE = {
  1: { roofs: [0x44627a, 0x5a7890, 0xc9d6e0], house: 'house', wall: 0x9aa2a8 },
  2: { roofs: [0x2f6b4a, 0x3f7a52, 0x8a4a30], house: 'house', wall: 0x8f8a76 },
  3: { roofs: [0xe0bc84, 0xd2a468, 0xefd6a8], house: 'adobe', wall: 0xcfa66e },
  4: { roofs: [0xa8442c, 0xc25a34, 0x7c3422], house: 'house', wall: 0xb2785a },
  5: { roofs: [0xb0542e, 0x8c3a2a, 0x5c5f66], house: 'house', wall: 0xb3aa98 },
  6: { roofs: [0x2d7e94, 0x3a98a8, 0xd9d2c0], house: 'house', wall: 0xc2c4bc },
  7: { roofs: [0x5d6368, 0x71767a, 0x6a4c3c], house: 'house', wall: 0x7e7f80 },
};

export function createSettlements() {
  const models = buildingModels();
  const lists = {};
  for (const k in models) lists[k] = [];
  const dummy = new THREE.Object3D();
  const add = (type, x, y, z, rot, sx, sy, sz, color) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    lists[type].push({ m: dummy.matrix.clone(), c: new THREE.Color(color) });
  };
  const dry = (x, z) => masksAt(x, z).river < 0.15 && heightAt(x, z) > 0.35;
  const sites = [];
  const chimneys = []; // vị trí nhả khói
  const mills = []; // cánh cối xay quay
  const flags = [];
  const streets = []; // đoạn phố cho cư dân đi lại

  world.meta.cities.forEach((city, ci) => {
    const rnd = mulberry(500 + ci);
    const [cx, cz] = srcToWorld(city.x, city.y);
    const capital = city.kind === 'capital';
    const st = STYLE[city.region];
    const R = capital ? 34 : 22;
    const wallR = capital ? 17 : 0;
    sites.push({ ...city, wx: cx, wz: cz, wy: Math.max(heightAt(cx, cz), 0), radius: R });
    const placed = [];
    const free = (x, z, r) => placed.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + r);
    const roof = () => st.roofs[(rnd() * st.roofs.length) | 0];
    const prng = mulberry(2600 + ci); // đồ vật cạnh nhà, tách riêng để không xô lệch bố cục phố

    // công trình trung tâm
    if (dry(cx, cz)) {
      const s = capital ? 1.7 : 0.9;
      if (city.region === 3 && !capital) add('hall', cx, heightAt(cx, cz) - 0.05, cz, 0, 1.4, 1.2, 1.4, roof());
      else add('pagoda', cx, heightAt(cx, cz) - 0.1, cz, 0, s, s, s, st.roofs[0]);
      placed.push({ x: cx, z: cz, r: capital ? 4 : 2.2 });
    }
    // cung điện và đình đài
    const halls = capital ? 14 : 3;
    for (let i = 0, tries = 0; i < halls && tries < 200; tries++) {
      const a = rnd() * Math.PI * 2, d = 4 + rnd() * (capital ? 9 : 7);
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!dry(x, z) || !free(x, z, 1.7)) continue;
      const s = 0.9 + rnd() * 0.45;
      add('hall', x, heightAt(x, z) - 0.05, z, Math.round(rnd() * 4) * (Math.PI / 2), s, s, s, roof());
      placed.push({ x, z, r: 1.6 * s });
      i++;
    }
    // nhà dân theo ô phố
    const spacing = 1.75;
    const base = rnd() * Math.PI;
    const ca = Math.cos(base), sa = Math.sin(base);
    Object.assign(sites[sites.length - 1], { base, wallR, spacing });
    const n = Math.ceil(R / spacing);
    for (let j = -n; j <= n; j++) {
      for (let i = -n; i <= n; i++) {
        if (i % 4 === 0 || j % 5 === 0) continue; // đường phố
        const lx = i * spacing + (rnd() - 0.5) * 0.3, lz = j * spacing + (rnd() - 0.5) * 0.3;
        const d = Math.hypot(lx, lz);
        const x = cx + lx * ca - lz * sa, z = cz + lx * sa + lz * ca;
        const density = d < wallR ? 0.86 : Math.max(0, 1 - (d - wallR * 0.6) / (R - wallR * 0.6)) * 0.8;
        if (rnd() > density || (wallR && Math.abs(d - wallR) < 1.6) || !dry(x, z) || !free(x, z, 0.75)) continue;
        const s = 0.8 + rnd() * 0.35;
        const type = city.region === 3 && !capital && d > R * 0.6 ? 'tent' : st.house;
        const sy = s * (0.9 + rnd() * 0.5);
        const pickKind = rnd();
        const kind = type !== 'house' ? type : pickKind < 0.14 && d < R * 0.6 ? 'shop' : pickKind < 0.22 && d > 7 ? 'longhouse' : 'house';
        if (kind === 'longhouse' && !free(x, z, 1.3)) continue;
        add(kind, x, heightAt(x, z) - 0.06, z, -base + (rnd() < 0.5 ? 0 : Math.PI / 2), s, kind === 'house' ? sy : s, s, type === 'tent' ? 0xeadcc0 : roof());
        placed.push({ x, z, r: 0.6 });
        // thùng, chum, xe kéo dựng sát hồi nhà
        const roll = prng();
        if (type === 'house' && roll < 0.16) {
          const side = prng() < 0.5 ? 1 : -1, rot = -base + (prng() < 0.5 ? 0 : Math.PI / 2);
          const ox = Math.cos(-rot) * 0.8 * side, oz = Math.sin(-rot) * 0.8 * side;
          const px = x + ox, pz = z + oz;
          if (dry(px, pz) && free(px, pz, 0.3)) add(roll < 0.05 ? 'cart' : 'crates', px, heightAt(px, pz) - 0.02, pz, rot + prng() * 0.6 - 0.3, 1, 1, 1, 0xffffff);
        }
        if (type === 'house' && rnd() < 0.16) chimneys.push({ x, y: heightAt(x, z) + sy * 1.15, z, p: rnd() * 10 });
      }
    }
    // các dải phố chừa trống, cắt ở sông, tường thành và tháp giữa
    const walkR = R * 0.75;
    const center = capital ? 4.5 : 2.6;
    for (const [axis, every] of [[0, 4], [1, 5]]) {
      for (let k = -n; k <= n; k++) {
        if (k % every !== 0) continue;
        let run = [];
        const flush = () => {
          if (run.length > 3) streets.push({ site: sites.length - 1, a: run[0], b: run[run.length - 1], len: (run.length - 1) * 0.8 });
          run = [];
        };
        for (let t = -walkR; t <= walkR; t += 0.8) {
          const lx = axis ? t : k * spacing, lz = axis ? k * spacing : t;
          const d = Math.hypot(lx, lz);
          const x = cx + lx * ca - lz * sa, z = cz + lx * sa + lz * ca;
          if (d > walkR || d < center || (wallR && Math.abs(d - wallR) < 1.8) || !dry(x, z)) flush();
          else run.push([x, z]);
        }
        flush();
      }
    }
    // tường thành thủ đô, 8 cạnh, 4 cổng
    if (wallR) {
      const corners = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        corners.push([cx + Math.cos(a) * wallR, cz + Math.sin(a) * wallR]);
      }
      for (let i = 0; i < 8; i++) {
        const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % 8];
        const len = Math.hypot(bx - ax, bz - az);
        const segs = Math.ceil(len / 1.4);
        const rot = -Math.atan2(bz - az, bx - ax);
        for (let k = 0; k < segs; k++) {
          const t = (k + 0.5) / segs;
          const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
          if (i % 2 === 1 && Math.abs(t - 0.5) < 0.12) continue; // cổng
          if (dry(x, z)) add('wall', x, heightAt(x, z) - 0.1, z, rot, (len / segs) * 1.04, 1, 1, st.wall);
        }
        if (dry(ax, az)) {
          add('tower', ax, heightAt(ax, az) - 0.1, az, rot, 1.15, 1.15, 1.15, st.wall);
          flags.push({ x: ax, y: heightAt(ax, az) + 3.0, z: az, s: 1.2, c: world.meta.regions[city.region - 1].color });
        }
        if (i % 2 === 1) {
          for (const t of [0.34, 0.66]) {
            const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
            if (dry(x, z)) add('tower', x, heightAt(x, z) - 0.1, z, rot, 0.85, 1.05, 0.85, st.wall);
          }
        }
      }
    }
  });

  // đèn đường, giếng, cây vườn xen giữa nhà
  world.meta.cities.forEach((city, ci) => {
    const rnd = mulberry(1800 + ci);
    const [cx, cz] = srcToWorld(city.x, city.y);
    const capital = city.kind === 'capital';
    const R = capital ? 32 : 20;
    const blooms = city.region === 5 || city.region === 2 ? [0xf2a7c0, 0x4f8034] : city.region === 4 ? [0xc4502a, 0x8a7a30] : city.region === 1 ? [0x3a574c, 0xcfdde2] : [0x4f8034, 0x6a9c3c];
    const scatter = (type, n, min, max, scale, color) => {
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, d = min + Math.sqrt(rnd()) * (max - min);
        const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        const s = scale * (0.8 + rnd() * 0.45);
        if (dry(x, z)) add(type, x, heightAt(x, z) - 0.04, z, rnd() * 6.3, s, s, s, color());
      }
    };
    if (city.region !== 3) scatter('garden', capital ? 420 : 170, 3, R * 1.25, 1, () => blooms[(rnd() * blooms.length) | 0]);
    scatter('lamp', capital ? 150 : 55, 2.5, R * 0.8, 1, () => 0xffffff);
    scatter('well', capital ? 8 : 3, 5, R * 0.8, 1, () => 0xffffff);
  });

  // dãy đèn lồng đỏ dọc phố các kinh đô
  for (const st of streets) {
    if (sites[st.site].kind !== 'capital') continue;
    const dx = (st.b[0] - st.a[0]) / st.len, dz = (st.b[1] - st.a[1]) / st.len;
    for (let t = 0.8; t < st.len; t += 3.2) {
      const x = st.a[0] + dx * t - dz * 0.65, z = st.a[1] + dz * t + dx * 0.65;
      // tay đèn vươn vào phía lòng phố
      if (dry(x, z)) add('redlamp', x, heightAt(x, z) - 0.04, z, Math.atan2(-dx, -dz), 1, 1, 1, 0xffffff);
    }
  }

  // chợ và cờ giữa phố
  world.meta.cities.forEach((city, ci) => {
    const rnd = mulberry(1500 + ci);
    const [cx, cz] = srcToWorld(city.x, city.y);
    const n = city.kind === 'capital' ? 26 : 10;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = 4 + rnd() * 9;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (dry(x, z)) add('stall', x, heightAt(x, z) - 0.04, z, rnd() * 6.3, 0.85, 0.85, 0.85, [0xd9483b, 0xf0b429, 0x3a86a8, 0xe8e0cc][(rnd() * 4) | 0]);
    }
  });

  createCountryside({ add, dry, chimneys, mills });
  const bridges = [];
  createBridges({ add }, bridges);
  createCoast({ add });

  // thuyền buồm ở vùng nước nông ven bờ
  const rnd = mulberry(777);
  const coastal = world.meta.cities.filter((c) => c.region === 6 || ['Minh Giang', 'Phú An', 'Vân Thạch', 'Bạch Lâm', 'Hoàng Hà'].includes(c.name));
  const boatSpots = [];
  for (const city of coastal) {
    const [cx, cz] = srcToWorld(city.x, city.y);
    for (let i = 0, t = 0; i < 16 && t < 1500; t++) {
      const a = rnd() * Math.PI * 2, d = 15 + rnd() * 260;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (heightAt(x, z) > -1.2 || heightAt(x + 4, z) > -0.4 || heightAt(x - 4, z) > -0.4) continue;
      boatSpots.push({ x, z, rot: rnd() * Math.PI * 2, s: 1 + rnd() * 0.9, phase: rnd() * 10, c: rnd() < 0.5 ? 0xf0e6d0 : 0xb5543a });
      i++;
    }
  }
  // thuyền đánh cá rải rác ngoài khơi
  for (let i = 0, t = 0; i < 90 && t < 6000; t++) {
    const x = (rnd() - 0.5) * world.sizeX * 0.92, z = (rnd() - 0.5) * world.sizeZ * 0.92;
    if (heightAt(x, z) > -2 || (heightAt(x + 90, z) < 0 && heightAt(x - 90, z) < 0 && heightAt(x, z + 90) < 0 && heightAt(x, z - 90) < 0)) continue;
    boatSpots.push({ x, z, rot: rnd() * Math.PI * 2, s: 1.1 + rnd() * 1.4, phase: rnd() * 10, c: rnd() < 0.5 ? 0xf0e6d0 : 0xb5543a });
    i++;
  }
  for (const b of boatSpots) {
    // chọn bán kính lớn nhất mà cả vòng chạy đều là nước
    b.r = 1.5;
    for (const r of [16, 10, 6, 3.5]) {
      if (Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2).every((a) => heightAt(b.x + Math.cos(a) * r, b.z + Math.sin(a) * r) < -0.5)) {
        b.r = r;
        break;
      }
    }
    b.dir = rnd() < 0.5 ? 1 : -1;
    add('boat', b.x, 0.02, b.z, b.rot, b.s, b.s, b.s, b.c);
  }
  for (const f of flags) add('flag', f.x, f.y, f.z, 0, f.s, f.s, f.s, f.c);
  for (const m of mills) add('blades', m.x, m.y, m.z, m.rot, m.s, m.s, m.s, 0xffffff);

  const group = new THREE.Group();
  const mat = instancedMaterial({ build: true });
  // vật nhỏ chỉ hiện khi ở gần
  const smallMat = instancedMaterial({ fadeStart: 260, fadeEnd: 340, build: true });
  // các kiểu có mẫu Blender: mẫu đơn giản nhường chỗ trong bán kính DETAIL_NEAR khi mẫu chi tiết đã tải
  const farMaterials = new Map();
  const SMALL = new Set(['cart', 'crates', 'redlamp', 'crop', 'lamp', 'well', 'stall', 'fence', 'hay', 'garden']);
  const TILE = 420;
  const smallMeshes = [];
  let boats = null, blades = null, flagMesh = null;
  for (const [type, geo] of Object.entries(models)) {
    const items = lists[type];
    if (!items.length) continue;
    const build = (list, material) => {
      const mesh = new THREE.InstancedMesh(geo, material, list.length);
      list.forEach((it, i) => {
        mesh.setMatrixAt(i, it.m);
        mesh.setColorAt(i, it.c);
      });
      mesh.computeBoundingSphere();
      group.add(mesh);
      return mesh;
    };
    // vật chuyển động giữ một mesh; vật tĩnh chia theo ô để loại phần ngoài tầm nhìn
    if (!['boat', 'blades', 'flag'].includes(type)) {
      const tiles = new Map();
      for (const it of items) {
        const k = `${Math.floor(it.m.elements[12] / TILE)},${Math.floor(it.m.elements[14] / TILE)}`;
        if (!tiles.has(k)) tiles.set(k, []);
        tiles.get(k).push(it);
      }
      let material = SMALL.has(type) ? smallMat : mat;
      if (type in DETAIL) {
        material = instancedMaterial({ build: true, ...(SMALL.has(type) ? { fadeStart: 260, fadeEnd: 340 } : {}) });
        farMaterials.set(type, material);
      }
      for (const list of tiles.values()) {
        const mesh = build(list, material);
        if (SMALL.has(type)) smallMeshes.push(mesh);
      }
      continue;
    }
    // Mẫu động có khoảng chuyển riêng để cờ và các mẫu chưa tải vẫn hiển thị.
    const mesh = build(items, type in MOVING_DETAIL ? instancedMaterial({ build: true }) : mat);
    if (type === 'blades') {
      blades = mesh;
      mesh.frustumCulled = false;
    }
    if (type === 'flag') {
      flagMesh = mesh;
      mesh.frustumCulled = false;
    }
    if (type === 'boat') {
      boats = mesh;
      mesh.frustumCulled = false;
    }
  }

  const glow = createLampGlow(lists.lamp);
  const sweep = createBeaconSweep(lists.lighthouse);
  group.add(glow, sweep.mesh);

  // mẫu Blender chi tiết, chia ô nhỏ, chỉ bật các ô quanh camera
  const detailChunks = [];
  const moving = [];
  function syncMoving(camera) {
    for (const { far, near } of moving) {
      const matrices = far.instanceMatrix.array;
      let n = 0;
      for (let i = 0; i < far.count; i++) {
        const start = i * 16;
        if (camera) {
          const dx = matrices[start + 12] - camera.position.x;
          const dy = matrices[start + 13] - camera.position.y;
          const dz = matrices[start + 14] - camera.position.z;
          if (dx * dx + dy * dy + dz * dz > (DETAIL_NEAR + 0.1) ** 2) continue;
        }
        near.instanceMatrix.array.set(matrices.subarray(start, start + 16), n * 16);
        near.instanceColor.array.set(far.instanceColor.array.subarray(i * 3, i * 3 + 3), n * 3);
        n++;
      }
      near.count = n;
      near.visible = n > 0;
      if (!n) continue;
      for (const attr of [near.instanceMatrix, near.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, n * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }

  function addDetail(blend) {
    const nearSwap = { value: new THREE.Vector2(0, DETAIL_NEAR) };
    const dmat = instancedMaterial({ swap: nearSwap });
    const plain = instancedMaterial({ swap: nearSwap, roofLines: false });
    for (const [type, far] of Object.entries({ boat: boats, blades })) {
      const geo = blend[MOVING_DETAIL[type]];
      if (!far || !geo) continue;
      const near = new THREE.InstancedMesh(geo, plain, far.count);
      near.setColorAt(0, new THREE.Color());
      near.frustumCulled = false;
      near.count = 0;
      far.material.uniforms.uSwap.value.x = DETAIL_NEAR;
      moving.push({ far, near });
      group.add(near);
    }
    for (const [type, key] of Object.entries(DETAIL)) {
      const geo = blend[key];
      if (!geo || !lists[type]?.length) continue;
      farMaterials.get(type).uniforms.uSwap.value.x = DETAIL_NEAR;
      const chunks = new Map();
      for (const it of lists[type]) {
        const k = `${Math.floor(it.m.elements[12] / CHUNK)},${Math.floor(it.m.elements[14] / CHUNK)}`;
        if (!chunks.has(k)) chunks.set(k, []);
        chunks.get(k).push(it);
      }
      for (const list of chunks.values()) {
        const mesh = new THREE.InstancedMesh(geo, type === 'crop' || type === 'tent' ? plain : dmat, list.length);
        list.forEach((it, i) => {
          mesh.setMatrixAt(i, it.m);
          mesh.setColorAt(i, it.c);
        });
        mesh.computeBoundingSphere();
        mesh.visible = false;
        group.add(mesh);
        detailChunks.push(mesh);
      }
    }
  }

  function update(time, camera) {
    glow.visible = shared.uNight.value > 0.02;
    sweep.update(time, camera);
    if (camera) {
      for (const m of smallMeshes) m.visible = m.boundingSphere.center.distanceTo(camera.position) < m.boundingSphere.radius + 340;
      for (const m of detailChunks) m.visible = m.boundingSphere.center.distanceTo(camera.position) < m.boundingSphere.radius + DETAIL_NEAR;
    }
    mills.forEach((m, i) => {
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(0, m.rot, time * m.w, 'YXZ');
      dummy.scale.setScalar(m.s);
      dummy.updateMatrix();
      blades.setMatrixAt(i, dummy.matrix);
    });
    if (blades) blades.instanceMatrix.needsUpdate = true;
    flags.forEach((f, i) => {
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(0, 0.5 + Math.sin(time * 3.1 + f.x) * 0.22 + Math.sin(time * 5.3 + f.z) * 0.08, 0);
      dummy.scale.setScalar(f.s);
      dummy.updateMatrix();
      flagMesh.setMatrixAt(i, dummy.matrix);
    });
    if (flagMesh) flagMesh.instanceMatrix.needsUpdate = true;
    if (!boats) return syncMoving(camera);
    boatSpots.forEach((b, i) => {
      // chạy vòng quanh điểm neo, mũi hướng theo chiều đi
      const t = (time * (b.dir || 1) * 1.1) / b.r + b.phase;
      dummy.position.set(b.x + Math.cos(t) * b.r, 0.04 + Math.sin(time * 1.4 + b.phase) * 0.05, b.z + Math.sin(t) * b.r);
      dummy.rotation.set(Math.sin(time * 1.1 + b.phase) * 0.05, -t - ((b.dir || 1) * Math.PI) / 2, 0);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix();
      boats.setMatrixAt(i, dummy.matrix);
    });
    boats.instanceMatrix.needsUpdate = true;
    syncMoving(camera);
  }

  return { group, sites, chimneys, boatSpots, bridges, streets, clearings, update, addDetail };
}

// vùng đất đã khai hoang (không mọc cây lớn)
export const clearings = [];
// điểm (x, z) có nằm trên thửa ruộng của làng c không (pad: lề thêm cho tán cây)
export const inField = (c, x, z, pad = 0) => !!c.field && Math.abs(c.field.x - x) < 2.3 + pad && Math.abs(c.field.z - z) < 2.3 + pad;

// làng quê dọc đường và giữa đồng: nhà, rơm, hàng rào, cối xay
function createCountryside({ add, dry, chimneys, mills }) {
  const rnd = mulberry(2024);
  const centres = [];
  const farFromAll = (x, z) =>
    world.meta.cities.every((c) => {
      const [cx, cz] = srcToWorld(c.x, c.y);
      return Math.hypot(cx - x, cz - z) > 55;
    }) && centres.every((c) => Math.hypot(c.x - x, c.z - z) > 70);
  const candidates = [];
  for (const road of world.meta.roads) {
    for (let i = 8; i < road.length - 8; i += 11) {
      const [x, z] = srcToWorld(...road[i]);
      candidates.push([x + (rnd() - 0.5) * 22, z + (rnd() - 0.5) * 22]);
    }
  }
  for (let i = 0; i < 2600; i++) candidates.push([(rnd() - 0.5) * world.sizeX * 0.9, (rnd() - 0.5) * world.sizeZ * 0.9]);

  for (const [vx, vz] of candidates) {
    if (centres.length >= 330) break;
    const h = heightAt(vx, vz);
    const m = masksAt(vx, vz);
    if (h < 0.7 || h > 20 || m.road > 0.3 || !dry(vx, vz) || !farFromAll(vx, vz)) continue;
    if (Math.abs(heightAt(vx + 6, vz) - h) > 2.2 || Math.abs(heightAt(vx, vz + 6) - h) > 2.2) continue;
    centres.push({ x: vx, z: vz });
    clearings.push({ x: vx, z: vz, r: 11 });
    const region = regionAt(vx, vz);
    const st = STYLE[region ? region.id : 5];
    const used = [];
    const spot = (radius, clear) => {
      for (let t = 0; t < 20; t++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * radius;
        const x = vx + Math.cos(a) * d, z = vz + Math.sin(a) * d;
        const mk = masksAt(x, z);
        if (!dry(x, z) || mk.road > 0.25 || !used.every((u) => Math.hypot(u.x - x, u.z - z) > u.r + clear)) continue;
        used.push({ x, z, r: clear });
        return { x, z, y: heightAt(x, z) };
      }
      return null;
    };
    const houses = 5 + ((rnd() * 10) | 0);
    for (let i = 0; i < houses; i++) {
      const p = spot(9, 0.85);
      if (!p) continue;
      const s = 0.75 + rnd() * 0.3;
      const type = m.desert > 0.5 ? (rnd() < 0.6 ? 'adobe' : 'tent') : 'house';
      add(type, p.x, p.y - 0.06, p.z, rnd() * 6.3, s, s, s, type === 'tent' ? 0xeadcc0 : st.roofs[(rnd() * st.roofs.length) | 0]);
      if (type === 'house' && rnd() < 0.4) chimneys.push({ x: p.x, y: p.y + s * 1.1, z: p.z, p: rnd() * 10 });
    }
    if (m.desert > 0.5) continue;
    // thửa ruộng có luống, nông dân làm việc ở đây
    const field = spot(13, 2.6);
    if (field) {
      const alongX = rnd() < 0.5;
      const color = [0x6aa83a, 0x8cbc40, 0xd8b83c][(rnd() * 3) | 0];
      for (let row = 0; row < 6; row++) {
        const off = (row - 2.5) * 0.7;
        const x = field.x + (alongX ? 0 : off), z = field.z + (alongX ? off : 0);
        const ends = [-2, 0, 2].map((t) => [x + (alongX ? t : 0), z + (alongX ? 0 : t)]);
        if (ends.some(([ex, ez]) => !dry(ex, ez) || masksAt(ex, ez).road > 0.25 || Math.abs(heightAt(ex, ez) - heightAt(x, z)) > 0.25)) continue;
        add('crop', x, heightAt(x, z) - 0.02, z, alongX ? 0 : Math.PI / 2, 1, 1, 1, color);
      }
      clearings[clearings.length - 1].field = { x: field.x, z: field.z, alongX };
    }
    for (let i = 0; i < 7; i++) {
      const p = spot(13, 0.45);
      if (p) add('hay', p.x, p.y - 0.04, p.z, 0, 0.8, 0.8 + rnd() * 0.4, 0.8, 0xffffff);
    }
    // bãi rào chăn nuôi hình chữ nhật
    const pen = spot(13, 3.2);
    if (pen) {
      const w = 5, d = 4;
      for (let i = 0; i < w; i++) {
        for (const side of [-d / 2, d / 2]) {
          const x = pen.x - w / 2 + i + 0.5, z = pen.z + side;
          if (dry(x, z)) add('fence', x, heightAt(x, z) - 0.03, z, 0, 1, 1, 1, 0xffffff);
        }
      }
      for (let i = 0; i < d; i++) {
        for (const side of [-w / 2, w / 2]) {
          const x = pen.x + side, z = pen.z - d / 2 + i + 0.5;
          if (dry(x, z)) add('fence', x, heightAt(x, z) - 0.03, z, Math.PI / 2, 1, 1, 1, 0xffffff);
        }
      }
    }
    if (rnd() < 0.45) {
      const p = spot(14, 1.8);
      if (p) {
        const s = 1.15, rot = 0.5;
        add('windmill', p.x, p.y - 0.1, p.z, rot, s, s, s, st.roofs[0]);
        mills.push({ x: p.x + Math.sin(rot) * 0.74 * s, y: p.y - 0.1 + 2.05 * s, z: p.z + Math.cos(rot) * 0.74 * s, rot, s, w: 0.7 + rnd() * 0.6 });
      }
    }
  }
}

// cầu đá ở mọi chỗ đường cắt sông
function createBridges({ add }, done) {
  for (const road of world.meta.roads) {
    const pts = [];
    for (let i = 0; i < road.length - 1; i++) {
      const a = srcToWorld(...road[i]), b = srcToWorld(...road[i + 1]);
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (let k = 0; k < n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    for (let i = 0; i < pts.length; i++) {
      if (masksAt(...pts[i]).river < 0.38) continue;
      let j = i;
      while (j < pts.length - 1 && masksAt(...pts[j]).river >= 0.38) j++;
      const a = pts[Math.max(0, i - 3)], b = pts[Math.min(pts.length - 1, j + 3)];
      i = j + 4;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      if (len > 45 || done.some((d) => Math.hypot(d[0] - x, d[1] - z) < 14)) continue;
      done.push([x, z]);
      const y = Math.max(heightAt(x, z), 0) - 0.1;
      add('bridge', x, y, z, -Math.atan2(b[1] - a[1], b[0] - a[0]), len, 1.2, 1.7, 0xffffff);
    }
  }
}

// bến gỗ quanh các thành phố ven biển và hải đăng trên mũi đất
function createCoast({ add }) {
  const rnd = mulberry(31);
  const shore = (x, z) => {
    const h = heightAt(x, z);
    if (h < 0.25 || h > 3) return null;
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      if (heightAt(x + Math.cos(ang) * 4, z + Math.sin(ang) * 4) < -0.4) return ang;
    }
    return null;
  };
  for (const c of world.meta.cities) {
    const [cx, cz] = srcToWorld(c.x, c.y);
    const placed = [];
    for (let t = 0; t < 2500 && placed.length < 4; t++) {
      const a = rnd() * Math.PI * 2, d = 10 + rnd() * 90;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const sea = shore(x, z);
      if (sea === null || placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 9)) continue;
      placed.push([x, z]);
      add('dock', x + Math.cos(sea) * 1.8, 0.05, z + Math.sin(sea) * 1.8, -sea, 1.3, 1, 1.2, 0xffffff);
    }
  }
  const lights = [];
  for (let t = 0; t < 60000 && lights.length < 34; t++) {
    const x = (rnd() - 0.5) * world.sizeX * 0.94, z = (rnd() - 0.5) * world.sizeZ * 0.94;
    if (shore(x, z) === null || lights.some((p) => Math.hypot(p[0] - x, p[1] - z) < 380)) continue;
    lights.push([x, z]);
    add('lighthouse', x, heightAt(x, z) - 0.2, z, 0, 1.3, 1.3, 1.3, 0xffffff);
  }
}

// đàn chim lượn quanh camera
export class Birds {
  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, -0.8, 0, -0.1, 0, 0, -0.1, 0, 0, 0.25, 0, 0, -0.1, 0.8, 0, -0.1], 3));
    this.material = new THREE.MeshBasicMaterial({ color: 0x23262b, side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(geo, this.material, 60);
    this.mesh.frustumCulled = false;
    this.dummy = new THREE.Object3D();
    const rnd = mulberry(5);
    this.birds = Array.from({ length: 60 }, (_, i) => ({ flock: i % 4, ox: (rnd() - 0.5) * 14, oy: (rnd() - 0.5) * 4, oz: (rnd() - 0.5) * 14, p: rnd() * 6 }));
    this.flocks = Array.from({ length: 4 }, (_, i) => ({ x: 0, z: 0, set: false, r: 18 + i * 7, w: 0.12 + i * 0.03 }));
  }

  update(camera, time) {
    this.mesh.visible = camera.position.y < 160;
    if (!this.mesh.visible) return;
    this.flocks.forEach((f, i) => {
      if (!f.set || Math.hypot(f.x - camera.position.x, f.z - camera.position.z) > 260) {
        const a = i * 1.9 + time;
        f.x = camera.position.x + Math.cos(a) * 90;
        f.z = camera.position.z + Math.sin(a) * 90;
        f.y = Math.max(heightAt(f.x, f.z), 0) + 12 + i * 3;
        f.set = true;
      }
    });
    this.birds.forEach((b, i) => {
      const f = this.flocks[b.flock];
      const a = time * f.w + b.flock;
      this.dummy.position.set(f.x + Math.cos(a) * f.r + b.ox, f.y + b.oy + Math.sin(time + b.p) * 0.6, f.z + Math.sin(a) * f.r + b.oz);
      this.dummy.rotation.set(0, -a, 0);
      const flap = Math.sin(time * 7 + b.p);
      this.dummy.scale.set(0.8 + Math.abs(flap) * 0.25, 1, 0.8);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
