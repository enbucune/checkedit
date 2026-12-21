import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco from 'draco3d';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { court, floorAt, bays } from '../src/orc/courtPlan.js';
import { fileURLToPath } from 'node:url';

test('Hai sân có đường đi liên tục qua 20 bậc và thang sườn tây', () => {
  assert.equal(floorAt(0, 10), court.upper);
  assert.equal(floorAt(0, 42), court.lower);
  assert.equal(floorAt(53, 20), null);
  assert.equal(bays[0][0], -52);
  assert.equal(bays.at(-1)[1], 52);
  for (let i = 1; i < bays.length; i++) assert.equal(bays[i - 1][1], bays[i][0]);
  for (let i = 0; i < court.steps; i++) assert.ok(Math.abs(floorAt(0, 26.3 + 0.6 * i) - (9.4 - 0.3 * i)) < 1e-5);
  assert.ok(Math.abs(floorAt(-0.2, 53) + 30.3) < 1e-5);
});

test('Dữ liệu GLB thực khớp cao độ sân, cầu thang và khoảng trống vào sảnh', async () => {
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() });
  const document = await io.read(fileURLToPath(new URL('../public/models/orc-citadel.glb', import.meta.url)));
  const node = document
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === 'fortress');
  const mesh = node.getMesh();
  const primitive = mesh.listPrimitives().find((p) => p.getMaterial().getName().includes('__f'));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(primitive.getAttribute('POSITION').getArray(), 3));
  geo.setIndex(new THREE.BufferAttribute(primitive.getIndices().getArray(), 1));
  assert.ok(geo.index.count / 3 < 180000);
  const tree = new MeshBVH(geo);
  const check = (x, z) => {
    const h = floorAt(x, z);
    const ray = new THREE.Ray(new THREE.Vector3(x, h + 1, z), new THREE.Vector3(0, -1, 0));
    const hit = tree.raycastFirst(ray, THREE.DoubleSide, 0, 2);
    assert.ok(hit && Math.abs(hit.point.y - h) < 0.14, JSON.stringify({ x, z, h, actual: hit?.point.y }));
  };
  for (let k = 0; k < 20; k++) {
    check(1.5, 26.3 + 0.6 * k);
    check(-53, 44.225 + 0.45 * k);
  }
  for (let k = 0; k < 40; k++) check(-47.4 + 1.2 * k, 53.5);
  for (const x of [-38, -27, -12, 0, 12, 27, 38]) check(x, 34);
  for (const x of [-22, -4, 0, 4, 22]) check(x, 18.2);
  const ray = new THREE.Ray(new THREE.Vector3(0, 11.5, 25), new THREE.Vector3(0, 0, -1));
  assert.equal(tree.raycastFirst(ray, THREE.DoubleSide, 0, 24), null);
});
