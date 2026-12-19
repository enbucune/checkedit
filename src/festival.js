// Không khí lễ hội trên bầu trời và đường phố các làng/thị trấn (phong cách anime low-poly):
// (1) Diều giấy nhiều màu bay trên làng ban ngày, dây diều cong xuống mặt đất, đuôi diều dài lắc lư theo gió (2–5 con/làng).
// (2) Đèn trời (đèn Khổng Minh) ban đêm 19h–2h: từng đợt bay lên chậm, phát sáng vàng cam, trôi theo gió rồi mờ dần (<= 12 cái/làng).
// (3) Dây cờ đuôi nheo và dây đèn lồng đỏ vắt ngang giữa các mái nhà trung tâm theo đường cong catenary, đèn lồng sáng về đêm.
// (4) Cột treo cờ lễ hội ở giữa làng lay phất theo gió.
// Chỉ tính toán và hiển thị quanh camera trong bán kính 400 đơn vị.
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';
import { part, merge, instancedMaterial } from './models.js';
import { shared, atmosphereGLSL } from './shaders.js';

export const TAU = Math.PI * 2;
export const RANGE = 400;
export const MIN_DRY_HEIGHT = 0.4;
export const MAX_SKY_LANTERNS = 12;
export const KITE_MIN_ALT = 6;
export const KITE_MAX_ALT = 25;

const TAIL_SEGMENTS = 7;
const KITE_STRING_SEGMENTS = 6;
const GARLAND_CORD_SEGMENTS = 6;

const KITE_COLORS = [0xe84838, 0x3698e8, 0xf4b428, 0x3eb878, 0xf06d92, 0x8d5ce6];
const TAIL_COLORS = [0xfff0c8, 0xffd166, 0xff7b72, 0x7ee0c8, 0xffb3c6, 0xc8b6ff];
const PENNANT_COLORS = [0xe63946, 0xf4b942, 0x2a9d8f, 0xf7ede2, 0x457b9d, 0xf28482];
const BANNER_COLORS = [0xd63228, 0x2b6cb0, 0xd98a1e, 0x2f855a, 0x9b2c2c];

const FORWARD_Z = new THREE.Vector3(0, 0, 1);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function normalizeHour(hour = 12) {
  const h = Number(hour);
  if (!Number.isFinite(h)) return 12;
  return ((h % 24) + 24) % 24;
}

// Ban ngày cho diều bay (~5h30 sáng tới ~18h45 chiều)
export function kiteDayFactor(hour) {
  const h = normalizeHour(hour);
  return smoothstep(5.4, 6.5, h) * (1 - smoothstep(17.6, 18.8, h));
}

// Khung giờ thả đèn trời Khổng Minh: ban đêm từ 19h đến 2h sáng
export function skyLanternFactor(hour) {
  const h = normalizeHour(hour);
  if (h < 19 && h > 2) return 0;
  const elapsed = h >= 19 ? h - 19 : h + 5; // 0..7 giờ
  return clamp(0.38 + Math.min(elapsed, 7 - elapsed) * 1.25, 0, 1);
}

// Hệ số đêm cho đèn lồng đỏ phát sáng
export function nightGlowFactor(hour) {
  const h = normalizeHour(hour);
  if (h >= 19 || h <= 4.8) return 1;
  if (h > 17.6 && h < 19) return smoothstep(17.6, 19, h);
  if (h > 4.8 && h < 6.3) return 1 - smoothstep(4.8, 6.3, h);
  return 0;
}

// Điểm trên đường cong dây võng catenary nối hai đầu a = [x,y,z] và b = [x,y,z] với độ võng sag tại giữa nhịp.
export function catenaryPoint(a, b, sag, t, k = 1.6) {
  const denom = Math.cosh(k) - 1;
  const drop = sag * (1 - (Math.cosh(k * (2 * t - 1)) - 1) / denom);
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - drop,
    a[2] + (b[2] - a[2]) * t,
  ];
}

// Điểm trên dây diều cong từ cọc neo mặt đất lên thân diều (võng nhẹ theo trọng lực và chiều gió).
function kiteStringPoint(ax, ay, az, kx, ky, kz, windX, windZ, t) {
  const sag = (1 - (2 * t - 1) ** 2) * (1.1 + (ky - ay) * 0.07);
  const bow = Math.sin(t * Math.PI) * 0.55;
  return [
    ax + (kx - ax) * t + windX * bow,
    ay + (ky - ay) * t - sag,
    az + (kz - az) * t + windZ * bow,
  ];
}

// ---------------------------------------------------------------- Quy hoạch thuần túy (tất định với mulberry)

