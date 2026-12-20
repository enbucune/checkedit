// Động vật hoang dã theo sinh cảnh, cùng rồng và phượng hoàng.
import * as THREE from 'three';
import { world, heightAt, masksAt, regionAt, srcToWorld, mulberry } from './world.js';
import { part, merge, instancedMaterial } from './models.js';
import { clearings } from './settlements.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
const ball = (r, sx = 1, sy = 1, sz = 1, d = 1) => new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz);
const limb = (a, b, r0, r1, color, extra = {}, s = 5) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r1, r0, d.length(), s);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  return part(g, color, { x: m.x, y: m.y, z: m.z, ...extra });
};
const both = (f) => [...f(-1), ...f(1)];
const eyes = (x, y, z, r = 0.013, c = 0x141010) => both((s) => [part(ball(r, 1, 1, 1, 0), c, { x, y, z: z * s })]);

// ---- thú bốn chân, mặt quay về +x
function beast({ body, legs = body, len = 0.42, girth = 0.22, tall = 0.16, head = 0.1, neck = 0.06, ears = 0.04, earColor = legs, snout = 0.05, tail = [0.14, 0.02], tailTip = null, eyePatch = null, stripes = null, extra = [] }) {
  const y = tall + girth / 2;
  const hx = len / 2 + head * 0.6, hy = y + neck + girth * 0.18;
  return merge([
    part(ball(0.5, len * 1.15, girth, girth * 0.95), body, { y }),
    limb([len * 0.3, y, 0], [hx - head * 0.3, hy, 0], girth * 0.32, head * 0.6, body),
    part(ball(head, 1.05, 0.95, 1), body, { x: hx, y: hy }),
    part(ball(head * 0.55, 1.25, 0.8, 0.95, 0), eyePatch ? 0xffffff : body, { x: hx + head * 0.8, y: hy - head * 0.22 }),
    part(ball(snout * 0.34, 1, 1, 1, 0), 0x1c1412, { x: hx + head * 0.8 + head * 0.66, y: hy - head * 0.2 }),
    ...both((s) => [part(cone(ears * 0.62, ears * 1.5, 5), earColor, { x: hx - head * 0.2, y: hy + head * 0.9, z: head * 0.58 * s })]),
    ...(eyePatch ? both((s) => [part(ball(head * 0.3, 0.6, 1.1, 1, 0), eyePatch, { x: hx + head * 0.83, y: hy + head * 0.12, z: head * 0.38 * s })]) : []),
    ...eyes(hx + head * 0.94, hy + head * 0.18, head * 0.36, head * 0.13, eyePatch ? 0xffffff : 0x141010),
    ...both((s) => [-1, 1].map((f) => limb([f * len * 0.32, y - girth * 0.15, s * girth * 0.28], [f * len * 0.34, 0.01, s * girth * 0.3], girth * 0.18, girth * 0.12, legs))),
    limb([-len * 0.52, y + girth * 0.1, 0], [-len * 0.52 - tail[0], y + tail[1], 0], girth * 0.11, girth * 0.05, body),
    ...(tailTip ? [part(ball(girth * 0.17, 1.3, 1, 1, 0), tailTip, { x: -len * 0.52 - tail[0], y: y + tail[1] })] : []),
    ...(stripes ? [-0.22, -0.08, 0.06, 0.2].map((k) => part(new THREE.TorusGeometry(girth * 0.5, girth * 0.045, 4, 10).rotateY(Math.PI / 2), stripes, { x: k * len * 1.4, y })) : []),
    ...extra,
  ]);
}

// ---- chim đứng chân dài
function wader(body, beak, legColor, tip) {
  return merge([
    part(ball(0.11, 1.35, 0.85, 0.85), body, { y: 0.3 }),
    limb([0.1, 0.33, 0], [0.17, 0.46, 0], 0.025, 0.018, body),
    limb([0.17, 0.46, 0], [0.15, 0.55, 0], 0.018, 0.018, body),
    part(ball(0.035), body, { x: 0.165, y: 0.57 }),
    limb([0.19, 0.57, 0], [0.3, 0.52, 0], 0.014, 0.002, beak),
    ...eyes(0.19, 0.585, 0.028, 0.007),
    ...both((s) => [limb([0, 0.24, 0.035 * s], [0.01, 0.0, 0.04 * s], 0.008, 0.007, legColor)]),
    part(cone(0.06, 0.16, 5).rotateZ(Math.PI / 2), tip, { x: -0.19, y: 0.31 }),
  ]);
}

