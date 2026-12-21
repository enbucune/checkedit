// Nướng bóng kẽ (AO) cho đấu trường Orc: node tools/bake-arena.js
// Lắp đủ cả đấu trường (khán đài, cổng, cờ, khán giả…) rồi bắn tia từ từng đỉnh, tô tối những chỗ các món che nhau.
// Hình dáng giữ nguyên: chỉ chia nhỏ mặt phẳng tại chỗ bóng thay đổi. Đổi hình đấu trường trong src/orc/arena.js
// hoặc trong Blender thì chạy lại lệnh này (test sẽ nhắc).
import fs from 'node:fs';
import * as T from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco from 'draco3d';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { world } from '../src/world.js';
import { layoutOrcCapital, orcModels } from '../src/orcCapital.js';
import { ARENA_OUTER } from '../src/orc/arena.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { ARENA_PROPS, propMatrix } from '../src/orc/arenaProps.js';
import { fingerprint } from '../src/lodSimplify.js';

// Các món chỉ có một bản nên bóng nướng đúng cho chỗ đứng của nó; món lặp lại chỉ làm vật che.
const BAKED = ['arena', 'orcRoyalBox', 'orcMainGate', 'orcPitDecor', 'orcIronGate'];
const RAYS = 40, REACH = 7, LONG = 3.2, SHORT = 0.6, STEP = 0.15, STRENGTH = 0.8;
const OUT = 'public/models/orc-arena.glb';

const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.decoder': await draco.createDecoderModule(),
  'draco3d.encoder': await draco.createEncoderModule(),
});

// Thế giới phẳng giả: mọi món của đấu trường đều đặt theo mặt đất nơi đó nên vị trí tương đối không đổi.
function flatWorld() {
  const meta = JSON.parse(fs.readFileSync('public/data/world.json', 'utf8')), W = 64, size = 2400;
  Object.assign(world, {
    W, H: W, sizeX: size, sizeZ: size, unitsPerSrcPx: size / meta.srcWidth,
    heights: new Float32Array(W * W).fill(6),
    mask0: new Uint8Array(W * W * 4), mask1: new Uint8Array(W * W * 4), regionIds: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4).fill(128), meta: { ...meta, roads: [] },
  });
}

/** Mẫu Blender dạng hình thô, vật liệu giữ trong kênh fx như blendModels.js. */
async function blenderModels(file) {
  const doc = await io.read(file), out = {};
  for (const node of doc.getRoot().listScenes()[0].listChildren()) {
    const parts = node.getMesh().listPrimitives().map((p) => {
      const g = new T.BufferGeometry(), n = p.getAttribute('POSITION').getCount();
      const read = (name) => {
        const a = p.getAttribute(name), arr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) arr.set(a.getElement(i, []).slice(0, 3), i * 3);
        return new T.BufferAttribute(arr, 3);
      };
      g.setAttribute('position', read('POSITION'));
      g.setAttribute('normal', read('NORMAL'));
      g.setAttribute('color', read('COLOR_0'));
      const f = p.getMaterial().getName().split('__')[1] || 'base', v = parseFloat(f.slice(1)) || 0;
      const fx = f === 't' ? [0, 1] : f[0] === 'g' ? [v, 0] : f[0] === 'e' ? [-1 - v, 0] : f[0] === 'f' ? [-v, 0] : [0, 0];
      g.setAttribute('fx', new T.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => fx[i % 2]), 2));
      g.setIndex([...p.getIndices().getArray()]);
      return g;
    });
    out[node.getName()] = parts.length > 1 ? mergeGeometries(parts) : parts[0];
  }
  return out;
}

const bare = (g) => {
  const o = new T.BufferGeometry();
  o.setAttribute('position', g.attributes.position.clone());
  o.setIndex(g.index ? g.index.clone() : [...Array(g.attributes.position.count).keys()]);
  return o;
};

