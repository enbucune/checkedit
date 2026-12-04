// Phụ kiện trên nhân vật: áo / quần bám da và trang sức / mũ / nón / bông tai gắn vào xương (có thể có chuỗi xương riêng để keyframe).
// Gắn lúc dựng rig, khi model còn ở bind pose (trước createRig), nên phụ kiện đi theo mọi tư thế
// ở Character, Animation và Camera Studio; phần chuyển động riêng (xoay / dời / uốn từng đốt xương) cập nhật O(1) mỗi frame.
//
// spec.accessories[i] = {
//   uid, assetId, name, mode:'skin'|'bone', bone:'Head', slot?:'ear_l'|'hat'|...,
//   pos:[cm,cm,cm], rot:[°,°,°], scale:1, pivot?:[fx,fy,fz],
//   bones?:[{id, name, parent, pos:[fx,fy,fz]}], hidden:false
// }
import * as T from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { normBones, buildRiggedAsset, poseRiggedAsset, makeChainBones } from './prop-rig.js';

const key = n => n.replace(/^.*?mixamorig\d*[:_]?/i, '').replace(/[^A-Za-z0-9]/g, '');
export const ACCESSORY_BONES = [
  ['Head', 'Đầu'], ['Neck', 'Cổ'], ['Spine2', 'Ngực'], ['Spine1', 'Bụng trên'], ['Spine', 'Bụng'], ['Hips', 'Hông'],
  ['LeftShoulder', 'Vai trái'], ['RightShoulder', 'Vai phải'], ['LeftArm', 'Bắp tay trái'], ['RightArm', 'Bắp tay phải'],
  ['LeftForeArm', 'Cẳng tay trái'], ['RightForeArm', 'Cẳng tay phải'], ['LeftHand', 'Bàn tay trái'], ['RightHand', 'Bàn tay phải'],
  ['LeftHandIndex1', 'Ngón trỏ trái'], ['RightHandIndex1', 'Ngón trỏ phải'], ['LeftHandRing1', 'Ngón áp út trái'], ['RightHandRing1', 'Ngón áp út phải'],
  ['LeftUpLeg', 'Đùi trái'], ['RightUpLeg', 'RightUpLeg' === 'RightUpLeg' ? 'Đùi phải' : ''], ['LeftLeg', 'Cẳng chân trái'], ['RightLeg', 'Cẳng chân phải'],
  ['LeftFoot', 'Bàn chân trái'], ['RightFoot', 'Bàn chân phải']];

// Ánh xạ xương Mixamo sang khớp AMS để đặt node điều khiển / gizmo / IK trong Animation Studio.
export const MIXAMO_TO_AMS = {
  Head: 'head', Neck: 'neck', Spine2: 'chest', Spine1: 'chest', Spine: 'spine', Hips: 'hips',
  LeftShoulder: 'L_clavicle', RightShoulder: 'R_clavicle',
  LeftArm: 'L_shoulder', RightArm: 'R_shoulder',
  LeftForeArm: 'L_forearm', RightForeArm: 'R_forearm',
  LeftHand: 'L_wrist', RightHand: 'R_wrist',
  LeftHandIndex1: 'L_finger1_0', RightHandIndex1: 'R_finger1_0',
  LeftHandRing1: 'L_finger3_0', RightHandRing1: 'R_finger3_0',
  LeftUpLeg: 'L_hip', RightUpLeg: 'R_hip',
  LeftLeg: 'L_knee', RightLeg: 'R_knee',
  LeftFoot: 'L_ankle', RightFoot: 'R_ankle',
};