export function planFestival(sites = [], land = { heightAt, masksAt }) {
  if (!Array.isArray(sites) || !sites.length) return [];
  const hAt = (x, z) => land.heightAt(x, z);
  const rAt = (x, z) => (land.masksAt ? (land.masksAt(x, z)?.river ?? 0) : 0);
  const isDry = (x, z) => hAt(x, z) >= MIN_DRY_HEIGHT && rAt(x, z) < 0.3;

  const items = [];

  sites.forEach((site, siteIndex) => {
    if (!site) return;
    // kinh đô Orc 石州 có trang trí riêng (orcCapital.js): không giăng dây cờ, cột lễ hội chung qua cổng đấu trường
    if (site.kind === 'capital' && site.region === 7) return;
    const wx = site.wx ?? site.x ?? 0;
    const wz = site.wz ?? site.z ?? 0;
    const R = Math.max(4, site.radius ?? site.r ?? 20);
    const capital = site.kind === 'capital';

    const seed = (
      Math.imul(Math.round(wx * 17), 668265263) ^
      Math.imul(Math.round(wz * 17), 374761393) ^
      Math.imul(siteIndex + 1, 2246822519) ^
      0x5f356495
    ) | 0;
    const rnd = mulberry(seed);
    const windAngle = rnd() * TAU;
    const windDx = Math.sin(windAngle);
    const windDz = Math.cos(windAngle);

    const inSite = (x, z, margin = 0) => Math.hypot(x - wx, z - wz) <= Math.max(0.5, R - margin);

    // (4) Một cột treo cờ lễ hội ở giữa làng
    let polePlaced = false;
    const poleMinR = Math.min(capital ? 4.4 : 2.6, R * 0.22);
    const poleMaxR = Math.min(capital ? 7.8 : 5.4, R * 0.6);
    for (let tries = 0; tries < 36 && !polePlaced; tries++) {
      const a = rnd() * TAU;
      const d = tries < 24 ? poleMinR + rnd() * Math.max(0.4, poleMaxR - poleMinR) : rnd() * R * 0.78;
      const px = wx + Math.cos(a) * d;
      const pz = wz + Math.sin(a) * d;
      if (!inSite(px, pz, 0.4) || !isDry(px, pz)) continue;
      const gh = hAt(px, pz);
      items.push({
        type: 'flagpole',
        site: siteIndex,
        x: px,
        y: gh,
        z: pz,
        groundY: gh,
        yaw: windAngle + (rnd() - 0.5) * 0.3,
        s: capital ? 1.18 : 1.0,
        color: BANNER_COLORS[(siteIndex + Math.floor(rnd() * BANNER_COLORS.length)) % BANNER_COLORS.length],
        phase: rnd() * TAU,
      });
      polePlaced = true;
    }

    // (1) Diều giấy nhiều màu bay trên làng ban ngày: mỗi làng 2–5 con, cao hơn mặt đất 6–25 đơn vị
    const kiteTarget = capital ? 3 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * 4); // 2..5
    const placedKites = [];
    for (let tries = 0; tries < 80 && placedKites.length < kiteTarget; tries++) {
      const a = rnd() * TAU;
      const d = Math.sqrt(rnd()) * R * 0.68;
      const ax = wx + Math.cos(a) * d;
      const az = wz + Math.sin(a) * d;
      if (!inSite(ax, az, 0.8) || !isDry(ax, az)) continue;

      const drift = 2.0 + rnd() * Math.min(3.8, R * 0.22);
      const jitterA = windAngle + (rnd() - 0.5) * 0.55;
      const kx = ax + Math.sin(jitterA) * drift;
      const kz = az + Math.cos(jitterA) * drift;
      if (!inSite(kx, kz, 0.5) || !isDry(kx, kz)) continue;
      if (placedKites.some((p) => Math.hypot(p.x - kx, p.z - kz) < 2.2)) continue;

      const groundY = hAt(kx, kz);
      const anchorY = hAt(ax, az);
      // Đặt độ cao tĩnh trong [9, 21.5] để kể cả khi nhấp nhô theo gió vẫn luôn nằm chặt trong [6, 25].
      const altitude = 9.0 + rnd() * 12.5;
      const ci = Math.floor(rnd() * KITE_COLORS.length);
      const kite = {
        type: 'kite',
        site: siteIndex,
        x: kx,
        y: groundY + altitude,
        z: kz,
        groundY,
        altitude,
        anchorX: ax,
        anchorY: anchorY + 0.25,
        anchorZ: az,
        yaw: jitterA,
        s: 1.9 + rnd() * 0.7, // diều to cho thấy rõ từ xa
        color: KITE_COLORS[ci],
        tailColor: TAIL_COLORS[(ci + 1 + Math.floor(rnd() * 2)) % TAIL_COLORS.length],
        phase: rnd() * TAU,
        swayAmp: 0.75 + rnd() * 0.65,
        bobAmp: 0.65 + rnd() * 0.65,
      };
      placedKites.push(kite);
      items.push(kite);
    }

    // (2) Đèn trời (đèn Khổng Minh) ban đêm 19h–2h: từng đợt bay lên chậm từ làng, tối đa 12 cái mỗi làng
    const lanternTarget = Math.min(
      MAX_SKY_LANTERNS,
      capital ? 10 + Math.floor(rnd() * 3) : 6 + Math.floor(rnd() * 7),
    ); // <= 12
    const waves = 3;
    let skyCount = 0;
    for (let tries = 0; tries < 90 && skyCount < lanternTarget; tries++) {
      const a = rnd() * TAU;
      const d = Math.sqrt(rnd()) * R * 0.76;
      const lx = wx + Math.cos(a) * d;
      const lz = wz + Math.sin(a) * d;
      if (!inSite(lx, lz, 0.5) || !isDry(lx, lz)) continue;
      const groundY = hAt(lx, lz);
      const wave = skyCount % waves;
      const wavePhase = (wave / waves + (rnd() - 0.5) * 0.11 + 1) % 1;
      items.push({
        type: 'skyLantern',
        site: siteIndex,
        x: lx,
        y: groundY + 0.6,
        z: lz,
        groundY,
        yaw: rnd() * TAU,
        s: 0.86 + rnd() * 0.3,
        wave,
        phase: wavePhase,
        wobble: rnd() * TAU,
        maxRise: 32 + rnd() * 15,
        driftX: windDx * (10 + rnd() * 8),
        driftZ: windDz * (10 + rnd() * 8),
      });
      skyCount++;
    }

    // (3) Dây cờ đuôi nheo / dây đèn lồng đỏ vắt ngang giữa các mái nhà ở trung tâm làng (tuyến cong catenary)
    const centerR = Math.min(R * 0.58, capital ? 15 : 10.5);
    const spanTarget = capital ? 8 : 5;
    let spanCount = 0;
    for (let tries = 0; tries < 90 && spanCount < spanTarget; tries++) {
      const a1 = rnd() * TAU;
      const d1 = Math.min(centerR * 0.85, 1.8 + rnd() * Math.max(1.2, centerR - 2.0));
      const ax = wx + Math.cos(a1) * d1;
      const az = wz + Math.sin(a1) * d1;
      if (!inSite(ax, az, 0.6) || !isDry(ax, az)) continue;

      const spanLen = Math.min(3.6 + rnd() * 4.8, R * 0.65);
      const spanAng = a1 + Math.PI * (0.45 + rnd() * 0.65);
      const bx = ax + Math.cos(spanAng) * spanLen;
      const bz = az + Math.sin(spanAng) * spanLen;
      if (Math.hypot(bx - wx, bz - wz) > centerR || !inSite(bx, bz, 0.6) || !isDry(bx, bz)) continue;

      // Kiểm tra mọi điểm dọc nhịp dây đều không nằm trên mặt nước
      let allDry = true;
      for (let s = 1; s <= 7; s++) {
        const t = s / 8;
        if (!isDry(ax + (bx - ax) * t, az + (bz - az) * t)) {
          allDry = false;
          break;
        }
      }
      if (!allDry) continue;

      const ay = hAt(ax, az) + 1.55 + rnd() * 0.55;
      const by = hAt(bx, bz) + 1.55 + rnd() * 0.55;
      const sag = 0.3 + spanLen * 0.05;
      const start = [ax, ay, az];
      const end = [bx, by, bz];
      const mid = catenaryPoint(start, end, sag, 0.5);
      const midGround = hAt(mid[0], mid[2]);
      if (midGround < MIN_DRY_HEIGHT) continue;

      const kind = spanCount % 2 === 0 ? 'lantern' : 'bunting';
      const yaw = Math.atan2(bx - ax, bz - az);

      items.push({
        type: 'garland',
        kind,
        site: siteIndex,
        x: mid[0],
        y: mid[1],
        z: mid[2],
        groundY: midGround,
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        sag,
        yaw,
      });

      if (kind === 'lantern') {
        const count = clamp(Math.round(spanLen * 0.95), 4, 7);
        for (let k = 1; k <= count; k++) {
          const t = k / (count + 1);
          const p = catenaryPoint(start, end, sag, t);
          const gh = hAt(p[0], p[2]);
          if (gh < MIN_DRY_HEIGHT) continue;
          items.push({
            type: 'redLantern',
            site: siteIndex,
            x: p[0],
            y: p[1],
            z: p[2],
            groundY: gh,
            yaw,
            s: 0.9 + rnd() * 0.22,
            color: k % 3 === 0 ? 0xeb3b24 : 0xd8241c,
            phase: rnd() * TAU + k * 0.6,
          });
        }
      } else {
        const count = clamp(Math.round(spanLen * 1.45), 6, 10);
        for (let k = 1; k <= count; k++) {
          const t = k / (count + 1);
          const p = catenaryPoint(start, end, sag, t);
          const gh = hAt(p[0], p[2]);
          if (gh < MIN_DRY_HEIGHT) continue;
          items.push({
            type: 'pennant',
            site: siteIndex,
            x: p[0],
            y: p[1],
            z: p[2],
            groundY: gh,
            yaw,
            s: 0.92 + rnd() * 0.18,
            color: PENNANT_COLORS[(k + siteIndex) % PENNANT_COLORS.length],
            phase: rnd() * TAU + k * 0.45,
          });
        }
      }
      spanCount++;
    }
  });

  return items;
}

