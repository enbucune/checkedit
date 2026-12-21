// All positions are local. Generate once, ship only the compressed hall to the renderer.
import * as T from 'three';
import { surface, shade, writeKeep } from './geometry/fortressIO.js';
import { fires, stairs, guards, door, HALL_SCALE } from '../src/orc/royalPlan.js';
let seed = 19812;
const R = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const pick = (a) => a[Math.floor(R() * a.length)];
const { PI, sin, cos, abs } = Math,
  tau = 2 * PI,
  S = [-1, 1],
  V = (...p) => new T.Vector3(...p);
const stone = [0x756964, 0x615450, 0x6f6560, 0x756155, 0x665d58],
  pale = [0xab9580, 0xb3a090, 0x938276, 0x9e8c7e, 0xae9581];
const wood = 0x693d23,
  log = 0x492d20,
  iron = 0x44332d,
  gold = 0xc78a43,
  bright = 0xf3b94d,
  bone = 0xf1d6af,
  red = 0xad1020,
  ink = 0x211b1a;
const g = surface(),
  em = surface();
// Quay nửa vòng quanh trục đứng qua z = turnZ (đồ treo trên tường cửa nhìn vào trong sảnh).
let turnZ = null;
function face(a, c, k = 1, hot = false) {
  if (turnZ !== null) a = a.map(([x, y, z]) => [-x, y, 2 * turnZ - z]);
  (hot ? em : g).face(a, new T.Color(c).multiplyScalar(k).toArray());
}
function skin(a, b, c, hot = false, cap = true) {
  for (let i = 0; i < a.length; i++) {
    let j = (i + 1) % a.length;
    face([a[i], a[j], b[j], b[i]], c, 1, hot);
  }
  if (cap) {
    face(b, c, 1, hot);
    face(a.slice().reverse(), c, 0.85, hot);
  }
}
function box(x, y, z, w, h, d, c, angle = 0, hot = false) {
  const ring = (v) =>
    [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([i, j]) => [
      x + ((i * w) / 2) * cos(angle) + ((j * d) / 2) * sin(angle),
      v,
      z - ((i * w) / 2) * sin(angle) + ((j * d) / 2) * cos(angle),
    ]);
  skin(ring(y - h / 2), ring(y + h / 2), c, hot);
}
function beam(a, b, r, c, n = 8, t = r, hot = false) {
  const f = V(...b)
      .sub(V(...a))
      .normalize(),
    u = V(0, 0, 1);
  if (abs(f.z) > 0.98) u.set(1, 0, 0);
  u.cross(f).normalize();
  const v = f.clone().cross(u);
  const ring = (p, k) =>
    Array.from({ length: n }, (_, i) =>
      V(...p)
        .addScaledVector(u, k * cos(((i + 0.5) * tau) / n))
        .addScaledVector(v, k * sin(((i + 0.5) * tau) / n))
        .toArray(),
    );
  skin(ring(a, r), ring(b, t), c, hot);
}
function drum(x, y, z, r, h, c, n = 10, t = r) {
  beam([x, y, z], [x, y + h, z], r, c, n, t);
}
function chain(pts, r, c, n = 6) {
  for (let i = 1; i < pts.length; i++) beam(pts[i - 1], pts[i], r, c, n);
}
function medallion(x, y, z, r, c = gold) {
  beam([x, y, z - 0.16], [x, y, z], r, iron, 24);
  const l = [];
  for (let i = 0; i < 48; i++) {
    let a = i * 0.32,
      rad = r * (0.94 - i * 0.018);
    l.push([x + cos(a) * rad, y + sin(a) * rad, z + 0.015]);
  }
  chain(l, r * 0.064, c, 5);
}
function arc(points, radii, c, n = 12) {
  const curve = new T.CatmullRomCurve3(points.map((p) => V(...p))),
    N = radii.length - 1,
    frames = curve.computeFrenetFrames(N, false);
  let prev;
  for (let i = 0; i <= N; i++) {
    const p = curve.getPointAt(i / N),
      ring = Array.from({ length: n }, (_, j) =>
        p
          .clone()
          .addScaledVector(frames.normals[i], radii[i] * cos((tau * j) / n))
          .addScaledVector(frames.binormals[i], radii[i] * sin((tau * j) / n))
          .toArray(),
      );
    if (i) skin(prev, ring, c, false, false);
    else face(ring.slice().reverse(), c);
    prev = ring;
  }
  face(prev, c);
  return curve;
}
function bound(a, b, r, c = wood) {
  beam(a, b, r, c, 10);
  for (const t of [0.13, 0.87]) {
    const at = (u) =>
        V(...a)
          .lerp(V(...b), u)
          .toArray(),
      step = r / V(...a).distanceTo(V(...b));
    for (let i = -2; i <= 2; i++)
      beam(at(t + i * step * 0.2), at(t + (i + 0.9) * step * 0.2), r * 1.1, i == 0 ? iron : 0x94704b, 10);
  }
}
function horn(x, y, z, s, k) {
  const cv = arc(
    [
      [x, y, z],
      [x + 0.22 * k * s, y + 2 * k, z],
      [x - 0.19 * k * s, y + 4 * k, z],
      [x - 1.45 * k * s, y + 6 * k, z + 0.32 * k],
    ],
    Array.from({ length: 15 }, (_, i) => k * (0.012 + 0.91 * (1 - i / 14) ** 0.75)),
    bone,
  );
  for (const t of [0.07, 0.17, 0.47, 0.52, 0.74]) {
    const r = k * (0.08 + 0.91 * (1 - t) ** 0.75);
    beam(
      cv.getPointAt(t).toArray(),
      cv.getPointAt(t + 0.025).toArray(),
      r,
      t === 0.47 ? gold : iron,
      14,
      r - 0.016 * k,
    );
  }
}
function skull(x, y, z, k) {
  const p = (a, b, d = 0) => [x + a * k, y + b * k, z + d * k],
    ring = (w, h, d) => Array.from({ length: 10 }, (_, i) => p(cos((tau * i) / 10) * w, h, -sin((tau * i) / 10) * d));
  const rows = [
    [0.12, -1.6, 0.18],
    [0.36, -0.91, 0.36],
    [0.48, -0.42, 0.41],
    [0.87, 0.05, 0.54],
    [0.75, 0.67, 0.44],
    [0.42, 0.91, 0.37],
  ];
  for (let j = 1; j < rows.length; j++) skin(ring(...rows[j - 1]), ring(...rows[j]), bone, false, false);
  face(ring(...rows.at(-1)), bone);
  for (const s of S) {
    arc(
      [p(0.58 * s, 0.48), p(1.38 * s, 0.38), p(2.22 * s, 0.77), p(2.32 * s, 1.35), p(2.11 * s, 1.84)],
      [0.31, 0.29, 0.26, 0.22, 0.18, 0.145, 0.103, 0.065, 0.008].map((r) => r * k),
      0xd3ae84,
      10,
    );
    beam(p(0.8 * s, 0.44), p(1.03 * s, 0.41), k * 0.34, gold, 10);
    beam(p(0.41 * s, 0.12, 0.29), p(0.41 * s, 0.12, 0.51), k * 0.257, 0x190e0b, 9, k * 0.205);
    beam(p(0.12 * s, 0.23, 0.55), p(0.68 * s, 0.46, 0.41), k * 0.106, bone, 7);
    beam(p(0.11 * s, -1.39, 0.24), p(0.15 * s, -0.62, 0.395), 0.045 * k, ink, 6, 0.084 * k);
    beam(p(0.31 * s, -0.8, 0.25), p(0.18 * s, -1.64, 0.19), 0.083 * k, bone, 6, 0.015 * k);
  }
}
// Folded standards, with an openwork central spear and two curled arms.
function banner(x, y, z, w, h, turn = 0) {
  const P = (u, v, q = 0) => {
    const a = u * w,
      b = w * (0.029 * cos(u * 21 + v * 2) + 0.018 * sin(u * 35 - v * 2) + 0.06 * sin(PI * v)) + q;
    return [x + a * cos(turn) + b * sin(turn), y - h * v, z + b * cos(turn) - a * sin(turn)];
  };
  for (const side of S) {
    for(let j=0;j<11;j++){
      const u=side*.411,v=.038+j*.056;
      face([P(u,v,.031),P(u+.025,v+.021,.031),P(u,v+.043,.031),P(u-.025,v+.021,.031)],gold);
    }
  }
  beam(P(-0.64, 0), P(0.64, 0), 0.068 * w, log);
  for (const s of S) beam(P(s * 0.6, 0), P(s * 0.72, 0), w * 0.09, gold, 6, 0.005);
  for (let i = 0; i < 20; i++) {
    const u = i / 20 - 0.5,
      t = u + 0.05,
      len = 0.99 - 0.22 * abs(u * 2) - R() * 0.09;
    for (let j = 0; j < 6; j++) {
      const v = j * 0.116,
        e = j === 5 ? len : v + 0.116;
      face(
        [P(u, v), P(u, e), P(t, j === 5 ? e - 0.046 : e), P(t, v)],
        i === 0 || i === 19 ? 0xa1632b : red,
        0.85 + 0.28 * R(),
      );
    }
  }
  for (const s of S) {
    const path = [
      [0, 0.26],
      [0.15, 0.3],
      [0.29, 0.25],
      [0.21, 0.34],
      [0.11, 0.32],
      [0.04, 0.38],
      [0.14, 0.48],
      [0.27, 0.44],
      [0.3, 0.38],
      [0.34, 0.46],
      [0.16, 0.51],
      [0, 0.7],
    ];
    chain(
      path.map(([u, v]) => P(s * u, v, w * 0.071)),
      w * 0.029,
      bright,
    );
    chain(
      [
        [0, 0.34],
        [0.097, 0.41],
        [0, 0.53],
      ].map(([u, v]) => P(s * u, v, w * 0.076)),
      w * 0.022,
      bright,
    );
  }
  beam(P(0, 0.17, 0.07 * w), P(0, 0.34, 0.07 * w), 0.003, bright, 6, 0.073 * w);
  beam(P(0, 0.51, 0.081 * w), P(0, 0.74, 0.081 * w), 0.055 * w, bright, 6, 0.004);
}
function pave(x1, x2, z1, z2, y) {
  box((x1 + x2) / 2, y - 0.18, (z1 + z2) / 2, x2 - x1, 0.27, z2 - z1, 0x44342b);
  const n = Math.ceil((z2 - z1) / 1.24),
    d = (z2 - z1) / n;
  for (let j = 0; j < n; j++) {
    for (let x = x1; x < x2 - 0.01; ) {
      let w = 1.35 + R() * 1.04;
      if (x + w > x2 - 0.5) w = x2 - x;
      const z = z1 + d * j,
        c = pick(pale),
        l = x + 0.012,
        r = x + w - 0.012,
        a = z + 0.013,
        b = z + d - 0.013,
        t = 0.025 + R() * 0.052;
      const ring = (k, v) => [
        [l + k, v, a + t],
        [l + k, v, b - t],
        [l + t, v, b - k],
        [r - t, v, b - k],
        [r - k, v, b - t],
        [r - k, v, a + t],
        [r - t, v, a + k],
        [l + t, v, a + k],
      ];
      skin(ring(0, y - 0.058), ring(0.024, y), c, false, false);
      face(ring(0.024, y), c);
      x += w;
    }
  }
}
pave(-18, 18, -42, door.z, 0);
for (const s of S) {
  box(s * 2.98, 0.01, -14, 0.57, 0.027, 36, iron);
  for (const a of S) box(s * 2.98 + a * 0.247, 0.027, -14, 0.045, 0.023, 36, gold);
  for (let j = 0; j < 60; j++) {
    const z = 4 - j * 0.6;
    face(
      [
        [s * 2.79, 0.032, z],
        [s * 2.79, 0.032, z - 0.15],
        [s * 3.15, 0.032, z - 0.43],
        [s * 3.15, 0.032, z - 0.28],
      ],
      gold,
    );
    face(
      [
        [s * 3.15, 0.032, z - 0.28],
        [s * 3.15, 0.032, z - 0.43],
        [s * 2.79, 0.032, z - 0.75],
        [s * 2.79, 0.032, z - 0.6],
      ],
      gold,
    );
  }
}
const H = stairs.rise * stairs.count;
box(0, H / 2 - 0.08, -47, 36, H - 0.16, 10.8, iron);
pave(-18, 18, -52, -41.6, H);
for (let i = 0; i < stairs.count; i++) {
  const y = (i + 1) * stairs.rise,
    z = -stairs.first - (i + 0.5) * stairs.run;
  box(0, y / 2 - 0.035, z, 7.4, y - 0.07, 0.4, pick(stone));
  for (let a = 0; a < 5; a++) box((a - 2) * 1.48, y - 0.04, z + 0.023, 1.47, 0.08, 0.425, pick(pale));
  for (const s of S) box(3.73 * s, y / 2 + 0.12, z, 0.45, y + 0.24, 0.404, pick(stone));
}
for (const s of S) {
  bound([s * 3.74, 0.44, -31.88], [s * 3.74, H + 0.5, -41.52], 0.15, gold);
  box(s * 7.9, H / 2 - 0.06, -40.3, 8.2, H - 0.12, 2.6, ink);
  pave(...(s === 1 ? [3.8, 12] : [-12, -3.8]), -41.6, -39, H);
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 6; i++) box((4.49 + 1.36 * i) * s, 0.414 + j * 0.83, -39, 1.334, 0.802, 0.36, pick(stone));
  for (let j = 0; j <= 6; j++) box((3.85 + 1.35 * j) * s, 2.52, -38.82, 0.4, 5, 0.48, pick(stone));
  box(7.92 * s, H - 0.12, -38.84, 8.3, 0.23, 0.72, pick(pale));
  banner(s * 6, 5.2, -38.48, 1.25, 3);
}
// A solid stone shell with projecting ribs and two timber galleries.
box(0, 14, -52.48, 38, 30, 1.2, ink);
box(0, 27, 0 - 24, 38, 1, 58, log);
// Tường cửa chừa lối thông thẳng ra hầm cổng thành.
for (const s of S) box(s * (door.half + 19) / 2, 13, 5.43, 19 - door.half, 28, 0.9, iron);
box(0, (door.height + 27) / 2, 5.43, door.half * 2, 27 - door.height, 0.9, iron);
for (let i = -9; i <= 9; i++) {
  const x = i * 1.97;
  let y = abs(x) < 3 ? 7.6 : 0;
  while (y < 27) {
    const h = 3 + R() * 6;
    // không lấn quá mặt cửa z = door.z: phía ngoài đó là hầm của thành
    beam([x, y, 4.55], [x + R() * 0.5 - 0.25, y + h, 4.55], 1.1 + R() * 0.2, pick(stone), 7, 1.1 + R() * 0.2);
    y += h - 0.32;
  }
}
for (const s of S) {
  const w = door.half + 0.52;
  for (let j = 0; j < 7; j++) box(s * w, 0.5 + j * 0.98, 4.7, 1 + (j % 2) * 0.24, 0.95, 1.2, pick(stone));
  box(s * w, 0.2, 4.55, 1.5, 0.4, 1.6, iron);
  box(s * w, 6.95, 4.55, 1.5, 0.3, 1.5, gold);
}
box(0, 6.45, 4.75, door.half * 2 + 0.1, 1.5, 1.05, stone[1]);
box(0, 7.4, 4.6, door.half * 2 + 2.6, 0.6, 1.45, pick(stone));
turnZ = 4.1;
bound([-3.4, 11.4, 5], [3.4, 11.4, 5], 0.3);
skull(0, 10.4, 5.35, 1.5);
for (const s of S) {
  medallion(s * 1.05, 6.42, 4.06, 0.42);
  banner(s * 5.6, 14.2, 5.35, 2.4, 8.2);
}
turnZ = null;
for (let i = -9; i <= 9; i++) {
  const x = i * 1.97;
  let y = 0;
  while (y < 27) {
    const h = 3 + R() * 6;
    beam([x, y, -51 + R()], [x + R() - 0.5, y + h, -51 + R()], 1.2 + R() * 0.87, pick(stone), 7, 1.36 + R() * 0.68);
    y += h - 0.32;
  }
}
for (const s of S) {
  box(18.6 * s, 13, -23, 1, 28, 57, ink);
  for (let i = 0; i < 27; i++) {
    const z = 4 - i * 2.08;
    beam([18.2 * s, 0, z], [18 * s, 27, z - 0.6], 1.39, pick(stone), 7, 1.07 + R() * 0.4);
  }
  for (let j = 0; j < 7; j++) {
    const z = -j * 6.7 - 1;
    box(14.4 * s, 5.7, z, 6.4, 0.54, 6.7, wood);
    for (const y of [5.45, 5.95, 6.45, 7.12]) box(s * 11.32, y, z, 0.28, 0.18, 6.73, y == 5.95 ? gold : log);
    for (let i = -2; i <= 2; i++) box(11.34 * s, 6.41, z + i * 1.33, 0.19, 1.82, 0.19, wood);
    bound([15.6 * s, 0, z], [15.6 * s, 14, z], 0.45);
    bound([15.6 * s, 1.1, z], [11.34 * s, 5.45, z], 0.27);
    if (j % 2 === 1) banner(s * 11.1, 7, z, 1.7, 3.27, -s * 1.03);
  }
  for (const d of [10, 18, 26, 34, 42]) {
    const x = s * 9.6,
      z = -d;
    for (let k = 0; k < 21; k++) drum(x, k * 1.1, z, 1.18 + R() * 0.14, 1.073, pick(stone), 9);
    for (const [v, r, h, c] of [
      [0, 1.69, 0.46, stone[0]],
      [0.46, 1.52, 1.23, stone[2]],
      [1.7, 1.47, 0.29, iron],
      [2, 1.44, 0.13, gold],
      [7.57, 1.46, 0.5, iron],
      [8, 1.45, 0.12, gold],
      [12, 1.45, 0.46, iron],
      [12.44, 1.46, 0.13, gold],
      [17, 1.52, 0.74, wood],
    ])
      drum(x, v, z, r, h, c, 10);
    for (const y of [7.8, 12.2])
      for (let a = 0; a < 8; a++) {
        let u = (a * PI) / 4;
        beam([x + 1.3 * sin(u), y, z + 1.3 * cos(u)], [x + 1.53 * sin(u), y, z + 1.53 * cos(u)], 0.094, gold, 6);
      }
    medallion(x, 5.55, z + 1.27, 0.75);
    bound([x, 10, z], [0, d === 42 ? 25.7 : 22, z], 0.5);
    bound([x, 15, z], [0, 24, z], 0.41);
    if (d < 42) bound([x, 11.6, z], [x, 11.6, z - 8], 0.37);
    if (d === 26) banner(s * 8.36, 10.5, z + 1.06, 2.11, 6.65, -s * 0.69);
  }
}
for (const z of [-10, -18, -26, -34, -42]) {
  const height = z === -42 ? 22.7 : 18;
  bound([-10.5, height, z], [10.5, height, z], 0.51);
  bound([0, height, z], [0, 25, z], 0.42);
}
// Entry arch doubles as a frame around the central aisle.
for (const s of S) {
  const x = 5.72 * s;
  bound([x, 0, -9], [x, 6.9, -9], 0.41);
  drum(x, 0, -9, 0.76, 0.31, iron);
  drum(x, 0.3, -9, 0.58, 1.58, pick(stone));
  const a = arc(
    [
      [x, 3.95, -9],
      [s * 5.12, 6.33, -9],
      [s * 3.25, 8.17, -9],
      [0, 9.65, -9],
    ],
    Array(13).fill(0.39),
    0x97603a,
  );
  for (const t of [0.06, 0.23, 0.46, 0.74])
    beam(a.getPointAt(t).toArray(), a.getPointAt(t + 0.04).toArray(), 0.456, iron, 12);
  bound([x, 3.7, -9], [0, 9.33, -9], 0.25);
  skull(5.34 * s, 6.79, -8.58, 0.82);
  banner(6.52 * s, 5.91, -9.73, 1.46, 3.74, -s * 0.56);
  banner(10.64 * s, 10, -16.45, 1.85, 6.56, -s * 0.85);
}
// Window slits; shafts of light are attached by the renderer.
for (const s of S)
  for (const d of [19, 28, 37, 46]) {
    const x = 16.32 * s;
    box(x, 15.4, -d, 0.32, 7.8, 1.48, 0xe1edff, 0, true);
    for (const u of S)
      beam([x - 0.23 * s, 9, -d + 1.14 * u], [x - 0.22 * s, 20, -d + 1.14 * u], 0.51, stone[2], 6, 0.8);
  }

