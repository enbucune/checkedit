// Chuyển bộ tư thế Topview (CC BY 4.0) sang góc khớp ams, ghi ra docs/topview-poses.js.
// Chạy: node scripts/topview-poses.mjs <thư mục builtin-assets của topview-3d-builder>
//
// File tư thế Topview lưu mỗi xương mixamorig là độ xoay THẾ GIỚI D = W_posed · W_rest⁻¹ so với tư thế T của Mixamo.
// Đặt D lên X Bot (cũng là tư thế T Mixamo) ra hướng thế giới từng xương, rồi đi ngược phép của retarget.js:
// hướng ams = W_xương · M⁻¹ (M = hướng xương ở tư thế nghỉ ams), góc khớp = (hướng cha)⁻¹ · hướng con, Euler XYZ.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRig, boneKey } from '../docs/3d/retarget.js';
import { RIG, Q, fk, HAND_PRESETS } from '../docs/core.js';
import { LABELS } from './topview-pose-labels.mjs';

const dir = process.argv[2];
if (!dir) { console.error('Cần đường dẫn tới builtin-assets'); process.exit(1); }
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const entries = manifest.assets.filter(a => a.kind === 'pose');

const load = async () => {
  const b = fs.readFileSync(new URL('../docs/3d/Xbot.glb', import.meta.url));
  const g = await new Promise((res, rej) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', res, rej));
  return g.scene;
};
const wq = o => o.getWorldQuaternion(new THREE.Quaternion());
const arr = q => [q.x, q.y, q.z, q.w];
const R = 180 / Math.PI;

// Rig để lấy M (hướng nghỉ ams của từng xương) giống hệt app.
const rig = createRig(await load(), { amsRig: RIG, nativeXbot: true, matchProportions: true });
const M = new Map(rig.mapped.map(m => [m.key, { ams: m.ams, M: m.M.clone() }]));

// Bản X Bot thứ hai, giữ tư thế T gốc, để đặt D lên.
const scene = await load();
scene.updateMatrixWorld(true);
const bones = [], byKey = {};
scene.traverse(o => { if (o.isBone) { bones.push(o); byKey[boneKey(o.name)] ??= o; } });
const restLocal = new Map(bones.map(b => [b, b.quaternion.clone()]));
const restWorld = new Map(bones.map(b => [b, wq(b)]));

function posed(D) {
  scene.quaternion.identity();
  for (const b of bones) b.quaternion.copy(restLocal.get(b));
  scene.updateMatrixWorld(true);
  const visit = o => {
    if (o.isBone) {
      const d = D[boneKey(o.name)];
      if (d) {
        const want = new THREE.Quaternion(...d).multiply(restWorld.get(o));
        o.quaternion.copy(wq(o.parent).invert().multiply(want));
        o.updateMatrixWorld(true);
      }
    }
    for (const c of o.children) visit(c);
  };
  visit(scene);
  scene.updateMatrixWorld(true);
}

const PARENT = Object.fromEntries(RIG.map(([n, p]) => [n, p]));
const round = v => Math.round(v * 10) / 10 || 0;
// Euler XYZ có hai nghiệm (x, y, z) và (x±180, 180−y, z±180): lấy nghiệm có góc nhỏ hơn để nội suy từ tư thế khác không lộn vòng.
const wrap = v => v > 180 ? v - 360 : v <= -180 ? v + 360 : v;
const euler = q => {
  const a = Q.toEuler(q).map(v => v * R), b = [wrap(a[0] + 180), wrap(180 - a[1]), wrap(a[2] + 180)];
  const size = e => Math.abs(e[0]) + Math.abs(e[1]) + Math.abs(e[2]);
  return (size(b) < size(a) - 1e-6 ? b : a).map(round);
};
const angle = (a, b) => { const d = Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])); return 2 * Math.acos(d) * R; };

// Độ gập trung bình của ngón trỏ → út, so với tư thế T (độ), để chọn kiểu bàn tay gần nhất.
function handCurl(S) {
  let sum = 0, n = 0;
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (let i = 1; i <= 3; i++) {
    const b = byKey[`${S}Hand${f}${i}`]; if (!b) continue;
    const now = wq(b.parent).invert().multiply(wq(b)), rest = restWorld.get(b.parent).clone().invert().multiply(restWorld.get(b));
    sum += angle(arr(now), arr(rest)); n++;
  }
  return n ? sum / n : 0;
}
const presetCurl = Object.fromEntries(['open', 'relaxed', 'fist'].map(k => {
  const p = HAND_PRESETS[k].pose; let s = 0; for (let f = 1; f < 5; f++) for (let i = 0; i < 3; i++) s += p[f][i];
  return [k, s / 12];
}));
const nearestHand = c => Object.entries(presetCurl).sort((a, b) => Math.abs(a[1] - c) - Math.abs(b[1] - c))[0][0];

