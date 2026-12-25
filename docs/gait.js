// AI Motion Studio — dáng đi / chạy tự nhiên (RC21.134).
//
// Phần "công thức dáng đi" (từ `ease` tới `steadyPose`) được viết lại bằng JavaScript từ gait-motion-lab
// (https://github.com/na-bey/gait-motion-lab, engine/motion.py, running.py, arms.py, steady.py, geometry.py), giấy phép MIT:
//
//   Copyright (c) 2026 Gait Motion contributors
//   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
//   documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
//   rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
//   persons to whom the Software is furnished to do so, subject to the following conditions:
//   The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
//   Software.
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
//   WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
//   COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
//   OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
//
// Phần từ `planGait` trở xuống (bắt đầu, dừng, chỗ đặt chân, ghép vào xương của app) là của app này.
// Đơn vị bên trong: cm, độ, giây. +X = bên trái nhân vật, +Y = lên, +Z = phía trước (giống xương của app).

const PI = Math.PI, TAU = 2 * PI, RAD = PI / 180;
const { sin, cos, sqrt, abs, min, max, atan2, acos, asin, hypot } = Math;
const deg = v => v / RAD, clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, mod = (a, b) => ((a % b) + b) % b;

// ------------------------------------------------------------------ toán chung
export const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const mix = (a, b, w) => a + (b - a) * w;
const softmax = (a, b, r = .32) => max(a, b) + max(r - abs(a - b), 0) ** 2 / (4 * r);
const softmin = (a, b, r) => -softmax(-a, -b, r);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const matvec = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const transpose = m => [0, 1, 2].map(i => [m[0][i], m[1][i], m[2][i]]);
const mul = (m, n) => m.map(r => [0, 1, 2].map(j => r[0] * n[0][j] + r[1] * n[1][j] + r[2] * n[2][j]));
// Ma trận xoay Rz·Ry·Rx (độ).
export function rotation(x = 0, y = 0, z = 0) {
  const a = cos(x * RAD), b = sin(x * RAD), c = cos(y * RAD), d = sin(y * RAD), e = cos(z * RAD), f = sin(z * RAD);
  return [[e * c, e * d * b - f * a, e * d * a + f * b], [f * c, f * d * b + e * a, f * d * a - e * b], [-d, c * b, c * a]];
}
const pitchOf = m => deg(atan2(m[2][1], m[2][2]));
// Đường cong bậc ba qua các mốc, tuần hoàn, phẳng ở chỗ đổi chiều.
function sample(rows, t) {
  t = mod(t, 1);
  let i = 0; while (rows[i + 1][0] < t) i++;
  const a = rows[i], b = rows[i + 1], h = b[0] - a[0], s = (t - a[0]) / h, L = rows.length;
  const tangent = j => {
    j %= L - 1;
    const p = j ? rows[j - 1] : rows[L - 2], q = rows[j], r = rows[j + 1];
    const u = (q[1] - p[1]) / (q[0] - p[0] + (j === 0 ? 1 : 0)), v = (r[1] - q[1]) / (r[0] - q[0]);
    return u * v > 0 ? 2 * u * v / (u + v) : 0;
  };
  return mix(a[1], b[1], s * s * (3 - 2 * s)) + h * s * (1 - s) * ((1 - s) * tangent(i) - s * tangent(i + 1));
}
// Như trên nhưng không lặp: phẳng ở hai đầu.
function arc(rows, x) {
  return sample([[0, rows[0][1]], ...rows.map(([t, y]) => [.1 + .8 * t, y]), [.96, rows.at(-1)[1]], [1, rows[0][1]]], .1 + .8 * clamp01(x));
}

// ------------------------------------------------------------------ thông số dáng
export const WALK = Object.freeze({
  age: 0, height: 168, leg: 81, hip: 17.6, shoulders: 34, upper: .515, n: 64, step: 65, width: 10, double: .102,
  time_bias: 0, length_bias: 0, toeout: 5, foot_bias: 0, landing: 15, push: 48, flex: 61, lift: 1.75, sweep: 1.2, load: 16, bend: 5,
  yaw: 5.2, roll: 3, tilt: 3, sway: 2.8, offset: 0, lean: 4, curve: 2, twist: 5, side: 1.1, lag: .035, gaze: 1,
  arm: 16, arm_bias: 0, elbow: 21, spread: 9,
});
export const SIDES = [[1, 'L'], [-1, 'R']];
const pace = w => 1.2 * w.step / w.n; // m/s
// foot = kích thước bàn chân thật của xương (cm); bỏ trống thì lấy theo chiều cao như bản gốc.
export function size(w) {
  const f = w.height / 168;
  return { a: w.leg * .102, heel: 5.6 * f, ball: 13.2 * f, tip: 6.8 * f, ...w.foot, l1: w.leg * w.upper, l2: w.leg * (1 - w.upper) };
}
// Dáng chạy dựng từ dáng đi. i = 1 (thong thả), 2 (vừa), 3 (nhanh).
export function runner(w, i = 2) {
  const j = i - 1, bias = min(1, max(-1, (w.step / w.leg - .74) * 4)), round = x => { const f = Math.floor(x), d = x - f; return d > .5 || d === .5 && f % 2 ? f + 1 : f; };
  let n = [48, 43, 40][j] + round((w.n - 64) * .14 + (w.height - 168) * .058); n = 2 * round(n / 2);
  const end = [.40, .354, .307][j] - .011 * bias, span = w.leg * ([.796, .857, .888][j] + .02 * bias);
  return {
    ...w, n, double: end - .5, step: span / (2 * end), time_bias: 0, length_bias: 0, toeout: .72 * w.toeout, foot_bias: .6 * w.foot_bias,
    width: max(w.height * .04, w.width * .75), arm: [23, 31, 39][j] + .31 * (w.arm - 16), elbow: [68, 79, 85][j] + .18 * (w.elbow - 20),
    lean: [6, 10, 14][j] + (w.lean - 4) * .46, tilt: 5 + .49 * w.tilt, spread: 8 + .21 * w.spread, curve: w.curve * .7, gaze: w.gaze * .48 + 1,
    landing: max(1, w.landing * .68 - 3.6 * j), flex: [85, 102, 117][j] + .38 * (w.flex - 60), sway: .62 * w.sway, roll: w.roll * .82,
    twist: w.twist * .65 + 2.2 + 1.4 * j, yaw: w.yaw * .7 + 1.6 + 1.2 * j, push: 47 + 3 * j,
  };
}
const isRun = w => w.double < 0;

// ------------------------------------------------------------------ bàn chân
// Lăn từ gót sang mũi: cổ chân dời bao nhiêu (shift), cao bao nhiêu (depth) để chỗ tì vẫn nằm yên trên sàn; toe = độ nghiêng ngón chân.
function sole(w, pitch, free) {
  const d = size(w), p = pitch * RAD, pivot = p >= 0 ? d.ball : -d.heel;
  let shift = pivot * (1 - cos(p)) + d.a * sin(p);
  const toe = pitch < 0 ? pitch : mix(isRun(w) ? 35 * ease((pitch - 14) / 67) : 27 * ease((pitch - 20) / 50), pitch, ease(free / .43));
  if (pitch > 0) shift += d.tip * (1 - cos(toe * RAD));
  return { shift, depth: d.a * cos(p) + pivot * sin(p) + d.tip * max(0, sin(toe * RAD)), toe };
}
// Pha của một chân: u = 0 lúc chạm đất, u = end lúc nhấc.
export function timing(w, t, s) {
  const right = .5 + w.time_bias, length = s > 0 ? right : 1 - right;
  return { u: mod(t - (s > 0 ? 0 : right), 1), length, end: length + w.double };
}
const recovery = w => ({ small: 1 - ease((w.leg - 66) / 12), short: ease((58 - w.flex) / 10) });
const quick = w => ease((w.step / w.leg - .77) / .27) * ease((pace(w) / sqrt(w.height / 175) - 1.08) / .45);
const young = w => w.age > 0 && w.age <= 13;
// u bắt đầu phẳng bàn chân và u bắt đầu nhấc gót.
function flatPhase(w, length) {
  if (isRun(w)) { const end = length + w.double, sprint = ease((pace(w) - 4.6) / .92); return { flat: .165 * end, roll: (.50 - .135 * sprint) * end }; }
  const slow = ease((1.04 - pace(w) / sqrt(w.height / 175)) / .32);
  return { flat: .092 - .020 * slow, roll: (.50 + .113 * slow) * length };
}
// Độ nghiêng bàn chân khi đi (dương = nhón gót, âm = hếch mũi).
function walkPitch(w, u, length, end) {
  const f = max(0, (u - end) / (1 - end)), reach = ease((w.step / w.leg - .67) / .21), slow = ease((1.04 - pace(w) / sqrt(w.height / 175)) / .32);
  const { flat, roll } = flatPhase(w, length), land = w.landing + 4.25 * reach;
  let pitch;
  if (u < flat) pitch = -land * (1 - u / flat) ** 1.83;
  else if (u < roll) pitch = 0;
  else {
    const m = length - roll, dur = 1 - roll, at = i => (m + w.double + i * (1 - end)) / dur;
    pitch = arc([[0, 0], [.30 * m / dur, .014 * w.push], [.63 * m / dur, .033 * w.push], [.83 * m / dur, .098 * w.push],
      [m / dur, (.278 - .08 * slow + .060 * reach) * w.push], [(m + .57 * w.double) / dur, (.78 - .15 * slow + .017 * reach) * w.push],
      [at(0), 1.22 * w.push], [at(.112), w.push * 1.315], [at(.265), w.push * 1.04], [at(.41), .56 * w.push], [at(.55), .21 * w.push],
      [at(.71), -.53 * w.landing], [at(.92), -1.17 * land], [1, -land]], (u - roll) / dur);
  }
  const { small, short } = recovery(w);
  pitch += (1.5 * small + 6 * short) * ease((u - .47) / .12) * ease((1 - u) / .24);
  if (f) {
    pitch += (4 * small + 6 * short) * ease(f / .092) * ease((.64 - f) / .40);
    pitch -= 6.75 * small * ease(f / .13) * ease((.48 - f) / .22);
  }
  if (small && u > roll) pitch = mix(pitch, ease((u - .38) / .264) * ease((.885 - u) / .246) * (w.push + 10), .32 * small * ease((1 - u) / .17));
  if (young(w)) pitch *= 1 - (.14 + .28 * quick(w)) * ease((u - .30) / .105) * ease((.565 - u) / .083);
  return pitch;
}
const sprintOf = w => ease((pace(w) - 4.6) / .92), longOf = end => ease((end - .268) / .021);
function runPitch(w, u, end) {
  const sprint = sprintOf(w), youth = young(w) ? ease((14 - w.age) / 2) * (1 - ease((pace(w) - 3.12) / 1.33)) : 0, race = young(w) ? sprint : 0, long = longOf(end);
  let landing = w.landing + 8.55 - 5.2 * ease((w.flex - 80) / 27) + 5.35 * youth;
  landing -= race * max(0, landing + 7) * .82;
  const at = i => end + i * (1 - end);
  const pitch = arc([[0, -landing], [.165 * end, 0], [(.50 - .135 * sprint) * end, 0], [(.63 - .135 * sprint) * end, 4 + 4 * sprint],
    [(.81 - .045 * sprint) * end, 26 + 3 * sprint], [.915 * end, 44], [end, w.push + 7 + .65 * youth + (6 + 6 * long) * race],
    [at(.139), w.push + 24], [at(.30), w.push + 13], [at(.50), 30], [at(.72), 4], [at(.92), -landing - 3], [1, -landing]], u);
  return pitch - race * (.5 + 1.9 * long) * ease((u / end - .32) / .39) * ease((1 - u / end) / .24);
}
// Chân chạm đất cách hông bao xa về phía trước (cm).
const walkReach = w => (.435 + .016 * ease((w.step / w.leg - .67) / .21) + min(.034, max(-.012, .126 * (w.step / w.leg - .63) + .00115 * (w.lean - 4)))) * w.step;
function runReach(w, end) {
  const race = young(w) ? sprintOf(w) : 0;
  return 2 * w.step * (.327 + race * (.012 + .010 * longOf(end)) + .042 * ease((pace(w) - 3.25) / .53) + .010 * sprintOf(w)) * end;
}
// Tiến độ đưa chân tới (0 → 1) và phần cộng thêm (nhân với một bước, cm).
const WALK_CARRY = [[0, 0], [.12, .043], [.28, .228], [.49, .535], [.69, .805], [.85, .951], [1, 1]];
const walkCarry = f => arc(WALK_CARRY, f);
const runCarry = (w, f) => arc([[0, 0], [.12, .014 + .039 * sprintOf(w)], [.28, .115 - .010 * sprintOf(w)], [.48, .457], [.70, .793], [.88, .955], [1, 1]], f);
function carryExtra(w, f) {
  if (isRun(w)) return w.step * (.063 + .0013 * (w.flex - 85)) * ease(f / .284) * ease((.62 - f) / .30);
  const { small, short } = recovery(w);
  return (young(w) ? w.step * (.034 + .038 * quick(w)) * ease(f / .17) * ease((.41 - f) / .21) : 0) +
    .015 * w.step * quick(w) * ease(f / .25) * ease((.80 - f) / .42) + w.step * (.05 * small + .044 * short) * ease(f / .24) * ease((.62 - f) / .32);
}
function steadyFoot(w, t, s) {
  const { u, length, end } = timing(w, t, s), f = max(0, (u - end) / (1 - end)), run = isRun(w);
  const pitch = run ? runPitch(w, u, end) : walkPitch(w, u, length, end), { shift, depth, toe } = sole(w, pitch, f), yaw = s * w.toeout + w.foot_bias, az = yaw * RAD;
  let z;
  if (run) z = runReach(w, end) + 2 * w.step * (runCarry(w, f) - u);
  else z = walkReach(w) - .5 * s * (w.length_bias - 2 * w.step * w.time_bias) - 2 * w.step * u + 2 * w.step * walkCarry(f);
  z += carryExtra(w, f);
  const x = s * (w.width * .5 + w.sweep * sin(PI * f) ** 2);
  return { s, u, length, end, free: f, pitch, yaw, toe, ankle: [x + shift * sin(az), depth, z + shift * cos(az)] };
}