function models() {
  const tiger = beast({ body: 0xe8872a, legs: 0xd87820, len: 0.56, girth: 0.25, tall: 0.17, head: 0.12, ears: 0.05, tail: [0.3, 0.06], tailTip: 0x241810, stripes: 0x2a1a10 });
  const panda = beast({ body: 0xf4f2ee, legs: 0x1c1a1a, len: 0.42, girth: 0.32, tall: 0.11, head: 0.14, neck: 0.04, ears: 0.075, earColor: 0x1c1a1a, tail: [0.04, 0], eyePatch: 0x1c1a1a });
  const bear = beast({ body: 0x6a4428, legs: 0x52341e, len: 0.54, girth: 0.34, tall: 0.14, head: 0.13, ears: 0.06, tail: [0.04, 0] });
  const polarbear = beast({ body: 0xf6f4ea, legs: 0xe8e4d8, len: 0.58, girth: 0.32, tall: 0.15, head: 0.11, neck: 0.08, ears: 0.045, tail: [0.04, 0] });
  const wolf = beast({ body: 0x8a8c94, legs: 0x6a6c74, len: 0.4, girth: 0.18, tall: 0.17, head: 0.085, neck: 0.09, ears: 0.055, tail: [0.2, -0.04], tailTip: 0xe8e8ec });
  const fox = beast({ body: 0xe0621c, legs: 0x3a241a, len: 0.27, girth: 0.12, tall: 0.1, head: 0.07, neck: 0.07, ears: 0.055, tail: [0.2, 0.03], tailTip: 0xfff4e8 });
  const boar = beast({ body: 0x5a463a, legs: 0x3c2e26, len: 0.36, girth: 0.23, tall: 0.09, head: 0.11, neck: -0.02, ears: 0.04, tail: [0.07, 0.04], extra: both((s) => [limb([0.31, 0.16, 0.05 * s], [0.37, 0.23, 0.08 * s], 0.014, 0.002, 0xf0e8d0)]) });
  const rabbit = merge([
    part(ball(0.07, 1.2, 1, 0.9), 0xf0ece4, { y: 0.075 }),
    part(ball(0.045), 0xf0ece4, { x: 0.08, y: 0.13 }),
    ...both((s) => [limb([0.07, 0.16, 0.018 * s], [0.045, 0.27, 0.03 * s], 0.016, 0.008, 0xf0e0dc)]),
    part(ball(0.026, 1, 1, 1, 0), 0xffffff, { x: -0.09, y: 0.09 }),
    ...eyes(0.115, 0.14, 0.025, 0.007, 0x501820),
  ]);
  const elephant = beast({
    body: 0x8e8a8a, legs: 0x7a7676, len: 0.85, girth: 0.52, tall: 0.34, head: 0.2, neck: 0.06, ears: 0.01, snout: 0.01, tail: [0.14, -0.16],
    extra: [
      ...both((s) => [part(ball(0.17, 0.25, 1.1, 0.9), 0x9a9496, { x: 0.46, y: 0.7, z: 0.2 * s }), limb([0.66, 0.54, 0.09 * s], [0.9, 0.42, 0.12 * s], 0.03, 0.004, 0xf4ecd8)]),
      limb([0.69, 0.64, 0], [0.82, 0.42, 0], 0.075, 0.05, 0x8e8a8a),
      limb([0.82, 0.42, 0], [0.86, 0.2, 0], 0.05, 0.035, 0x8e8a8a),
      limb([0.86, 0.2, 0], [0.97, 0.15, 0], 0.035, 0.025, 0x8e8a8a),
    ],
  });
  const monkey = merge([
    part(ball(0.07, 0.9, 1.2, 0.85), 0x8a5a34, { y: 0.14 }),
    part(ball(0.058), 0x8a5a34, { x: 0.03, y: 0.26 }),
    part(ball(0.036, 0.5, 1, 1), 0xe8c09a, { x: 0.075, y: 0.255 }),
    ...both((s) => [part(ball(0.022, 0.5, 1, 1, 0), 0xe8c09a, { x: 0.02, y: 0.28, z: 0.062 * s }), limb([0.02, 0.17, 0.06 * s], [0.1, 0.02, 0.09 * s], 0.018, 0.012, 0x7a4c2a), limb([-0.02, 0.1, 0.04 * s], [0.05, 0.01, 0.06 * s], 0.026, 0.016, 0x7a4c2a)]),
    limb([-0.05, 0.1, 0], [-0.17, 0.12, 0], 0.014, 0.01, 0x8a5a34),
    limb([-0.17, 0.12, 0], [-0.18, 0.26, 0], 0.01, 0.007, 0x8a5a34),
    ...eyes(0.098, 0.27, 0.018, 0.008),
  ]);
  const penguin = merge([
    part(ball(0.085, 0.9, 1.4, 0.95), 0x20242c, { y: 0.15 }),
    part(ball(0.07, 0.7, 1.35, 0.85), 0xf6f6f2, { x: 0.035, y: 0.14 }),
    part(ball(0.05), 0x20242c, { x: 0.01, y: 0.3 }),
    limb([0.05, 0.3, 0], [0.11, 0.29, 0], 0.016, 0.002, 0xf09a20),
    ...both((s) => [limb([0, 0.21, 0.08 * s], [-0.01, 0.09, 0.115 * s], 0.022, 0.008, 0x20242c), part(box(0.07, 0.018, 0.04), 0xf09a20, { x: 0.03, y: 0.012, z: 0.038 * s })]),
    ...eyes(0.052, 0.315, 0.025, 0.009, 0xffffff),
  ]);
  const crane = wader(0xf8f8f4, 0xc8a030, 0x30343a, 0x20242a);
  const flamingo = wader(0xff8aa0, 0x302428, 0xe06a80, 0xd84868);
  const croc = merge([
    part(ball(0.5, 0.62, 0.13, 0.22), 0x4a6a34, { y: 0.07 }),
    part(box(0.2, 0.06, 0.11), 0x4a6a34, { x: 0.38, y: 0.075 }),
    part(box(0.16, 0.025, 0.09), 0x7a8a4a, { x: 0.4, y: 0.035 }),
    limb([-0.26, 0.07, 0], [-0.62, 0.03, 0], 0.06, 0.006, 0x4a6a34),
    ...both((s) => [part(ball(0.024, 1, 1, 1, 0), 0xe0d040, { x: 0.3, y: 0.125, z: 0.045 * s }), limb([0.16, 0.06, 0.08 * s], [0.2, 0.01, 0.16 * s], 0.025, 0.016, 0x3e5a2c), limb([-0.16, 0.06, 0.08 * s], [-0.2, 0.01, 0.16 * s], 0.028, 0.016, 0x3e5a2c)]),
    ...Array.from({ length: 8 }, (_, i) => part(cone(0.018, 0.045, 4), 0x2e4620, { x: 0.18 - i * 0.07, y: 0.14 - Math.abs(i - 2) * 0.006 })),
  ]);
  const scorpion = merge([
    part(ball(0.09, 1.3, 0.45, 0.9), 0xa85a20, { y: 0.05 }),
    ...[[-0.1, 0.07], [-0.17, 0.14], [-0.15, 0.23], [-0.08, 0.27]].map(([x, y]) => part(ball(0.035, 1, 1, 1, 0), 0xb86a28, { x, y })),
    limb([-0.08, 0.27, 0], [0, 0.23, 0], 0.016, 0.002, 0x401808),
    ...both((s) => [limb([0.08, 0.05, 0.05 * s], [0.19, 0.06, 0.11 * s], 0.018, 0.014, 0xa85a20), part(ball(0.035, 1.3, 0.6, 1, 0), 0xc87830, { x: 0.22, y: 0.065, z: 0.12 * s }), ...[-0.05, 0, 0.05].map((x) => limb([x, 0.05, 0.06 * s], [x * 1.6, 0.004, 0.17 * s], 0.01, 0.006, 0x8a4818))]),
  ]);
  const peacock = merge([
    part(ball(0.09, 1.25, 0.95, 0.85), 0x1c6ab8, { y: 0.19 }),
    limb([0.08, 0.22, 0], [0.13, 0.36, 0], 0.03, 0.02, 0x1c6ab8),
    part(ball(0.035), 0x1c6ab8, { x: 0.135, y: 0.38 }),
    ...[-1, 0, 1].map((k) => limb([0.135, 0.4, 0], [0.125 + k * 0.025, 0.47, k * 0.03], 0.004, 0.008, 0x20c8a0)),
    limb([0.16, 0.38, 0], [0.2, 0.36, 0], 0.012, 0.002, 0xd8c890),
    ...both((s) => [limb([0, 0.14, 0.03 * s], [0.01, 0, 0.04 * s], 0.009, 0.007, 0x8a7a50)]),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = ((i - 5) / 5) * 1.35;
      const tip = [-0.16, 0.19 + Math.cos(a) * 0.3, Math.sin(a) * 0.3];
      return [limb([-0.09, 0.2, 0], tip, 0.006, 0.028, 0x1c9a6a), part(ball(0.036, 0.35, 1, 1, 0), 0x2848c8, { x: tip[0], y: tip[1], z: tip[2] }), part(ball(0.016, 0.5, 1, 1, 0), 0xf0c030, { x: tip[0] + 0.015, y: tip[1], z: tip[2] })];
    }).flat(),
  ]);
  const frog = merge([
    part(ball(0.05, 1.1, 0.7, 1), 0x48b030, { y: 0.035 }),
    ...both((s) => [part(ball(0.019, 1, 1, 1, 0), 0xe8e040, { x: 0.035, y: 0.07, z: 0.026 * s }), part(ball(0.03, 1.4, 0.4, 0.7, 0), 0x389020, { x: -0.03, y: 0.015, z: 0.05 * s })]),
  ]);

  // ---- rồng phương Đông: đầu và các đốt thân nối đuôi
  const loong_head = merge([
    part(ball(0.6, 1.2, 0.85, 0.9), 0xd83028, {}),
    part(box(0.8, 0.28, 0.6), 0xe8a030, { x: 0.75, y: 0.02 }),
    part(box(0.65, 0.14, 0.5), 0xc02820, { x: 0.7, y: -0.32 }),
    ...both((s) => [
      limb([-0.2, 0.4, 0.28 * s], [-1.0, 1.05, 0.5 * s], 0.11, 0.02, 0xf4e0a0),
      limb([-0.6, 0.72, 0.39 * s], [-0.6, 1.2, 0.55 * s], 0.06, 0.01, 0xf4e0a0),
      limb([1.05, 0.0, 0.25 * s], [0.7, 0.35, 1.1 * s], 0.035, 0.008, 0xf4d060),
      part(ball(0.14), 0xfff0a0, { x: 0.42, y: 0.33, z: 0.34 * s, glow: 0.5 }),
      part(cone(0.07, 0.28, 4).rotateX(Math.PI), 0xffffff, { x: 0.9, y: -0.2, z: 0.2 * s }),
    ]),
    ...Array.from({ length: 6 }, (_, i) => limb([-0.4, 0.1, 0], [-1.2, 0.6 - i * 0.24, Math.sin(i * 2.4) * 0.6], 0.14, 0.01, 0xf0a020)),
  ]);
  const loong_body = merge([
    part(ball(0.48, 1.25, 1, 1), 0xd83028, {}),
    part(ball(0.3, 1.5, 0.7, 1), 0xf0c060, { y: -0.27 }),
    part(cone(0.16, 0.5, 4).rotateZ(0.5), 0xf0a020, { x: -0.1, y: 0.58 }),
  ]);
  const loong_leg = merge([...both((s) => [limb([0, 0, 0.3 * s], [0.25, -0.55, 0.75 * s], 0.17, 0.1, 0xc02820), ...[-0.14, 0, 0.14].map((k) => limb([0.25, -0.55, 0.75 * s], [0.55, -0.72, 0.75 * s + k], 0.05, 0.005, 0xf4e0a0))])]);

  // ---- rồng cánh: thân và từng cánh riêng để vỗ
  const wyvern = merge([
    part(ball(0.6, 1.9, 0.85, 0.9), 0xffffff, { tint: 1 }),
    part(ball(0.42, 1.6, 0.6, 0.8), 0xe8d098, { x: 0.15, y: -0.28 }),
    limb([0.85, 0.15, 0], [1.75, 0.85, 0], 0.34, 0.2, 0xffffff, { tint: 1 }, 7),
    part(ball(0.28, 1.4, 0.85, 0.9), 0xffffff, { x: 1.95, y: 0.9, tint: 1 }),
    part(box(0.42, 0.14, 0.24), 0xffffff, { x: 2.35, y: 0.86, tint: 1 }),
    ...both((s) => [limb([1.85, 1.05, 0.14 * s], [1.25, 1.45, 0.3 * s], 0.08, 0.01, 0xf0e4c0), part(ball(0.07), 0xffd020, { x: 2.18, y: 1.0, z: 0.18 * s, glow: 0.5 }), limb([0.35, -0.35, 0.32 * s], [0.5, -0.95, 0.4 * s], 0.18, 0.07, 0x5a4038), limb([-0.55, -0.3, 0.32 * s], [-0.7, -0.9, 0.4 * s], 0.2, 0.07, 0x5a4038)]),
    limb([-0.9, 0.05, 0], [-2.0, -0.1, 0], 0.36, 0.17, 0xffffff, { tint: 1 }, 7),
    limb([-2.0, -0.1, 0], [-3.1, 0.2, 0], 0.17, 0.03, 0xffffff, { tint: 1 }, 6),
    part(cone(0.22, 0.55, 3).rotateZ(Math.PI / 2), 0x5a4038, { x: -3.3, y: 0.24 }),
    ...Array.from({ length: 9 }, (_, i) => part(cone(0.1, 0.28, 4), 0x5a4038, { x: 1.2 - i * 0.34, y: i < 2 ? 0.78 - i * 0.22 : 0.52 - Math.abs(i - 4) * 0.045 })),
  ]);
  const wing = (s) => {
    const v = [[0.5, 0, 0], [0.7, 0.1, 1.5], [0.2, 0.15, 3.4], [-0.5, 0, 2.3], [-0.55, 0, 1.4], [-1.0, -0.02, 0.7], [-0.7, 0, 0]];
    const tris = [];
    for (let i = 1; i < v.length - 1; i++) for (const k of [v[0], v[i], v[i + 1]]) tris.push(k[0], k[1], k[2] * s);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
    return merge([part(g, 0xffffff, { tint: 1 }), limb([0.5, 0.02, 0], [0.7, 0.12, 1.5 * s], 0.1, 0.07, 0x5a4038), limb([0.7, 0.12, 1.5 * s], [0.2, 0.17, 3.4 * s], 0.07, 0.01, 0x5a4038)]);
  };
  // ---- phượng hoàng
  const phoenix = merge([
    part(ball(0.35, 1.8, 0.85, 0.85), 0xff7a18, { glow: 0.35 }),
    limb([0.45, 0.1, 0], [0.9, 0.5, 0], 0.17, 0.09, 0xff9020, { glow: 0.35 }),
    part(ball(0.15), 0xffb030, { x: 0.95, y: 0.55, glow: 0.35 }),
    limb([1.05, 0.55, 0], [1.4, 0.45, 0], 0.07, 0.005, 0xffe080),
    ...[-1, 0, 1].map((k) => limb([0.9, 0.65, 0], [0.45 + k * 0.1, 1.05, k * 0.22], 0.05, 0.005, 0xffd030, { glow: 0.45 })),
    ...[-2, -1, 0, 1, 2].map((k) => limb([-0.5, 0, 0], [-2.4 + Math.abs(k) * 0.3, -0.35 - Math.abs(k) * 0.1, k * 0.38], 0.11, 0.01, k % 2 ? 0xffd030 : 0xff3a18, { glow: 0.45 })),
  ]);

  return { tiger, panda, bear, polarbear, wolf, fox, boar, rabbit, elephant, monkey, penguin, crane, flamingo, croc, scorpion, peacock, frog, loong_head, loong_body, loong_leg, wyvern, wingL: wing(1), wingR: wing(-1), phoenix };
}

