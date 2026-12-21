import * as THREE from 'three';
import { part, merge } from '../models.js';

// Only the baked triangles enter the browser. The fortress may switch LOD independently.
export function gateGeometry(solids) {
  const parts = solids.map(({ xyz, indices, color, glow }) => {
    const indexed = new THREE.BufferGeometry();
    indexed.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    indexed.setIndex(indices);
    return part(indexed, color, { glow });
  });
  const geo = merge(parts);
  geo.computeBoundingSphere();
  return geo;
}

export async function attachGate(fortress, load = () => import('./generated/gate.json', { with: { type: 'json' } })) {
  if (!fortress?.count) return;
  const { default: solids } = await load();
  const existing = fortress.getObjectByName('orcGateManifold');
  if (existing) return existing;
  const gate = new THREE.InstancedMesh(gateGeometry(solids), fortress.material, fortress.count);
  gate.name = 'orcGateManifold';
  gate.instanceMatrix.copy(fortress.instanceMatrix);
  gate.instanceColor = fortress.instanceColor?.clone() ?? null;
  gate.computeBoundingSphere();
  fortress.add(gate);
  return gate;
}