for (const s of S) {
  for (const d of [39, 47]) {
    const x = s * 10.65;
    box(x, 16.5, -d, 0.85, 4.6, 0.16, 0xe1edff, 0, true);
    for (const v of S) beam([x + v * 0.75, 12, -d], [x + v * 0.72, 20, -d], 0.44, stone[0], 7);
    beam([x - 0.72, 19, -d], [x + 0.72, 19, -d], 0.34, stone[1], 7);
  }
}

// Ceremonial dais
for (const s of S) {
  horn(s * 4.8, H + 0.71, -44, s, 1.13);
  horn(s * 7.83, H + 0.21, -42, s, 0.54);
  for (const [y, r, h, c] of [
    [0, 1.58, 0.37, iron],
    [0.37, 1.38, 1.29, stone[0]],
    [1.66, 1.51, 0.27, gold],
  ])
    drum(4.8 * s, H + y, -44, r, h, c, 12);
  medallion(s * 4.8, H + 1, -42.61, 0.62);

  drum(2.12 * s, H + 0.72, -46, 0.54, 1.27, iron);
  drum(2.12 * s, H + 1.99, -46, 0.58, 0.19, gold);
  horn(2.13 * s, H + 2.04, -46, -s, 0.455);
  for (let j = 0; j < 4; j++)
    beam([s * 1.59, H + 1.22 + j * 0.164, -43.76], [s * 1.59, H + 1.22 + j * 0.164, -43.71], 0.056, gold);
  for (let j = 0; j < 4; j++)
    beam([s * (1.52 + 0.21 * j), H + 0.54, -43.74], [s * (1.52 + 0.21 * j), H + 0.54, -43.69], 0.055, gold);
}
bound([-9.6, 19.06, -46.5], [9.6, 19.06, -46.5], 0.53);
banner(0, 17.9, -46.85, 4.18, 8.4);
skull(0, 19.23, -45.83, 1.28);
for (const s of S) {
  banner(s * 4.84, 18.06, -47.25, 1.37, 5.47);
  skull(s * 3.11, 18.23, -45.96, 0.74);
  chain(
    [
      [s * 3.13, 18.41, -46],
      [s * 3.72, 19.24, -46.45],
    ],
    0.062,
    log,
  );
}
// Throne: layered stone, embossed bronze, cushion and hanging hide.
for (let i = 0; i < 3; i++)
  box(0, H + 0.18 + i * 0.36, -45.67, 5.45 - i * 0.44, 0.36, 5.1 - i * 0.65, i === 1 ? iron : stone[0]);
