import test from 'node:test';
import assert from 'node:assert/strict';
import { runCommands } from '../library.js';
import { propTransform } from '../core.js';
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
  const sit = scene([{ op: 'motion', actor: 'A', name: 'sit_down', at: .2 }, { op: 'object', name: 'Ghế', shape: 'chair', position: [0, .45, .041] }]);
  for (const t of [1.5, 2, 2.5, 3]) assert.deepEqual(objHits(sit, t), [], `seated at ${t}s`);
  const plainBox = structuredClone(sit); delete plainBox.objects[0].shape;
  assert.ok(objHits(plainBox, 2.5)[0].depth > .3, 'the same chair as a solid box would report ~33 cm');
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
