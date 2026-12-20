// Bầu trời, đại dương, mây.
import * as THREE from 'three';
import { world, mulberry } from './world.js';
import { shared, atmosphereGLSL, cloudShadowGLSL } from './shaders.js';

export function createSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: shared,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform sampler2D uNoise;
      uniform float uRainbow;
      ${atmosphereGLSL}
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = skyColor(d);
        float s = dot(d, uSunDir);
        col += uSunColor * smoothstep(0.99955, 0.9998, s) * 6.0 * step(0.0, d.y) * (1.0 - uOvercast);
        // mây ti tầng cao
        if (d.y > 0.02) {
          vec2 q = d.xz / (d.y + 0.12);
          float n = texture(uNoise, q * vec2(0.012, 0.035) + uTime * 0.0001).r * 0.6
                  + texture(uNoise, q * vec2(0.05, 0.11)).g * 0.4;
          col = mix(col, uSkyHorizon * 1.15 + uSunColor * 0.08, smoothstep(0.52, 0.8, n) * smoothstep(0.02, 0.2, d.y) * 0.45);
        }
        // tầng mây đen khi mưa
        if (uOvercast > 0.01 && d.y > -0.02) {
          vec2 q = d.xz / (abs(d.y) + 0.18);
          float n = texture(uNoise, q * 0.011 + uTime * 0.00025).g * 0.65 + texture(uNoise, q * 0.037 - uTime * 0.0004).r * 0.35;
          col = mix(col, uSkyHorizon * (0.45 + n * 0.9), uOvercast * smoothstep(0.3, 0.65, n + uOvercast * 0.25) * 0.9);
        }
        // cầu vồng đối diện mặt trời
        if (uRainbow > 0.01 && d.y > 0.0) {
          vec3 anti = normalize(vec3(-uSunDir.x, -min(uSunDir.y, 0.45), -uSunDir.z));
          float ang = degrees(acos(clamp(dot(d, anti), -1.0, 1.0)));
          float x = (ang - 38.0) / 5.0;
          if (x > 0.0 && x < 1.0) {
            vec3 bow = clamp(vec3(1.5 - abs(x - 0.85) * 3.5, 1.5 - abs(x - 0.5) * 3.5, 1.5 - abs(x - 0.18) * 3.5), 0.0, 1.0);
            col += bow * sin(x * 3.14159) * 0.3 * uRainbow * smoothstep(0.0, 0.06, d.y);
          }
        }
        // sao đêm
        vec2 sp = vec2(atan(d.z, d.x) * 180.0, d.y * 260.0);
        float star = fract(sin(dot(floor(sp), vec2(12.9898, 78.233))) * 43758.5453);
        col += vec3(step(0.995, star) * smoothstep(0.35, 0.1, length(fract(sp) - 0.5))) * uNight * smoothstep(0.0, 0.15, d.y) * (1.0 - uOvercast);
        gl_FragColor = vec4(finalColor(col), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10; // vẽ sau cùng trong nhóm đục để khỏi tô thừa
  return mesh;
}

