// Bầu trời đêm phong cách anime:
// (1) Cực quang (aurora) ở phương Bắc (-Z), rực rỡ hơn khi ở vùng lạnh (masksAt(cam).cold cao) hoặc trên cao.
// (2) Sao băng: thỉnh thoảng vài giây một vệt sáng có đuôi mờ dần vút chéo bầu trời, ngẫu nhiên nhưng tất định theo time.
// (3) Dải Ngân Hà mờ nhạt chéo bầu trời bằng các điểm sao nhỏ dày đặc lấp lánh nhẹ, chỉ hiện khi trời thật tối.
// Toàn bộ đi theo camera ở rất xa như bầu trời, không chịu fog, và tắt hẳn vào ban ngày (visible = false).
import * as THREE from 'three';
import { world, masksAt as worldMasksAt, mulberry } from './world.js';
import { shared } from './shaders.js';

export const TAU = Math.PI * 2;
export const SKY_BASE_RADIUS = 1000;
export const METEOR_SLOT_SECONDS = 6.5;
export const MIN_METEOR_INTERVAL = 3.0;
export const MILKY_WAY_STAR_COUNT = 3600;

const AURORA_RIBBONS = 5;
const AURORA_SEG_U = 68;
const AURORA_SEG_V = 8;
const METEOR_SEGMENTS = 18;

const METEOR_PALETTE = [
  [0.78, 0.94, 1.0], // trắng xanh băng
  [1.0, 0.96, 0.84], // trắng ngà ấm
  [0.66, 0.98, 0.92], // ngọc bích sáng
  [0.88, 0.84, 1.0], // tím sao băng
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function safeMasksAt(x, z) {
  if (!world || !world.sizeX || !world.mask0 || !world.mask1) {
    return { forest: 0, desert: 0, red: 0, flat: 0, cold: 0, road: 0, river: 0 };
  }
  return worldMasksAt(x, z);
}

// ---------------------------------------------------------------- Các hàm thuần túy (pure helpers để kiểm thử)

export function normalizeHour(hour = 12) {
  const h = Number(hour);
  if (!Number.isFinite(h)) return 12;
  return ((h % 24) + 24) % 24;
}

// Hệ số đêm tổng quát: 0 vào ban ngày/buổi trưa, tăng mượt lúc hoàng hôn (18h00 -> 19h30),
// đạt 1 xuyên đêm (19h30 -> 5h00), và giảm mượt lúc bình minh (5h00 -> 6h20).
export function nightFactor(hour) {
  const h = normalizeHour(hour);
  if (h >= 19.5 || h <= 5.0) return 1;
  if (h > 18.0 && h < 19.5) return smoothstep(18.0, 19.5, h);
  if (h > 5.0 && h < 6.3) return 1 - smoothstep(5.0, 6.3, h);
  return 0;
}

// Hệ số đêm sâu cho dải Ngân Hà: chỉ hiện khi trời thật tối (~19h20 bắt đầu lên, đạt 1 từ 20h30 -> 4h10, tắt hẳn sau 5h15).
export function deepNightFactor(hour) {
  const h = normalizeHour(hour);
  if (h >= 20.5 || h <= 4.15) return 1;
  if (h > 19.3 && h < 20.5) return smoothstep(19.3, 20.5, h);
  if (h > 4.15 && h < 5.25) return 1 - smoothstep(4.15, 5.25, h);
  return 0;
}

// Cường độ cực quang [0..1]: phụ thuộc hệ số đêm, tăng đơn điệu theo độ lạnh (cold) và tăng thêm khi camera ở trên cao.
// Hỗ trợ gọi auroraIntensity(cold, altitude, hour) hoặc auroraIntensity({ cold, altitude, hour }).
export function auroraIntensity(cold = 0, altitude = 0, hour = 0) {
  if (typeof cold === 'object' && cold !== null) {
    const opts = cold;
    return auroraIntensity(opts.cold ?? 0, opts.altitude ?? 0, opts.hour ?? 0);
  }
  const night = nightFactor(hour);
  if (night <= 0) return 0;

  const c = clamp(Number(cold) || 0, 0, 1);
  const alt = Math.max(0, Number(altitude) || 0);

  // Tăng nghiêm ngặt theo cold trên toàn đoạn [0, 1] và cộng hưởng mượt với độ cao (từ ~20 đơn vị trở lên).
  const coldTerm = 0.68 * c + 0.32 * smoothstep(0.04, 0.96, c);
  const altTerm = smoothstep(20, 260, alt) * 0.55;
  const env = 0.12 + 0.88 * (1 - (1 - coldTerm) * (1 - altTerm));

  return night * clamp(env, 0, 1);
}

function slotSeed(slot) {
  let x = (Math.imul(slot | 0, 0x9e3779b1) ^ 0x51f15e7d) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) | 0;
}

