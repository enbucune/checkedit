// Bộ dựng dùng chung cho các kỳ cảnh: hình khối, núi bàn, thác, hồ, mây, tia nắng, cầu vồng, cổng phát sáng.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { part } from './models.js';
import { shared, atmosphereGLSL } from './shaders.js';

export const TAU = Math.PI * 2;
export const hash = (a, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const merge = (parts) => mergeGeometries(parts.flat());
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
export const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
export const ball = (r, sx = 1, sy = 1, sz = 1, d = 1) => new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz);
export const around = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));
export const limb = (a, b, r0, r1, color, extra = {}, s = 6) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r1, r0, d.length(), s);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  return part(g, color, { x: m.x, y: m.y, z: m.z, ...extra });
};
// xoay quanh trục z trước khi đặt (part chỉ có rx, ry)
export const tilt = (geo, a) => geo.rotateZ(a);

export function gable(w, h, d) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
}

// mái chùa: chóp cụt 4 mặt, sống mái và 4 đầu đao cong vút
export function pagodaRoof(w, h, d, color, y, { tip = 0xd8b048, ridge = true } = {}) {
  const roof = new THREE.CylinderGeometry(0.3, 0.72, h, 4, 1);
  roof.rotateY(Math.PI / 4);
  roof.scale(w, 1, d);
  const out = [part(roof, color, { y: y + h / 2 })];
  const ex = w * 0.51, ez = d * 0.51;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const c0 = [sx * ex * 0.9, y + 0.03, sz * ez * 0.9], c1 = [sx * (ex * 0.9 + h * 0.12), y + h * 0.1, sz * (ez * 0.9 + h * 0.12)];
    out.push(limb(c0, c1, h * 0.07, h * 0.05, tip, {}, 4), limb(c1, [c1[0] + sx * h * 0.06, c1[1] + h * 0.2, c1[2] + sz * h * 0.06], h * 0.05, h * 0.012, tip, {}, 4));
  }
  if (ridge) out.push(part(box(w * 0.22, h * 0.14, d * 0.22), tip, { y: y + h + h * 0.05 }));
  return out;
}

// lá: khối cầu sần, dẹt, màu đậm dần phía dưới
export function leafBall(r, color, x, y, z, squash = 0.62, seed = 0) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + 0.4 * hash(p.getX(i) * 3.1 + x + seed, p.getY(i) * 2.7 + p.getZ(i) * 1.3 + z);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * squash, p.getZ(i) * k);
  }
  const out = part(g, color, { x, y, z });
  const c = out.attributes.color, pos = out.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const up = (pos.getY(i) - y) / (r * squash);
    const k = THREE.MathUtils.clamp(0.82 + up * 0.28, 0.55, 1.2);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return out;
}

// cây cổ thụ: thân xoắn, rễ bạnh, cành toả, tán nhiều tầng, dây leo rủ
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();