export const SPECIES = {
  tiger: 'トラ', panda: 'パンダ', bear: 'ヒグマ', polarbear: 'シロクマ', wolf: 'オオカミ', fox: 'キツネ', boar: 'イノシシ', rabbit: 'ウサギ',
  elephant: 'ゾウ', monkey: 'サル', penguin: 'ペンギン', crane: 'ツル', flamingo: 'フラミンゴ', croc: 'ワニ', scorpion: 'サソリ', peacock: 'クジャク', frog: 'カエル',
};

// đàn: số con, cỡ, bán kính tản ra, tốc độ
const GROUPS = {
  tiger: { n: [1, 2], s: 1.5, spread: 3, speed: 0.55 }, panda: { n: [2, 4], s: 1.45, spread: 4, speed: 0.16 },
  bear: { n: [1, 3], s: 1.6, spread: 4, speed: 0.25 }, polarbear: { n: [1, 3], s: 1.55, spread: 4, speed: 0.25 },
  wolf: { n: [4, 8], s: 1.3, spread: 5, speed: 0.7 }, fox: { n: [1, 3], s: 1.3, spread: 4, speed: 0.8 },
  boar: { n: [3, 6], s: 1.3, spread: 4, speed: 0.35 }, rabbit: { n: [5, 11], s: 1.3, spread: 5, speed: 0.7, hop: 0.12 },
  elephant: { n: [3, 6], s: 1.7, spread: 6, speed: 0.22 }, monkey: { n: [5, 10], s: 1.3, spread: 4, speed: 0.6, hop: 0.09 },
  penguin: { n: [14, 28], s: 1.2, spread: 5, speed: 0.12 }, crane: { n: [4, 9], s: 1.35, spread: 4, speed: 0.14 },
  flamingo: { n: [10, 20], s: 1.25, spread: 4.5, speed: 0.1 }, croc: { n: [1, 3], s: 1.5, spread: 3, speed: 0.09 },
  scorpion: { n: [2, 5], s: 1.2, spread: 5, speed: 0.3 }, peacock: { n: [2, 5], s: 1.35, spread: 4, speed: 0.2 },
  frog: { n: [5, 10], s: 1.3, spread: 2.5, speed: 0.15, hop: 0.16 },
};

