// Chuyển chuyển động của khung xương ams (71 khớp) sang nhân vật Mixamo (glb/fbx).
// Cách làm: ams cho hướng thế giới của từng khớp (fk). Ở tư thế nghỉ ams, mọi khớp có hướng = đơn vị
// (đứng thẳng, tay buông, lòng bàn tay quay ra sau, nhìn +Z). Ta đưa xương Mixamo về đúng tư thế nghỉ đó
// một lần (M), rồi mỗi frame: hướng thế giới xương = hướng ams × M. Sau đó IK hai đoạn cho chân/tay
// để cổ chân, cổ tay rơi đúng toạ độ ams (giữ khoá chân và điểm chạm của đòn đánh).
import * as THREE from 'three';

const V3 = THREE.Vector3, QT = THREE.Quaternion;
const AMS_LEG = 0.88;      // hông → cổ chân trong ams
const AMS_ANKLE = 0.08675877;    // cổ chân Xbot chuẩn RC20+ cách sàn khi đứng
const geomBoundsCache = new WeakMap();

function stretchAlong(dir, f) {
  const d = dir.clone().normalize(), k = f - 1;
  return new THREE.Matrix4().set(
    1 + k * d.x * d.x, k * d.x * d.y, k * d.x * d.z, 0,
    k * d.y * d.x, 1 + k * d.y * d.y, k * d.y * d.z, 0,
    k * d.z * d.x, k * d.z * d.y, 1 + k * d.z * d.z, 0,
    0, 0, 0, 1
  );
}
function stretchSegments(model, stretch) {
  if (!stretch.size) return;
  model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const sk = o.skeleton;
    sk.boneInverses = sk.boneInverses.map((m, i) => {
      const s = stretch.get(sk.bones[i]);
      return s ? s.clone().multiply(m) : m.clone();
    });
  });
}

export const boneKey = n => n.replace(/^.*?mixamorig\d*[:_]?/i, '').replace(/[^A-Za-z0-9]/g, '');
const qa = a => new QT(a[0], a[1], a[2], a[3]).normalize();
const valid3 = a => Array.isArray(a) && a.length >= 3 && a.slice(0, 3).every(Number.isFinite);
const valid4 = a => Array.isArray(a) && a.length >= 4 && a.slice(0, 4).every(Number.isFinite) && Math.hypot(...a.slice(0, 4)) > 1e-8;
const va = a => new V3(a[0], a[1], a[2]);

function worldQ(o) { return o.getWorldQuaternion(new QT()); }
function worldP(o) { return o.getWorldPosition(new V3()); }
function setWorldQ(bone, W) {
  const pw = worldQ(bone.parent).invert();
  bone.quaternion.copy(pw.multiply(W));
  bone.updateMatrix();
  bone.updateWorldMatrix(false, false);
}
// Xoay sao cho cặp (p, s) trùng cặp (P, S). p, P là trục chính; s, S chỉ định hướng xoắn.
function frameRotation(p, s, P, S) {
  const basis = (a, b) => {
    const x = a.clone().normalize();
    const z = new V3().crossVectors(x, b).normalize();
    const y = new V3().crossVectors(z, x);
    return new THREE.Matrix4().makeBasis(x, y, z);
  };
  const m = basis(P, S).multiply(basis(p, s).transpose());
  return new QT().setFromRotationMatrix(m);
}
const ortho = (v, axis) => v.clone().addScaledVector(axis, -v.dot(axis) / axis.lengthSq()).normalize();

/**
 * Chuẩn bị một nhân vật Mixamo để nhận chuyển động ams.
 * @param {THREE.Object3D} model  scene của glb/fbx (chưa scale, chưa xoay)
 * @param {object} opts  amsRig: mảng RIG của core.js ams ([tên, cha, offset]);
 *   matchProportions (mặc định true): dời từng khớp Mixamo về đúng vị trí khớp ams ở tư thế nghỉ,
 *   để đầu, vai, khuỷu, cổ tay, háng, gối, cổ chân trùng khớp ams (lưới sẽ co giãn theo).
 */
