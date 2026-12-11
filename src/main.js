import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { migrate, cameraChannel, sample, sampleCamera, flatCameraKeys, lensToFov, DEFAULT_LENS, propTransform, RIG, evalPose, fk } from '@ams/core.js';
import { bodyOffset, bodyValues } from '@ams/body-proportions.js';
import { createRig, applyPose, missingMixamoBones } from './retarget.js';
import { saveModel, listModels, deleteModel, loadAssignments, saveAssignments } from './modelStore.js';
import { Stage, ENVIRONMENTS } from './stage.js';
import { createComposer } from './post.js';
import { exportVideo } from './exporter.js';
import { propSignature } from './frames.js';

const $ = id => document.getElementById(id);
// Chế độ nhúng: chạy trong khung của AI Motion Studio (?embed=1), nhận cảnh/thời gian/camera qua postMessage.
const EMBED = new URLSearchParams(location.search).has('embed');
if (EMBED) document.body.classList.add('embed');
const toParent = msg => { if (EMBED && parent !== window) parent.postMessage({ source: 'previs', ...msg }, location.origin); };
const status = msg => { $('status').textContent = msg; $('status').title = msg; toParent({ type: 'status', text: msg }); };
const DEG = Math.PI / 180;

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('viewport').prepend(renderer.domElement);

const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 500);
const stage = new Stage(renderer);
const { scene } = stage;
const post = createComposer(renderer, scene, camera, 16, 9);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.enabled = false;

for (const [k, v] of Object.entries(ENVIRONMENTS)) $('env').append(new Option(v, k));
$('env').value = 'studio';
stage.setEnvironment('studio');

// ---------- Trạng thái ----------
let project = null, time = 0, playing = false, exporting = false;
const templates = new Map();      // tên model → { object, kind }
const actors = [];                // { spec, rig, modelName, w }
const assignment = new Map();     // id nhân vật → tên model

// ---------- Nạp model ----------
const gltfLoader = new GLTFLoader(), fbxLoader = new FBXLoader();
function prepareTemplate(obj) {
  obj.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { if (m.map) m.map.anisotropy = 8; if ('envMapIntensity' in m) m.envMapIntensity = 1; }
    }
  });
  return obj;
}
// ---------- Giải phóng GPU ----------
const matsOf = o => (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []);
// Template sở hữu riêng geometry/material/texture của nó → giải phóng hết.
// (Nhân vật đang dùng chung các thứ này vẫn hiện bình thường: three tự tải lại lên GPU nếu còn dùng.)
function disposeTemplate(obj) {
  obj.traverse(o => {
    o.geometry?.dispose();
    for (const m of matsOf(o)) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
    if (o.isSkinnedMesh) o.skeleton.dispose();
  });
}
// Nhân vật là bản clone: geometry/texture dùng chung với template nên giữ lại;
// chỉ giải phóng texture xương (mỗi skeleton một cái) và material đã clone riêng.
function disposeActor(a) {
  scene.remove(a.rig.wrap);
  a.rig.wrap.traverse(o => {
    if (o.isSkinnedMesh) o.skeleton.dispose();
    if (o.isMesh && o.userData.ownMat) matsOf(o).forEach(m => m.dispose());
  });
}

