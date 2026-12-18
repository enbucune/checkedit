import * as THREE from 'three';
import { hasRole, isVillage } from './plan.js';
import { inField } from './settlements.js';
import { HIGH } from './highlands.js';
import { merge, part } from './models.js';
import { CellScatter, RING8, TAU } from './scatter.js';
import { atmosphereGLSL } from './shaders.js';
import { around, ball, box, cyl, limb } from './wonderkit.js';
import { heightAt, masksAt, mulberry } from './world.js';

export const CELL = 36;
export const LAND = { heightAt, masksAt };
// Với range = 68 có nhiều nhất 5 × 5 ô, mỗi ô tối đa bốn hồ.
export const CAPS = {
  poolWater: 100, basin: 100, rim: 100, snow: 100, spillway: 75, steam: 300,
  bambooSpout: 25, waterJet: 25, fence: 100, shelter: 25, bench: 25, towel: 25,
  bucket: 25, lantern: 25, bathingMonkey: 150, seatedMonkey: 50,
};

const RX = 1.93, RZ = 1.46, STEP = 3.48, MAX_GRADE = 0.27;
const WOOD = 0x956046, CEDAR = 0xd99a63, BAMBOO = 0xabbf68, BINDING = 0xf2cd89;
const FUR = 0x97867a, CHEEK = 0xf29a9b;
// Bỏ hai viên trên trục dòng chảy để chừa miệng tràn ở cả hai đầu hồ.
const stones = around(20, (a, i) => ({
  x: RX * Math.sin(a), z: RZ * Math.cos(a), yaw: a,
  width: 0.37 + 0.055 * Math.cos(i * 2.2), height: 0.22 + 0.055 * Math.sin(i * 1.8),
  color: [0x889397, 0xabb2ae, 0xa5988f, 0xb3a598][i % 4],
})).filter((_, i) => i % 10 !== 0);

function poolModels() {
  const disc = (rx, rz) => new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(rx, 1, rz);
  const poolWater = merge([
    part(disc(RX, RZ), 0x86efdb, { glow: 0.18 }),
    part(disc(RX * 0.86, RZ * 0.83), 0x45d6c9, { x: -0.06, y: 0.008, glow: 0.16 }),
    ...[-0.69, 0.48].map((x, i) => part(new THREE.TorusGeometry(0.32, 0.018, 4, 12, Math.PI * 1.3)
      .rotateX(-Math.PI / 2).scale(1, 1, 0.62), 0xc1fff0, { x, y: 0.026, z: 0.25 - i * 0.8 })),
  ]);
  // Thành hồ có vân khoáng sáng, kéo từ mặt nước xuống dưới chân bờ thấp nhất.
  const basin = merge([
    part(cyl(1, 1.11, 0.9, 24).scale(RX, 1, RZ), 0x9c8b79, { y: -0.55 }),
    part(cyl(1.025, 1.055, 0.13, 24).scale(RX, 1, RZ), 0xe3cba3, { y: -0.08 }),
  ]);
  const rim = merge(stones.map(({ x, z, yaw, width, height, color }) =>
    part(ball(1, width, height, 0.26), color, { x, z, ry: yaw, y: 0.035 })));
  const snow = merge(stones.map(({ x, z, yaw, width, height }) =>
    part(ball(1, width * 0.89, height * 0.48, 0.215), 0xf2f9ff, { x, z, ry: yaw, y: 0.035 + height * 0.69 })));
  // Máng tràn dài một đơn vị dọc +Z, khi đặt sẽ nghiêng từ mặt hồ trên đến mặt hồ dưới.
  const spillway = merge([
    part(box(0.37, 0.095, 1), 0xbda98c, { y: -0.068, z: 0.5 }),
    part(box(0.27, 0.04, 1), 0x64e6d8, { z: 0.5, glow: 0.16 }),
    part(box(0.04, 0.012, 0.88), 0xc4fff1, { x: 0.065, y: 0.023, z: 0.51 }),
  ]);
  return { poolWater, basin, rim, snow, spillway, steam: part(new THREE.PlaneGeometry(1, 1), 0xffffff) };
}