// ---------------------------------------------------------------- Hình học low-poly phong cách anime

function triGeo(verts) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

function buildKiteGeo() {
  // Cánh diều hình thoi cánh én hơi gập chữ V để bắt sáng mảng cel-shading rõ ràng
  const nose = [0, 0.04, 0.52];
  const tail = [0, 0.01, -0.56];
  const left = [-0.46, -0.05, 0.08];
  const right = [0.46, -0.05, 0.08];
  const swallowL = [-0.2, -0.02, -0.74];
  const swallowR = [0.2, -0.02, -0.74];

  const wingL = triGeo([...nose, ...left, ...tail]);
  const wingR = triGeo([...nose, ...tail, ...right]);
  const finL = triGeo([...tail, ...left, ...swallowL]);
  const finR = triGeo([...tail, ...swallowR, ...right]);

  // Hoạ tiết mắt/hoa văn kem sáng trên lưng diều và nan tre chữ thập
  const emblem = new THREE.OctahedronGeometry(0.15, 0);
  emblem.scale(1.15, 0.22, 1.5);
  const spine = new THREE.BoxGeometry(0.026, 0.026, 1.08);
  const spar = new THREE.BoxGeometry(0.9, 0.024, 0.026);

  return merge([
    part(wingL, 0xffffff, { tint: 1 }),
    part(wingR, 0xf2f2f2, { tint: 1 }),
    part(finL, 0xe6e6e6, { tint: 1 }),
    part(finR, 0xe6e6e6, { tint: 1 }),
    part(emblem, 0xfff4d6, { y: 0.035, z: 0.06 }),
    part(spine, 0xc7a052, { y: 0.02, z: -0.02 }),
    part(spar, 0xc7a052, { y: -0.01, z: 0.08 }),
  ]);
}

