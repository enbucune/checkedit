// Rebuild the mountain citadel from original trophies, hall shell and new procedural masonry.
import * as T from 'three';
import { readKeep, surface, shade, writeKeep } from './geometry/fortressIO.js';
import { court, bays } from '../src/orc/courtPlan.js';
let seed = 97531;
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const pick = (a) => a[Math.floor(rand() * a.length)];
const { sin, cos, PI, abs } = Math,
  TAU = 2 * PI;
const stone = [0x887564, 0x9a8973, 0x746456, 0xa18c73, 0x796c61],
  tile = [0xc6ad8e, 0xc2a88b, 0xbba181, 0xb69c80, 0xc9b393];
const dark = 0x352a22,
  trim = 0xd0b38b,
  iron = 0x493932,
  ochre = 0xbb813c,
  red = 0x991f12;
const rgb = (c, f = 1) => new T.Color(c).multiplyScalar(f).toArray();
const solid = surface(),
  fire = surface(),
  lights = [];
const add = (pts, c, k = 1, hot = false) => (hot ? fire : solid).face(pts, rgb(c, k));
const sides = [-1, 1];
const identity = (...p) => p;
for (const p of await readKeep()) {
  const [x, y, z] = p.center,
    ax = abs(x),
    s = Math.sign(x);
  let fn = identity;
  if (ax > 30.7 && ax < 39.2 && z > 13.5 && z < 22.3 && y > 4.35 && p.lo[1] > 3.57) {
    fn = (x, y, z) => [x + 9 * s, y, z + 7];
  } else if (
    ax > 9 &&
    ax < 16.6 &&
    z > 11.28 &&
    z < 13.1 &&
    y > 9.82 &&
    p.hi[1] > 10 &&
    p.hi[1] < 21 &&
    p.hi[0] - p.lo[0] > 2.2
  ) {
    fn = (x, y, z) => [x + s * 1.4, 9.7 + (y - 9.7) * 1.13, z + 1.7];
  } else if (
    ax > 19.6 &&
    ax < 26.4 &&
    z > 8.15 &&
    z < 13.95 &&
    y > 9.85 &&
    p.lo[1] > 9.5 &&
    p.hi[1] > 10.2 &&
    (ax > 21.55 || y < 14.2)
  ) {
    fn = (x, y, z) => [x + s * 4, y, z + 7];
  } else if (
    !(y >= 9.2 && ((z <= 9.46 && ax < 21.2) || (y > 14.05 && ax < 21.55) || (z < 10.49 && ax < 4.98 && y > 12)))
  )
    continue;
  (p.flame ? fire : solid).copy(p, fn, (c) => c.map((v, i) => v * (p.flame ? 1.45 : 1.07)));
}
function box(x, y, z, w, h, d, c, rot = 0, tilt = 0) {
  const a = w / 2,
    b = h / 2,
    e = d / 2;
  const pt = (u, v, l) => {
    const t = u * cos(tilt) - v * sin(tilt);
    return [x + t * cos(rot) + l * sin(rot), y + v * cos(tilt) + u * sin(tilt), z + l * cos(rot) - t * sin(rot)];
  };
  const l = [pt(-a, -b, -e), pt(-a, -b, e), pt(a, -b, e), pt(a, -b, -e)];
  const u = [pt(-a, b, -e), pt(-a, b, e), pt(a, b, e), pt(a, b, -e)];
  add(u, c, 1.04);
  add([...l].reverse(), c, 0.76);
  for (let i = 0; i < 4; i++) {
    let j = (i + 1) % 4;
    add([l[i], l[j], u[j], u[i]], c, 0.94);
  }
}
function spire(x, y, z, r, t, h, c, N = 7, hot = false, dx = 0, dz = 0) {
  const ring = (x, y, z, r) =>
    Array.from({ length: N }, (_, i) => [x + r * cos((TAU * i) / N), y, z - r * sin((TAU * i) / N)]);
  const a = ring(x, y, z, r),
    b = ring(x + dx, y + h, z + dz, t);
  for (let i = 0; i < N; i++) add([a[i], a[(i + 1) % N], b[(i + 1) % N], b[i]], c, 1, hot);
  add(b, c, 1, hot);
  add(a.reverse(), c, 0.8, hot);
}
function spark(x, y, z, s) {
  lights.push([x, y + s * 0.6, z, 4 * s]);
  for (let i = 0; i < 8; i++) {
    const t = (TAU * i) / 8,
      r = i === 0 ? 0 : s * 0.43;
    spire(
      x + r * cos(t),
      y,
      z + r * sin(t),
      s * (0.22 + rand() * 0.18),
      0.015,
      s * (i ? 0.45 + rand() * 0.83 : 1.6),
      i % 2 ? 0xff6a0a : 0xffc332,
      5,
      true,
      s * (rand() - 0.4) * 0.37,
      0,
    );
  }
}
function lamp(x, y, z, s) {
  spire(x, y, z, s * 0.33, s * 0.24, s * 1.15, iron);
  spire(x, y + s * 1.12, z, s * 0.28, s * 0.55, s * 0.48, ochre);
  spark(x, y + s * 1.59, z, s * 0.74);
}
for (const s of sides) {
  spark(s * 44, 22.8, 25, 1.65);
  spark(s * 27, 15.24, 18, 1.45);
  lights.push([s * 4, 15.8, 9.7, 5], [s * 2.7, 13.8, 6.4, 4]);
}
// Paving joints sit over a solid dark bedding. Staggered rows never extend past their footprint.
function paving(a, b, start, end, y, step = 2.45) {
  box((a + b) / 2, y - 0.24, (start + end) / 2, b - a, 0.28, end - start, 0x53473a);
  const count = Math.ceil((end - start) / 1.63),
    d = (end - start) / count;
  for (let j = 0; j < count; j++) {
    let x = a;
    while (x < b - 0.01) {
      let w = step * (0.78 + rand() * 0.42) * (x === a && j % 2 ? 0.55 : 1);
      if (x + w > b - 0.68) w = b - x;
      const z = start + d * j,
        k = 0.018 + rand() * 0.013;
      const top = [
        [x + k, y, z + k],
        [x + k, y, z + d - k],
        [x + w - k, y, z + d - k],
        [x + w - k, y, z + k],
      ];
      const col = pick(tile);
      add(top, col);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4,
          A = top[i],
          B = top[j];
        add([[A[0], y - 0.12, A[2]], [B[0], y - 0.12, B[2]], B, A], col, 0.58);
      }
      x += w;
    }
  }
}
function post(x, y, z, big = false) {
  const w = big ? 1.12 : 0.55,
    h = big ? 1.55 : 1.04;
  box(x, y + h / 2, z, w, h, w, pick(stone));
  box(x, y + h, z, w * 1.28, 0.16, w * 1.28, trim);
  spire(x, y + h + 0.08, z, w * 0.46, 0.04, w * 0.52, iron, 4);
}
function rail(x, z, endX, endZ, y, spacing = 3.5) {
  const len = Math.hypot(endX - x, endZ - z),
    ry = Math.atan2(z - endZ, endX - x),
    mid = (x + endX) / 2,
    mz = (z + endZ) / 2;
  box(mid, y + 0.21, mz, len, 0.42, 0.67, pick(stone), ry);
  box(mid, y + 0.49, mz, len, 0.14, 0.8, trim, ry);
  box(mid, y + 0.82, mz, len, 0.12, 0.18, iron, ry);
  const n = Math.ceil(len / spacing);
  for (let i = 0; i < n; i++) post(x + ((endX - x) * i) / n, y, z + ((endZ - z) * i) / n, i === 0 && len > 7);
}
function masonry(x, z, xx, zz, y, rows) {
  const length = Math.hypot(x - xx, z - zz),
    r = Math.atan2(z - zz, xx - x);
  function course(u, v, h, w, d, c, off = 0) {
    box(x + u * cos(r) + off * sin(r), v, z - u * sin(r) + off * cos(r), w, h, d, c, r);
  }
  course(length * 0.5, y - rows * 0.48, rows * 0.96, length, 0.52, 0x483d32, -0.25);
  for (let row = 0; row < rows; row++) {
    let a = 0;
    while (a < length - 0.01) {
      let w = 1.94 + rand() * 0.72;
      if (a === 0 && row % 2) w *= 0.52;
      if (a + w > length - 0.77) w = length - a;
      course(a + w / 2, y - 0.48 - row * 0.96, 0.92, w - 0.036, 0.45, pick(stone), -0.07 + rand() * 0.1);
      a += w;
    }
  }
  course(length / 2, y - 0.67, 0.18, length + 0.07, 0.68, iron);
  course(length / 2, y - 0.28, 0.42, length + 0.08, 0.93, trim);
  course(length / 2, y - 0.06, 0.12, length + 0.1, 1.02, 0xe1c49e);
}
function standard(x, y, z, w, h) {
  box(x, y, z, w + 0.6, 0.19, 0.2, ochre);
  for (let i = 0; i < 7; i++) {
    const px = x + ((i - 3) * w) / 7,
      len = h * (0.84 + 0.16 * (1 - abs(i - 3) / 3) - 0.06 * rand());
    box(px, y - len / 2, z + 0.09, w / 7 + 0.001, len, 0.1, i % 2 ? red : 0xac2917);
    spire(px, y - len, z + 0.1, 0.005, w / 12, 0.58, red, 4);
  }
  for (const s of sides)
    for (const k of sides)
      box(x + s * w * 0.125, y - h * 0.4 + k * w * 0.13, z + 0.205, 0.14, w * 0.38, 0.1, 0xebae48, 0, k * s * 0.74);
  box(x, y - h * 0.4, z + 0.23, 0.14, w * 0.83, 0.09, 0xf1ac44);
}
const { upper: U, lower: L, upperHalf: W, lip: Z, landing: E, stairHalf: A, steps: N } = court;
box(0, 1.0, 14.75, 68, 16.93, 16.5, 0x514338);
paving(-W, W, 6.5, Z, U);
for (const s of sides) {
  box(43 * s, -4, 16.5, 18, 14.98, 19, 0x4c4137);
  paving(...(s < 0 ? [-52, -34] : [34, 52]), 7, 26, L);
  rail(51.6 * s, 7, 51.6 * s, 26, L);
  rail(34.5 * s, 7, 51.6 * s, 7, L);
  rail(33.6 * s, 8, 33.6 * s, 25.7, U);
  rail(33.6 * s, 25.7, 8.65 * s, 25.7, U);
  masonry(34 * s, 26, 34 * s, 7, U, 7);
  masonry(52 * s, 26, 52 * s, 7, L, 8);
}
// A ring of recessed galleries underneath the upper square. Individual arch stones, ribbed piers, torch niches.
function bay(x) {
  const w = 5,
    cz = 25.92,
    r = 1.86,
    cy = 6.78;
  box(x, 3.6, 24.5, 5, 0.2, 3, 0x796958);
  box(x, 6.56, 23.08, w + 0.01, 5.71, 0.19, 0x241a15);
  box(x, 9.04, 24.5, w, 0.95, 3.02, 0x574637);
  for (let i = 0; i < 11; i++) {
    const a = (i * PI) / 11 + 0.005,
      b = ((i + 1) * PI) / 11 - 0.005;
    const point = (t, r, z) => [x + cos(t) * r, cy + sin(t) * r, z];
    const ro = i === 5 ? 2.54 : 2.42,
      front = i === 5 ? cz + 0.19 : cz;
    const f = [point(a, r, front), point(a, ro, front), point(b, ro, front), point(b, r, front)];
    add(f, i === 5 ? trim : pick(stone));
    add([f[0], f[3], point(b, r, 23), point(a, r, 23)], 0x655443);
    add([f[1], f[0], point(a, r, 23), point(a, ro, 23)], dark);
  }
  for (const s of sides) {
    box(x + s * 2.19, 5.25, 24.35, 0.64, 3.15, 2.74, 0x695747);
    box(x + s * 2.13, cy + 1, 24.3, 0.67, 2.08, 2.68, 0x5e4a3d);
  }
  box(x, 5.3, 23.28, 2.38, 3.22, 0.2, dark);
  for (let i = -2; i <= 2; i++) box(x + i * 0.41, 5.26, 23.42, 0.09, 3.2, 0.1, iron);
  lamp(x, 3.71, 24.67, 0.86);
}
for (const s of sides) {
  for (let j = 0; j < 5; j++) bay(s * (11.5 + 5 * j));
  for (let j = 0; j <= 5; j++) {
    const x = s * (9 + 5 * j);
    for (let i = 0; i < 5; i++) box(x, 4.28 + i * 1.1, 25.78, 1.11, 1.06, 1.2, pick(stone));
    for (const h of [4.05, 6.78, 9.11]) box(x, h, 25.78, 1.48, 0.33, 1.44, trim);
    if (j % 2 === 0) lamp(x, 6.98, 26.38, 0.55);
  }
  box(21.4 * s, 9.4, 25.8, 25.55, 0.46, 1.62, trim);
  box(21.4 * s, 9.1, 25.9, 25.55, 0.12, 1.43, iron);
  lamp(s * 9.1, U, 24.3, 0.94);
}
// Main staircase with stone treads, reinforced stringers and capped balustrades.
for (let i = 0; i < N; i++) {
  const z = Z + (i + 0.5) * 0.6,
    y = U - 0.3 * (i + 1);
  box(0, y - 3.515, z, 16.6, 7, 0.6, 0x564639);
  for (let j = 0; j < 4; j++) box(-6 + j * 4, y - 0.115, z, 3.975, 0.23, 0.6, pick(tile));
  box(0, y - 0.09, z + 0.27, 16, 0.1, 0.105, trim);
  for (const s of sides) {
    box(s * 8.37, y - 2.7, z, 0.91, 7.04, 0.61, pick(stone));
    box(s * 8.37, y + 0.87, z, 1.08, 0.19, 0.61, trim);
    if (i % 5 === 0 || i === 19) post(s * 8.37, y + 0.58, z, i === 0 || i === 19);
  }
}
for (const [i, [a, b, z]] of bays.entries()) {
  box((a + b) / 2, -4, (26 + z) / 2, b - a, 15, z - 26, 0x51463d);
  paving(a, b, 26, z, L);
  masonry(a, z, b, z, L, i === 3 ? 15 : 8);
  rail(i === 0 ? -47.8 : a + 0.12, z - 0.35, b - 0.12, z - 0.35, L);
  const next = bays[i + 1]?.[2] ?? 26;
  if (z !== next) {
    masonry(b, z, b, next, L, 8);
    rail(b - 0.12, z - 0.2, b - 0.12, next - 0.24, L);
  }
  if (i === 0) masonry(a, 26, a, z, L, 8);
}
rail(-51.6, 26, -51.6, 38.6, L);
standard(-11.5, 3.25, 50.66, 4.9, 8.95);
for (const s of sides) {
  const x = -11.5 + s * 5;
  box(x, -3.6, 50.45, 1.26, 14.65, 1.35, 0x796451);
  box(x, 3.39, 50.5, 1.68, 0.5, 1.65, trim);
}
// West switchback. The second flight reaches the original approach below the front bluff.
box(-52, -12, 41.5, 8, 31.1, 5, 0x655647);
paving(-56, -48, 39, 44, L);
box(-52, -15, 54.5, 8, 17, 3, dark);
paving(-56, -48, 53, 56, -6.3);
paving(-50, -48, 50, 53, -6.3);
rail(-55.7, 39, -55.7, 44, L);
rail(-55.7, 39, -52, 39, L);
for (let i = 0; i < 20; i++) {
  const y = L - (i + 1) * 0.5,
    z = 44 + (i + 0.5) * 0.45;
  box(-53, y - 11, z, 6, 22, 0.452, pick(stone));
  box(-53, y - 0.06, z, 6, 0.12, 0.45, pick(tile));
  box(-55.9, y + 0.25, z, 0.4, 0.5, 0.45, trim);
}
for (let i = 0; i < 40; i++) {
  const y = -6.3 - (i + 1) * 0.6,
    x = -48 + (i + 0.5) * 1.2;
  box(x, y - 16, 53, 1.205, 32, 6, pick(stone));
  box(x, y - 0.11, 53, 1.2, 0.22, 6, pick(tile));
  box(x, y + 0.15, 55.9, 1.2, 0.44, 0.45, trim);
  if (i % 7 === 0) lamp(x, y + 0.39, 55.9, 0.8);
}
// Concentric inlay and a compass motif worn into the audience platform.
function circle(x, y, z, r, w, c, n = 48) {
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n,
      b = (TAU * (i + 1)) / n;
    const pt = (t, r) => [x + r * cos(t), y, z - r * sin(t)];
    add([pt(a, r), pt(a, r + w), pt(b, r + w), pt(b, r)], c);
  }
}
for (const [radius, w, c] of [
  [4.8, 0.15, iron],
  [4.54, 0.12, ochre],
  [3.66, 0.11, dark],
  [1.23, 0.19, ochre],
])
  circle(0, U + 0.028, 18.2, radius, w, c);