// Vị trí gắn nhanh chuẩn theo giải phẫu Xbot (cm tính từ khớp xương Mixamo ở dáng đứng nhìn +Z).
export const ACCESSORY_SLOTS = [
  ['custom', 'Tuỳ chỉnh vị trí', null, null, null, null],
  ['hat', '🎩 Mũ / Nón (đỉnh đầu)', 'Head', [0, 16, 0.5], [0, 0, 0], [0, -0.35, 0]],
  ['ear_l', '💎 Bông tai trái', 'Head', [10.5, 4.5, 0], [0, 0, 0], [0, 0.46, 0]],
  ['ear_r', '💎 Bông tai phải', 'Head', [-10.5, 4.5, 0], [0, 0, 0], [0, 0.46, 0]],
  ['glasses', '🕶 Kính / Mặt nạ', 'Head', [0, 8, 9.5], [0, 0, 0], [0, 0, -0.3]],
  ['necklace', '📿 Dây chuyền / Cổ', 'Neck', [0, -2.5, 6.5], [0, 0, 0], [0, 0.42, 0]],
  ['brooch', '✨ Trang sức ngực / Cài áo', 'Spine2', [0, 6, 12.5], [0, 0, 0], [0, 0, -0.3]],
  ['cape', '🧣 Áo choàng / Nơ lưng', 'Spine2', [0, 14, -10.5], [0, 0, 0], [0, 0.45, 0.3]],
  ['bracelet_l', '⌚ Vòng cổ tay trái', 'LeftHand', [0, 2, 0], [0, 0, 0], [0, 0, 0]],
  ['bracelet_r', '⌚ Vòng cổ tay phải', 'RightHand', [0, 2, 0], [0, 0, 0], [0, 0, 0]],
  ['ring_l', '💍 Nhẫn tay trái', 'LeftHandRing1', [0, -1.2, 0], [0, 0, 0], [0, 0, 0]],
  ['ring_r', '💍 Nhẫn tay phải', 'RightHandRing1', [0, -1.2, 0], [0, 0, 0], [0, 0, 0]],
  ['belt', '🎗 Đai lưng / Phụ kiện hông', 'Hips', [0, 3, 10.5], [0, 0, 0], [0, 0, 0]],
];

// Mẫu phụ kiện dựng sẵn (có sẵn xương chuẩn) để thử hoặc dùng ngay không cần tìm file GLB ngoài.
export const BUILTIN_ACCESSORIES = [
  { id: 'builtin:earring_drop', name: 'Bông tai giọt ngọc (3 đốt)', slot: 'ear_l', scale: 0.35, bones: makeChainBones(3, '-y') },
  { id: 'builtin:earring_hoop', name: 'Bông tai vòng vàng (2 đốt)', slot: 'ear_l', scale: 0.28, bones: makeChainBones(2, '-y') },
  { id: 'builtin:hat_brim', name: 'Mũ vành rộng (có xương vành/chóp)', slot: 'hat', scale: 0.85, bones: makeChainBones(3, '+y') },
  { id: 'builtin:hat_ears', name: 'Mũ tai thỏ (xương 2 tai độc lập)', slot: 'hat', scale: 0.8, bones: makeChainBones(3, 'ears') },
  { id: 'builtin:necklace_gem', name: 'Dây chuyền mặt ngọc (3 đốt)', slot: 'necklace', scale: 0.42, bones: makeChainBones(3, '-y') },
  { id: 'builtin:crown_gold', name: 'Vương miện (khớp gốc)', slot: 'hat', scale: 0.55, bones: makeChainBones(1, '+y') },
  { id: 'builtin:cape_short', name: 'Áo choàng ngắn (4 đốt)', slot: 'cape', scale: 1.35, bones: makeChainBones(4, '-y') },
];