async function loadModelUrl(name, url, kind = 'glb') {
  const obj = kind === 'fbx' ? await fbxLoader.loadAsync(url) : (await gltfLoader.loadAsync(url)).scene;
  // Kiểm tra khung xương ngay khi nạp: model sai không được đưa vào danh sách, nhân vật giữ Xbot.
  const missing = missingMixamoBones(obj);
  if (missing.length) {
    disposeTemplate(obj);
    throw new Error(`"${name}" không phải nhân vật Mixamo (thiếu ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? '…' : ''}). Vẫn dùng Xbot.`);
  }
  const old = templates.get(name);
  templates.set(name, { object: prepareTemplate(obj), kind: name === 'Xbot' ? 'xbot' : 'custom' });
  if (old) disposeTemplate(old.object);   // nạp lại model cùng tên: bỏ bản cũ
}
const modelKind = fileName => (fileName.toLowerCase().endsWith('.fbx') ? 'fbx' : 'glb');
async function loadModelBlob(name, blob, kind) {
  const url = URL.createObjectURL(blob);
  try { await loadModelUrl(name, url, kind); } finally { URL.revokeObjectURL(url); }
}
// Nạp file người dùng thả vào; chỉ lưu vào trình duyệt khi model hợp lệ.
async function loadModelFile(file) {
  const name = file.name.replace(/\.(glb|fbx)$/i, ''), kind = modelKind(file.name);
  if (name === 'Xbot') throw new Error('Tên Xbot dành cho model mặc định; hãy đổi tên file.');
  await loadModelBlob(name, file, kind);
  try { await saveModel(name, kind, file); } catch (e) { console.warn('Không lưu được model', e); }
  renderSaved();
}
// Khôi phục model đã lưu từ lần trước.
async function restoreSavedModels() {
  let list = [];
  try { list = await listModels(); } catch (e) { console.warn('Không đọc được model đã lưu', e); }
  for (const m of list) {
    try { await loadModelBlob(m.name, m.blob, m.kind); }
    catch (e) { console.warn(`Bỏ qua model đã lưu "${m.name}":`, e.message); }
  }
  for (const [id, name] of Object.entries(loadAssignments())) if (templates.has(name)) assignment.set(id, name);
  renderSaved();
  return list.length;
}
// Gán model cho nhân vật và nhớ lại cho lần mở sau.
function setAssign(id, name) { assignment.set(id, name); saveAssignments(assignment); }
async function removeModel(name) {
  try { await deleteModel(name); } catch {}
  const t = templates.get(name);
  templates.delete(name);
  for (const [id, n] of assignment) if (n === name) assignment.delete(id);
  saveAssignments(assignment);
  if (project) rebuildActors();   // nhân vật đang dùng model này quay về Xbot
  if (t) disposeTemplate(t.object);
  renderSaved();
  status(`Đã xoá model "${name}"`);
  if (EMBED) toParent({ type: 'chars', chars: charList(), models: [...templates.keys()] });
}
function renderSaved() {
  const box = $('saved'); box.replaceChildren();
  for (const name of templates.keys()) {
    if (name === 'Xbot') continue;
    const row = document.createElement('div');
    const label = document.createElement('span'); label.textContent = name; label.title = name;
    const del = document.createElement('button'); del.textContent = 'Xoá'; del.title = 'Xoá model này khỏi trình duyệt';
    del.onclick = () => removeModel(name);
    row.append(label, del); box.append(row);
  }
}

function applyTint(actor) {
  const tmpl = templates.get(actor.modelName);
  actor.rig.model.traverse(o => {
    if (!o.isMesh) return;
    if (!o.userData.ownMat) { o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); o.userData.ownMat = true; o.userData.orig = (Array.isArray(o.material) ? o.material : [o.material]).map(m => m.color?.clone()); }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m, i) => {
      if (!m.color) return;
      const orig = o.userData.orig[i];
      if (tmpl.kind === 'xbot' && $('tint').checked) {
        const joints = /joint/i.test(m.name);
        m.color.set(joints ? '#2a2e35' : actor.spec.color || '#cccccc');
        if (!joints) m.color.lerp(new THREE.Color('#ffffff'), .25);
        m.roughness = joints ? .35 : .5; m.metalness = joints ? .7 : .05;
      } else if (orig) m.color.copy(orig);
    });
  });
}

function buildActor(spec) {
  const name = assignment.get(spec.id) || 'Xbot';
  const actualName = templates.has(name) ? name : 'Xbot';
  const tmpl = templates.get(actualName);
  const scale = spec.bodyScale || 1;
  const props = bodyValues(spec.bodyProportions);
  const amsRig = RIG.map(([n, par, off]) => [n, par, bodyOffset(n, off, props).map(v => v * scale)]);
  const clone = SkeletonUtils.clone(tmpl.object);
  const rig = createRig(clone, { amsRig, bodyScale: scale, bodyProportions: props, nativeXbot: actualName === 'Xbot' });
  scene.add(rig.wrap);
  const actor = { spec, rig, modelName: actualName, w: null };
  applyTint(actor);
  return actor;
}
function rebuildActors() {
  for (const a of actors) disposeActor(a);
  actors.length = 0;
  for (const spec of project.characters) {
    try { actors.push(buildActor(spec)); }
    catch (e) { status(`${spec.id}: ${e.message}`); setAssign(spec.id, 'Xbot'); actors.push(buildActor(spec)); }
  }
  renderCharPanel();
  draw();
}