export function bigTree(seed, { h = 8, spread = 7, trunk = 1, leaf = [0x3f7a34, 0x4c8a3a, 0x356a2e], bark = 0x5e5040, moss = 0x5d7a34, vines = 30, vine = 0x6a8a3a, roots = 9, layers = 3 }) {
  let k = 0;
  const r = () => hash(seed + 0.37, k++);
  const wood = [], leaves = [];
  const spine = [[0, -0.6, 0]];
  for (let i = 1; i <= 4; i++) spine.push([(r() - 0.5) * trunk * 1.4, h * 0.55 * (i / 4), (r() - 0.5) * trunk * 1.4]);
  for (let i = 0; i < 4; i++) wood.push(limb(spine[i], spine[i + 1], trunk * (1 - i * 0.17), trunk * (1 - (i + 1) * 0.17), bark, {}, 10));
  // thân phụ quấn quanh (kiểu cây đa)
  for (let j = 0; j < 4; j++) {
    const a = r() * TAU;
    wood.push(limb([Math.cos(a) * trunk * 0.85, -0.3, Math.sin(a) * trunk * 0.85], [Math.cos(a + 0.8) * trunk * 0.4, h * (0.35 + r() * 0.15), Math.sin(a + 0.8) * trunk * 0.4], trunk * 0.3, trunk * 0.18, j % 2 ? bark : shade(bark, 0.85), {}, 7));
  }
  for (let j = 0; j < roots; j++) {
    // rễ bạnh: loe ra từ gốc, bò sát đất rồi chui xuống
    const a = (j / roots) * TAU + r() * 0.4, d = trunk * (1.8 + r() * 1.4);
    const from = [Math.cos(a) * trunk * 0.55, trunk * (0.7 + r() * 0.3), Math.sin(a) * trunk * 0.55];
    const knee = [Math.cos(a) * d * 0.55, trunk * 0.12, Math.sin(a) * d * 0.55];
    const end = [Math.cos(a + 0.15) * d, -0.35, Math.sin(a + 0.15) * d];
    wood.push(limb(from, knee, trunk * 0.3, trunk * 0.16, bark, {}, 6), limb(knee, end, trunk * 0.16, trunk * 0.04, shade(bark, 0.9), {}, 5));
  }
  const top = spine[4];
  const ends = [];
  const nb = 6 + Math.round(r() * 2);
  for (let j = 0; j < nb; j++) {
    const a = (j / nb) * TAU + r() * 0.5, d = spread * (0.6 + r() * 0.4);
    const from = [top[0] * 0.7, h * (0.4 + r() * 0.12), top[2] * 0.7];
    const mid = [Math.cos(a) * d * 0.5, h * (0.6 + r() * 0.1), Math.sin(a) * d * 0.5];
    const end = [Math.cos(a) * d, h * (0.66 + r() * 0.16), Math.sin(a) * d];
    wood.push(limb(from, mid, trunk * 0.44, trunk * 0.27, bark, {}, 7), limb(mid, end, trunk * 0.27, trunk * 0.09, bark, {}, 6));
    ends.push(end, mid);
  }
  for (const e of ends) {
    for (let j = 0; j < layers; j++) {
      const rr = spread * (0.2 + r() * 0.14);
      leaves.push(leafBall(rr, leaf[(r() * leaf.length) | 0], e[0] + (r() - 0.5) * rr * 1.5, e[1] + rr * 0.35 + (r() - 0.3) * rr * 0.6, e[2] + (r() - 0.5) * rr * 1.5, 0.6, seed));
    }
  }
  leaves.push(leafBall(spread * 0.45, leaf[0], top[0], h * 0.9, top[2], 0.55, seed));
  // dây leo / rễ khí: mảnh, dài ngắn khác nhau, hơi cong, mọc dưới tán
  for (let j = 0; j < Math.round(vines * 0.45); j++) {
    const e = ends[(r() * ends.length) | 0], a = r() * TAU, d = r() * spread * 0.3;
    const len = h * (0.08 + Math.pow(r(), 2) * 0.3);
    const x = e[0] + Math.cos(a) * d, y = e[1] - spread * 0.05, z = e[2] + Math.sin(a) * d;
    const sway = (r() - 0.5) * len * 0.12;
    leaves.push(limb([x, y, z], [x + sway, y - len * 0.6, z], 0.012 * trunk + 0.012, 0.01 * trunk + 0.008, vine, {}, 3));
    leaves.push(limb([x + sway, y - len * 0.6, z], [x + sway * 0.4, y - len, z + sway * 0.5], 0.01 * trunk + 0.008, 0.004, vine, {}, 3));
  }
  return { wood: merge(wood), leaf: merge(leaves) };
}

