// RC21.125 · Bàn tay: nắm / mở nhanh (0–100 %) và IK đầu ngón tay.
// - gripAngles: nội suy từ preset "Mở tay" tới "Nắm đấm" theo độ nắm 0…1 (cả 5 ngón, 3 đốt).
// - IK đầu ngón: mỗi ngón giải 3 biến — gập đốt gốc (X), gập đốt giữa (X), xoè ngang đốt gốc (Y);
//   đốt cuối gập theo đốt giữa (DIP_RATIO, như ngón thật). Giữ giới hạn khớp. evalTip là hàm trả vị trí đầu ngón
//   cho bộ biến, nên engine (three.js) và test (fk) dùng chung một bộ giải.
import {presetAngles,thumbFlex,thumbFlexOf,fk,jointLimit,V,Q,OFFSET} from './core.js';

export const DIP_RATIO = .75;
export const fingerJointsOf = (side, f) => [0, 1, 2].map(b => `${side}_finger${f}_${b}`);
const clamp = (x, [lo, hi]) => Math.max(lo, Math.min(hi, x));

// Góc (độ) cho 15 khớp ngón của một tay ở độ nắm a (0 = mở, 1 = nắm đấm).
export function gripAngles(side, amount) {
  const a = Math.max(0, Math.min(1, Number(amount) || 0)), o = presetAngles('open', side), f = presetAngles('fist', side), out = {};
  // ngón cái khép sau bốn ngón (như nắm tay thật), nên lúc nắm nửa chừng nó không quệt vào ngón trỏ
  for (const j in f) { const k0 = /finger0_/.test(j) ? a ** 2.5 : a; out[j] = ['x', 'y', 'z'].map(k => +(o[j][k] + (f[j][k] - o[j][k]) * k0).toFixed(3) || 0); }
  return out;
}
// Độ nắm hiện tại (0…1) đọc từ góc gập X của 4 ngón dài (rot: {joint:[x,y,z]} độ).
export function gripAmount(rot, side) {
  const f = presetAngles('fist', side); let s = 0, n = 0;
  for (let i = 1; i < 5; i++) for (let b = 0; b < 3; b++) { const j = `${side}_finger${i}_${b}`; s += Math.max(0, Math.min(1, (rot[j]?.[0] || 0) / f[j].x)); n++; }
  return s / n;
}
// Đầu ngón: nối dài đốt cuối thêm 2,2 cm theo hướng đốt (khung cục bộ của đốt cuối).
export function tipOffset(side, f) { const o = OFFSET[`${side}_finger${f}_2`], l = Math.hypot(...o) || 1; return o.map(v => v / l * .022); }
// Giới hạn cho bộ biến [gập gốc, gập giữa, xoè gốc] (độ). Gập giữa còn bị chặn để đốt cuối (= giữa × DIP_RATIO) không vượt giới hạn.
export function fingerVarLimits(side, f) {
  const [b, m, d] = fingerJointsOf(side, f), bx = jointLimit(b, 'x'), by = jointLimit(b, 'y'), mx = jointLimit(m, 'x'), dx = jointLimit(d, 'x');
  if (f === 0) return [bx, [-12, 60], by]; // ngón cái: biến thứ hai là độ gập quanh trục riêng
  return [bx, [Math.max(mx[0], dx[0] / DIP_RATIO), Math.min(mx[1], dx[1] / DIP_RATIO)], by];
}
// Tìm bộ biến đưa đầu ngón gần đích nhất (pattern search, bắt đầu từ dáng hiện tại để không nhảy dáng).
// Phạt nhẹ xoè ngang so với lúc đầu để ngón chủ yếu gập, chỉ xoè khi cần.
export function solveFinger(evalTip, start, target, limits, { maxEvals = 500 } = {}) {
  let v = start.map((x, i) => clamp(x, limits[i])), evals = 0;
  const cost = w => { evals++; const p = evalTip(w), d = V.sub(p, target), y = w[2] - start[2]; return V.dot(d, d) + 1e-8 * y * y; };
  let best = cost(v), step = 16;
  while (step > .05 && evals < maxEvals) {
    let moved = false;
    for (let i = 0; i < 3; i++) for (const sg of [1, -1]) {
      const w = v.slice(); w[i] = clamp(w[i] + sg * step, limits[i]); if (w[i] === v[i]) continue;
      const c = cost(w); if (c < best - 1e-14) { v = w; best = c; moved = true; }
    }
    if (!moved) step /= 2;
  }
  const p = evalTip(v);
  return { vars: v, error: V.len(V.sub(p, target)), tip: p };
}
// Ghép bộ biến vào góc 3 đốt, giữ phần Y/Z còn lại của dáng cũ (vd ngón cái xoay đối diện).
export function fingerRot(rot, side, f, v) {
  const [b, m, d] = fingerJointsOf(side, f), B = rot[b] || [0, 0, 0], M = rot[m] || [0, 0, 0], D = rot[d] || [0, 0, 0];
  if (f === 0) return { [b]: [v[0], v[2], B[2]], [m]: thumbFlex(side, v[1]), [d]: thumbFlex(side, v[1] * DIP_RATIO) };
  return { [b]: [v[0], v[2], B[2]], [m]: [v[1], M[1], M[2]], [d]: [v[1] * DIP_RATIO, D[1], D[2]] };
}
export const fingerVars = (rot, side, f) => { const [b, m] = fingerJointsOf(side, f); return [(rot[b] || [0, 0, 0])[0], f === 0 ? thumbFlexOf(side, rot[m]) : (rot[m] || [0, 0, 0])[0], (rot[b] || [0, 0, 0])[1]]; };
// Vị trí đầu ngón (thế giới) từ tư thế local (dùng fk).
export function fingerTip(local, side, f) {
  const d = `${side}_finger${f}_2`, w = fk(local), sc = local.bodyScale || 1;
  return V.add(w.pos[d], Q.rot(w.q[d], tipOffset(side, f).map(x => x * sc)));
}
// IK đầu ngón trên tư thế local: trả {rot: góc mới của 3 đốt, error (m)}. all = áp cùng độ gập cho 4 ngón dài.
export function solveFingerTip(local, side, f, target, { limits = true, all = false } = {}) {
  const lim = limits ? fingerVarLimits(side, f) : [[-1e3, 1e3], [-1e3, 1e3], [-1e3, 1e3]];
  const at = v => ({ ...local, rot: { ...local.rot, ...fingerRot(local.rot, side, f, v) } });
  const r = solveFinger(v => fingerTip(at(v), side, f), fingerVars(local.rot, side, f), target, lim);
  let rot = fingerRot(local.rot, side, f, r.vars);
  if (all) for (const g of [1, 2, 3, 4]) if (g !== f) Object.assign(rot, fingerRot(local.rot, side, g, [r.vars[0], r.vars[1], fingerVars(local.rot, side, g)[2]]));
  return { rot, error: r.error, vars: r.vars };
}
