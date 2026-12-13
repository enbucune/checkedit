// Lòng hang bay vào được: cảnh riêng gồm đường hầm uốn lượn, thạch nhũ, tinh thể, hồ ngầm.
import * as THREE from 'three';
import { cavePool } from './cavePool.js';
import { mulberry } from './world.js';

const THEMES = {
  ice: { rock: 0x7d93a8, glow: 0x7fd8ff, water: 0x2a6a90, fog: 0x0a1822 },
  fire: { rock: 0x6a4038, glow: 0xff7a2a, water: 0xd8480c, fog: 0x1a0804, lava: true },
  amber: { rock: 0x8a7458, glow: 0xffc860, water: 0x2a5a60, fog: 0x140e08 },
  jade: { rock: 0x5c7060, glow: 0x5affb0, water: 0x14705c, fog: 0x06140e },
  violet: { rock: 0x655a78, glow: 0xc080ff, water: 0x3a2a78, fog: 0x100a1c },
};

// chấm sáng tròn mờ viền
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

// Tách các mặt phát sáng một lần cho cả sáu hang, giữ màu đỉnh do Blender nướng.
function groupGlow(geo) {
  if (!geo || geo.groups.length) return;
  const { index, attributes: { fx } } = geo;
  let start = 0;
  const group = i => Number(fx.getX(index.getX(i)) > 0);
  for (let i = 3; i <= index.count; i += 3) {
    if (i === index.count || group(i) !== group(start)) {
      geo.addGroup(start, i - start, group(start));
      start = i;
    }
  }
}