for (let i = 0; i < 12; i++) {
  const t = (TAU * i) / 12;
  const pt = (u, v) => [u * cos(t) - v * sin(t), U + 0.031, 18.2 - u * sin(t) - v * cos(t)];
  add([pt(1.45, 0), pt(2.2, -0.45), pt(i % 2 ? 2.91 : 3.53, 0), pt(2.2, 0.45)], i % 2 ? 0x966e40 : 0x725439);
}
for (const s of sides) {
  for (const x of [7.25, 7.58]) box(s * x, U + 0.013, 17.76, 0.117, 0.028, 16.3, x > 7.5 ? ochre : iron);
  for (const z of [11, 14, 17, 20, 23]) lamp(s * 8.4, U, z, 0.58);
  for (let j = 0; j < 5; j++) {
    const x = s * (5.7 + 1.12 * j);
    box(x, 16.45, 9.05, 0.55, 13.75, 0.78, 0x423126);
    for (const y of [10.4, 15.8, 21.1]) box(x, y, 9.1, 0.7, 0.3, 0.91, 0x806047);
  }
  for (let j = 0; j < 4; j++) {
    const x = s * (9.7 + j * 2.8);
    spire(x, 28.8, 9.25, 0.54, 0.045, 2 + rand() * 1.3, 0xaf9564, 7, false, s * 0.65);
  }
  standard(s * 31, 9.18, 26.83, 2.1, 4.12);
}
// Irregular tilted columns of folded basalt, interlocked behind the hall and under the ramparts.
function crag(x, z, top, bottom, rx, rz, leanX, leanZ, moss = false) {
  // Recess the rock face locally behind the standard and the stair lane.
  if (z > 46 && z < 55 && x > -16.9 && x < -6.1) {
    top = Math.min(top, -7.8);
    z = Math.min(z, 48.35);
    leanZ = Math.min(leanZ, 0.8);
  }
  const n = 5 + Math.floor(rand() * 3),
    a0 = rand() * 2,
    radii = Array.from({ length: n }, () => 0.78 + rand() * 0.36);
  const colour = pick([0x58524b, 0x655e52, 0x726759, 0x494643, 0x696255, 0x5b5751, 0x82786a]);
  const rings = [];
  for (const [t, rad] of [
    [0, 1.38],
    [0.33, 1.16],
    [0.66, 1.03],
    [0.92, 0.97],
    [1, 0.66],
  ]) {
    rings.push(
      radii.map((r, i) => {
        const a = a0 + (TAU * i) / n,
          d = r * rad * (0.82 + 0.28 * rand());
        return [
          x + leanX * (1 - t) + rx * d * cos(a),
          bottom + (top - bottom) * t + (t === 1 ? rand() * 0.94 : rand() * 0.88),
          z + leanZ * (1 - t) - rz * d * sin(a),
        ];
      }),
    );
  }
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < n; i++) {
      const a = rings[j],
        b = rings[j + 1],
        k = (i + 1) % n;
      add(
        [a[i], a[k], b[k], b[i]],
        j === 3 && moss && rand() < 0.45 ? 0x71702e : colour,
        (0.66 + 0.15 * j) * (0.81 + rand() * 0.33),
      );
    }
  add(rings[4], moss ? pick([0x777530, 0x98933b, 0x595e26]) : 0x96876f);
}
for (const s of sides) {
  for (let j = 0; j < 9; j++) {
    const x = 19 + j * 3.15;
    for (let k = 0; k < 7; k++) {
      const z = 4.6 - k * 4.55;
      const h = 29.2 - 1.25 * j + 2.2 * cos(k + j) + rand() * 3.65;
      crag(s * x, z, h, -21, 3.6, 3.7, s * (4 + rand() * 5), 1.3, rand() < 0.37);
      if (k === 0) crag(s * (x + 1.35), j < 2 ? 6.1 : 7.2, h - rand() * 6, -5, 2.53, 2.36, s * 4, 1, rand() < 0.45);
    }
  }
  for (let j = 0; j < 17; j++) {
    const z = 6 + j * 2.12;
    crag(s * (49 + rand() * 2), z, -2 + rand() * 4, -34, 3.1, 3.43, s * (5 + rand() * 4), 2, rand() < 0.46);
    if (z < 32) crag(s * (53 + rand() * 2), z, -8 + rand() * 6, -34, 3.16, 2.8, s * 7, 4, rand() < 0.6);
  }
}
for (let i = 0; i < 15; i++) crag(-23 + 3.3 * i, -25, 28 + rand() * 5, -17, 3.8, 3.7, 1, -6, rand() < 0.22);
for (const [a, b, end] of bays) {
  for (let i = a; i < b; i += 2.24) {
    const x = i + 0.64,
      z = end - 1.37;
    crag(x, z, -4.4 + rand() * 6, -37, 2.35 + rand() * 0.93, 2.58, 3, 2.3, rand() < 0.53);
    if (x > 0 || z < 45) crag(x, z + 2, -11 + rand() * 7, -36, 2.54, 2.35, 2, 5, rand() < 0.53);
    for (let j = 0; j < 3; j++) crag(x + rand() * 2, z + 2.65, -8 + rand() * 4, -31, 1.04, 1.28, 2, 2, rand() < 0.39);
  }
}
// Small war bands in the two wings, leaving a clear processional axis.
function sentry(x, y, z, t, armed) {
  const skin = pick([0x566535, 0x535c2e, 0x534c32]),
    coat = pick([0x6e1912, 0x613623, 0x402d25, 0x893329]);
  const pt = (dx, dz) => [x + dx * cos(t) + dz * sin(t), z - dx * sin(t) + dz * cos(t)];
  for (const s of sides) {
    let [px, pz] = pt(0.175 * s, 0.08 * s);
    box(px, y + 0.35, pz, 0.24, 0.71, 0.32, iron, t);
    [px, pz] = pt(0.436 * s, 0.045);
    spire(px, y + 0.78, pz, 0.116, 0.163, 0.62, skin, 5);
    spire(px, y + 1.25, pz, 0.224, 0.158, 0.24, 0x433833, 6);
  }
  spire(x, y + 0.6, z, 0.4, 0.319, 0.54, coat, 6);
  spire(x, y + 0.89, z, 0.36, 0.46, 0.55, coat, 7);
  spire(x, y + 0.82, z, 0.39, 0.39, 0.12, iron);
  spire(x, y + 1.42, z, 0.23, 0.25, 0.37, skin);
  spire(x, y + 1.77, z, 0.25, 0.15, 0.1, skin);
  const [px, pz] = pt(0, 0.245);
  box(px, y + 1.565, pz, 0.32, 0.13, 0.12, skin, t);
  if (armed) {
    const [a, b] = pt(0.48, 0.17);
    spire(a, y, b, 0.039, 0.039, 2.57, dark, 4);
    spire(a, y + 2.57, b, 0.102, 0.009, 0.41, 0xb7afa1, 4);
  }
}
for (const s of sides) {
  for (const [x, z, h, n] of [
    [5.2, 11, U, 2],
    [11, 20, U, 3],
    [19, 17, U, 4],
    [21.8, 23, U, 3],
    [39, 34, L, 4],
    [15, 32, L, 4],
    [27.2, 38, L, 3],
    [7.5, 41, L, 3],
    [32, 30, L, 2],
  ]) {
    for (let i = 0; i < n; i++) {
      const t = (TAU * i) / n + 0.4;
      sentry(x * s + cos(t) * 1.36, h, z + sin(t) * 1.36, -PI / 2 - t, i === 0);
    }
  }
  for (const z of [26.8, 37.4]) sentry(s * 7.29, U - 0.3 * Math.ceil((z - 26) / 0.6), z, 0, true);
}
// Exposed fractures and broken ledges break up the long vertical faces.
for (const side of sides) {
  for (let j = 0; j < 35; j++) {
    const x = 21 + rand() * 23,
      z = 8.3 + rand() * 2.25,
      h = 12 + rand() * (14 - (x - 21) * 0.4);
    crag(side * x, z, h, 6, 0.47 + rand() * 1.1, 0.68 + rand() * 0.89, side * (rand() * 2.8), 1.7, rand() < 0.54);
  }
  for (let j = 0; j < 35; j++) {
    const z = rand() * 32 - 28,
      h = rand() * 14 + 2;
    crag(side * (43 + rand() * 4.2), z, h, -17, 0.85 + rand() * 1.32, 1.9, side * 7, 1.1, rand() < 0.6);
  }
  for (let j = 0; j < 23; j++) {
    const x = 35 + rand() * 12,
      z = 7 + rand() * 6;
    crag(side * x, z, 4.4 + rand() * 6, 1, 1.3, 1.16, side * 2, 1, rand() < 0.58);
  }
  // Bronze bands, ivory finials and corner ribs on the two ceremonial braziers.
  for (const dx of [-2.63, 2.63])
    for (const dz of [-2.14, 2.14]) {
      const x = side * 27 + dx,
        z = 18 + dz;
      box(x, 11.61, z, 0.43, 3.76, 0.46, iron);
      box(x, 13.29, z, 0.66, 0.27, 0.7, ochre);
      spire(x, 13.42, z, 0.22, 0.016, 0.77, 0xdcbd87, 5);
    }
  for (let j = 0; j < 7; j++) {
    box(side * 27 + (j - 3) * 0.67, 10.23, 20.59, 0.32, 0.32, 0.13, ochre, 0, 0.785);
  }
  for (const y of [9.89, 10.57, 12.4]) box(side * 27, y, 20.6, 5.57, 0.1, 0.15, iron);
}
for (const [a, b, end] of bays) {
  for (let i = a; i < b; i += 1.4) {
    const h = -4 + rand() * 5,
      x = i + 0.7;
    crag(x, end + 0.68, h, h - 7 - rand() * 7, 0.9, 1.1 + rand() * 0.71, 1.6, 1.25, rand() < 0.6);
    if (rand() < 0.62) crag(x + 0.41, end + 1.74, h - 2.7, h - 11, 0.67, 0.66, 0.65, 1.2, true);
  }
}
// Stone buttresses, recessed skirts and moss over the outlying return staircase.
for (let i = 0; i < 38; i++) {
  const x = -48 + i * 1.2,
    y = -6.3 - 0.6 * (i + 1);
  crag(x, 56, y - 1.6 - rand() * 3.3, -38, 1.65, 1.82, -3, 2.8, rand() < 0.52);
}
for (let j = 0; j < 12; j++)
  crag(-56, 38 + j * 1.5, 1.4 - Math.max(0, j - 4) * 0.98, -36, 1.92, 2.15, -5, 2, rand() < 0.44);