const NEED_BONES = ['Hips', 'Spine', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
/** Danh sách xương Mixamo bắt buộc mà model còn thiếu (rỗng = dùng được). Có kiểm tra cả lưới có skin. */
export function missingMixamoBones(model) {
  const have = new Set(); let skinned = false;
  model.traverse(o => { if (o.isBone) have.add(boneKey(o.name)); if (o.isSkinnedMesh) skinned = true; });
  const missing = NEED_BONES.filter(k => !have.has(k));
  if (!skinned) missing.unshift('lưới có skin (SkinnedMesh)');
  return missing;
}

export function createRig(model, opts = {}) {
  const wrap = new THREE.Group();
  wrap.add(model);
  const bones = {};
  let skinned = null;
  model.traverse(o => {
    if (o.isBone) { const k = boneKey(o.name); if (!bones[k]) bones[k] = o; }
    if (o.isSkinnedMesh) { skinned ??= o; o.frustumCulled = false; }
  });
  const missing = NEED_BONES.filter(k => !bones[k]);
  if (missing.length) throw new Error('Không phải khung xương Mixamo, thiếu: ' + missing.join(', '));
  // Về đúng bind pose thông qua ma trận nghịch đảo bind (bảo toàn đúng scale 0.01 của Armature Xbot).
  wrap.updateMatrixWorld(true);
  const bindMatrices = new Map();
  model.traverse(o => {
    if (o.isSkinnedMesh) o.skeleton.bones.forEach((b, i) => {
      if (!bindMatrices.has(b)) bindMatrices.set(b, o.skeleton.boneInverses[i].clone().invert());
    });
  });
  const restoreBind = o => {
    const bw = bindMatrices.get(o);
    if (bw) {
      o.parent?.updateWorldMatrix(true, false);
      const local = o.parent ? o.parent.matrixWorld.clone().invert().multiply(bw) : bw.clone();
      local.decompose(o.position, o.quaternion, o.scale);
      o.updateMatrix();
      o.updateMatrixWorld(true);
    }
    for (const ch of o.children) restoreBind(ch);
  };
  if (bindMatrices.size) restoreBind(model);
  else model.traverse(o => { if (o.isSkinnedMesh) o.skeleton.pose(); });
  wrap.updateMatrixWorld(true);

  const B = k => bones[k];
  const chest = B('Spine1') ? 'Spine1' : 'Spine';
  const sides = [['L', 'Left'], ['R', 'Right']];
  const map = [['hips', 'Hips'], ['spine', 'Spine'], ...(chest !== 'Spine' ? [['chest', chest]] : []), ['neck', 'Neck'], ['head', 'Head']];
  for (const [s, S] of sides) {
    if (B(S + 'Shoulder')) map.push([s + '_clavicle', S + 'Shoulder']);
    map.push([s + '_shoulder', S + 'Arm'], [s + '_forearm', S + 'ForeArm'], [s + '_wrist', S + 'Hand'],
      [s + '_hip', S + 'UpLeg'], [s + '_knee', S + 'Leg'], [s + '_ankle', S + 'Foot']);
    if (B(S + 'ToeBase')) map.push([s + '_toe2_0', S + 'ToeBase']);
  }

  // ---- Đo ở bind pose ----
  const bindWorld = new Map();
  for (const [, k] of map) bindWorld.set(k, worldQ(B(k)));
  const handTip = S => B(S + 'HandMiddle1') || B(S + 'HandIndex1');
  // Hướng lòng bàn tay ở bind: T-pose / A-pose của Mixamo có lòng bàn tay úp xuống (-Y).
  const palmLocal = {}, fwdLocal = {}, upLocal = {};
  for (const [, S] of sides) {
    for (const k of [S + 'Arm', S + 'ForeArm', S + 'Hand']) {
      const b = B(k), child = k.endsWith('Hand') ? handTip(S) : B(k.endsWith('Arm') && !k.endsWith('ForeArm') ? S + 'ForeArm' : S + 'Hand');
      const dir = child ? worldP(child).sub(worldP(b)) : new V3(S === 'Left' ? 1 : -1, 0, 0);
      const palm = ortho(new V3(0, -1, 0), dir.normalize());
      palmLocal[k] = palm.applyQuaternion(worldQ(b).invert());
    }
    for (const k of [S + 'UpLeg', S + 'Leg']) fwdLocal[k] = new V3(0, 0, 1).applyQuaternion(worldQ(B(k)).invert());
    // Bắp tay: giữ trục gập khuỷu tự nhiên (hướng lên ở T-pose → hướng ra ngoài khi tay buông).
    { const b = B(S + 'Arm'), dir = worldP(B(S + 'ForeArm')).sub(worldP(b)).normalize();
      upLocal[S + 'Arm'] = ortho(new V3(0, 1, 0), dir).applyQuaternion(worldQ(b).invert()); }
  }

  // ---- Đưa về tư thế nghỉ của ams ----
  const DOWN = new V3(0, -1, 0), BACK = new V3(0, 0, -1), FWD = new V3(0, 0, 1);
  const alignTo = (k, childBone, sLocal, P, S) => {
    const b = B(k); if (!b || !childBone) return;
    const W = worldQ(b), p = worldP(childBone).sub(worldP(b)), s = sLocal.clone().applyQuaternion(W);
    setWorldQ(b, frameRotation(p, s, P, S).multiply(W));
  };
  for (const [, S] of sides) {
    // bắp tay không xoắn (trục khuỷu = trục X của ams); cẳng tay và bàn tay mang phần úp lòng bàn tay ra sau
    alignTo(S + 'Arm', B(S + 'ForeArm'), upLocal[S + 'Arm'], DOWN, new V3(S === 'Left' ? 1 : -1, 0, 0));
    alignTo(S + 'ForeArm', B(S + 'Hand'), palmLocal[S + 'ForeArm'], DOWN, BACK);
    alignTo(S + 'Hand', handTip(S), palmLocal[S + 'Hand'], DOWN, BACK);
    alignTo(S + 'UpLeg', B(S + 'Leg'), fwdLocal[S + 'UpLeg'], DOWN, FWD);
    alignTo(S + 'Leg', B(S + 'Foot'), fwdLocal[S + 'Leg'], DOWN, FWD);
    setWorldQ(B(S + 'Foot'), bindWorld.get(S + 'Foot'));            // bàn chân giữ phẳng như bind
    if (B(S + 'ToeBase')) setWorldQ(B(S + 'ToeBase'), bindWorld.get(S + 'ToeBase'));
  }
  wrap.updateMatrixWorld(true);

  // ---- Lưu tư thế nghỉ đã căn ----
  const allBones = [];
  model.traverse(o => { if (o.isBone) allBones.push(o); });
  const rest = new Map(allBones.map(b => [b, { q: b.quaternion.clone(), p: b.position.clone() }]));
  const order = b => { let d = 0; for (let o = b; o; o = o.parent) d++; return d; };
  const mapped = map.map(([ams, k]) => ({ ams, bone: B(k), key: k, M: worldQ(B(k)) }))
    .sort((a, b) => order(a.bone) - order(b.bone));

  // Ngón tay: gập quanh trục vuông góc với ngón, hướng về lòng bàn tay (ở tư thế nghỉ lòng tay nhìn -Z).
  // Ngón cái: gập chéo qua lòng bàn tay (hướng về đốt giữa ngón trỏ/giữa), và đốt gốc có thêm động tác
  // "áp" (opposition) xoay quanh trục dọc bàn tay về phía lòng tay — dùng giá trị Z của finger0 trong ams.
  const fingers = [];
  const FN = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
  for (const [s, S] of sides) FN.forEach((name, f) => {
    const thumb = name === 'Thumb';
    const palmTarget = (() => {
      const a = B(`${S}HandIndex2`) || B(`${S}HandIndex1`), m = B(`${S}HandMiddle2`) || B(`${S}HandMiddle1`);
      if (!a || !m) return null;
      const handLen = worldP(a).distanceTo(worldP(B(S + 'Hand')));
      return worldP(a).add(worldP(m)).multiplyScalar(.5).addScaledVector(BACK, handLen * .25);
    })();
    for (let seg = 0; seg < 3; seg++) {
      const b = B(`${S}Hand${name}${seg + 1}`), c = B(`${S}Hand${name}${seg + 2}`);
      if (!b) continue;
      const dir = c ? worldP(c).sub(worldP(b)).normalize() : DOWN.clone();
      let axisW;
      if (thumb && palmTarget) {
        const toPalm = palmTarget.clone().sub(worldP(b)).normalize();
        axisW = new V3().crossVectors(dir, toPalm);
        if (axisW.lengthSq() < 1e-6) axisW = new V3().crossVectors(dir, BACK);
      } else axisW = new V3().crossVectors(dir, BACK);
      if (axisW.lengthSq() < 1e-6) continue;
      axisW.normalize();
      const inv = worldQ(b).invert();
      // xoè: quanh pháp tuyến lòng bàn tay; xoắn: quanh trục ngón. Đổi dấu tay phải để hai tay đối xứng.
      const mirror = S === 'Right' ? -1 : 1;
      const entry = { bone: b, ams: `${s}_finger${f}_${seg}`, axis: axisW.clone().applyQuaternion(inv),
        M: thumb ? worldQ(b) : null, spread: BACK.clone().multiplyScalar(mirror).applyQuaternion(inv), twist: dir.clone().multiplyScalar(mirror).applyQuaternion(inv) };
      if (thumb && seg === 0 && c) {
        // trục áp = trục dọc bàn tay; chọn chiều sao cho đầu ngón cái đi về phía lòng tay (-Z)
        const hand = B(S + 'Hand'), long = handTip(S) ? worldP(handTip(S)).sub(worldP(hand)).normalize() : DOWN.clone();
        const tip = worldP(c).sub(worldP(b));
        const test = tip.clone().applyAxisAngle(long, .3);
        const sign = test.z < tip.z ? 1 : -1;
        entry.oppAxis = long.multiplyScalar(sign).applyQuaternion(worldQ(b).invert());
      }
      fingers.push(entry);
    }
  });

  // ---- Tỉ lệ và độ cao ----
  const len = (a, b) => worldP(B(a)).distanceTo(worldP(B(b)));
  const legLen = (len('LeftUpLeg', 'LeftLeg') + len('LeftLeg', 'LeftFoot') + len('RightUpLeg', 'RightLeg') + len('RightLeg', 'RightFoot')) / 2;
  if (!Number.isFinite(legLen) || legLen < 1e-6) throw new Error('Chiều dài chân của rig không hợp lệ');
  const bodyScale = opts.bodyScale || 1;
  const baseScale = AMS_LEG / legLen;
  const scale = baseScale * bodyScale;
  const cacheKey = skinned?.geometry || null;
  let bounds = cacheKey ? geomBoundsCache.get(cacheKey) : null;
  if (!bounds) {
    const box = new THREE.Box3().setFromObject(model, true);
    bounds = { floorY: Number.isFinite(box.min.y) ? box.min.y : 0, maxY: Number.isFinite(box.max.y) ? box.max.y : 1.792 / baseScale };
    if (cacheKey) geomBoundsCache.set(cacheKey, bounds);
  }
  const { floorY, maxY } = bounds;
  const ankleY = (worldP(B('LeftFoot')).y + worldP(B('RightFoot')).y) / 2 - floorY;
  let lift = ankleY * scale * (opts.bodyProportions?.foot ?? 1) - AMS_ANKLE * bodyScale;
  const midUp = worldP(B('LeftUpLeg')).add(worldP(B('RightUpLeg'))).multiplyScalar(.5);
  const hipsOffset = worldP(B('Hips')).sub(midUp).multiplyScalar(scale);
  const height = (maxY - floorY) * scale;
  wrap.scale.setScalar(scale);
  wrap.updateMatrixWorld(true);

  // ---- Khớp tỉ lệ ams: đặt mỗi khớp Mixamo đúng vị trí khớp ams ở tư thế nghỉ ----
  let matched = false;
  const native = !!opts.nativeXbot;
  if (native && opts.amsRig) {
    const P = {};
    for (const [n, par, off] of opts.amsRig) P[n] = par ? P[par].clone().add(va(off)) : va(off);
    const factors = opts.bodyProportions || {};
    const changed = Object.values(factors).some(v => Math.abs(v - 1) > 1e-8);
    const place = (bone, pos) => { if (!bone || !pos) return; bone.parent.updateWorldMatrix(true, false); bone.position.copy(bone.parent.worldToLocal(pos.clone())); bone.updateMatrixWorld(true); };
    if (changed) {
      const segs = [], lateral = [];
      const seg = (a, b) => { if (B(a) && B(b) && B(b).parent === B(a)) segs.push({ bone: B(a), child: B(b), before: B(b).position.clone() }); };
      const wide = (a, l, r) => { if (B(a) && B(l) && B(r) && B(l).parent === B(a) && B(r).parent === B(a)) lateral.push({ bone: B(a), l: B(l), r: B(r), before: B(l).position.clone().sub(B(r).position) }); };
      seg('Hips', 'Spine'); seg('Spine', 'Spine1');
      if (B('Spine2')) { seg('Spine1', 'Spine2'); seg('Spine2', 'Neck'); } else seg('Spine1', 'Neck');
      seg('Neck', 'Head');
      wide('Hips', 'LeftUpLeg', 'RightUpLeg');
      wide(B('Spine2') ? 'Spine2' : 'Spine1', 'LeftShoulder', 'RightShoulder');
      for (const [, S] of sides) {
        seg(S + 'Shoulder', S + 'Arm'); seg(S + 'Arm', S + 'ForeArm'); seg(S + 'ForeArm', S + 'Hand');
        seg(S + 'UpLeg', S + 'Leg'); seg(S + 'Leg', S + 'Foot');
        for (const n of FN) for (let i = 1; i < 3; i++) seg(S + 'Hand' + n + i, S + 'Hand' + n + (i + 1));
      }
      const nat2 = B('Spine2') ? worldP(B('Spine2')) : null, nat1 = worldP(B('Spine1'));
      place(B('Hips'), P.hips); place(B('Spine'), P.spine); place(B('Spine1'), P.chest);
      if (nat2) place(B('Spine2'), P.chest.clone().add(nat2.sub(nat1).multiplyScalar(factors.torso ?? 1)));
      place(B('Neck'), P.neck); place(B('Head'), P.head); B('Head').scale.multiplyScalar(factors.head ?? 1);
      for (const [s, S] of sides) {
        for (const [n, k] of [['clavicle', 'Shoulder'], ['shoulder', 'Arm'], ['elbow', 'ForeArm'], ['wrist', 'Hand'], ['hip', 'UpLeg'], ['knee', 'Leg'], ['ankle', 'Foot']]) place(B(S + k), P[s + '_' + n]);
        B(S + 'Hand').scale.multiplyScalar(factors.hand ?? 1); B(S + 'Foot').scale.multiplyScalar(factors.foot ?? 1);
        wrap.updateMatrixWorld(true);
        for (let f = 0; f < FN.length; f++) for (let i = 0; i < 3; i++) place(B(S + 'Hand' + FN[f] + (i + 1)), P[`${s}_finger${f}_${i}`]);
        if (B(S + 'ToeBase')) { place(B(S + 'ToeBase'), P[s + '_toe2_0']); B(S + 'ToeBase').scale.multiplyScalar((factors.toes ?? 1) / (factors.foot ?? 1)); place(B(S + 'Toe_End'), P[s + '_toe2_1']); }
      }
      wrap.updateMatrixWorld(true);
      for (const b of allBones) rest.get(b).p.copy(b.position);
      const stretch = new Map();
      const add = (bone, dir, f) => { if (!(dir.lengthSq() > 1e-12) || !Number.isFinite(f) || Math.abs(f - 1) < 1e-6) return; const m = stretchAlong(dir, f); stretch.set(bone, stretch.has(bone) ? m.multiply(stretch.get(bone)) : m); };
      for (const x of segs) add(x.bone, x.before, x.child.position.length() / x.before.length());
      for (const x of lateral) add(x.bone, x.before, x.l.position.clone().sub(x.r.position).length() / x.before.length());
      stretchSegments(model, stretch);
    }
    hipsOffset.set(0, 0, 0); lift = 0; matched = true;
    for (const f of fingers) mapped.push({ ams: f.ams, bone: f.bone, key: f.bone.name, M: worldQ(f.bone) });
    mapped.sort((a, b) => order(a.bone) - order(b.bone));
  } else if (opts.amsRig && opts.matchProportions !== false) {
    const P = {};
    for (const [n, par, off] of opts.amsRig) P[n] = par ? P[par].clone().add(va(off)) : va(off);
    // Đặt một xương tới vị trí thế giới mong muốn (giữ nguyên hướng).
    const place = (bone, pos) => { if (!bone) return; bone.parent.updateWorldMatrix(true, false); bone.position.copy(bone.parent.worldToLocal(pos.clone())); bone.updateMatrixWorld(true); };
    const at = k => B(k) && worldP(B(k));
    // 1) Hông: giữ khoảng cách tự nhiên của Mixamo từ khớp háng lên xương Hips (tránh bóp méo xương chậu).
    const nat = {}; for (const k of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'LeftUpLeg', 'RightUpLeg']) if (B(k)) nat[k] = worldP(B(k));
    const natMid = nat.LeftUpLeg.clone().add(nat.RightUpLeg).multiplyScalar(.5);
    const amsMid = P.L_hip.clone().add(P.R_hip).multiplyScalar(.5);
    place(B('Hips'), amsMid.clone().add(nat.Hips.clone().sub(natMid)));
    // 2) Háng, gối, cổ chân đúng ams (cổ chân cao thêm `lift` để đế giày chạm sàn).
    for (const [s, S] of sides) { place(B(S + 'UpLeg'), P[s + '_hip']); place(B(S + 'Leg'), P[s + '_knee']); place(B(S + 'Foot'), P[s + '_ankle'].clone().add(new V3(0, lift, 0))); }
    // 3) Cột sống: cổ về đúng ams, các đốt giữa giãn đều theo tỉ lệ tự nhiên (không dồn một chỗ).
    place(B('Spine'), P.spine);
    // Spine1 trùng khớp ngực ams (điểm xoay phải trùng thì đầu/vai mới bám đúng khi gập người);
    // Spine2 nằm giữa ngực và cổ theo tỉ lệ tự nhiên của model.
    if (chest !== 'Spine') place(B(chest), P.chest);
    if (B('Spine2') && chest === 'Spine1') {
      const f = nat.Spine2.clone().sub(nat.Spine1).length() / Math.max(1e-6, nat.Neck.clone().sub(nat.Spine1).length());
      place(B('Spine2'), P.chest.clone().lerp(P.neck, f));
    }
    place(B('Neck'), P.neck);
    place(B('Head'), P.head);
    // 4) Tay: vai, khuỷu, cổ tay đúng ams (xương đòn giữ chỗ tự nhiên trên ngực).
    for (const [s, S] of sides) { place(B(S + 'Arm'), P[s + '_shoulder']); place(B(S + 'ForeArm'), P[s + '_elbow']); place(B(S + 'Hand'), P[s + '_wrist']); }
    for (const b of allBones) rest.get(b).p.copy(b.position);
    hipsOffset.copy(worldP(B('Hips')).sub(P.hips));   // Hips so với khớp hông ams, theo khung nghỉ
    matched = true;
  }

  const limbs = sides.flatMap(([s, S]) => [
    { kind: 'leg', a: B(S + 'UpLeg'), b: B(S + 'Leg'), c: B(S + 'Foot'), root: s + '_hip', mid: s + '_knee', end: s + '_ankle' },
    { kind: 'arm', a: B(S + 'Arm'), b: B(S + 'ForeArm'), c: B(S + 'Hand'), root: s + '_shoulder', mid: s + '_elbow', end: s + '_wrist' },
  ]);
  const endMap = new Map(mapped.map(m => [m.bone, m]));

  return { wrap, model, bones, skinned, mapped, fingers, rest, scale, lift, hipsOffset, height, limbs, endMap, matched, native };
}