// Tia theo phân bố cosin quanh trục +Y, xoay theo pháp tuyến
const DIRS = Array.from({ length: RAYS }, (_, i) => {
  const u = (i + 0.5) / RAYS, r = Math.sqrt(u), a = i * 2.399963;
  return new T.Vector3(Math.cos(a) * r, Math.sqrt(1 - u), Math.sin(a) * r);
});
const UP = new T.Vector3(0, 1, 0), ray = new T.Ray(), q = new T.Quaternion();

/** Độ thoáng 0..1 tại một điểm; null nếu điểm nằm lọt trong khối khác (không ai nhìn thấy).
 *  Tấm vẽ úp sát mặt khác (vệt vòng trên cát) có pháp tuyến quay vào trong: đo ở phía ngược lại. */
function openness(bvh, p, n, flip = true) {
  q.setFromUnitVectors(UP, n);
  let shut = 0, back = 0, tight = 0;
  for (const d of DIRS) {
    ray.origin.copy(p).addScaledVector(n, 0.02);
    ray.direction.copy(d).applyQuaternion(q);
    const hit = bvh.raycastFirst(ray, T.DoubleSide, 0, REACH);
    if (!hit) continue;
    if (hit.face.normal.dot(ray.direction) > 0 && hit.distance < 1.2) back++;
    if (hit.distance < 0.1) tight++;
    shut += (1 - hit.distance / REACH) ;
  }
  if (flip && tight > RAYS * 0.5) return openness(bvh, p, n.clone().negate(), false);
  return back > RAYS * 0.55 ? null : 1 - shut / RAYS;
}

const isSand = (y, ny) => Math.abs(ny) > 0.9 && y > -1.05 && y < -0.7;

/** Chia nhỏ cạnh dài hoặc cạnh có bóng đổi gấp; trả về danh sách tam giác [đỉnh, đỉnh, đỉnh]. */
function refine(g, matrix, probe) {
  const nm = new T.Matrix3().getNormalMatrix(matrix), cache = new Map();
  const P = new T.Vector3(), N = new T.Vector3();
  const make = (p, n, c, fx) => {
    const key = [...p, ...n].map((v) => Math.round(v * 500)).join();
    if (!cache.has(key)) cache.set(key, probe(P.fromArray(p).applyMatrix4(matrix), N.fromArray(n).applyMatrix3(nm).normalize()));
    return { p, n, c, fx, v: cache.get(key) };
  };
  const { position: p, normal: n, color: c, fx } = g.attributes;
  const at = (i) => make(p.array.slice(i * 3, i * 3 + 3), n.array.slice(i * 3, i * 3 + 3), c.array.slice(i * 3, i * 3 + 3), fx.array.slice(i * 2, i * 2 + 2));
  const idx = g.index ? g.index.array : [...Array(p.count).keys()];
  let tris = [];
  for (let i = 0; i < idx.length; i += 3) tris.push([at(idx[i]), at(idx[i + 1]), at(idx[i + 2])]);
  const lerp = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  const mid = (a, b) => {
    const nn = lerp(a.n, b.n), l = Math.hypot(...nn) || 1;
    return make(lerp(a.p, b.p), nn.map((v) => v / l), lerp(a.c, b.c), a.fx);
  };
  const pk = (a) => a.p.map((v) => Math.round(v * 500)).join();
  const ek = (a, b) => { const x = pk(a), y = pk(b); return x < y ? x + '|' + y : y + '|' + x; };
  for (let pass = 0; pass < 7; pass++) {
    const split = new Set();
    for (const t of tris) for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3], len = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]);
      // mặt cát phẳng rộng, ít điểm: chia mịn hơn để thấy bóng chân tường, chân cọc
      const sand = isSand(a.p[1] + matrix.elements[13], a.n[1]) && isSand(b.p[1] + matrix.elements[13], b.n[1]);
      if (len < (sand ? 0.7 : SHORT * 2) || (a.v === null && b.v === null)) continue;
      const m = mid(a, b);
      if (len > (sand ? 1.8 : LONG) || a.v === null || b.v === null || (m.v !== null && Math.abs(m.v - (a.v + b.v) / 2) > (sand ? 0.05 : STEP))) split.add(ek(a, b));
    }
    if (!split.size) break;
    const next = [];
    for (const [a, b, d] of tris) {
      const s = [split.has(ek(a, b)), split.has(ek(b, d)), split.has(ek(d, a))];
      const count = s[0] + s[1] + s[2];
      if (!count) { next.push([a, b, d]); continue; }
      let r = [a, b, d];
      if (count === 3) {
        const x = mid(a, b), y = mid(b, d), z = mid(d, a);
        next.push([a, x, z], [x, b, y], [z, y, d], [x, y, z]);
        continue;
      }
      // xoay để cạnh cần chia nằm đúng chỗ rồi xử lý hai trường hợp còn lại
      const first = count === 1 ? s.indexOf(true) : (s.indexOf(false) + 1) % 3;
      r = [r[first], r[(first + 1) % 3], r[(first + 2) % 3]];
      const x = mid(r[0], r[1]);
      if (count === 1) next.push([r[0], x, r[2]], [x, r[1], r[2]]);
      else {
        const y = mid(r[1], r[2]);
        next.push([x, r[1], y], [r[0], x, y], [r[0], y, r[2]]);
      }
    }
    tris = next;
  }
  // Đỉnh lọt trong khối khác: lấy theo đỉnh nhìn thấy ở cùng tam giác để vệt đen không loang ra ngoài
  for (const t of tris) {
    const seen = t.filter((v) => v.v !== null), avg = seen.length ? seen.reduce((s, v) => s + v.v, 0) / seen.length : 0.5;
    for (let k = 0; k < 3; k++) if (t[k].v === null) t[k] = { ...t[k], v: avg };
  }
  return tris;
}