const CELL = 64;
// loài săn mồi hoặc hung dữ: cần cách xa loài khác hơn
const FIERCE = new Set(['tiger', 'wolf', 'bear', 'polarbear', 'croc', 'fox', 'scorpion']);
// khoảng cách tối thiểu giữa hai bầy (đơn vị thế giới)
const keepApart = (a, b) => (a === b ? 26 : FIERCE.has(a) || FIERCE.has(b) ? 62 : 36);
const CAP = 260;

export class Wildlife {
  constructor(settlements) {
    this.sites = settlements.sites;
    const mat = instancedMaterial();
    const geos = models();
    this.group = new THREE.Group();
    this.meshes = {};
    const caps = { loong_head: 4, loong_body: 150, loong_leg: 12, wyvern: 8, wingL: 16, wingR: 16, phoenix: 6 };
    for (const [name, geo] of Object.entries(geos)) {
      const m = new THREE.InstancedMesh(geo, mat, caps[name] || CAP);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.name = name; // tên loại → hệ số cỡ chung (worldScale.applyWorldSize)
      this.meshes[name] = m;
      this.group.add(m);
    }
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    this.cells = new Map();
    this.candidates = new Map();

    // rồng và phượng lượn trên các vùng của mình
    const at = (x, y) => srcToWorld(x, y);
    this.loongs = [[660, 470], [750, 215], [1150, 580]].map(([x, y], i) => ({ c: at(x, y), r: 130 + i * 30, h: 62 + i * 8, p: i * 2.1, w: 0.07 }));
    this.wyverns = [
      { src: [380, 255], color: 0x9ac8e8 }, { src: [420, 560], color: 0xc03828 }, { src: [640, 690], color: 0x4a5058 },
      { src: [1120, 260], color: 0xd8a040 }, { src: [220, 470], color: 0x3a2828 }, { src: [900, 780], color: 0x3a8a50 },
    ].map((d, i) => ({ c: at(...d.src), color: d.color, r: 60 + (i % 3) * 35, h: 55 + (i % 4) * 12, p: i * 1.3, w: (i % 2 ? -1 : 1) * 0.11 }));
    this.phoenixes = [[275, 500], [730, 500], [300, 330]].map(([x, y], i) => ({ c: at(x, y), r: 42 + i * 14, h: 34 + i * 7, p: i * 2.7, w: 0.19 }));
  }

