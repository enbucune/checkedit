// On-demand model inspection. No terrain, world simulation or persistent animation loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadBlendModels } from '../blendModels.js';
import { attachGate } from './gate.js';

const $ = (id) => document.getElementById(id);
async function review() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(1);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 600);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.minDistance = 1;
  orbit.maxDistance = 720;
  const { fortress, fortressHall } = await loadBlendModels('models/orcarena.glb', { raw: true });
  if (!fortress) throw new Error('Thiếu mẫu fortress trong models/orcarena.glb');
  const { fortress: expanded } = await loadBlendModels('models/orc-citadel.glb', { raw: true });
  if (!expanded) throw new Error('Thiếu mẫu thành mới');
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  const model = new THREE.InstancedMesh(fortress, material, 1);
  scene.add(model);
  if (fortressHall) scene.add(new THREE.Mesh(fortressHall, material));
  await attachGate(model);
  const key = new THREE.DirectionalLight(0xffdfb2, 2.6);
  key.position.set(-5, 8, 6);
  scene.add(key, new THREE.HemisphereLight(0xfff4df, 0xb8a197, 1.65));
  const render = () => renderer.render(scene, camera);
  const setMode = (after) => {
    model.geometry = after ? expanded : fortress;
    model.computeBoundingSphere();
    document.querySelector('nav a').href = './?view=orc-court' + (after ? '' : '&citadel=old');
    $('before').setAttribute('aria-pressed', String(!after));
    $('after').setAttribute('aria-pressed', String(after));
    render();
  };
  function frame(wide) {
    $('wide').setAttribute('aria-pressed', String(wide));
    $('detail').setAttribute('aria-pressed', String(!wide));
    camera.fov = wide ? 27 : 36;
    camera.updateProjectionMatrix();
    orbit.target.set(0, wide ? 5 : 11.6, wide ? 18 : 19);
    const d = wide ? Math.max(183, 289 / camera.aspect) : Math.max(74, 112 / camera.aspect);
    camera.position
      .copy(orbit.target)
      .addScaledVector((wide ? new THREE.Vector3(0.49, 0.42, 1) : new THREE.Vector3(0.19, 0.44, 1)).normalize(), d);
    orbit.update();
    render();
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    render();
  }
  resize();
  setMode(true);
  frame(true);
  orbit.addEventListener('change', render);
  addEventListener('resize', resize);
  $('detail').onclick = () => frame(false);
  $('wide').onclick = () => frame(true);
  $('before').onclick = () => setMode(false);
  $('after').onclick = () => setMode(true);
  $('status').hidden = true;
  document.querySelector('nav').hidden = false;
}
review().catch((e) => {
  $('status').textContent = 'Không thể mở bản xem trước. ' + e.message;
  console.error(e);
});
