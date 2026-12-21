import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRoyal } from './royal.js';
import { mainView, seatView } from './royalPlan.js';
async function start() {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setClearColor(0x171417);
  document.body.appendChild(renderer.domElement);
  const camera = new T.PerspectiveCamera(46, 1, 0.06, 145),
    orbit = new OrbitControls(camera, renderer.domElement);
  const room = await createRoyal(),
    render = () => room.render(renderer, camera, 1.4);
  const views = { door: mainView, seat: seatView, detail:[.72,8.02,-40.2,0,8.05,-45.5,58],guard:[-3.4,1.15,-6.1,-5.27,.95,-8.14,54], loft: [-6.95, 10.4, -14, 1, 4.32, -35, 61] };
  let key = 'door';
  function place(id) {
    key = id;
    const [x, y, z, u, v, w, f] = views[id];
    camera.fov = Math.max(f, (2 * Math.atan((Math.tan((f * Math.PI) / 360) * 1.72) / camera.aspect) * 180) / Math.PI);
    camera.position.set(x, y, z);
    orbit.target.set(u, v, w);
    camera.updateProjectionMatrix();
    orbit.update();
    for (const b of document.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.id === id));
    render();
  }
  for (const id in views) document.getElementById(id).onclick = () => place(id);
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    renderer.setSize(innerWidth, innerHeight);
    place(key);
  }
  orbit.addEventListener('change', render);
  addEventListener('resize', resize);
  resize();
  document.querySelector('nav').hidden = false;
  document.getElementById('status').hidden = true;
}
start().catch((e) => (document.getElementById('status').textContent = e.message));