function spoutModels() {
  const inlet = [0, 1.13, -2.78], mouth = [0, 0.58, -1.32];
  const along = t => inlet.map((v, i) => v + (mouth[i] - v) * t);
  const bambooSpout = merge([
    limb(inlet, mouth, 0.115, 0.11, BAMBOO, {}, 10),
    ...[0.12, 0.42, 0.72, 0.98].map(t => limb(along(t - 0.015), along(t), 0.125, 0.125, BINDING, {}, 10)),
    limb(mouth, along(1.004), 0.084, 0.084, 0x69502f, {}, 10),
    ...[-0.12, 0.12].map(x => limb([x, -1.3, -2.28], [x, 1.04, -2.28], 0.067, 0.058, WOOD)),
    limb([-0.23, 0.84, -2.28], [0.23, 0.84, -2.28], 0.061, 0.061, BINDING),
  ]);
  const bend = [0, 0.47, -1.19], impact = [0, 0.009, -1.06];
  const waterJet = merge([
    limb(mouth, bend, 0.062, 0.049, 0x99f6e8, { glow: 0.17 }),
    limb(bend, impact, 0.049, 0.037, 0x9cf8ed, { glow: 0.17 }),
    part(new THREE.TorusGeometry(0.14, 0.021, 5, 12).rotateX(-Math.PI / 2), 0xddfff5,
      { y: 0.03, z: impact[2] }),
  ]);
  return { bambooSpout, waterJet };
}

function shelterModels() {
  const roof = [part(box(2.7, 0.15, 1.84), CEDAR, { y: -0.06 })];
  for (const x of [-1.18, 1.18]) {
    for (const z of [-0.79, 0.79]) roof.push(part(box(0.13, 2.55, 0.13), WOOD, { x, y: 0.49, z }));
    roof.push(part(box(0.14, 0.13, 1.97), CEDAR, { x, y: 1.74 }));
  }
  for (const side of [-1, 1]) {
    for (let i = -4; i <= 4; i++) {
      roof.push(part(box(0.35, 0.095, 1.27), i % 2 ? 0xb57451 : 0xc48556,
        { x: i * 0.34, y: 1.99, z: side * 0.57, rx: side * 0.45 }));
    }
  }
  roof.push(part(cyl(0.085, 0.085, 3.17).rotateZ(Math.PI / 2), CEDAR, { y: 2.27 }));
  const bench = merge([part(box(1.52, 0.09, 0.47), 0xedbc80, { y: 0.4, z: 0.31 }),
    ...[-0.55, 0.55].map(x => part(box(0.13, 0.37, 0.37), WOOD, { x, y: 0.19, z: 0.31 }))]);
  const towel = merge([part(box(0.43, 0.039, 0.45), 0xffeed7, { x: -0.32, y: 0.467, z: 0.28 }),
    part(box(0.43, 0.19, 0.036), 0xffeed7, { x: -0.32, y: 0.39, z: 0.055 }),
    part(box(0.43, 0.026, 0.04), 0xf18779, { x: -0.32, y: 0.33, z: 0.054 })]);
  const bucket = merge([
    part(cyl(0.205, 0.155, 0.27, 10), CEDAR, { x: 0.75, y: 0.15, z: -0.39 }),
    part(cyl(0.17, 0.17, 0.008, 10), 0x725746, { x: 0.75, y: 0.287, z: -0.39 }),
    ...[0.08, 0.235].map(y => part(cyl(0.171 + y * 0.17, 0.168 + y * 0.17, 0.023, 10), 0x68696a, { x: 0.75, y, z: -0.39 })),
    part(new THREE.TorusGeometry(0.184, 0.018, 4, 12, Math.PI), WOOD, { x: 0.75, y: 0.275, z: -0.39 }),
  ]);
  const lantern = merge([
    limb([0.84, 1.84, -0.76], [0.84, 1.58, -0.76], 0.014, 0.014, WOOD),
    part(ball(0.205, 1, 1.27, 1), 0xffac75, { x: 0.84, y: 1.37, z: -0.76, glow: 0.65 }),
    ...[1.15, 1.59].map(y => part(cyl(0.105, 0.105, 0.04), WOOD, { x: 0.84, y, z: -0.76 })),
    part(cyl(0.02, 0.038, 0.11), 0xcc514c, { x: 0.84, y: 1.085, z: -0.76 }),
  ]);
  const fence = merge([
    ...[-1.49, 0, 1.49].map(z => part(cyl(0.071, 0.079, 1.72), WOOD, { y: -0.14, z })),
    ...[0.29, 0.57].map(y => limb([0, y, -1.62], [0, y, 1.62], 0.053, 0.057, BAMBOO)),
  ]);
  return { shelter: merge(roof), bench, towel, bucket, lantern, fence };
}