export function buildBuiltinAccessoryScene(id) {
  const g = new T.Group();
  const gold = new T.MeshStandardMaterial({ color: '#e5b94c', metalness: 0.88, roughness: 0.22 });
  const gem = new T.MeshStandardMaterial({ color: '#42b8ff', metalness: 0.25, roughness: 0.12 });
  const cloth = new T.MeshStandardMaterial({ color: '#c83e4d', roughness: 0.65, side: T.DoubleSide });
  const straw = new T.MeshStandardMaterial({ color: '#d8b878', roughness: 0.72, side: T.DoubleSide });
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  switch (id) {
    case 'builtin:earring_drop':
      add(new T.SphereGeometry(0.012, 14, 10), gold, 0, 0.045, 0);
      add(new T.CylinderGeometry(0.003, 0.003, 0.04, 8), gold, 0, 0.02, 0);
      add(new T.OctahedronGeometry(0.016, 0), gem, 0, -0.005, 0);
      add(new T.CylinderGeometry(0.0025, 0.0025, 0.03, 8), gold, 0, -0.028, 0);
      add(new T.ConeGeometry(0.014, 0.036, 12), gem, 0, -0.055, 0, Math.PI, 0, 0);
      break;
    case 'builtin:earring_hoop':
      add(new T.SphereGeometry(0.009, 12, 10), gold, 0, 0.032, 0);
      add(new T.TorusGeometry(0.026, 0.0045, 10, 28), gold, 0, 0, 0, 0, Math.PI / 2, 0);
      add(new T.OctahedronGeometry(0.011, 0), gem, 0, -0.034, 0);
      break;
    case 'builtin:hat_brim':
      add(new T.CylinderGeometry(0.19, 0.21, 0.014, 32), straw, 0, -0.04, 0);
      add(new T.CylinderGeometry(0.095, 0.115, 0.11, 28), straw, 0, 0.02, 0);
      add(new T.CylinderGeometry(0.117, 0.117, 0.022, 28), cloth, 0, -0.02, 0);
      break;
    case 'builtin:hat_ears':
      add(new T.SphereGeometry(0.115, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), cloth, 0, -0.05, 0);
      for (const s of [-1, 1]) {
        const ear = new T.CapsuleGeometry(0.026, 0.11, 6, 12);
        add(ear, cloth, s * 0.065, 0.08, 0, 0, 0, -s * 0.18);
      }
      break;
    case 'builtin:necklace_gem':
      add(new T.TorusGeometry(0.075, 0.004, 8, 32, Math.PI * 1.35), gold, 0, 0.035, -0.02, Math.PI * 0.38, 0, Math.PI * 0.82);
      add(new T.CylinderGeometry(0.003, 0.003, 0.032, 8), gold, 0, -0.022, 0.032);
      add(new T.OctahedronGeometry(0.022, 1), gem, 0, -0.05, 0.034);
      break;
    case 'builtin:crown_gold':
      add(new T.CylinderGeometry(0.095, 0.088, 0.045, 24, 1, true), gold, 0, -0.015, 0);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        add(new T.ConeGeometry(0.022, 0.055, 6), gold, Math.sin(ang) * 0.09, 0.032, Math.cos(ang) * 0.09);
        add(new T.SphereGeometry(0.008, 10, 8), gem, Math.sin(ang) * 0.094, -0.012, Math.cos(ang) * 0.094);
      }
      break;
    case 'builtin:cape_short': {
      const geo = new T.PlaneGeometry(0.46, 0.62, 10, 16);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i), u = (0.31 - y) / 0.62;
        pos.setX(i, pos.getX(i) * (0.62 + 0.55 * u));
        pos.setZ(i, -Math.sin(u * Math.PI * 0.85) * 0.04 - Math.cos(pos.getX(i) * 8) * 0.012 * u);
      }
      geo.computeVertexNormals();
      add(geo, cloth, 0, 0, 0);
      break;
    }
    default:
      return null;
  }
  g.updateMatrixWorld(true);
  return g;
}

const finite3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

// Chuẩn hoá một mục phụ kiện (dùng cho rigKey và khi lưu; chỉ đính kèm trường mở rộng khi có để tương thích ngược).
export function normAccessory(a) {
  const out = {
    uid: String(a?.uid || ''),
    assetId: String(a?.assetId || ''),
    name: String(a?.name || 'Phụ kiện'),
    mode: a?.mode === 'bone' ? 'bone' : 'skin',
    bone: typeof a?.bone === 'string' && a.bone ? a.bone : 'Head',
    pos: finite3(a?.pos) ? a.pos.map(Number) : [0, 0, 0],
    rot: finite3(a?.rot) ? a.rot.map(Number) : [0, 0, 0],
    scale: Number.isFinite(a?.scale) && a.scale > 0 ? a.scale : 1,
    hidden: !!a?.hidden,
  };
  if (typeof a?.slot === 'string' && a.slot && a.slot !== 'custom') out.slot = a.slot;
  if (finite3(a?.pivot) && a.pivot.some(v => Math.abs(v) > 1e-6)) out.pivot = a.pivot.map(Number);
  const bones = normBones(a?.bones);
  if (bones.length) out.bones = bones;
  return out;
}
export function accessoryList(spec) { return Array.isArray(spec?.accessories) ? spec.accessories.map(normAccessory) : []; }