// ------------------------------------------------------------------ hông + hai chân
// Độ cao hông để gối gập đúng `angle` độ khi cổ chân ở leg.ankle.
function heightAt(w, leg, angle) {
  const d = size(w), v = sub(leg.ankle, leg.hip), q = d.l1 ** 2 + d.l2 ** 2 + 2 * d.l1 * d.l2 * cos(angle * RAD) - v[0] ** 2 - v[2] ** 2;
  return q > 0 ? v[1] + sqrt(q) : NaN;
}
export function pelvicFrame(w, t) {
  const a = t * TAU, run = isRun(w);
  let yaw = run ? -w.yaw * (.96 * cos(a + .52) + .31 * cos(3 * a + .91)) : -w.yaw * .99 * cos(a + .17);
  if (!run) yaw -= 2.9 * quick(w) * cos(a + .21);
  const roll = run ? (1.85 * cos(a + .06) + .67 * sin(3 * a - .32)) * w.roll / 2.46 : (2.46 * sin(a + .43) + .55 * sin(3 * a - .64) + .04 * sin(5 * a - .61)) * w.roll / 3;
  const tilt = w.tilt + (run ? 3.7 * cos(2 * a + 1.48) + 1.26 * cos(4 * a - .39) : 1.29 * cos(2 * a + .15) + .35 * cos(4 * a + .04));
  return { base: [w.offset + w.sway * (run ? .76 : .68) * (sin(a - .20) + .019 * sin(3 * a - .4)), 0, -.43 * cos(2 * a - .56)], angles: [yaw, roll, tilt] };
}
const hipsMatrix = ([yaw, roll, tilt]) => rotation(tilt, yaw, roll);
const hipPoint = (w, base, R, s) => add(base, matvec(R, [s * w.hip / 2, 0, 0]));
// Gối cần gập bao nhiêu trong lúc đưa chân (f = 0 → 1). gain = 1 là bước đủ dài.
function swingReserve(w, f, ic, gain = 1) {
  if (isRun(w)) {
    let r = arc([[0, 15], [.12, 30], [.33, .64 * w.flex], [.50, .88 * w.flex], [.66, .78 * w.flex], [.83, 40], [.927, 14], [1, 19]], f);
    if (young(w)) r += max(0, 155 - w.flex) * .93 * ease((pace(w) - 4.55) / 1.04) * ease(f / .48) * ease((.90 - f) / .38);
    return r * gain;
  }
  const { small, short } = recovery(w), k = w.flex + small * 6.65 + short * 6.55 - 3.2 * quick(w), early = max(short, small);
  const phase = f + (.021 + .027 * quick(w)) * max(small, quick(w)) * ease(f / .18) * ease((1 - f) / .55);
  // RC21.135 · nhấc gối cao / thấp hơn tự nhiên: cộng dần thành một nhịp êm, không co giật ngay lúc rời đất
  const lift = w.kneeMore ? w.kneeMore * ease(f / .42) * ease((1 - f) / .5) : 0;
  return lift + gain * arc([[0, 31], [.095, k * (.81 + .088 * early)], [.26 - .044 * early, k], [.40, k * (.90 - .063 * early)], [.62, k * .55], [.86, 10], [.96, 5], [1, ic]], phase);
}
// Bước thật (có l.k) có lúc hông cao / thấp hơn dáng đều: phần nhấc theo gối tắt dần ở hai đầu để bàn chân rời và chạm sàn đúng độ cao 0.
const liftEnds = (l, lift, floor) => l.k ? mix(floor, lift, ease(l.free / .1) * ease((1 - l.free) / .22)) : lift;
// Nhấc bàn chân: vừa đủ cho gối gập như trên, vừa không quẹt sàn.
function walkLift(w, l, y, gain = 1) {
  const f = l.free, want = y - heightAt(w, l, swingReserve(w, f, l.ic, gain));
  const floor = (1.55 + (w.lift - 1.55) * ease((f - .24) / .22) * ease((.77 - f) / .23)) * arc([[0, 0], [.2, 1.28], [.48, 1], [.63, 1.03], [.82, .56], [1, 0]], f);
  // bước thật: nửa sau lúc đưa chân bàn chân cao thêm một chút, để nội suy giữa hai key vẫn không quẹt sàn
  const more = l.k ? 2.6 * ease((f - .3) / .25) * ease((1 - f) / .22) : 0;
  l.ankle = add(l.ankle, [0, liftEnds(l, softmax(floor, Number.isFinite(want) ? want : floor, .45 * ease(f * 10) * ease((1 - f) * 10) + .00001), floor) + more, 0]);
}
function runLift(w, l, y, gain = 1) {
  const f = l.free, floor = w.leg * .050 * ease(f / .10) * ease((1 - f) / .13), want = y - heightAt(w, l, swingReserve(w, f, 0, gain));
  l.ankle = add(l.ankle, [0, liftEnds(l, softmax(floor, Number.isFinite(want) ? want : floor, .78), floor), 0]);
  l.hip = add(l.hip, [0, y, 0]);
  // mũi chân buông theo cẳng chân nhưng không chạm sàn
  const want2 = pitchOf(inverse(w, l)[1]) + arc([[0, 6], [.33, 9], [.7, 1], [1, 0]], f);
  l.pitch = mix(l.pitch, want2, ease(f / .19) * ease((1 - f) / .26));
  const { depth, toe } = sole(w, l.pitch, f); l.toe = toe;
  l.ankle = [l.ankle[0], max(depth + floor, l.ankle[1]), l.ankle[2]];
}
function strikeHeight(w, s, knee) {
  const at = s > 0 ? 0 : .5 + w.time_bias, leg = steadyFoot(w, at, s), { base, angles } = pelvicFrame(w, at);
  leg.hip = hipPoint(w, base, hipsMatrix(angles), s); return heightAt(w, leg, knee);
}
function walkPlan(w, t) {
  const { base, angles } = pelvicFrame(w, t), R = hipsMatrix(angles), legs = SIDES.map(([s]) => steadyFoot(w, t, s));
  for (const l of legs) {
    l.hip = hipPoint(w, base, R, l.s); l.ic = min(10, w.bend + 1);
    l.goal = heightAt(w, l, arc([[0, l.ic], [.23, w.load], [.32, .96 * w.load], [.56, w.bend + 2], [.705, w.bend], [.85, w.bend + 2], [1, w.bend + 8]], min(1, l.u / l.length)));
  }
  const lead = legs[0].u <= legs[1].u ? legs[0] : legs[1];
  let y = lead.goal;
  if (lead.u > .815 * lead.length) { const c = lead.length - lead.u; y = mix(y, strikeHeight(w, -lead.s, lead.ic) + 7 * c, ease(1 - c / (.185 * lead.length))); }
  if (lead.u < .042) y = mix(min(y, strikeHeight(w, lead.s, lead.ic) - 7 * lead.u), y, ease(lead.u / .042));
  for (const l of legs) if (l.u > l.length * .82 && l.free < .17) {
    const ramp = ease((l.u / l.length - .82) / .13) * (1 - ease(l.free / .17)), cap = heightAt(w, l, 4 + 9 * ease((l.u / l.length - .87) / .21) + 13 * ease((l.u - l.length) / w.double));
    y = mix(y, -softmax(-y, -cap, .4), ramp);
  }
  y = min(y, ...legs.filter(l => !l.free).map(l => heightAt(w, l, 4)));
  for (const l of legs) { if (l.free) walkLift(w, l, y); l.hip = add(l.hip, [0, y, 0]); }
  return { root: add(base, [0, y, 0]), angles, legs };
}
// Độ cao hông khi chạy: nhún lúc tì chân, bay theo trọng lực lúc hai chân rời đất.
function runHeight(w, t) {
  const T = w.n / 60, tc = T * (.5 + w.double), air = -w.double * T, dt = mod(t, .5) * T, g = 980.665, y = strikeHeight(w, 1, 18.2);
  return y + .67 * g * (dt <= tc ? -air * dt / 2 - dt * dt / 2 + T / 4 * (dt - tc / PI * sin(PI * dt / tc)) : .5 * (dt - tc) * (T * .5 - dt));
}
function runPlan(w, t) {
  const { base, angles } = pelvicFrame(w, t), R = hipsMatrix(angles), legs = SIDES.map(([s]) => steadyFoot(w, t, s)), y = runHeight(w, t);
  for (const l of legs) { l.hip = hipPoint(w, base, R, l.s); if (l.free) runLift(w, l, y); else l.hip = add(l.hip, [0, y, 0]); }
  return { root: add(base, [0, y, 0]), angles, legs };
}
// Hai đoạn chân từ hông tới cổ chân: [đùi, cẳng chân] theo thế giới; gối chỉ gập quanh một trục.
function inverse(w, l) {
  const d = size(w), free = l.yaw * .62 - l.s * 1.7 * sin(l.u * TAU - .46), turn = w.square ? mix(free, l.hipYaw || 0, w.square) : free, v = matvec(rotation(0, -turn), sub(l.ankle, l.hip));
  const h = hypot(v[0], v[1]), D = min(hypot(h, v[2]), w.leg), axis = mul(rotation(0, turn), rotation(0, 0, deg(atan2(v[0], -v[1]))));
  const ang = (j, k) => deg(acos(max(-1, min(1, (j * j + D * D - k * k) / (2 * j * D))))), line = -deg(atan2(v[2], h));
  return [mul(axis, rotation(line - ang(d.l1, d.l2))), mul(axis, rotation(line + ang(d.l2, d.l1)))];
}

