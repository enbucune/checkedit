import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco from 'draco3d';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { fileURLToPath } from 'node:url';
import { ground, stairs, door } from '../src/orc/royalPlan.js';
test('Lối giữa thông từ cửa đến thềm, hai cánh bệ đều cao bằng bậc cuối', () => {
  assert.equal(ground(0, 0), 0);
  assert.equal(ground(0, -31.98), 0);
  for (const x of [-8, 0, 8]) assert.equal(ground(x, -42), 5.04);
  assert.equal(ground(7, -38), 0);
});
test('Hình học đại sảnh khớp cả 24 bậc và không chắn hướng nhìn từ cửa đến ngai', async () => {
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() });
  const document = await io.read(fileURLToPath(new URL('../public/models/orc-throne.glb', import.meta.url)));
  const node = document
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === 'orcThrone');
  const mesh = node.getMesh();
  const primitive = mesh.listPrimitives().find((p) => p.getMaterial().getName().includes('__f'));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(primitive.getAttribute('POSITION').getArray(), 3));
  geo.setIndex(new THREE.BufferAttribute(primitive.getIndices().getArray(), 1));
  assert.ok(geo.index.count / 3 < 190000);
  const tree = new MeshBVH(geo);
  const check = (x, z) => {
    const h = ground(x, z);
    const ray = new THREE.Ray(new THREE.Vector3(x, h + 1, z), new THREE.Vector3(0, -1, 0));
    const hit = tree.raycastFirst(ray, THREE.DoubleSide, 0, 2);
    assert.ok(hit && Math.abs(hit.point.y - h) < 0.14, JSON.stringify({ x, z, h, actual: hit?.point.y }));
  };
  for (let i = 0; i < stairs.count; i++) check(0.47, -32 - (i + 0.5) * 0.4);
  for (let z = 1; z < 32; z++) check(0.47, -z);
  check(0, -42);
  geo.computeBoundingBox();
  assert.ok(geo.boundingBox.max.z <= door.z + 0.01, 'sảnh lấn ra hầm cổng');
  // cửa thông: từ giữa sảnh nhìn thẳng ra hầm cổng không vướng gì
  for (const x of [-0.85, 0, 0.85])
    for (const y of [0.4, 0.75]) {
      const ray = new THREE.Ray(new THREE.Vector3(x * door.half, y * door.height, -2), new THREE.Vector3(0, 0, 1));
      assert.equal(tree.raycastFirst(ray, THREE.DoubleSide, 0, 12), null, `cửa bị chắn tại ${x}, ${y}`);
    }
  const dir = new THREE.Vector3(0, 6.35, -42).normalize();
  assert.equal(tree.raycastFirst(new THREE.Ray(new THREE.Vector3(0, 2.3, 0), dir), THREE.DoubleSide, 0, 41), null);
});
