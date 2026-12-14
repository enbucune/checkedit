// Giảm đa giác mẫu Blender lúc tải (meshoptimizer), giữ màu đỉnh và pháp tuyến.
// Mức giữ lại theo 4 mốc khoảng cách của từng mẫu nằm trong lodApproved.json, duyệt bằng tools/lod-review.html.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const simplifierReady = MeshoptSimplifier.ready;

// mốc khoảng cách: camera trong trang duyệt đứng cách mẫu `view` lần bán kính;
// trong thế giới đổi mốc ở trung điểm (nhân) giữa hai mốc liền nhau
export const TIERS = [['sat', 'Sát', 3.84], ['gan', 'Gần', 9.6], ['vua', 'Vừa', 28.8], ['xa', 'Xa', 72]];
export const TIER_EDGES = TIERS.slice(1).map(([, , v], i) => Math.sqrt(v * TIERS[i][2])); // ≈ 6.1, 16.6, 45.5 lần bán kính

/** Bán kính dùng chung cho trang duyệt và thế giới: 0,6 × cạnh lớn nhất của khung bao. */
export function lodRadius(geo) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const s = geo.boundingBox.getSize(new THREE.Vector3());
  return Math.max(s.x, s.y, s.z) * 0.6 || 1;
}

/** Mốc (0..3) cho vật bán kính `radius` cách camera `dist`. */
export function tierAt(dist, radius) {
  const d = dist / radius;
  return d < TIER_EDGES[0] ? 0 : d < TIER_EDGES[1] ? 1 : d < TIER_EDGES[2] ? 2 : 3;
}

/** Vân tay hình gốc: đổi mẫu trong Blender là đổi vân tay, trang duyệt báo "đã đổi". */
export function fingerprint(geo) {
  const p = geo.attributes.position.array, step = Math.max(1, Math.floor(p.length / 4096));
  let h = 0x811c9dc5;
  for (let i = 0; i < p.length; i += step) {
    h ^= Math.round(p[i] * 1000) | 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${triCount(geo)}t${geo.attributes.position.count}v${h.toString(16)}`;
}

/** Trả về hình mới chỉ còn khoảng `keep` (0..1) số tam giác; keep >= 1 trả lại nguyên hình. */
export function simplifyGeo(geo, keep) {
  if (!(keep < 1)) return geo;
  const g = mergeVertices(geo.index ? geo : mergeVertices(geo), 1e-5);
  const pos = g.attributes.position.array instanceof Float32Array ? g.attributes.position.array : new Float32Array(g.attributes.position.array);
  const n = g.attributes.position.count;
  // màu và pháp tuyến cũng tính vào sai số để không loang màu, không gãy bóng
  const attr = new Float32Array(n * 6);
  const col = g.attributes.color, nor = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    if (col) attr.set([col.getX(i), col.getY(i), col.getZ(i)], i * 6);
    if (nor) attr.set([nor.getX(i), nor.getY(i), nor.getZ(i)], i * 6 + 3);
  }
  const src = new Uint32Array(g.index.array);
  const target = Math.max(3, Math.floor((src.length * keep) / 3) * 3);
  // Prune: bỏ hẳn mảnh rời quá nhỏ (lá vụn) thay vì bóp méo nó
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(src, pos, 3, attr, 6, [0.6, 0.6, 0.6, 0.25, 0.25, 0.25], null, target, 1, ['Prune']);
  const out = g.clone();
  out.userData = {};
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

/** Dựng 4 bản theo mốc; mốc trùng mức dùng chung một hình. Trả về [sát, gần, vừa, xa]. */
export function buildLevels(geo, lv) {
  const made = new Map();
  return TIERS.map(([id]) => {
    const k = lv?.[id] ?? 100;
    if (!made.has(k)) made.set(k, simplifyGeo(geo, k / 100));
    return made.get(k);
  });
}

/** Gắn bản theo mốc vào hình (userData.lod) để nơi vẽ đổi theo khoảng cách. */
export function attachLevels(geo, levels) {
  // clone() của three dùng chung userData với hình gốc: tạo object mới để không ghi đè hình kia
  geo.userData = { ...geo.userData, lod: { levels, radius: lodRadius(geo) } };
  return geo;
}

/** Áp cùng một phép biến đổi cho hình và mọi bản theo mốc của nó. */
export function mapLevels(src, fn) {
  const out = fn(src);
  const lod = src.userData?.lod;
  if (lod) {
    const done = new Map([[src, out]]);
    attachLevels(out, lod.levels.map((g) => done.get(g) ?? done.set(g, fn(g)).get(g)));
  }
  return out;
}

export const triCount = (geo) => (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
