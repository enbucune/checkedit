// Phụ kiện trên nhân vật: áo / quần bám da và trang sức / mũ / kính gắn vào một xương.
// Gắn lúc dựng rig, khi model còn ở bind pose (trước createRig), nên phụ kiện đi theo mọi tư thế
// ở Character, Animation và Camera Studio.
//
// spec.accessories[i] = {uid, assetId, name, mode:'skin'|'bone', bone:'Head', pos:[cm,cm,cm], rot:[°,°,°], scale:1}
//  - skin: phụ kiện được làm quanh chính model này (cùng toạ độ, cùng dáng bind). Trọng số skin chép từ đỉnh
//    cơ thể gần nhất; nếu phụ kiện đã có xương Mixamo thì gắn thẳng theo tên xương.
//  - bone: phụ kiện đặt tâm vào khớp của xương đã chọn, rồi dời / xoay / co theo pos, rot, scale.
import * as T from 'three';

const key = n => n.replace(/^.*?mixamorig\d*[:_]?/i, '').replace(/[^A-Za-z0-9]/g, '');
export const ACCESSORY_BONES = [
  ['Head', 'Đầu'], ['Neck', 'Cổ'], ['Spine2', 'Ngực'], ['Spine1', 'Bụng trên'], ['Spine', 'Bụng'], ['Hips', 'Hông'],
  ['LeftShoulder', 'Vai trái'], ['RightShoulder', 'Vai phải'], ['LeftArm', 'Bắp tay trái'], ['RightArm', 'Bắp tay phải'],
  ['LeftForeArm', 'Cẳng tay trái'], ['RightForeArm', 'Cẳng tay phải'], ['LeftHand', 'Bàn tay trái'], ['RightHand', 'Bàn tay phải'],
  ['LeftHandIndex1', 'Ngón trỏ trái'], ['RightHandIndex1', 'Ngón trỏ phải'], ['LeftHandRing1', 'Ngón áp út trái'], ['RightHandRing1', 'Ngón áp út phải'],
  ['LeftUpLeg', 'Đùi trái'], ['RightUpLeg', 'Đùi phải'], ['LeftLeg', 'Cẳng chân trái'], ['RightLeg', 'Cẳng chân phải'],
  ['LeftFoot', 'Bàn chân trái'], ['RightFoot', 'Bàn chân phải']];
const finite3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

// Chuẩn hoá một mục phụ kiện (dùng cho rigKey và khi lưu).
export function normAccessory(a) {
  return { uid: String(a.uid || ''), assetId: String(a.assetId || ''), name: String(a.name || 'Phụ kiện'), mode: a.mode === 'bone' ? 'bone' : 'skin',
    bone: typeof a.bone === 'string' && a.bone ? a.bone : 'Head', pos: finite3(a.pos) ? a.pos.map(Number) : [0, 0, 0],
    rot: finite3(a.rot) ? a.rot.map(Number) : [0, 0, 0], scale: Number.isFinite(a.scale) && a.scale > 0 ? a.scale : 1, hidden: !!a.hidden };
}
export function accessoryList(spec) { return Array.isArray(spec?.accessories) ? spec.accessories.map(normAccessory) : []; }

// Kích thước và đơn vị của model ở bind pose (model FBX Mixamo thường tính bằng cm).
const modelInfo = new WeakMap();
function infoOf(source) {
  if (modelInfo.has(source)) return modelInfo.get(source);
  source.updateMatrixWorld(true);
  const box = new T.Box3();
  source.traverse(o => { if (o.isSkinnedMesh) box.union(new T.Box3().setFromObject(o, true)); });
  if (box.isEmpty()) box.setFromObject(source);
  const h = Math.max(1e-6, box.max.y - box.min.y), info = { box, h, cm: h > 10 ? 1 : .01 };
  modelInfo.set(source, info);
  return info;
}