// Đoạn xương dùng để đo độ khớp: hướng (đã bỏ vị trí) của các chi chính.
const SEGS = [['L_shoulder', 'L_elbow', 'LeftArm', 'LeftForeArm'], ['L_elbow', 'L_wrist', 'LeftForeArm', 'LeftHand'],
  ['R_shoulder', 'R_elbow', 'RightArm', 'RightForeArm'], ['R_elbow', 'R_wrist', 'RightForeArm', 'RightHand'],
  ['L_hip', 'L_knee', 'LeftUpLeg', 'LeftLeg'], ['L_knee', 'L_ankle', 'LeftLeg', 'LeftFoot'],
  ['R_hip', 'R_knee', 'RightUpLeg', 'RightLeg'], ['R_knee', 'R_ankle', 'RightLeg', 'RightFoot'],
  ['chest', 'neck', 'Spine1', 'Neck'], ['neck', 'head', 'Neck', 'Head']];
const wp = o => o.getWorldPosition(new THREE.Vector3());
const dirAngle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.clone().normalize().dot(b.clone().normalize())))) * R;

const out = [], report = [];
for (const e of entries) {
  const src = JSON.parse(fs.readFileSync(path.join(dir, e.file), 'utf8'));
  const D = Object.fromEntries(Object.entries(src.bones).map(([k, q]) => [boneKey(k), q]));
  posed(D);
  const W = {};
  for (const [key, m] of M) { const b = byKey[key]; if (b) W[m.ams] = arr(wq(b).multiply(m.M.clone().invert())); }
  // ams không có đốt Spine2: dồn độ cong của nó vào ngực sao cho hướng ngực → cổ trùng X Bot.
  {
    const off = RIG.find(r => r[0] === 'neck')[2], now = Q.rot(W.chest, off);
    const want = wp(byKey.Neck).sub(wp(byKey.Spine1)).normalize().toArray(), l = Math.hypot(...now);
    W.chest = Q.mul(Q.fromUnit(now.map(v => v / l), want), W.chest);
  }
  // Bỏ hướng quay của clip gốc: hông nhìn về +Z (nằm ngửa: đầu về −Z, nằm sấp: đầu về +Z, như tư thế "Nằm ngửa" có sẵn).
  {
    const f = Q.rot(W.hips, [0, 0, 1]), u = Q.rot(W.hips, [0, 1, 0]);
    const h = f[1] > .7 ? Math.atan2(-u[0], -u[2]) : f[1] < -.7 ? Math.atan2(u[0], u[2]) : Math.atan2(f[0], f[2]);
    const turn = [0, Math.sin(-h / 2), 0, Math.cos(-h / 2)];
    for (const j in W) W[j] = Q.mul(turn, W[j]);
    scene.quaternion.premultiply(new THREE.Quaternion(...turn)); scene.updateMatrixWorld(true);   // để phép đo bên dưới cùng hệ
  }
  // Gối và khuỷu là bản lề: xoay đùi / bắp tay quanh trục của chính nó (hình dáng không đổi) để cẳng chân / cẳng tay
  // nằm trong mặt phẳng gập của khớp. Gối gập về sau (−Z), khuỷu gập về trước (+Z). Chi gần thẳng giữ nguyên.
  const hinge = (up, mid, from, back) => {
    const d = Q.rot(Q.inv(W[up]), Q.rot(W[from], [0, -1, 0])), bend = Math.atan2(Math.hypot(d[0], d[2]), -d[1]) * R;
    const phi = (back ? Math.atan2(d[0], -d[2]) : Math.atan2(-d[0], d[2])) * Math.max(0, Math.min(1, (bend - 5) / 15));
    const T = [0, Math.sin(-phi / 2), 0, Math.cos(-phi / 2)];
    W[up] = Q.mul(W[up], T);
    W[mid] = Q.mul(W[up], Q.fromUnit([0, -1, 0], Q.rot(Q.inv(T), d)));
  };
  for (const s of ['L', 'R']) { hinge(s + '_hip', s + '_knee', s + '_knee', true); hinge(s + '_shoulder', s + '_elbow', s + '_forearm', false); }
  const joints = {};
  const put = (j, q) => { const v = euler(q); if (v.some(x => x)) joints[j] = v; };
  for (const [n] of RIG) {
    if (/_finger|_toe/.test(n) && n !== 'L_toe2_0' && n !== 'R_toe2_0') continue;
    if (!W[n]) continue;
    const par = PARENT[n];
    put(n, par ? Q.mul(Q.inv(W[par]), W[n]) : W[n]);
  }
  // Ngón chân: đốt gốc cả năm ngón đi theo ToeBase (X Bot chỉ có một xương ngón chân).
  for (const s of ['L', 'R']) { const t = joints[s + '_toe2_0']; if (t) for (const f of [0, 1, 3, 4]) joints[`${s}_toe${f}_0`] = [...t]; }
  const hands = { L: nearestHand(handCurl('Left')), R: nearestHand(handCurl('Right')) };

  // Đo lại: fk ams với góc vừa tính so với X Bot đã đặt D.
  const rot = {}; for (const j in joints) rot[j] = joints[j];
  const w = fk({ pos: [0, 0, 0], yaw: 0, rot });
  let worst = 0, worstSeg = '';
  for (const [a, b, A, B] of SEGS) {
    const va = new THREE.Vector3(...w.pos[b]).sub(new THREE.Vector3(...w.pos[a]));
    const vb = wp(byKey[B]).sub(wp(byKey[A]));
    const d = dirAngle(va, vb); if (d > worst) { worst = d; worstSeg = a + '→' + b; }
  }
  // và hướng đầy đủ (gồm xoắn) của mọi xương được map, trừ ngực (đã dồn Spine2) và đùi, gối, bắp tay (đã xoay bản lề, chỉ giữ hướng đoạn xương): fk · M phải trùng X Bot.
  for (const [key, m] of M) {
    if (/^(chest|[LR]_(hip|knee|shoulder))$/.test(m.ams) || !w.q[m.ams] || !byKey[key]) continue;
    const d = angle(arr(new THREE.Quaternion(...w.q[m.ams]).multiply(m.M)), arr(wq(byKey[key])));
    if (d > worst) { worst = d; worstSeg = m.ams + ' (hướng)'; }
  }
  const id = e.id.replace(/^a3d_pose_/, '');
  const label = LABELS[id];
  if (!label) throw Error('Thiếu tên tiếng Việt cho ' + id);
  report.push([id, worst, worstSeg]);
  out.push({ id, label, cat: e.category, joints, hands });
}

