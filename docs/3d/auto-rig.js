// Tự gắn xương: biến một model chưa có rig (GLB/OBJ/FBX tĩnh) thành SkinnedMesh dùng khung xương Mixamo.
// 1. Lấy khung xương Mixamo của Xbot (tư thế bind) làm khuôn.
// 2. Khớp khuôn vào hộp bao của model: chiều cao theo trục Y, sải tay theo trục X; tự nhận T-pose / A-pose
//    bằng cách đo độ cao của đầu tay xa nhất và xoay cả chuỗi tay xuống cho khớp.
// 3. Trọng số skin: mỗi đỉnh lấy tối đa 4 xương gần nhất (khoảng cách tới đoạn xương), có phạt khi khác bên trái/phải.
// Kết quả là một Group chứa xương (tên mixamorig:*) và các SkinnedMesh, đưa thẳng vào createRig như model Mixamo.
import * as T from 'three';

const isEnd = n => /_End$|End$/i.test(n.replace(/^.*?mixamorig\d*[:_]?/i, ''));
const key = n => n.replace(/^.*?mixamorig\d*[:_]?/i, '').replace(/[^A-Za-z0-9]/g, '');

export function hasSkin(obj) { let s = false; obj.traverse(o => { if (o.isSkinnedMesh) s = true; }); return s; }
const NEED = ['Hips', 'Spine', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
// Có SkinnedMesh và đủ các xương Mixamo chính → dùng thẳng; ngược lại cần gắn xương lại.
export function hasMixamoRig(obj) {
  if (!hasSkin(obj)) return false;
  const keys = new Set(); obj.traverse(o => { if (o.isBone) keys.add(key(o.name)); });
  return NEED.every(k => keys.has(k));
}


function templateSkeleton(template) {
  template.updateMatrixWorld(true);
  // Xbot có 2 lưới (Beta_Surface + Beta_Joints): đo hộp bao của cả hai, lấy xương từ skeleton đầy đủ nhất.
  let skinned = null;
  const box = new T.Box3();
  template.traverse(o => { if (!o.isSkinnedMesh) return; box.union(new T.Box3().setFromObject(o, true)); if (!skinned || o.skeleton.bones.length > skinned.skeleton.bones.length) skinned = o; });
  if (!skinned) throw Error('Model mẫu Xbot không có khung xương');
  const bones = skinned.skeleton.bones;
  const p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
  const list = bones.map(b => { b.matrixWorld.decompose(p, q, s); return { name: b.name, key: key(b.name), src: b, pos: p.clone(), quat: q.clone() }; });
  const index = new Map(list.map((x, i) => [x.src, i]));
  for (const x of list) x.parent = index.has(x.src.parent) ? index.get(x.src.parent) : -1;
  return { list, box };
}

function worldMeshes(root) {
  root.updateMatrixWorld(true);
  const out = [];
  root.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.visible === false) return;
    const g = o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k.startsWith('skin')) g.deleteAttribute(k);
    g.applyMatrix4(o.matrixWorld);
    out.push({ geometry: g, material: o.material, name: o.name });
  });
  if (!out.length) throw Error('Không tìm thấy lưới (mesh) nào trong model để gắn xương');
  return out;
}

// Đo tay của model ở một bên: góc so với phương ngang (dương = chúc xuống) và tầm với từ vai tới đầu ngón.
function armFit(meshes, center, side, shoulder, height) {
  let maxX = 0;
  for (const { geometry: g } of meshes) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = (a.getX(i) - center.x) * side; if (x > maxX) maxX = x; } }
  const sx0 = (shoulder.x - center.x) * side;
  if (maxX - sx0 < height * .08) return null;
  // Lấy các đỉnh ở 8% cuối của tay để ước lượng độ cao đầu tay.
  const cut = maxX - (maxX - sx0) * .08;
  let sy = 0, sx = 0, n = 0;
  for (const { geometry: g } of meshes) {
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = (a.getX(i) - center.x) * side; if (x >= cut) { sx += x; sy += a.getY(i); n++; } }
  }
  if (!n) return null;
  let ang = Math.atan2(shoulder.y - sy / n, sx / n - sx0);
  if (Math.abs(ang) < 6 * Math.PI / 180) ang = 0;
  ang = Math.max(-.35, Math.min(1.25, ang));
  return { ang, reach: (maxX - sx0) / Math.cos(ang) };
}

/**
 * @param {THREE.Object3D} source  scene của model chưa có rig (đứng thẳng, mặt nhìn +Z, trục Y hướng lên)
 * @param {THREE.Object3D} template  scene Xbot (khung xương Mixamo chuẩn)
 * @returns {THREE.Group} model đã gắn xương, có userData.autoRig = {bones, vertices, armAngle}
 */