// Blocks below the ridge, irregular ledges, scrub and yellow flowers in sheltered pockets.
function ledge(x, y, z, w, h, d) {
  const stone = pick([0x645f56, 0x786a5c, 0x594f48, 0x4c4946]);
  const moss = pick([0x75722a, 0x5d6629, 0x81812f, 0x536024]);
  const skew = 0.2 + rand() * 0.38;
  const points = (r, v, dx, dz) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i * PI) / 3 + 0.19,
        k = r * (0.85 + 0.28 * rand());
      return [x + dx + cos(a) * w * k, y + v + rand() * 0.26, z + dz - sin(a) * d * k];
    });
  const base = points(0.97, -h, skew * w, 0.4 * d),
    mid = points(1, -h * 0.26, 0.13 * w, 0.22 * d),
    top = points(0.71, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    add([base[i], base[j], mid[j], mid[i]], stone, 0.75 + rand() * 0.32);
    add([mid[i], mid[j], top[j], top[i]], rand() < 0.25 ? moss : stone);
  }
  add(top, rand() < 0.65 ? moss : 0x8a7965);
  if (rand() < 0.52) {
    for (let i = 0; i < 5; i++) {
      const dx = (rand() - 0.5) * w,
        dz = (rand() - 0.5) * d;
      spire(
        x + dx,
        y + 0.07,
        z + dz,
        0.27 + rand() * 0.45,
        0.16,
        0.27 + rand() * 0.54,
        pick([moss, 0x687321, 0x7c872d, 0x576529]),
        4,
        false,
        0.11,
        0.05,
      );
      if (i % 2) spire(x + dx, y + 0.55, z + dz, 0.13, 0.08, 0.19, 0xdba32e, 4);
    }
  }
}
for (const [a, b, end] of bays) {
  for (let i = a; i < b; i += 2.5) {
    const y = -3.5 - rand() * 6;
    if (i < -18 || i > -6) ledge(i, y, end + 1.3, 2.24, 5 + rand() * 6, 1.8);
    if (i > 0) ledge(i, y - 9, end + 4, 3.12, 9 + rand() * 5, 2.86);
  }
}
for (const side of sides) {
  for (let j = 0; j < 35; j++) {
    const z = rand() * 31 + 5;
    ledge(side * (52 + rand() * 2), -5 - rand() * 11, z, 2.53, rand() * 5 + 10, 3.13);
    const x = 22 + rand() * 20;
    ledge(side * x, 9 + (43 - x) * 0.37 + rand() * 4, 8.1, 1.76, 5.7, 1.32);
  }
}
for (let i = 0; i < 20; i++) ledge(-47 + i * 2.34, -9.4 - i * 1.2, 57.3, 2.86, 10, 2.84);
const g = solid.geometry();
console.time('Baked ambient occlusion');
shade(g, lights, Number(process.env.AO_SAMPLES || 12));
console.timeEnd('Baked ambient occlusion');
await writeKeep(g, fire.geometry());
