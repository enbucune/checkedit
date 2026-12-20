// Mô hình dựng trong Blender (public/models/*.glb): màu đỉnh đã nướng bóng đổ (AO).
// Mỗi vật thể gốc trong tệp là một kiểu mô hình, tên trùng khoá trong wonders.js.
// Tên vật liệu "<kiểu>__<cờ>": base, g0.35 (phát sáng 0.35 về đêm), t (nhuộm theo instance), f0.45 (bù sáng mặt khuất nắng).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildLevels, attachLevels, fingerprint, simplifierReady } from './lodSimplify.js';
import approved from './lodApproved.json';

function flagOf(name) {
  const f = (name || '').split('__')[1] || 'base';
  if (f === 't') return [0, 1];
  if (f[0] === 'g') return [parseFloat(f.slice(1)) || 0, 0];
  // f0.45: ánh sáng bù cho mặt khuất nắng (ghi số âm vào kênh glow; shader đọc -glow làm mức sáng tối thiểu)
  // e0.9: lửa tự sáng cả ban ngày (không bị tối mặt khuất nắng) + rực hơn ban đêm; ghi -(1 + mức) vào kênh glow
  if (f[0] === 'e') return [-(1 + (parseFloat(f.slice(1)) || 0.9)), 0];
  if (f[0] === 'f') return [-(parseFloat(f.slice(1)) || 0.4), 0];
  return [0, 0];
}

function convert(mesh, inv) {
  const src = mesh.geometry;
  const g = new THREE.BufferGeometry();
  const n = src.attributes.position.count;
  g.setAttribute('position', src.attributes.position.clone());
  g.setAttribute('normal', src.attributes.normal.clone());
  const col = new Float32Array(n * 3);
  const c = src.attributes.color;
  for (let i = 0; i < n; i++) col.set(c ? [c.getX(i), c.getY(i), c.getZ(i)] : [1, 1, 1], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const [glow, tint] = flagOf(mesh.material?.name);
  const fx = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) fx.set([glow, tint], i * 2);
  g.setAttribute('fx', new THREE.BufferAttribute(fx, 2));
  g.setIndex(src.index ? src.index.clone() : null);
  g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld));
  return g;
}

/** Trả về { tênKiểu: BufferGeometry }; lỗi tải thì trả {} để thế giới vẫn dùng mô hình dựng bằng mã.
 *  raw: bỏ qua mức giảm đa giác đã duyệt (trang duyệt cần hình gốc). */
export async function loadBlendModels(url, { raw = false } = {}) {
  let gltf;
  try {
    const draco = new DRACOLoader().setDecoderPath(new URL('draco/', document.baseURI).href);
    gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(url);
    draco.dispose();
  } catch (e) {
    console.warn('Không tải được mô hình Blender', url, e);
    return {};
  }
  gltf.scene.updateMatrixWorld(true);
  const file = url.split('/').pop().replace(/\.glb.*$/, '');
  const lod = !raw && Object.keys(approved.models).some((k) => k.startsWith(file + ':'));
  if (lod) await simplifierReady;
  const out = {};
  for (const root of gltf.scene.children) {
    const inv = new THREE.Matrix4().makeTranslation(-root.position.x, -root.position.y, -root.position.z);
    const parts = [];
    root.traverse((o) => {
      if (o.isMesh) parts.push(convert(o, inv));
    });
    if (!parts.length) continue;
    let geo = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    // giảm đa giác theo 4 mốc đã duyệt (tools/lod-review.html); mẫu đã sửa trong Blender
    // (vân tay khác lúc duyệt) giữ nguyên hình gốc cho tới khi duyệt lại
    const ok = lod && approved.models[`${file}:${root.name}`];
    if (ok && ok.fp === fingerprint(geo)) {
      const levels = buildLevels(geo, ok.lv);
      geo = attachLevels(levels[0], levels);
    }
    geo.computeBoundingSphere();
    out[root.name] = geo;
  }
  return out;
}