function rawSlotFires(slot) {
  const rnd = mulberry(slotSeed(slot) ^ 0x27d4eb2f);
  return rnd() < 0.78;
}

function slotFires(slot) {
  // Khoảng ~82% khung có sao băng và không bao giờ bỏ trống quá 1 khung liên tiếp
  return rawSlotFires(slot) || !rawSlotFires(slot - 1);
}

function dirFromAngles(az, el) {
  const ce = Math.cos(el);
  return [ce * Math.sin(az), Math.sin(el), -ce * Math.cos(az)];
}

function lerpDir(a, b, t) {
  const x = a[0] + (b[0] - a[0]) * t;
  const y = a[1] + (b[1] - a[1]) * t;
  const z = a[2] + (b[2] - a[2]) * t;
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

// Sinh thông số sao băng tất định cho khung thời gian thứ `slot`.
// Khung rộng 6.5s, thời điểm bắt đầu nằm trong [0, 2.35s] đầu khung, thời lượng <= 0.95s
// => hai sao băng liên tiếp luôn cách nhau ít nhất 6.5 - 2.35 = 4.15s (> 3s).
export function meteorForSlot(slot) {
  const s = Math.floor(slot);
  if (!Number.isFinite(s) || !slotFires(s)) return null;

  const rnd = mulberry(slotSeed(s));
  const offset = rnd() * 2.35;
  const duration = 0.56 + rnd() * 0.36; // 0.56..0.92 giây
  const startTime = s * METEOR_SLOT_SECONDS + offset;
  const endTime = startTime + duration;

  const az0 = rnd() * TAU;
  const el0 = 0.34 + rnd() * 0.46; // 20°..46° trên chân trời
  const sign = rnd() < 0.5 ? -1 : 1;
  const az1 = az0 + sign * (0.24 + rnd() * 0.24);
  const el1 = Math.max(0.14, el0 - (0.13 + rnd() * 0.18));

  const startDir = dirFromAngles(az0, el0);
  const endDir = dirFromAngles(az1, el1);
  const color = METEOR_PALETTE[Math.floor(rnd() * METEOR_PALETTE.length)];
  const peakBrightness = 0.85 + rnd() * 0.35;

  return {
    id: s,
    slot: s,
    startTime,
    endTime,
    duration,
    startDir,
    endDir,
    color,
    peakBrightness,
  };
}

// Trạng thái sao băng đang bay tại thời điểm `time` (giây), hoặc `null` nếu bầu trời đang tĩnh.
export function shootingStarAt(time = 0) {
  const t = Number(time);
  if (!Number.isFinite(t)) return null;
  const slot = Math.floor(t / METEOR_SLOT_SECONDS);
  const m = meteorForSlot(slot);
  if (!m || t < m.startTime || t > m.endTime) return null;

  const progress = clamp((t - m.startTime) / m.duration, 0, 1);
  const headS = progress * (1.2 - 0.2 * progress);
  const tailSpan = (0.3 + 0.14 * Math.sin(progress * Math.PI))
    * clamp(progress / 0.16, 0.08, 1)
    * (1 - smoothstep(0.72, 1.0, progress) * 0.52);
  const tailS = Math.max(0, headS - tailSpan);
  const alpha = smoothstep(0.0, 0.12, progress) * (1 - smoothstep(0.66, 1.0, progress)) * m.peakBrightness;

  return {
    ...m,
    progress,
    headS,
    tailS,
    headDir: lerpDir(m.startDir, m.endDir, headS),
    tailDir: lerpDir(m.startDir, m.endDir, tailS),
    alpha,
  };
}

// Liệt kê tất cả sao băng có `startTime` nằm trong đoạn [startTime, endTime] theo thứ tự thời gian.
export function scheduleShootingStars(startTime = 0, endTime = 60) {
  const t0 = Number(startTime);
  const t1 = Number(endTime);
  if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 < t0) return [];

  const firstSlot = Math.floor(t0 / METEOR_SLOT_SECONDS) - 1;
  const lastSlot = Math.ceil(t1 / METEOR_SLOT_SECONDS) + 1;
  const events = [];
  for (let s = firstSlot; s <= lastSlot; s++) {
    const m = meteorForSlot(s);
    if (m && m.startTime >= t0 && m.startTime <= t1) events.push(m);
  }
  return events;
}