box(0, H + 3.1, -46.57, 3.35, 4.65, 0.61, iron);
box(0, H + 3.52, -46.21, 2.84, 3.77, 0.22, red);
box(0, H + 1.46, -45.37, 3.15, 0.85, 2.25, log);
box(0, H + 1.94, -45.42, 2.84, 0.24, 2.27, red);
for (const s of S) {
  const x = s * 1.59;
  box(x, H + 1.88, -45.23, 0.54, 1.91, 2.86, stone[1]);
  box(x, H + 2.83, -45.21, 0.65, 0.19, 2.97, gold);
  medallion(x, H + 2.27, -43.68, 0.26);
  drum(x, H + 2.85, -43.97, 0.235, 0.54, iron);
  drum(x, H + 3.37, -43.97, 0.27, 0.46, bone, 7, 0.015);
  beam([x, H + 1, -46], [x, H + 5.43, -46], 0.155, gold);
  beam([x, H + 5.39, -46], [0, H + 6.68, -46], 0.19, gold);
  beam([x, H + 5.32, -46.53], [0, H + 6.48, -46.53], 0.32, wood);
  face(
    [
      [0, H + 6.57, -46.34],
      [x, H + 5.24, -46.34],
      [0, H + 5.23, -46.34],
    ],
    iron,
  );
  chain(
    [
      [0, 6.14],
      [s * 0.94, 4.55],
      [0, 3.26],
      [0, 2.52],
    ].map(([x, y]) => [x, H + y, -46]),
    0.076,
    bright,
  );
  for (let i = 0; i < 6; i++) beam([x, H + 3 + i * 0.4, -45.88], [x, H + 3 + i * 0.4, -45.77], 0.058, bright);
}
medallion(0, H + 4.54, -45.82, 0.54);
for (let i = -12; i <= 12; i++) {
  const x = i * 0.067,
    v = R() * 0.17;
  chain(
    [
      [x, H + 2.1 + v, -45.65],
      [x, H + 2.08 + v, -44.17],
      [x, H + 1.18, -44.04],
      [x, H + 1.12, -43.31],
      [x, H + 0.23 + abs(i) * 0.042 + R() * 0.24, -43.19],
    ],
    0.074,
    pick([0xecdcc6, 0xf2e0c7, 0xdec8ae]),
    5,
  );
}
// Fire bowls with light cores
function flame(x, y, z, k) {
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      l = i ? 0.47 * R() : 0;
    const X = x + cos(a) * l * k,
      Z = z + sin(a) * l * k;
    beam(
      [X, y, Z],
      [X + k * (R() - 0.5) * 0.32, y + k * (1.55 - l * 1.98) * (0.6 + R() * 0.45), Z],
      k * (0.14 + R() * 0.13),
      i % 3 ? 0xff7907 : 0xffcc30,
      5,
      0.003,
      true,
    );
  }
}
for (const [x, y, z, k] of fires) {
  let h = y;
  for (const [r, t, b, c] of [
    [1.22, 1.22, 0.19, iron],
    [1.16, 0.91, 1.45, pick(stone)],
    [1.05, 1.05, 0.18, gold],
    [0.62, 0.99, 0.61, iron],
    [1.02, 1.02, 0.095, gold],
  ]) {
    drum(x, h, z, r * k, k * b, c, 10, t * k);
    h += k * b;
  }
  for (let j = 0; j < 10; j++) {
    const a = (j * tau) / 10,
      u = k * cos(a),
      v = k * sin(a);
    beam(
      [x + 0.61 * u, h - 0.81 * k, z + 0.61 * v],
      [x + 1.09 * u, h + 0.18 * k, z + 1.09 * v],
      0.076 * k,
      gold,
      6,
      0.033 * k,
    );
  }
  for (const b of [0.36, 1.11]) drum(x, y + b * k, z, (1.16 - 0.134 * b) * k, 0.06 * k, iron);
  flame(x, h, z, k);
}
for (const s of S)
  for (let j = 0; j < 6; j++) {
    const z = -j * 6.7 - 1;
    for (let y of [3.7, 7.8]) {
      const x = (y === 3.7 ? 14.6 : 11.35) * s;
      drum(x, y - 0.72, z, 0.083, 0.71, iron);
      drum(x, y - 0.24, z, 0.12, 0.24, gold, 7, 0.25);
      flame(x, y, z, 0.43);
    }
  }