const _q = new QT(), _q2 = new QT(), _v = new V3();
// Analytic IK, stateless: same input produces the same result when scrubbing or exporting.
// The source elbow/knee determines the bend plane, rather than the (potentially straight) model limb.
export function solveLimb(A, Bp, C, target, sourcePole, preferred) {
  const l1 = A.distanceTo(Bp), l2 = Bp.distanceTo(C);
  if (l1 < 1e-7 || l2 < 1e-7) return null;
  const u = target.clone().sub(A), dist = u.length();
  if (dist < 1e-7) {
    u.copy(C).sub(A);
    if (u.lengthSq() < 1e-12) u.copy(Bp).sub(A);
  }
  u.normalize();
  const eps = Math.min(1e-5, Math.min(l1, l2) * .001);
  const d = THREE.MathUtils.clamp(dist, Math.abs(l1 - l2) + eps, l1 + l2 - eps);
  const projected = v => v.clone().addScaledVector(u, -v.dot(u));
  const source = sourcePole ? projected(sourcePole) : new V3();
  const fk = projected(Bp.clone().sub(A));
  const fallback = preferred ? projected(preferred) : new V3();
  let pole;
  if (source.lengthSq() > 1e-10) pole = source.normalize();
  else if (fk.lengthSq() > 1e-10) pole = fk.normalize();
  else if (fallback.lengthSq() > 1e-10) pole = fallback.normalize();
  else {
    const axis = Math.abs(u.x) < .8 ? new V3(1, 0, 0) : new V3(0, 0, 1);
    pole = projected(axis).normalize();
  }
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return { mid: A.clone().addScaledVector(u, along).addScaledVector(pole, h),
    end: A.clone().addScaledVector(u, d), reachError: Math.abs(dist - d) };
}
function twoBone(a, b, c, target, pole, preferred) {
  const A = worldP(a), Bp = worldP(b), C = worldP(c);
  const solved = solveLimb(A, Bp, C, target, pole, preferred);
  if (!solved) return null;
  const turn = (bone, from, to) => {
    if (from.lengthSq() < 1e-12 || to.lengthSq() < 1e-12) return;
    _q.setFromUnitVectors(from.normalize(), to.normalize());
    setWorldQ(bone, _q2.copy(_q).multiply(worldQ(bone)));
  };
  turn(a, Bp.clone().sub(A), solved.mid.clone().sub(A));
  const B2 = worldP(b), C2 = worldP(c);
  turn(b, C2.sub(B2), solved.end.clone().sub(B2));
  return solved;
}