// Kích thước và đơn vị của model ở bind pose (model FBX Mixamo thường tính bằng cm).
const modelInfo = new WeakMap();
function infoOf(source) {
  if (modelInfo.has(source)) return modelInfo.get(source);
  source.updateMatrixWorld(true);
  const box = new T.Box3();
  source.traverse(o => { if (o.isSkinnedMesh && !o.userData.accessory) box.union(new T.Box3().setFromObject(o, true)); });
  if (box.isEmpty()) box.setFromObject(source);
  // RC21.14 · 1 cm của model = chiều cao / 180.93 (nhân vật được chuẩn hoá cao như Xbot); trước đây đoán 1 đơn vị = 1 m hoặc 1 cm
  // nên model nhập theo đơn vị riêng (vd cao 1.16) bị phụ kiện và "Dời (cm)" phóng to 1.56 lần.
  const h = Math.max(1e-6, box.max.y - box.min.y), info = { box, h, cm: h / 180.93 };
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

// RC21.14 · Vị trí gắn nhanh đo trên lưới thật của model (đỉnh đầu, hai bên đầu, mặt, ngực, lưng, hông),
// thay cho số cm cố định theo Xbot — model nhập vào đầu to / nhỏ khác Xbot thì bông tai, mũ vẫn bám đúng chỗ.
// Kết quả: điểm chuẩn của slot tính từ khớp xương (đơn vị thế giới của model ở bind pose), cache theo model.
// SLOT_FIT[slot] = [xương chính, xương phụ, hướng mặt ngoài, độ cao trong vùng (phần của thước), lề ra ngoài (phần của thước), thước]
//   thước 'head' = bề ngang vùng đỉnh sọ W, độ cao tính từ đỉnh đầu xuống (top − h·W); 'torso' = Hips→Neck, độ cao tính từ khớp.
const SLOT_FIT = {
  hat: ['Head', 'HeadTopEnd', '+y', 0, -0.17, 'head'],
  ear_l: ['Head', null, '+x', 0.9545, 0.1096, 'head'],
  ear_r: ['Head', null, '-x', 0.9545, 0.1096, 'head'],
  glasses: ['Head', null, '+z', 0.7504, -0.2467, 'head'],
  necklace: ['Neck', 'Spine2', '+z', -0.054, -0.040, 'torso'],
  brooch: ['Spine2', null, '+z', 0.130, 0.018, 'torso'],
  cape: ['Spine2', null, '-z', 0.304, -0.053, 'torso'],
  belt: ['Hips', null, '+z', 0.065, 0.007, 'torso'],
};
const slotCache = new WeakMap();
function boneWorld(source, name) { let b = null; source.traverse(o => { if (!b && o.isBone && !o.userData.propBoneId && key(o.name) === name) b = o; }); return b ? b.getWorldPosition(new T.Vector3()) : null; }
// Đỉnh lưới thuộc các xương (trọng số ≥ 0.35), toạ độ thế giới ở bind pose.
function regionVerts(source, names) {
  const out = [], v = new T.Vector3();
  source.updateMatrixWorld(true);
  source.traverse(o => {
    if (!o.isSkinnedMesh || o.userData.accessory || !o.geometry?.attributes?.skinIndex) return;
    const ids = new Set(o.skeleton.bones.map((b, i) => names.includes(key(b.name)) ? i : -1).filter(i => i >= 0));
    if (!ids.size) return;
    const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    const step = Math.max(1, Math.floor(pos.count / 200000));
    for (let i = 0; i < pos.count; i += step) {
      let w = 0; for (let c = 0; c < 4; c++) if (ids.has(si.getComponent(i, c))) w += sw.getComponent(i, c);
      if (w < 0.35) continue;
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); out.push(v.x, v.y, v.z);
    }
  });
  return out;
}
const pct = (arr, q) => { if (!arr.length) return null; const s = Float64Array.from(arr).sort(); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };
/** Điểm chuẩn của slot so với khớp xương chính, đơn vị thế giới của model; null nếu không đo được (khi đó dùng số cm theo Xbot). */
// Khung đầu đo trên lưới: đỉnh đầu thật (bách phân vị 99.5 của y) và bề ngang / tâm vùng đỉnh sọ.
// Không dựa vào vị trí khớp Head vì model tự gắn xương đặt khớp theo tỉ lệ Xbot (có thể ngang mắt).
const headCache = new WeakMap();
function headFrame(source) {
  if (headCache.has(source)) return headCache.get(source);
  let res = null;
  const head = boneWorld(source, 'Head'), v = regionVerts(source, ['Head', 'HeadTopEnd']);
  if (head && v.length >= 60) {
    const ys = []; for (let i = 1; i < v.length; i += 3) ys.push(v[i]);
    const top = pct(ys, 0.995), L = top - head.y;
    if (L > 1e-6) {
      const xs = [], zs = [];
      for (let i = 0; i < v.length; i += 3) if (v[i + 1] <= top - 0.15 * L && v[i + 1] >= top - 0.40 * L) { xs.push(v[i]); zs.push(v[i + 2]); }
      if (xs.length >= 20) {
        const x0 = pct(xs, 0.03), x1 = pct(xs, 0.97), W = x1 - x0;
        if (W > 1e-6) res = { top, W, cx: (x0 + x1) / 2, cz: pct(zs, 0.5), v };
      }
    }
  }
  headCache.set(source, res);
  return res;
}
/** Điểm chuẩn của slot so với khớp xương chính, đơn vị thế giới của model; null nếu không đo được (khi đó dùng số cm theo Xbot). */
export function measureSlot(source, slot) {
  const fit = SLOT_FIT[slot]; if (!fit || !source) return null;
  let per = slotCache.get(source); if (!per) slotCache.set(source, per = new Map());
  if (per.has(slot)) return per.get(slot);
  let res = null;
  try {
    const [bone, extra, dir, hFrac, margin, ruler] = fit;
    source.updateMatrixWorld(true);
    const J = boneWorld(source, bone);
    const ax = 'xyz'.indexOf(dir[1]), sg = dir[0] === '+' ? 1 : -1;
    if (J && ruler === 'head') {
      const H = headFrame(source);
      if (H) {
        const { top, W, cx, cz, v } = H;
        let P = null;
        if (ax === 1) P = new T.Vector3(cx, top + margin * W, cz);
        else {
          const ty = top - hFrac * W, band = 0.12 * W, slice = (ax === 0 ? 0.3 : 0.25) * W, along = [];
          for (let i = 0; i < v.length; i += 3) {
            if (Math.abs(v[i + 1] - ty) > band) continue;
            if (Math.abs(ax === 0 ? v[i + 2] - cz : v[i] - cx) > slice) continue;
            along.push(sg * (ax === 0 ? v[i] - cx : v[i + 2] - cz));
          }
          if (along.length >= 8) {
            const out = pct(along, 0.97) + margin * W;
            P = new T.Vector3(cx, ty, cz); P.setComponent(ax, (ax === 0 ? cx : cz) + sg * out);
          }
        }
        if (P) res = { bone, offset: P.sub(J), ruler: W, kind: 'head' };
      }
    } else if (J) {
      const hip = boneWorld(source, 'Hips'), neck = boneWorld(source, 'Neck'), L = hip && neck ? neck.y - hip.y : 0;
      if (L > 1e-6) {
        const pts = regionVerts(source, extra ? [bone, extra] : [bone]);
        const ty = J.y + hFrac * L, band = 0.08 * L, slice = 0.25 * L, along = [];
        for (let i = 0; i < pts.length; i += 3) {
          const x = pts[i], y = pts[i + 1], z = pts[i + 2];
          if (Math.abs(y - ty) > band) continue;
          if (Math.abs(ax === 0 ? z - J.z : x - J.x) > slice) continue;
          along.push(sg * ((ax === 0 ? x : z) - (ax === 0 ? J.x : J.z)));
        }
        if (along.length >= 8) {
          const d = new T.Vector3(0, hFrac * L, 0);
          d.setComponent(ax, sg * (pct(along, 0.97) + margin * L));
          res = { bone, offset: d, ruler: L, kind: 'torso' };
        }
      }
    }
  } catch (e) { res = null; }
  per.set(slot, res);
  return res;
}
// Tỉ lệ thước / chiều cao của Xbot (bề ngang sọ 17.15 cm, thân Hips→Neck 46.04 cm, cao 180.9 cm): phụ kiện co theo cỡ đầu / thân thật của model.
const SLOT_REF = { head: 17.15 / 180.93, torso: 46.04 / 180.93 };
const SLOT_DEFAULT = Object.fromEntries(ACCESSORY_SLOTS.filter(s => s[2]).map(s => [s[0], s]));

