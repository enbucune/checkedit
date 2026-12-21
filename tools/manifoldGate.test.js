import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import cache from '../src/orc/generated/gate.json' with { type: 'json' };
import { generateGate, gate } from './geometry/orcGate.js';
import { gateGeometry, attachGate } from '../src/orc/gate.js';

test('Manifold WASM tái tạo đúng dữ liệu đã lưu', async () => {
  assert.deepEqual(await generateGate(), cache);
  assert.throws(() => generateGate({...gate, panels: 0}), RangeError);
  const variant = await generateGate({...gate, panels: 9});
  assert.notEqual(variant[1].indices.length, cache[1].indices.length);
});

test('Khung vòm không chắn đường, có mặt trước và đúng định dạng shader Orc', () => {
  const geo = gateGeometry(cache);
  const n = geo.attributes.position.count;
  assert.ok(n > 0 && n / 3 < 3500);
  for (const key of ['position','normal','color','fx']) {
    assert.equal(geo.attributes[key].count, n);
    assert.ok(geo.attributes[key].array.every(Number.isFinite));
  }
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  const hit = (x,y) => new THREE.Raycaster(new THREE.Vector3(x,y,11),new THREE.Vector3(0,0,-1)).intersectObject(mesh).length;
  for (let i = -9; i <= 9; ++i) {
    const x = i * .3;
    for (let y = 9.8; y < 15.7 + Math.sqrt(9-x*x); y += .2) assert.equal(hit(x,y),0);
  }
  for (const x of [-3.4,3.4]) assert.ok(hit(x,12));
  assert.ok(hit(0,19.1));
});

test('Ghép một lần, khớp tọa độ và giữ nguyên mesh gốc khi tải cache lỗi', async () => {
  const fort = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),1);
  const original = fort.geometry;
  fort.setMatrixAt(0,new THREE.Matrix4().makeRotationY(.8).setPosition(22,8,-2));
  fort.setColorAt(0,new THREE.Color(0xffffff));
  await assert.rejects(attachGate(fort,async () => { throw Error('missing'); }));
  assert.equal(fort.children.length,0);
  const g = await attachGate(fort);
  assert.equal(await attachGate(fort), g);
  assert.equal(fort.children.length,1);
  assert.equal(fort.geometry,original);
  assert.deepEqual(g.instanceMatrix.array,fort.instanceMatrix.array);
  assert.deepEqual(g.instanceColor.array,fort.instanceColor.array);
  assert.equal(g.material,fort.material);
});