export function createOcean() {
  // đĩa lưới cực: dày gần camera, thưa ra tới chân trời
  const geo = new THREE.RingGeometry(0, 1, 96, 64);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const r = Math.hypot(x, y);
    const k = r > 0 ? (Math.pow(r, 3) * 60000) / r : 0;
    p.setXYZ(i, x * k, 0, -y * k);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uHeight: { value: world.tex.height },
      uShadow: { value: world.tex.shadow },
      uWorldOrigin: { value: new THREE.Vector2(world.originX, world.originZ) },
      uWorldSize: { value: new THREE.Vector2(world.sizeX, world.sizeZ) },
      uTexSize: { value: new THREE.Vector2(world.W, world.H) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uHeight;
      uniform sampler2D uShadow;
      uniform sampler2D uNoise;
      uniform vec2 uWorldSize;
      uniform vec2 uWorldOrigin;
      uniform vec2 uTexSize;
      varying vec3 vWorld;
      ${atmosphereGLSL}
      ${cloudShadowGLSL}
      vec3 srgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
      float seabed(vec2 uv) {
        vec2 t = clamp(uv * uTexSize - 0.5, vec2(0.0), uTexSize - 1.001);
        ivec2 i = ivec2(floor(t));
        vec2 f = t - vec2(i);
        float a = texelFetch(uHeight, i, 0).r, b = texelFetch(uHeight, i + ivec2(1, 0), 0).r;
        float c = texelFetch(uHeight, i + ivec2(0, 1), 0).r, d = texelFetch(uHeight, i + ivec2(1, 1), 0).r;
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      vec2 wave(vec2 p, float scale, vec2 vel) {
        vec2 q = (p * scale + vel * uTime) / 256.0;
        float e = 1.0 / 256.0;
        float h = texture(uNoise, q).r;
        return vec2(texture(uNoise, q + vec2(e, 0.0)).r - h, texture(uNoise, q + vec2(0.0, e)).r - h);
      }
      void main() {
        vec2 p = vWorld.xz;
        vec2 uv = (p - uWorldOrigin) / uWorldSize + 0.5;
        vec2 o = max(abs(uv - 0.5) - 0.5, 0.0);
        float bed = o.x + o.y > 0.0 ? -25.0 : seabed(uv);
        float depth = max(-bed, 0.0);
        float camD = distance(cameraPosition, vWorld);
        vec2 g = wave(p, 0.9, vec2(0.7, 0.45)) * 0.34 * (1.0 - smoothstep(80.0, 500.0, camD))
               + wave(p, 0.27, vec2(-0.35, 0.25)) * 0.34 * (1.0 - smoothstep(400.0, 1800.0, camD))
               + wave(p, 0.06, vec2(0.08, -0.06)) * 0.22
               + wave(p, 0.011, vec2(0.012, 0.01)) * 0.12;
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 R = reflect(-V, N);
        R.y = abs(R.y);
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(V, N), 0.0), 5.0);

        vec3 body = mix(srgb(88.0, 180.0, 176.0), srgb(30.0, 112.0, 144.0), smoothstep(0.2, 4.5, depth));
        body = mix(body, srgb(14.0, 52.0, 92.0), smoothstep(4.0, 19.0, depth));
        float sh = texture(uShadow, clamp(uv, 0.0, 1.0)).r;
        float cloud = cloudCover(p + uSunDir.xz / max(uSunDir.y, 0.15) * 240.0);
        float sunVis = sh * (1.0 - cloud * 0.55);
        body *= uAmbient * 0.9 + uSunColor * 0.32 * sunVis;
        vec3 col = mix(body, skyColor(R), fres * 0.85);
        col += uSunColor * pow(max(dot(R, uSunDir), 0.0), mix(380.0, 90.0, smoothstep(100.0, 2000.0, camD))) * 2.2 * sunVis;

        // sóng vỗ bờ
        float n = texture(uNoise, p * 0.006 + vec2(uTime * 0.0021, 0.0)).g;
        float surf = sin(depth * 5.5 - uTime * 1.6 + n * 12.0);
        float foam = (1.0 - smoothstep(0.0, 1.5, depth)) * smoothstep(0.35, 0.95, surf * 0.6 + n);
        foam = max(foam, 1.0 - smoothstep(0.02, 0.28, depth + (n - 0.5) * 0.25));
        foam *= 1.0 - smoothstep(500.0, 2200.0, camD) * 0.7;
        col = mix(col, vec3(0.8) * (uAmbient + uSunColor * 0.35), clamp(foam, 0.0, 1.0) * 0.85);

        float alpha = clamp(0.55 + depth * 0.45 + fres + foam, 0.0, 1.0);
        gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), alpha);
      }`,
    transparent: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

function puffTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rnd = mulberry(99);
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 36;
    const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.7, r = 10 + rnd() * 18;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.22)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}

export class Clouds {
  constructor() {
    const rnd = mulberry(42);
    this.puffs = [];
    for (let c = 0; c < 170; c++) {
      const cx = world.originX + (rnd() - 0.5) * world.sizeX * 1.5, cz = world.originZ + (rnd() - 0.5) * world.sizeZ * 1.5;
      const cy = 215 + rnd() * 70, s = 30 + rnd() * 60;
      const n = 8 + ((rnd() * 12) | 0);
      for (let i = 0; i < n; i++) {
        const dx = (rnd() - 0.5) * s * 3, dz = (rnd() - 0.5) * s * 2;
        const up = rnd() * s * 0.45 * Math.max(0, 1 - Math.abs(dx) / (s * 1.5));
        this.puffs.push({ x: cx + dx, y: cy + up, z: cz + dz, s: s * (0.7 + rnd() * 0.8), shade: Math.min(1, 0.35 + up / (s * 0.3)) });
      }
    }
    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    geo.setAttribute('uv', base.attributes.uv);
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(this.puffs.length * 4), 4);
    this.shade = new THREE.InstancedBufferAttribute(new Float32Array(this.puffs.length), 1);
    geo.setAttribute('iData', this.data);
    geo.setAttribute('iShade', this.shade);
    geo.instanceCount = this.puffs.length;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uMap: { value: puffTexture() }, uCenterX: { value: world.originX }, uWrap: { value: world.sizeX * 1.5 } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 iData;
        attribute float iShade;
        uniform float uTime;
        uniform float uWrap;
        uniform float uCenterX;
        varying vec2 vUv;
        varying float vShade;
        varying vec3 vWorld;
        varying float vFade;
        void main() {
          vec3 c = iData.xyz;
          c.x = uCenterX + mod(c.x - uCenterX + uTime * 4.0 + uWrap * 0.5, uWrap) - uWrap * 0.5;
          vec4 mv = viewMatrix * vec4(c, 1.0);
          mv.xy += position.xy * iData.w * vec2(1.5, 0.9);
          vUv = uv;
          vShade = iShade;
          vWorld = c;
          // mờ dần khi bay xuyên qua mây hoặc nhìn từ rất cao
          vFade = smoothstep(iData.w * 0.4, iData.w * 2.2, distance(cameraPosition, c)) * mix(1.0, 0.35, smoothstep(700.0, 2600.0, cameraPosition.y));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec2 vUv;
        varying float vShade;
        varying vec3 vWorld;
        varying float vFade;
        ${atmosphereGLSL}
        void main() {
          float a = texture(uMap, vUv).a;
          float light = clamp(vShade * 0.75 + vUv.y * 0.35, 0.0, 1.0);
          vec3 col = (uAmbient * 0.95 + uSunColor * 0.33 * light) * (1.0 - uOvercast * 0.55);
          gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), a * 0.8 * vFade);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.timer = 0;
  }

  // sắp xếp xa -> gần để trộn alpha đúng
  update(camera, dt) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.5;
    const wrap = world.sizeX * 1.5, t = shared.uTime.value * 4;
    const cam = camera.position;
    for (const p of this.puffs) {
      const x = world.originX + ((((p.x - world.originX + t + wrap / 2) % wrap) + wrap) % wrap) - wrap / 2;
      p.d = (x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
    }
    this.puffs.sort((a, b) => b.d - a.d);
    this.puffs.forEach((p, i) => {
      this.data.array.set([p.x, p.y, p.z, p.s], i * 4);
      this.shade.array[i] = p.shade;
    });
    this.data.needsUpdate = true;
    this.shade.needsUpdate = true;
  }
}
