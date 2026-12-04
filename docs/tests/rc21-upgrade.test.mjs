import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fk, evalLocal, evalPose, checkMotion, validate, RIG } from '../core.js';
import { BODY_PRESETS, validBody, bodyValues, rigBodyOffsets, bodyOffset, estimateHeightM } from '../body-proportions.js';
import { autoContacts, twoHandGrip } from '../smart-motion.js';
import { balanceInfo } from '../production.js';
import { newProject, addEquippedProp, applyJoints } from '../library.js';

const docsDir = fileURLToPath(new URL('../', import.meta.url));

test('RC21: checkMotion handles miniature and giant characters without false floor/airborne/lock warnings', () => {
  for (const scale of [0.5, 1.0, 2.5]) {
    const p = {
      schemaVersion: 2,
      fps: 30,
      duration: 1.2,
      characters: [{ id: 'A', position: [0, 0, 0], yaw: 0, bodyScale: scale }],
      tracks: [
        { actor: 'A', joint: 'L_foot', axis: 'contact', keys: [[0, 1], [1.2, 1]] },
        { actor: 'A', joint: 'R_foot', axis: 'contact', keys: [[0, 1], [1.2, 1]] },
      ],
      cameraKeys: [],
    };
    assert.deepEqual(validate(p).errors, []);
    const issues = checkMotion(p);
    assert.deepEqual(issues, [], `Unexpected motion issues at bodyScale=${scale}: ${JSON.stringify(issues)}`);
  }

  // Actor overlap scales with combined bodyScale: 0.45m clears two 1x actors, overlaps two 2x actors
  const baseScene = s => ({
    schemaVersion: 2, fps: 30, duration: 0.5,
    characters: [
      { id: 'A', position: [0, 0, 0], yaw: 0, bodyScale: s },
      { id: 'B', position: [0.45, 0, 0], yaw: 0, bodyScale: s },
    ],
    tracks: [], cameraKeys: [],
  });
  assert.equal(checkMotion(baseScene(1)).filter(i => i.code === 'ACTOR_OVERLAP').length, 0);
  assert.equal(checkMotion(baseScene(2)).filter(i => i.code === 'ACTOR_OVERLAP').length, 1);
});

test('RC21: autoContacts, twoHandGrip and balanceInfo adapt accurately to bodyScale and proportions', () => {
  for (const [scale, foot] of [[0.55, 1], [1.85, 1], [1.2, 1.35]]) {
    const p = {
      schemaVersion: 2, fps: 30, duration: 1,
      characters: [{ id: 'A', position: [0, 0, 0], yaw: 0, bodyScale: scale, bodyProportions: { foot } }],
      tracks: [], cameraKeys: [],
    };
    const ac = autoContacts(p, 'A');
    assert.equal(ac.added, 2, `Expected both feet grounded at scale=${scale}, foot=${foot}`);
    const bal = balanceInfo(p, 'A', 0.5);
    assert.equal(bal.airborne, false);
    assert.equal(bal.feet.length, 2);
  }

  for (const scale of [0.7, 1.4]) {
    let p = newProject({ duration: 1, fps: 30 });
    p.characters = [{ id: 'A', name: 'A', position: [0, 0, 0], yaw: 0, bodyScale: scale, bodyProportions: { hand: 1.1 } }];
    const idx = addEquippedProp(p, 'staff', 'A', 'R_wrist', 0);
    p.objects[idx].size = p.objects[idx].size.map(v => v * scale);
    applyJoints(p, 'A', 0, { R_shoulder: [-30, 0, 30], R_elbow: [-45, 0, 0] }, { ground: false });
    applyJoints(p, 'A', 1, { R_shoulder: [-25, 0, 30], R_elbow: [-45, 0, 0] }, { ground: false });
    const res = twoHandGrip(p, idx, 0.2, 0.8, { spacing: 0.12 * scale });
    assert.equal(res.unreachable, 0, `Two-hand grip unreachable at scale=${scale} (worst=${res.worst})`);
    assert(res.worst < 0.02 * scale);
  }
});

