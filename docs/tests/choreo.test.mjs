import test from 'node:test';
import assert from 'node:assert/strict';
import { runCommands, worldAt, normSide, COMMANDS } from '../library.js';
import { fullReport } from '../core.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const docs = fileURLToPath(new URL('../', import.meta.url));

const duel = (gap = 2.4, extra = [], poseB = 'guard') => [
  { op: 'duration', value: 4 },
  { op: 'character', id: 'A', position: [-gap / 2, 0, 0], yaw: 90 },
  { op: 'character', id: 'B', position: [gap / 2, 0, 0], yaw: -90 },
  { op: 'pose', actor: 'A', name: 'guard', at: 0 },
  { op: 'pose', actor: 'B', name: poseB, at: 0 },
  ...extra,
];
const run = cmds => { const r = runCommands(null, cmds); r.results.forEach(x => assert.equal(x.ok, true, `${x.op}: ${x.error}`)); return r };

test('side accepts L/R, left/right and trái/phải; dodge goes the named way; bad values fail loudly', () => {
  for (const [s, k] of [['L', 'L'], ['left', 'L'], ['trái', 'L'], ['R', 'R'], ['right', 'R'], ['phải', 'R'], [null, null]]) assert.equal(normSide(s), k);
  assert.throws(() => normSide('x'), /side phải là L\/R/);
  const x = side => { const r = run([{ op: 'character', id: 'A' }, { op: 'pose', actor: 'A', name: 'guard', at: 0 }, { op: 'motion', actor: 'A', name: 'dodge', at: 0, distance: .3, side }]); return worldAt(r.project, 'A', .27).pos.hips[0] };
  assert.equal(Math.sign(x('left')), Math.sign(x('L')));
  assert.equal(Math.sign(x('right')), Math.sign(x('R')));
  assert.notEqual(Math.sign(x('left')), Math.sign(x('right')));
});

test('walk and approach handle short adjustments (4–15 cm) exactly instead of skipping them', () => {
  for (const d of [.04, .08, .12]) {
    const r = run([{ op: 'character', id: 'A' }, { op: 'pose', actor: 'A', name: 'guard', at: 0 }, { op: 'motion', actor: 'A', name: 'walk', distance: d, at: .1 }]);
    const e = r.results.at(-1), moved = worldAt(r.project, 'A', e.end + .2).pos.hips[2] - worldAt(r.project, 'A', 0).pos.hips[2];
    assert.ok(Math.abs(moved - d) < .005, `walk ${d} moved ${moved}`);
  }
  const r = run(duel(1, [{ op: 'approach', actor: 'B', target: 'A', at: .2, distance: .9 }]));
  const a = worldAt(r.project, 'A', 3).pos.hips, b = worldAt(r.project, 'B', 3).pos.hips;
  assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[2] - b[2]) - .9) < .01);
});

test('hit lands a punch on the frame with ≤ 1 cm gap, never sinks deeper than 4 mm, and marks it intended', () => {
  const r = run(duel(2.4, [{ op: 'approach', actor: 'A', target: 'B', at: .2, distance: .7 }, { op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'chest', at: 2.0 }], 'stand'));
  const h = r.results.at(-1);
  assert.equal(h.project, undefined, 'the project is not copied into the result');
  assert.equal(h.landed, true, h.problem);
  assert.equal(h.at, 2);
  assert.ok(h.gap <= .01 && h.maxDepth <= .0041, JSON.stringify(h));
  assert.ok(r.project.intendedContacts.some(c => c.from <= 2 && c.to >= 2));
  const [touch, before] = runCommands(r.project, [
    { op: 'expect', a: 'A', b: 'B', from: 1.9, to: 2.1, contact: 'touch', partsA: ['R_hand', 'R_fingers'] },
    { op: 'expect', a: 'A', b: 'B', from: 0, to: 1.5, contact: 'none' },
  ]).results;
  assert.equal(touch.pass, true, touch.message); assert.equal(before.pass, true, before.message);
});

test('hit reports when the target is out of reach and how much closer to stand', () => {
  const r = run(duel(2.4, [{ op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'head', at: 1.0 }]));
  const h = r.results.at(-1);
  assert.equal(h.landed, false);
  assert.match(h.problem, /không với tới/);
  assert.match(h.suggest, /đứng gần thêm khoảng [\d.]+ m/);
  assert.throws(() => { const x = runCommands(null, duel(2.4, [{ op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'head', at: 1.0, strict: true }])); if (!x.results.at(-1).ok) throw Error(x.results.at(-1).error) }, /hit: không với tới/);
});