function monkeyModels() {
  // Gốc ở mặt nước, vai ngập một phần. Khỉ trên bờ ngồi co gối dưới cùng mẫu đầu.
  const shoulders = [
    part(ball(0.24, 1.32, 0.72, 0.82), FUR, { y: 0.005 }),
    part(ball(0.226, 1.07, 1, 0.95), 0xa0988e, { y: 0.236 }),
    part(ball(0.173, 1, 0.95, 0.52), CHEEK, { y: 0.228, z: 0.155 }),
    part(ball(0.091, 1.02, 0.73, 0.74), 0xda8081, { y: 0.183, z: 0.224 }),
    part(ball(0.038, 1, 0.6, 0.5, 0), 0x884f51, { y: 0.204, z: 0.279 }),
  ];
  for (const side of [-1, 1]) {
    shoulders.push(part(ball(0.059, 0.8, 1, 0.75), CHEEK, { x: side * 0.22, y: 0.237 }),
      part(ball(0.028, 1, 0.58, 0.55), 0x493e43, { x: side * 0.075, y: 0.271, z: 0.232 }));
  }
  const bathingMonkey = merge(shoulders);
  const seatedMonkey = merge([
    bathingMonkey.clone().translate(0, 0.36, 0),
    part(ball(0.255, 1, 1.1, 0.9), FUR, { y: 0.247 }),
    ...[-1, 1].map(side => part(ball(0.145, 0.93, 0.79, 1.2), FUR, { x: side * 0.161, y: 0.11, z: 0.1 })),
    ...[-1, 1].map(side => limb([side * 0.23, 0.39, 0], [side * 0.15, 0.198, 0.217], 0.083, 0.054, 0x87786e)),
  ]);
  return { bathingMonkey, seatedMonkey };
}

export function hotspringModels() {
  return { ...poolModels(), ...spoutModels(), ...shelterModels(), ...monkeyModels() };
}

export function planHotspringCell(cx, cz, ctx = {}, land = ctx.land ?? LAND) {
  const items = [];
  for (const c of ctx.clearings ?? []) {
    if (!isVillage(c) || (c.kind ?? 'village') !== 'village' || !hasRole(c, 'onsen')) continue;
    const reach = (c.r ?? 0) + 34;
    if (c.x < cx * CELL - reach || c.x >= (cx + 1) * CELL + reach
      || c.z < cz * CELL - reach || c.z >= (cz + 1) * CELL + reach) continue;
    const spring = villageSpring(c, ctx, land);
    if (spring?.cx === cx && spring.cz === cz) items.push(...spring.items);
  }
  return items;
}

function villageSpring(c, ctx, land) {
  const rnd = mulberry(Math.imul(Math.round(c.x), 2654435761) ^ Math.imul(Math.round(c.z), 2246822519) ^ 0x5a71ce ^ (ctx.seed ?? 0));
  const start = c.hill?.a ?? rnd() * TAU;
  // Chọn cả cụm từ tâm làng. Ô chứa tâm cụm chịu trách nhiệm dựng tất cả các hồ.
  for (const gap of [14, 24, 34]) {
    for (let i = 0; i < 12; i++) {
      const a = start + i * TAU / 12, distance = (c.r ?? 0) + gap;
      const x = c.x + distance * Math.cos(a), z = c.z + distance * Math.sin(a);
      const items = springAt(x, z, ctx, land, rnd);
      if (items.length) return { cx: Math.floor(x / CELL), cz: Math.floor(z / CELL), items };
    }
  }
  return null;
}