function buildCave(seed, theme, assets) {
  const t = THEMES[theme];
  const rnd = mulberry(seed);
  const clock = { value: 0 };
  const gemMat = new THREE.MeshStandardMaterial({
    color: t.glow, emissive: t.glow, emissiveIntensity: 0.62, vertexColors: true,
    roughness: 0.18, metalness: 0.3, flatShading: true, side: THREE.DoubleSide,
  });
  const carved = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
  const finishes = [carved, gemMat];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(t.fog);
  scene.fog = new THREE.FogExp2(t.fog, 0.017);

  // trục hang
  const pts = [new THREE.Vector3(0, 0, 0)];
  let x = 0, y = 0;
  for (let i = 1; i <= 9; i++) {
    x += (rnd() - 0.5) * 26;
    y += (rnd() - 0.6) * 7;
    pts.push(new THREE.Vector3(x, y, -i * 24));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const N = 220, M = 40;
  // đại sảnh phình ra ở hai chỗ và cuối hang
  const radiusAt = (u) => 6 + 9 * Math.exp(-(((u - 0.45) / 0.09) ** 2)) + 13 * Math.exp(-(((u - 0.93) / 0.1) ** 2)) + Math.sin(u * 31 + seed) * 0.9;
  const samples = Array.from({ length: N + 1 }, (_, i) => {
    const u = i / N;
    const p = curve.getPointAt(u), dir = curve.getTangentAt(u);
    const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(side, dir).normalize();
    return { u, p, side, up, r: radiusAt(u) };
  });

  // vách hang: ống đá sần, đáy bằng hơn
  const pos = [], col = [], index = [];
  const base = new THREE.Color(t.rock), c = new THREE.Color();
  const noise = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + seed) * 43758.5453;
    return s - Math.floor(s);
  };
  const wallPoint = (s, a, k = 1) => {
    const down = Math.sin(a) < 0 ? 0.62 : 1;
    return s.p.clone().addScaledVector(s.side, Math.cos(a) * s.r * k).addScaledVector(s.up, Math.sin(a) * s.r * down * k);
  };
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= M; j++) {
      const jj = j % M;
      const a = (jj / M) * Math.PI * 2;
      const v = wallPoint(samples[i], a, 0.86 + noise(i, jj) * 0.3 + noise(Math.floor(i / 5), Math.floor(jj / 4)) * 0.16);
      pos.push(v.x, v.y, v.z);
      c.copy(base).multiplyScalar(0.7 + noise(i * 3, jj * 7) * 0.45 + Math.sin(v.y * 1.6) * 0.1);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j, b = a + M + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shell.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  shell.setIndex(index);
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: THREE.DoubleSide });
  scene.add(new THREE.Mesh(shell, rockMat));

  // cuối hang bịt kín
  const end = samples[N];
  const cap = new THREE.Mesh(new THREE.CircleGeometry(end.r * 1.5, 32), new THREE.MeshStandardMaterial({ color: t.rock, roughness: 1, side: THREE.DoubleSide }));
  cap.position.copy(end.p);
  cap.lookAt(samples[N - 1].p);
  scene.add(cap);

  const dummy = new THREE.Object3D();
  const instances = (geo, material, count, place) => {
    const mesh = new THREE.InstancedMesh(geo, material, count);
    for (let i = 0; i < count; i++) {
      place(i);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const stoneMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(t.rock).multiplyScalar(1.15), flatShading: true, roughness: 0.9 });
  // thạch nhũ (trần) và măng đá (nền)
  const spike = assets.flowstone || new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0);
  const calcite = new THREE.MeshStandardMaterial({ color: t.rock, vertexColors: true, roughness: 0.77, side: THREE.DoubleSide });
  // Nội suy trên đúng cạnh của lưới vách, thay vì đoán bán kính.
  function anchor(i, angle) {
    const u = (angle / (2 * Math.PI) + 1) % 1 * M;
    const j = Math.floor(u), offset = i * (M + 1) + j;
    return new THREE.Vector3().fromBufferAttribute(shell.attributes.position, offset)
      .lerp(new THREE.Vector3().fromBufferAttribute(shell.attributes.position, offset + 1), u - j);
  }
  const spikes = (count, ceiling) =>
    instances(spike, assets.flowstone ? calcite : stoneMat, count, () => {
      const i = 3 + Math.floor(rnd() * (N - 8));
      const s = samples[i];
      const a = (ceiling ? 0.5 : 1.5) * Math.PI + (rnd() - 0.5) * 1.9;
      const at = anchor(i, a);
      const len = Math.min(0.8 + rnd() * rnd() * 5, at.distanceTo(s.p) * 0.58);
      dummy.position.copy(at);
      dummy.rotation.set(ceiling ? Math.PI : 0, rnd() * 6.3, 0);
      dummy.scale.set(0.5 + rnd(), len, 0.5 + rnd());
    });
  spikes(260, true);
  spikes(200, false);

  // Cụm tinh thể mọc theo hướng vào lòng hang.
  const crystal = new THREE.OctahedronGeometry(0.5, 0);
  const clusters = Array.from({ length: 34 }, () => {
    const i = 6 + Math.floor(rnd() * (N - 12));
    const s = samples[i];
    const a = rnd() * Math.PI * 2;
    return { at: anchor(i, a), axis: s.p.clone().sub(wallPoint(s, a)).normalize() };
  });
  if (assets.prismBed) {
    instances(assets.prismBed, finishes, clusters.length, (i) => {
      const cl = clusters[i];
      dummy.position.copy(cl.at);
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cl.axis);
      dummy.rotateY(i * 2.39996);
      dummy.scale.setScalar(0.62 + 0.45 * noise(i, 89));
    });
  } else {
    instances(crystal, new THREE.MeshStandardMaterial({ color: t.glow, emissive: t.glow, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.2, flatShading: true }), clusters.length * 7, (i) => {
      const cl = clusters[(i / 7) | 0];
      const tilt = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.1).add(cl.axis).normalize();
      const len = 0.5 + rnd() * 1.7;
      dummy.position.copy(cl.at).addScaledVector(tilt, len * 0.3);
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tilt);
      dummy.scale.set(0.3 + rnd() * 0.25, len, 0.3 + rnd() * 0.25);
    });
  }
  dummy.quaternion.identity();

  // hồ ngầm (hoặc dung nham) ở đại sảnh
  for (const u of [0.45, 0.93]) {
    const s = samples[Math.round(u * N)];
    const pool = cavePool(t, s.r * 0.78, clock);
    pool.position.copy(s.p).y -= s.r * 0.46;
    scene.add(pool);
    // Bờ đá lởm chởm che rìa hồ khi đáy hang trũng xuống.
    instances(new THREE.IcosahedronGeometry(1, 0), stoneMat, 68, (i) => {
      const a = i * Math.PI / 34;
      const r = s.r * 0.78 - 0.45 + noise(i, 71) * 0.63;
      dummy.position.copy(pool.position).add(new THREE.Vector3(r * Math.cos(a), -1.85, r * Math.sin(a)));
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(1.45 + noise(i, 3), 2.5 + noise(i, 19), 1.95);
    });
  }

  // bàn thờ đá cổ ở cuối hang
  const altar = samples[Math.round(0.93 * N)];
  const shrine = new THREE.Group();
  if (assets.lotusSanctum && assets.votive) {
    shrine.add(new THREE.Mesh(assets.lotusSanctum, finishes));
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(assets.votive, finishes);
      lamp.position.set(5 * side, 0, 1);
      shrine.add(lamp);
    }
  } else {
    const gold = new THREE.MeshStandardMaterial({ color: 0xe0b43a, metalness: 0.7, roughness: 0.35, emissive: 0x4a3408 });
    const addPart = (geo, material, px, py, pz) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(px, py, pz);
      shrine.add(m);
    };
    addPart(new THREE.CylinderGeometry(3.4, 4, 1.2, 10), stoneMat, 0, 0.6, 0);
    addPart(new THREE.CylinderGeometry(2.2, 2.7, 0.9, 10), stoneMat, 0, 1.6, 0);
    addPart(new THREE.IcosahedronGeometry(1, 1).scale(1.4, 0.45, 1), gold, 0, 2.5, 0);
    addPart(new THREE.IcosahedronGeometry(0.75, 1).scale(0.95, 1.4, 0.75), gold, 0, 3.4, 0);
    addPart(new THREE.IcosahedronGeometry(0.45, 2), gold, 0, 4.65, 0);
    addPart(new THREE.TorusGeometry(1, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: t.glow }), 0, 4.65, -0.5);
    for (const px of [-5, 5]) {
      addPart(new THREE.CylinderGeometry(0.4, 0.55, 3.4, 8), stoneMat, px, 1.7, 1);
      addPart(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: 0xffb040 }), px, 3.9, 1);
    }
  }
  shrine.name = 'Sanctuary';
  const front = samples[Math.round(N * 0.87)].p;
  shrine.rotation.y = Math.atan2(front.x - altar.p.x, front.z - altar.p.z);
  shrine.position.copy(altar.p).y -= altar.r * 0.45;
  scene.add(shrine);

  // hạt bụi sáng lơ lửng
  const dust = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const s = samples[(rnd() * N) | 0];
    const v = wallPoint(s, rnd() * Math.PI * 2, rnd() * 0.75);
    dust.set([v.x, v.y, v.z], i * 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  const motes = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: t.glow, map: dotTexture(), size: 0.22, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(motes);

  // ánh sáng: nền yếu, đèn người bay và vài nguồn từ tinh thể
  scene.add(new THREE.HemisphereLight(new THREE.Color(t.glow), 0x181210, 0.55));
  for (const u of [0.04, 0.24, 0.45, 0.68, 0.93]) {
    const s = samples[Math.round(u * N)];
    const l = new THREE.PointLight(t.glow, u > 0.4 ? 260 : 120, 60, 1.7);
    l.position.copy(s.p).y += 1.5;
    scene.add(l);
  }
  const torch = new THREE.PointLight(0xffe2b8, 110, 48, 1.6);
  scene.add(torch);

  return { scene, curve, samples, torch, motes, clock, gemMat, shrine };
}