function attachBone(model, source, asset, a) {
  const { h, cm } = infoOf(source);
  let bone = null; model.traverse(o => { if (o.isBone && !o.userData.propBoneId && !bone && key(o.name) === a.bone) bone = o; });
  if (!bone) model.traverse(o => { if (o.isBone && !o.userData.propBoneId && !bone && key(o.name) === 'Head') bone = o; });
  if (!bone) throw Error('Không tìm thấy xương ' + a.bone);
  model.updateMatrixWorld(true); asset.updateMatrixWorld(true);
  const abox = new T.Box3().setFromObject(asset, true), size = abox.getSize(new T.Vector3()), c = abox.getCenter(new T.Vector3());
  // Phụ kiện tính bằng mét → đổi sang đơn vị model (u); quá to / quá nhỏ so với người thì ép về cỡ hợp lý như trước.
  const u = 100 * cm, D = Math.max(size.x, size.y, size.z, 1e-9), fit = D * u > .4 * h ? .4 * h / D : D * u < .01 * h ? .05 * h / D : u;
  const def = a.slot && SLOT_DEFAULT[a.slot], meas = def && def[2] === a.bone ? measureSlot(source, a.slot) : null;
  const sizeF = meas ? Math.min(1.6, Math.max(0.45, meas.ruler / h / SLOT_REF[meas.kind])) : 1;
  const kScale = fit * a.scale * sizeF;
  const spanModel = [Math.max(1e-6, size.x * kScale), Math.max(1e-6, size.y * kScale), Math.max(1e-6, size.z * kScale)];
  const meterInModel = 100 * cm;

  // Điểm chốt xoay gốc (pivot): ưu tiên đốt xương đầu tiên, kế đến a.pivot, mặc định tâm [0,0,0].
  const pivFrac = a.bones?.length ? a.bones[0].pos : (finite3(a.pivot) ? a.pivot : [0, 0, 0]);
  const pivModel = [pivFrac[0] * spanModel[0], pivFrac[1] * spanModel[1], pivFrac[2] * spanModel[2]];

  // anchor đặt tại tâm phụ kiện ở bind pose, trục trùng hệ tọa độ thế giới của model (đơn vị = model world units).
  const joint = bone.getWorldPosition(new T.Vector3());
  // RC21.14 · slot đo được trên lưới thật: điểm chuẩn = khớp + offset đo; "Dời (cm)" tính so với số mặc định của slot.
  const base = meas ? joint.clone().add(meas.offset).sub(new T.Vector3(...def[3]).multiplyScalar(cm)) : joint;
  const anchorWorld = new T.Matrix4()
    .makeTranslation(base.x + a.pos[0] * cm, base.y + a.pos[1] * cm, base.z + a.pos[2] * cm)
    .multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(...a.rot.map(d => d * Math.PI / 180), 'XYZ')));
  const anchor = new T.Group();
  anchor.name = 'Accessory:' + a.name;
  anchor.userData.accessory = a.uid;
  bone.matrixWorld.clone().invert().multiply(anchorWorld).decompose(anchor.position, anchor.quaternion, anchor.scale);
  bone.add(anchor);

  // animRoot nằm tại điểm chốt xoay (pivModel); nội dung dời ngược -pivModel để vị trí hiển thị ở trạng thái nghỉ không đổi.
  const animRoot = new T.Group();
  animRoot.name = 'AccessoryAnim:' + a.uid;
  animRoot.position.set(pivModel[0], pivModel[1], pivModel[2]);
  anchor.add(animRoot);

  const content = new T.Group();
  content.position.set(-pivModel[0], -pivModel[1], -pivModel[2]);
  animRoot.add(content);

  let propRig = null;
  if (a.bones?.length) {
    propRig = buildRiggedAsset(asset, a.bones, { span: spanModel, prefix: `AccBone:${a.uid}:` });
    if (propRig) content.add(propRig.group);
  }
  if (!propRig) {
    const cloned = cloneSkinned(asset);
    cloned.position.sub(c);
    const scaled = new T.Group();
    scaled.scale.setScalar(kScale);
    scaled.add(cloned);
    content.add(scaled);
  }

  anchor.updateMatrixWorld(true);
  anchor.traverse(o => {
    if (o.isBone && o.userData.propBoneId) o.userData.accessory = a.uid;
    if (o.isMesh) { o.userData.accessory = a.uid; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
  });

  const reg = model.userData.accessoryRigs || (model.userData.accessoryRigs = new Map());
  reg.set(a.uid, {
    uid: a.uid,
    name: a.name,
    parentBone: a.bone,
    amsParent: MIXAMO_TO_AMS[a.bone] || 'head',
    anchor,
    animRoot,
    pivModel,
    meterInModel,
    spanMeters: spanModel.map(v => v / meterInModel),
    propRig,
    bonesSpec: a.bones || [],
  });
}

