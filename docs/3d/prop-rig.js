// Hệ thống xương cho phụ kiện nhân vật (bông tai, mũ nón, trang sức, áo choàng…) và đồ vật 3D trong cảnh.
// Tọa độ khớp lưu dạng chuẩn hóa theo hộp bao [-0.5, 0.5]³ của từng asset:
//   pos = [fx, fy, fz] → vị trí thật = tâm_hộp + [fx·sizeX, fy·sizeY, fz·sizeZ].
// Nhờ vậy khớp luôn bám đúng vị trí trên lưới dù model gốc tính bằng mm, cm hay m, và khi xoay xương không bị méo (shear).
import * as T from 'three';

const VALID_ID = /^[A-Za-z0-9_.-]{1,32}$/;
const r5 = x => Math.round(x * 1e5) / 1e5;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const BONE_DIRECTIONS = [
  ['-y', 'Thả từ trên xuống (−Y · bông tai, dây chuyền, tua rua)'],
  ['+y', 'Hướng từ dưới lên (+Y · mũ nón, tai mũ, lông vũ)'],
  ['-z', 'Hướng ra sau (−Z · áo choàng, nơ, đuôi, tóc)'],
  ['+z', 'Hướng ra trước (+Z · vành mũ, kính, mũi)'],
  ['+x', 'Dọc trục dài (+X · kiếm, gậy, quạt, cánh trái)'],
  ['-x', 'Ngang sang phải (−X · cánh phải)'],
  ['ears', 'Hai nhánh đối xứng (mũ 2 tai / 2 dây nón)'],
  ['center', '1 khớp xoay tại tâm'],
];

/** Chuẩn hoá danh sách xương: kiểm tra id, cha-con không tạo vòng, sắp xếp cha trước con. */
export function normBones(list) {
  if (!Array.isArray(list) || !list.length) return [];
  const raw = [], seen = new Set();
  for (let i = 0; i < list.length && raw.length < 24; i++) {
    const b = list[i];
    if (!b || typeof b !== 'object') continue;
    let id = String(b.id || `b${i}`).trim().replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 32);
    if (!id || id === '$root' || !VALID_ID.test(id)) id = `b${i}`;
    while (seen.has(id)) id = `${id}_${raw.length}`;
    seen.add(id);
    const pos = Array.isArray(b.pos) && b.pos.length === 3 && b.pos.every(Number.isFinite)
      ? b.pos.map(v => r5(clamp(Number(v), -3, 3)))
      : [0, 0, 0];
    const name = String(b.name || (raw.length === 0 ? 'Gốc' : `Đốt ${raw.length + 1}`)).trim().slice(0, 40) || `Đốt ${raw.length + 1}`;
    const parent = typeof b.parent === 'string' && b.parent.trim() ? b.parent.trim() : null;
    raw.push({ id, name, parent, pos });
  }
  const byId = new Map(raw.map(b => [b.id, b]));
  // Khử cha không tồn tại hoặc vòng phụ thuộc.
  for (const b of raw) {
    if (!b.parent || !byId.has(b.parent) || b.parent === b.id) { b.parent = null; continue; }
    const visited = new Set([b.id]);
    let cur = b.parent;
    while (cur) {
      if (visited.has(cur)) { b.parent = null; break; }
      visited.add(cur);
      cur = byId.get(cur)?.parent || null;
    }
  }
  // Sắp xếp topo (cha đứng trước con) để FK / IK duyệt tuần tự 1 lượt.
  const ordered = [], placed = new Set();
  while (ordered.length < raw.length) {
    let progressed = false;
    for (const b of raw) {
      if (placed.has(b.id)) continue;
      if (!b.parent || placed.has(b.parent)) {
        ordered.push(b);
        placed.add(b.id);
        progressed = true;
      }
    }
    if (!progressed) {
      for (const b of raw) if (!placed.has(b.id)) { b.parent = null; ordered.push(b); placed.add(b.id); }
    }
  }
  return ordered;
}