function renderCharPanel() {
  const box = $('chars'); box.replaceChildren();
  for (const a of actors) {
    const card = document.createElement('div'); card.className = 'char';
    const head = document.createElement('div'); head.className = 'name';
    const sw = document.createElement('span'); sw.className = 'swatch'; sw.style.background = a.spec.color || '#888';
    head.append(sw, document.createTextNode(a.spec.name ? `${a.spec.id} · ${a.spec.name}` : a.spec.id));
    const sel = document.createElement('select');
    for (const n of templates.keys()) sel.append(new Option(n, n));
    sel.value = a.modelName;
    sel.onchange = () => { setAssign(a.spec.id, sel.value); rebuildActors(); };
    card.append(head, sel);
    if (a.spec.desc) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = a.spec.desc; card.append(p); }
    const h = document.createElement('p'); h.className = 'hint'; h.textContent = `Cao ≈ ${a.rig.height.toFixed(2)} m · tỉ lệ ${a.rig.scale.toFixed(4)}`; card.append(h);
    box.append(card);
  }
}

// ---------- Nạp cảnh ----------
function loadProject(p, label, { keepTime = false, quiet = false } = {}) {
  if (!p || !Array.isArray(p.characters) || !Array.isArray(p.tracks)) throw new Error('File không phải cảnh AI Motion Studio');
  const prev = project;
  const next = migrate(p);
  if (!Number.isFinite(next.duration) || next.duration <= 0 || !Number.isFinite(next.fps) || next.fps <= 0) throw new Error('FPS hoặc thời lượng cảnh không hợp lệ');
  project = next;
  project.cameraKeys = (project.cameraKeys || []).slice().sort((a, b) => a[0] - b[0]);
  const sameObjects = prev && propSignature(prev.objects) === propSignature(project.objects);
  if (!sameObjects) stage.buildProps(project.objects);
  $('time').max = project.duration; $('time').step = 1 / project.fps; $('frameNumber').max = Math.round(project.duration * project.fps);
  if (!keepTime) { time = 0; playing = false; } else time = Math.min(time, project.duration);
  if (!keepTime && label !== view.key.slice('previs.viewCam:'.length)) loadView(label);
  // Giữ nguyên nhân vật đã dựng nếu danh sách nhân vật không đổi (khi sửa cảnh liên tục trong ams).
  const sig = c => c.map(s => `${s.id}|${s.color}|${s.bodyScale || 1}|${JSON.stringify(s.bodyProportions || {})}`).join(',');
  if (prev && sig(prev.characters) === sig(project.characters) && actors.length === project.characters.length) {
    actors.forEach((a, i) => { a.spec = project.characters[i]; });
    if (!quiet) renderCharPanel();
    draw();
  } else rebuildActors();
  if (!quiet) status(`${label} · ${project.characters.length} nhân vật · ${project.duration}s @ ${project.fps}fps`);
}
// Khi chạy dev: đọc thẳng thư mục ams qua middleware. Khi đã build (GitHub Pages): đọc scenes.json
// (danh sách [{label, url}], url tương đối so với trang).
const sceneUrls = new Map();
async function loadSceneList() {
  try {
    let list;
    if (import.meta.env.DEV) list = (await (await fetch('/ams/list')).json()).map(f => ({ label: f, url: '/ams/file?path=' + encodeURIComponent(f) }));
    else list = await (await fetch('./scenes.json', { cache: 'no-store' })).json();
    const sel = $('scene'); sel.replaceChildren(); sceneUrls.clear();
    for (const s of list) { sel.append(new Option(s.label, s.label)); sceneUrls.set(s.label, s.url); }
    const pref = list.find(s => /don-phan\.json$/.test(s.label));
    sel.value = (pref || list[0])?.label;
    return sel.value;
  } catch { return null; }
}
async function loadScenePath(label) {
  const r = await fetch(sceneUrls.get(label), { cache: 'no-store' });
  if (!r.ok) throw new Error(`Không tải được ${label} (${r.status})`);
  loadProject(await r.json(), label);
}
$('scene').onchange = () => loadScenePath($('scene').value).catch(e => status(e.message));