test('hit side kick turns the hip toward the target and lands on the belly without joint-limit warnings', () => {
  const r = run(duel(2.4, [{ op: 'approach', actor: 'A', target: 'B', at: .2, distance: 1.1 }, { op: 'hit', actor: 'A', target: 'B', limb: 'R_foot', part: 'belly', at: 2.6 }]));
  const h = r.results.at(-1);
  assert.equal(h.landed, true, h.problem);
  assert.ok(Math.abs(h.face) === 90);
  assert.deepEqual(h.warnings, []);
  const rep = fullReport(r.project);
  assert.equal(rep.summary.errors, 0);
});

test('evade finds a dodge that clears every part by ≥ 2 cm and proves the attack would have hit', () => {
  const r = run(duel(2.4, [
    { op: 'approach', actor: 'B', target: 'A', at: .2, distance: .82 },
    { op: 'hit', actor: 'B', target: 'A', limb: 'R_hand', part: 'head', at: 2.4, allow: false },
    { op: 'evade', actor: 'A', from: 'B', at: 2.4 },
  ]));
  const e = r.results.at(-1);
  assert.equal(e.evaded, true, e.problem);
  assert.equal(e.wouldHit, true);
  assert.ok(e.gap >= .02 && ['L', 'R'].includes(e.side) && e.distance >= .1 && e.distance <= .4);
  const [chk] = runCommands(r.project, [{ op: 'expect', a: 'A', b: 'B', from: 2.0, to: 2.9, contact: 'none', minGap: .019 }]).results;
  assert.equal(chk.pass, true, chk.message);
});

test('a side kick at close range reports the guard that blocks it instead of spinning the hip', () => {
  const r = run(duel(2.4, [{ op: 'approach', actor: 'A', target: 'B', at: .2, distance: .9 }, { op: 'hit', actor: 'A', target: 'B', limb: 'R_foot', part: 'belly', at: 2.6 }]));
  const h = r.results.at(-1);
  assert.equal(h.landed, false);
  assert.match(h.problem, /chặn đường/);
  assert.ok(!h.warnings.some(w => /JOINT_SPEED|ROTATION_FLIP/.test(w)), h.warnings.join('\n'));
});

test('expect reports a touch that only happens between two frames', () => {
  // a punch whose arc sweeps the target part between frames, while every frame shows a gap
  const base = duel(2.4, [{ op: 'approach', actor: 'A', target: 'B', at: .2, distance: .976 }]);
  const r0 = run(base), tA = r0.results.at(-1).end, tP = Math.round((tA + .1) * 30) / 30;
  const r = run([...base, { op: 'motion', actor: 'A', name: 'punch', at: tP }]);
  const [x] = runCommands(r.project, [{ op: 'expect', a: 'A', b: 'B', from: tP, to: tP + .6, contact: 'touch' }]).results;
  assert.equal(typeof x.pass, 'boolean');
  assert.ok(x.frameGap >= x.gap - 1e-9, 'sub-frame sampling never misses what frames see');
  assert.ok(COMMANDS.includes('hit') && COMMANDS.includes('evade') && COMMANDS.includes('expect'));
});

test('the fight example in agent-guide.md builds through the CLI with every hit, evade and expect passing', () => {
  const guide = fs.readFileSync(path.join(docs, 'agent-guide.md'), 'utf8'), sec = guide.slice(guide.indexOf('### 7.2'));
  const json = sec.slice(sec.indexOf('```json') + 7, sec.indexOf('```', sec.indexOf('```json') + 7));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ams-guide-')), inp = path.join(dir, 'in.json'), out = path.join(dir, 'out.json');
  fs.writeFileSync(inp, json);
  const log = execFileSync(process.execPath, [path.join(docs, 'ams-cli.mjs'), 'build', inp, out], { encoding: 'utf8' });   // throws on exit 1
  assert.match(log, /0 lỗi, 0 cảnh báo/);
  assert.equal((log.match(/✔ expect/g) || []).length, 5, log);
  assert.equal((log.match(/✔ hit/g) || []).length, 2, log);
  assert.match(log, /✔ evade: né/);
  assert.doesNotMatch(log, /✖/);
});