// hình học màu theo đỉnh tự tô (không qua part)
function painted(pos, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.setAttribute('fx', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

/**
 * Núi bàn (mesa): vách đá phân tầng, chân loe, đỉnh phủ cỏ. Toạ độ y tuyệt đối, tâm ở (0, 0).
 * Trả về hình học và hàm R(góc) cho bán kính mép đỉnh để đặt thác, cây.
 */
export function mesa(seed, { r, top, bottom, seg = 34, rings = 11, grass = 0x6aa842, rocks = [0x9c9282, 0xbdb098, 0x877a6a, 0xab9c84], cap = 0.35 }) {
  const ph = [hash(seed, 1) * 9, hash(seed, 2) * 9, hash(seed, 3) * 9];
  const R = (a) => r * (1 + 0.14 * Math.sin(a * 2 + ph[0]) + 0.08 * Math.sin(a * 5 + ph[1]) + 0.045 * Math.sin(a * 9 + ph[2]));
  const H = top - bottom;
  const P = (i, k) => {
    const ii = i % seg, a = (ii / seg) * TAU, t = k / rings;
    const jag = k === rings ? 1 : 1 + (hash(ii + seed, k) - 0.5) * 0.13;
    const flare = 1 + Math.pow(1 - t, 2.2) * 0.25;
    const dy = k === rings || k === 0 ? 0 : (hash(ii, k + seed) - 0.5) * (H / rings) * 0.45;
    const rr = R(a) * flare * jag;
    return [Math.cos(a) * rr, bottom + H * t + dy, Math.sin(a) * rr];
  };
  const pos = [], col = [], c = new THREE.Color(), g = new THREE.Color(grass);
  const tri = (a, b, d) => {
    pos.push(...a, ...b, ...d);
    for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b);
  };
  for (let k = 0; k < rings; k++) {
    for (let i = 0; i < seg; i++) {
      const y = bottom + H * ((k + 0.5) / rings);
      const band = Math.floor(y * 0.85 + hash(i >> 2, seed) * 1.6);
      c.set(rocks[((band % rocks.length) + rocks.length) % rocks.length]).multiplyScalar(0.8 + hash(i, k * 7 + seed) * 0.32);
      if (k === rings - 1) c.lerp(g, 0.6);
      else if (hash(i * 3 + k, seed) > 0.86) c.lerp(g, 0.45); // mảng cỏ bám vách
      if (k === 0) c.multiplyScalar(0.85);
      const a = P(i, k), b = P(i + 1, k), cc = P(i + 1, k + 1), d = P(i, k + 1);
      tri(a, b, cc);
      tri(a, cc, d);
    }
  }
  // đỉnh: hai vòng để đổ bóng mềm, hơi vồng giữa
  const inner = (i, f, dy) => {
    const a = ((i % seg) / seg) * TAU;
    return [Math.cos(a) * R(a) * f, top + dy, Math.sin(a) * R(a) * f];
  };
  for (let i = 0; i < seg; i++) {
    c.copy(g).multiplyScalar(0.86 + hash(i, seed + 99) * 0.22);
    tri(P(i, rings), P(i + 1, rings), inner(i + 1, 0.7, cap * 0.6));
    tri(P(i, rings), inner(i + 1, 0.7, cap * 0.6), inner(i, 0.7, cap * 0.6));
    c.copy(g).multiplyScalar(0.92 + hash(i, seed + 7) * 0.2);
    tri(inner(i, 0.7, cap * 0.6), inner(i + 1, 0.7, cap * 0.6), [0, top + cap, 0]);
  }
  return { geo: painted(pos, col), R, top };
}

// vòm đá tự nhiên: nửa vòng xuyến sần sùi
export function rockArch(seed, radius, thick, color = 0xa89c88, grass = 0x6aa842) {
  const g = new THREE.TorusGeometry(radius, thick, 8, 26, Math.PI);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + 0.36 * hash(+(p.getX(i) + seed).toFixed(2), +p.getY(i).toFixed(2) + p.getZ(i));
    const cx = p.getX(i), cy = p.getY(i);
    const a = Math.atan2(cy, cx), rx = Math.cos(a) * radius, ry = Math.sin(a) * radius;
    p.setXYZ(i, rx + (cx - rx) * k, ry + (cy - ry) * k, p.getZ(i) * k * 1.3);
  }
  const out = part(g, color);
  const c = out.attributes.color, pos = out.attributes.position, n = out.attributes.normal;
  const gc = new THREE.Color(grass);
  for (let i = 0; i < pos.count; i++) {
    const t = n.getY(i) > 0.55 ? 0.7 : 0;
    const shade = 0.8 + hash(i, seed) * 0.3;
    c.setXYZ(i, (c.getX(i) * (1 - t) + gc.r * t) * shade, (c.getY(i) * (1 - t) + gc.g * t) * shade, (c.getZ(i) * (1 - t) + gc.b * t) * shade);
  }
  return out;
}