// ------------------------------------------------------------------ thân trên
const SPINE = ['L5', 'L4', 'L3', 'L2', 'L1', 'lower_chest', 'mid_chest', 'chest'], SHARE = [.09, .16, .235, .31, .39, .55, .775, 1];
const HEAD_WEIGHTS = [0, .53, .82, .96, 1, .97, .84, .47, .14, .05, 0];
// Giữ đầu ít lắc ngang: nghiêng cột sống một chút, chia đều các đốt.
function steadyHead(w, t, world) {
  const names = ['hips', ...SPINE, 'neck', 'head'], body = (w.height - w.leg - size(w).a) / 79, a = TAU * t;
  const offsets = [10, 4, 4, 4, 4, 5, 8, 8, 7, 6, 19 * .5].map(h => [0, h * body, 0]);
  const goal = isRun(w) ? -.134 * w.sway * sin(a - .21) + .032 * w.sway * cos(a - .27) : (-.173 * w.sway - .019 * w.side) * sin(a - .17) + .064 * w.sway * cos(a - .27);
  const terms = names.map((n, i) => [...matvec(world[n], offsets[i]).slice(0, 2), HEAD_WEIGHTS[i]]);
  let r = 0;
  for (let i = 0; i < 3; i++) {
    let dx = 0, dy = 0; for (const [u, v, f] of terms) { const c = cos(r * f), s = sin(r * f); dx += u * c - v * s; dy += f * (u * s + v * c); }
    if (dy < 1e-4) break; r = min(7 * RAD, max(-7 * RAD, r + (dx - goal) / dy));
  }
  names.forEach((n, i) => { if (HEAD_WEIGHTS[i]) world[n] = mul(rotation(0, 0, deg(r) * HEAD_WEIGHTS[i]), world[n]); });
}
export function upperBody(w, t, angles) {
  const a = t * TAU, run = isRun(w), [yaw, roll, tilt] = angles, chest = w.twist * cos(a - TAU * w.lag), lean = w.lean + (run ? -3.25 * cos(2 * a + .88) : .65 * cos(2 * a - .92)), side = -w.side * sin(a - .22) + (w.bank || 0);
  const world = { hips: hipsMatrix(angles) };
  SPINE.forEach((n, i) => { const b = SHARE[i], arch = sin(PI * b); world[n] = rotation(mix(tilt, lean, b) - w.curve * arch, mix(yaw, chest, b) + .85 * arch * sin(a - .3), mix(roll, side, b) + .6 * arch * sin(a - .5)); });
  world.neck = rotation(.6 * lean + .55 * w.gaze + .84 * w.curve, .6 * chest, .4 * side);
  world.head = rotation(w.gaze + .68 * sin(2 * a - .56), .21 * chest, .3 * side);
  for (const [s, k] of SIDES) {
    const b = TAU * timing(w, t, s).u, amp = w.arm + s * w.arm_bias;
    let arm = 4 + .08 * w.elbow + amp * cos(b - .22) + .066 * amp * sin(2 * b - .65), elbow = w.elbow - min(.43 * w.elbow, .59 * amp) * cos(b - .55) - 1.1 * sin(2 * b - .6);
    // khuỷu gần thẳng (< 40°) thì nhịp gập theo tay cũng nhỏ lại, không gập ngược
    if (run) { const k = min(1, w.elbow / 40); arm = 19 + amp * cos(b + .14) + 2.4 * sin(2 * b - .25); elbow = w.elbow - k * (14 * cos(b - .16) + 4 * sin(2 * b)); }
    const { armShift = 0, wide = 0, cross = 0 } = w; arm += armShift; // RC21.135
    const sweep = cos(b - .11), elevate = .85 + .07 * amp * sin(b + .48), gain = min(1.25, amp / 22);
    world['clavicle.' + k] = rotation(lean, chest + .145 * w.arm * cos(a - .16), side + s * elevate);
    world['scapula.' + k] = rotation(lean + 2 * sin(b), chest + .265 * w.arm * cos(a - .30), side + s * (elevate - .13 * amp * sweep));
    world['upper_arm.' + k] = rotation(arm, chest * .63, s * (w.spread + wide - 1.4 * cos(2 * b)));
    const fore = mul(rotation(arm - elbow, chest * .52 - s * ((run ? 11 : 3) + cross), s * (w.spread * .5 + wide * .85 + 1.6 * cos(b))), rotation(0, s * gain * (5 + 5.2 * sin(b - .22))));
    world['forearm.' + k] = fore;
    world['hand.' + k] = mul(fore, rotation(3 + gain * 4.1 * sin(b - .48), s * (3 + 2 * cos(b - .57)), s * (2 + gain * 2.5 * sin(b - .34))));
  }
  steadyHead(w, t, world);
  return world;
}
// Một tư thế của chu kỳ đều (đi tại chỗ): vị trí hông (cm) + hướng thế giới của từng đoạn. Khớp bản Python tới sai số làm tròn.
export function steadyPose(w, t) {
  t = mod(t, 1);
  const { root, angles, legs } = isRun(w) ? runPlan(w, t) : walkPlan(w, t), world = upperBody(w, t, angles);
  legs.forEach((l, i) => { const k = SIDES[i][1]; [world['thigh.' + k], world['shin.' + k]] = inverse(w, l); world['foot.' + k] = rotation(l.pitch, l.yaw); world['toe.' + k] = rotation(l.toe, l.yaw); });
  return { root, world, legs };
}