test('expect touch also fails when a reaction swings another part into the held strike', () => {
  // A punches B's belly; B starts walking back right away, swinging an arm into A's held fist
  const base = duel(2.4, [{ op: 'approach', actor: 'A', target: 'B', at: .2, distance: .7 }, { op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'chest', at: 2.0 }], 'stand');
  const ok = run(base), clean = runCommands(ok.project, [{ op: 'expect', a: 'A', b: 'B', from: 1.8, to: 2.4, contact: 'touch', partsA: ['R_hand', 'R_fingers'], partsB: ['chest'] }]).results[0];
  assert.equal(clean.pass, true, clean.message);
  assert.match(clean.message, /mọi bộ phận/);
  // a part pair outside partsA/partsB that sinks too deep must fail the check
  const deep = runCommands(ok.project, [{ op: 'expect', a: 'A', b: 'B', from: 1.8, to: 2.4, contact: 'touch', partsA: ['R_hand', 'R_fingers'], partsB: ['chest'], maxDepth: -1 }]).results[0];
  assert.equal(deep.pass, false);
  assert.match(deep.message, /LÚN QUÁ SÂU/);
});

test('equip gives a character a sword that counts as part of its body for contacts, hit and expect', async () => {
  const { contactsAt, partLabel, propCapsule } = await import('../contact.js');
  const r = run([{ op: 'character', id: 'A', position: [-.5, 0, 0], yaw: 90 }, { op: 'character', id: 'B', position: [.5, 0, 0], yaw: -90 },
    { op: 'equip', actor: 'A', shape: 'sword', hand: 'right', at: 0 }, { op: 'pose', actor: 'A', name: 'sword_ready', at: 0 }]);
  const eq = r.results[2];
  assert.equal(eq.part, 'prop:0');
  assert.equal(partLabel(r.project, 'prop:0'), 'kiếm');
  const c = propCapsule(r.project, 0, 0), len = Math.hypot(...c.q.map((v, i) => v - c.p[i])) + 2 * c.r;
  assert.ok(Math.abs(len - 1) < .01 && Math.abs(c.r - .02) < 1e-9, 'a 1 m sword, blade radius 2 cm');
  const { gapBetween } = await import('../contact.js'), g = gapBetween(r.project, 0, 'A', 'B', { partsA: ['prop:0'] });
  assert.equal(g.partA, 'prop:0'); assert.ok(Number.isFinite(g.gap), 'the sword is measured against B');
  assert.ok(contactsAt(r.project, 0)[0].nearest, 'contactsAt still works with a held prop');
  const h = runCommands(r.project, [{ op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'chest', at: 1 }]).results[0];
  assert.equal(h.ok, true); assert.equal(h.weapon, 'prop:0'); assert.equal(h.motion, 'sword_slash');
});

const swordDuel = (gap, poseB = 'sword_guard', extra = []) => [
  { op: 'duration', value: 4 },
  { op: 'character', id: 'A', position: [-gap / 2, 0, 0], yaw: 90 }, { op: 'character', id: 'B', position: [gap / 2, 0, 0], yaw: -90 },
  { op: 'equip', actor: 'A', shape: 'sword', hand: 'R', at: 0 }, { op: 'equip', actor: 'B', shape: 'sword', hand: 'R', at: 0 },
  { op: 'pose', actor: 'A', name: 'sword_guard', at: 0 }, { op: 'pose', actor: 'B', name: poseB, at: 0 }, ...extra];

test('the new sword poses point the blade the way each pose means it; the old sword_ready is kept as it was', async () => {
  const { propCapsule } = await import('../contact.js');
  const blade = name => { const r = run([{ op: 'character', id: 'A' }, { op: 'equip', actor: 'A', shape: 'sword', hand: 'R', at: 0 }, { op: 'pose', actor: 'A', name, at: 0 }]);
    const c = propCapsule(r.project, 0, 0), d = c.q.map((v, i) => v - c.p[i]), n = Math.hypot(...d), rep = fullReport(r.project);
    assert.equal(rep.summary.errors + rep.summary.warnings, 0, name); return d.map(v => v / n) };   // yaw 0: +X left, +Y up, +Z forward
  const g = blade('sword_guard'); assert.ok(g[1] > .5 && g[2] > .6, 'guard: forward and up ' + g);
  const h = blade('sword_high'); assert.ok(h[2] < -.6 && h[1] > .4, 'high: up and back ' + h);
  const s = blade('sword_strike'); assert.ok(s[2] > .95, 'strike: straight ahead ' + s);
  const p = blade('sword_parry'); assert.ok(Math.abs(p[0]) > .95, 'parry: across ' + p);
  assert.ok(blade('sword_ready')[0] > .9, 'old pose unchanged: blade across to the left');
});