/** Tạo chuỗi xương mẫu trong không gian hộp bao chuẩn hóa [-0.5, 0.5]³. */
export function makeChainBones(count = 3, dir = '-y') {
  if (dir === 'center') return [{ id: 'b0', name: 'Gốc xoay', parent: null, pos: [0, 0, 0] }];
  if (dir === 'ears') {
    return normBones([
      { id: 'b0', name: 'Gốc mũ', parent: null, pos: [0, -0.32, 0] },
      { id: 'L1', name: 'Nhánh trái 1', parent: 'b0', pos: [0.24, 0.04, 0] },
      { id: 'L2', name: 'Ngọn trái', parent: 'L1', pos: [0.34, 0.44, 0] },
      { id: 'R1', name: 'Nhánh phải 1', parent: 'b0', pos: [-0.24, 0.04, 0] },
      { id: 'R2', name: 'Ngọn phải', parent: 'R1', pos: [-0.34, 0.44, 0] },
    ]);
  }
  const n = Math.max(1, Math.min(8, Math.round(Number(count) || 3)));
  const endpoints = {
    '-y': [[0, 0.46, 0], [0, -0.46, 0]],
    '+y': [[0, -0.44, 0], [0, 0.46, 0]],
    '-z': [[0, 0, 0.45], [0, 0, -0.45]],
    '+z': [[0, 0, -0.45], [0, 0, 0.45]],
    '+x': [[-0.45, 0, 0], [0.45, 0, 0]],
    '-x': [[0.45, 0, 0], [-0.45, 0, 0]],
  }[dir] || [[0, 0.46, 0], [0, -0.46, 0]];
  if (n === 1) {
    return [{ id: 'b0', name: 'Gốc xoay', parent: null, pos: endpoints[0].slice() }];
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const pos = endpoints[0].map((a, k) => r5(a + (endpoints[1][k] - a) * u));
    const name = i === 0 ? 'Gốc' : i === n - 1 ? 'Ngọn' : `Đốt ${i + 1}`;
    out.push({ id: `b${i}`, name, parent: i === 0 ? null : `b${i - 1}`, pos });
  }
  return out;
}

/** Nếu file GLB/FBX phụ kiện hoặc đồ vật có sẵn xương riêng (không phải Mixamo toàn thân), trích xuất thành danh sách xương chuẩn hóa. */
export function extractAssetBones(scene) {
  if (!scene) return [];
  scene.updateMatrixWorld(true);
  const found = [];
  scene.traverse(o => { if (o.isBone) found.push(o); });
  if (!found.length || found.length > 24) return [];
  const box = new T.Box3().setFromObject(scene, true);
  if (box.isEmpty()) return [];
  const center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  for (const k of ['x', 'y', 'z']) size[k] = Math.max(size[k], 1e-5);
  const idx = new Map(found.map((b, i) => [b, `b${i}`]));
  const p = new T.Vector3();
  return normBones(found.map((b, i) => {
    b.getWorldPosition(p);
    let par = b.parent;
    while (par && !idx.has(par)) par = par.parent;
    const cleanName = (b.name || '').replace(/^.*?[:_]/, '').trim() || (i === 0 ? 'Gốc' : `Đốt ${i + 1}`);
    return {
      id: `b${i}`,
      name: cleanName.slice(0, 32),
      parent: par ? idx.get(par) : null,
      pos: [r5((p.x - center.x) / size.x), r5((p.y - center.y) / size.y), r5((p.z - center.z) / size.z)],
    };
  }));
}

/** Thêm 1 đốt xương nối tiếp từ đốt đang chọn (hoặc đốt cuối cùng). */
export function appendBone(bones, fromId = null) {
  const list = normBones(bones);
  if (!list.length) return makeChainBones(2, '-y');
  if (list.length >= 24) return list;
  const base = (fromId && list.find(b => b.id === fromId)) || list[list.length - 1];
  const par = base.parent ? list.find(b => b.id === base.parent) : null;
  const step = par
    ? base.pos.map((v, k) => (v - par.pos[k]) * 0.5)
    : [0, -0.22, 0];
  // Nếu base nằm gần biên, chia đôi đoạn cha→base hoặc nhích vừa phải trong [-1.2, 1.2].
  const nextPos = base.pos.map((v, k) => r5(clamp(v + step[k], -1.2, 1.2)));
  let idx = list.length;
  const used = new Set(list.map(b => b.id));
  while (used.has(`b${idx}`)) idx++;
  return normBones([...list, { id: `b${idx}`, name: `Đốt ${list.length + 1}`, parent: base.id, pos: nextPos }]);
}

/** Xoá 1 đốt xương (nối con của nó lên cha để không đứt chuỗi). */
export function removeBone(bones, id) {
  const list = normBones(bones);
  if (list.length <= 1) return [];
  const target = list.find(b => b.id === id) || list[list.length - 1];
  return normBones(list.filter(b => b.id !== target.id).map(b => b.parent === target.id ? { ...b, parent: target.parent } : b));
}