// ================================================================== phần của app: bước thật, có bắt đầu và dừng
// Xương của app (cm, tỷ lệ 1): chiều dài đùi / cẳng, nửa bề ngang hai háng, vị trí háng so với khớp hông, độ cao khớp hông, bàn chân.
const STYLE = {
  walk: { width: 10.5, double: .102, lift: 3.1, yaw: 4.6, roll: 2.8, sway: 2.6, lean: 4.5, twist: 7, lag: 0, arm: 19, elbow: 21, spread: 8 },
  step: { walk: 68, run: 105 }, speed: { walk: 125, run: 320 },
  // bước đầu / bước cuối ngắn hơn; chạy thì tăng và giảm tốc trong hai bước
  up: { walk: [.9], run: [.62, .86] }, down: { walk: [.92], run: [.72, .9] },
};
// RC21.135 · Chỉnh sâu dáng di chuyển. Mỗi thông số là số thật (độ, cm cho người cao 1,79 m; nhân vật to nhỏ tự co theo).
// walk / run = giá trị của dáng tự nhiên. Thông số nào không ghi thì giữ đúng công thức gốc.
export const GAIT_CONTROLS = [
  { key: 'armL', group: 'arm', label: 'Tay trái vung', unit: '°', min: 0, max: 60, step: 1, walk: 19, run: 32 },
  { key: 'armR', group: 'arm', label: 'Tay phải vung', unit: '°', min: 0, max: 60, step: 1, walk: 19, run: 32 },
  { key: 'armShift', group: 'arm', label: 'Đánh tay ra trước / sau', unit: '°', min: -50, max: 60, step: 1, walk: 0, run: 0 },
  { key: 'elbow', group: 'arm', label: 'Gập khuỷu', unit: '°', min: 6, max: 115, step: 1, walk: 21, run: 79 },
  { key: 'spread', group: 'arm', label: 'Dang tay khỏi người', unit: '°', min: 0, max: 45, step: 1, walk: 8, run: 10 },
  { key: 'cross', group: 'arm', label: 'Đánh chéo vào trong', unit: '°', min: -20, max: 45, step: 1, walk: 0, run: 0 },
  { key: 'step', group: 'leg', label: 'Độ dài mỗi bước', unit: 'cm', min: 35, max: 90, minRun: 60, maxRun: 145, step: 1, walk: 68, run: 105 },
  { key: 'width', group: 'leg', label: 'Hai chân cách nhau (ngang)', unit: 'cm', min: 0, max: 45, step: .5, walk: 10.5, run: 8 },
  { key: 'knee', group: 'leg', label: 'Nhấc chân cao (gập gối)', unit: '°', min: 61, max: 110, minRun: 96, maxRun: 130, step: 1, walk: 61, run: 96 },
  { key: 'toeout', group: 'leg', label: 'Mũi chân chụm / xoè', unit: '°', min: -15, max: 35, step: 1, walk: 5, run: 4 },
  { key: 'lean', group: 'body', label: 'Ngả sau / chúi trước', unit: '°', min: -12, max: 38, step: 1, walk: 4.5, run: 10 },
  { key: 'crouch', group: 'body', label: 'Khuỵu gối, hạ người', unit: 'cm', min: 0, max: 25, step: 1, walk: 0, run: 0 },
  { key: 'twist', group: 'body', label: 'Vặn vai', unit: '°', min: 0, max: 25, step: 1, walk: 7, run: 8 },
  { key: 'hips', group: 'body', label: 'Lắc hông', unit: '×', min: 0, max: 3, step: .1, walk: 1, run: 1 },
  { key: 'head', group: 'body', label: 'Đầu ngẩng / cúi', unit: '°', min: -30, max: 30, step: 1, walk: 0, run: 0 },
];
export const GAIT_STYLES = {
  natural: { label: 'Tự nhiên', walk: {}, run: {} },
  proud: { label: 'Oai vệ', walk: { armL: 28, armR: 28, spread: 17, elbow: 27, step: 76, width: 18, toeout: 14, lean: -2, twist: 12, head: -4 } },
  march: { label: 'Hành quân', walk: { armL: 44, armR: 44, elbow: 12, spread: 6, step: 74, knee: 96, lean: 1, twist: 4, hips: .4 } },
  sneak: { label: 'Rón rén', walk: { armL: 7, armR: 7, elbow: 82, spread: 18, step: 48, knee: 92, width: 14, lean: 22, crouch: 13, twist: 4, head: -10 } },
  tired: { label: 'Mệt mỏi', walk: { armL: 9, armR: 9, elbow: 9, spread: 6, step: 47, width: 14, lean: 17, crouch: 3, twist: 4, head: 16 } },
  catwalk: { label: 'Người mẫu', walk: { armL: 23, armR: 23, spread: 13, step: 74, width: 1, lean: 0, twist: 10, hips: 2.1 } },
  guard: { label: 'Áp sát, tay thủ', walk: { armL: 5, armR: 5, armShift: -38, elbow: 112, spread: 12, cross: 12, step: 50, width: 26, lean: 11, crouch: 8, twist: 6 }, run: { armL: 8, armR: 8, armShift: -45, elbow: 112, spread: 12, cross: 10, width: 14, lean: 16, crouch: 5 } },
  sprint: { label: 'Nước rút', run: { armL: 50, armR: 50, elbow: 92, step: 132, knee: 118, lean: 17, twist: 11 } },
  jog: { label: 'Chạy bộ nhẹ', run: { armL: 21, armR: 21, step: 80, lean: 6, twist: 6 } },
  low: { label: 'Chạy khom', run: { armL: 22, armR: 22, elbow: 95, lean: 32, crouch: 13, head: -10 } },
  ninja: { label: 'Ninja, tay ra sau', run: { armL: 3, armR: 3, armShift: 45, elbow: 8, spread: 14, lean: 34, crouch: 5, twist: 3, head: -12 } },
};
/** Khoảng kéo của một thông số cho đi bộ / chạy. */
export const gaitRange = (c, kind) => kind === 'run' ? [c.minRun ?? c.min, c.maxRun ?? c.max] : [c.min, c.max];
/** 'march' hoặc {style?, armL?, …, arm? (cả hai tay)} → chỉ các thông số khác tự nhiên, đã kẹp vào khoảng cho phép. */
export function resolveGait(kind, g) {
  if (g === undefined || g === null || g === '') return {};
  if (typeof g === 'string') g = { style: g };
  if (typeof g !== 'object' || Array.isArray(g)) throw Error('gait phải là tên kiểu dáng hoặc {style, armL, step, lean…}');
  const { style, arm, ...own } = g, S = style ? GAIT_STYLES[style] : null;
  if (style && !S?.[kind]) throw Error(`Kiểu dáng "${style}" không có cho ${kind} (có: ${Object.keys(GAIT_STYLES).filter(k => GAIT_STYLES[k][kind]).join(', ')})`);
  const all = { ...S?.[kind], ...(arm !== undefined ? { armL: arm, armR: arm } : {}), ...own }, out = {};
  for (const k in all) {
    const c = GAIT_CONTROLS.find(x => x.key === k); if (!c) throw Error(`gait không có thông số "${k}" (có: arm, ${GAIT_CONTROLS.map(x => x.key).join(', ')})`);
    if (all[k] === undefined || all[k] === null) continue;
    if (typeof all[k] !== 'number' || !Number.isFinite(all[k])) throw Error(`gait.${k} phải là số`);
    const [a, b] = gaitRange(c, kind); out[k] = max(a, min(b, all[k]));
  }
  return out;
}
function tune(w, g) {
  const has = k => g[k] !== undefined, lean0 = w.lean;
  if (has('armL') || has('armR')) { const L = g.armL ?? w.arm, R = g.armR ?? w.arm; w.arm = (L + R) / 2; w.arm_bias = (L - R) / 2; }
  for (const [k, to] of [['elbow', 'elbow'], ['width', 'width'], ['toeout', 'toeout'], ['lean', 'lean'], ['twist', 'twist'], ['armShift', 'armShift'], ['cross', 'cross']]) if (has(k)) w[to] = g[k];
  if (has('lean')) w.tilt += .5 * (g.lean - lean0); // chúi / ngả từ hông, không chỉ gập ngực
  if (has('spread')) w.wide = g.spread - w.spread;
  if (has('hips')) for (const k of ['yaw', 'roll', 'sway']) w[k] *= g.hips;
  if (has('head')) w.gaze += g.head;
  if (has('knee')) { if (isRun(w)) w.flex = g.knee; else w.kneeMore = g.knee - w.flex; }
  // mũi chân xoè nhiều / hông lắc mạnh: gối chĩa theo hông như lúc app khoá bàn chân, để đùi không bật một nhịp khi chân bám đất
  w.square = max(has('toeout') ? clamp01((abs(g.toeout) - 5) / 8) : 0, has('hips') ? clamp01(g.hips - 1) : 0);
  return w;
}
const hermite = (a, b, va, vb, h, u) => a * (1 + 2 * u) * (1 - u) ** 2 + b * u * u * (3 - 2 * u) + h * va * u * (1 - u) ** 2 - h * vb * u * u * (1 - u);
/** Lập kế hoạch bước. distance cm > 0. start = {L:{x,z,yaw}, R:{…}} chỗ hai cổ chân lúc đầu; end = chỗ hai cổ chân lúc đứng lại (z tính từ đích). */
/* RC21.148 · open = {start, end, lead, v0}: đoạn đi nối liền với động tác khác. start: vào lúc đang giữa sải, đà v0 (cm/s), hai chân ở đúng chỗ đang có;
   end: kết thúc ngay lúc chân trước chạm đất ở đúng `distance`, hông và chân sau còn ở phía sau; lead = chân muốn còn ở phía sau. Không có open thì mọi con số y như trước. */