// Static sentries and equipment at the edge of the aisle
function orc(x, z, k, rot, fine = false, y0 = 0) {
  k /= HALL_SCALE;
  const p = (u, y, v) => [x + k * (u * cos(rot) + v * sin(rot)), y0 + k * y, z + k * (-u * sin(rot) + v * cos(rot))];
  const b = (a, d, r, c, t = r, n = 8) => beam(p(...a), p(...d), r * k, c, n, t * k);
  const hide = 0x69603b,
    leather = 0x46281c,
    steel = 0x574b42;
  for (const s of S) {
    const a = 0.23 * s;
    b([a, 0.04, 0.16], [a, 0.42, 0.01], 0.185, leather, 0.157);
    b([a, 0.27, 0], [a, 0.91, 0.01], 0.135, steel, 0.199);
    b([a, 0.81, 0], [a * 0.75, 1.38, -0.04], 0.19, log, 0.22);
    b([a, 0.68, 0], [a, 0.75, 0], 0.19, gold);
    b([a, 0.36, 0], [a, 0.42, 0], 0.172, gold);
    b([s * 0.43, 2.1, 0], [s * 0.68, 1.66, 0.059], 0.22, hide, 0.167);
    b([s * 0.29, 2.15, 0], [s * 0.65, 2.01, 0], 0.236, steel, 0.3);
    b([s * 0.61, 2.05, 0], [s * 0.66, 2, 0], 0.316, gold, 0.304);
    b([s * 0.68, 1.66, 0.05], [s * 0.56, 1.51, 0.48], 0.166, leather, 0.138);
    b([s * 0.6, 1.54, 0.32], [s * 0.568, 1.515, 0.4], 0.171, gold);
    b([s * 0.56, 1.51, 0.43], [s * 0.56, 1.52, 0.602], 0.144, hide, 0.1);
    b([s * 0.183, 2.51, 0], [s * 0.413, 2.69, -0.083], 0.108, hide, 0.004);
    face([p(0.47 * s, 2.09, -0.21), p(0.68 * s, 0.37, -0.49), p(0, 0.24, -0.56), p(0, 2.15, -0.24)], red);
  }
  b([0, 1.05, 0], [0, 1.49, 0], 0.5, leather, 0.345);
  b([0, 1.32, 0], [0, 2.17, 0], 0.34, steel, 0.547, 9);
  b([0, 1.43, 0], [0, 1.56, 0], 0.406, gold, 0.42);
  b([-0.36, 1.61, 0.24], [0.36, 2.2, 0.34], 0.078, wood);
  b([0, 2.06, 0.02], [0, 2.41, 0.08], 0.287, hide, 0.235);
  b([0, 2.26, 0.149], [0, 2.69, 0.123], 0.217, hide, 0.256, 9);
  b([0, 2.64, 0.107], [0, 2.82, 0.1], 0.281, iron, 0.13);
  b([0, 2.76, 0.09], [0, 2.99, -0.109], 0.118, log, 0.064);
  b([0, 2.28, 0.29], [0, 2.43, 0.32], 0.165, hide, 0.163);
  for (const s of S) {
    b([0.114 * s, 2.376, 0.399], [0.125 * s, 2.531, 0.426], 0.04, bone, 0.003);
    b([0.04 * s, 2.53, 0.348], [0.19 * s, 2.558, 0.32], 0.033, ink, 0.041);
    b([0.052 * s, 2.565, 0.348], [0.2 * s, 2.627, 0.292], 0.035, hide, 0.056);
  }
  if(fine){
    // Layered lamellar armour, brows, helmet bands and grip on the axe.
    for(const s of S){
      for(let j=0;j<4;j++){
        const y=1.61+j*.128,w=.31+j*.025;
        face([p(0,y,.449+j*.03),p(s*w,y+.067,.24),p(s*w,y+.18,.252),p(0,y+.104,.46+j*.03)],j%2?0x695748:0x554233);
        b([0,y,.46+j*.03],[s*w,y+.067,.249],.016,gold,.015,5);
      }
      for(let j=0;j<3;j++){
        const x=s*(.39+.115*j);
        b([x,2.32-.04*j,0],[x+s*.08,2.57-.093*j,-.03],.078,bone,.004,6);
        b([x,2.14,.217],[x,2.14,.288],.04,gold,.023,6);
      }
      b([s*.074,2.53,.365],[s*.122,2.534,.367],.014,0xffb534,.012,5);
      b([s*.045,2.45,.463],[s*.081,2.451,.465],.016,ink,.011,5);
      for(let j=0;j<4;j++)b([s*.59,1.44+.045*j,.53],[s*.488,1.44+.045*j,.574],.027,hide,.023,5);
      for(let i=0;i<5;i++)b([s*.22,.89+.095*i,.212],[s*.22,.89+.095*i,.24],.021,gold,.018,5);
    }
    b([0,2.653,.108],[0,2.69,.11],.289,gold,.274,12);
    b([0,2.665,.397],[0,2.86,.204],.044,gold,.036,6);
    b([0,1.36,.512],[0,1.36,.551],.077,red,.064,7);
    for(let i=0;i<9;i++) b([.56,1.69+i*.11,.53],[.56,1.735+i*.11,.53],.058,leather,.058,6);
  }
  for (let a = -2; a <= 2; a++) {
    b([a * 0.126, 1.36, 0.38], [a * 0.174, 0.67 + abs(a) * 0.11, 0.456], 0.094, a % 2 ? 0x82201c : red, 0.081, 5);
  }
  b([0, 1.36, 0.358], [0, 1.36, 0.51], 0.148, gold, 0.132, 8);
  b([0.56, 0, 0.53], [0.56, 3.51, 0.53], 0.046, wood);
  b([0.56, 3.16, 0.53], [0.56, 3.43, 0.53], 0.084, gold);
  b([0.56, 3.43, 0.53], [0.56, 3.99, 0.53], 0.126, 0xb1a492, 0.005);
  face(
    [
      [0.56, 3.28],
      [0.94, 3.07],
      [1.06, 3.39],
      [1.04, 3.73],
      [0.56, 3.47],
    ].map(([u, v]) => p(u, v, 0.53)),
    0xc5bdb2,
  );
}
for (const [x, z, k, rot, fine] of guards) orc(x, z, k, rot, fine, z < -41.6 ? H : 0);
for (const s of S) {
  for (const z of [-15, -28]) {
    box(8.37 * s, 0.62, z, 2.51, 0.13, 2.6, wood); // ngang hông lính
    for (const u of S) for (const t of S) box(8.37 * s + u, 0.29, z + 1.07 * t, 0.16, 0.6, 0.16, log);
    for (let i = 0; i < 5; i++) {
      let x = 8.37 * s + R() * 1.76 - 0.88;
      drum(x, 0.68, z + R() - 0.5, 0.1, 0.17, iron, 7, 0.12);
    }
    medallion(s * 7.76, 0.58, z + 1.52, 0.57);
    for (let i = -2; i <= 2; i++) {
      const x = s * 10 + i * 0.31;
      beam([x, 0.03, z], [x + i * 0.107, 3.4, z], 0.043, wood);
      beam([x + i * 0.107, 3.37, z], [x + i * 0.14, 3.98, z], 0.109, 0xc5b79e, 5, 0.005);
    }
  }
}
for (const s of S) {
  // Iron bosses and lintels, irregular rock spires surrounding the banner
  for (let i = 0; i < 9; i++) {
    let x = s * (3.2 + i * 0.96),
      z = -48.88 + 0.62 * R();
    let h = 6 + R() * 9;
    beam([x, H, z], [x + 0.28 * s, H + h, z], 1.37, pick(stone), 7, 0.64);
    beam([x + 0.28 * s, H + h, z], [x + 0.12 * s, H + h + 2.4, z], 0.64, pick(stone), 7, 0.04);
  }
  for (let j = 0; j < 9; j++) {
    const z = -16 - j * 3;
    box(11.19 * s, 5.66, z, 0.14, 0.44, 0.44, iron);
    beam([11.1 * s, 5.65, z], [10.97 * s, 5.65, z], 0.087, gold);
  }
}
// Repoussé bronze and ironwork. Flat inlays use faces rather than separate meshes.
function rim(x,y,z,r,w,c,n=24){
  const at=(i,k)=>[x+cos(tau*i/n)*k,y+sin(tau*i/n)*k,z];
  for(let i=0;i<n;i++) face([at(i,r),at(i+1,r),at(i+1,r-w),at(i,r-w)],c,i%2?.89:1);
}
function boss(x,y,z,r,c=gold){
  beam([x,y,z],[x,y,z+r*.68],r,c,6,r*.48);
}
function buckler(x,y,z,k){
  const pin=(u,v,d)=>[x+u*k,y+v*k,z+d*k];
  beam(pin(0,0,-.16),pin(0,0,0),.99*k,log,20);
  rim(x,y,z+.012*k,1*k,.117*k,iron);
  rim(x,y,z+.016*k,.89*k,.039*k,bright);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    boss(...pin(.946*cos(a),.946*sin(a),.03),.044*k);
    if(i%3===0){
      const point=(r,d)=>pin(r*cos(a+d),r*sin(a+d),.022);
      face([point(.25,0),point(.52,-.23),point(.82,0),point(.52,.23)],red);
    }
  }
  rim(x,y,z+.05*k,.37*k,.06*k,gold);
  boss(...pin(0,0,.04),.305*k,iron);
  boss(...pin(0,0,.23),.115*k,bright);
}
for(const s of S){
  // Twin wolf standards and a hammered rim beneath the carved tusks.
  const x=s*4.8;
  rim(x,H+1,-42.587,.705,.071,bright);
  for(let j=0;j<14;j++){
    const a=tau*j/14;
    boss(x+.659*cos(a),H+1+.659*sin(a),-42.56,.036,iron);
  }
  for(let i=-4;i<=4;i++){
    const a=i*.31;
    beam([x+1.38*sin(a),H+.44,-44+1.38*cos(a)],[x+1.38*sin(a),H+1.61,-44+1.38*cos(a)],.046,iron,5);
  }
  // Narrow side panels and overlapping scales on the backrest.
  for(let j=0;j<6;j++){
    const y=H+2.43+j*.48;
    const u=s*1.236;
    face([[u-.17,y,-46.053],[u,y-.3,-46.05],[u+.17,y,-46.053],[u+.15,y+.17,-46.05],[u-.15,y+.17,-46.05]],j%2?gold:wood);
    boss(u,y,-46.035,.058,bright);
  }
  for(const t of [1.08,1.41]) box(s*t,H+3.95,-46.04,.054,3.02,.09,gold);
  for(let j=0;j<7;j++){
    const p=j/7;
    boss(1.59*s*(1-p),H+5.39+1.29*p,-45.82,.069,bright);
  }
  // Hammered iron arm plates and gilded tips.
  box(s*1.59,H+2.26,-43.777,.62,.93,.065,iron);
  rim(s*1.59,H+2.27,-43.645,.29,.041,bright,16);
  for(const d of [-1,1])for(const e of [-1,1])
    boss(s*1.59+d*.227,H+2.27+.35*e,-43.712,.045);
  for(let j=0;j<8;j++)boss(s*1.59,H+1.21+j*.064,-43.77,.039,bright);
  drum(s*1.59,H+3.26,-43.97,.26,.103,gold);
  for(let j=0;j<3;j++){
    const y=H+.18+j*.36,z=-43.102-j*.325;
    box(0,y+.11,z,5.45-.44*j,.055,.05,gold);
    for(let i=0;i<6;i++)boss(s*(1.04+i*(.29-j*.042)),y-.023,z+.016,.042);
  }
  // Foreground shield racks, iron ferrules and helmets.
  for(const d of [13,20.8,28.9]){
    buckler(s*(d===13?8.12:8.86),.736,-d,.74);
    for(const t of [-1,1]){
      beam([s*8.61+t*.24,.08,-d-.36],[s*8.61+t*.44,2.83,-d-.4],.052,wood,6);
      beam([s*8.61+t*.44,2.83,-d-.4],[s*8.61+t*.46,3.38,-d-.4],.128,0xdad4c2,5,.005);
    }
  }
  for(const d of [10,18,26,34]){
    const x=9.6*s;
    rim(x,5.55,-d+1.31,.81,.078,gold,20);
    for(let j=0;j<8;j++)boss(x+.768*sin(j*PI/4),5.55+.768*cos(j*PI/4),-d+1.33,.046,bright);
    for(const y of [2.25,4.44,6.65]){
      drum(x,y,-d,1.335,.107,iron,12);
      drum(x,y+.11,-d,1.342,.033,gold,12);
    }
  }
  for(const z of [-12,-20,-28,-36]){
    for(let i=0;i<5;i++){
      const a=z+i*.48;
      face([[s*11.15,7.05,a],[s*11.15,6.5,a+.24],[s*11.15,7.05,a+.48]],gold);
    }
  }
}
rim(0,H+4.54,-45.802,.61,.062,bright);
boss(0,H+4.54,-45.74,.117,0x9b1013);
for(let j=-3;j<=3;j++){
  const y=H+6.61-abs(j)*.3,x=j*.368;
  drum(x,y-.12,-46.1,.143,.72-abs(j)*.095,iron,6,.01);
  drum(x,y,-46.1,.15,.083,gold);
}
// Individual tufts draped over the steps.
for(let i=0;i<156;i++){
  const x=(R()-.5)*1.73,y=H+1.14-R()*.65,z=-43.082+.072*cos(x*23);
  face([[x-.067,y,z],[x+.062,y+.03,z],[x+.098*sin(i),y-.2-.24*R(),z+.09]],pick([0xf5e7cc,0xd2bfa1,0xffedd9,0xa38672]));
}

const geo = g.geometry();
console.log('baking', geo.index.count / 3);
shade(geo, [], 8);
await writeKeep(geo, em.geometry(), 'public/models/orc-throne.glb', 'orcThrone');
