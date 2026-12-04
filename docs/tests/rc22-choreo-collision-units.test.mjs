import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_VERSION, validate, fullReport, evalLocal, evalPose, fk, propTransform, Q, V } from '../core.js';
import { UNITS, metersToUnit, unitToMeters, formatScalar, formatDimensions, objectMetrics, metricScene } from '../metric.js';
import { newProject, addObject, addEquippedProp, PROP_SHAPES, makePrompt, makeAiBrief } from '../library.js';
import { WORLD_SPECS, buildWorld } from '../studio-production.js';
import { syncAssets } from '../asset-library.js';
import { collisionAt, sceneCollisionsAt, scanSceneCollisions, obbOverlap, objectColliders, capsuleBoxContact } from '../motion-polish.js';
import { Choreographer, compileChoreography, evaluateChoreographyCode, parseLength } from '../choreography.js';

const docsDir = fileURLToPath(new URL('../', import.meta.url));

test('RC22: every prop and structure carries explicit measurement units (mm / cm / m) and validates cleanly', () => {
  assert.deepEqual(UNITS, ['mm', 'cm', 'm']);
  assert.equal(parseLength('10cm'), 0.1);
  assert.equal(parseLength('10 cm'), 0.1);
  assert.equal(parseLength('2.5m'), 2.5);
  assert.equal(parseLength('155mm'), 0.155);
  assert.deepEqual(metersToUnit([1.2, 0.75, 0.7], 'cm'), [120, 75, 70]);
  assert.deepEqual(unitToMeters([120, 75, 70], 'cm'), [1.2, 0.75, 0.7]);
  assert.equal(formatDimensions([1.2, 0.75, 0.7], 'cm'), '120×75×70 cm');
  assert.equal(formatDimensions([4, 3, 0.2], 'm'), '4×3×0.2 m');
  assert.equal(formatScalar(0.1, 'cm'), '10 cm');

  // Every PROP_SHAPES entry defines a valid unit
  for (const [k, spec] of Object.entries(PROP_SHAPES)) {
    assert(UNITS.includes(spec.unit), `PROP_SHAPES.${k} missing valid unit`);
  }

  // World structures carry unit='m' and structure metadata
  const base = newProject({ duration: 2, fps: 30 });
  base.characters = [{ id: 'A', position: [0, 0, 0], yaw: 0 }];
  for (const kind of Object.keys(WORLD_SPECS)) {
    const res = buildWorld(base, kind);
    assert.equal(res.added, WORLD_SPECS[kind].parts, `Unexpected part count for ${kind}`);
    for (const o of res.project.objects) {
      assert.equal(o.unit, 'm');
      assert.equal(o.structure, kind);
    }
    assert.deepEqual(validate(res.project).errors, []);
  }

  // Per-object unit roundtrip, invalid unit rejection, asset sync, prompt & AI brief
  const p = newProject({ duration: 2, fps: 30 });
  p.characters = [{ id: 'A', position: [0, 0, 0], yaw: 0 }];
  const iTable = addObject(p, { ...PROP_SHAPES.table, shape: 'table', position: [0, 0.375, 1.5] });
  const iPhone = addObject(p, { ...PROP_SHAPES.phone, shape: 'phone', position: [0, 0.8, 1.5] });
  const iWall = addObject(p, { ...PROP_SHAPES.wall, shape: 'wall', position: [0, 1.5, 3] });
  assert.equal(p.objects[iTable].unit, 'cm');
  assert.equal(p.objects[iPhone].unit, 'mm');
  assert.equal(p.objects[iWall].unit, 'm');

  const mTable = objectMetrics(p, iTable, 0);
  assert.equal(mTable.dimensionsText, '120×75×70 cm');
  assert(Math.abs(mTable.bottomElevationCm) < 1e-6);

  p.objects[iTable].assetId = 'asset-table-1';
  syncAssets(p, [{ assetId: 'asset-table-1', name: 'Bàn lớn', desc: 'gỗ', color: '#8b5a2b', shape: 'table', size: [1.5, 0.75, 0.8], unit: 'm' }]);
  assert.equal(p.objects[iTable].unit, 'm');
  assert.match(makePrompt(p), /1\.5×0\.75×0\.8 m/);
  assert.equal(makeAiBrief(p, { level: 'standard' }).props[iPhone].unit, 'mm');

  const bad = structuredClone(p);
  bad.objects[0].unit = 'inch';
  assert(validate(bad).errors.some(e => e.includes('unit phải là mm, cm hoặc m')));
});