  // loài phù hợp với sinh cảnh tại một điểm
  pickSpecies(x, z, rnd) {
    const h = heightAt(x, z);
    if (h < 0.18 || h > 55) return null;
    const m = masksAt(x, z);
    const region = regionAt(x, z);
    const id = region ? region.id : 0;
    const wet = m.river > 0.12 && m.river < 0.55;
    const pick = (list) => list[(rnd() * list.length) | 0];
    if (m.river >= 0.55) return null;
    if (m.cold > 0.45) return h < 2.4 ? pick(['penguin', 'penguin', 'polarbear']) : pick(['wolf', 'polarbear', 'fox', 'rabbit', 'wolf']);
    if (m.desert > 0.5) return pick(['scorpion', 'scorpion', 'fox', 'scorpion']);
    if (wet) return id === 6 || id === 4 ? pick(['flamingo', 'croc', 'crane', 'frog']) : pick(['crane', 'frog', 'croc', 'frog', 'crane']);
    if (h > 18) return pick(['bear', 'wolf', 'boar', 'fox']);
    if (m.forest > 0.4) {
      if (id === 2) return pick(['panda', 'tiger', 'monkey', 'panda', 'boar']);
      if (id === 7) return pick(['bear', 'boar', 'wolf', 'tiger']);
      return pick(['tiger', 'monkey', 'boar', 'peacock', 'fox', 'bear']);
    }
    if (id === 6) return pick(['elephant', 'peacock', 'monkey', 'rabbit']);
    if (id === 4) return pick(['elephant', 'fox', 'rabbit', 'boar']);
    return pick(['rabbit', 'rabbit', 'peacock', 'fox', 'elephant']);
  }