report.sort((a, b) => b[1] - a[1]);
console.log('Lệch lớn nhất (độ):'); for (const r of report.slice(0, 8)) console.log(r[1].toFixed(2).padStart(7), r[0], r[2]);
console.log('Trung bình', (report.reduce((s, r) => s + r[1], 0) / report.length).toFixed(3), '· số tư thế', out.length);

const CAT = { stand: 'Đứng', sit: 'Ngồi', lie: 'Nằm', move: 'Di chuyển', action: 'Hành động' };
const order = Object.keys(CAT);
out.sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat) || a.label.localeCompare(b.label, 'vi'));
const body = out.map(p => ` 'tv:${p.id}':{label:${JSON.stringify(p.label)},cat:${JSON.stringify(p.cat)},joints:${JSON.stringify(p.joints)},hands:${JSON.stringify(p.hands)}}`).join(',\n');
const file = `// Sinh tự động bởi scripts/topview-poses.mjs, không sửa tay.
// ${out.length} tư thế từ "Scene3D built-in assets © Topview, CC BY 4.0" (https://creativecommons.org/licenses/by/4.0/),
// nguồn https://github.com/topviewai/topview-3d-builder · Đã chỉnh sửa: đổi từ xoay xương Mixamo sang góc khớp ams,
// bỏ dịch chuyển hông (app tự đặt chân xuống sàn), bàn tay quy về kiểu gần nhất, đặt tên tiếng Việt.
export const TOPVIEW_CREDIT='Tư thế Topview · Scene3D built-in assets © Topview, CC BY 4.0 (đã chỉnh sửa)';
export const TOPVIEW_CATS=Object.freeze(${JSON.stringify(CAT)});
export const TOPVIEW_POSES=Object.freeze({
${body}
});
`;
fs.writeFileSync(new URL('../docs/topview-poses.js', import.meta.url), file);
console.log('Đã ghi docs/topview-poses.js', (file.length / 1024).toFixed(1), 'KB');
