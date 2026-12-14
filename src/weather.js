// Thời tiết: quang đãng -> mưa -> giông bão, sấm chớp, cầu vồng sau mưa.
import * as THREE from 'three';
import { shared } from './shaders.js';

export const MODES = [
  { key: 'auto', label: 'Tự động' },
  { key: 'clear', label: 'Quang đãng' },
  { key: 'rain', label: 'Mưa' },
  { key: 'storm', label: 'Giông bão' },
];
// chu kỳ tự động (giây, độ mưa, độ giông)
const CYCLE = [[150, 0, 0], [45, 0.7, 0], [35, 1, 1], [30, 0.5, 0], [70, 0, 0]];

function createRain(count = 5000) {
  const pos = new Float32Array(count * 6);
  const end = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = Math.random(), y = Math.random(), z = Math.random();
    pos.set([x, y, z, x, y, z], i * 6);
    end[i * 2 + 1] = 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uPixelScale: shared.uPixelScale, uAlpha: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uWind: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float end;
      uniform float uTime, uWind;
      uniform vec3 uCenter;
      varying float vEnd;
      void main() {
        vec3 box = vec3(70.0, 44.0, 70.0);
        vec3 vel = vec3(uWind, -38.0, uWind * 0.4);
        vec3 p = position * box + vel * uTime;
        p = mod(p - uCenter + box * 0.5, box) - box * 0.5 + uCenter;
        p -= vel * end * 0.032;
        vEnd = end;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAlpha, uPixelScale;
      varying float vEnd;
      // nét mưa luôn rộng 1 điểm ảnh: khi siêu lấy mẫu thì đậm lên để sau khi gộp vẫn rõ như lúc xem
      void main() { gl_FragColor = vec4(0.72, 0.8, 0.9, min(1.0, uAlpha * uPixelScale) * (1.0 - vEnd * 0.8)); }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 7;
  return lines;
}

function createBolt() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(120 * 3), 3));
  const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xe8f0ff, transparent: true }));
  line.frustumCulled = false;
  line.visible = false;
  return line;
}

export class Weather {
  constructor() {
    this.mode = 0;
    this.rain = 0;
    this.storm = 0;
    this.wet = 0; // còn ẩm sau mưa -> cầu vồng
    this.flash = 0;
    this.clock = 0;
    this.nextBolt = 3;
    this.onThunder = () => {};
    this.group = new THREE.Group();
    this.drops = createRain();
    this.bolt = createBolt();
    this.group.add(this.drops, this.bolt);
    this.capture();
  }

  // lưu màu theo giờ trong ngày làm gốc để pha thời tiết lên trên
  capture() {
    this.base = {
      sun: shared.uSunColor.value.clone(),
      zenith: shared.uSkyZenith.value.clone(),
      horizon: shared.uSkyHorizon.value.clone(),
      ambient: shared.uAmbient.value.clone(),
    };
  }

  cycleMode() {
    this.mode = (this.mode + 1) % MODES.length;
    return MODES[this.mode];
  }

  targets() {
    const key = MODES[this.mode].key;
    if (key === 'clear') return [0, 0];
    if (key === 'rain') return [0.75, 0];
    if (key === 'storm') return [1, 1];
    let t = this.clock % CYCLE.reduce((s, c) => s + c[0], 0);
    for (const [dur, rain, storm] of CYCLE) {
      if (t < dur) return [rain, storm];
      t -= dur;
    }
    return [0, 0];
  }

  strike(camera) {
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const a = Math.atan2(dir.z, dir.x) + (Math.random() - 0.5) * 1.8;
    const d = 130 + Math.random() * 320;
    let x = camera.position.x + Math.cos(a) * d, z = camera.position.z + Math.sin(a) * d, y = 240;
    const arr = this.bolt.geometry.attributes.position.array;
    let n = 0;
    const seg = (ax, ay, az, bx, by, bz) => {
      if (n < 120 - 1) {
        arr.set([ax, ay, az, bx, by, bz], n * 3);
        n += 2;
      }
    };
    while (y > 2) {
      const nx = x + (Math.random() - 0.5) * 22, nz = z + (Math.random() - 0.5) * 22, ny = y - 9 - Math.random() * 10;
      seg(x, y, z, nx, ny, nz);
      if (Math.random() < 0.25) seg(nx, ny, nz, nx + (Math.random() - 0.5) * 40, ny - 14, nz + (Math.random() - 0.5) * 40);
      [x, y, z] = [nx, ny, nz];
    }
    this.bolt.geometry.setDrawRange(0, n);
    this.bolt.geometry.attributes.position.needsUpdate = true;
    this.flash = 1;
    this.onThunder(d);
  }

  update(camera, dt) {
    this.clock += dt;
    const [rain, storm] = this.targets();
    const k = 1 - Math.exp(-dt * 0.45);
    this.rain += (rain - this.rain) * k;
    this.storm += (storm - this.storm) * k;
    this.wet = this.rain > 0.35 ? 1 : Math.max(0, this.wet - dt / 60);

    if (this.storm > 0.5) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.strike(camera);
        this.nextBolt = 2 + Math.random() * 7;
      }
    }
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.bolt.visible = this.flash > 0.45 && Math.sin(this.flash * 40) > -0.4;

    // pha màu trời xám khi u ám
    const over = Math.min(1, this.rain * 0.85 + this.storm * 0.35);
    const mix = (out, base, grey, dim) => {
      const lum = base.r * 0.3 + base.g * 0.55 + base.b * 0.15;
      out.copy(base).lerp((this.tmp ||= new THREE.Color()).setRGB(lum * 0.92, lum * 0.97, lum * 1.08), over * grey).multiplyScalar(1 - over * dim);
    };
    const b = this.base;
    mix(shared.uSunColor.value, b.sun, 0.8, 0.72);
    mix(shared.uSkyZenith.value, b.zenith, 0.9, 0.2 + this.storm * 0.35);
    mix(shared.uSkyHorizon.value, b.horizon, 0.85, 0.25 + this.storm * 0.3);
    mix(shared.uAmbient.value, b.ambient, 0.6, 0.12 + this.storm * 0.18);
    const f = this.flash * this.flash;
    shared.uAmbient.value.r += f * 1.4;
    shared.uAmbient.value.g += f * 1.5;
    shared.uAmbient.value.b += f * 1.9;
    shared.uSkyHorizon.value.r += f * 0.35;
    shared.uSkyHorizon.value.g += f * 0.38;
    shared.uSkyHorizon.value.b += f * 0.5;
    shared.uOvercast.value = over;
    shared.uRainbow.value = this.wet * (1 - Math.min(1, this.rain * 1.8)) * (1 - shared.uNight.value);

    const u = this.drops.material.uniforms;
    // mưa chỉ thấy khi bay dưới tầng mây
    const under = 1 - THREE.MathUtils.smoothstep(camera.position.y, 150, 260);
    u.uAlpha.value = this.rain * 0.55 * under;
    u.uWind.value = 3 + this.storm * 11;
    this.drops.visible = u.uAlpha.value > 0.02;
    const dir = camera.getWorldDirection(this.dir || (this.dir = new THREE.Vector3()));
    u.uCenter.value.copy(camera.position).addScaledVector(dir, 24);
    this.under = under;
  }
}
