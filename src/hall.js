// Chính điện Kim Liên Tự: cảnh trong nhà riêng (như hang động), vào bằng cách bay sát cửa chùa.
// Cột sơn son thếp vàng, chuông đồng, cửa kính màu hoa sen, sàn gỗ bóng phản chiếu, đàn thờ ngọn lửa sen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { shaftsMesh } from './wonderkit.js';

const TAU = Math.PI * 2;
const HX = 15, Z0 = -34, Z1 = 8, TOP = 24;

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// hoa sen nhiều tầng cánh, vẽ bằng nét vàng
function lotus(g, cx, cy, r, layers = 3, petals = 8, stroke = '#e8c060', fill = null) {
  for (let l = layers; l >= 1; l--) {
    const rr = (r * l) / layers;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * TAU + (l % 2) * (Math.PI / petals);
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(rr * 0.42, -rr * 0.45, 0, -rr);
      g.quadraticCurveTo(-rr * 0.42, -rr * 0.45, 0, 0);
      if (fill) {
        g.fillStyle = fill[l % fill.length];
        g.fill();
      }
      g.strokeStyle = stroke;
      g.lineWidth = Math.max(1.5, r * 0.02);
      g.stroke();
      g.restore();
    }
  }
}

function textures() {
  // sàn gỗ sẫm bóng, trong suốt một phần để thấy phản chiếu bên dưới; mandala vàng giữa điện
  const floor = canvas(768, 1076, (g, w, h) => {
    g.fillStyle = 'rgba(52,22,14,0.8)';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 24) {
      g.fillStyle = `rgba(${30 + (x % 72)},${14 + (x % 48) / 3},10,0.35)`;
      g.fillRect(x, 0, 23, h);
      g.fillStyle = 'rgba(10,4,2,0.6)';
      g.fillRect(x + 23, 0, 1, h);
    }
    const cy = (h * (8 + 10)) / 42; // tâm mandala ở z = -10
    g.globalAlpha = 0.95;
    for (const [r, wl] of [[330, 7], [300, 3], [215, 4], [120, 3]]) {
      g.beginPath();
      g.arc(w / 2, cy, r, 0, TAU);
      g.strokeStyle = '#d8a838';
      g.lineWidth = wl;
      g.stroke();
    }
    lotus(g, w / 2, cy, 290, 3, 16, '#e0b040', ['rgba(120,70,20,0.35)', 'rgba(180,120,40,0.3)']);
    lotus(g, w / 2, cy, 110, 2, 8, '#f0c860', ['rgba(200,150,60,0.45)']);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      g.beginPath();
      g.arc(w / 2 + Math.cos(a) * 315, cy + Math.sin(a) * 315, 6, 0, TAU);
      g.fillStyle = '#e8c060';
      g.fill();
    }
    g.globalAlpha = 1;
  });
  const carpet = canvas(128, 1024, (g, w, h) => {
    g.fillStyle = '#5a1430';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8a838';
    g.fillRect(6, 0, 8, h);
    g.fillRect(w - 14, 0, 8, h);
    for (let y = 40; y < h; y += 110) lotus(g, w / 2, y + 40, 34, 2, 8, '#e0b848', ['rgba(140,40,70,0.9)']);
  });
  const banner = canvas(128, 640, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#7a1420');
    grad.addColorStop(1, '#a82a2a');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e0b040';
    g.lineWidth = 6;
    g.strokeRect(8, 8, w - 16, h - 40);
    lotus(g, w / 2, h * 0.32, 44, 3, 8, '#f0c860', ['rgba(230,170,60,0.55)', 'rgba(250,200,90,0.5)']);
    g.beginPath();
    g.arc(w / 2, h * 0.32, 52, 0, TAU);
    g.strokeStyle = '#f0c860';
    g.lineWidth = 3;
    g.stroke();
    for (let i = 0; i < 4; i++) g.fillRect(w / 2 - 22, h * 0.52 + i * 40, 44, 4);
    for (let x = 10; x < w - 6; x += 14) {
      g.fillStyle = '#e0b040';
      g.fillRect(x, h - 34, 5, 30);
    }
  });
  // cửa kính màu hình hoa sen
  const rose = canvas(768, 768, (g, w, h) => {
    const c = w / 2;
    g.fillStyle = '#120a1a';
    g.fillRect(0, 0, w, h);
    const cols = ['#7a4ae0', '#4a6ae8', '#c060d8', '#e080c0', '#5a9af0', '#9a70f0'];
    for (let ring = 6; ring >= 1; ring--) {
      const r = (ring / 6) * (c - 10), n = 8 + ring * 4;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
        g.beginPath();
        g.moveTo(c, c);
        g.arc(c, c, r, a0, a1);
        g.closePath();
        g.fillStyle = cols[(i + ring) % cols.length];
        g.globalAlpha = 0.75 + ((i * 7 + ring) % 5) * 0.05;
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = '#1a1020';
        g.lineWidth = 5;
        g.stroke();
      }
    }
    lotus(g, c, c, c * 0.62, 3, 10, '#1a1020', ['#f0d8ff', '#d8b0ff', '#ffd8f0']);
    const glow = g.createRadialGradient(c, c, 0, c, c, c * 0.3);
    glow.addColorStop(0, 'rgba(255,250,220,1)');
    glow.addColorStop(1, 'rgba(255,230,180,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  });
  const tall = canvas(256, 640, (g, w, h) => {
    g.fillStyle = '#140c1a';
    g.fillRect(0, 0, w, h);
    const cols = ['#6a5ae0', '#b070e0', '#4a8ae8', '#e090c8', '#8a6af0'];
    for (let y = 0; y < h; y += 64) {
      for (let x = 0; x < w; x += 64) {
        g.fillStyle = cols[((x + y) / 64) % cols.length];
        g.globalAlpha = 0.8;
        g.beginPath();
        g.moveTo(x + 32, y + 4);
        g.lineTo(x + 60, y + 32);
        g.lineTo(x + 32, y + 60);
        g.lineTo(x + 4, y + 32);
        g.closePath();
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = '#1a1020';
        g.lineWidth = 4;
        g.stroke();
      }
    }
    lotus(g, w / 2, h * 0.3, 70, 2, 8, '#1a1020', ['#ffe8ff', '#e0c0ff']);
  });
  const disk = canvas(512, 512, (g, w) => {
    const c = w / 2;
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, '#fff0b0');
    grad.addColorStop(0.5, '#c8902a');
    grad.addColorStop(1, '#5a3a10');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(c, c, c - 2, 0, TAU);
    g.fill();
    lotus(g, c, c, c * 0.9, 4, 12, '#3a2408', null);
    for (const r of [0.95, 0.72, 0.3]) {
      g.beginPath();
      g.arc(c, c, c * r, 0, TAU);
      g.strokeStyle = '#3a2408';
      g.lineWidth = 4;
      g.stroke();
    }
  });
  // phong cảnh nhìn qua hai bên hành lang: trời, núi xa, chùa trên vách, hoa đào, thác
  const view = canvas(2048, 768, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#6a9ad8');
    sky.addColorStop(0.55, '#c8dcf0');
    sky.addColorStop(1, '#f0e8e0');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const rnd = (k) => {
      const s = Math.sin(k * 91.7) * 43758.5453;
      return s - Math.floor(s);
    };
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.ellipse(rnd(i) * w, 60 + rnd(i + 9) * 220, 60 + rnd(i + 3) * 120, 18 + rnd(i + 5) * 26, 0, 0, TAU);
      g.fill();
    }
    const range = (base, amp, col, seed) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, base - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.019 + seed * 3) * amp * 0.25);
      g.lineTo(w, h);
      g.fill();
    };
    range(430, 180, '#8aa4c8', 1);
    range(500, 140, '#6a88a8', 4);
    for (let i = 0; i < 14; i++) {
      const x = rnd(i + 40) * w, y = 470 + rnd(i + 41) * 60;
      g.fillStyle = '#e8f0f8';
      g.fillRect(x, y, 6 + rnd(i) * 6, 140);
    }
    range(600, 90, '#4a6a5a', 7);
    for (let i = 0; i < 9; i++) {
      const x = rnd(i + 70) * w, y = 520 + rnd(i + 71) * 50, s = 0.6 + rnd(i + 72) * 0.6;
      g.fillStyle = '#3a4a4a';
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(x - (60 - k * 14) * s, y - k * 34 * s);
        g.lineTo(x + (60 - k * 14) * s, y - k * 34 * s);
        g.lineTo(x + (38 - k * 10) * s, y - (k * 34 + 22) * s);
        g.lineTo(x - (38 - k * 10) * s, y - (k * 34 + 22) * s);
        g.fill();
        g.fillStyle = '#8a3a2a';
        g.fillRect(x - (30 - k * 8) * s, y - k * 34 * s, (60 - k * 16) * s, 12 * s);
        g.fillStyle = '#3a4a4a';
      }
    }
    for (let i = 0; i < 160; i++) {
      g.fillStyle = ['#f4b0c8', '#f8c8d8', '#e890b0'][i % 3];
      g.globalAlpha = 0.85;
      g.beginPath();
      g.arc(rnd(i + 100) * w, 600 + rnd(i + 200) * 170, 14 + rnd(i + 300) * 30, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  });
  const glow = canvas(128, 128, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,240,200,1)');
    grad.addColorStop(0.3, 'rgba(255,170,60,0.7)');
    grad.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  });
  return { floor, carpet, banner, rose, tall, disk, view, glow };
}