export function autoRig(source, template) {
  const meshes = worldMeshes(source);
  const box = new T.Box3();
  for (const m of meshes) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
  const size = box.getSize(new T.Vector3());
  if (!(size.y > 1e-6)) throw Error('Model không có chiều cao, không gắn xương được');
  const tpl = templateSkeleton(template), tSize = tpl.box.getSize(new T.Vector3());
  const tBase = new T.Vector3((tpl.box.min.x + tpl.box.max.x) / 2, tpl.box.min.y, (tpl.box.min.z + tpl.box.max.z) / 2);
  const base = new T.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
  // Thân: co giãn đều theo chiều cao. Tay: đo riêng góc + tầm với rồi khớp chuỗi xương tay vào.
  const k = size.y / tSize.y, tplHalf = tSize.x / 2 * k;
  const bones = tpl.list.map(b => ({ ...b, pos: b.pos.clone().sub(tBase).multiplyScalar(k).add(base), quat: b.quat.clone() }));
  const byKey = Object.fromEntries(bones.map((b, i) => [b.key, i]));
  const desc = i => { const out = [i]; for (let q = 0; q < out.length; q++) bones.forEach((b, j) => { if (b.parent === out[q]) out.push(j); }); return out; };

  // Mixamo: Left = bên trái nhân vật = +X khi nhân vật nhìn +Z. Khuôn Xbot đứng T-pose.
  let armAngle = 0;
  for (const [S, side] of [['Left', 1], ['Right', -1]]) {
    const ai = byKey[S + 'Arm']; if (ai == null) continue;
    const shoulder = bones[ai].pos.clone(), fit = armFit(meshes, base, side, shoulder, size.y);
    if (!fit) continue;
    const tplReach = tplHalf - (shoulder.x - base.x) * side;
    const stretch = tplReach > 0 ? Math.max(.6, Math.min(1.6, fit.reach / tplReach)) : 1;
    armAngle = Math.max(armAngle, fit.ang);
    // Đầu tay đi xuống (giảm Y) khi ang > 0.
    const rot = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -side * fit.ang);
    for (const j of desc(ai)) { const b = bones[j]; b.pos.sub(shoulder).multiplyScalar(stretch).applyQuaternion(rot).add(shoulder); b.quat.premultiply(rot); }
  }

  // Dựng xương mới, không còn scale 0.01 của Armature: world = T(pos)·R(quat).
  const root = new T.Group(); root.name = 'AutoRig';
  const world = bones.map(b => new T.Matrix4().compose(b.pos, b.quat, new T.Vector3(1, 1, 1)));
  const made = bones.map(b => { const n = new T.Bone(); n.name = b.name; return n; });
  bones.forEach((b, i) => {
    const local = b.parent >= 0 ? world[b.parent].clone().invert().multiply(world[i]) : world[i].clone();
    local.decompose(made[i].position, made[i].quaternion, made[i].scale);
    (b.parent >= 0 ? made[b.parent] : root).add(made[i]);
  });
  root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(made);

  // Đoạn xương nhận trọng số: từ xương tới từng xương con (bỏ xương *_End).
  const segs = [];
  bones.forEach((b, i) => {
    if (isEnd(b.name)) return;
    const kids = bones.map((c, j) => c.parent === i ? j : -1).filter(j => j >= 0);
    const sideX = b.pos.x - base.x, side = Math.abs(sideX) > size.y * .03 ? Math.sign(sideX) : 0;
    if (!kids.length) segs.push({ bone: i, a: b.pos, b: b.pos, side });
    for (const k of kids) segs.push({ bone: i, a: b.pos, b: bones[k].pos, side });
  });
  const ab = new T.Vector3(), ap = new T.Vector3(), v = new T.Vector3(), eps = size.y * 1e-3, sideTol = size.y * .02;
  let vertices = 0;
  const out = new T.Group();
  for (const m of meshes) {
    const g = m.geometry, pos = g.attributes.position, n = pos.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const best = new Float64Array(skeleton.bones.length);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i);
      const vx = v.x - base.x, vside = Math.abs(vx) > sideTol ? Math.sign(vx) : 0;
      best.fill(Infinity);
      for (const s of segs) {
        ab.subVectors(s.b, s.a); ap.subVectors(v, s.a);
        const L = ab.lengthSq(), t = L > 0 ? Math.max(0, Math.min(1, ap.dot(ab) / L)) : 0;
        let d = ap.addScaledVector(ab, -t).length();
        if (s.side && vside && s.side !== vside) d *= 4;
        if (d < best[s.bone]) best[s.bone] = d;
      }
      // 4 xương gần nhất, trọng số 1/d^4 (gần như cứng giữa đoạn, mềm ở khớp).
      const top = [];
      for (let b = 0; b < best.length; b++) {
        const d = best[b]; if (d === Infinity) continue;
        if (top.length < 4) { top.push([d, b]); top.sort((x, y) => x[0] - y[0]); }
        else if (d < top[3][0]) { top[3] = [d, b]; top.sort((x, y) => x[0] - y[0]); }
      }
      const cut = top[0][0] * 1.8 + size.y * .01;
      let sum = 0;
      const ws = top.map(([d]) => d <= cut ? 1 / Math.pow(d + eps, 4) : 0);
      for (const w of ws) sum += w;
      for (let k = 0; k < top.length; k++) { si[i * 4 + k] = top[k][1]; sw[i * 4 + k] = sum ? ws[k] / sum : (k ? 0 : 1); }
    }
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
    const mesh = new T.SkinnedMesh(g, m.material);
    mesh.name = m.name || 'AutoRigMesh';
    out.add(mesh);
    vertices += n;
  }
  root.add(out);
  root.updateMatrixWorld(true);
  out.children.forEach(mesh => mesh.bind(skeleton, mesh.matrixWorld));
  root.userData.autoRig = { bones: made.length, vertices, armAngle: +(armAngle * 180 / Math.PI).toFixed(1) };
  return root;
}