function buildKiteTailGeo() {
  // Một đốt nơ giấy trên đuôi diều dài
  const bow = new THREE.OctahedronGeometry(0.11, 0);
  bow.scale(1.25, 0.32, 0.78);
  return merge([part(bow, 0xffffff, { tint: 1 })]);
}

function buildCordSegmentGeo() {
  // Đoạn dây đơn vị dài 1 dọc +Z (từ z=0 đến z=1) để nối khít hai điểm 3D bất kỳ
  const g = new THREE.CylinderGeometry(1, 1, 1, 4);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, 0.5);
  return merge([part(g, 0xffffff, { tint: 1 })]);
}

function buildSkyLanternGeo() {
  // Đèn Khổng Minh: bầu giấy cam phồng trên thon dưới, vành tre và tim lửa sáng rực ở đáy
  const body = new THREE.CylinderGeometry(0.24, 0.15, 0.42, 7, 1, true);
  const dome = new THREE.ConeGeometry(0.24, 0.14, 7);
  const rim = new THREE.CylinderGeometry(0.155, 0.155, 0.026, 7);
  const flame = new THREE.OctahedronGeometry(0.068, 0);
  flame.scale(0.9, 1.35, 0.9);
  const halo = new THREE.IcosahedronGeometry(0.31, 1);
  halo.scale(1, 1.18, 1);

  return merge([
    part(halo, 0xff8a24, { y: 0.24, glow: 0.22 }),
    part(body, 0xff9d3b, { y: 0.22, glow: 0.68 }),
    part(dome, 0xff8520, { y: 0.5, glow: 0.52 }),
    part(rim, 0x5c3a20, { y: 0.02, glow: 0.1 }),
    part(flame, 0xfff3b0, { y: 0.09, glow: 1.0 }),
  ]);
}

function buildRedLanternGeo() {
  // Gốc (0,0,0) nằm ở móc treo trên dây catenary để đèn đung đưa tự nhiên quanh điểm treo
  const globe = new THREE.IcosahedronGeometry(0.145, 1);
  globe.scale(1, 0.88, 1);
  const capTop = new THREE.CylinderGeometry(0.075, 0.09, 0.032, 7);
  const capBot = new THREE.CylinderGeometry(0.085, 0.07, 0.03, 7);
  const core = new THREE.OctahedronGeometry(0.055, 0);
  const tassel = new THREE.ConeGeometry(0.028, 0.11, 5);

  return merge([
    part(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 4), 0x3b281c, { y: -0.025 }),
    part(capTop, 0xe8b634, { y: -0.06 }),
    part(globe, 0xffffff, { y: -0.18, glow: 0.42, tint: 1 }),
    part(capBot, 0xe8b634, { y: -0.3 }),
    part(core, 0xffd86b, { y: -0.29, glow: 0.92 }),
    part(tassel, 0xd8241c, { y: -0.37, glow: 0.25 }),
  ]);
}

function buildPennantGeo() {
  // Cờ đuôi nheo tam giác rủ xuống từ dây (gốc tại mép dây y=0, bề ngang dọc trục Z theo hướng dây)
  const flag = triGeo([
    0, -0.01, -0.13,
    0, -0.01, 0.13,
    0, -0.33, 0,
  ]);
  const trim = new THREE.BoxGeometry(0.016, 0.024, 0.27);
  return merge([
    part(trim, 0xf7eed8, { y: -0.012 }),
    part(flag, 0xffffff, { tint: 1 }),
  ]);
}