// ---------------------------------------------------------------- vật liệu hiệu ứng
const fallMat = () =>
  new THREE.ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float across;
      varying vec2 vUv;
      varying float vAcross;
      varying vec3 vWorld;
      void main() {
        vUv = uv; vAcross = across; vWorld = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise;
      varying vec2 vUv;
      varying float vAcross;
      varying vec3 vWorld;
      ${atmosphereGLSL}
      void main() {
        float a = texture(uNoise, vec2(vAcross * 0.13, vUv.y * 0.008 - uTime * 0.07)).r;
        float b = texture(uNoise, vec2(vAcross * 0.37, vUv.y * 0.025 - uTime * 0.21)).g;
        float foam = smoothstep(0.3, 0.72, a * 0.55 + b * 0.45);
        float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
        float spray = smoothstep(0.75, 1.0, vUv.x) + smoothstep(0.25, 0.0, vUv.x);
        vec3 col = mix(vec3(0.12, 0.36, 0.44), vec3(0.93, 0.97, 1.0), max(foam, spray * 0.6));
        col *= uAmbient + uSunColor * 0.5;
        float alpha = edge * (0.72 + foam * 0.28) * smoothstep(0.0, 1.5, vUv.y);
        gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), alpha);
      }`,
  });

/** Thác: danh sách { pts: Vector3[], side: Vector3 (ngang), w0, w1 } -> một lưới chung. */
export function fallsMesh(list) {
  const pos = [], uv = [], acr = [], idx = [];
  for (const f of list) {
    const curve = new THREE.CatmullRomCurve3(f.pts);
    const steps = 48;
    const base = pos.length / 3;
    let len = 0, prev = null;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const p = curve.getPoint(u);
      if (prev) len += p.distanceTo(prev);
      prev = p;
      const w = f.w0 + (f.w1 - f.w0) * Math.sqrt(u);
      for (const s of [-1, 0, 1]) {
        pos.push(p.x + f.side.x * w * s, p.y, p.z + f.side.z * w * s);
        uv.push(s * 0.5 + 0.5, len);
        acr.push(s * w);
      }
    }
    for (let i = 0; i < steps; i++) {
      for (let k = 0; k < 2; k++) {
        const a = base + i * 3 + k;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('across', new THREE.Float32BufferAttribute(acr, 1));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, fallMat());
  m.frustumCulled = false;
  m.renderOrder = 3;
  return m;
}

const waterMat = (deep) =>
  new THREE.ShaderMaterial({
    uniforms: { ...shared, uDeep: { value: new THREE.Color(deep) } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise;
      uniform vec3 uDeep;
      varying vec3 vWorld;
      ${atmosphereGLSL}
      void main() {
        vec2 p = vWorld.xz;
        vec2 fl = vec2(uTime * 0.05, uTime * 0.032);
        float n1 = texture(uNoise, p * 0.05 + fl).r, n2 = texture(uNoise, p * 0.11 - fl * 1.4).g;
        vec3 wn = normalize(vec3((n1 - 0.5) * 0.28, 1.0, (n2 - 0.5) * 0.28));
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(V, wn), 0.0), 5.0);
        vec3 R = reflect(-V, wn);
        vec3 col = uDeep * (uAmbient + uSunColor * 0.4);
        col = mix(col, skyColor(R), fres * 0.9);
        col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 160.0) * 1.8;
        gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), 1.0);
      }`,
  });

/** Hồ phẳng mép lượn: toạ độ thế giới. */
export function lakeMesh(x, z, radius, level, seed, deep = 0x1e5a6e) {
  const seg = 48;
  const wob = (a) => 1 + Math.sin(a * 3 + seed) * 0.12 + Math.sin(a * 5 + seed * 2) * 0.07;
  const pos = [0, 0, 0];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU;
    pos.push(Math.cos(a) * radius * wob(a), 0, Math.sin(a) * radius * wob(a));
  }
  const idx = [];
  for (let i = 1; i <= seg; i++) idx.push(0, i + 1, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, waterMat(deep));
  m.position.set(x, level, z);
  m.userData.radiusAt = (a) => radius * wob(a);
  return m;
}