export function planGait({ distance, run = false, speed, rig, start, end, seconds, drop = 0, settle = 0, gait, path, open }) {
  const from = open?.start || false, onto = open?.end || false;
  const kind = run ? 'run' : 'walk', own = resolveGait(kind, gait), S0 = own.step ?? STYLE.step[kind], v = speed || STYLE.speed[kind], up = STYLE.up[kind], down = STYLE.down[kind];
  // số bước: chọn sao cho độ dài bước gần tự nhiên nhất, không sải quá 12 %
  const front0 = from ? max(start.L.z, start.R.z) : 0, pace0 = from ? clamp01((open.v0 || 0) / v) : 0;
  const ratios = n => Array.from({ length: n }, (_, i) => min(from ? mix(up[i] ?? 1, 1, pace0) : up[i] ?? 1, onto ? 1 : down[n - 1 - i] ?? 1)), sum = n => ratios(n).reduce((a, b) => a + b, 0), stepOf = n => (distance - front0) / sum(n) / S0;
  let n = !run && stepOf(1) <= 1.25 ? 1 : 0; if (!n) { n = 1; while (stepOf(n) > 1.12) n++; } if (stepOf(n) - 1 > 1 - stepOf(n + 1)) n++;
  let first = start.L.z <= start.R.z + .5 ? 'L' : 'R'; // chân đang ở sau bước trước
  if (onto && open.lead) { const last = k => k % 2 ? first : first === 'L' ? 'R' : 'L'; if (last(n - 1) !== open.lead) { if (abs(start.L.z - start.R.z) < 8) first = first === 'L' ? 'R' : 'L'; else { const near = [n - 1, n + 1].filter(k => k > 0 && stepOf(k) > .45 && stepOf(k) < 1.35).sort((a, b) => abs(stepOf(a) - 1) - abs(stepOf(b) - 1))[0]; if (near) n = near; } } }
  const r = ratios(n), T0 = S0 / v, FIRST = from ? mix(run ? 1.2 : 1.06, 1, pace0) : run ? 1.2 : 1.06, CLOSE = run ? 1.1 : .8, step = (distance - front0) / sum(n);
  // seconds = tổng thời gian muốn có (tính cả 0,17 giây đứng lại); bỏ trống thì theo nhịp tự nhiên
  const T = seconds ? (seconds - .17) / (FIRST + n - 1 + CLOSE) : T0 * (.35 + .65 * step / S0);
  const leg = rig.l1 + rig.l2, base = { ...WALK, ...STYLE.walk, height: 179, leg, upper: rig.l1 / leg, hip: 2 * rig.hipX, foot: rig.foot };
  let w = { ...base, step, n: 120 * T };
  if (run) w = { ...runner(base), step, n: 120 * T, flex: 96 };
  else w.landing *= 1 - .37 * ease((.66 - step / leg) / .098);
  w = tune(w, own);
  const reach = run ? runReach(w, .5 + w.double) / step : walkReach(w) / step;
  // mốc chạm đất: strike[k] = lúc bước k chạm, at[k] = chỗ đặt (cm)
  const lens = r.map(x => x * step), times = r.map((x, i) => T * (run ? (i === 0 ? FIRST : i === n - 1 && !onto ? 1.1 : i === 1 && !from ? 1.06 : 1) : i === 0 ? FIRST : 1)), strike = [0], place = [front0];
  lens.forEach((s, i) => { strike.push(strike[i] + times[i]); place.push(place[i] + s); });
  const tn = strike[n], tClose = tn + CLOSE * T, tEnd = onto ? tn : tClose + .15;
  const other = first === 'L' ? 'R' : 'L', footOf = k => k % 2 ? first : other;
  // hông: lúc chân chạm đất, hông ở sau chân đó một đoạn `reach` bước
  const hipAt = [0], hipV = [from ? open.v0 || 0 : 0];
  for (let k = 1; k <= n; k++) { const brake = run && k === n && !onto ? .1 : 0; hipAt.push(place[k] - (reach + brake) * lens[k - 1]); hipV.push(k < n ? (lens[k - 1] + lens[k]) / (times[k - 1] + times[k]) : lens[k - 1] / times[k - 1] * (onto ? 1 : run ? .62 : .95)); } const stop = onto ? hipAt[n] : distance;
  const knots = [...strike, tEnd], hipZ = t => { if (t <= 0) return from ? hipV[0] * max(t, -1) : 0; if (t >= tEnd) return onto ? stop + hipV[n] * (t - tEnd) : distance; let i = 0; while (knots[i + 1] < t) i++; const h = knots[i + 1] - knots[i]; return hermite(hipAt[i], hipAt[i + 1] ?? distance, hipV[i], hipV[i + 1] ?? 0, h, (t - knots[i]) / h); };
  // biên độ dáng: 0 lúc đứng, 1 lúc đi đều
  const amp = lens.map((s, i) => clamp01(run ? (min(i + 1, n - i) >= 3 ? 1 : [0, .5, .85][min(i + 1, n - i)]) : .55 + .45 * s / (.9 * S0))); amp.unshift(from ? pace0 * amp[0] : 0); const env = t => { if (t <= 0) return amp[0]; if (t >= tEnd) return onto ? amp[n] : 0; let i = 0; while (knots[i + 1] < t) i++; return mix(amp[i], amp[i + 1] ?? 0, ease((t - knots[i]) / (knots[i + 1] - knots[i]))); };
  // pha chu kỳ: chân trái chạm đất ở pha 0, chân phải ở 0,5
  const phase = t => { let i = 0; while (i < n && strike[i + 1] < t) i++; const h = i < n ? times[i] : T; return (first === 'L' ? .5 : 0) + .5 * (i + (t - strike[i]) / h); };
  // Chân sau rời đất lúc nào so với lần chạm đất thứ k. Đi: hai chân cùng tì một đoạn. Chạy: rời đất khi hông đã vượt chân đó đúng một đoạn như lúc chạy đều,
  // nên bước đầu / bước cuối tự khắc ít bay hoặc không bay, chân không bao giờ bị kéo quá tầm.
  const leave = (2 * (.5 + w.double) - reach) * step, overlap = k => {
    if (!run) return 2 * T * w.double;
    const far = leave * (k > 2 && k < n - 1 ? 1 : .93); let a = strike[k - 1] + .3 * T, b = strike[k] + .12 * T; if (hipZ(b) - place[k - 1] <= far) return b - strike[k];
    for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (hipZ(m) - place[k - 1] > far) b = m; else a = m; } return a - strike[k];
  };
  // danh sách lần đặt chân của từng chân: [chạm, nhấc], chỗ đặt, hướng, độ hếch lúc chạm (land) và lực đẩy lúc nhấc (push)
  const width = k => (footOf(k) === 'L' ? 1 : -1) * w.width / 2, toe = k => (footOf(k) === 'L' ? 1 : -1) * w.toeout, plants = { L: [], R: [] };
  const rolling = from && (start[first].pitch || 0) > 5; // chân sau đang nhón gót: nhấc tiếp chứ không đặt phẳng lại
  if (rolling) plants[first].push({ on: -T, off: run ? .05 * T : 2 * T * w.double, x: start[first].x, z: start[first].z, yaw: start[first].yaw || 0, land: 0, push: .5 + .5 * amp[0] });
  else plants[first].push({ on: -Infinity, off: max(.1 * T, .2 * times[0]), x: start[first].x, z: start[first].z, yaw: start[first].yaw || 0, land: 0, push: .5, still: true });
  if (rolling) plants[other].push({ on: 0, off: strike[1] + overlap(1), x: start[other].x, z: start[other].z, yaw: start[other].yaw || 0, land: (start[other].pitch || 0) < -3 ? amp[0] : 0, push: run ? 1 : .55 + .45 * amp[1] });
  else plants[other].push({ on: -Infinity, off: strike[1] + overlap(1), x: start[other].x, z: start[other].z, yaw: start[other].yaw || 0, land: 0, push: run ? 1 : .55 + .45 * amp[1], still: true });
  for (let k = 1; k <= n; k++) plants[footOf(k)].push({ on: strike[k], off: k === n ? Infinity : strike[k + 1] + overlap(k + 1), x: width(k), z: place[k], yaw: toe(k), land: amp[k], push: k === n ? 0 : run ? 1 : .5 + .5 * amp[k + 1] });
  if (!onto) { // bước khép: chân sau về ngang chân trước, đặt phẳng
    const k = footOf(n + 1), list = plants[k], last = list.at(-1); last.off = tn + (run ? overlap(n) : max(.12 * T, overlap(n))); last.push = run ? .95 : .55 + .25 * amp[n];
    list.push({ on: tClose, off: Infinity, x: end[k].x, z: distance + end[k].z, yaw: end[k].yaw || 0, land: 0, push: 0 });
    const lead = plants[footOf(n)].at(-1); lead.x = mix(lead.x, end[footOf(n)].x, .999); lead.z = distance + end[footOf(n)].z; lead.yaw = end[footOf(n)].yaw || 0; lead.last = true;
  }
  plants[footOf(n + 1)].at(-1).close = true;
  const g = { kind, w, n, T, step, first, strike, place, tEnd, open: open || null, total: onto ? tEnd : tEnd + .02, distance, hipZ, env, phase, plants, rig, drop, settle, crouch: own.crouch || 0, path, turn0: path ? headingAt(path, 0) : 0, turnIn: 1.25 * times[0], turnOut: path?.finish ? { a: path.finish, from: max(0, tEnd - times.slice(-2).reduce((x, y) => x + y, 0) - CLOSE * T), to: onto ? tn : tn + .6 * CLOSE * T } : null };
  if (from) for (const k of ['L', 'R']) { const f = footFlat(g, k, 0), p = plants[k][0]; p.z -= f.ankle[2] - start[k].z; p.x -= f.ankle[0] - start[k].x; } // chân đang nghiêng: chỗ tì tính lại cho cổ chân nằm đúng chỗ đang thấy
  return g;
}
// ---- RC21.138 · Đi theo lối cong (g.path, cm). Kế hoạch bước vẫn lập trên đường thẳng; mỗi lúc t, bàn chân được đặt lên đường cong thật rồi
// nhìn lại từ hệ của thân (gốc = điểm hông trên đường, trục Z = hướng thân), nên mọi phép giải chân ở dưới dùng y nguyên và chỗ tì không trượt.
const headingAt = (path, z) => (path.at(z).h * 2 + path.at(z + 14).h * 2 + path.at(z + 30).h) / 5; // thân quay trước đường một chút, như người thật
const bendOf = (path, z) => (path.at(z + 25).h - path.at(z - 25).h) / 50; // độ cong quanh điểm z (1/cm)
// Người đi bộ trên đường cong chậm lại xấp xỉ theo độ cong mũ −1/3 (Hicheur và cs. 2005), chạy thì bị giới hạn bởi lực văng.
// Vào cua thì chậm lại: giờ của kế hoạch bước chạy chậm hơn giờ thật, vừa đủ để lực văng không quá sức người.
function cornering(g) {
  const most = isRun(g.w) ? 620 : 150, dt = .02, N = Math.ceil(g.total / dt), raw = [];
  for (let i = 0; i <= N; i++) { const t = i * dt, v = max(1, (g.hipZ(t + .03) - g.hipZ(t - .03)) / .06), k = abs(bendOf(g.path, g.hipZ(t))); raw.push((1 - .2 * min(1, duckAt(g, t))) * max(.5, min(1, sqrt(most / max(1e-6, v * v * k)), isRun(g.w) ? 1 : (1 / 170 / max(1e-6, k)) ** (1 / 3)))); }
  const low = raw.map((_, i) => min(...raw.slice(max(0, i - 8), i + 9))), rate = low.map((_, i) => { let a = 0, b = 0; for (let j = -14; j <= 14; j++) { const w = 15 - abs(j), x = low[max(0, min(N, i + j))]; a += w * x; b += w; } return a / b; });
  const clip = [0]; for (let i = 1; i <= N; i++) clip.push(clip[i - 1] + dt * 2 / (rate[i] + rate[i - 1]));
  const read = (A, x) => { const f = max(0, min(N, x / dt)), i = min(N - 1, Math.floor(f)); return mix(A[i], A[i + 1], f - i); };
  return { rate: t => read(rate, t), toClip: t => read(clip, t) + max(0, t - N * dt), toPlan: c => { let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (clip[m] <= c) a = m; else b = m; } return min(g.total, (a + (c - clip[a]) / (clip[b] - clip[a])) * dt); } };
}
function bodyAt(g, t) {
  if (g.body?.t === t) return g.body; const z = g.hipZ(t), p = g.path.at(z), late = 1 - ease(t / g.turnIn), h = headingAt(g.path, z) + ((g.path.start ?? g.turn0) - g.turn0) * late + (g.turnOut ? g.turnOut.a * ease((t - g.turnOut.from) / (g.turnOut.to - g.turnOut.from)) : 0);
  // cua nhanh thì cả người nghiêng vào trong
  const v = (g.hipZ(t + .03) - g.hipZ(t - .03)) / .06, k = bendOf(g.path, z), q = (g.warp ? g.warp.rate(t) : 1) * v, run = isRun(g.w), top = run ? 13 : 4, bank = max(-top, min(top, deg(atan2(q * q * k, 981)) * (run ? .8 : .45)));
  return g.body = { t, z, x: p.x, y: p.z, h, bank };
}
function bendFoot(g, t, f) {
  const b = bodyAt(g, t), a = g.path.at(f.spot[1]), x = f.spot[0], yaw = a.h + f.yaw * RAD, X = a.x + x * cos(a.h) + f.shift * sin(yaw) - b.x, Z = a.z - x * sin(a.h) + f.shift * cos(yaw) - b.y;
  return { ...f, yaw: deg(yaw - b.h), ankle: [X * cos(b.h) - Z * sin(b.h), f.ankle[1], b.z + X * sin(b.h) + Z * cos(b.h)] };
}
const footAt = (g, k, t) => { const f = footFlat(g, k, t); return g.path ? bendFoot(g, t, f) : f; };
// Một bàn chân tại t: đứng (free = 0) thì chỗ tì nằm yên, đưa chân (0 < free < 1) thì đi từ lần đặt cũ tới lần đặt mới.
function footFlat(g, k, t) {
  const { w } = g, s = k === 'L' ? 1 : -1, list = g.plants[k], length = .5, endU = .5 + w.double, { flat, roll } = flatPhase(w, length);
  let i = 0; while (i + 1 < list.length && list[i + 1].on <= t) i++;
  const p = list[i], q = list[i + 1];
  const pitchAt = (u, land, push) => { const v = isRun(w) ? runPitch(w, u, endU) : walkPitch(w, u, length, endU); return v * (v < 0 ? land : push); };
  if (t <= p.off || !q) {
    let u;
    if (p.still) { const a = p.off - (endU - roll) * 2 * g.T; u = a > 0 ? (t <= a ? roll : mix(roll, endU, (t - a) / (p.off - a))) : mix(roll, endU, clamp01(t / p.off)); }
    else if (p.off === Infinity) u = min(roll, (t - p.on) / (2 * g.T));
    else { const d = p.off - p.on, f = flat * 2 * g.T, a = max(f + .02, d - (endU - roll) * 2 * g.T), x = t - p.on; u = x < f ? x / (2 * g.T) : x < a ? mix(flat, roll, (x - f) / (a - f)) : mix(roll, endU, (x - a) / (d - a)); }
    const pitch = u <= flat || u > roll ? pitchAt(u, p.land, p.push) : 0, o = sole(w, pitch, 0), az = p.yaw * RAD;
    return { s, k, u, free: 0, pitch, yaw: p.yaw, toe: o.toe, planted: true, at: p, gripping: abs(pitch) < .35, spot: [p.x, p.z], shift: o.shift, ankle: [p.x + o.shift * sin(az), o.depth, p.z + o.shift * cos(az)] };
  }
  const f = (t - p.off) / (q.on - p.off), u = endU + f * (1 - endU), pitch = pitchAt(u, q.land, p.push), o = sole(w, pitch, f), turn = ease(f), yaw = mix(p.yaw, q.yaw, turn), az = yaw * RAD;
  const go = q.z - p.z, share = clamp01(go / (2 * w.step)), carry = isRun(w) ? runCarry(w, f) : walkCarry(f);
  const spot = [mix(p.x, q.x, turn) + s * w.sweep * sin(PI * f) ** 2, p.z + go * carry + carryExtra(w, f) * share];
  return {
    spot, shift: o.shift, s, k, u, free: max(f, 1e-9), pitch, yaw, toe: o.toe, share, close: !!q.close, ic: min(10, w.bend + 1) * q.land + 2 * (1 - q.land),
    next: q, ankle: [mix(p.x, q.x, turn) + s * w.sweep * sin(PI * f) ** 2 + o.shift * sin(az), o.depth, p.z + go * carry + carryExtra(w, f) * share + o.shift * cos(az)],
  };
}
// Hông (ngang, tới) + hai bàn chân tại t, và độ cao hông trước khi làm mượt: chân trụ phải với tới sàn nên hông hạ vừa đủ.
const steadyHeight = (g, ph) => {
  if (isRun(g.w)) return runHeight(g.w, ph);
  const N = 240, H = g.heights ||= Array.from({ length: N }, (_, i) => walkPlan(g.w, i / N).root[1]), x = ph * N, i = Math.floor(x); return mix(H[i % N], H[(i + 1) % N], x - i);
};
function stance(g, t) {
  const { w, rig } = g, e = g.env(t), ph = mod(g.phase(t), 1), steady = pelvicFrame(w, ph), angles = steady.angles.map(v => v * e), bank = g.path ? bodyAt(g, t).bank : 0; angles[1] -= .6 * bank; const R = hipsMatrix(angles);
  const tall = rig.foot.a + rig.l1 + rig.l2 - .02, base = [steady.base[0] * e, 0, g.hipZ(t) + steady.base[2] * e], legs = [footAt(g, 'L', t), footAt(g, 'R', t)]; base[0] += .8 * tall * sin(bank * RAD);
  let y = mix(tall, steadyHeight(g, ph), e);
  for (const l of legs) {
    l.hip = hipPoint(w, base, R, l.s);
    let cap;
    if (l.planted) { const k = l.at.on > 0 ? 1 - ease((t - l.at.on) / .12) : 0; cap = heightAt(w, l, mix(.6 + 3.4 * e, landing(g, l.k, l.at).knee, k)); }
    else {
      const q = landing(g, l.k, l.next); cap = q.cap + 45 * (l.next.on - t);
      // bàn chân không vươn trước hông xa hơn lúc chạm đất bao nhiêu: hông giảm tốc thì chân cũng chờ hông, gối không bị kéo thẳng băng
      if (isRun(w)) { const m = l.next.last ? 2 : 5; l.ankle[2] = l.hip[2] + softmin(l.ankle[2] - l.hip[2], q.ahead + m, m * .8); }
    }
    if (cap < y + 1) y = min(softmin(y, cap, .02 + e), cap);
  }
  return { e, ph, steady, R, base, legs, y, tall };
}
// Lúc chân chạm đất ở lần đặt q: gối gập bao nhiêu, hông được cao tối đa bao nhiêu, chân ở trước hông bao xa.
// Biết trước để hạ hông từ từ, không sụp ở đúng lúc chạm.
function landing(g, k, q) {
  if (q.land0) return q.land0;
  const { w } = g, t = q.on, e = g.env(t), { base, angles } = pelvicFrame(w, mod(g.phase(t), 1)), foot = footAt(g, k, t), knee = .6 + (isRun(w) ? 16 : 4) * e;
  foot.hip = hipPoint(w, [base[0] * e, 0, g.hipZ(t) + base[2] * e], hipsMatrix(angles.map(v => v * e)), foot.s);
  return q.land0 = { knee, cap: heightAt(w, foot, knee), ahead: foot.ankle[2] - foot.hip[2] };
}
/** Cúi người tới mức u (0 = đứng thẳng, 1 = cúi sâu): chúi thân, khuỵu gối. Trả về góc thêm cho từng khớp và số mét hạ hông (người 1,79 m). */
export const duckPose = u => { const a = 62 * u; return { drop: .34 * u, hips: a * .36, spine: a * .28, chest: a * .36, neck: -a * .3, head: -a * .34, arm: a * .8, elbow: 26 * Math.min(1, u) }; };
// RC21.149 · Cúi người chui qua: g.duck = [{a, b, u, ahead}] theo quãng đường của hông (cm): phải cúi xong trước khi đầu tới a, chỉ đứng lên khi hông đã qua b.
function duckAt(g, t) {
  if (!g.duck?.length) return 0; const z = g.hipZ(t); let u = 0; for (const d of g.duck) { const a = d.a - d.ahead - 6, b = d.b + 8, r = 62; u = max(u, d.u * ease((z - a + r) / r) * ease((b + r - z) / r)); }
  return u * (g.open?.start ? 1 : ease(t / .5)) * (g.open?.end ? 1 : ease((g.tEnd - t) / .5));
}
const BLUR = [[-2, .06], [-1, .24], [0, .4], [1, .24], [2, .06]];
/** Tư thế đầy đủ tại giây t của kế hoạch g: hông (cm, gốc = giữa hai háng) và hướng thế giới từng đoạn. */
export function gaitPose(g, t) {
  const { w } = g, { e, ph, steady, R, base, legs, tall } = stance(g, t), h = isRun(w) ? .012 : .022;
  // làm mượt độ cao hông theo thời gian (không dội khi đổi chân trụ), rồi chặn lại đúng tầm chân
  let y = 0; for (const [i, k] of BLUR) { const x = t + i * h; y += k * (x <= 0 && !g.open?.start || x >= g.tEnd && !g.open?.end ? tall : stance(g, g.open ? max(0, min(g.tEnd, x)) : x).y); }
  if (g.drop && t < (g.dropIn || .4)) y -= g.drop * (1 - ease(t / (g.dropIn || .4))); // đang khuỵu gối (thủ thế…): đứng lên dần chứ không bật thẳng
  if (g.crouch) y -= g.crouch * ease(t / .45) * ease((g.tEnd - t) / .45); // đi khuỵu gối: hạ dần lúc bắt đầu, đứng lên lúc dừng
  if (g.settle && t > g.tEnd - .4) y -= g.settle * ease((t - g.tEnd + .4) / .4);
  const low = duckAt(g, t); if (low) y -= duckPose(low).drop * 100;
  for (const l of legs) if (l.planted) { const cap = heightAt(w, l, .6); if (cap < y) y = cap; }
  for (const l of legs) {
    if (l.planted) { l.hip = add(l.hip, [0, y, 0]); continue; }
    const gain = (.42 + .58 * l.share ** .8) * (l.close && isRun(w) ? .75 : 1);
    if (isRun(w)) runLift(w, l, y, gain); else { walkLift(w, l, y, gain); l.hip = add(l.hip, [0, y, 0]); }
    // sắp chạm đất mà chân gần thẳng băng: co chân lên vài mm để gối luôn còn hơi gập
    const over = softmax(0, y - heightAt(w, { ankle: l.ankle, hip: sub(l.hip, [0, y, 0]) }, min(7, landing(g, l.k, l.next).knee * .5)), .15); if (over > 0) l.ankle = add(l.ankle, [0, over, 0]);
  }
  w.bank = g.path ? -bodyAt(g, t).bank : 0; const world = upperBody(w, ph, steady.angles);
  if (g.path) w.square = 1; // rẽ: gối luôn chĩa theo hông, khớp với cách app khoá bàn chân
  legs.forEach(l => { l.hipYaw = steady.angles[0] * e; [world['thigh.' + l.k], world['shin.' + l.k]] = inverse(w, l); world['foot.' + l.k] = rotation(l.pitch, l.yaw); });
  world.hips = low ? mul(R, rotation(duckPose(low).hips)) : R;
  return { root: add(base, [0, y, 0]), world, legs, e, low };
}