const flagName = ([glow, tint]) => tint ? 't' : glow > 0 ? 'g' + glow.toFixed(2) : glow <= -1 ? 'e' + (-1 - glow).toFixed(2) : glow < 0 ? 'f' + (-glow).toFixed(2) : 'base';

flatWorld();
const plan = layoutOrcCapital({ kingdoms: [] }), blend = await blenderModels('public/models/orcarena.glb'), props = await blenderModels('public/models/orc-props.glb'), coded = orcModels();
const model = (type) => blend[type] ?? coded[type];
const spot = plan.statics.find((s) => s.type === 'arena');
const around = plan.statics.filter((s) => Math.hypot(s.x - spot.x, s.z - spot.z) < 52 && model(s.type));
const matrixOf = (s) => new T.Matrix4().compose(new T.Vector3(s.x - spot.x, s.y - spot.y, s.z - spot.z), new T.Quaternion().setFromEuler(new T.Euler(0, s.yaw, 0)), new T.Vector3(...s.s));
// Đất quanh chân tường ngoài che bớt trời từ bên dưới
const ground = new T.RingGeometry(ARENA_OUTER.rx - 2, ARENA_OUTER.rx + 20, 64, 1).rotateX(-Math.PI / 2).scale(1, 1, ARENA_OUTER.rz / ARENA_OUTER.rx);
const all = new MeshBVH(mergeGeometries([...around.map((s) => bare(model(s.type)).applyMatrix4(matrixOf(s))),
  ...ARENA_PROPS.map((p) => bare(props[p[0]]).applyMatrix4(propMatrix(p).premultiply(matrixOf(spot)))), bare(ground)]));

