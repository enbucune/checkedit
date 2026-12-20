// Thác nước: tìm sườn dốc trên núi, dò đường chảy xuống, phủ dải nước động và bọt sương.
import * as THREE from 'three';
import { world, heightAt, masksAt, mulberry } from './world.js';
import { instancedMaterial } from './models.js';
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
    const x = world.originX + (rnd() - 0.5) * world.sizeX * 0.9, z = world.originZ + (rnd() - 0.5) * world.sizeZ * 0.9;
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

const widthAt = u => 0.75 + u * 1.7;

// Lập chỉ mục cục bộ để cây cỏ không mọc giữa dòng, kể cả ở khúc ngoặt.
function channelMask(falls) {
  const cells = new Map();
  const key = (x, z) => Math.floor(x / 16) * 65536 + Math.floor(z / 16);
  for (const { path } of falls) {
    path.forEach(([x, , z], i) => {
      const r = widthAt(i / (path.length - 1)) + 0.35;
      for (let a = Math.floor((x - r) / 16); a <= Math.floor((x + r) / 16); a++) {
        for (let b = Math.floor((z - r) / 16); b <= Math.floor((z + r) / 16); b++) {
          const k = a * 65536 + b;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push({ x, z, r2: r * r });
        }
      }
    });
  }
  return (x, z) => cells.get(key(x, z))?.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < p.r2) ?? false;
}

function banks(falls, assets, inStream) {
  const rnd = mulberry(57913);
  const meshes = [];
  const stone = instancedMaterial({ fadeStart: 72, fadeEnd: 112 });
  const leaf = instancedMaterial({ fadeStart: 36, fadeEnd: 64, sway: 2.4 });
  for (const { path } of falls) {
    const by = {};
    for (let i = 1; i < path.length; i += 2) {
      const [x, , z] = path[i];
      const before = path[i - 1], after = path[Math.min(path.length - 1, i + 1)];
      const yaw = Math.atan2(after[2] - before[2], after[0] - before[0]);
      for (const side of [-1, 1]) {
        const d = side * (widthAt(i / (path.length - 1)) + .49 + rnd() * .65);
        const px = x - Math.sin(yaw) * d, pz = z + Math.cos(yaw) * d;
        const m = masksAt(px, pz), y = heightAt(px, pz);
        if (m.road > .2 || m.flat > .25 || y < .4 || inStream(px, pz)) continue;
        const cold = m.cold > .52 || y > 55;
        const kind = cold ? 'frostBank' : i % 4 === 1 && rnd() < .45 ? 'wildIris' : 'mossBank';
        if (!assets[kind]) continue;
        const obj = new THREE.Object3D();
        obj.position.set(px, y - .04, pz);
        obj.rotation.y = rnd() * Math.PI * 2;
        obj.scale.setScalar(.64 + rnd() * .86);
        obj.updateMatrix();
        (by[kind] ||= []).push(obj.matrix);
      }
    }
    for (const [name, list] of Object.entries(by)) {
      const mesh = new THREE.InstancedMesh(assets[name], name === 'wildIris' ? leaf : stone, list.length);
      mesh.name = name;
      list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.computeBoundingSphere();
      meshes.push(mesh);
    }
  }
  return meshes;
}

// Nhìn ngược dòng, nâng máy ảnh vừa đủ để tránh sườn núi chắn giữa.
export function waterfallView({ path }) {
  const at = new THREE.Vector3(...path[Math.floor(path.length * .65)]);
  at.y += .4;
  const end = new THREE.Vector3(...path[path.length - 1]);
  const dir = end.clone().sub(at).setY(0).normalize();
  let best;
  for (const angle of [.5, -.5, .18, -.18, .84, -.84]) {
    const eye = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle).multiplyScalar(13).add(at);
    eye.y = Math.max(at.y + 5, heightAt(eye.x, eye.z) + 5);
    for (let j = 1; j <= 32; j++) {
      const u = j / 32, p = at.clone().lerp(eye, u);
      const extra = heightAt(p.x, p.z) + .22 + 3 * u - p.y;
      if (extra > 0) eye.y += extra / u;
    }
    if (!best || eye.y < best.eye.y) best = { eye, at };
  }
  return best;
}