// ------------------------------------------------------------------ ghép vào xương của app
// Euler XYZ của app (Rx·Ry·Rz), độ.
const appEuler = m => [deg(atan2(-m[1][2], m[2][2])), deg(asin(max(-1, min(1, m[0][2])))), deg(atan2(-m[0][1], m[0][0]))];
const local = (parent, child) => mul(transpose(parent), child);
/** Góc khớp của app tại giây t. rest = góc khớp lúc đứng yên (dáng "Đứng thẳng"). root = {fwd, side, up} (cm, so với chỗ xuất phát, up = 0 lúc đứng). */
export function gaitJoints(g, t, rest = {}) {
  const { root, world, legs, e, low } = gaitPose(g, t), rig = g.rig, run = g.kind === 'run', out = {};
  const hang = (j, v) => { const r = rest[j] || [0, 0, 0]; out[j] = v.map((x, i) => mix(r[i], x, e)); };
  out.hips = appEuler(world.hips);
  // thân trên: hoà từ dáng đứng sang dáng đi theo biên độ e
  const steadyHips = hipsMatrix(pelvicFrame(g.w, mod(g.phase(t), 1)).angles);
  hang('spine', appEuler(local(steadyHips, world.L2))); hang('chest', appEuler(local(world.L2, world.chest)));
  hang('neck', appEuler(local(world.chest, world.neck))); hang('head', appEuler(local(world.neck, world.head)));
  for (const [s, k] of SIDES) {
    const clav = world['clavicle.' + k]; hang(k + '_clavicle', appEuler(local(world.chest, clav)));
    // khuỷu của app chỉ gập quanh X: xoay bắp tay quanh trục của nó cho cẳng tay nằm trong mặt phẳng gập, phần còn lại là vặn cẳng tay
    let arm = world['upper_arm.' + k]; const fore = world['forearm.' + k], d = matvec(local(arm, fore), [0, -1, 0]);
    arm = mul(arm, rotation(0, deg(atan2(d[0], d[2])))); const bend = deg(atan2(hypot(d[0], d[2]), -d[1])), twist = local(mul(arm, rotation(-bend)), fore);
    hang(k + '_shoulder', appEuler(local(clav, arm))); hang(k + '_elbow', [-bend, 0, 0]);
    hang(k + '_forearm', [0, deg(atan2(twist[0][2], twist[0][0])) + s * (run ? 60 : 45), 0]); hang(k + '_wrist', appEuler(local(fore, world['hand.' + k])));
  }
  for (const l of legs) {
    const thigh = world['thigh.' + l.k], shin = world['shin.' + l.k];
    out[l.k + '_hip'] = appEuler(local(world.hips, thigh)); out[l.k + '_knee'] = [pitchOf(local(thigh, shin)), 0, 0]; out[l.k + '_ankle'] = appEuler(local(shin, world['foot.' + l.k]));
    for (let i = 0; i < 5; i++) out[`${l.k}_toe${i}_0`] = [max(-65, min(40, l.toe - l.pitch)), 0, 0];
  }
  if (low) { const d = duckPose(low); for (const j of ['spine', 'chest', 'neck', 'head']) out[j][0] += d[j]; for (const k of ['L', 'R']) { out[k + '_shoulder'][0] -= d.arm; out[k + '_elbow'][0] = max(-140, out[k + '_elbow'][0] - d.elbow); } }
  const hipsJoint = sub(root, matvec(world.hips, [0, rig.hipY, rig.hipZ])); // khớp hông của app nằm trên hai háng một đoạn
  if (g.path) { // gốc nhân vật nằm trên đường, quay theo hướng thân; `off` = khoảng từ gốc tới đường nối hai háng
    const b = bodyAt(g, t), off = rig.hipsZ + rig.hipZ, x = hipsJoint[0], z = hipsJoint[2] + rig.hipZ - b.z - off, h0 = g.path.start ?? g.turn0, o = g.path.at(0);
    return { joints: out, root: { side: b.x - o.x + x * cos(b.h) + z * sin(b.h) + off * sin(h0), up: hipsJoint[1] - rig.hipsY, fwd: b.y - o.z - x * sin(b.h) + z * cos(b.h) + off * cos(h0), turn: deg(b.h) }, legs };
  }
  return { joints: out, root: { side: hipsJoint[0], up: hipsJoint[1] - rig.hipsY, fwd: hipsJoint[2] + rig.hipZ }, legs };
}

