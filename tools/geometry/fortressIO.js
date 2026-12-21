import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco from 'draco3d';
import * as T from 'three';
import { MeshBVH } from 'three-mesh-bvh';

export async function readKeep() {
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() });
  const d = await io.read('public/models/orcarena.glb');
  const mesh = d
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === 'fortress')
    .getMesh();
  const pieces = [];
  for (const p of mesh.listPrimitives()) {
    const flame = p.getMaterial().getName().includes('__e');
    const pos = p.getAttribute('POSITION'),
      colors = p.getAttribute('COLOR_0'),
      index = p.getIndices().getArray();
    const xyz = Array.from({ length: pos.getCount() }, (_, i) => pos.getElement(i, []));
    const rgb = xyz.map((_, i) => colors.getElement(i, []).slice(0, 3));
    // Weld coincident positions for connected-component selection only. Keep the original face splits.
    const roots = xyz.map((_, i) => i),
      seen = new Map();
    const root = (i) => (roots[i] === i ? i : (roots[i] = root(roots[i])));
    xyz.forEach((q, i) => {
      const k = q.join(',');
      if (seen.has(k)) roots[i] = seen.get(k);
      else seen.set(k, i);
    });
    for (let i = 0; i < index.length; i += 3) {
      const a = root(index[i]);
      roots[root(index[i + 1])] = a;
      roots[root(index[i + 2])] = a;
    }
    const groups = new Map();
    for (const i of index) {
      const k = root(i);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(i);
    }
    for (const ids of groups.values()) {
      const lo = [Infinity, Infinity, Infinity],
        hi = lo.map((x) => -x);
      for (const i of ids)
        for (let j = 0; j < 3; j++) {
          lo[j] = Math.min(lo[j], xyz[i][j]);
          hi[j] = Math.max(hi[j], xyz[i][j]);
        }
      pieces.push({ lo, hi, center: lo.map((v, i) => (v + hi[i]) / 2), ids, xyz, rgb, flame });
    }
  }
  return pieces;
}

export function surface() {
  const P = [],
    C = [],
    I = [];
  function vertex(p, c) {
    P.push(...p);
    C.push(...c);
    return P.length / 3 - 1;
  }
  function face(v, c) {
    const start = P.length / 3;
    for (const p of v) vertex(p, c);
    for (let i = 2; i < v.length; i++) I.push(start, start + i - 1, start + i);
  }
  function copy(part, transform, color) {
    const map = new Map();
    for (const id of part.ids) {
      if (!map.has(id)) map.set(id, vertex(transform(...part.xyz[id]), color(part.rgb[id])));
      I.push(map.get(id));
    }
  }
  function geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  }
  return { face, copy, geometry };
}

// Batch-only ambient occlusion. The browser sees vertex colours, never the ray tracer.
export function shade(g, lights, samples = 10) {
  const bvh = new MeshBVH(g),
    { position: p, normal: n, color: c } = g.attributes;
  const ray = new T.Ray(),
    normal = new T.Vector3();
  const dirs = Array.from({ length: samples }, (_, i) => {
    const y = (i + 0.5) / samples,
      r = Math.sqrt(1 - y * y);
    return new T.Vector3(Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r);
  });
  const sun = new T.Vector3(-0.68, 1, 0.38).normalize();
  for (let i = 0; i < p.count; i++) {
    normal.fromBufferAttribute(n, i);
    const o = ray.origin.fromBufferAttribute(p, i).addScaledVector(normal, 0.033);
    let occlusion = 0,
      total = 0;
    for (const dir of dirs) {
      const weight = normal.dot(dir);
      if (weight < 0.01) continue;
      total += weight;
      ray.direction.copy(dir);
      const hit = bvh.raycastFirst(ray, T.DoubleSide, 0.01, 12);
      if (hit) occlusion += weight * (1 - hit.distance / 12);
    }
    ray.direction.copy(sun);
    const lit = normal.dot(sun) > 0 && !bvh.raycastFirst(ray, T.DoubleSide, 0.025, 85);
    const ao = (1 - (0.61 * occlusion) / (total + 0.18)) * (lit ? 1.16 : 0.75);
    let warm = 0;
    for (const [x, y, z, r] of lights) {
      const d = ((x - o.x) ** 2 + (y - o.y) ** 2 + (z - o.z) ** 2) / (r * r);
      if (d < 1) warm += 0.64 * (1 - Math.sqrt(d)) ** 2;
    }
    c.setXYZ(i, c.getX(i) * ao + warm, c.getY(i) * ao + warm * 0.31, c.getZ(i) * ao + warm * 0.028);
  }
}

export async function writeKeep(geo, fire, file = 'public/models/orc-citadel.glb', name = 'fortress') {
  const doc = new Document(),
    buf = doc.createBuffer(),
    mesh = doc.createMesh(name);
  doc.createScene().addChild(doc.createNode(name).setMesh(mesh));
  const a = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buf);
  for (const [g, flag] of [
    [geo, 'f0.52'],
    [fire, 'e1.0'],
  ]) {
    const pr = doc.createPrimitive().setMaterial(doc.createMaterial(name + '__' + flag).setDoubleSided(true));
    for (const [attrib, name] of [
      ['position', 'POSITION'],
      ['color', 'COLOR_0'],
      ['normal', 'NORMAL'],
    ]) {
      const arr = g.attributes[attrib].array;
      if (!arr.every(Number.isFinite)) throw Error('Invalid ' + attrib);
      pr.setAttribute(name, a('VEC3', attrib === 'color' ? arr.map((x) => Math.min(1, x)) : arr));
    }
    mesh.addPrimitive(pr.setIndices(a('SCALAR', g.index.array)));
    console.log(flag, g.index.count / 3, 'triangles', g.attributes.position.count, 'vertices');
  }
  doc
    .createExtension(KHRDracoMeshCompression)
    .setRequired(true)
    .setEncoderOptions({ quantizationBits: { POSITION: 16, NORMAL: 10, COLOR: 11 } });
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({ 'draco3d.encoder': await draco.createEncoderModule() });
  await io.write(file, doc);
}