  // bầy dự kiến của một ô; chỉ phụ thuộc toạ độ ô nên không đổi theo thứ tự bay tới
  candidate(cx, cz) {
    const k = `${cx},${cz}`;
    let c = this.candidates.get(k);
    if (c !== undefined) return c;
    c = null;
    const rnd = mulberry(((cx * 2654435761) ^ (cz * 1597334677)) >>> 0);
    if (rnd() < 0.85) {
      // thử vài điểm để ưu tiên bờ nước
      for (let t = 0; t < 8; t++) {
        const x = (cx + rnd()) * CELL, z = (cz + rnd()) * CELL;
        const m = masksAt(x, z);
        if (t < 4 && !(m.river > 0.12 && m.river < 0.55)) continue;
        const type = this.pickSpecies(x, z, rnd);
        if (!type) continue;
        // thú dữ tránh xa người
        const margin = FIERCE.has(type) ? 55 : 8;
        if (this.sites.some((s) => Math.hypot(s.wx - x, s.wz - z) < s.radius + margin)) break;
        if (clearings.some((o) => o.noFarm && Math.hypot(o.x - x, o.z - z) < o.r + Math.max(margin - 10, 6))) break;
        c = { type, x, z, rank: rnd(), rnd };
        break;
      }
    }
    this.candidates.set(k, c);
    if (this.candidates.size > 2500) this.candidates.delete(this.candidates.keys().next().value);
    return c;
  }

