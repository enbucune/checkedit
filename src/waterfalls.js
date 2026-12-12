// Thác nước: tìm sườn dốc trên núi, dò đường chảy xuống, phủ dải nước động và bọt sương.
import * as THREE from 'three';
import { world, heightAt, masksAt, mulberry } from './world.js';
import { shared, atmosphereGLSL } from './shaders.js';

// đi theo hướng dốc nhất từ một điểm trên cao
function trace(x, z) {
  const path = [[x, heightAt(x, z), z]];
  for (let i = 0; i < 34; i++) {
    const [px, py, pz] = path[path.length - 1];
    let best = null;
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const nx = px + Math.cos(ang) * 1.3, nz = pz + Math.sin(ang) * 1.3;
      const ny = heightAt(nx, nz);
      if (ny < py - 0.15 && (!best || ny < best[1])) best = [nx, ny, nz];
    }
    if (!best || best[1] < 1) break;
    path.push(best);
  }
  return path;
}

export function findFalls(max = 26) {
  const rnd = mulberry(555);
  const found = [];
  for (let t = 0; t < 90000 && found.length < max; t++) {
    const x = (rnd() - 0.5) * world.sizeX * 0.9, z = (rnd() - 0.5) * world.sizeZ * 0.9;
    const h = heightAt(x, z);
    if (h < 28 || h > 75) continue;
    const m = masksAt(x, z);
    if (m.desert > 0.2 || found.some((f) => Math.hypot(f.x - x, f.z - z) < 130)) continue;
    const path = trace(x, z);
    if (path.length < 12) continue;
    const drop = path[0][1] - path[path.length - 1][1];
    if (drop < 20) continue;
    found.push({ x, z, path, end: path[path.length - 1], drop });
  }
  return found;
}

function ribbonGeometry(falls) {
  const pos = [], uv = [], idx = [];
  for (const { path } of falls) {
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
    const steps = path.length * 3;
    const base = pos.length / 3;
    let len = 0, prev = null;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const p = curve.getPoint(u), tan = curve.getTangent(u);
      if (prev) len += p.distanceTo(prev);
      prev = p;
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const w = 0.75 + u * 1.7;
      for (const s of [-1, 0, 1]) {
        const x = p.x + side.x * w * s, z = p.z + side.z * w * s;
        pos.push(x, Math.max(heightAt(x, z), p.y - 0.2) + 0.3, z);
        uv.push(s * 0.5 + 0.5, len);
      }
    }
    for (let i = 0; i < steps; i++) {
      for (let k = 0; k < 2; k++) {
        const a = base + i * 3 + k;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function createWaterfalls() {
  const falls = findFalls();
  const group = new THREE.Group();
  const ribbon = new THREE.Mesh(
    ribbonGeometry(falls),
    new THREE.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          vUv = uv;
          vWorld = position;
          gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNoise;
        varying vec2 vUv;
        varying vec3 vWorld;
        ${atmosphereGLSL}
        void main() {
          float n = texture(uNoise, vec2(vUv.x * 0.055, vUv.y * 0.012 - uTime * 0.055)).r;
          float n2 = texture(uNoise, vec2(vUv.x * 0.14, vUv.y * 0.035 - uTime * 0.12)).g;
          float foam = smoothstep(0.35, 0.75, n * 0.6 + n2 * 0.4);
          float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          vec3 col = mix(vec3(0.07, 0.25, 0.34), vec3(0.85, 0.92, 0.97), foam) * (uAmbient + uSunColor * 0.35);
          gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), edge * (0.65 + foam * 0.35) * smoothstep(0.0, 2.0, vUv.y));
        }`,
    }),
  );
  ribbon.frustumCulled = false;
  ribbon.renderOrder = 3;

  // bụi nước ở chân thác
  const PER = 26;
  const pos = new Float32Array(falls.length * PER * 3), seed = new Float32Array(falls.length * PER);
  falls.forEach((f, i) => {
    for (let k = 0; k < PER; k++) {
      pos.set(f.end, (i * PER + k) * 3);
      seed[i * PER + k] = k / PER + i * 0.37;
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mist = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uScale: { value: 800 } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uScale, uPixelScale;
        varying float vAge;
        void main() {
          float age = fract(uTime * 0.55 + seed);
          float a = seed * 41.0;
          vec3 p = position + vec3(cos(a) * age * 2.2, 0.3 + sin(age * 3.14159) * 1.7, sin(a) * age * 2.2);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vAge = age;
          gl_PointSize = clamp(uScale * (0.5 + age) / -mv.z, 0.0, 80.0 * uPixelScale) * step(-mv.z, 500.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vAge;
        ${atmosphereGLSL}
        void main() {
          float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5)) * (1.0 - vAge) * 0.7;
          if (a < 0.01) discard;
          gl_FragColor = vec4(finalColor(uAmbient * 0.9 + uSunColor * 0.3), a);
        }`,
    }),
  );
  mist.frustumCulled = false;
  mist.renderOrder = 4;
  group.add(ribbon, mist);
  const update = (camera, viewportHeight) => {
    mist.material.uniforms.uScale.value = viewportHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
  };
  return { group, falls, update };
}