// ---- RC21.138 · Hướng nhìn: xoay thêm ngực, cổ, đầu cho mặt hướng về đích. keys = [{t, dir(t) → [trái, lên, trước] tính từ mắt, hoặc null = nhìn theo lối đi}]
const LOOK = [['chest', .2, 24, .1, 10], ['neck', .35, 42, .4, 28], ['head', .45, 52, .5, 34]]; // khớp, phần xoay ngang, giới hạn, phần ngửa cúi, giới hạn
// Không đặt điểm nhìn mà đi đường cong: đầu quay về chỗ sắp tới trước khi thân quay (người thật sớm hơn thân 0,2–0,6 giây, tính theo quãng đường cố định).
const roadAhead = (g, t) => { const b = bodyAt(g, t), q = g.path.at(b.z + (isRun(g.w) ? 170 : 105)), x = q.x - b.x, z = q.z - b.y, fade = 1 - ease((t - g.tEnd + .7) / .6), a = max(-50, min(50, .85 * deg(atan2(x * cos(b.h) - z * sin(b.h), x * sin(b.h) + z * cos(b.h))))); return a * fade * ease(t / .3); };
const facing = J => { let m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (const j of ['hips', 'spine', 'chest', 'neck', 'head']) if (J[j]) m = mul(m, appMatrix(J[j])); const f = matvec(m, [0, 0, 1]); return [deg(atan2(f[0], f[2])), deg(atan2(f[1], hypot(f[0], f[2])))]; };
function lookAt(J, keys, t, road = 0) {
  const now = facing(J), want = k => { const d = k?.dir?.(t); if (!d) return [road, 0]; const a = deg(atan2(d[0], d[2])), up = deg(atan2(d[1], hypot(d[0], d[2]))), m = abs(a);
    // đích ở sau lưng thì không vặn cổ ra sau được: quá 100° mặt quay dần về phía trước, nên đích lướt qua sau lưng đầu không giật từ trái sang phải
    const fade = m > 100 ? 1 - ease((m - 100) / 65) : 1; return [(Math.sign(a) * min(m, 100) - now[0]) * fade, (max(-50, min(50, up)) - now[1]) * fade]; };
  let i = -1; while (i + 1 < keys.length && keys[i + 1].t <= t + 1e-6) i++; let c = want(keys[i]); const n = keys[i + 1];
  if (n) { const gap = min(.5, i >= 0 ? n.t - keys[i].t : max(.05, n.t)), u = ease((t - n.t + gap) / gap); if (u > 0) { const d = want(n); c = [mix(c[0], d[0], u), mix(c[1], d[1], u)]; } }
  if (abs(c[0]) < .01 && abs(c[1]) < .01) return J; const goal = [now[0] + c[0], now[1] + c[1]], add = LOOK.map(() => [0, 0]), out = { ...J };
  for (let n = 0; n < 6; n++) { const f = facing(out), dy = goal[0] - f[0], dp = goal[1] - f[1]; if (abs(dy) < .05 && abs(dp) < .05) break;
    LOOK.forEach(([j, a, la, b, lb], q) => { add[q][0] = max(-la, min(la, add[q][0] + a * dy)); add[q][1] = max(-lb, min(lb, add[q][1] + b * dp)); const o = J[j] || [0, 0, 0]; out[j] = [o[0] - add[q][1], o[1] + add[q][0], o[2]]; }); }
  return out;
}

// ------------------------------------------------------------------ chọn key
// Nội suy kiểu 'flow' (Liền mạch) y như core.js: dốc tại key = trung bình hai đoạn kề, chặn 3 lần đoạn thoải hơn, đổi chiều thì phẳng.
function flowAt(T, val, n, i, t) {
  const slope = k => { if (k <= 0 || k >= n - 1) return 0; const h0 = T[k] - T[k - 1], h1 = T[k + 1] - T[k], d0 = (val(k) - val(k - 1)) / h0, d1 = (val(k + 1) - val(k)) / h1; if (!(d0 * d1 > 0)) return 0; const lim = 3 * min(abs(d0), abs(d1)); return max(-lim, min(lim, (h1 * d0 + h0 * d1) / (h0 + h1))); };
  const h = T[i + 1] - T[i], u = (t - T[i]) / h, v = 1 - u, a = val(i); return a + (val(i + 1) - a) * u * u * (3 - 2 * u) + h * u * v * (slope(i) * v - slope(i + 1) * u);
}
const appMatrix = ([x, y, z]) => mul(rotation(x), mul(rotation(0, y), rotation(0, 0, z)));
// Vị trí cổ chân và ức bàn chân (cm) từ góc khớp của app.
function footPoints(rig, get) {
  const at = j => [get(j, 0), get(j, 1), get(j, 2)], root = [get('root', 0), get('root', 1), get('root', 2)], hips = appMatrix(at('hips')), T = rig.turns ? rotation(0, get('turn', 0)) : null, H = T ? mul(T, hips) : hips;
  return SIDES.map(([s, k]) => {
    const A = mul(H, appMatrix(at(k + '_hip'))), B = mul(A, rotation(get(k + '_knee', 0))), F = mul(B, appMatrix(at(k + '_ankle')));
    const ankle = add(add(add(root, matvec(H, [s * rig.hipX, rig.hipY, rig.hipZ])), matvec(A, [0, -rig.l1, 0])), matvec(B, [0, -rig.l2, 0]));
    return [ankle, add(ankle, matvec(F, [0, -rig.foot.a, rig.foot.ball]))];
  });
}
/** Chọn ít key nhất mà bàn chân đang tì lệch không quá `tol` cm (chân đang đưa: gấp 4), thân và tay không lệch quá vài độ.
 *  poses[i] = tư thế chính xác ở mỗi nửa frame; trả về danh sách frame. must = frame bắt buộc có key. */