function bodyMesh(model) {
  let best = null;
  model.traverse(o => { if (o.isSkinnedMesh && !o.userData.accessory && (!best || o.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = o; });
  return best;
}

// Ma trận chỉnh của người dùng, xoay / co quanh tâm phụ kiện, dời theo cm của model.
function userMatrix(a, center, cm) {
  const r = new T.Euler(...a.rot.map(d => d * Math.PI / 180), 'XYZ');
  return new T.Matrix4().makeTranslation(center.x + a.pos[0] * cm, center.y + a.pos[1] * cm, center.z + a.pos[2] * cm)
    .multiply(new T.Matrix4().makeRotationFromEuler(r)).multiply(new T.Matrix4().makeScale(a.scale, a.scale, a.scale))
    .multiply(new T.Matrix4().makeTranslation(-center.x, -center.y, -center.z));
}

// Lưới tìm đỉnh cơ thể gần nhất (để chép trọng số skin sang áo).
function vertexGrid(points, cell) {
  const g = new Map(), k = (x, y, z) => x + ',' + y + ',' + z;
  for (let i = 0; i < points.length / 3; i++) {
    const c = k(Math.floor(points[i * 3] / cell), Math.floor(points[i * 3 + 1] / cell), Math.floor(points[i * 3 + 2] / cell));
    let a = g.get(c); if (!a) g.set(c, a = []); a.push(i);
  }
  return {
    nearest(x, y, z) {
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      let best = -1, bd = Infinity;
      for (let r = 0; r < 64; r++) {
        for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let l = -r; l <= r; l++) {
          if (Math.max(Math.abs(i), Math.abs(j), Math.abs(l)) !== r) continue;
          const a = g.get(k(cx + i, cy + j, cz + l)); if (!a) continue;
          for (const v of a) { const dx = points[v * 3] - x, dy = points[v * 3 + 1] - y, dz = points[v * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = v; } }
        }
        if (best >= 0 && Math.sqrt(bd) <= r * cell) break;
      }
      return best;
    }
  };
}

// Hình học áo (đã có skinIndex/skinWeight theo thứ tự xương của body) được cache theo model + phụ kiện + chỉnh.
const clothCache = new WeakMap();
function clothGeometries(source, body, asset, a) {
  let per = clothCache.get(source); if (!per) clothCache.set(source, per = new Map());
  const ck = JSON.stringify([asset.uuid, a.pos, a.rot, a.scale]);
  if (per.has(ck)) return per.get(ck);
  const { h, cm } = infoOf(source);
  source.updateMatrixWorld(true); asset.updateMatrixWorld(true);
  // Đỉnh cơ thể ở bind pose, toạ độ model, lấy từ MỌI lưới skin của cơ thể (model tự gắn xương có nhiều lưới:
  // thân, tay, chân…). Chỉ số xương được quy về thứ tự xương của lưới chính (cùng thứ tự ở mọi bản clone).
  let srcBody = null; source.traverse(o => { if (o.isSkinnedMesh && o.name === body.name && !srcBody) srcBody = o; });
  srcBody ??= bodyMesh(source);
  const boneIndex = new Map(srcBody.skeleton.bones.map((b, i) => [key(b.name), i]));
  const parts = [];
  source.traverse(o => { if (o.isSkinnedMesh && !o.userData.accessory && o.geometry.attributes.skinIndex) parts.push(o); });
  let total = 0; for (const o of parts) total += o.geometry.attributes.position.count;
  const bw = new Float32Array(total * 3), bi = new Uint16Array(total * 4), bwt = new Float32Array(total * 4), v = new T.Vector3();
  let at = 0;
  for (const o of parts) {
    const pos = o.geometry.attributes.position, si0 = o.geometry.attributes.skinIndex, sw0 = o.geometry.attributes.skinWeight;
    const map = o.skeleton.bones.map(b => boneIndex.get(key(b.name)) ?? 0);
    for (let i = 0; i < pos.count; i++, at++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); bw[at * 3] = v.x; bw[at * 3 + 1] = v.y; bw[at * 3 + 2] = v.z;
      for (let c = 0; c < 4; c++) { bi[at * 4 + c] = map[si0.getComponent(i, c)]; bwt[at * 4 + c] = sw0.getComponent(i, c); }
    }
  }
  const grid = vertexGrid(bw, h / 40);
  const center = new T.Box3().setFromObject(asset).getCenter(new T.Vector3()), U = userMatrix(a, center, cm);
  const toBody = srcBody.matrixWorld.clone().invert(), out = [];
  asset.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const g = o.geometry.clone(), M = toBody.clone().multiply(U).multiply(o.matrixWorld);
    // Áo đã có xương Mixamo: đổi chỉ số xương theo tên.
    let mapped = null;
    if (o.isSkinnedMesh && g.attributes.skinIndex) {
      const map = o.skeleton.bones.map(b => boneIndex.get(key(b.name)));
      if (map.every(x => x !== undefined)) mapped = map;
    }
    g.applyMatrix4(M);
    const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    if (mapped) {
      for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { si[i * 4 + c] = mapped[g.attributes.skinIndex.getComponent(i, c)]; sw[i * 4 + c] = g.attributes.skinWeight.getComponent(i, c); }
    } else {
      const W = srcBody.matrixWorld;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(W);
        const j = grid.nearest(v.x, v.y, v.z);
        for (let c = 0; c < 4; c++) { si[i * 4 + c] = j >= 0 ? bi[j * 4 + c] : 0; sw[i * 4 + c] = j >= 0 ? bwt[j * 4 + c] : (c ? 0 : 1); }
      }
    }
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
    out.push({ geometry: g, material: o.material, name: o.name, mapped: !!mapped });
  });
  per.set(ck, out);
  return out;
}