  cellAt(cx, cz) {
    const k = `${cx},${cz}`;
    let herd = this.cells.get(k);
    if (herd !== undefined) return herd;
    herd = [];
    const c = this.candidate(cx, cz);
    // nhường chỗ nếu bầy bên cạnh quá gần và được ưu tiên hơn
    let crowded = false;
    for (let j = -1; c && !crowded && j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        if (!i && !j) continue;
        const o = this.candidate(cx + i, cz + j);
        if (o && o.rank > c.rank && Math.hypot(o.x - c.x, o.z - c.z) < keepApart(c.type, o.type)) {
          crowded = true;
          break;
        }
      }
    }
    if (c && !crowded) {
      const { type, x, z } = c;
      const rnd = mulberry((c.rank * 4294967295) >>> 0);
      const g = GROUPS[type];
      const n = g.n[0] + ((rnd() * (g.n[1] - g.n[0] + 1)) | 0);
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * g.spread;
        herd.push({ type, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, p: rnd() * 60, s: g.s * (i > 2 && rnd() < 0.3 ? 0.65 : 0.9 + rnd() * 0.2), r: 0.6 + rnd() * 2.2, w: (rnd() < 0.5 ? -1 : 1) * g.speed * (0.7 + rnd() * 0.6), hop: g.hop || 0.022 });
      }
    }
    this.cells.set(k, herd);
    if (this.cells.size > 900) this.cells.delete(this.cells.keys().next().value);
    return herd;
  }

  add(type, x, y, z, yaw, scale, pitch = 0, roll = 0, color = 0xffffff) {
    const mesh = this.meshes[type];
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const i = mesh.count++;
    const d = this.dummy;
    d.position.set(x, y, z);
    d.rotation.set(roll, yaw, pitch, 'YZX');
    d.scale.setScalar(scale);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    mesh.setColorAt(i, this.color.set(color));
  }

  update(camera, time) {
    const cam = camera.position;
    for (const k in this.meshes) this.meshes[k].count = 0;
    const alt = cam.y - Math.max(heightAt(cam.x, cam.z), 0);

    if (alt < 220) {
      const ccx = Math.floor(cam.x / CELL), ccz = Math.floor(cam.z / CELL);
      for (let j = -2; j <= 2; j++) {
        for (let i = -2; i <= 2; i++) {
          for (const a of this.cellAt(ccx + i, ccz + j)) {
            const t = time + a.p;
            // đi một đoạn rồi đứng nghỉ
            const moved = t + Math.sin(t * 0.4) * 2.4;
            const ang = (moved * a.w) / a.r;
            const x = a.x + Math.cos(ang) * a.r, z = a.z + Math.sin(ang) * a.r;
            const y = heightAt(x, z);
            if (y < 0.1) continue;
            const walking = Math.max(0, 1 + Math.cos(t * 0.4) * 0.96);
            const dir = Math.sign(a.w);
            this.add(a.type, x, y - 0.02 + Math.abs(Math.sin(moved * 5)) * a.hop * walking, z, Math.atan2(-Math.cos(ang) * dir, -Math.sin(ang) * dir), a.s);
          }
        }
      }
    }

    // rồng phương Đông uốn lượn: mỗi đốt đi sau đầu một quãng trên cùng đường bay
    for (const d of this.loongs) {
      if (Math.hypot(d.c[0] - cam.x, d.c[1] - cam.z) > 1100) continue;
      const path = (t) => {
        const a = d.p + t * d.w;
        const r = d.r * (1 + Math.sin(a * 3) * 0.18);
        return [d.c[0] + Math.cos(a) * r + Math.cos(a * 11) * 3, d.h + Math.sin(a * 7) * 6 + Math.sin(a * 17) * 1.5, d.c[1] + Math.sin(a) * r + Math.sin(a * 11) * 3];
      };
      for (let i = 0; i < 46; i++) {
        const lag = i === 0 ? 0 : (i * 0.85 + 0.7) / (d.r * d.w);
        const p = path(time - lag), q = path(time - lag + 0.08);
        const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2];
        const yaw = Math.atan2(-dz, dx), pitch = Math.atan2(dy, Math.hypot(dx, dz));
        const s = i === 0 ? 2.1 : 1.9 * (1 - (i / 46) ** 2 * 0.8);
        this.add(i === 0 ? 'loong_head' : 'loong_body', p[0], p[1], p[2], yaw, s, pitch);
        if (i === 7 || i === 24) this.add('loong_leg', p[0], p[1], p[2], yaw, s, pitch + Math.sin(time * 2 + i) * 0.25);
      }
    }
    // rồng cánh vỗ rồi lượn
    for (const d of this.wyverns) {
      if (Math.hypot(d.c[0] - cam.x, d.c[1] - cam.z) > 900) continue;
      const a = d.p + time * d.w;
      const x = d.c[0] + Math.cos(a) * d.r, z = d.c[1] + Math.sin(a) * d.r;
      const y = Math.max(d.h, heightAt(x, z) + 14) + Math.sin(time * 0.5 + d.p) * 4;
      const dir = Math.sign(d.w);
      const yaw = Math.atan2(-Math.cos(a) * dir, -Math.sin(a) * dir);
      const flap = Math.sin(time * 3.2 + d.p) * 0.65 * (0.35 + 0.65 * Math.max(0, Math.sin(time * 0.37 + d.p)));
      this.add('wyvern', x, y, z, yaw, 1.7, 0, 0, d.color);
      this.add('wingL', x, y + 0.5, z, yaw, 1.7, 0, -flap, d.color);
      this.add('wingR', x, y + 0.5, z, yaw, 1.7, 0, flap, d.color);
    }
    for (const d of this.phoenixes) {
      if (Math.hypot(d.c[0] - cam.x, d.c[1] - cam.z) > 700) continue;
      const a = d.p + time * d.w;
      const x = d.c[0] + Math.cos(a) * d.r, z = d.c[1] + Math.sin(a) * d.r;
      const y = Math.max(d.h, heightAt(x, z) + 10) + Math.sin(time * 0.8 + d.p) * 3;
      const yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
      const flap = Math.sin(time * 5 + d.p) * 0.7;
      this.add('phoenix', x, y, z, yaw, 1.5);
      this.add('wingL', x, y + 0.2, z, yaw, 0.95, 0, -flap, 0xffa028);
      this.add('wingR', x, y + 0.2, z, yaw, 0.95, 0, flap, 0xffa028);
    }

    for (const k in this.meshes) {
      const m = this.meshes[k];
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }
}