/** Dòng sông mặt nước theo các điểm (x, y, z), rộng w. */
export function riverMesh(pts, w, deep = 0x1e5a6e) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const steps = pts.length * 8, pos = [], idx = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, p = curve.getPoint(u), t = curve.getTangent(u);
    const s = new THREE.Vector3(-t.z, 0, t.x).normalize();
    const ww = w * (0.85 + 0.15 * Math.sin(u * 23));
    pos.push(p.x - s.x * ww, p.y, p.z - s.z * ww, p.x + s.x * ww, p.y, p.z + s.z * ww);
  }
  for (let i = 0; i < steps; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, waterMat(deep));
  m.material.side = THREE.DoubleSide;
  return m;
}

/**
 * Đám mây/sương mềm dạng billboard instance (không giới hạn kích thước như điểm ảnh).
 * items: { x, y, z, s, seed }. rise: bụi nước bốc lên và tan (chân thác, khói hương).
 */
export function puffMesh(items, { rise = false, opacity = 0.85, tint = 0xffffff, speed = 0.18 } = {}) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const ip = new Float32Array(items.length * 3), is = new Float32Array(items.length), id = new Float32Array(items.length);
  items.forEach((it, i) => {
    ip.set([it.x, it.y, it.z], i * 3);
    is[i] = it.s;
    id[i] = it.seed ?? hash(i, 5);
  });
  geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(ip, 3));
  geo.setAttribute('iSize', new THREE.InstancedBufferAttribute(is, 1));
  geo.setAttribute('iSeed', new THREE.InstancedBufferAttribute(id, 1));
  geo.instanceCount = items.length;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uRise: { value: rise ? 1 : 0 }, uOpacity: { value: opacity }, uTint: { value: new THREE.Color(tint) }, uSpeed: { value: speed } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec3 iPos;
      attribute float iSize, iSeed;
      uniform float uTime, uRise, uSpeed;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying float vFade, vSeed;
      void main() {
        vec3 c = iPos; float s = iSize; vFade = 1.0; vSeed = iSeed;
        if (uRise > 0.5) {
          float age = fract(uTime * uSpeed + iSeed);
          c += vec3(cos(iSeed * 41.0), 0.0, sin(iSeed * 41.0)) * age * s * 0.7 + vec3(0.0, age * s * 1.1, 0.0);
          s *= 0.45 + age * 0.9;
          vFade = sin(age * 3.14159);
        } else {
          c += vec3(sin(uTime * 0.04 + iSeed * 9.0), 0.0, cos(uTime * 0.035 + iSeed * 7.0)) * s * 0.1;
        }
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 w = c + (right * position.x + up * position.y) * s;
        vUv = position.xy + 0.5; vWorld = w;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise;
      uniform float uOpacity;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying float vFade, vSeed;
      ${atmosphereGLSL}
      void main() {
        vec2 q = vUv - 0.5;
        float n = texture(uNoise, vUv * 0.22 + vSeed * 3.7).r * 0.6 + texture(uNoise, vUv * 0.5 + vSeed * 1.3).g * 0.4;
        float a = smoothstep(1.0, 0.3, length(q) * 2.0 + (n - 0.5) * 0.7) * uOpacity * vFade;
        if (a < 0.01) discard;
        float lit = 0.5 + 0.5 * vUv.y;
        vec3 col = uTint * (uAmbient * 0.9 + uSunColor * 0.55 * lit);
        gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), a);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}