function buildFlagpolePostGeo() {
  return merge([
    part(new THREE.CylinderGeometry(0.36, 0.44, 0.22, 8), 0x9b9488, { y: 0.11 }),
    part(new THREE.CylinderGeometry(0.24, 0.3, 0.2, 8), 0xb03a2b, { y: 0.31 }),
    part(new THREE.CylinderGeometry(0.048, 0.085, 4.5, 7), 0x6a462c, { y: 2.55 }),
    part(new THREE.BoxGeometry(1.42, 0.05, 0.05), 0x8c2f23, { x: 0.64, y: 4.52 }),
    part(new THREE.OctahedronGeometry(0.13, 0), 0xf2c144, { y: 4.92 }),
  ]);
}

function buildBannerGeo() {
  // Lá cờ lễ hội chữ nhật đứng có diềm đuôi én và dải lụa bay dọc +X từ thân cột (gốc tại mép cột)
  const cloth = new THREE.PlaneGeometry(1.26, 1.55, 7, 4);
  cloth.translate(0.69, -0.78, 0);
  const crest = new THREE.OctahedronGeometry(0.2, 0);
  crest.scale(1.1, 1.1, 0.12);
  const streamerTop = new THREE.PlaneGeometry(0.62, 0.13, 4, 1);
  streamerTop.translate(1.62, -0.18, 0);
  const streamerBot = new THREE.PlaneGeometry(0.58, 0.13, 4, 1);
  streamerBot.translate(1.58, -1.38, 0);

  return merge([
    part(cloth, 0xffffff, { tint: 1 }),
    part(crest, 0xfff0c2, { x: 0.68, y: -0.72 }),
    part(streamerTop, 0xf6c445),
    part(streamerBot, 0xf6c445),
  ]);
}

// ---------------------------------------------------------------- Vật liệu shader lễ hội (tương thích anime & sương mù)

function createFestivalMaterial({ nightUniform, waveBanner = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uFestNight: nightUniform || { value: 0 },
      uBannerWave: { value: waveBanner ? 1 : 0 },
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 fx;
      uniform float uTime;
      uniform float uBannerWave;
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying float vGlow;
      void main() {
        mat4 im = modelMatrix * instanceMatrix;
        vec3 origin = im[3].xyz;
        vec3 p = position;
        if (uBannerWave > 0.5) {
          float reach = clamp(p.x / 1.6, 0.0, 1.4);
          float wave = sin(uTime * 4.6 - p.x * 4.3 + origin.x * 0.7 + origin.z * 0.5);
          float flutter = cos(uTime * 7.8 - p.x * 7.1 + p.y * 2.2 + origin.z);
          p.z += (wave * 0.16 + flutter * 0.05) * reach;
          p.y += wave * 0.03 * reach;
        }
        vec4 w = im * vec4(p, 1.0);
        vec3 tint = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          tint = instanceColor;
        #endif
        vColor = color * mix(vec3(1.0), tint, fx.y);
        vNormalW = normalize(mat3(im) * normal);
        vWorld = w.xyz;
        vGlow = fx.x;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying float vGlow;
      uniform float uFestNight;
      ${atmosphereGLSL}
      void main() {
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        float diff = 0.32 + 0.68 * max(dot(N, uSunDir), 0.0);
        vec3 col = vColor * (uSunColor * cel(min(diff, 1.0)) + uAmbient * (0.68 + 0.32 * N.y));
        float nightK = max(uNight, uFestNight);
        col += (vGlow > 0.5 ? vec3(1.65, 0.88, 0.32) * vGlow : vColor * vGlow * 4.2) * nightK;
        gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), uAnime > 0.5 ? 0.5 : 1.0);
      }`,
  });
}

function createSkyLanternMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 fx;
      varying vec3 vColor;
      varying vec3 vWorld;
      varying float vGlow;
      varying float vAlpha;
      void main() {
        mat4 im = modelMatrix * instanceMatrix;
        vec4 w = im * vec4(position, 1.0);
        vec3 inst = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          inst = instanceColor;
        #endif
        vColor = color;
        vWorld = w.xyz;
        vGlow = fx.x;
        vAlpha = inst.r * (fx.x < 0.3 ? 0.34 : 0.95);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vWorld;
      varying float vGlow;
      varying float vAlpha;
      ${atmosphereGLSL}
      void main() {
        if (vAlpha < 0.01) discard;
        vec3 warm = mix(vec3(1.05, 0.44, 0.1), vec3(1.9, 1.45, 0.72), vGlow);
        vec3 col = vColor * warm * (0.85 + 0.75 * vGlow);
        gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), clamp(vAlpha, 0.0, 1.0));
      }`,
  });
}

// ---------------------------------------------------------------- Lớp Festival