// ---------- Camera ----------
function amsCameraState(t) {
  const k = project?.cameraRig ? flatCameraKeys(project) : (project?.cameraKeys || []);
  if (!k.length) return [0, 15, 5, 0, 1, 0, DEFAULT_LENS];
  // Phần tử thứ 7 = tiêu cự (mm) đã đặt key trong Camera Studio (cameraKeys[i][8]).
  return [...[1, 2, 3, 5, 6, 7].map(i => sampleCamera(k, t, i)), sampleCamera(k, t, 8)];
}
let embedCam = null;   // camera đang xem trong ams (khi nhúng)
function placeAmsCamera(t) { return placeStateCamera(amsCameraState(t)); }
// Góc nhìn dọc theo tiêu cự: 31.26 mm (mặc định của Studio) = 42°, giống camera xem tự do.
function setLensMm(mm) {
  const fov = lensToFov(Number.isFinite(mm) && mm > 0 ? mm : DEFAULT_LENS);
  if (Math.abs(camera.fov - fov) > 1e-6) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
function placeStateCamera(state) {
  const [a, e, d, x, y, z, mm] = state, ar = a * DEG, er = e * DEG;
  setLensMm(mm);
  camera.position.set(x + d * Math.sin(ar) * Math.cos(er), y + d * Math.sin(er), z + d * Math.cos(ar) * Math.cos(er));
  camera.lookAt(x, y, z);
  return new THREE.Vector3(x, y, z);
}
// Camera xem (review/follow) tách riêng khỏi camera cảnh ams: chỉ đổi khi anh xoay chuột,
// không bị cameraKeys kéo đi. Góc xem được nhớ lại giữa các lần mở trang.
const view = { pos: new THREE.Vector3(), target: new THREE.Vector3(), ready: false, lastCenter: null, key: '' };
// Mỗi cảnh nhớ góc xem riêng (theo tên cảnh).
function loadView(label) {
  view.key = 'previs.viewCam:' + label; view.ready = false; view.lastCenter = null;
  try {
    const v = JSON.parse(localStorage.getItem(view.key) || 'null');
    if (v) { view.pos.fromArray(v.pos); view.target.fromArray(v.target); view.ready = true; }
  } catch {}
}
let saveTimer = 0;
function saveView() {
  clearTimeout(saveTimer);
  const key = view.key, data = JSON.stringify({ pos: view.pos.toArray(), target: view.target.toArray() });
  saveTimer = setTimeout(() => { try { localStorage.setItem(key, data); } catch {} }, 300);
}
const camMode = () => (EMBED ? 'ams' : $('camMode').value);
function actorCenter() {
  const c = new THREE.Vector3(); let n = 0;
  for (const a of actors) if (a.w) { c.add(new THREE.Vector3(...a.w.pos.hips)); n++; }
  return n ? c.divideScalar(n) : null;
}
// Đặt camera xem nhìn chéo 3/4 vào giữa các nhân vật, đủ xa để thấy hết.
function frameActors() {
  const c = actorCenter() || new THREE.Vector3(0, 1, 0);
  let r = 1;
  for (const a of actors) if (a.w) r = Math.max(r, Math.hypot(a.w.pos.hips[0] - c.x, a.w.pos.hips[2] - c.z) + 1);
  view.target.set(c.x, Math.max(0.9, c.y), c.z);
  const d = Math.max(4, r * 2.6);
  view.pos.copy(view.target).add(new THREE.Vector3(0.55, 0.3, 1).normalize().multiplyScalar(d));
  view.ready = true; view.lastCenter = null; saveView();
}
function applyViewCamera() {
  setLensMm(DEFAULT_LENS);
  if (!view.ready) frameActors();
  if (camMode() === 'follow') {
    const c = actorCenter();
    if (c) {
      c.y = 0;
      if (view.lastCenter) { const d = c.clone().sub(view.lastCenter); view.pos.add(d); view.target.add(d); }
      view.lastCenter = c;
    }
  }
  // Không gọi controls.update() ở đây: vòng lặp tick() gọi nó mỗi frame (cho damping),
  // gọi thêm ở đây sẽ làm damping chạy gấp đôi.
  camera.position.copy(view.pos);
  camera.lookAt(view.target);
  controls.target.copy(view.target);
}
controls.addEventListener('change', () => {
  if (exporting || camMode() === 'ams') return;
  view.pos.copy(camera.position); view.target.copy(controls.target); saveView();
  needsDraw = true;
});
function updateCamUi() {
  const m = camMode();
  controls.enabled = m !== 'ams';
  $('camReset').disabled = m === 'ams';
  $('camTag').textContent = m === 'ams' ? '● CAMERA AMS' : m === 'follow' ? 'Xem · bám nhân vật' : 'Xem · camera đứng yên';
  $('camTag').className = m === 'ams' ? 'ams' : '';
}
$('camMode').onchange = () => {
  view.lastCenter = null;
  updateCamUi(); $('camMode').blur(); draw();
};
$('camReset').onclick = () => { frameActors(); $('camReset').blur(); draw(); };
updateCamUi();

// ---------- Khung ams đối chiếu ----------
const bonePairs = RIG.filter(([n, par]) => par && !/finger|toe/.test(n)).map(([n, par]) => [par, n]);
const skelGeo = new THREE.BufferGeometry();
const skelLines = new THREE.LineSegments(skelGeo, new THREE.LineBasicMaterial({ color: 0x33ffcc, depthTest: false, transparent: true }));
skelLines.renderOrder = 999; skelLines.visible = false; scene.add(skelLines);
function updateSkeletonLines() {
  if (!skelLines.visible) return;
  const pts = [];
  for (const a of actors) if (a.w) for (const [p, c] of bonePairs) pts.push(...a.w.pos[p], ...a.w.pos[c]);
  updateLineGeometry(skelGeo, pts);
}

// Reuse the line buffers instead of allocating a GPU buffer every frame.
function updateLineGeometry(geo, pts) {
  let attr = geo.getAttribute('position');
  if (!attr || attr.array.length !== pts.length) {
    geo.dispose();
    attr = new THREE.Float32BufferAttribute(pts, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attr);
  } else { attr.array.set(pts); attr.needsUpdate = true; }
  geo.computeBoundingSphere();
}
const ikGeo = new THREE.BufferGeometry();
const ikLines = new THREE.LineSegments(ikGeo, new THREE.LineBasicMaterial({color: 0xffae64, depthTest: false}));
const targetGeo = new THREE.BufferGeometry();
const targetPoints = new THREE.Points(targetGeo, new THREE.PointsMaterial({color: 0x52e4ba, size: 8, sizeAttenuation: false, depthTest: false}));
ikLines.renderOrder = targetPoints.renderOrder = 1000;
ikLines.frustumCulled = targetPoints.frustumCulled = false;
ikLines.visible = targetPoints.visible = false;
scene.add(ikLines, targetPoints);
let lastDiag = -Infinity;
function updateDiagnostics(force = false) {
  const enabled = $('debugIK').checked && !exporting;
  ikLines.visible = targetPoints.visible = enabled;
  if (!enabled) { if (force) $('diagnostics').textContent = 'Bật để xem sai số các khớp.'; return; }
  const pts = [], targets = [];
  for (const a of actors) for (const d of a.rig.diagnostics || []) {
    pts.push(...d.actual, ...d.target); targets.push(...d.target);
    if (d.midTarget) { pts.push(...d.mid, ...d.midTarget); targets.push(...d.midTarget); }
  }
  updateLineGeometry(ikGeo, pts); updateLineGeometry(targetGeo, targets);
  const now = performance.now();
  if (!force && playing && now - lastDiag < 150) return;
  lastDiag = now;
  const box = $('diagnostics'); box.replaceChildren();
  for (const a of actors) {
    const head = document.createElement('b'); head.textContent = a.spec.name || a.spec.id; box.append(head);
    for (const d of a.rig.diagnostics || []) {
      const row = document.createElement('div'); row.className = 'diag-row';
      const label = document.createElement('span'); label.textContent = `${d.end.startsWith('L') ? 'Trái' : 'Phải'} · ${d.kind === 'arm' ? 'cổ tay' : 'cổ chân'}`;
      const value = document.createElement('b'); value.textContent = `${(d.error * 100).toFixed(1)} cm`;
      value.className = d.error <= .01 ? 'diag-ok' : d.error <= .03 ? 'diag-warn' : 'diag-bad';
      const flag = document.createElement('span'); flag.className = 'hint'; flag.textContent = !d.enabled ? 'FK' : d.reachError > .01 ? 'Quá tầm' : 'IK';
      row.title = `Sai số trước IK: ${(d.before * 100).toFixed(1)} cm`; row.append(label, value, flag); box.append(row);
      if (d.midError != null) {
        const midRow = document.createElement('div'); midRow.className = 'diag-row';
        const n = document.createElement('span'); n.textContent = `${d.end.startsWith('L') ? 'Trái' : 'Phải'} · ${d.kind === 'arm' ? 'khuỷu' : 'gối'}`;
        const v = document.createElement('span'); v.textContent = `${(d.midError * 100).toFixed(1)} cm`; v.className = 'hint';
        const note = document.createElement('span'); note.textContent = 'So AMS'; note.className = 'hint';
        midRow.title = 'Có thể khác vì tỉ lệ xương model; không phải lỗi IK đầu mút.'; midRow.append(n,v,note); box.append(midRow);
      }
    }
  }
}

// ---------- Vòng lặp ----------
function evaluate(t) {
  if (!project) return;
  const opts = { ikLegs: $('ikLegs').checked, ikArms: $('ikArms').checked };
  const center = new THREE.Vector3(); let n = 0;
  for (const a of actors) {
    const local = evalPose(project, a.spec.id, t);
    a.w = local ? fk(local) : null;
    if (a.w) applyPose(a.rig, a.w, n => local.rot[n], opts);
    if (a.w) { center.add(new THREE.Vector3(...a.w.pos.hips)); n++; }
  }
  stage.updateProps((project.objects || []).map((_, i) => propTransform(project, i, t)));
  if (n) {
    center.divideScalar(n); center.y = 0;
    let r = 1;
    for (const a of actors) if (a.w) r = Math.max(r, center.distanceTo(new THREE.Vector3(a.w.pos.hips[0], 0, a.w.pos.hips[2])) + 1.2);
    stage.fitShadow(center, r);
  }
  updateSkeletonLines();
  updateDiagnostics();
}
function render() {
  post.ao.enabled = $('ao').checked && $('quality').value === 'high';
  post.bloom.enabled = $('bloom').checked && $('quality').value === 'high';
  if ($('quality').value === 'low') renderer.render(scene, camera);
  else post.composer.render();
}
function draw() {
  if (!project || exporting) return;
  needsDraw = false;
  evaluate(time);
  if (exporting || camMode() === 'ams') { if (embedCam && !exporting) placeStateCamera(embedCam); else placeAmsCamera(time); }
  else applyViewCamera();
  render();
  $('time').value = time;
  $('frameNumber').value = Math.round(time * project.fps);
  $('clock').textContent = `${time.toFixed(2)} / ${project.duration.toFixed(2)}s`;
  $('play').textContent = playing ? '❚❚ Dừng' : '▶ Phát';
  $('overlay').textContent = exporting ? '' : `${Math.round(time * project.fps)} / ${Math.round(project.duration * project.fps)} frame`;
}
// Chỉ vẽ khi có thay đổi: đang phát, hoặc camera xem vừa di chuyển (kể cả phần trượt damping).
// Đứng yên thì không render, máy được nghỉ.
let last = 0, needsDraw = true;
function tick(now) {
  requestAnimationFrame(tick);
  if (exporting || !project) { last = now; return; }
  const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
  if (playing) {
    time += dt * Number($('speed').value);
    if (time >= project.duration) {
      if ($('loop').checked) time %= project.duration;
      else { time = project.duration; playing = false; needsDraw = true; }
    }
  }
  if (controls.enabled) controls.update();   // phát sự kiện 'change' (→ needsDraw) chỉ khi camera thật sự di chuyển
  if (playing || needsDraw) draw();
}
requestAnimationFrame(tick);

// ---------- Kích thước khung hình ----------
const ASPECTS = { '16:9': 16 / 9, '2.39:1': 2.39, '9:16': 9 / 16, '1:1': 1 };
function setRenderSize(w, h, ratio) {
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  if ($('quality').value === 'high') { post.composer.setPixelRatio(ratio); post.composer.setSize(w, h); }
  stage.setQuality?.($('quality').value);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
function layout() {
  if (exporting) return;
  const vp = $('viewport'), ar = EMBED ? vp.clientWidth / Math.max(1, vp.clientHeight) : ASPECTS[$('aspect').value];
  let w = vp.clientWidth, h = w / ar;
  if (h > vp.clientHeight) { h = vp.clientHeight; w = h * ar; }
  w = Math.floor(w); h = Math.floor(h);
  if (w < 2 || h < 2) return;
  renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  const ratio = $('quality').value === 'high' ? Math.min(devicePixelRatio, 1.5) : 1;
  setRenderSize(w, h, ratio);
  draw();
}
new ResizeObserver(layout).observe($('viewport'));
$('aspect').onchange = () => { $('aspect').blur(); layout(); };
$('quality').onchange = () => { $('quality').blur(); layout(); };

// ---------- Điều khiển ----------
const seek = t => { if (!project || exporting || !Number.isFinite(t)) return; time = THREE.MathUtils.clamp(t, 0, project.duration); draw(); };
$('play').onclick = () => { if (!project) return; playing = !playing; if (playing && time >= project.duration) time = 0; draw(); };
$('time').oninput = () => { playing = false; seek(+$('time').value); };
const stepFrame = delta => { if (!project || exporting) return; playing = false; seek((Math.round(time * project.fps) + delta) / project.fps); };
$('prevFrame').onclick = () => stepFrame(-1); $('nextFrame').onclick = () => stepFrame(1);
$('frameNumber').onchange = () => { if (project) { playing = false; seek(Math.round(+$('frameNumber').value) / project.fps); } };
$('debugIK').onchange = () => { updateDiagnostics(true); draw(); };
$('env').onchange = () => { stage.setEnvironment($('env').value); $('env').blur(); draw(); };
for (const id of ['ikLegs', 'ikArms', 'ao', 'bloom']) $(id).onchange = () => draw();
$('skeleton').onchange = () => { skelLines.visible = $('skeleton').checked; draw(); };
$('tint').onchange = () => { actors.forEach(applyTint); draw(); };
$('exposure').oninput = () => { renderer.toneMappingExposure = +$('exposure').value; draw(); };
window.addEventListener('keydown', e => {
  if (!project || exporting || e.target.matches('input,select,textarea,button,[contenteditable]')) return;
  if (e.code === 'Space') { e.preventDefault(); $('play').click(); }
  else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); playing = false; seek(Math.round(time * project.fps + (e.code === 'ArrowLeft' ? -1 : 1)) / project.fps); }
  else if (e.code === 'Home') { playing = false; seek(0); }
  else if (e.code === 'KeyC' && !EMBED) { $('camMode').value = camMode() === 'ams' ? 'review' : 'ams'; $('camMode').onchange(); }
  else if (e.code === 'KeyF' && !EMBED && camMode() !== 'ams') $('camReset').click();
});