function springAt(ox, oz, ctx, land, rnd) {
  const gx = (land.heightAt(ox + 1, oz) - land.heightAt(ox - 1, oz)) / 2;
  const gz = (land.heightAt(ox, oz + 1) - land.heightAt(ox, oz - 1)) / 2;
  const grade = Math.hypot(gx, gz);
  if (grade > MAX_GRADE) return [];
  const yaw = grade > 0.005 ? Math.atan2(-gx, -gz) : rnd() * TAU;
  const sn = Math.sin(yaw), cs = Math.cos(yaw);
  const point = (u, v) => ({ x: ox + cs * u + sn * v, z: oz - sn * u + cs * v });

  // Lấy mẫu cả lòng lẫn mép từng hồ, chân rào và nền lán. Trục v hướng xuống dốc.
  function footprint(u, v, ru, rv) {
    const p = point(u, v), center = land.heightAt(p.x, p.z);
    let lo = center, hi = center;
    function suitable(du, dv) {
      const { x, z } = point(u + du, v + dv);
      const h = du || dv ? land.heightAt(x, z) : center, m = land.masksAt(x, z);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
      // Ngưỡng cao và lạnh của làng onsen trong quy hoạch.
      return h > 6 && (h >= HIGH || m.cold > 0.15) && !(m.river > 0.15 || m.road > 0.25)
        && Math.abs(h - center) <= MAX_GRADE * Math.hypot(du, dv);
    }
    if (!suitable(0, 0)) return null;
    for (const [dx, dz] of RING8) {
      if (!suitable(dx * ru, dz * rv) || !suitable(dx * ru * 0.5, dz * rv * 0.5)) return null;
    }
    return { ...p, lo, hi };
  }

  const count = 2 + Math.floor(rnd() * 3), pools = [];
  const reach = Math.max(6.3, (count - 1) * STEP / 2 + 3.2);
  if (ctx.clearings?.some(c => Math.hypot(ox - c.x, oz - c.z) <= reach + (c.r ?? 0) || inField(c, ox, oz, reach))
    || ctx.sites?.some(s => Math.hypot(ox - s.wx, oz - s.wz) <= reach + (s.radius ?? 0))) return [];
  for (let i = 0; i < count; i++) {
    const v = (i - (count - 1) / 2) * STEP, s = 0.94 + rnd() * 0.12;
    const ground = footprint(0, v, (RX + 0.3) * s, (RZ + 0.29) * s);
    const fence = footprint(-2.95, v, 0.13, 1.64);
    if (!ground || !fence) return [];
    if (i > 0 && !footprint(0, v - STEP / 2, 0.23, 0.5)) return [];
    pools.push({ ...ground, s, v, fence });
  }
  const deck = footprint(4.15, 0, 2.12, 1.46);
  if (!deck || !footprint(0, pools[0].v - 2.2, 0.26, 0.70)) return [];
  // Tính ngược từ hồ cuối để cả mặt nước luôn cao hơn đất, kể cả khi sườn gần như phẳng.
  for (let i = count - 1; i >= 0; i--) {
    pools[i].y = Math.max(pools[i].hi + 0.095, i + 1 < count ? pools[i + 1].y + 0.23 : -Infinity);
  }

  const items = [];
  for (const [i, p] of pools.entries()) {
    const { x, y, z, s, v, fence } = p, base = { x, y, z, yaw, s };
    items.push({ type: 'basin', ...base, sy: (y - p.lo + 0.15) / s }, { type: 'poolWater', ...base }, { type: 'rim', ...base });
    const snowy = land.masksAt(x, z).cold >= 0.68;
    if (snowy) items.push({ type: 'snow', ...base });
    items.push({ type: 'fence', x: fence.x, z: fence.z, y: fence.hi, yaw });
    if (i === 0) items.push({ type: 'bambooSpout', ...base }, { type: 'waterJet', ...base });
    const next = pools[i + 1];
    if (next) {
      const lip = (RZ - 0.11) * s, run = STEP - lip - (RZ - 0.11) * next.s, drop = y - next.y;
      items.push({ type: 'spillway', ...point(0, v + lip), y: y + 0.025, s: Math.hypot(run, drop),
        ...spillRotation(yaw, Math.atan2(drop, run)) });
    }
    const phase = rnd();
    for (let j = 0; j < 3; j++) {
      const a = TAU * (phase + j / 3);
      items.push({ type: 'steam', ...point(0.89 * s * Math.cos(a), v + 0.54 * s * Math.sin(a)),
        y: y + 0.055, yaw: a, s: 0.79 + rnd() * 0.24 });
    }
    if (i === 0 || i === count - 1) {
      const rock = stones.find(b => Math.abs(b.z) < 0.001 && (i === 0 ? b.x > 0 : b.x < 0));
      items.push({ type: 'seatedMonkey', ...point(rock.x * s, v + rock.z * s),
        y: y + (0.035 + rock.height * (snowy ? 1.14 : 0.97)) * s,
        yaw: yaw + (i === 0 ? -1 : 1) * Math.PI / 2, s: 0.9 + rnd() * 0.15 });
    }
  }
  const bathers = 3 + Math.floor(rnd() * 4), angle = rnd() * TAU;
  for (let i = 0; i < bathers; i++) {
    const p = pools[i % count], seats = Math.ceil((bathers - i % count) / count);
    const a = angle + i % count + Math.floor(i / count) * TAU / seats;
    items.push({ type: 'bathingMonkey', ...point(0.95 * p.s * Math.sin(a), p.v + 0.67 * p.s * Math.cos(a)),
      y: p.y, yaw: yaw + a + Math.PI + (rnd() - 0.5) * 0.5, s: 0.83 + rnd() * 0.26 });
  }
  for (const type of ['shelter', 'bench', 'towel', 'bucket', 'lantern']) {
    items.push({ type, x: deck.x, y: deck.hi + 0.05, z: deck.z, yaw });
  }
  return items;
}