/** Tia nắng: danh sách { x, y, z, dir: Vector3 (hướng xuống), len, w }. */
/** color: màu cố định (trong nhà, không theo ngày đêm); bỏ trống thì theo nắng trời. */
export function shaftsMesh(list, strength = 0.14, color = null) {
  const pos = [], along = [], across = [], idx = [];
  for (const s of list) {
    const d = s.dir.clone().normalize();
    const a = new THREE.Vector3(0, 1, 0).cross(d).normalize();
    const b = d.clone().cross(a).normalize();
    for (const side of [a, b]) {
      const base = pos.length / 3;
      for (const [t, u] of [[0, -1], [0, 1], [1, 1], [1, -1]]) {
        const w = s.w * (0.6 + t * 0.8);
        pos.push(s.x + d.x * s.len * t + side.x * w * u, s.y + d.y * s.len * t + side.y * w * u, s.z + d.z * s.len * t + side.z * w * u);
        along.push(t);
        across.push(u);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  g.setAttribute('across', new THREE.Float32BufferAttribute(across, 1));
  g.setIndex(idx);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uStrength: { value: strength }, uFixed: { value: color ? 1 : 0 }, uColor: { value: new THREE.Color(color ?? 0xffffff) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float along, across;
        varying float vAlong, vAcross;
        varying vec3 vWorld;
        void main() { vAlong = along; vAcross = across; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uStrength, uFixed;
        uniform vec3 uColor;
        varying float vAlong, vAcross;
        varying vec3 vWorld;
        ${atmosphereGLSL}
        void main() {
          float flick = 0.8 + 0.2 * sin(uTime * 0.6 + vWorld.x * 0.3);
          float a = smoothstep(0.0, 0.18, vAlong) * pow(1.0 - vAlong, 1.4) * pow(1.0 - abs(vAcross), 2.0);
          float day = uFixed > 0.5 ? 1.0 : (1.0 - uNight) * (1.0 - uOvercast);
          vec3 c = uFixed > 0.5 ? uColor : uSunColor * vec3(1.0, 0.94, 0.78);
          gl_FragColor = vec4(c * a * uStrength * flick * day, 1.0);
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 7;
  return m;
}

export function rainbowMesh(x, y, z, radius, yaw) {
  const g = new THREE.RingGeometry(radius * 0.9, radius, 64, 1, 0, Math.PI);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uR: { value: new THREE.Vector2(radius * 0.9, radius) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vP;
        void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec2 uR;
        uniform float uNight, uOvercast;
        varying vec2 vP;
        void main() {
          float t = clamp((length(vP) - uR.x) / (uR.y - uR.x), 0.0, 1.0);
          vec3 c = clamp(abs(fract(vec3(0.0, 0.66, 0.33) + (1.0 - t) * 0.8) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
          float ang = atan(vP.y, vP.x);
          float ends = smoothstep(0.0, 0.5, ang) * smoothstep(3.14159, 2.64, ang);
          float a = sin(t * 3.14159) * 0.32 * ends * (1.0 - uNight) * (1.0 - uOvercast * 0.6);
          gl_FragColor = vec4(c * a, 1.0);
        }`,
    }),
  );
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.renderOrder = 7;
  return m;
}

/** Cổng cổ ngữ phát sáng (vòng ngoài, chữ cổ quay, lõi sáng nhịp thở). warm = cửa chùa ấm áp. */
export function glowDisk(radius, { warm = false, rect = null } = {}) {
  const g = rect ? new THREE.PlaneGeometry(rect[0], rect[1]) : new THREE.CircleGeometry(radius, 48);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uWarm: { value: warm ? 1 : 0 }, uRect: { value: new THREE.Vector2(...(rect || [radius * 2, radius * 2])) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vP;
        void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uWarm;
        uniform vec2 uRect;
        varying vec2 vP;
        void main() {
          if (uWarm > 0.5) {
            vec2 q = vP / (uRect * 0.5);
            float a = (1.0 - smoothstep(0.55, 1.0, abs(q.x))) * (1.0 - smoothstep(0.7, 1.0, q.y));
            float glow = 0.75 + 0.25 * sin(uTime * 1.2);
            gl_FragColor = vec4(vec3(1.0, 0.74, 0.36) * a * glow * (1.2 - q.y * 0.4), 1.0);
            return;
          }
          // ánh sáng thần bí đọng trong lòng cửa: sáng dần từ trong ra, gợn như sương lay động
          vec2 q = vP / (uRect * 0.5);
          float r = length(q * vec2(1.0, 0.8));
          float haze = exp(-r * r * 2.2);
          float drift = 0.85 + 0.15 * sin(q.y * 5.0 + uTime * 0.7 + sin(q.x * 3.0 + uTime * 0.4) * 1.5);
          float edge = 1.0 - smoothstep(0.75, 1.0, r);
          vec3 col = mix(vec3(0.35, 0.75, 0.62), vec3(0.95, 0.92, 0.7), haze);
          gl_FragColor = vec4(col * haze * drift * edge * 0.75, 1.0);
        }`,
    }),
  );
  m.renderOrder = 7;
  return m;
}