// ---------------------------------------------------------------- (1) Cực quang phương Bắc (-Z)

function createAuroraMesh() {
  const rnd = mulberry(0x4175726f);
  const vertsPerRibbon = (AURORA_SEG_U + 1) * (AURORA_SEG_V + 1);
  const trisPerRibbon = AURORA_SEG_U * AURORA_SEG_V * 2;

  const positions = new Float32Array(AURORA_RIBBONS * vertsPerRibbon * 3);
  const uvs = new Float32Array(AURORA_RIBBONS * vertsPerRibbon * 2);
  const meta = new Float32Array(AURORA_RIBBONS * vertsPerRibbon * 3); // (ribbonPhase, colorShift, curtainAmp)
  const indices = new Uint16Array(AURORA_RIBBONS * trisPerRibbon * 3);

  let vPtr = 0;
  let iPtr = 0;

  for (let r = 0; r < AURORA_RIBBONS; r++) {
    const frac = r / (AURORA_RIBBONS - 1); // 0..1 từ thấp gần chân trời Bắc lên cao hơn
    const radius = SKY_BASE_RADIUS * (0.78 + frac * 0.16);
    const centerAz = (rnd() - 0.5) * 0.34; // xoay nhẹ quanh chính Bắc (-Z, az = 0)
    const spanAz = 1.18 + (1 - Math.abs(frac - 0.4)) * 0.48;
    const baseElev = 0.055 + frac * 0.115;
    const curtainHeight = 0.21 + (1 - frac * 0.35) * 0.14;
    const phase = rnd() * TAU;
    const colorShift = frac * 0.65 + rnd() * 0.25;
    const foldFreq = 3.2 + r * 1.15;
    const foldAmp = 0.045 + rnd() * 0.035;
    const baseVertex = r * vertsPerRibbon;

    for (let iv = 0; iv <= AURORA_SEG_V; iv++) {
      const v = iv / AURORA_SEG_V; // 0 = chân rèm sáng gắt, 1 = đỉnh rèm tím mờ
      for (let iu = 0; iu <= AURORA_SEG_U; iu++) {
        const u = iu / AURORA_SEG_U;
        const s = u * 2 - 1;
        // Đường chân rèm uốn lượn chữ S mềm dọc phương Bắc (-Z)
        const meander = Math.sin(s * foldFreq + phase) * foldAmp
          + Math.cos(s * (foldFreq * 1.8) - phase * 0.6) * (foldAmp * 0.48);
        const az = centerAz + s * spanAz * 0.5 + meander * 0.35;
        const arch = (1 - s * s * 0.55) * 0.045;
        const el = baseElev + arch + meander * 0.42 + v * curtainHeight;

        const ce = Math.cos(el);
        const x = ce * Math.sin(az) * radius;
        const y = Math.sin(el) * radius;
        const z = -ce * Math.cos(az) * radius; // -Z là hướng Bắc

        positions[vPtr * 3] = x;
        positions[vPtr * 3 + 1] = y;
        positions[vPtr * 3 + 2] = z;

        uvs[vPtr * 2] = u;
        uvs[vPtr * 2 + 1] = v;

        meta[vPtr * 3] = phase;
        meta[vPtr * 3 + 1] = colorShift;
        meta[vPtr * 3 + 2] = radius * 0.042;
        vPtr++;
      }
    }

    const row = AURORA_SEG_U + 1;
    for (let iv = 0; iv < AURORA_SEG_V; iv++) {
      for (let iu = 0; iu < AURORA_SEG_U; iu++) {
        const a = baseVertex + iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices[iPtr++] = a;
        indices[iPtr++] = b;
        indices[iPtr++] = c;
        indices[iPtr++] = b;
        indices[iPtr++] = d;
        indices[iPtr++] = c;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vMeta;
      varying float vElev;
      void main() {
        vUv = uv;
        vMeta = aMeta;
        float phase = aMeta.x;
        float amp = aMeta.z * (0.45 + 0.75 * uv.y);
        float t = uTime * 0.13;

        // Sóng rèm uốn lượn chậm theo thời gian dọc chiều ngang bầu trời Bắc
        float waveA = sin(uv.x * 13.0 + t * 1.4 + phase);
        float waveB = cos(uv.x * 23.0 - t * 0.95 + phase * 1.7);
        float waveC = sin(uv.x * 7.0 - t * 0.55 + uv.y * 2.4 + phase * 0.5);
        float sway = waveA * 0.55 + waveB * 0.28 + waveC * 0.35;

        vec3 p = position;
        vec3 side = normalize(vec3(p.z, 0.0, -p.x));
        p += side * (sway * amp * 0.7);
        p.z += sway * amp * 0.55;
        // Khi cực quang mạnh, ngọn rèm vươn cao hơn một chút
        p.y *= 1.0 + uv.y * uIntensity * 0.18;

        vElev = normalize(p).y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vMeta;
      varying float vElev;
      void main() {
        if (uIntensity < 0.004) discard;
        float u = vUv.x;
        float v = vUv.y;
        float phase = vMeta.x;
        float shift = vMeta.y;
        float t = uTime * 0.11;

        // Các tia dọc đặc trưng của rèm cực quang anime (lấp lánh chậm theo nếp gấp)
        float streak1 = 0.5 + 0.5 * sin(u * 46.0 + t * 2.1 + phase + sin(u * 9.0 - t) * 2.2);
        float streak2 = 0.5 + 0.5 * sin(u * 88.0 - t * 1.6 + phase * 2.3);
        float streak3 = 0.5 + 0.5 * cos(u * 19.0 + t * 0.8 + phase * 0.7);
        float rays = mix(0.42, 1.32, pow(streak1 * 0.58 + streak2 * 0.27 + streak3 * 0.15, 1.55));

        // Viền chân rèm sáng sắc nét rồi tan mềm lên đỉnh
        float hem = smoothstep(0.0, 0.13, v) * exp(-v * 2.35) * 2.15;
        float crown = smoothstep(0.08, 0.52, v) * (1.0 - smoothstep(0.55, 1.0, v)) * 0.52;
        float edgeX = smoothstep(0.0, 0.18, u) * (1.0 - smoothstep(0.82, 1.0, u));
        float horizonFade = smoothstep(0.01, 0.085, vElev);

        // Hòa sắc anime: xanh lá ngọc ở chân -> xanh ngọc lam ở thân -> tím hồng ở ngọn rèm
        vec3 emerald = vec3(0.16, 0.96, 0.48);
        vec3 turquoise = vec3(0.10, 0.86, 0.88);
        vec3 violet = vec3(0.62, 0.24, 0.96);

        float colorBand = clamp(v * 1.12 + shift * 0.24 + (streak3 - 0.5) * 0.14, 0.0, 1.0);
        vec3 col = mix(emerald, turquoise, smoothstep(0.08, 0.46, colorBand));
        col = mix(col, violet, smoothstep(0.42, 0.92, colorBand));
        // Nhấn viền sáng trắng-ngọc ở mép dưới chân rèm
        col += vec3(0.24, 0.55, 0.42) * smoothstep(0.22, 0.07, abs(v - 0.11)) * streak1 * 0.55;

        float alpha = (hem + crown) * rays * edgeX * horizonFade * uIntensity * 0.48;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col * alpha, alpha);
      }`,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Aurora';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

// ---------------------------------------------------------------- (2) Sao băng vút chéo bầu trời

function createShootingStarMesh() {
  const vertCount = (METEOR_SEGMENTS + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint16Array(METEOR_SEGMENTS * 6);

  for (let i = 0; i <= METEOR_SEGMENTS; i++) {
    const u = i / METEOR_SEGMENTS; // 0 = đầu sao băng sáng rực, 1 = chóp đuôi mờ dần
    uvs[i * 4] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
  }

  let p = 0;
  for (let i = 0; i < METEOR_SEGMENTS; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices[p++] = a;
    indices[p++] = b;
    indices[p++] = c;
    indices[p++] = b;
    indices[p++] = d;
    indices[p++] = c;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uAlpha: { value: 0 },
      uColor: { value: new THREE.Color(0.8, 0.95, 1.0) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        if (uAlpha < 0.005) discard;
        float u = vUv.x;
        float across = abs(vUv.y * 2.0 - 1.0);

        // Đầu sao sáng chói tròn đầy, kéo theo lõi mảnh và quầng đuôi mờ dần kiểu anime
        float headGlow = exp(-u * 26.0) * smoothstep(1.0, 0.0, across);
        float core = pow(1.0 - u, 1.85) * exp(-across * 5.2);
        float halo = pow(1.0 - u, 2.8) * exp(-across * 2.1) * 0.55;

        float intensity = (headGlow * 1.65 + core * 1.15 + halo) * uAlpha;
        if (intensity < 0.004) discard;
        vec3 col = mix(uColor, vec3(1.0), clamp(headGlow + core * 0.55, 0.0, 1.0));
        gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
      }`,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ShootingStar';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
  return mesh;
}

function updateShootingStarGeometry(mesh, star) {
  const pos = mesh.geometry.attributes.position.array;
  const radius = SKY_BASE_RADIUS * 0.9;
  const { startDir, endDir, headS, tailS } = star;

  for (let i = 0; i <= METEOR_SEGMENTS; i++) {
    const u = i / METEOR_SEGMENTS;
    const s = headS + (tailS - headS) * u;
    const dir = lerpDir(startDir, endDir, s);

    // Tiếp tuyến dọc cung sao băng trên vòm trời
    const ds = 0.015;
    const dNext = lerpDir(startDir, endDir, Math.max(0, s - ds));
    const dPrev = lerpDir(startDir, endDir, Math.min(1, s + ds));
    let tx = dNext[0] - dPrev[0];
    let ty = dNext[1] - dPrev[1];
    let tz = dNext[2] - dPrev[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    // Pháp tuyến ngang hướng thẳng về camera tại tâm (0, 0, 0): cross(dir, tangent)
    let sx = dir[1] * tz - dir[2] * ty;
    let sy = dir[2] * tx - dir[0] * tz;
    let sz = dir[0] * ty - dir[1] * tx;
    const sLen = Math.hypot(sx, sy, sz) || 1;
    sx /= sLen;
    sy /= sLen;
    sz /= sLen;

    // Đầu sao phồng nhẹ, vuốt thon dài về phía đuôi
    const width = SKY_BASE_RADIUS * (0.0022 + 0.0078 * Math.pow(1 - u, 1.45));
    const cx = dir[0] * radius;
    const cy = dir[1] * radius;
    const cz = dir[2] * radius;

    const base = i * 6;
    pos[base] = cx - sx * width;
    pos[base + 1] = cy - sy * width;
    pos[base + 2] = cz - sz * width;
    pos[base + 3] = cx + sx * width;
    pos[base + 4] = cy + sy * width;
    pos[base + 5] = cz + sz * width;
  }

  mesh.geometry.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------- (3) Dải Ngân Hà mờ nhạt bằng Points + Shader

function createMilkyWayPoints(count = MILKY_WAY_STAR_COUNT) {
  const rnd = mulberry(0x6d696c6b);
  const positions = new Float32Array(count * 3);
  const starAttr = new Float32Array(count * 4); // (size, phase, brightness, tint)

  // Mặt phẳng Ngân Hà nghiêng ~58° và vắt chéo từ Đông-Nam qua gần thiên đỉnh về Tây-Bắc
  const tilt = 1.02; // ~58.4°
  const yaw = 0.62;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);

  // Hệ cơ sở trực chuẩn (e1, e2, e3): vòng tròn lớn trong mặt phẳng (e1, e2), vĩ độ Ngân Hà theo e3
  const e1 = [cy, 0, -sy];
  const e2 = [sy * ct, st, cy * ct];
  const e3 = [sy * st, -ct, cy * st];

  const radius = SKY_BASE_RADIUS * 0.98;
  let written = 0;
  let guard = 0;

  while (written < count && guard < count * 12) {
    guard++;
    // Chỉ lấy nửa cung phía trên bầu trời và trải mật độ dày hơn ở lõi trung tâm Ngân Hà
    const lon = (rnd() - 0.5) * Math.PI * 1.18 + Math.PI * 0.5;
    const isHalo = rnd() < 0.24;
    const gauss = (rnd() + rnd() + rnd() - 1.5) * (isHalo ? 0.34 : 0.145);
    // Khe tối bụi sao nhẹ tách đôi một đoạn giữa dải để trông tự nhiên như dải Ngân Hà thật
    const streamOffset = (!isHalo && Math.abs(gauss) < 0.022 && Math.sin(lon * 2.4) > -0.2)
      ? (gauss >= 0 ? 0.024 : -0.024)
      : 0;
    const lat = gauss + streamOffset;

    const cl = Math.cos(lat);
    const sl = Math.sin(lat);
    const cLon = Math.cos(lon);
    const sLon = Math.sin(lon);

    const dx = cl * (cLon * e1[0] + sLon * e2[0]) + sl * e3[0];
    const dy = cl * (cLon * e1[1] + sLon * e2[1]) + sl * e3[1];
    const dz = cl * (cLon * e1[2] + sLon * e2[2]) + sl * e3[2];

    if (dy < 0.03) continue; // chỉ đặt phía trên đường chân trời

    positions[written * 3] = dx * radius;
    positions[written * 3 + 1] = dy * radius;
    positions[written * 3 + 2] = dz * radius;

    const bandCore = Math.exp(-(lat * lat) / (isHalo ? 0.065 : 0.016));
    const horizonFade = smoothstep(0.03, 0.24, dy);
    const dustMote = rnd() < 0.06; // vài điểm quầng bụi sao mềm mờ nhạt tạo nền sữa nhẹ
    const size = dustMote
      ? 6.5 + rnd() * 5.0
      : (0.95 + Math.pow(rnd(), 3.2) * 2.45);
    const brightness = (dustMote ? 0.11 : (0.28 + 0.72 * Math.pow(rnd(), 1.5)))
      * (0.35 + 0.65 * bandCore)
      * horizonFade;

    starAttr[written * 4] = size;
    starAttr[written * 4 + 1] = rnd() * TAU;
    starAttr[written * 4 + 2] = brightness;
    starAttr[written * 4 + 3] = rnd();
    written++;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aStar', new THREE.BufferAttribute(starAttr, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelScale: shared.uPixelScale,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: /* glsl */ `
      attribute vec4 aStar;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPixelScale;
      varying float vAlpha;
      varying float vTint;
      varying float vSoft;
      void main() {
        float size = aStar.x;
        float phase = aStar.y;
        float baseBright = aStar.z;
        vTint = aStar.w;
        vSoft = step(5.0, size);

        // Lấp lánh nhẹ nhàng, chậm rãi
        float speed = 1.15 + fract(phase * 0.37) * 1.45;
        float twinkle = mix(0.76, 1.18, 0.5 + 0.5 * sin(uTime * speed + phase));
        vAlpha = baseBright * twinkle * uOpacity * 0.56;

        gl_PointSize = size * uPixelScale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vTint;
      varying float vSoft;
      void main() {
        if (vAlpha < 0.004) discard;
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;

        // Điểm sao sắc mịn ở tâm với quầng mờ nhẹ; hạt bụi Ngân Hà thì tán đều siêu mờ
        float falloff = vSoft > 0.5
          ? pow(1.0 - r, 2.4) * 0.55
          : (exp(-r * r * 5.5) * 0.85 + pow(1.0 - r, 2.0) * 0.25);

        vec3 iceBlue = vec3(0.74, 0.86, 1.0);
        vec3 warmCream = vec3(1.0, 0.95, 0.86);
        vec3 lilac = vec3(0.88, 0.78, 1.0);
        vec3 col = vTint < 0.5
          ? mix(iceBlue, warmCream, vTint * 2.0)
          : mix(warmCream, lilac, (vTint - 0.5) * 2.0);

        float a = vAlpha * falloff;
        if (a < 0.003) discard;
        gl_FragColor = vec4(col * a, a);
      }`,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'MilkyWay';
  points.frustumCulled = false;
  points.renderOrder = 1;
  return points;
}

// ---------------------------------------------------------------- Lớp NightSky

export class NightSky {
  constructor({ masksAt = safeMasksAt } = {}) {
    this._masksAt = masksAt;

    this.group = new THREE.Group();
    this.group.name = 'NightSky';
    this.group.visible = false;

    this.milkyWay = createMilkyWayPoints();
    this.aurora = createAuroraMesh();
    this.shootingStar = createShootingStarMesh();

    this.group.add(this.milkyWay, this.aurora, this.shootingStar);
  }

  update(camera, time = 0, hour = 12) {
    const cam = camera?.position ?? camera;
    if (!cam) return;

    const night = nightFactor(hour);
    if (night <= 0.001) {
      this.group.visible = false;
      this.aurora.visible = false;
      this.milkyWay.visible = false;
      this.shootingStar.visible = false;
      return;
    }

    const cx = cam.x ?? 0;
    const cy = cam.y ?? 0;
    const cz = cam.z ?? 0;

    // Đặt toàn bộ bầu trời đêm bám theo camera và ở rất xa (vượt ngoài địa hình nhưng nằm gọn trong camera.far)
    const far = Number.isFinite(camera?.far) && camera.far > 200 ? camera.far : 80000;
    const skyScale = (far * 0.55) / SKY_BASE_RADIUS;
    this.group.position.set(cx, cy, cz);
    this.group.scale.setScalar(skyScale);
    this.group.visible = true;

    const overcast = clamp(shared.uOvercast?.value ?? 0, 0, 1);
    const clearSky = 1 - overcast * 0.85;

    // (1) Cực quang phương Bắc (-Z): mạnh lên theo độ lạnh vùng camera đang bay và theo độ cao
    const cold = this._masksAt(cx, cz)?.cold ?? 0;
    const auroraK = auroraIntensity(cold, cy, hour) * clearSky;
    this.aurora.visible = auroraK > 0.004;
    if (this.aurora.visible) {
      this.aurora.material.uniforms.uTime.value = time;
      this.aurora.material.uniforms.uIntensity.value = auroraK;
    }

    // (3) Dải Ngân Hà: chỉ hiện khi trời thật tối
    const deepNight = deepNightFactor(hour) * (1 - overcast * 0.92);
    this.milkyWay.visible = deepNight > 0.005;
    if (this.milkyWay.visible) {
      this.milkyWay.material.uniforms.uTime.value = time;
      this.milkyWay.material.uniforms.uOpacity.value = deepNight;
    }

    // (2) Sao băng: tất định theo `time`, xuất hiện trên bầu trời đêm quang đãng
    const star = night > 0.12 && clearSky > 0.2 ? shootingStarAt(time) : null;
    if (star && star.alpha * night * clearSky > 0.005) {
      updateShootingStarGeometry(this.shootingStar, star);
      this.shootingStar.material.uniforms.uAlpha.value = star.alpha * night * clearSky;
      this.shootingStar.material.uniforms.uColor.value.setRGB(star.color[0], star.color[1], star.color[2]);
      this.shootingStar.visible = true;
    } else {
      this.shootingStar.visible = false;
    }
  }
}