/**
 * Dựng Group chứa SkinnedMesh + Skeleton cho một asset (phụ kiện hoặc đồ vật) với kích thước thực `span = [sx, sy, sz]`.
 * - Tâm hộp bao của `sourceScene` được đặt tại gốc (0, 0, 0) của Group trả về, co giãn khớp đúng `span`.
 * - Các xương nằm trong hệ tọa độ mét thực (không bị non-uniform scale làm méo khi xoay).
 * - Trả về { group, bones: Map<id, Bone>, rest: Map<Bone, {p,q}>, order: Bone[], spec: BoneSpec[] }.
 */
export function buildRiggedAsset(sourceScene, bonesInput, { span = [1, 1, 1], prefix = 'PropBone:', basic = false } = {}) {
  const spec = normBones(bonesInput);
  if (!spec.length) return null;
  sourceScene.updateMatrixWorld(true);
  const srcBox = new T.Box3().setFromObject(sourceScene, true);
  if (srcBox.isEmpty()) return null;
  const srcCenter = srcBox.getCenter(new T.Vector3());
  const srcSize = srcBox.getSize(new T.Vector3());
  for (const k of ['x', 'y', 'z']) srcSize[k] = Math.max(srcSize[k], 1e-6);
  const sx = Math.max(1e-6, Math.abs(span[0] ?? 1));
  const sy = Math.max(1e-6, Math.abs(span[1] ?? 1));
  const sz = Math.max(1e-6, Math.abs(span[2] ?? 1));

  // Đổi mọi lưới sang không gian đích [-sx/2..sx/2, -sy/2..sy/2, -sz/2..sz/2] (bỏ skin cũ nếu có).
  const normM = new T.Matrix4()
    .makeScale(sx / srcSize.x, sy / srcSize.y, sz / srcSize.z)
    .multiply(new T.Matrix4().makeTranslation(-srcCenter.x, -srcCenter.y, -srcCenter.z));
  const meshes = [];
  const WHITE = new T.Color('#ffffff');
  sourceScene.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.visible === false) return;
    const g = o.geometry.clone();
    for (const attr of Object.keys(g.attributes)) if (attr.startsWith('skin')) g.deleteAttribute(attr);
    g.applyMatrix4(normM.clone().multiply(o.matrixWorld));
    g.computeVertexNormals();
    let mat = o.material;
    if (basic) {
      const arr = [].concat(mat).map(m => new T.MeshBasicMaterial({
        color: m?.color || WHITE, map: m?.map || null, vertexColors: !!m?.vertexColors,
        transparent: !!m?.transparent, opacity: m?.opacity ?? 1, side: T.DoubleSide,
      }));
      mat = arr.length === 1 ? arr[0] : arr;
    } else {
      const arr = [].concat(mat).map(m => m?.clone ? m.clone() : m);
      mat = arr.length === 1 ? arr[0] : arr;
    }
    meshes.push({ geometry: g, material: mat, name: o.name });
  });
  if (!meshes.length) return null;

  // Dựng cây xương ở bind pose (hướng mặc định đơn vị = cùng trục X/Y/Z với asset để xoay X/Y/Z trực quan).
  const group = new T.Group();
  group.name = 'RiggedAsset';
  const worldPos = spec.map(b => new T.Vector3(b.pos[0] * sx, b.pos[1] * sy, b.pos[2] * sz));
  const byId = new Map(spec.map((b, i) => [b.id, i]));
  const made = spec.map(b => {
    const bone = new T.Bone();
    bone.name = prefix + b.id;
    bone.userData.propBoneId = b.id;
    bone.userData.propBoneName = b.name;
    return bone;
  });
  spec.forEach((b, i) => {
    const pi = b.parent != null ? byId.get(b.parent) : undefined;
    if (pi !== undefined) {
      made[i].position.copy(worldPos[i]).sub(worldPos[pi]);
      made[pi].add(made[i]);
    } else {
      made[i].position.copy(worldPos[i]);
      group.add(made[i]);
    }
  });
  group.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(made);

  // Đoạn xương để tính trọng số skin:
  // - Xương có con: đoạn nối từ xương tới từng xương con.
  // - Xương ngọn (không có con): đoạn ngắn tiếp nối hướng cha→ngọn để phần chót bám theo ngọn và xoay riêng được khi cần.
  const segs = [];
  const diag = Math.hypot(sx, sy, sz) || 1;
  spec.forEach((b, i) => {
    const kids = spec.map((c, j) => c.parent === b.id ? j : -1).filter(j => j >= 0);
    if (kids.length) {
      for (const k of kids) segs.push({ bone: i, a: worldPos[i], b: worldPos[k] });
    } else {
      const pi = b.parent != null ? byId.get(b.parent) : undefined;
      if (pi !== undefined) {
        const dir = worldPos[i].clone().sub(worldPos[pi]);
        const tail = dir.lengthSq() > 1e-10 ? worldPos[i].clone().addScaledVector(dir, 0.25) : worldPos[i];
        segs.push({ bone: i, a: worldPos[i], b: tail });
      } else {
        segs.push({ bone: i, a: worldPos[i], b: worldPos[i] });
      }
    }
  });

  const eps = diag * 2e-3, ab = new T.Vector3(), ap = new T.Vector3(), v = new T.Vector3();
  const meshHolder = new T.Group();
  for (const m of meshes) {
    const g = m.geometry, pos = g.attributes.position, n = pos.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    if (made.length === 1) {
      for (let i = 0; i < n; i++) sw[i * 4] = 1;
    } else {
      const best = new Float64Array(made.length);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, i);
        best.fill(Infinity);
        for (const s of segs) {
          ab.subVectors(s.b, s.a);
          ap.subVectors(v, s.a);
          const L = ab.lengthSq(), t = L > 1e-12 ? clamp(ap.dot(ab) / L, 0, 1) : 0;
          const d = ap.addScaledVector(ab, -t).length();
          if (d < best[s.bone]) best[s.bone] = d;
        }
        const top = [];
        for (let b = 0; b < best.length; b++) {
          const d = best[b];
          if (!Number.isFinite(d)) continue;
          if (top.length < 4) { top.push([d, b]); top.sort((x, y) => x[0] - y[0]); }
          else if (d < top[3][0]) { top[3] = [d, b]; top.sort((x, y) => x[0] - y[0]); }
        }
        const cut = top[0][0] * 2.2 + diag * 0.02;
        let sum = 0;
        const ws = top.map(([d]) => d <= cut ? 1 / Math.pow(d + eps, 3) : 0);
        for (const w of ws) sum += w;
        for (let k = 0; k < top.length; k++) {
          si[i * 4 + k] = top[k][1];
          sw[i * 4 + k] = sum > 0 ? ws[k] / sum : (k ? 0 : 1);
        }
      }
    }
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
    const skMesh = new T.SkinnedMesh(g, m.material);
    skMesh.name = m.name || 'RiggedPropMesh';
    skMesh.castShadow = skMesh.receiveShadow = true;
    skMesh.frustumCulled = false;
    meshHolder.add(skMesh);
  }
  group.add(meshHolder);
  group.updateMatrixWorld(true);
  for (const child of meshHolder.children) {
    child.bind(new T.Skeleton(made, skeleton.boneInverses.map(x => x.clone())), child.matrixWorld.clone());
  }

  const boneMap = new Map(spec.map((b, i) => [b.id, made[i]]));
  const rest = new Map(made.map(b => [b, { p: b.position.clone(), q: b.quaternion.clone() }]));
  const rigInfo = { group, meshes: [...meshHolder.children], bones: boneMap, rest, order: made, spec, span: [sx, sy, sz] };
  group.userData.propRig = rigInfo;
  return rigInfo;
}

const _euler = new T.Euler();
const DEG = Math.PI / 180;

/** Áp góc xoay Euler XYZ (độ) cho từng đốt xương của asset trong O(1). */
export function poseRiggedAsset(rigInfo, boneRotations) {
  if (!rigInfo) return;
  for (const [b, r] of rigInfo.rest) {
    b.position.copy(r.p);
    b.quaternion.copy(r.q);
  }
  if (boneRotations) {
    for (const s of rigInfo.spec) {
      const rot = boneRotations[s.id];
      if (!rot || (rot[0] === 0 && rot[1] === 0 && rot[2] === 0)) continue;
      const bone = rigInfo.bones.get(s.id);
      if (!bone) continue;
      bone.quaternion.multiply(new T.Quaternion().setFromEuler(_euler.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG, 'XYZ')));
    }
  }
}