/**
 * Đặt tư thế cho nhân vật từ kết quả fk của ams.
 * w = { pos: {khớp: [x,y,z]}, q: {khớp: [x,y,z,w]} } (toạ độ thế giới, đã gồm khoá chân).
 * fingerCurl(tênKhớp) → [x, y, z] (độ) của khớp ngón tay ams, hoặc chỉ số gập X.
 * opts.ikLegs / opts.ikArms: kéo cổ chân / cổ tay về đúng toạ độ ams.
 */
export function applyPose(rig, w, fingerCurl, opts = {}) {
  for (const [b, r] of rig.rest) { b.quaternion.copy(r.q); b.position.copy(r.p); }
  rig.wrap.updateMatrixWorld(true);

  rig.diagnostics = [];
  if (!valid3(w?.pos?.hips) || !valid4(w?.q?.hips)) return;
  const lift = new V3(0, rig.lift, 0);
  // Hông: đặt sao cho khớp háng Mixamo trùng khớp háng ams.
  const hips = rig.bones.Hips;
  const target = va(w.pos.hips).add(rig.hipsOffset.clone().applyQuaternion(qa(w.q.hips)));
  if (!rig.matched) target.add(lift);
  hips.parent.updateWorldMatrix(true, false);
  hips.position.copy(hips.parent.worldToLocal(target));

  for (const m of rig.mapped) {
    const q = w.q[m.ams]; if (!valid4(q)) continue;
    setWorldQ(m.bone, qa(q).multiply(m.M));
  }
  for (const f of rig.native ? [] : rig.fingers) {
    // RC21.141 · ngón cái: xoay đúng như trên khung xương của app (gập chéo qua lòng bàn tay), không quy về gập một trục
    if (f.M && w.q[f.ams]) { setWorldQ(f.bone, qa(w.q[f.ams]).multiply(f.M)); continue; }
    const r = fingerCurl?.(f.ams); if (r == null) continue;
    const num = typeof r === 'number', curl = num ? r : r[0], tw = num ? 0 : r[1] || 0, z = num ? 0 : r[2] || 0, R = Math.PI / 180;
    if (![curl, tw, z].every(Number.isFinite)) continue;
    if (f.oppAxis) { if (z) f.bone.quaternion.multiply(_q.setFromAxisAngle(f.oppAxis, Math.abs(z) * R)); }   // ngón cái: Z = áp vào lòng tay
    else if (z && f.spread) f.bone.quaternion.multiply(_q.setFromAxisAngle(f.spread, z * R));              // ngón khác: Z = xoè
    if (tw && f.twist) f.bone.quaternion.multiply(_q.setFromAxisAngle(f.twist, tw * R));
    if (curl) f.bone.quaternion.multiply(_q.setFromAxisAngle(f.axis, curl * R));
  }
  rig.wrap.updateMatrixWorld(true);

  for (const L of rig.limbs) {
    if (!valid3(w.pos[L.end])) continue;
    const enabled = L.kind === 'leg' ? opts.ikLegs !== false : opts.ikArms !== false;
    const endM = rig.endMap.get(L.c);
    const t = va(w.pos[L.end]); if (L.kind === 'leg' || !rig.matched) t.add(lift);
    const root = w.pos[L.root], mid = w.pos[L.mid];
    let pole = null;
    if (valid3(root) && valid3(mid)) {
      pole = va(mid).sub(va(root));
      const sourceAxis = va(w.pos[L.end]).sub(va(root));
      if (sourceAxis.lengthSq() > 1e-12) { sourceAxis.normalize(); pole.addScaledVector(sourceAxis, -pole.dot(sourceAxis)); }
    }
    const rootQ = w.q[L.root];
    const preferred = new V3(0, 0, 1);
    if (valid4(rootQ)) preferred.applyQuaternion(qa(rootQ));
    const before = worldP(L.c).distanceTo(t);
    let solved = null;
    if (enabled && !(rig.matched && L.kind === 'leg')) {
      solved = twoBone(L.a, L.b, L.c, t, pole, preferred);
      if (endM && valid4(w.q[endM.ams])) setWorldQ(L.c, qa(w.q[endM.ams]).multiply(endM.M));
    }
    const end = worldP(L.c), joint = worldP(L.b);
    const midTarget = valid3(mid) ? va(mid).add((L.kind === 'leg' || !rig.matched) ? lift : new V3()) : null;
    rig.diagnostics.push({ midTarget: midTarget?.toArray(), midError: midTarget ? joint.distanceTo(midTarget) : null, kind: L.kind, joint: L.mid, end: L.end, target: t.toArray(), actual: end.toArray(),
      mid: joint.toArray(), before, error: end.distanceTo(t), reachError: solved?.reachError ?? 0, enabled });
  }
  rig.wrap.updateMatrixWorld(true);
}
