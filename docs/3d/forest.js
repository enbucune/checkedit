// RC21.69 · Bối cảnh rừng ảnh thật: bầu trời + ánh sáng HDRI, mặt đất texture PBR, đồi thấp, cây EZ-Tree.
// Texture + HDRI: Poly Haven (CC0) trong 3d/forest/. Cây: @dgreenheck/ez-tree (MIT) nạp từ CDN.
// Vùng giữa bán kính FLAT m phẳng tuyệt đối ở y = 0 để nhân vật đứng, đồi chỉ nhô lên phía ngoài.
import * as THREE from 'three';

export const FOREST_SKIES = {
  'forest-sunset': { label: 'Rừng hoàng hôn', hdr: 'sunset_forest_1k.hdr', ground: 'forest_floor', sun: ['#ffc28a', 2.4, 245, 9], fog: '#9a8270', exposure: 1 },
  'forest-dark': { label: 'Rừng u tối', hdr: 'dark_autumn_forest_1k.hdr', ground: 'forest_ground_04', sun: ['#d9c8b0', 1.1, 150, 30], fog: '#3a3a36', exposure: 1 },
  'forest-morning': { label: 'Rừng buổi sáng', hdr: 'forest_slope_1k.hdr', ground: 'rock_ground_02', sun: ['#fff2dc', 2.8, 120, 35], fog: '#a9b9b0', exposure: 1 },
};
export const FOREST_GROUNDS = { forest_floor: 'Đất lá rừng', forest_ground_04: 'Đất rừng lẫn đá', rock_ground_02: 'Nền đá' };
export const isForest = k => !!FOREST_SKIES[k];
export const FLAT = 6.5, RADIUS = 60;
const BASE = new URL('./forest/', import.meta.url).href;
const EZ = 'https://cdn.jsdelivr.net/npm/@dgreenheck/ez-tree@1.1.0/build/ez-tree.es.js';

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
// nhiễu mượt 2D (value noise) cho đồi
function noise2(seed) {
  const r = rng(seed), N = 64, g = Array.from({ length: N * N }, r), at = (i, j) => g[((j % N + N) % N) * N + ((i % N + N) % N)];
  const s = t => t * t * (3 - 2 * t);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = s(x - i), b = s(y - j); return at(i, j) * (1 - a) * (1 - b) + at(i + 1, j) * a * (1 - b) + at(i, j + 1) * (1 - a) * b + at(i + 1, j + 1) * a * b; };
}
const n1 = noise2(7), n2 = noise2(19);
// độ cao mặt đất (m) tại (x, z): 0 trong vùng giữa, đồi thấp lên dần ra ngoài
export function groundHeight(x, z) {
  const r = Math.hypot(x, z); if (r <= FLAT) return 0;
  const k = Math.min(1, (r - FLAT) / 22), w = k * k * (3 - 2 * k);
  return w * (n1(x / 9, z / 9) * 5.5 + n2(x / 3.5, z / 3.5) * 1.2 + (r > 40 ? (r - 40) * .25 : 0));
}

const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f().catch(e => { cache.delete(k); throw e; })); return cache.get(k); };
function loadHDR(file) {
  return once('hdr:' + file, async () => {
    const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js');
    const t = await new HDRLoader().loadAsync(BASE + file); t.mapping = THREE.EquirectangularReflectionMapping; return t;
  });
}
function loadGround(name) {
  return once('ground:' + name, async () => {
    const L = new THREE.TextureLoader(), get = async (m, srgb) => { const t = await L.loadAsync(`${BASE}${name}_${m}_1k.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const [map, normalMap, arm] = await Promise.all([get('diff', true), get('nor_gl'), get('arm')]);
    return { map, normalMap, arm };
  });
}
// 4 kiểu cây, mỗi kiểu sinh 1 lần rồi nhân bản (dùng chung hình học) cho nhẹ
function loadTrees() {
  return once('trees', async () => {
    const { Tree } = await import(EZ);
    const kinds = [['Oak Medium', 11], ['Pine Medium', 14], ['Ash Medium', 12], ['Aspen Medium', 13]];
    return kinds.map(([preset, h], i) => {
      const t = new Tree(); t.loadPreset(preset); t.options.seed = 1234 + i * 97; t.generate();
      const box = new THREE.Box3().setFromObject(t), size = box.getSize(new THREE.Vector3());
      const g = new THREE.Group(); for (const c of t.children) g.add(c.clone()); // nhóm thường: clone() không chạy lại constructor của Tree
      g.scale.setScalar(h / Math.max(.01, size.y)); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return g;
    });
  });
}

function groundMesh() {
  const seg = 180, geo = new THREE.PlaneGeometry(RADIUS * 2, RADIUS * 2, seg, seg); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.userData.forestGround = true; return m;
}
export async function applyGround(mesh, name) {
  const g = await loadGround(FOREST_GROUNDS[name] ? name : 'forest_floor'), rep = RADIUS * 2 / 3; // mỗi ô texture ≈ 3 m
  const mat = mesh.material;
  for (const [k, t] of [['map', g.map], ['normalMap', g.normalMap], ['aoMap', g.arm], ['roughnessMap', g.arm], ['metalnessMap', g.arm]]) { mat[k] = t; t.repeat.set(rep, rep); }
  mat.normalScale = new THREE.Vector2(1, 1); mat.needsUpdate = true; mesh.userData.groundName = name;
}

// Dựng cả bối cảnh vào group. `alive()` = false nếu anh đã đổi bối cảnh khác trong lúc đang tải.
export async function buildForest(stage, kind, { ground, alive = () => true, done = () => {} } = {}) {
  const sky = FOREST_SKIES[kind], { scene } = stage, add = o => (stage.envGroup.add(o), o);
  const dir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - sky.sun[3]), THREE.MathUtils.degToRad(sky.sun[2]));
  const sun = add(new THREE.DirectionalLight(sky.sun[0], sky.sun[1])); sun.position.copy(dir).multiplyScalar(30); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3; add(sun.target); stage.key = sun;
  scene.background = new THREE.Color(sky.fog); scene.fog = new THREE.Fog(sky.fog, 35, 110);
  const gm = add(groundMesh());
  const tasks = [
    loadHDR(sky.hdr).then(t => { if (!alive()) return; scene.background = t; scene.backgroundIntensity = sky.exposure; const env = stage.pmrem.fromEquirectangular(t).texture; stage.ownedEnv = env; scene.environment = env; done(); }),
    applyGround(gm, ground || sky.ground).then(() => alive() && done()),
    loadTrees().then(kinds => {
      if (!alive()) return; const r = rng(4242), trees = new THREE.Group(); trees.userData.forestTrees = true;
      for (let i = 0, n = 0; i < 400 && n < 46; i++) {
        const a = r() * Math.PI * 2, d = FLAT + 3 + Math.pow(r(), .7) * 38, x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (trees.children.some(t => Math.hypot(t.position.x - x, t.position.z - z) < 3.2)) continue;
        const t = kinds[Math.floor(r() * kinds.length)].clone(); t.position.set(x, groundHeight(x, z) - .1, z); t.rotation.y = r() * Math.PI * 2; t.scale.multiplyScalar(.8 + r() * .45); trees.add(t); n++;
      }
      add(trees); done();
    }),
  ];
  const res = await Promise.allSettled(tasks), bad = res.find(x => x.status === 'rejected');
  if (bad) throw bad.reason;
}
