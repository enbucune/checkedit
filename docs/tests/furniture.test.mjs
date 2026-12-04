import test from 'node:test';
import assert from 'node:assert/strict';
import { runCommands } from '../library.js';
import { propTransform, evalPose, fk } from '../core.js';
import { collisionAt, objectBoxes } from '../motion-polish.js';
import { PROP_PARTS, propModel } from '../prop-models.js';

const objHits = (p, t) => collisionAt(p, 'A', t, { self: false }).filter(h => h.kind === 'object');
const scene = cmds => runCommands(null, [{ op: 'duration', value: 3 }, { op: 'character', id: 'A', position: [0, 0, 0], yaw: 0 }, ...cmds]).project;

test('table and chair: the 3D model and the collision boxes are the same pieces, inside the object box', () => {
  for (const shape of ['table', 'chair']) {
    for (const pt of PROP_PARTS[shape]) for (let k = 0; k < 3; k++) {
      assert.ok(pt.c[k] - pt.s[k] / 2 >= -.5 - 1e-9 && pt.c[k] + pt.s[k] / 2 <= .5 + 1e-9, `${shape} ${pt.name} stays in the unit box`);
    }
    const xs = propModel(shape).flatMap(m => m.positions);
    for (let k = 0; k < 3; k++) {
      const v = xs.filter((_, i) => i % 3 === k);
      assert.ok(Math.abs(Math.min(...v) + .5) < 1e-6 && Math.abs(Math.max(...v) - .5) < 1e-6, `${shape} model fills the box on axis ${k} (no rescale)`);
    }
  }
  assert.deepEqual(PROP_PARTS.table.map(p => p.name), ['mặt bàn', 'chân bàn', 'chân bàn', 'chân bàn', 'chân bàn']);
});

test('sitting on a chair and standing with the feet under a table are no longer false collisions; real hits still are', () => {
  const sit = scene([{ op: 'motion', actor: 'A', name: 'sit_down', at: .2 }, { op: 'object', name: 'Ghế', shape: 'chair', position: [0, .45, -.35] }]);
  for (const t of [1.5, 2, 2.5, 3]) assert.deepEqual(objHits(sit, t), [], `seated at ${t}s`);
  const plainBox = structuredClone(sit); delete plainBox.objects[0].shape;
  assert.ok(objHits(plainBox, 2.5)[0].depth > .2, 'the same chair as a solid box would report a deep hit');
  assert.deepEqual(objHits(scene([{ op: 'object', name: 'Bàn', shape: 'table', position: [0, .375, .45] }]), 0), [], 'toes under the table top');
  const punch = scene([{ op: 'pose', actor: 'A', name: 'punch', at: 0 }, { op: 'object', name: 'Bàn', shape: 'table', size: [1.2, 1.35, .7], position: [0, .675, .75] }]);
  const h = objHits(punch, 0);
  assert.equal(h[0].part, 'mặt bàn'); assert.ok(h[0].depth > .03);
});

test('furniture pieces follow the object rotation and size', () => {
  const p = scene([{ op: 'object', name: 'Bàn', shape: 'table', position: [3, .375, 0] }]);
  p.tracks.push({ actor: '@object:0', joint: '$root', axis: 'ry', keys: [[0, 90]] });
  const legs = objectBoxes(p.objects[0], propTransform(p, 0, 0)).filter(b => b.part === 'chân bàn');
  for (const b of legs) { assert.ok(Math.abs(Math.abs(b.pos[0] - 3) - .29) < .01); assert.ok(Math.abs(Math.abs(b.pos[2]) - .54) < .01) }
  const top = objectBoxes(p.objects[0], propTransform(p, 0, 0))[0];
  assert.ok(Math.abs(top.pos[1] - (.75 - .02)) < 1e-3, 'table top 4 cm thick, top face at 75 cm');
});

test('sit_down / stand_up: feet planted, hips travel back onto the seat, the actor really stands up again', () => {
  const p = runCommands(null, [{ op: 'duration', value: 4.5 }, { op: 'character', id: 'A', position: [1, 0, 2], yaw: 90 },
    { op: 'object', name: 'Ghế', shape: 'chair', position: [1 - .35, .45, 2], size: [.45, .9, .45] },
    { op: 'motion', actor: 'A', name: 'sit_down', at: .2 }, { op: 'motion', actor: 'A', name: 'stand_up', at: 2.2 }]).project;
  p.tracks.push({ actor: '@object:0', joint: '$root', axis: 'ry', keys: [[0, 90]] });
  const W = t => fk(evalPose(p, 'A', t)).pos, a0 = W(0);
  for (let t = 0; t <= 4.5; t += 1 / 60) {
    const w = W(t);
    for (const k of ['L_ankle', 'R_ankle']) assert.ok(Math.hypot(w[k][0] - a0[k][0], w[k][2] - a0[k][2]) < 1e-3, `${k} does not slide at ${t.toFixed(2)}s`);
    assert.deepEqual(objHits(p, t), [], `no chair penetration at ${t.toFixed(2)}s`);
  }
  const seat = W(1.6).hips, end = W(4.5).hips;
  assert.ok(Math.abs(seat[0] - (1 - .239)) < .005 && seat[1] < .6, 'hips 24 cm back, down on the seat');
  const raised = structuredClone(p); raised.objects[0].position[1] += .01;
  assert.ok(objHits(raised, 1.6).some(h => h.part === 'mặt ghế'), 'seat gap under 1 cm: 1 cm higher seat touches');
  assert.ok(Math.abs(end[1] - a0.hips[1]) < 1e-3 && Math.abs(end[0] - a0.hips[0]) < 1e-3, 'stand_up returns to full height over the feet');
});
