// Chuyển các clip có sẵn trong Xbot.glb (three.js) thành động tác cho thư viện AI Motion Studio.
// Cách làm: phát clip trên khung Mixamo, lấy hướng thế giới từng xương, đổi ngược về khớp ams
// (qAms = qXương × M⁻¹, M là hướng nghỉ đã căn trong retarget.js), rồi ra góc Euler XYZ cục bộ.
// Chạy: node scripts/xbot-to-ams.mjs <đường-dẫn-ams-core.js> <file-ra.json>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRig, boneKey } from '../src/retarget.js';

const [corePath, outPath] = process.argv.slice(2);
if (!corePath || !outPath) { console.error('Cách dùng: node scripts/xbot-to-ams.mjs <ams core.js> <out.json>'); process.exit(2); }
const core = await import(pathToFileURL(path.resolve(corePath)).href);
const { RIG, fk, BODY_JOINTS } = core;

const FPS = 30;
const NAMES = {
  idle: 'Xbot · Đứng thở', walk: 'Xbot · Đi bộ', run: 'Xbot · Chạy', agree: 'Xbot · Gật đầu',
  headShake: 'Xbot · Lắc đầu', sad_pose: 'Xbot · Buồn bã', sneak_pose: 'Xbot · Rón rén',
};

const buf = fs.readFileSync(new URL('../public/models/Xbot.glb', import.meta.url));
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej));

const rig = createRig(gltf.scene);
rig.wrap.scale.setScalar(rig.scale);
const parentOf = Object.fromEntries(RIG.map(([n, p]) => [n, p]));
const mappedByAms = new Map(rig.mapped.map(m => [m.ams, m]));
const Minv = new Map(rig.mapped.map(m => [m.ams, m.M.clone().invert()]));
const mixer = new THREE.AnimationMixer(gltf.scene);
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _e = new THREE.Euler();
const deg = r => r * 180 / Math.PI;

function resetRest() { for (const [b, r] of rig.rest) { b.quaternion.copy(r.q); b.position.copy(r.p); } }

// Một mẫu: góc cục bộ (độ) cho mọi khớp ams + vị trí khớp hông ams.
function samplePose() {
  rig.wrap.updateMatrixWorld(true);
  const W = {};   // hướng thế giới của khớp ams
  for (const [n] of RIG) {
    const m = mappedByAms.get(n);
    if (m) W[n] = m.bone.getWorldQuaternion(new THREE.Quaternion()).multiply(Minv.get(n));
  }
  // khuỷu = phần gập (swing), cẳng tay = phần xoắn quanh trục xương (Y)
  const rot = {};
  const localOf = (n, q) => {
    const par = parentOf[n];
    const pq = par ? (W[par] || new THREE.Quaternion()) : new THREE.Quaternion();
    return pq.clone().invert().multiply(q);
  };
  for (const [n] of RIG) {
    if (/_elbow$/.test(n)) continue;
    if (/_forearm$/.test(n)) {
      const s = n[0], fq = W[n]; if (!fq) continue;
      const rel = localOf(s + '_elbow', fq);            // so với vai (cha của khuỷu)
      const twist = new THREE.Quaternion(0, rel.y, 0, rel.w).normalize();
      const swing = rel.clone().multiply(twist.clone().invert());
      W[s + '_elbow'] = (W[s + '_shoulder'] || new THREE.Quaternion()).clone().multiply(swing);
      rot[s + '_elbow'] = swing; rot[n] = twist;
      continue;
    }
    if (W[n]) rot[n] = localOf(n, W[n]);
  }
  // các ngón chân khác theo ngón giữa
  for (const s of ['L', 'R']) if (rot[s + '_toe2_0']) for (let f = 0; f < 5; f++) rot[`${s}_toe${f}_0`] = rot[s + '_toe2_0'];
  // ngón tay: góc gập quanh trục đã tính trong retarget.js
  const fingers = {};
  for (const f of rig.fingers) {
    const rest = rig.rest.get(f.bone).q;
    const rel = rest.clone().invert().multiply(f.bone.quaternion);
    const ang = 2 * Math.atan2(rel.x * f.axis.x + rel.y * f.axis.y + rel.z * f.axis.z, rel.w);
    fingers[f.ams] = deg(ang);
  }
  const out = {};
  for (const [n, q] of Object.entries(rot)) { _e.setFromQuaternion(q, 'XYZ'); out[n] = [deg(_e.x), deg(_e.y), deg(_e.z)]; }
  for (const [n, a] of Object.entries(fingers)) out[n] = [a, 0, 0];
  // khớp hông ams: Hips Mixamo − lift − (hướng hông × hipsOffset)
  const hipsW = rig.bones.Hips.getWorldPosition(new THREE.Vector3()).sub(new THREE.Vector3(0, rig.lift, 0))
    .sub(rig.hipsOffset.clone().applyQuaternion(W.hips || new THREE.Quaternion()));
  return { rot: out, hips: hipsW.toArray() };
}