function chooseKeys(rig, poses, must, last, tol) {
  const keys = [...new Set([0, last, ...must])].filter(f => f >= 0 && f <= last).sort((a, b) => a - b), dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const exact = poses.map(p => footPoints(rig, (j, i) => p.v[j][i])), BODY = [['chest', 3.5], ['hips', 2.5], ['L_shoulder', 6], ['R_shoulder', 6], ['L_elbow', 8], ['R_elbow', 8], ...(rig.turns ? [['turn', 2.5]] : []), ...(rig.looks ? [['neck', 4], ['head', 4]] : [])], HINGE = /^turn$|_(knee|elbow)$/;
  const worst = n => { // sai lệch lớn nhất bên trong đoạn key [n, n+1]
    const T = keys, a = keys[n], b = keys[n + 1]; let top = 0, at = -1;
    for (let h = 2 * a + 1; h < 2 * b; h++) {
      const t = h / 2, p = poses[h], get = (j, i) => HINGE.test(j) && i ? 0 : flowAt(T, k => poses[2 * T[k]].v[j][i], T.length, n, t), pts = footPoints(rig, get); let e = 0;
      pts.forEach((q, s) => { const w = p.planted[s] ? 1 : .25; e = max(e, w * dist(q[0], exact[h][s][0]) / tol, w * dist(q[1], exact[h][s][1]) / tol); });
      for (const [j, d] of BODY) for (let i = 0; i < (HINGE.test(j) ? 1 : 3); i++) e = max(e, abs(get(j, i) - p.v[j][i]) / d);
      if (e > top) { top = e; at = h; }
    }
    return { top, at };
  };
  let seg = keys.slice(1).map((_, i) => worst(i));
  for (let guard = 0; guard < 20000; guard++) {
    let n = -1, top = 1; seg.forEach((q, i) => { if (q.top > top && keys[i + 1] - keys[i] > 1) { top = q.top; n = i; } });
    if (n < 0) break;
    const a = keys[n], b = keys[n + 1], f = max(a + 1, min(b - 1, b - a > 3 ? Math.round((seg[n].at / 2 + (a + b) / 2) / 2) : Math.round(seg[n].at / 2))); // giữa chỗ lệch nhất và giữa đoạn
    keys.splice(n + 1, 0, f); seg.splice(n, 1, null, null);
    for (let i = max(0, n - 1); i <= min(keys.length - 2, n + 2); i++) seg[i] = worst(i);
  }
  return keys;
}
const UPPER = /^(spine|chest|neck|head|[LR]_(clavicle|shoulder|elbow|forearm|wrist))$/;
/** Dáng đi / chạy thành clip của app (kênh khớp + gốc + chạm đất). distance m (> 0).
 *  ctx.rig = kích thước xương (cm, tỷ lệ 1), ctx.scale, ctx.start = chỗ hai cổ chân so với gốc nhân vật (m, theo hướng đi),
 *  ctx.rest = góc khớp dáng đứng, ctx.lift = phải nâng gốc bao nhiêu để dáng đứng chạm sàn (m), ctx.settle = lúc dừng hạ lại bao nhiêu (m), ctx.tick(tổng giây) = một frame dài mấy giây của clip. */
export function gaitClip({ distance, run = false, speed, seconds, tol = 1, gait }, ctx) {
  const open = ctx.open || null, sc = ctx.scale || 1, path = ctx.path, rig = { ...ctx.rig, turns: !!path }, off = rig.hipsZ + rig.hipZ, cm = v => v * 100 / sc, rest = ctx.rest || {};
  const foot = k => { const f = ctx.start?.[k]; return f ? { x: cm(f.side), z: cm(f.fwd) - off, yaw: f.yaw || 0, pitch: f.pitch || 0 } : { x: (k === 'L' ? 1 : -1) * rig.hipX, z: 0, yaw: 0 }; };
  const out = path?.finish || 0, end = { L: { x: rig.hipX * cos(out), z: -rig.hipX * sin(out), yaw: deg(out) }, R: { x: -rig.hipX * cos(out), z: rig.hipX * sin(out), yaw: deg(out) } }; // out = góc xoay thêm lúc dừng
  const g = planGait({ distance: cm(distance), run, speed: speed ? speed * 100 / sc : undefined, seconds, rig, start: { L: foot('L'), R: foot('R') }, end, drop: open?.start ? 0 : max(0, min(35, cm(ctx.start?.drop || 0))), settle: open ? 0 : cm(ctx.settle || 0), gait, path, open: open && { ...open, v0: cm(open.v0 || 0) } });
  g.duck = ctx.duck || null; if (path) { g.warp = cornering(g); g.body = null; } const clipOf = t => path ? g.warp.toClip(t) : t, planOf = c => path ? g.warp.toPlan(c) : c, total = clipOf(g.total), tEnd = clipOf(g.tEnd);
  const looks = ctx.look?.(total) || []; rig.looks = looks.length > 0 || !!path;
  // đang khom sau khi trèo / nhảy xuống: vừa đi vừa đứng thẳng dần
  if (open?.start) { const up = gaitJoints(g, 0, rest).root.up + cm(ctx.lift || 0); g.drop = max(0, min(60, up)); g.dropIn = .3 + min(.4, g.drop * .013); g.body = null; } let gap = null;
  const tick = ctx.tick?.(total) || 1 / 30, last = max(1, Math.round(tEnd / tick)), prev = {}, poses = []; if (open?.start) for (const j in ctx.raw || ctx.from || {}) (ctx.raw || ctx.from)[j].forEach((x, i) => { prev[j + i] = x; });
  const keep = (j, v) => v.map((x, i) => { const k = j + i; if (prev[k] !== undefined) x += 360 * Math.round((prev[k] - x) / 360); return prev[k] = x; });
  for (let h = 0; h <= 2 * last; h++) {
    const t = min(tEnd, h * tick / 2), p = gaitJoints(g, h === 2 * last ? g.tEnd : planOf(t), rest), v = { root: [p.root.side, p.root.up, p.root.fwd], ...(path ? { turn: keep('turn', [p.root.turn]) } : {}) }; if (h === 2 * last && !open?.end) for (const j in p.joints) p.joints[j] = (rest[j] || [0, 0, 0]).slice();
    if (looks.length || path) p.joints = lookAt(p.joints, looks.map(k => ({ t: k.t, dir: k.at && (() => { const q = k.at(t); if (!q) return null; const d = [q[0] - v.root[0], q[1] - v.root[1] - rig.eye, q[2] - v.root[2]], a = (path ? p.root.turn : 0) * RAD; return [d[0] * cos(a) - d[2] * sin(a), d[1], d[0] * sin(a) + d[2] * cos(a)]; }) })), t, path && h < 2 * last ? roadAhead(g, planOf(t)) : 0);
    const b = ctx.from && !open?.start && t < .32 ? ease(t / .32) : 1; // thân trên chuyển dần từ tư thế đang có (tay thủ thế hạ xuống êm)
    for (const j in p.joints) v[j] = keep(j, b < 1 && UPPER.test(j) ? p.joints[j].map((x, i) => { const a = ctx.from[j]?.[i] || 0; return mix(a, x + 360 * Math.round((a - x) / 360), b); }) : p.joints[j]);
    if (open?.start) { // nối từ tư thế đang có: phần lệch tan dần trong 0,3 giây
      gap ||= Object.fromEntries(Object.keys(v).map(j => [j, v[j].map((x, i) => j === 'root' ? -x - (i === 1 ? cm(ctx.lift || 0) : 0) : ((((j === 'turn' ? 0 : ctx.from?.[j]?.[i] || 0) - x) % 360) + 540) % 360 - 180)]));
      const k = 1 - ease(t / .3); if (k > 0) for (const j in v) v[j] = v[j].map((x, i) => x + gap[j][i] * k);
    }
    poses.push({ v, planted: p.legs.map(l => l.planted), flat: p.legs.map(l => !!l.planted && l.gripping) });
  }
  if (!open?.end) { const v = poses[2 * last].v; if (path) v.root[1] = -g.settle; else v.root = [0, -g.settle, g.distance]; }
  // Đi: khoá bàn chân từ lúc nằm phẳng tới lúc nhấc gót. Chạy: chân chạm quá nhanh, khoá chân nhả trong 0,15 giây sẽ níu lại nên không khoá.
  const contact = { L: [], R: [] }, must = [], mark = (k, f, v) => { const list = contact[k]; f = max(0, min(last, f)); if (list.length && list.at(-1)[0] >= f) return; list.push([f, v]); must.push(f); };
  ['L', 'R'].forEach((k, s) => {
    for (const p of g.plants[k]) {
      const from = p.still ? 0 : clipOf(p.on), to = p.off === Infinity ? tEnd : clipOf(p.off), a = Math.ceil(from / tick - 1e-6), b = Math.floor(to / tick + 1e-6); let f0 = -1, f1 = -1;
      for (let f = max(0, a); f <= min(last, b); f++) if (poses[2 * f].flat[s]) { if (f0 < 0) f0 = f; f1 = f; } else if (f0 >= 0) break;
      if (p.off === Infinity) { if (!open?.end || f0 >= 0) mark(k, f0 < 0 ? last : f0, 1); continue; }
      const spin = path && f1 > f0 ? abs(poses[2 * f1].v.turn[0] - poses[2 * f0].v.turn[0]) : 0; // thân xoay nhiều lúc chân đang tì: khoá sẽ vặn bàn chân theo thân, nên để chân theo đúng key
      if (!run && spin < 6 && !(p.still && k === g.first) && f1 > f0) { mark(k, f0, 1); mark(k, f1, 0); } else mark(k, max(0, a), 0);
      mark(k, max(b, f1 + 1), 0); // mốc rời đất: vẫn là 0, để app biết chân đang giữa một bước
    }
  });
  const keys = chooseKeys(rig, poses, must, last, tol), time = f => +(f === last ? tEnd : f * tick).toFixed(4), ch = {}, push = (k, key) => (ch[k] ||= []).push(key), ONE = /_(knee|elbow|toe\d_0)$/;
  for (const f of keys) {
    if (!f) continue; const v = poses[2 * f].v, t = time(f);
    if (path) push('$root.turn', [t, +v.turn[0].toFixed(3), 'flow']);
    for (const j in v) if (j !== 'root' && j !== 'turn') for (let i = 0; i < (ONE.test(j) ? 1 : 3); i++) push(j + '.' + 'xyz'[i], [t, +v[j][i].toFixed(2), 'flow']);
    ['side', 'up', 'fwd'].forEach((n, i) => push('$root.' + n, [t, +(v.root[i] * sc / 100 + (n === 'up' ? ctx.lift || 0 : 0)).toFixed(4), 'flow']));
  }
  for (const k of ['L', 'R']) { for (const [f, v] of contact[k]) push(k + '_foot.contact', [f ? time(f) : 0, v]); push(k + '_foot.contact', [+total.toFixed(4), 0]); push(k + '_hand.preset', [+total.toFixed(4), 'relaxed', 'smooth']); }
  return { duration: +total.toFixed(4), channels: ch, plan: g };
}
