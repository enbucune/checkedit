// Hiệu ứng không khí: khói bếp, tuyết/cánh hoa/lá/cát bay, đom đóm, đèn trời, khinh khí cầu.
import * as THREE from 'three';
import { world, heightAt, masksAt, regionAt, mulberry } from './world.js';
import { shared, atmosphereGLSL } from './shaders.js';
import { part, merge, instancedMaterial } from './models.js';

// ---- khói: mọi chuyển động tính trong shader
function createSmoke(chimneys) {
  const PER = 9;
  const pos = new Float32Array(chimneys.length * PER * 3);
  const seed = new Float32Array(chimneys.length * PER);
  chimneys.forEach((c, i) => {
    for (let k = 0; k < PER; k++) {
      pos.set([c.x, c.y, c.z], (i * PER + k) * 3);
      seed[i * PER + k] = k / PER + c.p;
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uScale: { value: 800 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float uTime;
      uniform float uScale;
      uniform float uPixelScale;
      varying float vAge;
      varying vec3 vWorld;
      void main() {
        float age = fract(uTime * 0.16 + seed);
        vec3 p = position;
        p.y += age * 3.4;
        p.x += age * age * 2.2 + sin(age * 9.0 + seed * 20.0) * 0.18 * age;
        p.z += age * age * 0.7;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vAge = age;
        vWorld = p;
        gl_PointSize = clamp(uScale * (0.18 + age * 0.9) / -mv.z, 0.0, 90.0 * uPixelScale) * step(-mv.z, 260.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vAge;
      varying vec3 vWorld;
      ${atmosphereGLSL}
      void main() {
        float a = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)) * (1.0 - vAge) * smoothstep(0.0, 0.1, vAge) * 0.55;
        if (a < 0.01) discard;
        vec3 col = uAmbient * 0.7 + uSunColor * 0.2;
        gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), a);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return points;
}

// ---- hạt lượn quanh camera (lặp trong khối hộp)
function createDrift({ count, box, size, glow = false }) {
  const rnd = mulberry(count);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) pos[i] = rnd();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCenter: { value: new THREE.Vector3() },
      uBox: { value: new THREE.Vector3(...box) },
      uVel: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Color(1, 1, 1) },
      uAlpha: { value: 0 },
      uSize: { value: size },
      uScale: { value: 800 },
      uPixelScale: shared.uPixelScale,
      uGlow: { value: glow ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */ `
      uniform float uTime, uSize, uScale, uGlow, uPixelScale;
      uniform vec3 uCenter, uBox, uVel;
      varying float vTwinkle;
      void main() {
        vec3 p = position * uBox + uVel * uTime;
        p += vec3(sin(uTime * 0.9 + position.y * 40.0), sin(uTime * 0.7 + position.x * 50.0) * 0.4, cos(uTime * 0.8 + position.z * 45.0)) * 0.9;
        p = mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5 + uCenter;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vTwinkle = mix(1.0, smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(uTime * 2.3 + position.x * 90.0)), uGlow);
        gl_PointSize = clamp(uScale * uSize / -mv.z, 0.0, 14.0 * uPixelScale);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha;
      varying float vTwinkle;
      void main() {
        float a = smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5)) * uAlpha * vTwinkle;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 6;
  return points;
}

// ---- pháo hoa lễ hội trên các kinh đô, mọi chuyển động tính trong shader
function createFireworks(capitals) {
  const ROCKETS = 5, SPARKS = 110;
  const rnd = mulberry(777);
  const n = capitals.length * ROCKETS * SPARKS;
  const base = new Float32Array(n * 3), dir = new Float32Array(n * 3), seed = new Float32Array(n * 2);
  let i = 0;
  for (const s of capitals) {
    for (let r = 0; r < ROCKETS; r++) {
      const x = s.wx + (rnd() - 0.5) * 30, z = s.wz + (rnd() - 0.5) * 30, phase = rnd();
      for (let k = 0; k < SPARKS; k++, i++) {
        // hướng tia phân đều trên mặt cầu
        const y = 1 - (2 * (k + 0.5)) / SPARKS, a = k * 2.39996, q = Math.sqrt(1 - y * y), v = 0.85 + rnd() * 0.3;
        base.set([x, s.wy, z], i * 3);
        dir.set([Math.cos(a) * q * v, y * v, Math.sin(a) * q * v], i * 3);
        seed.set([phase, k / SPARKS], i * 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
  geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uNight: shared.uNight, uPixelScale: shared.uPixelScale, uScale: { value: 800 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aDir;
      attribute vec2 aSeed;
      uniform float uTime, uScale, uNight, uPixelScale;
      varying vec3 vColor;
      void main() {
        float t = uTime / 4.2 + aSeed.x;
        float cycle = floor(t), age = fract(t);
        float h = fract(sin((cycle + aSeed.x * 31.0) * 91.7) * 4375.85);
        float height = 16.0 + h * 12.0;
        vec3 p = position;
        float a;
        if (age < 0.25) {
          // quả pháo bay lên, kéo theo vệt ngắn
          float k = age / 0.25;
          p.y += height * (1.0 - pow(1.0 - max(k - aSeed.y * 0.18, 0.0), 2.0));
          a = step(aSeed.y, 0.16) * (1.0 - aSeed.y * 5.0);
          vColor = vec3(1.0, 0.8, 0.45);
        } else {
          // nổ bung rồi rơi chậm và tắt dần
          float k = (age - 0.25) / 0.75;
          p.y += height - k * k * 5.0;
          p += aDir * (6.0 + h * 4.0) * (1.0 - exp(-k * 5.0));
          a = pow(1.0 - k, 1.6) * (0.75 + 0.25 * sin(uTime * 30.0 + aSeed.y * 500.0));
          vColor = 0.55 + 0.45 * cos(6.2831 * (h * 3.7 + vec3(0.0, 0.33, 0.67)));
        }
        vColor *= a * uNight;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(uScale * 0.75 / -mv.z, 2.5 * uPixelScale, 18.0 * uPixelScale) * step(0.01, a) * step(-mv.z, 900.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vColor * a * 1.5, 1.0);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 6;
  return points;
}

function balloonModel() {
  const env = new THREE.SphereGeometry(2, 12, 10).toNonIndexed();
  env.scale(1, 1.15, 1);
  const g = part(env, 0xffffff, { y: 4.6, tint: 1 });
  // sọc xen kẽ
  const p = g.attributes.position, c = g.attributes.color, fx = g.attributes.fx;
  for (let i = 0; i < p.count; i += 3) {
    const a = Math.atan2(p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2), p.getX(i) + p.getX(i + 1) + p.getX(i + 2));
    if (Math.floor((a / Math.PI) * 4 + 8) % 2) for (let k = 0; k < 3; k++) {
      c.setXYZ(i + k, 0.9, 0.82, 0.6);
      fx.setY(i + k, 0);
    }
  }
  return merge([
    g,
    part(new THREE.CylinderGeometry(1.05, 0.5, 1.1, 10, 1, true), 0xd8a040, { y: 2.0 }),
    part(new THREE.BoxGeometry(0.8, 0.6, 0.8), 0x7a5030, { y: 0.4 }),
    part(new THREE.BoxGeometry(0.18, 0.35, 0.18), 0xffa030, { y: 1.3, glow: 1 }),
    ...[-0.35, 0.35].flatMap((x) => [-0.35, 0.35].map((z) => part(new THREE.BoxGeometry(0.03, 1.0, 0.03), 0x4a3525, { x, y: 1.15, z }))),
  ]);
}

export class Effects {
  constructor(settlements) {
    this.group = new THREE.Group();
    this.smoke = createSmoke(settlements.chimneys);
    this.snow = createDrift({ count: 2600, box: [90, 55, 90], size: 0.16 });
    this.petals = createDrift({ count: 700, box: [70, 30, 70], size: 0.17 });
    this.fireflies = createDrift({ count: 600, box: [80, 7, 80], size: 0.2, glow: true });
    this.group.add(this.smoke, this.snow, this.petals, this.fireflies);
    this.fireworks = createFireworks(settlements.sites.filter((s) => s.kind === 'capital'));
    this.group.add(this.fireworks);

    const rnd = mulberry(4321);
    const capitals = settlements.sites.filter((s) => s.kind === 'capital');
    this.balloons = [];
    // thế giới trung cổ: khinh khí cầu (thế kỷ 18) không hợp thời, chỉ giữ đèn trời
    for (const s of capitals) {
      for (let i = 0; i < 0; i++) {
        this.balloons.push({ x: s.wx, z: s.wz, y: s.wy + 24 + rnd() * 30, r: 25 + rnd() * 60, p: rnd() * 6.3, w: (rnd() < 0.5 ? -1 : 1) * (0.015 + rnd() * 0.02), c: [0xc0392b, 0x2e6da4, 0xd9822b, 0x3f8f5a, 0x8a4a9a][(rnd() * 5) | 0] });
      }
    }
    this.balloonMesh = new THREE.InstancedMesh(balloonModel(), instancedMaterial(), this.balloons.length);
    this.balloonMesh.frustumCulled = false;
    this.balloons.forEach((b, i) => this.balloonMesh.setColorAt(i, new THREE.Color(b.c)));

    // đèn trời thả từ thủ đô khi đêm xuống
    this.lanterns = [];
    for (const s of capitals) for (let i = 0; i < 40; i++) this.lanterns.push({ x: s.wx + (rnd() - 0.5) * 22, z: s.wz + (rnd() - 0.5) * 22, y: s.wy, p: rnd(), w: rnd() * 6.3 });
    const lanternGeo = new THREE.CylinderGeometry(0.22, 0.16, 0.4, 7);
    this.lanternMesh = new THREE.InstancedMesh(lanternGeo, new THREE.MeshBasicMaterial({ color: 0xffa640 }), this.lanterns.length);
    this.lanternMesh.frustumCulled = false;
    this.group.add(this.balloonMesh, this.lanternMesh);

    this.dummy = new THREE.Object3D();
    this.zone = { snow: 0, petal: 0, firefly: 0, color: new THREE.Color(1, 0.8, 0.85), vel: new THREE.Vector3(1.4, -0.7, 0.4) };
    this.timer = 0;
  }

  // chọn thời tiết theo vùng đang bay qua
  pickZone(cam) {
    const m = masksAt(cam.x, cam.z);
    const region = regionAt(cam.x, cam.z);
    const ground = heightAt(cam.x, cam.z);
    const low = cam.y - Math.max(ground, 0) < 60;
    const t = { snow: 0, petal: 0, firefly: 0, color: null, vel: null };
    if (low && ground > 0) {
      if (m.cold > 0.45 || ground > 60) t.snow = 0.85;
      else if (m.desert > 0.5) [t.petal, t.color, t.vel] = [0.6, [0.88, 0.7, 0.45], [7, -0.2, 2.5]]; // bụi cát
      else if (region && region.id === 4) [t.petal, t.color, t.vel] = [0.9, [0.9, 0.42, 0.14], [2.2, -1.1, 0.6]]; // lá đỏ
      else if (region && (region.id === 5 || region.id === 2)) [t.petal, t.color, t.vel] = [0.85, [1.0, 0.68, 0.78], [1.4, -0.7, 0.4]]; // cánh hoa
      if (m.desert < 0.5 && m.cold < 0.45) t.firefly = 1;
    }
    return t;
  }

  update(camera, time, dt, viewportHeight) {
    const cam = camera.position;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.4;
      this.target = this.pickZone(cam);
      if (this.target.color) {
        this.zone.color.setRGB(...this.target.color);
        this.zone.vel.set(...this.target.vel);
      }
    }
    const ease = 1 - Math.exp(-dt * 1.5);
    const z = this.zone, t = this.target;
    z.snow += (t.snow - z.snow) * ease;
    z.petal += (t.petal - z.petal) * ease;
    z.firefly += (t.firefly * shared.uNight.value - z.firefly) * ease;

    const scale = viewportHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
    this.smoke.material.uniforms.uScale.value = scale;
    this.fireworks.material.uniforms.uScale.value = scale;
    this.fireworks.visible = shared.uNight.value > 0.5;
    const dir = camera.getWorldDirection(this.dir || (this.dir = new THREE.Vector3()));
    const day = 1 - shared.uNight.value * 0.65;
    const set = (pts, alpha, cx, cy, cz, vel, color) => {
      const u = pts.material.uniforms;
      pts.visible = alpha > 0.02;
      u.uAlpha.value = alpha;
      u.uScale.value = scale;
      u.uCenter.value.set(cx, cy, cz);
      u.uVel.value.copy(vel);
      u.uColor.value.copy(color);
    };
    const fx = cam.x + dir.x * 28, fz = cam.z + dir.z * 28;
    this.v1 ||= new THREE.Vector3(0.8, -2.6, 0.5);
    this.v2 ||= new THREE.Vector3(0.1, 0, 0.1);
    this.c1 ||= new THREE.Color();
    set(this.snow, z.snow, fx, cam.y, fz, this.v1, this.c1.setScalar(day));
    set(this.petals, z.petal, fx, cam.y - 4, fz, z.vel, (this.c2 ||= new THREE.Color()).copy(z.color).multiplyScalar(day));
    set(this.fireflies, z.firefly, fx, Math.max(heightAt(fx, fz), 0) + 3, fz, this.v2, (this.c3 ||= new THREE.Color(0.85, 1.0, 0.35)));

    const d = this.dummy;
    this.balloons.forEach((b, i) => {
      const a = b.p + time * b.w;
      d.position.set(b.x + Math.cos(a) * b.r, b.y + Math.sin(time * 0.25 + b.p) * 2.5, b.z + Math.sin(a) * b.r);
      d.rotation.set(0, a, 0);
      d.scale.setScalar(0.95);
      d.updateMatrix();
      this.balloonMesh.setMatrixAt(i, d.matrix);
    });
    this.balloonMesh.instanceMatrix.needsUpdate = true;

    const night = shared.uNight.value;
    this.lanternMesh.visible = night > 0.5;
    if (this.lanternMesh.visible) {
      this.lanterns.forEach((l, i) => {
        const age = (time * 0.012 + l.p) % 1;
        d.position.set(l.x + age * 34 + Math.sin(time * 0.4 + l.w) * 1.2, l.y + 2 + age * 55, l.z + age * 12 + Math.cos(time * 0.3 + l.w));
        d.rotation.set(0, l.w, 0);
        d.scale.setScalar(Math.min(1, age * 12) * Math.min(1, (1 - age) * 6));
        d.updateMatrix();
        this.lanternMesh.setMatrixAt(i, d.matrix);
      });
      this.lanternMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