// ---------- Mở file / kéo thả ----------
async function handleFiles(files) {
  if (exporting) return;
  let modelAdded = null;
  for (const f of files) {
    const n = f.name.toLowerCase();
    try {
      if (n.endsWith('.json')) loadProject(JSON.parse(await f.text()), f.name);
      else if (n.endsWith('.glb') || n.endsWith('.fbx')) { status('Đang nạp ' + f.name + '…'); await loadModelFile(f); modelAdded = f.name.replace(/\.(glb|fbx)$/i, ''); }
    } catch (e) { status(`${f.name}: ${e.message}`); return; }
  }
  if (modelAdded && project) {
    // Model mới gán cho nhân vật đầu tiên còn dùng Xbot.
    const target = actors.find(a => a.modelName === 'Xbot') || actors[0];
    if (target) setAssign(target.spec.id, modelAdded);
    rebuildActors();
    status(`Đã nạp "${modelAdded}" cho ${target?.spec.id}. Đổi ở cột Nhân vật.`);
  }
}
$('open').onclick = () => $('file').click();
$('file').onchange = () => { handleFiles([...$('file').files]); $('file').value = ''; };
let dragDepth = 0;
window.addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; $('drop').style.display = 'flex'; });
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('drop').style.display = 'none'; } });
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; $('drop').style.display = 'none'; handleFiles([...e.dataTransfer.files]); });