export class Festival {
  constructor(settlements = {}, land = settlements?.land ?? { heightAt, masksAt }) {
    const sites = Array.isArray(settlements) ? settlements : (settlements?.sites ?? []);
    this.sites = sites;
    this.items = planFestival(sites, land);

    this.group = new THREE.Group();
    this.group.name = 'Festival';
    this.group.visible = false;

    // Gom đối tượng theo từng làng/thị trấn để cắt tỉa nhanh ngoài bán kính 400 đơn vị
    this.siteBuckets = sites.map((s, idx) => ({
      index: idx,
      wx: s?.wx ?? s?.x ?? 0,
      wy: s?.wy ?? 0,
      wz: s?.wz ?? s?.z ?? 0,
      radius: Math.max(4, s?.radius ?? s?.r ?? 20),
      kites: [],
      skyLanterns: [],
      garlands: [],
      redLanterns: [],
      pennants: [],
      flagpoles: [],
    }));

    const totals = { kites: 0, skyLanterns: 0, garlands: 0, redLanterns: 0, pennants: 0, flagpoles: 0 };
    for (const it of this.items) {
      const b = this.siteBuckets[it.site];
      if (!b) continue;
      if (!sHasWy(sites[it.site])) b.wy = it.groundY ?? 0;
      if (it.type === 'kite') { b.kites.push(it); totals.kites++; }
      else if (it.type === 'skyLantern') { b.skyLanterns.push(it); totals.skyLanterns++; }
      else if (it.type === 'garland') { b.garlands.push(it); totals.garlands++; }
      else if (it.type === 'redLantern') { b.redLanterns.push(it); totals.redLanterns++; }
      else if (it.type === 'pennant') { b.pennants.push(it); totals.pennants++; }
      else if (it.type === 'flagpole') { b.flagpoles.push(it); totals.flagpoles++; }
    }

    this.nightUniform = { value: 0 };
    const solidMat = instancedMaterial({ fadeStart: 330, fadeEnd: RANGE, roofLines: false });
    solidMat.uniforms.uNight = this.nightUniform;
    const bannerMat = createFestivalMaterial({ nightUniform: this.nightUniform, waveBanner: true });
    const skyMat = createSkyLanternMaterial();

    const makeMesh = (name, geo, mat, cap) => {
      const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, cap));
      mesh.name = name;
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    };

    const cordGeo = buildCordSegmentGeo();
    this.meshes = {
      kite: makeMesh('kite', buildKiteGeo(), solidMat, totals.kites),
      kiteTail: makeMesh('kiteTail', buildKiteTailGeo(), solidMat, totals.kites * TAIL_SEGMENTS),
      kiteString: makeMesh('kiteString', cordGeo, solidMat, totals.kites * KITE_STRING_SEGMENTS),
      skyLantern: makeMesh('skyLantern', buildSkyLanternGeo(), skyMat, totals.skyLanterns),
      garlandCord: makeMesh('garlandCord', cordGeo, solidMat, totals.garlands * GARLAND_CORD_SEGMENTS),
      redLantern: makeMesh('redLantern', buildRedLanternGeo(), solidMat, totals.redLanterns),
      pennant: makeMesh('pennant', buildPennantGeo(), solidMat, totals.pennants),
      flagpole: makeMesh('flagpole', buildFlagpolePostGeo(), solidMat, totals.flagpoles),
      banner: makeMesh('banner', buildBannerGeo(), bannerMat, totals.flagpoles),
    };

    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._p2 = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
  }

  _writeInstance(mesh, idx, pos, quat, scale, hexOrRgb) {
    this._m.compose(pos, quat, scale);
    this._m.toArray(mesh.instanceMatrix.array, idx * 16);
    if (typeof hexOrRgb === 'number') this._c.setHex(hexOrRgb);
    else this._c.setRGB(hexOrRgb[0], hexOrRgb[1], hexOrRgb[2]);
    this._c.toArray(mesh.instanceColor.array, idx * 3);
  }

  _writeSegment(mesh, idx, ax, ay, az, bx, by, bz, radius, colorHex) {
    this._dir.set(bx - ax, by - ay, bz - az);
    const len = this._dir.length();
    if (len < 1e-4) return false;
    this._dir.multiplyScalar(1 / len);
    this._q.setFromUnitVectors(FORWARD_Z, this._dir);
    this._p.set(ax, ay, az);
    this._s.set(radius, radius, len);
    this._writeInstance(mesh, idx, this._p, this._q, this._s, colorHex);
    return true;
  }

  _commitMesh(mesh, count) {
    mesh.count = count;
    mesh.visible = count > 0;
    if (!count) return;
    for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, count * attr.itemSize);
      attr.needsUpdate = true;
    }
  }

  update(camera, time = 0, hour = 12) {
    const cam = camera?.position ?? camera;
    if (!cam) return;

    const cx = cam.x ?? 0;
    const cy = cam.y ?? 0;
    const cz = cam.z ?? 0;
    const rangeSq = RANGE * RANGE;

    this.nightUniform.value = Math.max(shared.uNight.value, nightGlowFactor(hour));
    const dayK = kiteDayFactor(hour);
    const skyK = skyLanternFactor(hour);

    // Lọc nhanh các làng/thị trấn nằm gần camera trong phạm vi 400 đơn vị
    const nearBuckets = [];
    for (let i = 0; i < this.siteBuckets.length; i++) {
      const b = this.siteBuckets[i];
      const maxReach = RANGE + b.radius + 52;
      const dx = b.wx - cx;
      const dy = b.wy - cy;
      const dz = b.wz - cz;
      if (dx * dx + dy * dy + dz * dz <= maxReach * maxReach) nearBuckets.push(b);
    }

    if (!nearBuckets.length) {
      for (const mesh of Object.values(this.meshes)) {
        mesh.count = 0;
        mesh.visible = false;
      }
      this.group.visible = false;
      return;
    }

    const inRange = (x, y, z) => {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      return dx * dx + dy * dy + dz * dz <= rangeSq;
    };

    let nKite = 0;
    let nTail = 0;
    let nKiteStr = 0;
    let nSky = 0;
    let nCord = 0;
    let nRed = 0;
    let nPen = 0;
    let nPole = 0;
    let nBanner = 0;

    const m = this.meshes;
    const e = this._e;
    const q = this._q;
    const p = this._p;
    const sc = this._s;

    for (const b of nearBuckets) {
      // (1) Diều giấy ban ngày + dây diều cong + đuôi diều dài lắc lư
      if (dayK > 0.01) {
        for (const k of b.kites) {
          const windX = Math.sin(k.yaw);
          const windZ = Math.cos(k.yaw);
          const sideX = windZ;
          const sideZ = -windX;

          const sway = Math.sin(time * 1.45 + k.phase) * k.swayAmp + Math.sin(time * 2.7 + k.phase * 1.7) * 0.28;
          const surge = Math.cos(time * 1.05 + k.phase) * 0.45;
          const rawAlt = k.altitude + Math.sin(time * 1.85 + k.phase * 1.3) * k.bobAmp;
          const alt = clamp(rawAlt, KITE_MIN_ALT + 0.25, KITE_MAX_ALT - 0.25);

          const kx = k.x + sideX * sway + windX * surge;
          const ky = k.groundY + alt;
          const kz = k.z + sideZ * sway + windZ * surge;

          if (!inRange(kx, ky, kz) || nKite >= m.kite.instanceMatrix.count) continue;

          const scale = k.s * dayK;
          const roll = Math.cos(time * 1.45 + k.phase) * 0.28;
          const pitch = -0.48 + Math.sin(time * 2.1 + k.phase) * 0.1;
          e.set(pitch, k.yaw + Math.PI + sway * 0.08, roll, 'YXZ');
          q.setFromEuler(e);
          p.set(kx, ky, kz);
          sc.setScalar(scale);
          this._writeInstance(m.kite, nKite++, p, q, sc, k.color);

          // Đuôi diều dài nối tiếp theo làn sóng gió phía sau thân diều
          for (let s = 0; s < TAIL_SEGMENTS && nTail < m.kiteTail.instanceMatrix.count; s++) {
            const f = (s + 1) / TAIL_SEGMENTS;
            const dist = (s + 1) * 0.34 * scale;
            const wave = Math.sin(time * 4.6 - s * 0.82 + k.phase) * (0.12 + f * 0.36) * scale;
            const drop = (0.16 * (s + 1) + f * f * 0.42) * scale;
            const tx = kx + windX * dist + sideX * wave;
            const ty = ky - drop;
            const tz = kz + windZ * dist + sideZ * wave;
            e.set(0.25, k.yaw + wave * 0.45, wave * 0.8, 'YXZ');
            q.setFromEuler(e);
            p.set(tx, ty, tz);
            sc.setScalar(scale * (1.02 - f * 0.45));
            this._writeInstance(m.kiteTail, nTail++, p, q, sc, s % 2 === 0 ? k.tailColor : k.color);
          }

          // Dây diều cong từ điểm neo mặt đất lên ngực diều
          let prev = kiteStringPoint(k.anchorX, k.anchorY, k.anchorZ, kx, ky, kz, windX, windZ, 0);
          for (let s = 1; s <= KITE_STRING_SEGMENTS && nKiteStr < m.kiteString.instanceMatrix.count; s++) {
            const next = kiteStringPoint(k.anchorX, k.anchorY, k.anchorZ, kx, ky, kz, windX, windZ, s / KITE_STRING_SEGMENTS);
            if (this._writeSegment(m.kiteString, nKiteStr, prev[0], prev[1], prev[2], next[0], next[1], next[2], 0.013, 0xe8dec8)) {
              nKiteStr++;
            }
            prev = next;
          }
        }
      }

      // (2) Đèn trời Khổng Minh ban đêm (19h–2h): từng đợt bay lên chậm, trôi theo gió, cao dần rồi mờ đi
      if (skyK > 0.01) {
        const period = 54; // giây cho mỗi chu kỳ thả theo đợt
        for (const l of b.skyLanterns) {
          const age = (((time / period) + l.phase) % 1 + 1) % 1;
          const riseEase = age < 0.08 ? (age / 0.08) * age * 0.5 + age * 0.5 : age;
          const ly = l.y + riseEase * l.maxRise;
          const drift = age * age * 0.65 + age * 0.35;
          const lx = l.x + l.driftX * drift + Math.sin(time * 0.65 + l.wobble) * (0.35 + age * 1.1);
          const lz = l.z + l.driftZ * drift + Math.cos(time * 0.55 + l.wobble) * (0.35 + age * 1.1);

          if (!inRange(lx, ly, lz) || nSky >= m.skyLantern.instanceMatrix.count) continue;

          const fadeIn = smoothstep(0.0, 0.09, age);
          const fadeOut = 1 - smoothstep(0.62, 0.99, age);
          const flicker = 0.88 + 0.12 * Math.sin(time * 6.4 + l.wobble * 3.1);
          const alpha = fadeIn * fadeOut * skyK * flicker;
          if (alpha < 0.015) continue;

          const scale = l.s * (0.75 + 0.25 * fadeIn) * (0.7 + 0.3 * fadeOut);
          e.set(
            Math.sin(time * 0.9 + l.wobble) * 0.08,
            l.yaw + time * 0.12,
            Math.cos(time * 0.8 + l.wobble) * 0.08,
            'YXZ',
          );
          q.setFromEuler(e);
          p.set(lx, ly, lz);
          sc.setScalar(scale);
          this._writeInstance(m.skyLantern, nSky++, p, q, sc, [alpha, alpha, alpha]);
        }
      }

      // (3) Dây catenary giữa các mái nhà trung tâm + đèn lồng đỏ & cờ đuôi nheo
      for (const g of b.garlands) {
        if (!inRange(g.x, g.y, g.z)) continue;
        const start = [g.ax, g.ay, g.az];
        const end = [g.bx, g.by, g.bz];
        let prev = start;
        for (let s = 1; s <= GARLAND_CORD_SEGMENTS && nCord < m.garlandCord.instanceMatrix.count; s++) {
          const next = catenaryPoint(start, end, g.sag, s / GARLAND_CORD_SEGMENTS);
          if (this._writeSegment(m.garlandCord, nCord, prev[0], prev[1], prev[2], next[0], next[1], next[2], 0.016, 0x453022)) {
            nCord++;
          }
          prev = next;
        }
      }

      for (const rl of b.redLanterns) {
        if (!inRange(rl.x, rl.y, rl.z) || nRed >= m.redLantern.instanceMatrix.count) continue;
        const swing = Math.sin(time * 2.15 + rl.phase) * 0.11;
        e.set(swing * 0.4, rl.yaw + Math.sin(time * 0.9 + rl.phase) * 0.2, swing, 'YXZ');
        q.setFromEuler(e);
        p.set(rl.x, rl.y, rl.z);
        sc.setScalar(rl.s);
        this._writeInstance(m.redLantern, nRed++, p, q, sc, rl.color);
      }

      for (const pn of b.pennants) {
        if (!inRange(pn.x, pn.y, pn.z) || nPen >= m.pennant.instanceMatrix.count) continue;
        const flutter = Math.sin(time * 3.8 + pn.phase) * 0.26 + Math.sin(time * 6.5 + pn.phase * 1.4) * 0.09;
        e.set(0, pn.yaw, flutter, 'YXZ');
        q.setFromEuler(e);
        p.set(pn.x, pn.y, pn.z);
        sc.setScalar(pn.s);
        this._writeInstance(m.pennant, nPen++, p, q, sc, pn.color);
      }

      // (4) Cột treo cờ lễ hội ở giữa làng lay phất theo gió
      for (const fp of b.flagpoles) {
        if (!inRange(fp.x, fp.y + 2.2, fp.z)) continue;
        if (nPole < m.flagpole.instanceMatrix.count) {
          e.set(0, fp.yaw, 0);
          q.setFromEuler(e);
          p.set(fp.x, fp.y, fp.z);
          sc.setScalar(fp.s);
          this._writeInstance(m.flagpole, nPole++, p, q, sc, 0xffffff);
        }
        if (nBanner < m.banner.instanceMatrix.count) {
          const vaneYaw = fp.yaw + Math.sin(time * 1.7 + fp.phase) * 0.22 + Math.sin(time * 3.3 + fp.phase) * 0.07;
          e.set(0, vaneYaw, Math.sin(time * 2.4 + fp.phase) * 0.04, 'YXZ');
          q.setFromEuler(e);
          p.set(fp.x, fp.y + 4.48 * fp.s, fp.z);
          sc.setScalar(fp.s);
          this._writeInstance(m.banner, nBanner++, p, q, sc, fp.color);
        }
      }
    }

    this._commitMesh(m.kite, nKite);
    this._commitMesh(m.kiteTail, nTail);
    this._commitMesh(m.kiteString, nKiteStr);
    this._commitMesh(m.skyLantern, nSky);
    this._commitMesh(m.garlandCord, nCord);
    this._commitMesh(m.redLantern, nRed);
    this._commitMesh(m.pennant, nPen);
    this._commitMesh(m.flagpole, nPole);
    this._commitMesh(m.banner, nBanner);

    const anyVisible = nKite + nSky + nCord + nRed + nPen + nPole > 0;
    this.group.visible = anyVisible;
  }
}

function sHasWy(site) {
  return site != null && Number.isFinite(site.wy);
}