function ribbonGeometry(falls) {
  const across = 8;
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
      const w = widthAt(u);
      for (let j = 0; j <= across; j++) {
        const s = 2 * j / across - 1;
        const x = p.x + side.x * w * s, z = p.z + side.z * w * s;
        pos.push(x, heightAt(x, z) + .17 + .1 * (1 - s * s), z);
        uv.push(s * 0.5 + 0.5, len);
      }
    }
    for (let i = 0; i < steps; i++) {
      for (let k = 0; k < across; k++) {
        const a = base + i * (across + 1) + k, b = a + across + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function createWaterfalls(assets = {}) {
  const falls = findFalls();
  const group = new THREE.Group();
  const inStream = channelMask(falls);
  const clusters = banks(falls, assets, inStream);
  for (const mesh of clusters) group.add(mesh);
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
          float spray = texture(uNoise, vec2(vUv.x * .24, vUv.y * .008 - uTime * .04)).b;
          float foam = smoothstep(.32, .77, .46*n + .28*n2 + .26*spray);
          foam += .28 * (1.0 - foam) * smoothstep(.25,.46,abs(vUv.x - .5));
          float edge = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(.78, 1.0, vUv.x));
          vec3 col = mix(vec3(0.07, 0.25, 0.34), vec3(0.85, 0.92, 0.97), foam) * (uAmbient + uSunColor * 0.35);
          gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), edge * (0.65 + foam * 0.35) * smoothstep(0.0, 2.0, vUv.y));
        }`,
    }),
  );
  ribbon.frustumCulled = false;
  ribbon.renderOrder = 3;

  // Sương dày ở chân thác, hạt nhỏ bắn lên ở các đoạn chuyển từ dốc sang thoải.
  const pos = [], seed = [], scale = [];
  const emit = (point, count, size, phase) => {
    for (let i = 0; i < count; i++) {
      pos.push(...point);
      seed.push(i / count + phase);
      scale.push(size);
    }
  };
  falls.forEach(({ path, end }, i) => {
    emit(end, 26, 1, i * .37);
    let last = -3;
    for (let k = 1; k < path.length - 2; k++) {
      const drop = path[k - 1][1] - path[k][1];
      const brake = drop - (path[k][1] - path[k + 1][1]);
      if (k - last < 3 || drop < .88 || brake < .36) continue;
      emit(path[k], 14, Math.min(.69, .27 + .14 * brake), i + .29 * k);
      last = k;
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  geo.setAttribute('spraySize', new THREE.Float32BufferAttribute(scale, 1));
  const mist = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uScale: { value: 800 } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float seed, spraySize;
        uniform float uTime, uScale, uPixelScale;
        varying float vAge;
        void main() {
          float age = fract(uTime * .55 / sqrt(spraySize) + seed);
          float a = seed * 41.0;
          vec3 p = position + vec3(0., .29, 0.) +
            spraySize * vec3(cos(a) * age * 2.2, 6.8 * age * (1. - age), sin(a) * age * 2.2);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vAge = age;
          gl_PointSize = clamp(uScale * spraySize * (0.5 + age) / max(.01, -mv.z), 0.0, 80.0 * uPixelScale) * step(-mv.z, 500.0 * spraySize);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vAge;
        ${atmosphereGLSL}
        void main() {
          float a = (1.0 - smoothstep(0.05, 0.5, length(gl_PointCoord - 0.5))) * (1.0 - vAge) * 0.7;
          if (a < 0.01) discard;
          gl_FragColor = vec4(finalColor(uAmbient * 0.9 + uSunColor * 0.3), a);
        }`,
    }),
  );
  mist.frustumCulled = false;
  mist.renderOrder = 4;
  group.add(ribbon, mist);
  const update = (camera, viewportHeight) => {
    for (const mesh of clusters) {
      const sphere = mesh.boundingSphere;
      mesh.visible = sphere.center.distanceTo(camera.position) < sphere.radius + mesh.material.uniforms.uFade.value.y;
    }
    mist.material.uniforms.uScale.value = viewportHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
  };
  return { group, falls, update, inStream };
}