// ---------- Xuất video ----------
const RES = { '720': 720, '1080': 1080, '1440': 1440, '2160': 2160 };
function exportSize() {
  const base = RES[$('res').value], ar = ASPECTS[$('aspect').value];
  const even = v => Math.round(v / 2) * 2;
  return ar >= 1 ? [even(base * ar), base] : [base, even(base / ar)];
}
$('export').onclick = () => runExport(exportSize());
async function runExport([w, h], name) {
  if (!project) return;
  if (exporting) { exporting = 'cancel'; return; }
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || w % 2 || h % 2 || Math.max(w,h) > renderer.capabilities.maxTextureSize) { status('Kích thước video không hợp lệ hoặc vượt giới hạn GPU'); return; }
  const prevTime = time;
  const disabled = [...document.querySelectorAll('header button, header select, aside input, aside select, aside button, footer input, footer select, footer button')].filter(el => el.id !== 'export' && !el.disabled);
  disabled.forEach(el => el.disabled = true);
  exporting = true; playing = false; skelLines.visible = ikLines.visible = targetPoints.visible = false;
  $('export').textContent = '■ Huỷ xuất';
  const prevQuality = $('quality').value; $('quality').value = 'high';
  try {
    setRenderSize(w, h, 1);
    const res = await exportVideo({
      canvas: renderer.domElement, width: w, height: h, fps: project.fps, duration: project.duration,
      renderAt: async t => { time = t; evaluate(t); placeAmsCamera(t); render(); },
      onProgress: p => { $('progress').firstElementChild.style.width = (p * 100).toFixed(1) + '%'; status(`Đang xuất ${w}×${h}: ${(p * 100).toFixed(0)}%`); },
      isCancelled: () => exporting === 'cancel',
    });
    if (res) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(res.blob);
      a.download = `${name || ($('scene').value || 'canh').replace(/^.*\//, '').replace(/\.json$/, '')}-3d-${w}x${h}.${res.ext}`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      status(`Đã xuất ${a.download} (${(res.blob.size / 1e6).toFixed(1)} MB, ${res.codec})`);
    } else status('Đã huỷ xuất video');
  } catch (e) { status('Lỗi xuất video: ' + e.message); console.error(e); }
  exporting = false; time = prevTime; disabled.forEach(el => el.disabled = false); $('quality').value = prevQuality;
  $('export').textContent = '● Xuất video'; $('progress').firstElementChild.style.width = '0';
  skelLines.visible = $('skeleton').checked;
  toParent({ type: 'exportDone' });
  layout();
}