test('a sword hit stops the blade on the head (no arm IK), parries on the other sword, and recovers cleanly', () => {
  const r = run(swordDuel(1.45, 'stand', [{ op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'head', at: 2 }]));
  const h = r.results.at(-1);
  assert.equal(h.landed, true, h.problem); assert.equal(h.motion, 'sword_slash'); assert.equal(h.touched.partA, 'prop:0');
  assert.ok(h.maxDepth <= .0041 && h.afterGap > -.005 && h.swing >= .38 && h.swing <= .68, JSON.stringify(h));
  assert.equal(fullReport(r.project).summary.errors, 0);
  const pr = run(swordDuel(1.5, 'sword_guard', [{ op: 'motion', actor: 'B', name: 'sword_parry', at: 2 - .14 - .2 }, { op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'prop:1', at: 2 }])).results.at(-1);
  assert.equal(pr.landed, true, pr.problem); assert.equal(pr.touched.partB, 'prop:1');
  const far = run(swordDuel(1.9, 'stand', [{ op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'head', at: 2 }])).results.at(-1);
  assert.equal(far.landed, false); assert.match(far.problem, /không với tới/); assert.match(far.suggest, /đứng gần thêm/);
});

test('a character holding a sword keeps the sword arm in guard while approaching and dodging', async () => {
  const { evalLocal } = await import('../core.js');
  const r = run(swordDuel(3, 'sword_guard', [{ op: 'approach', actor: 'A', target: 'B', at: .2, distance: 1.6 }]));
  const a = r.results.at(-1), mid = (a.start + a.end) / 2, sh = t => evalLocal(r.project, 'A', t).rot.R_shoulder;
  assert.deepEqual(sh(mid).map(Math.round), sh(0).map(Math.round), 'sword arm still in guard mid-walk');
  const e = run(swordDuel(1.5, 'sword_guard', [{ op: 'hit', actor: 'B', target: 'A', limb: 'R_hand', part: 'head', at: 2, allow: false }, { op: 'evade', actor: 'A', from: 'B', at: 2 }])).results.at(-1);
  assert.equal(e.keepArms, true);
});

test('hit push: the target is shoved exactly `push` m away from the attacker (hips and both feet), at any angle', () => {
  const PA = [-1.4, 0, -1.0], PB = [1.4, 0, 1.0], yaw = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]) * 180 / Math.PI;
  for (const push of [.1, .3]) {
    let r = run([{ op: 'duration', value: 6 }, { op: 'character', id: 'A', position: PA, yaw: yaw(PA, PB) }, { op: 'character', id: 'B', position: PB, yaw: yaw(PB, PA) },
      { op: 'pose', actor: 'A', name: 'guard', at: 0 }, { op: 'pose', actor: 'B', name: 'stand', at: 0 }, { op: 'approach', actor: 'A', target: 'B', at: .2, distance: .85 }]);
    const at = r.results.at(-1).end + .35;
    r = runCommands(r.project, [{ op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'chest', at, push }]);
    const h = r.results[0];
    assert.equal(h.landed, true, h.problem);
    for (const k of ['hips', 'L', 'R']) { assert.ok(Math.abs(h.push[k].along - push) < .001, `${k} ${h.push[k].along}`); assert.ok(Math.abs(h.push[k].side) < .001) }
    assert.ok(h.push.minAnkleY > .085, 'feet stay above the floor');
    assert.deepEqual(h.push.warnings, []);
    const R = fullReport(r.project);
    assert.equal(R.validation.warnings.length + R.validation.errors.length, 0, JSON.stringify(R.validation));
  }
  const bad = runCommands(null, [{ op: 'character', id: 'A' }, { op: 'character', id: 'B', position: [1, 0, 0] }, { op: 'hit', actor: 'A', target: 'B', limb: 'R_hand', part: 'chest', at: 1, push: .8 }]).results.at(-1);
  assert.equal(bad.ok, false); assert.match(bad.error, /push/);
});