if (process.argv[2] === 'check') { // không in gì là đạt: tệp nướng còn khớp hình gốc, đồ KayKit không đâm vào thứ khác
  const { source } = (await io.read(OUT)).getRoot().getExtras();
  for (const type of BAKED) if (source[type] !== fingerprint(model(type))) console.log('hình đã đổi, cần nướng lại:', type);
  const solid = new MeshBVH(mergeGeometries(around.map((s) => bare(model(s.type)).applyMatrix4(matrixOf(s)))));
  for (const p of ARENA_PROPS) {
    const g = props[p[0]];
    g.computeBoundingBox();
    const box = g.boundingBox.clone();
    box.min.y += 0.35 / p[4];
    if (solid.intersectsBox(box, propMatrix(p).premultiply(matrixOf(spot)))) console.log('chạm:', p[0], p[1].toFixed(1), p[2].toFixed(1));
  }
  process.exit();
}

function bake(type) {
  const s = around.find((x) => x.type === type), g = model(type);
  // mẫu Blender đã có bóng của chính nó: chỉ thêm phần do món khác che
  const self = blend[type] ? new MeshBVH(bare(g).applyMatrix4(matrixOf(s))) : null;
  const tris = refine(g, matrixOf(s), (p, n) => {
    const v = openness(all, p, n);
    if (v === null || !self || isSand(p.y, n.y)) return v; // mẫu gốc quá ít điểm nên cát chưa hề có bóng
    const own = openness(self, p, n);
    return own === null ? null : Math.min(1, (v + 0.12) / (own + 0.12));
  });
  const groups = new Map(), y0 = s.y - spot.y;
  for (const t of tris) {
    const f = flagName(t[0].fx);
    if (!groups.has(f)) groups.set(f, { P: [], N: [], C: [], I: [], seen: new Map() });
    const o = groups.get(f);
    for (const v of t) {
      const hot = v.fx[0] > 0 || v.fx[0] <= -1; // lửa, đèn không bị tối
      const lit = isSand(v.p[1] + y0, v.n[1]) ? v.v ** 2.4 : v.v; // cát sáng bị nén màu nên cần bóng đậm hơn
      const k = hot ? 1 : 1 - STRENGTH * (1 - lit);
      const col = [v.c[0] * k, v.c[1] * k, v.c[2] * k ** 0.86].map((x) => Math.min(1, x)); // bóng hơi ngả xanh
      const key = [...v.p, ...v.n, ...col].map((x) => Math.round(x * 1000)).join();
      if (!o.seen.has(key)) { o.seen.set(key, o.P.length / 3); o.P.push(...v.p); o.N.push(...v.n); o.C.push(...col); }
      o.I.push(o.seen.get(key));
    }
  }
  const plain = [...groups].map(([f, o]) => [f, new Float32Array(o.P), new Float32Array(o.N), new Float32Array(o.C), new Uint32Array(o.I)]);
  console.log(type, (g.index?.count ?? g.attributes.position.count) / 3, '→', tris.length, 'tam giác,', plain.reduce((n, o) => n + o[1].length / 3, 0), 'đỉnh');
  return plain;
}

if (!isMainThread) {
  parentPort.postMessage(bake(workerData));
} else {
  // mỗi món một luồng
  const baked = await Promise.all(BAKED.map((type) => new Promise((done, fail) =>
    new Worker(new URL(import.meta.url), { workerData: type }).once('message', done).once('error', fail))));
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene();
  doc.getRoot().setExtras({ source: Object.fromEntries(BAKED.map((t) => [t, fingerprint(model(t))])) });
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  BAKED.forEach((type, i) => {
    const mesh = doc.createMesh(type);
    for (const [f, P, N, C, I] of baked[i]) {
      mesh.addPrimitive(doc.createPrimitive().setMaterial(doc.createMaterial(`${type}__${f}`).setDoubleSided(true))
        .setAttribute('POSITION', acc('VEC3', P)).setAttribute('NORMAL', acc('VEC3', N))
        .setAttribute('COLOR_0', acc('VEC3', C)).setIndices(acc('SCALAR', I)));
    }
    scene.addChild(doc.createNode(type).setMesh(mesh));
  });
  doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({ quantizationBits: { POSITION: 16, NORMAL: 10, COLOR: 10 } });
  await io.write(OUT, doc);
  console.log(OUT, fs.statSync(OUT).size, 'byte');
}