// ---------- Nhận lệnh từ AI Motion Studio khi nhúng ----------
let pendingProject = null, modelsReady = false;
function charList() {
  return actors.map(a => ({ id: a.spec.id, name: a.spec.name || '', model: a.modelName }));
}
if (EMBED) window.addEventListener('message', async e => {
  if (e.origin !== location.origin || e.source !== parent) return;
  const m = e.data || {};
  if (exporting && m.type !== 'cancelExport' && m.type !== 'export') return;
  try {
    if (m.type === 'project') {
      if (!modelsReady) { pendingProject = m.project; return; }
      loadProject(m.project, 'ams', { keepTime: true, quiet: true });
      toParent({ type: 'chars', chars: charList(), models: [...templates.keys()] });
    } else if (m.type === 'frame') {
      if (exporting) return;
      if (!project || !Number.isFinite(m.t)) return;
      time = THREE.MathUtils.clamp(m.t, 0, project.duration); embedCam = m.cam || null; draw();
    } else if (m.type === 'env') { stage.setEnvironment(m.value); draw(); }
    else if (m.type === 'quality') { $('quality').value = m.value; layout(); }
    else if (m.type === 'assign') { setAssign(m.id, m.model); rebuildActors(); toParent({ type: 'chars', chars: charList(), models: [...templates.keys()] }); }
    else if (m.type === 'modelFile') {
      status('Đang nạp ' + m.file.name + '…');
      await loadModelFile(m.file);
      const name = m.file.name.replace(/\.(glb|fbx)$/i, '');
      if (m.id) setAssign(m.id, name);
      rebuildActors();
      status(`Đã nạp nhân vật "${name}"`);
      toParent({ type: 'chars', chars: charList(), models: [...templates.keys()] });
    } else if (m.type === 'export') runExport([m.width, m.height], m.name);
    else if (m.type === 'cancelExport') { if (exporting) exporting = 'cancel'; }
  } catch (err) { status('Lỗi: ' + err.message); }
});

// ---------- Khởi động ----------
(async () => {
  status('Đang nạp nhân vật Xbot…');
  await loadModelUrl('Xbot', import.meta.env.BASE_URL + 'models/Xbot.glb');
  const saved = await restoreSavedModels();
  if (saved) status(`Đã khôi phục ${saved} model đã lưu…`);
  if (EMBED) {
    modelsReady = true;
    layout();
    if (pendingProject) { loadProject(pendingProject, 'ams', { keepTime: true, quiet: true }); pendingProject = null; toParent({ type: 'chars', chars: charList(), models: [...templates.keys()] }); }
    toParent({ type: 'ready' });
    status('3D sẵn sàng');
    return;
  }
  const first = await loadSceneList();
  if (first) await loadScenePath(first).catch(e => status(e.message));
  else status('Không thấy thư mục AI Motion Studio. Mở file .json cảnh để bắt đầu.');
  layout();
})().catch(e => { status('Khởi động thất bại: ' + e.message); console.error(e); });

// Cho agent/kiểm thử đọc trạng thái.
window.previs = { get project() { return project; }, actors, seek, stage, renderer, camera, draw, controls };