export class CaveSystem {
  constructor(assets = {}) {
    this.assets = assets;
    for (const key of ['lotusSanctum', 'votive', 'prismBed']) groupGlow(assets[key]);
    this.cache = new Map();
    this.current = null;
    this.info = null;
  }

  get active() {
    return !!this.current;
  }

  // đặt camera ở cửa trong, nhìn dọc hang
  enter(info, camera, controls, index) {
    if (!this.cache.has(info.name)) this.cache.set(info.name, buildCave(100 + index * 37, info.theme, this.assets));
    this.current = this.cache.get(info.name);
    this.info = info;
    this.saved = { near: camera.near, far: camera.far };
    camera.near = 0.2;
    camera.far = 400;
    camera.updateProjectionMatrix();
    const start = this.current.samples[5].p, ahead = this.current.samples[16].p;
    controls.stopAuto();
    controls.place(start.x, start.y, start.z, Math.atan2(start.x - ahead.x, start.z - ahead.z), 0);
    controls.bounds = (pos) => this.keepInside(pos);
    document.body.classList.add('incave');
  }

  viewSanctuary(controls) {
    if (!this.current) return;
    const { samples, shrine } = this.current;
    const eye = samples[Math.round((samples.length - 1) * 0.87)].p.clone();
    eye.y = shrine.position.y + 6;
    this.keepInside(eye);
    const look = shrine.position.clone().sub(eye);
    look.y += 3.45;
    controls.stopAuto();
    controls.place(eye.x, eye.y, eye.z, Math.atan2(-look.x, -look.z), Math.atan2(look.y, Math.hypot(look.x, look.z)));
  }

  // giữ camera trong lòng hang; trả về true nếu đã bay ngược ra khỏi cửa
  keepInside(pos) {
    const { samples } = this.current;
    let best = samples[0], bd = Infinity, bi = 0;
    for (let i = 0; i < samples.length; i++) {
      const d = pos.distanceToSquared(samples[i].p);
      if (d < bd) [best, bd, bi] = [samples[i], d, i];
    }
    const off = pos.clone().sub(best.p);
    const x = off.dot(best.side), y = off.dot(best.up);
    const limit = best.r * (y < 0 ? 0.42 : 0.7);
    const d = Math.hypot(x, y);
    if (d > limit) {
      const k = limit / d - 1;
      pos.addScaledVector(best.side, x * k).addScaledVector(best.up, y * k);
    }
    if (bi >= samples.length - 3) pos.copy(samples[samples.length - 3].p);
    if (bi <= 1) this.wantsExit = true;
  }

  leave(camera, controls) {
    const info = this.info;
    this.current = null;
    this.wantsExit = false;
    controls.bounds = null;
    camera.near = this.saved.near;
    camera.far = this.saved.far;
    camera.updateProjectionMatrix();
    // trở ra trước cửa hang, quay lưng lại cửa
    const fx = Math.sin(info.rot), fz = Math.cos(info.rot);
    controls.place(info.mouth.x + fx * 8, info.mouth.y + 2.5, info.mouth.z + fz * 8, info.rot + Math.PI, -0.1);
    document.body.classList.remove('incave');
  }

  render(renderer, camera, time) {
    const c = this.current;
    c.clock.value = time;
    c.gemMat.emissiveIntensity = 0.65 + Math.sin(time * 1.35) * 0.12;
    c.torch.position.copy(camera.position);
    c.motes.position.set(Math.sin(time * 0.3) * 0.4, Math.sin(time * 0.5) * 0.35, 0);
    renderer.render(c.scene, camera);
  }
}
