import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  migrate, validate, evalLocal, evalPose, fk,
  checkMotion, fullReport, flatCameraKeys, Q, propTransform
} from '../core.js';
import {
  newProject, POSES, MOTIONS, listMotions, defaultMotionCtx, clipErrors,
  applyPose, applyMotion, scaleRange, deleteFrames, makeAiBrief,
  runCommands, Studio, catalog, fixProjectLogic, PEAK
} from '../library.js';
import { removeScopedFrame } from '../editing.js';
import { extractScene, clipRanges } from '../editorial.js';
import { lastEvent, resizeTimeline } from '../capture-motion.js';
import { setEpisode } from '../studio-production.js';
import { autoContacts } from '../smart-motion.js';
import { matchMotion, parseMotionScript, applyMotionScript } from '../studio-motion.js';
import { sceneReport } from '../scene-report.js';

const docsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const NEW_POSES = ['sword_thrust', 'hook', 'uppercut', 'front_kick', 'knee_strike', 'kneel'];
const NEW_MOTIONS = [
  'step_back', 'turn',
  'hook', 'uppercut', 'combo_punch', 'front_kick', 'low_kick', 'knee_strike', 'hit_react', 'get_up',
  'sword_thrust', 'sword_combo',
  'crouch_down', 'pick_up', 'wave_hand', 'bow_greet', 'nod', 'cheer'
];