// Bỏ các key có thể nội suy tuyến tính (sai số < tol độ) để clip gọn.
function reduce(keys, tol) {
  if (keys.length <= 2) return keys;
  const out = [keys[0]];
  let a = 0;
  for (let i = 2; i < keys.length; i++) {
    const [t0, v0] = keys[a], [t1, v1] = keys[i];
    let ok = true;
    for (let j = a + 1; j < i; j++) {
      const [tj, vj] = keys[j], lin = v0 + (v1 - v0) * (tj - t0) / (t1 - t0);
      if (Math.abs(lin - vj) > tol) { ok = false; break; }
    }
    if (!ok) { out.push(keys[i - 1]); a = i - 1; }
  }
  out.push(keys[keys.length - 1]);
  return out;
}

const motions = {}, poses = {};
for (const clip of gltf.animations) {
  const label = NAMES[clip.name]; if (!label) continue;
  mixer.stopAllAction();
  // chỉ lấy góc xương và vị trí Hips; bỏ các track khác (vd. scale của Armature) để không đổi tỉ lệ model
  const bodyClip = new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter(t => /^mixamorig/i.test(t.name) && (t.name.endsWith('.quaternion') || /Hips\.position$/.test(t.name))));
  // Vị trí Hips trong clip có thể khác đơn vị với tư thế nghỉ (Xbot: cm so với m) → quy về cùng đơn vị.
  for (const t of bodyClip.tracks) if (/Hips\.position$/.test(t.name)) {
    const restLen = rig.rest.get(rig.bones.Hips).p.length(), v = t.values, clipLen = Math.hypot(v[0], v[1], v[2]);
    const k = Math.pow(10, Math.round(Math.log10(restLen / clipLen)));
    if (k !== 1) { t.values = t.values.map(x => x * k); }
  }
  const act = mixer.clipAction(bodyClip); act.reset().play();
  const n = Math.max(2, Math.round(clip.duration * FPS) + 1);
  const frames = [];
  for (let i = 0; i < n; i++) {
    const t = Math.min(clip.duration, i / FPS);
    resetRest(); mixer.setTime(t);
    // clip ghi đè vị trí Hips theo đơn vị gốc; các xương khác giữ vị trí nghỉ đã căn
    frames.push({ t, ...samplePose() });
  }
  act.stop();

  // Ước lượng quãng tiến cho clip đi/chạy tại chỗ: chân đang chạm đất trượt lùi với tốc độ bằng tốc độ đi.
  const ank = frames.map(fr => {
    const w = fk({ pos: [fr.hips[0], fr.hips[1] - .94, fr.hips[2]], yaw: 0, rot: fr.rot });
    return { L: w.pos.L_ankle, R: w.pos.R_ankle };
  });
  const minY = Math.min(...ank.flatMap(a => [a.L[1], a.R[1]]));
  const speeds = [];
  for (let i = 1; i < frames.length; i++) for (const s of ['L', 'R']) {
    const a = ank[i][s], b = ank[i - 1][s];
    if (a[1] < minY + .025 && b[1] < minY + .025) speeds.push(-(a[2] - b[2]) * FPS);
  }
  speeds.sort((x, y) => x - y);
  let v = speeds.length ? speeds[Math.floor(speeds.length / 2)] : 0;
  if (!/walk|run/.test(clip.name) || v < .2) v = 0;

  const ch = {};
  const t0 = frames[0];
  const tr = (t) => +t.toFixed(4);
  // góc khớp
  const joints = new Set(frames.flatMap(f => Object.keys(f.rot)));
  for (const j of joints) for (let ax = 0; ax < 3; ax++) {
    let prev = null;
    const keys = frames.map(f => {
      let val = f.rot[j]?.[ax] ?? 0;
      if (prev != null) val += Math.round((prev - val) / 360) * 360;   // giữ góc liên tục, tránh lật ±360
      prev = val;
      return [tr(f.t), +val.toFixed(2)];
    });
    const body = BODY_JOINTS.includes(j);
    if (!body && keys.every(k => Math.abs(k[1]) < .5)) continue;
    ch[`${j}.${'xyz'[ax]}`] = reduce(keys, .4).map(k => [k[0], +k[1].toFixed(1), 'linear']);
  }
  // gốc: lên/xuống, tiến, ngang (so với đầu clip)
  const up = frames.map(f => [tr(f.t), +(f.hips[1] - t0.hips[1]).toFixed(4)]);
  const fwd = frames.map(f => [tr(f.t), +(f.hips[2] - t0.hips[2] + v * f.t).toFixed(4)]);
  const side = frames.map(f => [tr(f.t), +(f.hips[0] - t0.hips[0]).toFixed(4)]);
  ch['$root.up'] = reduce(up, .004).map(k => [...k, 'linear']);
  ch['$root.fwd'] = reduce(fwd, .004).map(k => [...k, 'linear']);
  ch['$root.side'] = reduce(side, .004).map(k => [...k, 'linear']);
  // chạm đất: cổ chân sát sàn và gần như đứng yên (sau khi cộng quãng tiến)
  for (const s of ['L', 'R']) {
    const keys = []; let last = null;
    for (let i = 0; i < frames.length; i++) {
      const a = ank[i][s], b = ank[Math.max(0, i - 1)][s];
      const vel = i ? Math.hypot(a[0] - b[0], (a[2] - b[2]) + v / FPS) * FPS : 0;
      const on = a[1] < minY + .03 && vel < .35 ? 1 : 0;
      if (on !== last) { keys.push([tr(frames[i].t), on]); last = on; }
    }
    ch[`${s}_foot.contact`] = keys;
  }
  if (/_pose$/.test(clip.name)) {
    // clip tư thế (2 frame): lấy frame cuối làm tư thế tĩnh cho mục Tư thế của ams
    const last = frames.at(-1).rot, joints = {};
    for (const [j, v] of Object.entries(last)) if (v.some(x => Math.abs(x) > .05)) joints[j] = v.map(x => +x.toFixed(2));
    poses[label] = { label, joints, source: 'Xbot.glb · ' + clip.name };
    console.log(`${label.padEnd(20)} tư thế · ${Object.keys(joints).length} khớp`);
    continue;
  }
  motions[label] = { label, duration: +clip.duration.toFixed(4), channels: ch, source: 'Xbot.glb · ' + clip.name };
  const nKeys = Object.values(ch).reduce((a, k) => a + k.length, 0);
  console.log(`${label.padEnd(20)} ${clip.duration.toFixed(2)}s · ${Object.keys(ch).length} kênh · ${nKeys} key · tiến ${v.toFixed(2)} m/s`);
}

const lib = { type: 'ams-my-library', version: 1, poses, motions };
fs.writeFileSync(outPath, JSON.stringify(lib));
console.log('→', outPath, (fs.statSync(outPath).size / 1024).toFixed(0) + ' KB');
void boneKey; void _q; void _p;