// CellScatter nhận Euler XYZ. Ghép hướng sườn quanh Y với độ nghiêng cục bộ quanh X.
function spillRotation(yaw, pitch) {
  const rot = new THREE.Euler(pitch, yaw, 0, 'YXZ').reorder('XYZ');
  return { rx: rot.x, yaw: rot.y, rz: rot.z };
}

function steamMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform vec2 uFade;
      varying vec2 vDisc;
      varying vec3 vWorld;
      varying float vOpacity;
      void main() {
        mat4 im = modelMatrix * instanceMatrix;
        vWorld = im[3].xyz;
        float fade = 1.0 - smoothstep(uFade.x, uFade.y, distance(cameraPosition, vWorld));
        vec4 view = viewMatrix * vec4(vWorld, 1.0);
        view.xy += position.xy * vec2(length(im[0].xyz), length(im[1].xyz)) * fade;
        vDisc = position.xy * 2.0;
        vOpacity = instanceColor.r * fade;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec2 vDisc;
      varying vec3 vWorld;
      varying float vOpacity;
      ${atmosphereGLSL}
      void main() {
        float core = 1.0 - smoothstep(0.15, 1.0, dot(vDisc, vDisc));
        vec2 lobe = vDisc - vec2(0.35, 0.23);
        float curl = 1.0 - smoothstep(0.02, 0.33, dot(lobe, lobe));
        vec3 mist = vec3(0.9, 0.95, 0.98) * (uAmbient + 0.5 * uSunColor);
        gl_FragColor = vec4(finalColor(applyFog(mist, vWorld)), min(1.0, vOpacity * 1.3) * min(0.92, 0.95 * core + 0.35 * curl));
      }`,
  });
}

export class Hotsprings extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({ name: 'Hotsprings', geos: hotspringModels(), blend, swap: Object.fromEntries(Object.keys(CAPS).map(t => [t, t])),
      cell: CELL, caps: CAPS, range: 68, fade: 48, anim: { steam: {} } });
    this.ctx = settlements;
    const steam = this.meshes.steam;
    steam.material = steamMaterial(steam.material.uniforms);
    steam.renderOrder = 5;
  }

  plan(cx, cz) {
    return planHotspringCell(cx, cz, this.ctx);
  }

  update(camera, time) {
    super.update(camera, time);
  }

  animate(time) {
    const steam = this.meshes.steam;
    if (!steam.count) return;
    let i = 0;
    for (const batch of this.live.steam) {
      for (let k = 0; k < batch.length; k += 5, i++) {
        const phase = batch[k + 3], t = time * 0.33 + phase / TAU, age = t - Math.floor(t);
        const size = batch[k + 4] * (0.5 + 1.7 * age);
        this._v.set(batch[k] + age * (0.31 + 0.12 * Math.sin(phase + age * TAU)), batch[k + 1] + 2.6 * age, batch[k + 2]);
        const height = size * (0.81 + 0.07 * Math.sin(phase + time * 2.2));
        steam.setMatrixAt(i, this._m.makeScale(size, height, size).setPosition(this._v));
        // Shader đọc kênh đỏ làm độ đục: cụm hơi tan hẳn trước khi quay về mặt hồ.
        steam.instanceColor.setX(i, Math.sin(Math.PI * age));
      }
    }
    steam.instanceMatrix.needsUpdate = true;
    steam.instanceColor.needsUpdate = true;
  }
}