const DEG = Math.PI / 180;

/** Cập nhật chuyển động keyframe (dời m, xoay °, tỉ lệ, và từng đốt xương) cho mọi phụ kiện của rig trong O(1). */
export function poseCharacterAccessories(rig, accStates) {
  const map = rig?.model?.userData?.accessoryRigs;
  if (!map || !map.size) return;
  for (const [uid, entry] of map) {
    const st = accStates?.[uid];
    const p = entry.pivModel, m = entry.meterInModel;
    const dx = st?.pos?.[0] || 0, dy = st?.pos?.[1] || 0, dz = st?.pos?.[2] || 0;
    const rx = st?.rot?.[0] || 0, ry = st?.rot?.[1] || 0, rz = st?.rot?.[2] || 0;
    const sx = st?.scale?.[0] ?? 1, sy = st?.scale?.[1] ?? 1, sz = st?.scale?.[2] ?? 1;
    entry.animRoot.position.set(p[0] + dx * m, p[1] + dy * m, p[2] + dz * m);
    entry.animRoot.rotation.set(rx * DEG, ry * DEG, rz * DEG, 'XYZ');
    entry.animRoot.scale.set(sx, sy, sz);
    if (entry.propRig) poseRiggedAsset(entry.propRig, st?.bones || null);
  }
}

/** Gắn phụ kiện vào model (bản clone, còn ở bind pose). assets: Map assetId → scene đã nạp. Trả về danh sách lỗi. */
export function attachAccessories(model, source, spec, assets) {
  const problems = [];
  for (const a of accessoryList(spec)) {
    if (a.hidden) continue;
    let asset = assets.get(a.assetId);
    if (!asset && a.assetId.startsWith('builtin:')) {
      asset = buildBuiltinAccessoryScene(a.assetId);
      if (asset) assets.set(a.assetId, asset);
    }
    if (!asset) { problems.push(a.name + ': chưa nạp'); continue; }
    try { (a.mode === 'bone' ? attachBone : attachSkin)(model, source, asset, a); }
    catch (e) { problems.push(a.name + ': ' + e.message); }
  }
  model.traverse(o => { if (o.isMesh && o.userData.accessory) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  return problems;
}