function buildHall() {
  const T = textures();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a0e08);
  scene.fog = new THREE.Fog(0x3a2414, 40, 150);

  const M = {
    lacquer: new THREE.MeshStandardMaterial({ color: 0x6a1416, roughness: 0.3, metalness: 0.05 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe0b040, roughness: 0.28, metalness: 0.9, emissive: 0x2a1a04 }),
    darkwood: new THREE.MeshStandardMaterial({ color: 0x3a1a10, roughness: 0.55 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x8a7a6a, roughness: 0.6 }),
    marble: new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.35 }),
    mane: new THREE.MeshStandardMaterial({ color: 0xc9c1b2, roughness: 0.5 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x9a7a3a, roughness: 0.35, metalness: 0.85 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffa040, emissiveIntensity: 1.6 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x2a1a2a, roughness: 0.5, metalness: 0.2 }),
    purple: new THREE.MeshStandardMaterial({ color: 0x4a1a3a, roughness: 0.6 }),
  };
  const buckets = {};
  const add = (geo, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0 } = {}) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    (buckets[mat] ||= []).push(g);
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const C = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);

  // ---- sàn phản chiếu + lớp gỗ bán trong suốt
  const mirror = new Reflector(new THREE.PlaneGeometry(HX * 2, Z1 - Z0), { textureWidth: 1024, textureHeight: 1024, color: 0x8a8a8a });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, 0, (Z0 + Z1) / 2);
  scene.add(mirror);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HX * 2, Z1 - Z0), new THREE.MeshStandardMaterial({ map: T.floor, transparent: true, roughness: 0.25, metalness: 0.1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.02, (Z0 + Z1) / 2);
  scene.add(floor);
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(4, 25), new THREE.MeshStandardMaterial({ map: T.carpet, roughness: 0.8 }));
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.04, -5.5);
  scene.add(runner);

  // ---- cột: hai hàng trong sơn son, hai hàng ngoài nhỏ hơn
  const pillarZ = [4, -2, -8, -14, -20, -26];
  for (const s of [-1, 1]) {
    for (const z of pillarZ) {
      const x = s * 10;
      add(C(1.1, 1.2, 0.8, 8), 'stone', x, 0.4, z);
      add(C(0.8, 0.82, TOP, 20), 'lacquer', x, TOP / 2, z);
      for (const y of [1.0, 3.2, 19.5, 22.4]) add(new THREE.TorusGeometry(0.84, 0.1, 8, 24), 'gold', x, y, z, { rx: Math.PI / 2 });
      add(B(2.2, 0.8, 2.2), 'gold', x, TOP - 0.4, z);
      // tay nắm rồng cách điệu: cung vàng
      add(new THREE.TorusGeometry(1.2, 0.1, 6, 12, Math.PI), 'gold', x - s * 1.0, 20.6, z, { ry: Math.PI / 2, rz: Math.PI / 2 * s });
    }
    for (let z = Z1 - 1; z >= Z0 + 3; z -= 3.5) {
      add(C(0.42, 0.46, 20, 12), 'lacquer', s * 14.4, 10, z);
      add(B(0.9, 0.5, 0.9), 'gold', s * 14.4, 0.25, z);
    }
    // lan can và mái hiên hai bên
    add(B(0.25, 1.2, Z1 - Z0 - 4), 'lacquer', s * 14.4, 0.6, (Z0 + Z1) / 2 - 1);
    add(B(0.35, 0.15, Z1 - Z0 - 4), 'gold', s * 14.4, 1.25, (Z0 + Z1) / 2 - 1);
    for (let z = Z1 - 2; z >= Z0 + 3; z -= 0.6) add(C(0.06, 0.06, 1.1, 6), 'gold', s * 14.4, 0.55, z);
    add(B(1.2, 1.4, Z1 - Z0), 'lacquer', s * 14.4, 20.7, (Z0 + Z1) / 2);
    add(B(1.3, 0.2, Z1 - Z0), 'gold', s * 14.4, 20.0, (Z0 + Z1) / 2);
    add(B(2.2, 0.4, Z1 - Z0), 'roof', s * 15.6, 21.3, (Z0 + Z1) / 2, { rz: -s * 0.35 });
    // xà ngang giữa hai hàng cột
    add(B(0.9, 1.1, Z1 - Z0), 'lacquer', s * 10, 21.2, (Z0 + Z1) / 2);
    add(B(1.0, 0.18, Z1 - Z0), 'gold', s * 10, 20.6, (Z0 + Z1) / 2);
  }
  // ---- trần: ô cờ khung vàng, đĩa mandala giữa
  add(B(HX * 2 + 4, 0.6, Z1 - Z0 + 1), 'darkwood', 0, TOP + 0.3, (Z0 + Z1) / 2);
  for (let x = -HX; x <= HX; x += 5) add(B(0.4, 0.7, Z1 - Z0), 'lacquer', x, TOP - 0.35, (Z0 + Z1) / 2);
  for (let z = Z0; z <= Z1; z += 6) add(B(HX * 2, 0.7, 0.4), 'lacquer', 0, TOP - 0.35, z);
  for (let x = -HX; x <= HX; x += 5) add(B(0.5, 0.08, Z1 - Z0), 'gold', x, TOP - 0.72, (Z0 + Z1) / 2);
  const disk = new THREE.Mesh(new THREE.CircleGeometry(5.5, 64), new THREE.MeshStandardMaterial({ map: T.disk, emissiveMap: T.disk, emissive: 0xffffff, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.3 }));
  disk.rotation.x = Math.PI / 2;
  disk.position.set(0, TOP - 0.75, -10);
  scene.add(disk);
  add(new THREE.TorusGeometry(5.6, 0.18, 8, 64), 'gold', 0, TOP - 0.8, -10, { rx: Math.PI / 2 });

  // ---- tường sau: cửa kính hoa sen và hai cửa sổ vòm cao
  add(B(HX * 2, TOP, 0.6), 'darkwood', 0, TOP / 2, Z0 - 0.3);
  const glass = (tex, w, h, x, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
    m.position.set(x, y, Z0 + 0.05);
    scene.add(m);
  };
  const rose = new THREE.Mesh(new THREE.CircleGeometry(5.2, 64), new THREE.MeshBasicMaterial({ map: T.rose, fog: false }));
  rose.position.set(0, 15.5, Z0 + 0.05);
  scene.add(rose);
  add(new THREE.TorusGeometry(5.35, 0.3, 10, 64), 'gold', 0, 15.5, Z0 + 0.15);
  for (const s of [-1, 1]) {
    glass(T.tall, 2.6, 7, s * 8.5, 13);
    const top = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ map: T.tall, fog: false }));
    top.position.set(s * 8.5, 16.5, Z0 + 0.05);
    scene.add(top);
    add(new THREE.TorusGeometry(1.4, 0.14, 6, 24, Math.PI), 'gold', s * 8.5, 16.5, Z0 + 0.12);
    add(B(0.25, 7, 0.25), 'gold', s * 8.5 - 1.4, 13, Z0 + 0.12);
    add(B(0.25, 7, 0.25), 'gold', s * 8.5 + 1.4, 13, Z0 + 0.12);
  }
  // ---- tường trước có cửa lớn sáng nắng
  for (const s of [-1, 1]) add(B(HX - 2.6, TOP, 0.6), 'darkwood', s * (2.6 + (HX - 2.6) / 2), TOP / 2, Z1 + 0.3);
  add(B(5.2, TOP - 7.5, 0.6), 'darkwood', 0, 7.5 + (TOP - 7.5) / 2, Z1 + 0.3);
  add(B(5.8, 0.4, 0.8), 'gold', 0, 7.5, Z1 + 0.2);
  for (const s of [-1, 1]) add(B(0.35, 7.5, 0.8), 'gold', s * 2.7, 3.75, Z1 + 0.2);
  const daylight = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 7.5), new THREE.MeshBasicMaterial({ color: 0xfff4dc, fog: false }));
  daylight.position.set(0, 3.75, Z1 + 0.55);
  daylight.rotation.y = Math.PI;
  scene.add(daylight);

  // ---- bậc lên đàn thờ
  for (let i = 0; i < 6; i++) {
    const z0 = -18 - i * 0.55, hgt = 0.35 * (i + 1);
    add(B(17 - i * 0.4, hgt, z0 - (Z0 + 0.5)), 'stone', 0, hgt / 2, (z0 + Z0 + 0.5) / 2);
    add(B(17 - i * 0.4, 0.06, 0.08), 'gold', 0, hgt, z0);
    add(B(4, 0.04, 0.56), 'purple', 0, hgt + 0.02, z0 - 0.27);
  }
  const P = 2.1; // mặt đàn
  // điện thờ nhỏ: cột vàng, mái cong, vách vàng chạm tròn, ngai sen, ngọn lửa
  const SZ = -28.5;
  add(B(11, 1, 6.5), 'stone', 0, P + 0.5, SZ);
  add(B(11.2, 0.12, 6.7), 'gold', 0, P + 1.0, SZ);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(C(0.3, 0.32, 7.5, 12), 'gold', sx * 4.6, P + 1 + 3.75, SZ + sz * 2.6);
  add(B(10.4, 0.6, 6.2), 'lacquer', 0, P + 8.8, SZ);
  const roof = new THREE.CylinderGeometry(0.3, 0.74, 2.6, 4, 1);
  roof.rotateY(Math.PI / 4).scale(14.5, 1, 9.5);
  add(roof, 'roof', 0, P + 10.4, SZ);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(new THREE.ConeGeometry(0.28, 2.2, 6), 'gold', sx * 7.6, P + 9.7, SZ + sz * 5.1, { rx: sz * 0.9, rz: -sx * 0.9 });
  add(new THREE.ConeGeometry(0.5, 2.4, 8), 'gold', 0, P + 12.9, SZ);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 7.4), new THREE.MeshStandardMaterial({ map: T.disk, emissiveMap: T.disk, emissive: 0xffffff, emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.3 }));
  back.position.set(0, P + 4.8, SZ - 2.4);
  scene.add(back);
  add(new THREE.TorusGeometry(3.9, 0.22, 8, 48), 'gold', 0, P + 4.9, SZ - 2.3);
  // ngai sen vàng
  for (let l = 0; l < 3; l++) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + l * 0.3, r = 1.7 - l * 0.4;
      const petal = new THREE.SphereGeometry(0.55 - l * 0.08, 10, 6).scale(0.55, 1.1, 0.25);
      add(petal, 'gold', Math.cos(a) * r, P + 2.2 + l * 0.35, SZ + Math.sin(a) * r, { ry: -a + Math.PI / 2, rx: 0.5 });
    }
  }
  add(C(1.9, 2.2, 1.1, 20), 'gold', 0, P + 1.55, SZ);
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffa040, emissiveIntensity: 3 });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12).scale(1, 1.9, 1), flameMat);
  flame.position.set(0, P + 3.6, SZ);
  scene.add(flame);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.set(7, 7, 1);
  halo.position.copy(flame.position);
  scene.add(halo);
  const flameLight = new THREE.PointLight(0xffb060, 260, 40, 1.6);
  flameLight.position.set(0, P + 4.5, SZ + 1.5);
  scene.add(flameLight);
  // bàn thờ, nến, đồ cúng
  add(B(5, 1.1, 1.4), 'lacquer', 0, P + 0.55, SZ + 4.2);
  add(B(5.2, 0.1, 1.6), 'gold', 0, P + 1.15, SZ + 4.2);
  for (let i = -2; i <= 2; i++) {
    add(C(0.07, 0.07, 0.6, 8), 'marble', i * 0.9, P + 1.5, SZ + 4.4);
    add(new THREE.SphereGeometry(0.08, 8, 6).scale(1, 1.8, 1), 'paper', i * 0.9, P + 1.88, SZ + 4.4);
    add(new THREE.SphereGeometry(0.28, 10, 6, 0, TAU, Math.PI / 2, Math.PI / 2), 'gold', i * 0.9 + 0.45, P + 1.48, SZ + 3.95);
  }

  // ---- chuông đồng treo
  const bells = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 6.5, TOP - 0.8, -3);
    const chain = new THREE.Mesh(C(0.08, 0.08, 3.5, 6), M.gold);
    chain.position.y = -1.75;
    const prof = [[0, 0], [0.4, 0.05], [0.75, 0.4], [0.9, 1.2], [1.05, 2.0], [1.4, 2.6], [1.45, 2.75], [1.2, 2.7], [0, 2.6]].map(([x, y]) => new THREE.Vector2(x, 2.75 - y));
    const bell = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), M.bronze);
    bell.material.side = THREE.DoubleSide;
    bell.position.y = -3.5 - 2.75;
    const bands = [0.6, 1.8, 2.4].map((y) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.9 + y * 0.18, 0.05, 6, 32), M.gold);
      t.rotation.x = Math.PI / 2;
      t.position.y = -3.5 - y;
      return t;
    });
    pivot.add(chain, bell, ...bands);
    scene.add(pivot);
    bells.push(pivot);
  }

  // ---- phướn treo giữa các cột
  const banners = [];
  const bannerMat = new THREE.MeshStandardMaterial({ map: T.banner, side: THREE.DoubleSide, roughness: 0.8 });
  for (const s of [-1, 1]) {
    for (const z of [-5, -11, -17, 1]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 9.5), bannerMat);
      b.geometry.translate(0, -4.75, 0);
      b.position.set(s * 8.9, TOP - 2.2, z);
      b.rotation.y = s * 0.25;
      scene.add(b);
      banners.push(b);
    }
    const big = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 13), bannerMat);
    big.geometry.translate(0, -6.5, 0);
    big.position.set(s * 6.2, TOP - 2.5, Z0 + 1.2);
    scene.add(big);
    banners.push(big);
  }

  // ---- đèn đá dọc lối, sư tử đá, lư hương
  const lantern = (x, z, s = 1) => {
    add(B(1.1 * s, 0.3 * s, 1.1 * s), 'stone', x, 0.15 * s, z);
    add(C(0.22 * s, 0.3 * s, 1.6 * s, 8), 'stone', x, 1.1 * s, z);
    add(B(1.0 * s, 0.18 * s, 1.0 * s), 'gold', x, 1.98 * s, z);
    add(B(0.78 * s, 0.85 * s, 0.78 * s), 'paper', x, 2.5 * s, z);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(B(0.08 * s, 0.9 * s, 0.08 * s), 'gold', x + a * 0.42 * s, 2.5 * s, z + b * 0.42 * s);
    add(new THREE.ConeGeometry(0.85 * s, 0.6 * s, 4), 'gold', x, 3.25 * s, z, { ry: Math.PI / 4 });
    add(new THREE.SphereGeometry(0.12 * s, 8, 6), 'gold', x, 3.65 * s, z);
  };
  for (const z of [5, 0, -5, -10, -15]) for (const s of [-1, 1]) lantern(s * 3.2, z, 0.9);
  for (const s of [-1, 1]) for (const z of [-20, -24]) lantern(s * 7.5, z, 1.0);
  for (const [z] of [[2.5], [-7.5], [-15]]) {
    const l = new THREE.PointLight(0xffb468, 90, 22, 1.7);
    l.position.set(0, 3, z);
    scene.add(l);
  }
  const lion = (x, z, face) => {
    add(B(2.2, 1.6, 2.8), 'stone', x, 0.8, z);
    add(B(2.4, 0.15, 3.0), 'gold', x, 1.6, z);
    // sư tử ngồi, mặt nhìn ra cửa: mông thấp sau, ngực ưỡn, chân trước thẳng
    const y = 1.68, S = (r) => new THREE.SphereGeometry(r, 14, 10);
    add(S(0.8).scale(1.05, 0.8, 1.1), 'bronze', x, y + 0.6, z - 0.55);
    add(S(0.68).scale(1, 1.3, 0.9), 'bronze', x, y + 1.25, z + 0.2);
    for (const s of [-1, 1]) {
      add(C(0.16, 0.2, 1.2, 10), 'bronze', x + s * 0.38, y + 0.6, z + 0.8);
      add(S(0.22).scale(1, 0.6, 1.3), 'bronze', x + s * 0.38, y + 0.1, z + 0.95);
      add(S(0.38).scale(1, 0.65, 1.2), 'bronze', x + s * 0.68, y + 0.32, z - 0.62);
    }
    // bờm tròn sau gáy phủ lọn xoăn, đầu tròn, mõm, mũi, mắt, mày
    add(S(0.95).scale(1.1, 1.05, 0.85), 'gold', x, y + 2.15, z + 0.3);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, r = i % 2 ? 0.85 : 0.62;
      add(S(0.22).scale(1, 1, 0.8), 'gold', x + Math.cos(a) * r * 1.12, y + 2.15 + Math.sin(a) * r, z + 0.05 - (i % 3) * 0.1);
    }
    add(S(0.62).scale(1.08, 0.98, 0.95), 'bronze', x, y + 2.12, z + 0.82);
    add(S(0.34).scale(1.3, 0.8, 1), 'bronze', x, y + 1.92, z + 1.35);
    add(S(0.12).scale(1.3, 0.8, 1), 'darkwood', x, y + 2.02, z + 1.68);
    add(B(0.45, 0.08, 0.16), 'darkwood', x, y + 1.72, z + 1.55);
    for (const s of [-1, 1]) {
      add(S(0.1), 'darkwood', x + s * 0.24, y + 2.3, z + 1.34);
      add(S(0.15).scale(1.5, 0.5, 0.8).rotateZ(-s * 0.35), 'gold', x + s * 0.26, y + 2.44, z + 1.28);
      add(S(0.16).scale(0.8, 1, 0.6), 'bronze', x + s * 0.52, y + 2.66, z + 0.7);
    }
    add(S(0.4), 'gold', x + face * 0.38, y + 0.3, z + 1.45);
  };
  lion(-5.2, -15.5, 1);
  lion(5.2, -15.5, -1);
  const burner = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2), M.bronze);
  bowl.material.side = THREE.DoubleSide;
  bowl.position.y = 1.9;
  burner.add(bowl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.1, 8, 32), M.gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.9;
  burner.add(rim);
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Mesh(C(0.12, 0.1, 1.3, 8), M.bronze);
    const a = (i / 3) * TAU;
    leg.position.set(Math.cos(a) * 0.75, 0.65, Math.sin(a) * 0.75);
    leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
    burner.add(leg);
  }
  for (let i = 0; i < 7; i++) {
    const st = new THREE.Mesh(C(0.025, 0.025, 1.1, 4), new THREE.MeshStandardMaterial({ color: 0xc03040 }));
    st.position.set((i - 3) * 0.13, 2.3, Math.sin(i) * 0.15);
    burner.add(st);
  }
  burner.position.set(-5.5, 0, 1.5);
  scene.add(burner);

  // khói hương: billboard bốc lên rồi tan
  const smokeGeo = new THREE.InstancedBufferGeometry();
  smokeGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  smokeGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = new Float32Array(26).map((_, i) => i / 26);
  smokeGeo.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  smokeGeo.instanceCount = seeds.length;
  const smokeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3(-5.5, 2.9, 1.5) } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float iSeed;
      uniform float uTime;
      uniform vec3 uOrigin;
      varying vec2 vUv;
      varying float vA;
      void main() {
        float age = fract(uTime * 0.09 + iSeed);
        vec3 c = uOrigin + vec3(sin(age * 7.0 + iSeed * 20.0) * age * 1.2, age * 9.0, cos(age * 5.0 + iSeed * 13.0) * age * 0.8);
        float s = 0.6 + age * 3.2;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vUv = position.xy + 0.5;
        vA = sin(age * 3.14159) * 0.22;
        gl_Position = projectionMatrix * viewMatrix * vec4(c + (right * position.x + up * position.y) * s, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vA;
      void main() {
        float a = smoothstep(0.5, 0.0, length(vUv - 0.5)) * vA;
        gl_FragColor = vec4(vec3(0.92, 0.86, 0.8), a);
      }`,
  });
  const smoke = new THREE.Mesh(smokeGeo, smokeMat);
  smoke.frustumCulled = false;
  scene.add(smoke);

  // ---- phong cảnh bên ngoài hai hành lang
  const view = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 80, 64, 1, true), new THREE.MeshBasicMaterial({ map: T.view, side: THREE.BackSide, fog: false }));
  view.position.set(0, 22, -12);
  T.view.wrapS = THREE.RepeatWrapping;
  T.view.repeat.set(2, 1);
  scene.add(view);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshStandardMaterial({ color: 0x5a7a4a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -2, -12);
  scene.add(ground);

  // ---- tia nắng qua cửa kính và bụi sáng
  const shafts = shaftsMesh(
    [
      { x: 0, y: 15.5, z: Z0 + 0.5, dir: new THREE.Vector3(0, -0.55, 1), len: 30, w: 2.6 },
      { x: -8.5, y: 14, z: Z0 + 0.5, dir: new THREE.Vector3(0.1, -0.6, 1), len: 24, w: 1.1 },
      { x: 8.5, y: 14, z: Z0 + 0.5, dir: new THREE.Vector3(-0.1, -0.6, 1), len: 24, w: 1.1 },
      { x: -14, y: 18, z: -6, dir: new THREE.Vector3(1, -0.8, 0.2), len: 20, w: 1.0 },
      { x: -14, y: 18, z: -18, dir: new THREE.Vector3(1, -0.8, 0.2), len: 20, w: 1.0 },
    ],
    0.2,
    0xffd8a0,
  );
  scene.add(shafts);
  const dust = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) dust.set([(Math.random() - 0.5) * 26, Math.random() * 20, Z0 + Math.random() * (Z1 - Z0)], i * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  const motes = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffe0a0, map: T.glow, size: 0.12, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(motes);

  // ---- ánh sáng chung
  scene.add(new THREE.HemisphereLight(0xffe0c0, 0x3a2010, 0.9));
  const sun = new THREE.DirectionalLight(0xffe4c0, 1.4);
  sun.position.set(-20, 30, -40);
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffd8b0, 0.25));

  for (const [mat, list] of Object.entries(buckets)) {
    const mesh = new THREE.Mesh(mergeGeometries(list), M[mat]);
    scene.add(mesh);
  }

  return { scene, bells, banners, flame, flameLight, halo, smokeMat, motes };
}

export class HallSystem {
  constructor() {
    this.hall = null;
    this.current = null;
    this.wantsExit = false;
  }

  get active() {
    return !!this.current;
  }

  enter(info, camera, controls) {
    if (!this.hall) this.hall = buildHall();
    this.current = this.hall;
    this.info = info;
    this.wantsExit = false;
    this.saved = { near: camera.near, far: camera.far };
    camera.near = 0.1;
    camera.far = 400;
    camera.updateProjectionMatrix();
    controls.stopAuto();
    controls.place(0, 3.4, Z1 - 2.5, 0, 0.04);
    controls.bounds = (pos) => this.keepInside(pos);
    document.body.classList.add('incave');
  }

  keepInside(pos) {
    pos.x = THREE.MathUtils.clamp(pos.x, -13.6, 13.6);
    pos.y = THREE.MathUtils.clamp(pos.y, 0.7, TOP - 1.5);
    pos.z = THREE.MathUtils.clamp(pos.z, Z0 + 1.5, Z1 + 0.5);
    // không chui vào trong đàn thờ
    if (pos.z < -18 && Math.abs(pos.x) < 8.6 && pos.y < 2.8) pos.y = 2.8;
    if (pos.z > Z1 - 0.2 && Math.abs(pos.x) < 2.4) this.wantsExit = true;
  }

  leave(camera, controls) {
    const d = this.info;
    this.current = null;
    this.wantsExit = false;
    controls.bounds = null;
    camera.near = this.saved.near;
    camera.far = this.saved.far;
    camera.updateProjectionMatrix();
    controls.place(d.x + Math.sin(d.yaw) * 10, d.y + 2.5, d.z + Math.cos(d.yaw) * 10, d.yaw + Math.PI, -0.12);
    document.body.classList.remove('incave');
  }

  render(renderer, camera, time) {
    const h = this.current;
    if (!h.envReady) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      h.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      h.scene.environmentIntensity = 0.55;
      pmrem.dispose();
      h.envReady = true;
    }
    h.bells.forEach((b, i) => (b.rotation.z = Math.sin(time * 0.7 + i * 1.7) * 0.035));
    h.banners.forEach((b, i) => (b.rotation.x = Math.sin(time * 0.6 + i) * 0.025));
    const f = 0.85 + Math.sin(time * 9) * 0.06 + Math.sin(time * 13.7) * 0.05;
    h.flame.scale.set(1, f, 1);
    h.flameLight.intensity = 240 * f;
    h.halo.material.opacity = 0.75 + (f - 0.85) * 2;
    h.smokeMat.uniforms.uTime.value = time;
    h.motes.rotation.y = Math.sin(time * 0.05) * 0.02;
    renderer.render(h.scene, camera);
  }
}