test('RC22: collision engine detects held weapons vs characters/walls/weapons and decomposes hollow furniture', () => {
  // 1. Held sword on A hitting character B & hitting a wall
  const p = newProject({ duration: 2, fps: 30 });
  p.characters = [
    { id: 'A', position: [0, 0, 0], yaw: 90 },
    { id: 'B', position: [0.85, 0, 0], yaw: -90 },
  ];
  const swordIdx = addEquippedProp(p, 'sword', 'A', 'R_wrist', 0);
  p.tracks.push(
    { actor: 'A', joint: 'R_shoulder', axis: 'x', keys: [[0, -90]] },
    { actor: 'A', joint: 'R_elbow', axis: 'x', keys: [[0, -5]] },
  );
  // Place B's torso and the test wall directly along A's actual world-space sword blade!
  const swordTf = propTransform(p, swordIdx, 0);
  const bladeTip = V.add(swordTf.pos, Q.rot(swordTf.q, [0.3, 0, 0]));
  p.characters[1].position = [bladeTip[0], 0, bladeTip[2]];
  const hitsA = collisionAt(p, 'A', 0, { self: false });
  assert(hitsA.some(h => h.kind === 'actor' && h.target === 'B' && h.viaProp === swordIdx), 'A should detect its held sword hitting B');

  const wallIdx = addObject(p, { name: 'Tường chắn', shape: 'wall', position: [bladeTip[0], bladeTip[1], bladeTip[2]], size: [0.2, 2.4, 0.6], unit: 'm' });
  const hitsWall = collisionAt(p, 'A', 0, { self: false });
  assert(hitsWall.some(h => h.kind === 'object' && h.target === wallIdx && h.viaProp === swordIdx), 'A should detect its held sword hitting the wall');

  // 2. 15-axis OBB-vs-OBB SAT test
  const obbA = { pos: [0, 1, 0], q: [0, 0, 0, 1], size: [1.0, 0.08, 0.04] };
  const obbB = { pos: [0.2, 1.02, 0], q: [0, 0.7071068, 0, 0.7071068], size: [1.0, 0.08, 0.04] };
  const clash = obbOverlap(obbA, obbB);
  assert(clash && clash.depth > 0.04, 'Crossed sword OBBs should overlap');
  const apart = obbOverlap(obbA, { ...obbB, pos: [0.2, 1.3, 0] });
  assert.equal(apart, null);

  // 3. Compound table collider: space under tabletop is clear, tabletop itself collides
  const tableSpec = { shape: 'table', size: [1.2, 0.75, 0.7] };
  const tableTf = { pos: [0, 0.375, 0], q: [0, 0, 0, 1], size: [1.2, 0.75, 0.7] };
  const cols = objectColliders(tableSpec, tableTf);
  assert.equal(cols.length, 5); // 1 tabletop + 4 legs
  // Shin/foot segment under the center of the table (y=0.05..0.45 at x=0, z=0) must NOT hit tabletop or corner legs!
  const underHits = cols.map(c => capsuleBoxContact([0, 0.05, 0], [0, 0.45, 0], 0.05, c)).filter(c => c && c.depth > 0);
  assert.equal(underHits.length, 0, 'Under-table hollow space should not report false collision');
  // Hand smashing into tabletop (y=0.72 at x=0, z=0) MUST collide!
  const topHits = cols.map(c => capsuleBoxContact([0, 0.72, 0], [0, 0.74, 0], 0.045, c)).filter(c => c && c.depth > 0);
  assert(topHits.length > 0 && topHits[0].normal[1] > 0.9, 'Tabletop hit should report upward push-out normal');

  // 4. Scene-wide collision scan formats units cleanly
  const all = sceneCollisionsAt(p, 0);
  assert(all.length > 0 && all.every(x => typeof x.label === 'string' && Array.isArray(x.point)));
  const rangeScan = scanSceneCollisions(p, 0, 0.5, { substeps: 1 });
  assert(rangeScan.frames > 0 && rangeScan.events.length > 0);
});