function attachSkin(model, source, asset, a) {
  const body = bodyMesh(model);
  if (!body) throw Error('Model không có lưới skin để gắn áo');
  for (const c of clothGeometries(source, body, asset, a)) {
    const m = new T.SkinnedMesh(c.geometry, c.material);
    m.name = 'Accessory:' + a.name;
    m.userData.accessory = a.uid;
    m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
    body.parent.add(m);
    m.updateMatrixWorld(true);
    m.bind(new T.Skeleton(body.skeleton.bones, body.skeleton.boneInverses.map(x => x.clone())), body.bindMatrix.clone());
  }
}

function attachBone(model, source, asset, a) {
  const { h, cm } = infoOf(source);
  let bone = null; model.traverse(o => { if (o.isBone && !bone && key(o.name) === a.bone) bone = o; });
  if (!bone) model.traverse(o => { if (o.isBone && !bone && key(o.name) === 'Head') bone = o; });
  if (!bone) throw Error('Không tìm thấy xương ' + a.bone);
  model.updateMatrixWorld(true); asset.updateMatrixWorld(true);
  const abox = new T.Box3().setFromObject(asset), size = abox.getSize(new T.Vector3()), c = abox.getCenter(new T.Vector3());
  // Đặt tâm phụ kiện vào khớp; nếu kích thước lệch hẳn so với người (đơn vị khác) thì co về khoảng hợp lý.
  const D = Math.max(size.x, size.y, size.z, 1e-9), fit = D > .4 * h ? .4 * h / D : D < .01 * h ? .05 * h / D : 1;
  const inner = new T.Group(); inner.add(asset.clone(true)); inner.children[0].position.sub(c);
  inner.children[0].updateMatrix();
  const joint = bone.getWorldPosition(new T.Vector3());
  const world = new T.Matrix4().makeTranslation(joint.x + a.pos[0] * cm, joint.y + a.pos[1] * cm, joint.z + a.pos[2] * cm)
    .multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(...a.rot.map(d => d * Math.PI / 180), 'XYZ')))
    .multiply(new T.Matrix4().makeScale(fit * a.scale, fit * a.scale, fit * a.scale));
  const holder = new T.Group(); holder.name = 'Accessory:' + a.name; holder.userData.accessory = a.uid;
  holder.add(inner);
  bone.matrixWorld.clone().invert().multiply(world).decompose(holder.position, holder.quaternion, holder.scale);
  bone.add(holder);
  holder.traverse(o => { if (o.isMesh) { o.userData.accessory = a.uid; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
}

/** Gắn phụ kiện vào model (bản clone, còn ở bind pose). assets: Map assetId → scene đã nạp. Trả về danh sách lỗi. */
export function attachAccessories(model, source, spec, assets) {
  const problems = [];
  for (const a of accessoryList(spec)) {
    if (a.hidden) continue;
    const asset = assets.get(a.assetId);
    if (!asset) { problems.push(a.name + ': chưa nạp'); continue; }
    try { (a.mode === 'bone' ? attachBone : attachSkin)(model, source, asset, a); }
    catch (e) { problems.push(a.name + ': ' + e.message); }
  }
  model.traverse(o => { if (o.isMesh && o.userData.accessory) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  return problems;
}