test('RC21.76 · 6 tư thế mới và toàn bộ 36 hành động dựng sẵn hợp lệ, không vượt giới hạn khớp, không xuyên sàn', () => {
  assert.equal(Object.keys(MOTIONS).length, 36);
  const cat = catalog();
  for (const k of NEW_POSES) {
    assert.ok(POSES[k], `Thiếu pose ${k}`);
    assert.ok(cat.poses[k], `Catalog thiếu pose ${k}`);
    const p = runCommands(null, [
      { op: 'reset', duration: 2 },
      { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
      { op: 'pose', actor: 'A', name: k, at: 0 }
    ]).project;
    assert.deepEqual(validate(p).errors, [], `Pose ${k} lỗi validate`);
    const jointIssues = checkMotion(p).filter(i =>
      ['KNEE_HYPEREXTENSION', 'ELBOW_HYPEREXTENSION', 'JOINT_RANGE', 'GROUND_PENETRATION'].includes(i.code)
    );
    assert.deepEqual(jointIssues, [], `Pose ${k} có lỗi khớp/sàn: ${JSON.stringify(jointIssues)}`);
  }

  // Kiểm tra hướng lưỡi kiếm của sword_thrust chĩa thẳng về phía trước (+Z)
  {
    const r = runCommands(null, [
      { op: 'reset', duration: 2 },
      { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
      { op: 'equip', actor: 'A', shape: 'sword', hand: 'R', at: 0 },
      { op: 'pose', actor: 'A', name: 'sword_thrust', at: 0 }
    ]);
    assert.ok(r.results.every(x => x.ok));
    const tf = propTransform(r.project, 0, 0);
    const bladeDir = Q.rot(tf.q, [1, 0, 0]);
    assert.ok(bladeDir[2] > 0.9, `Lưỡi kiếm sword_thrust phải hướng +Z, nhận được ${JSON.stringify(bladeDir)}`);
  }

  for (const [name, def] of Object.entries(MOTIONS)) {
    assert.ok(def.group, `Motion ${name} thiếu group`);
    assert.ok(cat.motions[name], `Catalog thiếu motion ${name}`);
    assert.ok(Object.hasOwn(PEAK, name) || ['walk', 'run', 'step_back', 'turn'].includes(name), `PEAK thiếu ${name}`);
    const clip = def.make({}, defaultMotionCtx(1));
    assert.deepEqual(clipErrors(clip), [], `Clip ${name} có lỗi kênh`);

    const p = runCommands(null, [
      { op: 'reset', duration: 4 },
      { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
      { op: 'pose', actor: 'A', name: name === 'get_up' ? 'fallen' : 'stand', at: 0 }
    ]).project;
    applyMotion(p, 'A', name, 0.1, name === 'walk' || name === 'run' ? { distance: 1.2 } : {});
    assert.deepEqual(validate(p).errors, [], `Motion ${name} tạo project lỗi schema`);
    const bad = checkMotion(p).filter(i =>
      ['KNEE_HYPEREXTENSION', 'ELBOW_HYPEREXTENSION', 'JOINT_RANGE', 'GROUND_PENETRATION', 'ROTATION_FLIP'].includes(i.code)
    );
    assert.deepEqual(bad, [], `Motion ${name} phát sinh lỗi cơ học: ${JSON.stringify(bad)}`);
  }

  for (const k of NEW_MOTIONS) assert.ok(MOTIONS[k], `Thiếu motion mới ${k}`);
});

test('RC21.76 · turn, step_back và get_up hoạt động đúng hình học & hướng quay', () => {
  // turn: quay phải +90°, quay trái -90° (qua side:'L' hoặc direction:-90)
  for (const [opts, expectedYaw] of [[{}, 90], [{ side: 'L' }, -90], [{ direction: -90 }, -90], [{ direction: -90, side: 'L' }, -90], [{ angle: 180 }, 180]]) {
    const p = runCommands(null, [
      { op: 'reset', duration: 3 },
      { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
      { op: 'pose', actor: 'A', name: 'stand', at: 0 }
    ]).project;
    const r = applyMotion(p, 'A', 'turn', 0.1, opts);
    const endYaw = evalLocal(p, 'A', r.end).yaw;
    assert.ok(Math.abs(endYaw - expectedYaw) < 1e-2, `turn ${JSON.stringify(opts)} kỳ vọng yaw=${expectedYaw}, nhận ${endYaw}`);
  }

  // step_back: lùi theo -Z nhưng vẫn giữ yaw = 0
  {
    const p = runCommands(null, [
      { op: 'reset', duration: 3 },
      { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
      { op: 'pose', actor: 'A', name: 'guard', at: 0 }
    ]).project;
    const r = applyMotion(p, 'A', 'step_back', 0.1, { distance: 0.6 });
    const st = evalLocal(p, 'A', r.end);
    assert.ok(st.pos[2] < -0.55 && st.pos[2] > -0.65, `step_back phải lùi ~0.6m, nhận z=${st.pos[2]}`);
    assert.ok(Math.abs(st.yaw) < 1, `step_back phải giữ hướng nhìn trước, nhận yaw=${st.yaw}`);
  }

  // fall -> get_up: từ nằm sàn đứng dậy về chiều cao đứng bình thường
  {
    const r = runCommands(null, [
      { op: 'reset', duration: 5 },
      { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
      { op: 'pose', actor: 'A', name: 'stand', at: 0 },
      { op: 'motion', actor: 'A', name: 'fall', at: 0.1 },
      { op: 'motion', actor: 'A', name: 'get_up', at: 'end+0.1' }
    ]);
    assert.ok(r.results.every(x => x.ok));
    const startHead = fk(evalPose(r.project, 'A', 0)).pos.head[1];
    const lowHead = fk(evalPose(r.project, 'A', 1.5)).pos.head[1];
    const endHead = fk(evalPose(r.project, 'A', r.ends.A)).pos.head[1];
    assert.ok(lowHead < 0.55, `Khi ngã đầu phải thấp (<0.55m), nhận ${lowHead}`);
    assert.ok(Math.abs(endHead - startHead) < 0.02, `Sau get_up đầu phải về lại chiều cao đứng (${startHead}m), nhận ${endHead}`);
  }
});

test('RC21.76 · hit và combo tích hợp các đòn mới (hook, uppercut, front_kick, low_kick, sword_thrust)', () => {
  // hit với hook, uppercut, front_kick (tống hông/bụng), low_kick (phá đùi)
  for (const [limb, part, motion, dist] of [
    ['R_hand', 'head', 'hook', 0.62],
    ['R_hand', 'chest', 'uppercut', 0.65],
    ['R_foot', 'hips', 'front_kick', 0.96],
    ['R_foot', 'L_thigh', 'low_kick', 0.98]
  ]) {
    const r = runCommands(null, [
      { op: 'reset', duration: 4 },
      { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
      { op: 'character', id: 'B', position: [0, 0, dist], yaw: 180 },
      { op: 'pose', actor: 'A', name: 'guard', at: 0 },
      { op: 'pose', actor: 'B', name: 'stand', at: 0 },
      { op: 'hit', actor: 'A', target: 'B', limb, part, motion, at: 1.0 }
    ]);
    const h = r.results.at(-1);
    assert.ok(h.ok && h.landed, `${motion} (${limb} -> ${part}) không trúng: ${JSON.stringify(h)}`);
  }

  // hit với kiếm đâm thẳng sword_thrust
  {
    const r = runCommands(null, [
      { op: 'reset', duration: 4 },
      { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
      { op: 'character', id: 'B', position: [0, 0, 1.52], yaw: 180 },
      { op: 'pose', actor: 'A', name: 'sword_guard', at: 0 },
      { op: 'pose', actor: 'B', name: 'stand', at: 0 },
      { op: 'equip', actor: 'A', shape: 'sword', hand: 'R', at: 0 },
      { op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'chest', motion: 'sword_thrust', at: 1.1 }
    ]);
    const h = r.results.at(-1);
    assert.ok(h.ok && h.landed, `sword_thrust không trúng: ${JSON.stringify(h)}`);
  }

  // combo có chỉ định beat.motion
  {
    const r = runCommands(null, [
      { op: 'reset', duration: 12 },
      { op: 'character', id: 'A', position: [-1.1, 0, 0], yaw: 90 },
      { op: 'character', id: 'B', position: [1.1, 0, 0], yaw: -90 },
      { op: 'pose', actor: 'A', name: 'guard', at: 0 },
      { op: 'pose', actor: 'B', name: 'guard', at: 0 },
      {
        op: 'combo', actor: 'A', target: 'B', at: 0.2,
        beats: [
          { action: 'block', limb: 'R_hand', part: 'L_hand', motion: 'hook', distance: 0.88 },
          { action: 'strike', actor: 'B', target: 'A', limb: 'R_foot', part: 'L_thigh', motion: 'low_kick', distance: 0.98 }
        ]
      }
    ]);
    const cb = r.results.at(-1);
    assert.ok(cb.ok && cb.verified === 2, `combo với motion mới lỗi: ${JSON.stringify(cb)}`);
    assert.equal(cb.beats[0].motion, 'hook');
    assert.equal(cb.beats[1].motion, 'low_kick');
  }
});

test('RC21.76 · Motion Matching (nhóm daily), kịch bản tiếng Việt và makeAiBrief với sit_down/stand_up', () => {
  const p = runCommands(null, [
    { op: 'reset', duration: 8 },
    { op: 'object', name: 'Ghế', shape: 'chair', position: [0, 0.45, -0.35] },
    { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
    { op: 'pose', actor: 'A', name: 'stand', at: 0 },
    { op: 'motion', actor: 'A', name: 'sit_down', at: 0.2 },
    { op: 'motion', actor: 'A', name: 'stand_up', at: 2.0 }
  ]).project;

  // Trước bản vá: makeAiBrief bị crash do MOTIONS.sit_down.make thiếu ctx.plant
  const brief = makeAiBrief(p, { level: 'standard' });
  assert.ok(brief.beats.length >= 2);

  // Trước bản vá: matchMotion nuốt lỗi ctx.plant nên không bao giờ trả ứng viên sit_down / stand_up / crouch_down / pick_up
  const matches = matchMotion(p, 'A', 0, { group: 'daily', speed: 0 });
  assert.ok(matches.length > 0, 'matchMotion nhóm daily phải trả về ứng viên');
  const dailySet = new Set(['turn', 'sit_down', 'stand_up', 'crouch_down', 'pick_up', 'wave_hand', 'bow_greet', 'nod', 'cheer']);
  assert.ok(matches.every(m => dailySet.has(m.name)), `Ứng viên ngoài nhóm daily: ${JSON.stringify(matches.map(m => m.name))}`);

  // Kịch bản tiếng Việt nhận đầy đủ từ vựng mới
  const rows = parseMotionScript(
    p,
    'bước lùi, 0.8, 0\nđấm móc, 0.8, 0\nđá tống, 1.0, 0\nlên gối, 0.8, 0\ncúi chào, 1.2, 0\nvẫy tay, 1.4, 0\năn mừng, 1.5, 0',
    'A',
    3.5
  );
  assert.deepEqual(
    rows.map(r => r.name),
    ['step_back', 'hook', 'front_kick', 'knee_strike', 'bow_greet', 'wave_hand', 'cheer']
  );
  const applied = applyMotionScript(p, 'gật đầu, 0.9, 0; cúi chào, 1.2, 0', 'A', 3.5);
  assert.equal(applied.count, 2);
  assert.deepEqual(validate(applied.project).errors, []);
});

test('RC21.76 · Multi-scale locomotion & jump (0.5× và 2.0×) không xuyên sàn, không kéo rách khoá chân', () => {
  for (const scale of [0.5, 2.0]) {
    const p = newProject({ duration: 6, fps: 30 });
    p.characters.push({ id: 'A', position: [0, 0, 0], yaw: 0, color: '#4cb3ff', bodyScale: scale });
    applyPose(p, 'A', 'stand', 0);
    const w = applyMotion(p, 'A', 'walk', 0.1, { distance: 1.6 * scale });
    applyMotion(p, 'A', 'jump', w.end + 0.15, { height: 0.35 * scale, distance: 0.5 * scale });
    assert.deepEqual(validate(p).errors, []);
    const issues = checkMotion(p).filter(i => ['GROUND_PENETRATION', 'FOOT_LOCK_STRETCH'].includes(i.code));
    assert.deepEqual(issues, [], `bodyScale=${scale} phát sinh lỗi chân/sàn: ${JSON.stringify(issues)}`);
  }
});

test('RC21.76 · Multi-camera (cameraRig): validate, scaleRange, resizeTimeline, lastEvent, extractScene & clipRanges', () => {
  const base = runCommands(null, [
    { op: 'reset', duration: 6, fps: 30 },
    { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
    { op: 'pose', actor: 'A', name: 'stand', at: 0 }
  ]).project;
  base.cameraKeys = [[0, 15, 10, 4.5, 'smooth', 0, 1, 0, 35], [4, 25, 12, 4.2, 'smooth', 0, 1, 0, 35]];
  base.cameraRig = {
    edit: 'cam1',
    cams: [
      { id: 'cam1', name: 'Cam 1', keys: structuredClone(base.cameraKeys) },
      { id: 'cam2', name: 'Cam 2', keys: [[0, -40, 8, 3.2, 'smooth', 0, 1.2, 0, 50], [5, -30, 8, 3.0, 'smooth', 0, 1.2, 0, 50]] }
    ],
    cuts: [[0, 'cam1'], [2, 'cam2'], [4, 'cam1']]
  };
  assert.deepEqual(validate(base).errors, []);

  // validate bắt lỗi cameraRig hỏng (edit không tồn tại, cut trỏ cam lạ, key ngược thời gian, lens <= 0)
  const badEdit = structuredClone(base);
  badEdit.cameraRig.edit = 'cam999';
  assert.ok(validate(badEdit).errors.some(e => e.includes('cameraRig.edit')));

  const badCut = structuredClone(base);
  badCut.cameraRig.cuts.push([3, 'ghost']);
  assert.ok(validate(badCut).errors.some(e => e.includes('cameraRig.cuts')));

  const badCamKey = structuredClone(base);
  badCamKey.cameraRig.cams[1].keys = [[2, 0, 10, 4, 'smooth', 0, 1, 0, 35], [1, 0, 10, 4, 'smooth', 0, 1, 0, 0]];
  assert.ok(validate(badCamKey).errors.length >= 2);

  // lastEvent tính cả key của cam phụ trong cameraRig (cam2 có key ở 5s > 4s)
  assert.equal(lastEvent(base), 5);

  // extractScene giữ nguyên hard-cut ('hold') tại mốc chuyển máy 2s thay vì biến thành 'linear'
  const sub = extractScene(base, 1, 3);
  assert.ok(sub.cameraKeys.some(k => Math.abs(k[0] - 1) < 1e-6 && k[4] === 'hold'), `extractScene mất hard-cut: ${JSON.stringify(sub.cameraKeys)}`);

  // clipRanges({byShot:true}) tự tách clip tại điểm cắt của multi-camera rig (2s và 4s)
  const ranges = clipRanges(base, 0, 6, 8, { byShot: true });
  assert.deepEqual(ranges, [[0, 2], [2, 4], [4, 6]]);

  // scaleRange co giãn đồng bộ cả cam phụ lẫn cuts trong cameraRig
  const scaled = structuredClone(base);
  scaleRange(scaled, 0, 4, 0.5);
  assert.deepEqual(scaled.cameraRig.cuts.map(c => c[0]), [0, 1, 2]);
  assert.equal(scaled.cameraRig.cams[1].keys[1][0], 3); // 5s dời -2s -> 3s

  // resizeTimeline('stretch') co giãn cả cameraRig và manualLocks
  const stretchedSrc = structuredClone(base);
  stretchedSrc.studio = { manualLocks: [{ actor: 'A', frame: 60 }] }; // 2.0s @ 30fps
  const stretched = resizeTimeline(stretchedSrc, 12, 'stretch'); // x2
  assert.deepEqual(validate(stretched).errors, []);
  assert.deepEqual(stretched.cameraRig.cuts.map(c => c[0]), [0, 4, 8]);
  assert.equal(stretched.cameraRig.cams[1].keys[1][0], 10);
  assert.equal(stretched.studio.manualLocks[0].frame, 120);
});

test('RC21.76 · Bảo vệ key (manualLocks), ánh sáng rừng setEpisode, autoContacts trên terrain và kiểm tra mã nguồn UI', () => {
  // manualLocks chặn xoá ở cả removeScopedFrame và deleteFrames
  const p = runCommands(null, [
    { op: 'reset', duration: 3, fps: 30 },
    { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
    { op: 'pose', actor: 'A', name: 'guard', at: 1 }
  ]).project;
  p.studio = { manualLocks: [{ actor: 'A', frame: 30 }] };
  assert.throws(() => removeScopedFrame(p, { actor: 'A' }, 1), /bảo vệ/);
  assert.throws(() => deleteFrames(p, [30], { layer: 'motion' }), /bảo vệ/);
  // Xoá layer camera tại cùng frame 30 vẫn được phép vì manualLocks chỉ khoá nhân vật A
  p.cameraKeys = [[1, 0, 10, 4, 'smooth', 0, 1, 0]];
  assert.equal(deleteFrames(p, [30], { layer: 'camera' }), 1);

  // setEpisode nhận đủ 3 preset ánh sáng rừng RC21.69
  for (const l of ['forest-sunset', 'forest-dark', 'forest-morning']) {
    const ep = setEpisode(p, { series: 'S1', lighting: l });
    assert.equal(ep.studio.lighting, l);
  }

  // autoContacts nhận diện đúng chân trụ khi nhân vật đứng trên bục terrain cao 0.6m
  const tp = runCommands(null, [
    { op: 'reset', duration: 2, fps: 30 },
    { op: 'object', name: 'Bục đá', size: [2, 0.6, 2], position: [0, 0.3, 0], terrain: true },
    { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 },
    { op: 'pose', actor: 'A', name: 'stand', at: 0 },
    { op: 'pose', actor: 'A', name: 'stand', at: 1.5 }
  ]).project;
  tp.tracks = tp.tracks.filter(tr => tr.axis !== 'contact');
  const ac = autoContacts(tp, 'A');
  assert.ok(ac.added >= 2, `autoContacts trên terrain phải khoá được 2 chân, nhận added=${ac.added}`);

  // Kiểm tra bất biến mã nguồn cho fkRootLift, #prodAutoFix, edit-ui undo nguyên tử và Previs flatCameraKeys
  const eng = fs.readFileSync(path.join(docsDir, 'engine.js'), 'utf8');
  assert.match(eng, /fkRootLift\.set\(a\.root/);
  assert.match(eng, /prodAutoFix/);
  const editUi = fs.readFileSync(path.join(docsDir, 'edit-ui.js'), 'utf8');
  assert.doesNotMatch(editUi, /E\.rigSwap\(c\.id\);\s*E\.mutate/);
  const previsMain = fs.readFileSync(path.join(docsDir, '..', 'src', 'main.js'), 'utf8');
  assert.match(previsMain, /flatCameraKeys/);
});

test('RC21.76 · fixProjectLogic / {op:"fix"} tự sửa lật góc ±360°, giới hạn khớp, trượt chân, xuyên sàn và chồng lấn mà vẫn giữ manualLocks', () => {
  const p = newProject({ duration: 3, fps: 30 });
  p.characters.push(
    { id: 'A', position: [0, 0, 0], yaw: 0, color: '#4cb3ff' },
    { id: 'B', position: [0.1, 0, 0], yaw: 180, color: '#ff7a59' } // ACTOR_OVERLAP với A
  );
  // Vật thể chìm dưới mặt sàn -> PROP_UNDER_FLOOR
  p.objects.push({ name: 'Thùng chìm', shape: 'crate', size: [0.6, 0.6, 0.6], position: [2, 0.1, 0], color: '#8b5a2b' });

  // Track ngược thứ tự thời gian + trùng frame + vượt duration + lật góc ±360° + vượt giới hạn gối + khoá manualLocks
  p.tracks.push(
    // Gối bị bẻ ngược âm (-35° < 0°) ở t=0.5s, nhưng ở frame 30 (t=1.0s) có manualLocks nên KHÔNG được tự sửa key ở 1.0s
    { actor: 'A', joint: 'R_knee', axis: 'x', keys: [[1.0, -25, 'linear'], [0, 10, 'linear'], [0.5, -35, 'linear'], [0.5, -40, 'linear']] },
    // Lật góc Euler +380° từ 10° (nhảy 370° trong 1 frame, gỡ về 20°)
    { actor: 'A', joint: 'chest', axis: 'y', keys: [[0, 10, 'linear'], [0.1, 380, 'linear']] },
    // Nhân vật A xuyên sàn ở đoạn không khoá [1.2..3.2s] ($root.y = -0.25 ở 1.8s) và trượt ngang làm trượt chân khi chưa có contact
    { actor: 'A', joint: '$root', axis: 'y', keys: [[0, 0, 'linear'], [1.2, 0, 'linear'], [1.8, -0.25, 'linear'], [3.2, 0, 'linear']] },
    { actor: 'A', joint: '$root', axis: 'x', keys: [[0, 0, 'linear'], [2.0, 0.06, 'linear']] }
  );
  p.cameraRig = {
    edit: 'missing_cam',
    cams: [{ id: 'cam1', name: 'Cam 1', keys: [[0, 0, 10, 4, 'smooth', 0, 1, 0, 35]] }],
    cuts: [[0, 'cam1'], [1, 'missing_cam']]
  };
  p.studio = { manualLocks: [{ actor: 'A', frame: 30 }] };

  const snapshotBefore = JSON.stringify(p);
  const res = fixProjectLogic(p);
  // Không làm biến đổi object đầu vào
  assert.equal(JSON.stringify(p), snapshotBefore);

  assert.ok(res.fixed >= 5, `Phải sửa ít nhất 5 hạng mục, nhận fixed=${res.fixed}: ${JSON.stringify(res.actions)}`);
  assert.deepEqual(validate(res.project).errors, [], `Project sau khi fix phải sạch lỗi validate`);
  assert.ok(res.project.duration >= 3.2, 'Duration phải mở rộng theo key 3.2s');
  assert.equal(res.project.cameraRig.edit, 'cam1');
  assert.equal(res.project.cameraRig.cuts.length, 1);

  // Vật thể chìm đã được nâng đáy lên đúng y=0 (tâm = 0.3)
  assert.ok(Math.abs(res.project.objects[0].position[1] - 0.3) < 1e-6);

  // Lật góc 380° đã được gỡ về 20°
  const chestY = res.project.tracks.find(t => t.actor === 'A' && t.joint === 'chest' && t.axis === 'y');
  assert.ok(Math.abs(chestY.keys[1][1] - 20) < 1e-6, `chest.y phải gỡ 380° -> 20°, nhận ${chestY.keys[1][1]}`);

  // Gối ở 0.5s đã được kẹp về giới hạn dưới jointLimit('R_knee','x')[0] = -10°, nhưng key ở 1.0s (frame 30 đang manualLocks) vẫn giữ nguyên -25°!
  const kneeX = res.project.tracks.find(t => t.actor === 'A' && t.joint === 'R_knee' && t.axis === 'x');
  const k05 = kneeX.keys.find(k => Math.abs(k[0] - 0.5) < 1e-6);
  const k10 = kneeX.keys.find(k => Math.abs(k[0] - 1.0) < 1e-6);
  assert.equal(k05[1], -10, 'Key không khoá vượt giới hạn gối phải được kẹp về -10°');
  assert.equal(k10[1], -25, 'Key có manualLocks tại frame 30 phải được bảo toàn tuyệt đối');

  // Không còn lỗi xuyên sàn, vật thể âm sàn, lật góc hay chồng lấn nhân vật
  const afterCodes = new Set(checkMotion(res.project).map(i => i.code));
  for (const code of ['ROTATION_FLIP', 'PROP_UNDER_FLOOR', 'GROUND_PENETRATION', 'ACTOR_OVERLAP']) {
    assert.ok(!afterCodes.has(code), `Vẫn còn ${code} sau fixProjectLogic`);
  }

  // Dùng qua lệnh JSON {op:'fix'} và Studio.prototype.fix() + sceneReport
  const cmdRun = runCommands(p, [{ op: 'fix' }]);
  assert.ok(cmdRun.results[0].ok);
  assert.ok(cmdRun.results[0].fixed >= 5);
  const rep = sceneReport(cmdRun.project, [{ op: 'fix' }], cmdRun.results);
  assert.match(rep.text, /✔ fix:/);

  const st = new Studio(p).fix();
  assert.deepEqual(validate(st.toJSON()).errors, []);
});