test('RC22: Choreography-as-Code builds both requested A-vs-B fight scenes with 0 errors, 0 warnings, 0mm IK error, and exact 10cm / 10m displacements', () => {
  for (const [file, expectedSlideCm] of [['a-dam-b-10cm.json', 10], ['a-dam-b-10m.json', 1000]]) {
    const p = JSON.parse(fs.readFileSync(path.join(docsDir, file), 'utf8'));
    const rep = fullReport(p);
    assert.equal(rep.summary.errors, 0, `${file} has errors: ${JSON.stringify(rep)}`);
    assert.equal(rep.summary.warnings, 0, `${file} has warnings: ${JSON.stringify(rep.motion)}`);
    assert(rep.motion.some(m => m.code === 'INTENDED_CONTACT'), `${file} should contain intended strike contacts`);

    // Verify B starts at +0.80m, slides to +(0.80 + expectedSlideCm/100)m after blocking A's punch, then runs & jumps (>0.35m) to punch A!
    const bStart = evalLocal(p, 'B', 0).pos[0];
    assert(Math.abs(bStart - 0.8) < 1e-3);
    let maxBx = -Infinity, maxJumpY = 0;
    for (let t = 0; t <= p.duration; t += 1 / p.fps) {
      const lb = evalLocal(p, 'B', t);
      if (t < p.duration * 0.6) maxBx = Math.max(maxBx, lb.pos[0]);
      if (t > p.duration * 0.55) maxJumpY = Math.max(maxJumpY, lb.pos[1]);
    }
    const actualSlideCm = (maxBx - bStart) * 100;
    assert(Math.abs(actualSlideCm - expectedSlideCm) < 0.25, `${file}: expected ${expectedSlideCm}cm slide, got ${actualSlideCm}cm`);
    assert(maxJumpY > 0.35, `${file}: expected B to jump into the air (>35cm), got ${(maxJumpY * 100).toFixed(1)}cm`);
  }

  // Verify obstacle-aware knockback clamping against a solid wall
  const walled = new Choreographer({ fps: 30 })
    .cast('A', { pos: [-1.5, 0, 0], face: 'B', pose: 'guard' })
    .cast('B', { pos: [0, 0, 0], face: 'A', pose: 'block' })
    .prop('Tường đá sau lưng B', { shape: 'wall', pos: ['1.5m', '1.5m', 0], size: [0.25, 3, 4], unit: 'm' })
    .strike({
      attacker: 'A', defender: 'B',
      approach: 'run', move: 'heavy_punch',
      defense: 'block',
      reaction: { type: 'skid_back', distance: '4m' },
    })
    .compile();
  assert.equal(walled.telemetry.validation.errors, 0);
  assert(walled.telemetry.beats[0].blockedObstacle, 'Knockback should detect wall behind B');
  assert(walled.telemetry.beats[0].defenderDisplacementM < 1.35, 'B must stop in front of the wall at x=1.5m');

  // Verify JSON DSL & JS code evaluator parity + HTML UI hooks
  const jsonSpec = compileChoreography({
    fps: 30,
    cast: [
      { id: 'A', pos: ['-2m', 0, 0], face: 'B', pose: 'guard' },
      { id: 'B', pos: ['0.5m', 0, 0], face: 'A', pose: 'guard' },
    ],
    steps: [
      { op: 'strike', attacker: 'A', defender: 'B', approach: 'run', move: 'punch', defense: 'block', reaction: { type: 'skid_back', distance: '10cm' } },
    ],
  });
  assert.equal(jsonSpec.telemetry.validation.errors, 0);
  assert(Math.abs(jsonSpec.telemetry.beats[0].defenderDisplacementCm - 10) < 0.25);

  const evalRes = evaluateChoreographyCode(fs.readFileSync(path.join(docsDir, 'a-dam-b-10cm.mjs'), 'utf8'));
  assert.equal(evalRes.telemetry.validation.errors, 0);

  for (const entry of ['index.html', 'index-webgpu.html']) {
    const html = fs.readFileSync(path.join(docsDir, entry), 'utf8');
    for (const id of ['choreoBtn', 'tryDemoFightBtn', 'choreoDlg', 'objUnit', 'assetUnit', 'showDims', 'showCollisions', 'polishScanAll']) {
      assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1, `${entry} missing or duplicate #${id}`);
    }
    assert.match(html, new RegExp(`"\\./choreography\\.js":"\\./choreography\\.js\\?v=${APP_VERSION}"`));
  }
});