test('RC21: body presets are valid, height estimator is calibrated, and rigBodyOffsets detects in-place edits', () => {
  for (const [id, preset] of Object.entries(BODY_PRESETS)) {
    assert(validBody(preset.values), `Invalid preset ${id}`);
    const full = bodyValues(preset.values);
    assert(validBody(full), `Invalid expanded preset ${id}`);
  }
  const h1 = estimateHeightM(1, {});
  assert(Math.abs(h1 - 1.792) < 0.01, `Expected ~1.792m, got ${h1}`);
  assert(Math.abs(estimateHeightM(1.5, {}) - h1 * 1.5) < 1e-9);

  const mutable = { thigh: 1.0 };
  const first = rigBodyOffsets(mutable);
  mutable.thigh = 1.4;
  const second = rigBodyOffsets(mutable);
  assert.notEqual(first, second);
  const hipIdx = RIG.findIndex(r => r[0] === 'hips');
  assert.deepEqual(second[hipIdx], bodyOffset('hips', RIG[hipIdx][2], mutable));
});

test('RC21: unified ES module graph has zero duplicate query specifiers and complete Three 0.180.0 importmap', () => {
  const jsFiles = [];
  for (const sub of ['', '3d']) {
    const d = path.join(docsDir, sub);
    for (const f of fs.readdirSync(d)) {
      if (f.endsWith('.js')) jsFiles.push(sub ? `./${sub}/${f}` : `./${f}`);
    }
  }
  for (const rel of jsFiles) {
    const src = fs.readFileSync(path.join(docsDir, rel), 'utf8');
    // Static/dynamic module imports must not carry scattered ?v= suffixes (workers excepted)
    const bad = src.match(/(?:from|import)\s*\(?['"]\.\.?\/[^'"?]+?\.js\?v=[^'"]+['"]/g);
    assert.equal(bad, null, `${rel} still contains query-fragmented import: ${bad}`);
  }

  for (const entry of ['index.html', 'index-webgpu.html']) {
    const html = fs.readFileSync(path.join(docsDir, entry), 'utf8');
    const m = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html);
    assert(m, `Missing importmap in ${entry}`);
    const map = JSON.parse(m[1]).imports;
    // one release string for every module (bumped together on each deploy so browsers drop cached files)
    const ver = map['./core.js'].split('?v=')[1];
    assert.match(ver, /^1\.0\.0-rc\.21(\.\d+)?$/);
    assert(html.includes(`./workspaces.js?v=${ver}`) && html.includes(`./engine.js?v=${ver}`), `${entry} entry scripts use ${ver}`);
    assert.match(map.three, /three@0\.180\.0/);
    assert.match(map['three/addons/'], /three@0\.180\.0/);
    for (const rel of jsFiles) {
      assert.equal(map[rel], `${rel}?v=${ver}`, `${entry} importmap missing ${rel}`);
    }
  }
});

test('RC21: O(1) rig scaling/tinting, IK orientation auto-unlock, live IK preview and leak-free Character Studio handles', () => {
  const cm = fs.readFileSync(path.join(docsDir, '3d/character-models.js'), 'utf8');
  const rt = fs.readFileSync(path.join(docsDir, '3d/retarget.js'), 'utf8');
  const eng = fs.readFileSync(path.join(docsDir, 'engine.js'), 'utf8');
  const ws = fs.readFileSync(path.join(docsDir, 'workspaces.js'), 'utf8');

  // rigKey excludes bodyScale and color so dragging scale/color updates in O(1)
  assert.match(cm, /export function rigKey\(spec\)\{return JSON\.stringify\(\[modelId\(spec\),bodyValues\(spec\.bodyProportions\),accessoryList\(spec\)\]\)\}/);
  assert.match(rt, /export function scaleRig\(rig, bodyScale = 1\)/);
  assert.match(rt, /geomBoundsCache/);
  assert.match(eng, /if\(r&&r\.key===key\)\{scaleRig\(r\.rig,a\.spec\.bodyScale\|\|1\);tintRig\(r\.rig,a\.spec\);return r\.rig\}/);

  // Precision IK: rotating rc5Rot unlocks rc5KeepOrientation; slider drags preview in 3D
  assert.match(eng, /p==='rc5Rot'&&\$\('rc5KeepOrientation'\)\.checked\)\$\('rc5KeepOrientation'\)\.checked=false/);
  assert.match(eng, /function previewIKSlide\(\)/);

  // Character Studio: ikGroup hidden on clearPreview/non-character tabs, presets + height badge + multi-joint IK wired
  assert.match(ws, /if\(ikGroup\)ikGroup\.visible=false/);
  assert.match(ws, /g\.visible=ikOn&&assetType==='character'/);
  assert.match(ws, /id='libHeightBadge'/);
  assert.match(ws, /id='bodyPresets'/);
  assert.match(ws, /IK_POLES=/);
  assert.match(ws, /IK_AIM=/);
});
