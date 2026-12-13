import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { StagHerd } from '../src/stag.js';

const keys = ['stagBody', 'stagHead', 'stagUpper', 'stagShin', 'stagHoof'];
const assets = Object.fromEntries(keys.map(k => [k, new THREE.BufferGeometry()]));
const slope = (x, z) => x * .12 - z * .06;
const camera = new THREE.Vector3(0, 1, 2);
const animal = { x: 0, z: 2, r: 2, w: 1, s: 1, p: 0 };

for (const w of [-1, 1]) {
  test(`Foot contact and joint continuity on a slope, direction ${w}`, () => {
    const group = new THREE.Group();
    const herd = new StagHerd(group, assets, 1, slope);
    const matrix = new THREE.Matrix4();
    function point(key, i, y = 0) {
      group.getObjectByName(key).getMatrixAt(i, matrix);
      return new THREE.Vector3(0, y, 0).applyMatrix4(matrix);
    }
    const previous = [];
    for (let frame = 0; frame < 400; frame++) {
      herd.begin();
      const angle = frame * .01 * .35 * w / animal.r;
      assert(herd.put(camera, { ...animal, w }, angle, 1, 0xb97a48));
      herd.end();
      for (let i = 0; i < 4; i++) {
        const foot = point('stagHoof', i);
        const lift = foot.y - slope(foot.x, foot.z);
        assert(lift >= -1e-6);
        assert(point('stagUpper', i, -.18).distanceTo(point('stagShin', i)) < 1e-6);
        assert(point('stagShin', i, -.18).distanceTo(point('stagHoof', i, .03)) < 1e-6);
        const phase = (frame + [0, 50, 25, 75][i]) % 100;
        if (phase <= 60) {
          assert(Math.abs(lift) < 1e-6);
          if (frame && phase) assert(previous[i].distanceTo(foot) < 1e-6);
        } else assert(lift > 0);
        previous[i] = foot;
      }
    }
  });
}

test('Fall back to the simple model outside detail range or without assets', () => {
  const group = new THREE.Group();
  const herd = new StagHerd(group, assets, 1, slope);
  assert(herd.put(camera, animal, 0, 1, 0xffffff));
  herd.end();
  herd.begin();
  assert(!herd.put(new THREE.Vector3(0, 90, 0), animal, 0, 1, 0xffffff));
  herd.end();
  assert(group.children.every(m => !m.visible));
  assert(!new StagHerd(group, {}, 1).put(camera, animal, 0, 1, 0xffffff));
});
