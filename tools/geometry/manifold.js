// Node only. One WASM instance per authoring run. Return plain arrays, never WASM handles.
import init from 'manifold-3d';

let ready;
export async function bakeSolids(build) {
  ready ??= init().then(api => { api.setup(); return api; });
  const { Manifold } = await ready;
  const allocated = [];
  const parts = [];
  const own = solid => { allocated.push(solid); return solid; };
  function prism(points, back, front) {
    if (!(front > back)) throw new RangeError('Invalid extrusion depth');
    const raw = own(Manifold.extrude(points, front - back));
    return own(raw.translate([0, 0, back]));
  }
  const subtract = (base, ...tools) => own(Manifold.difference([base, ...tools]));
  const union = (...solids) => own(Manifold.union(solids));
  function paint(solid, color, glow = 0) {
    if (solid.status() !== 'NoError' || solid.isEmpty() || !(solid.volume() > 0))
      throw new Error('Invalid solid: ' + solid.status());
    const mesh = solid.getMesh();
    if (mesh.numProp !== 3) throw new Error('Expected XYZ vertices');
    const xyz = Array.from(mesh.vertProperties, x => Number(x.toFixed(5)) + 0);
    if (!xyz.every(Number.isFinite)) throw new Error('Invalid vertex');
    parts.push({ color, glow, xyz, indices: Array.from(mesh.triVerts) });
  }
  try {
    build({ prism, subtract, union, paint });
    if (!parts.length) throw new Error('Missing solids');
    return parts;
  } finally {
    for (let i = allocated.length - 1; i >= 0; i--) allocated[i].delete();
  }
}
