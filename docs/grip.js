// RC21.149 · Cầm và thả, tay trái tay phải riêng. Dữ liệu thuần, chạy trong trình duyệt và Node; mọi hàm nhận cảnh p và trả về cảnh MỚI, cảnh cũ giữ nguyên.
// Bốn kiểu cầm. spot = chỗ người dùng chọn trên vật: {at, out} là điểm và hướng mặt đó trong hệ trục của vật, spin = xoay bàn tay thêm mấy độ.
//   carry = vật đi theo tay (kiếm, cốc, bóng…)      → key "attach" sẵn có của vật thể
//   stick = tay dính vào vật (xà, dây đu, bàn, tường, mép khối…) → khoá điểm livePins gắn với vật, vật dời hay đung đưa thì tay đi theo
//   put   = đặt tay lên sàn, mặt phẳng, đồ vật hay người khác (chống, vịn, tựa) → livePins có put:{name, spot}
//   also  = tay kia nắm thêm vào vật mà chính người này đang cầm (kiếm hai tay, bê thùng) → livePins có second:true, core.handOnProp tính sau khi tay chính đã yên chỗ
import * as core from './core.js';
import { V, Q, fk, evalPose, evalLocal, propTransform, attachAt, objectName, solveHinge, twistSpec, wrapDeg } from './core.js';
import { objectBoxes } from './motion-polish.js';
import { AUTO_GRIP_FRACTION, grabObject, equipObject, releaseObject, dropObject, applyHand } from './library.js';
import { addHold } from './holds.js';
import { nearAngles } from './obstacle.js';

const FIXED = new Set(['bar', 'rope', 'wall', 'floor', 'tree', 'house', 'table']), eps = 1e-6, R = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), snap = (p, t) => Math.max(0, Math.min(p.duration, Math.round(t * p.fps) / p.fps)), frameOf = (p, t) => Math.round(t * p.fps);
export const HANDS = { L: 'Tay trái', R: 'Tay phải' }, OTHER = { L: 'R', R: 'L' };
const low = side => HANDS[side].toLowerCase(), prop = i => '@object:' + i;
/** Bản core.js này đã tính được hai tay cùng giữ một vật chưa. */
export const TWO_HANDS = typeof core.handOnProp === 'function';
/** Đồ nhấc lên được bằng tay hay là thứ đứng yên. */
export function isLight(o, size) { if (!o || o.terrain || FIXED.has(o.shape)) return false; if (isTool(o)) return true; const s = size.map(Math.abs), v = s[0] * s[1] * s[2]; return Math.max(...s) <= 1.3 && v <= .13; }
const palmOf = (w, side, sc) => V.add(w.pos[side + '_wrist'], Q.rot(w.q[side + '_wrist'], [0, -.08 * sc, -.02 * sc]));
const isTool = o => Object.hasOwn(AUTO_GRIP_FRACTION, o.shape);
// Chỗ nắm được trên đồ có cán, tính theo chiều dài từ đuôi cán (0) tới mũi (1). Không ghi ở đây = chỉ phần cán.
const SHAFT = { spear: [.04, .8], staff: [.04, .96], axe: [.04, .7], hammer: [.04, .72], shovel: [.04, .7], wrench: [.06, .9] };
function handle(o, size) { const L = Math.abs(size[0]), f = AUTO_GRIP_FRACTION[o.shape], [a, b] = SHAFT[o.shape] || [0, 2 * f], m = Math.min(.035, L / 6); return { L, lo: (a - .5) * L + m, hi: (b - .5) * L - m, best: (f - .5) * L }; }
/** Điểm trên vật gần lòng bàn tay nhất; kiếm, búa, gậy thì chỉ tính phần cán, tay không chụp vào lưỡi. */
function nearest(o, tf, pt) { if (isTool(o)) { const H = handle(o, tf.size), x = clamp(Q.rot(Q.inv(tf.q), V.sub(pt, tf.pos))[0], H.lo, H.hi), at = V.add(tf.pos, Q.rot(tf.q, [x, 0, 0])); return { at, d: Math.max(0, V.len(V.sub(at, pt)) - .02), box: { pos: V.add(tf.pos, Q.rot(tf.q, [(H.lo + H.hi) / 2, 0, 0])), q: tf.q, size: [H.hi - H.lo + .06, .04, .04] } }; } let best = null; for (const b of objectBoxes(o, tf)) { const l = Q.rot(Q.inv(b.q), V.sub(pt, b.pos)), c = l.map((v, k) => clamp(v, -Math.abs(b.size[k]) / 2, Math.abs(b.size[k]) / 2)), at = V.add(b.pos, Q.rot(b.q, c)), d = V.len(V.sub(at, pt)); if (!best || d < best.d) best = { at, d, box: b }; } return best; }
/** Các vật ở gần bàn tay, gần nhất trước: {index, name, d = cách lòng bàn tay (m), light, at = điểm gần nhất trên vật, held = ai đang cầm {actor, joint, side}}. */
export function nearThings(p, actor, side, t) {
  const l = evalPose(p, actor, t), w = fk(l), palm = palmOf(w, side, l.bodyScale || 1), out = [];
  (p.objects || []).forEach((o, i) => { if (!o || o.hidden) return; let tf; try { tf = propTransform(p, i, t); } catch { return; } if (!tf?.pos) return; const n = nearest(o, tf, palm), h = attachAt(p, i, t); if (!n) return; out.push({ index: i, name: objectName(o, i), d: n.d, light: isLight(o, tf.size), at: n.at, held: h ? { actor: h.to, joint: h.joint, side: /^[LR]_wrist$/.test(h.joint) ? h.joint[0] : null } : null, box: n.box }); });
  return out.sort((a, b) => a.d - b.d);
}

// ---------- đang cầm gì ----------
/** Mọi quãng vật i được cầm, đúng từng key: {actor, joint, from, to, key, next = quãng nối liền ngay sau (đổi tay)}. */
function carries(p, i) { const K = p.tracks.find(x => x.actor === prop(i) && x.axis === 'attach')?.keys || [], out = K.flatMap((k, n) => k[1]?.to ? [{ index: i, actor: k[1].to, joint: k[1].joint, from: k[0], to: K[n + 1]?.[0] ?? p.duration, open: !K[n + 1], key: k }] : []); out.forEach((h, n) => { if (out[n + 1] && Math.abs(out[n + 1].from - h.to) < eps) h.next = out[n + 1]; }); return out; }
const inside = (h, t) => t >= h.from - eps && (h.open || t < h.to - eps);
// Quãng tay thật sự nằm trên vật của một khoá: bỏ phần đưa tay tới và phần rời ra. Tay thứ hai chỉ giữ được tới lúc tay chính thả.
function span(p, c) { const from = c.from + c.fade, last = c.to >= p.duration - eps; let to = last ? p.duration : c.to - c.fade; if (c.second) { const m = mainOf(p, c); if (m) to = Math.min(to, m.to); } return [from, Math.max(from, to)]; }
const mainOf = (p, c) => carries(p, c.reference.index).find(h => h.actor === c.actor && h.joint !== c.joint && inside(h, c.from + c.fade)) || null;
const pinsOf = (p, actor, joint) => (p.livePins || []).filter(c => c.actor === actor && c.joint === joint);
const pinIndex = c => c.reference?.kind === 'object' ? c.reference.index : -1, isGrip = (p, c) => pinIndex(c) >= 0 ? !!p.objects?.[pinIndex(c)] : !!c.put, pinName = (p, c) => pinIndex(c) >= 0 ? objectName(p.objects[pinIndex(c)], pinIndex(c)) : c.put?.name || 'sàn', pinKind = c => c.second ? 'also' : c.put ? 'put' : 'stick';
/** Bàn tay này lúc t đang cầm gì: {kind: 'carry' | 'stick' | 'also', index = vật thể, name, from, to, pin, hold} hoặc null. */
export function gripState(p, actor, side, t) {
  const joint = side + '_wrist'; for (let i = 0; i < (p.objects || []).length; i++) { const h = carries(p, i).find(h => h.actor === actor && h.joint === joint && inside(h, t)); if (h) return { kind: 'carry', index: i, name: objectName(p.objects[i], i), from: h.from, to: h.to, hold: h }; }
  const k = (p.livePins || []).findIndex(c => c.actor === actor && c.joint === joint && isGrip(p, c) && t >= c.from - eps && (t < c.to - eps || c.to >= p.duration - eps)); if (k < 0) return null; const c = p.livePins[k], [from, to] = span(p, c); if ((c.second || c.put) && t > to + (c.put ? .5 / p.fps : eps)) return null; return { kind: pinKind(c), index: pinIndex(c), name: pinName(p, c), from, to, pin: k };
}
/** Mọi quãng cầm của một nhân vật, để vẽ lên timeline: [{side, kind, index, name, from, to, pin}]. */
export function gripsOf(p, actor) {
  const out = []; (p.objects || []).forEach((o, i) => { for (const h of carries(p, i)) if (h.actor === actor && /^[LR]_wrist$/.test(h.joint)) out.push({ side: h.joint[0], kind: 'carry', index: i, name: objectName(o, i), from: h.from, to: h.to }); });
  (p.livePins || []).forEach((c, k) => { if (c.actor !== actor || !/_wrist$/.test(c.joint) || !isGrip(p, c)) return; const [from, to] = span(p, c); out.push({ side: c.joint[0], kind: pinKind(c), index: pinIndex(c), name: pinName(p, c), from, to, pin: k }); });
  return out.sort((a, b) => a.from - b.from);
}

// ---------- đặt bàn tay cho khít ----------
const armReach = (w, side) => { const s = w.pos[side + '_shoulder'], e = w.pos[side + '_elbow'], h = w.pos[side + '_wrist']; return V.len(V.sub(e, s)) + V.len(V.sub(h, e)); };
/** Những chỗ tay có thể đặt lên vật. main = lòng bàn tay kia đang giữ vật: đồ có cán thì kế bên trên cán, thùng và bóng thì phía đối diện. Chưa ai giữ: cán, hoặc mặt gần tay nhất. */
function spots(o, tf, w, side, main, sc) {
  const inv = Q.inv(tf.q), size = tf.size.map(Math.abs), loc = v => Q.rot(inv, V.sub(v, tf.pos)), world = v => V.add(tf.pos, Q.rot(tf.q, v)), tool = isTool(o), thin = [...size].sort((a, b) => a - b)[1] <= .1, pt = loc(palmOf(w, side, sc)), pm = main && loc(main);
  if (tool || thin) {
    const k = tool ? 0 : size.indexOf(Math.max(...size)), L = size[k], { lo, hi, best } = tool ? handle(o, size) : { lo: -L / 2 + Math.min(.035, L / 6), hi: L / 2 - Math.min(.035, L / 6) }, long = !tool || hi - lo > .5, gap = (long ? .2 : .092) * sc, m = pm ? clamp(pm[k], lo, hi) : best ?? 0, s = clamp(pt[k], lo, hi), free = v => v >= lo - .01 && v <= hi + .01, pick = pm ? [m - gap, m + gap].filter(free) : [long ? s : best];
    if (pm && long && Math.abs(s - m) >= gap) pick.unshift(s); if (!pick.length) pick.push(m - lo > hi - m ? lo : hi); const on = v => [0, 1, 2].map(j => j === k ? v : 0), rod = Q.rot(tf.q, on(1)); return pick.flatMap(v => [1, -1].map(dir => ({ at: world(on(v)), rod: V.mul(rod, dir), cost: V.len(V.sub(world(on(v)), world(pt))) + (tool && !long && v > m ? .05 : 0) + (tool && dir < 0 ? .12 : 0) }))); // cán ngắn: ưu tiên phía chuôi, ngón cái quay về phía mũi
  }
  const h = size.map(v => v / 2), face = (k, sg, c) => { const e = c.map((v, j) => j === k ? sg * h[k] : clamp(v, -Math.max(0, h[j] - .05 * sc), Math.max(0, h[j] - .05 * sc))), out = [0, 0, 0]; out[k] = sg; return { at: world(e), out: Q.rot(tf.q, out) }; };
  const rel = (pm || [0, 0, 0]).map((v, k) => Math.abs(v) / h[k]), k = rel.indexOf(Math.max(...rel)), near = nearest(o, tf, palmOf(w, side, sc)), nl = loc(near.at), nk = nl.map((v, j) => h[j] - Math.abs(v)).reduce((m, v, j, a) => v < a[m] ? j : m, 0), out = [];
  if (pm && Math.abs(V.dot(Q.rot(tf.q, [0, 1, 2].map(j => j === k ? 1 : 0)), [0, 1, 0])) < .75) out.push(face(k, pm[k] >= 0 ? -1 : 1, pm)); /* tay chính đỡ từ dưới hay đè trên nắp: bỏ qua mặt đối diện */ out.push(face(nk, nl[nk] >= 0 ? 1 : -1, nl)); return out;
}
// Góc khớp của cả cánh tay (trừ ngón) đang thấy.
const armOf = (l, side) => Object.fromEntries(['clavicle', 'shoulder', 'elbow', 'forearm', 'wrist'].map(j => [side + '_' + j, (l.rot[side + '_' + j] || [0, 0, 0]).map(v => +v.toFixed(2))]));
// Khoảng cách gần nhất giữa hai đoạn thẳng (đủ chính xác cho tay với thân).
function apart(a, b, c, d) { let m = Infinity; for (let i = 0; i <= 12; i++) { const x = V.lerp(a, b, i / 12); for (let j = 0; j <= 12; j++) m = Math.min(m, V.len(V.sub(x, V.lerp(c, d, j / 12)))); } return m; }
const spinQ = (axis, deg) => { const a = V.norm(axis), h = deg * R / 2; return [...V.mul(a, Math.sin(h)), Math.cos(h)]; };
/** Cổ tay ở đâu, xoay ra sao để lòng bàn tay ôm đúng chỗ `s`. Trả {pos, q, far = còn thiếu bao nhiêu mét mới với tới}. */
function seat(l, side, s, sc) {
  const W = side + '_wrist', S = side + '_shoulder', El = side + '_elbow', hand = sc * (l.bodyProportions?.hand ?? 1), palm = V.mul(s.rod ? [0, -.075, -.035] : [0, -.08, -.022], hand); const base = fk(l); let q = base.q[W], pos, fit, n = base, r0 = null;
  for (let i = 0; i < 5; i++) {
    const a = Q.rot(q, s.rod ? [side === 'R' ? 1 : -1, 0, 0] : [0, 0, -1]), d = s.rod || V.mul(s.out, -1); fit = Q.mul(Q.fromUnit(a, d), q); pos = V.sub(s.at, Q.rot(fit, palm)); // ngón cái dọc theo cán; lòng bàn tay úp vào mặt thùng
    const r = solveHinge(base, l, S, El, W, pos, null, V.sub(base.pos[El], base.pos[S]), -1); if (!r) break; r0 = r; n = fk({ ...l, rot: { ...l.rot, ...r } }); q = n.q[W];
  }
  if (s.spin) { fit = Q.mul(spinQ(s.rod || s.out, s.spin), fit); pos = V.sub(s.at, Q.rot(fit, palm)); const r = solveHinge(base, l, S, El, W, pos, null, V.sub(base.pos[El], base.pos[S]), -1); if (r) { r0 = r; n = fk({ ...l, rot: { ...l.rot, ...r } }); } }
  const g = Q.mul(Q.inv(n.q[El]), fit), y = wrapDeg(2 * Math.atan2(g[1], g[3]) / R), sp = twistSpec(side + '_forearm'), over = Math.max(0, Math.abs(wrapDeg(y - sp.c)) - sp.r), bend = 2 * Math.acos(Math.min(1, Math.hypot(g[1], g[3]))) / R; // cẳng tay vặn quá tầm, cổ tay gập quá gắt: chọn thế khác
  const P = n.pos, deep = Math.min(...[[P.hips, P.spine], [P.spine, P.chest]].flatMap(([a, b]) => [[P[El], P[W]], [V.lerp(P[S], P[El], .45), P[El]]].map(([c, d]) => apart(a, b, c, d)))), blocked = deep < .1 * sc; // cánh tay đi xuyên bụng hay ngực
  const deg = q => Q.toEuler(q).map(v => +(v / R).toFixed(2)), arm = { ...armOf(l, side), ...(r0 ? { [S]: r0[S].map(v => +v.toFixed(2)), [El]: r0[El].map(v => +v.toFixed(2)) } : {}), [side + '_forearm']: [0, +y.toFixed(2), 0], [W]: deg(Q.mul(Q.inv(Q.euler(0, y * R, 0)), g)) };
  return { ...s, pos, q: fit, arm, blocked, cost: (s.cost || 0) + over * .006 + Math.max(0, bend - 45) * .006 + (blocked ? 1 : 0), over, bend, far: V.len(V.sub(pos, base.pos[S])) - armReach(base, side) };
}
// Vật nằm khít trong lòng bàn tay. Tay trái là ảnh gương của tay phải: mũi kiếm, miệng cốc luôn ở phía ngón cái.
function palmGrip(q, i, actor, side, t, opt) {
  equipObject(q, i, actor, side + '_wrist', t, opt); const o = q.objects[i], tool = isTool(o), size = propTransform(q, i, t).size.map(Math.abs), k = tool ? 0 : size.indexOf(Math.max(...size)), e = tool ? size[k] * (.5 - AUTO_GRIP_FRACTION[o.shape]) : Math.max(0, size[k] / 2 - .09), turn = Q.euler(...[[0, 0, 0], [0, 0, -90], [0, 90, 0]][k].map(v => v * R)), rot = side === 'L' ? Q.mul([0, 1, 0, 0], turn) : turn;
  const h = holdAt(q, i, t); h.key[1] = { ...h.key[1], offset: [side === 'L' ? -e : e, -.075, -.035].map(v => +v.toFixed(4)), rot: Q.toEuler(rot).map(v => +(v / R).toFixed(2)) };
}
const handFor = (o, s, size) => isTool(o) ? 'sword' : s.rod ? 'fist' : size && [...size].map(Math.abs).sort((a, b) => a - b)[1] <= .14 ? 'sword' : 'relaxed'; // thùng to thì áp lòng bàn tay, cốc và bóng nhỏ thì cong ngón
// more = được phép thiếu bấy nhiêu mét (vai nhô thêm ra là tới).
function bestSeat(q, o, index, l, side, main, t, more = .01) { const sc = l.bodyScale || 1, tf = propTransform(q, index, t), w = fk(l), all = spots(o, tf, w, side, main, sc).map(s => seat(l, side, s, sc)); const ok = all.filter(s => s.far <= more * sc); return { ...(ok.length ? ok.reduce((a, b) => (b.cost || 0) < (a.cost || 0) ? b : a) : all.reduce((a, b) => b.far < a.far ? b : a)), tf, sc }; }

// ---------- chỗ người dùng chọn trên vật ----------
const slim = (o, size) => isTool(o) || [...size].map(Math.abs).sort((a, b) => a - b)[1] <= .1, axes = q => [0, 1, 2].map(k => Q.rot(q, [0, 1, 2].map(j => j === k ? 1 : 0))), r5 = v => v.map(x => +x.toFixed(5));
/** Điểm bấm trên vật (toạ độ cảnh) → spot. Mặt gần phẳng theo khối thì lấy đúng hướng mặt khối; mặt cong thì theo mặt cong. */
export function spotAt(p, index, t, point, normal) { const o = p.objects[index], tf = propTransform(p, index, t), inv = Q.inv(tf.q); let out = Q.rot(inv, V.norm(normal)); const k = out.reduce((m, v, j) => Math.abs(v) > Math.abs(out[m]) ? j : m, 0); if (Math.abs(out[k]) > .9) out = out.map((v, j) => j === k ? Math.sign(v) : 0); return { at: r5(Q.rot(inv, V.sub(point, tf.pos))), out: r5(out) }; }
/** Các mặt để chọn nhanh, gọi tên theo phía người đang đứng: [{key, name, spot}]. Đồ có cán, đồ mảnh thì là chỗ nắm dọc theo cán. */
export function facesOf(p, index, actor, t) {
  const o = p.objects[index], tf = propTransform(p, index, t), size = tf.size.map(Math.abs), h = size.map(v => v / 2); if (slim(o, size)) { const k = isTool(o) ? 0 : size.indexOf(Math.max(...size)), { lo, hi } = isTool(o) ? handle(o, size) : { lo: -h[k] + .05, hi: h[k] - .05 }, up = axes(tf.q)[k][1], n = isTool(o) ? ['Cuối cán', 'Giữa cán', 'Đầu cán'] : Math.abs(up) > .5 ? (up > 0 ? ['Thấp', 'Giữa', 'Cao'] : ['Cao', 'Giữa', 'Thấp']) : ['Đầu này', 'Giữa', 'Đầu kia']; return hi - lo < .09 ? [] : [lo, (lo + hi) / 2, hi].map((v, i) => ({ key: 'r' + i, name: n[i], spot: { at: r5([0, 1, 2].map(j => j === k ? v : 0)), out: k === 1 ? [0, 0, 1] : [0, 1, 0] } })); }
  const l = evalLocal(p, actor, t), to = V.sub(l.pos, tf.pos), d = V.norm([to[0], 0, to[2] || 1e-6]), left = [-d[2], 0, d[0]], A = axes(tf.q), all = A.flatMap((a, k) => [1, -1].map(s => ({ k, s, n: V.mul(a, s) }))), used = new Set(), pick = (key, name, dir) => { const f = all.filter(x => !used.has(x)).sort((x, y) => V.dot(y.n, dir) - V.dot(x.n, dir))[0]; used.add(f); const e = [0, 0, 0], at = [0, 0, 0]; e[f.k] = f.s; at[f.k] = f.s * h[f.k]; return { key, name, spot: { at: r5(at), out: e } }; };
  return [pick('top', 'Trên', [0, 1, 0]), pick('bottom', 'Dưới', [0, -1, 0]), pick('near', 'Gần người', d), pick('far', 'Xa người', V.mul(d, -1)), pick('left', 'Trái', V.mul(left, -1)), pick('right', 'Phải', left)];
}
/** Bốn góc của mặt khối mà spot nằm trên đó (toạ độ cảnh), để tô sáng; null nếu là đồ mảnh hay mặt cong. */
export function faceQuad(p, index, t, spot) { const o = p.objects[index], tf = propTransform(p, index, t); if (slim(o, tf.size)) return null; const k = spot.out.findIndex(v => Math.abs(v) > .999); if (k < 0) return null; const at = V.add(tf.pos, Q.rot(tf.q, spot.at)), B = objectBoxes(o, tf).map(b => { const c = Q.rot(Q.inv(b.q), V.sub(at, b.pos)), h = b.size.map(v => Math.abs(v) / 2); return { b, h, d: Math.max(...c.map((v, j) => Math.abs(v) - h[j])) + Math.abs(Math.abs(c[k]) - h[k]) }; }).sort((a, b) => a.d - b.d)[0], [i, j] = [0, 1, 2].filter(x => x !== k); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const c = [0, 0, 0]; c[k] = spot.out[k] * B.h[k]; c[i] = a * B.h[i]; c[j] = b * B.h[j]; return V.add(B.b.pos, Q.rot(B.b.q, c)); }); }
// Thế tay đúng chỗ đã chọn. Đồ mảnh, đồ có cán thì nắm quanh cán ở đúng điểm đó; mặt phẳng thì úp lòng bàn tay vào.
function spotSeat(o, tf, spot, l, side, sc) {
  const at = V.add(tf.pos, Q.rot(tf.q, spot.at)), out = Q.rot(tf.q, spot.out), spin = spot.spin || 0, box = isTool(o) ? tf : nearest(o, tf, at).box, size = box.size.map(Math.abs); let L = [{ at, out, spin }];
  if (slim(o, size)) { const k = isTool(o) ? 0 : size.indexOf(Math.max(...size)), c = Q.rot(Q.inv(box.q), V.sub(at, box.pos)), on = V.add(box.pos, Q.rot(box.q, c.map((v, j) => j === k ? clamp(v, -size[k] / 2, size[k] / 2) : 0))), rod = axes(box.q)[k]; L = [1, -1].map(s => ({ at: on, out, rod: V.mul(rod, s), spin, cost: isTool(o) && s < 0 ? .25 : 0 })); }
  return { ...L.map(s => seat(l, side, s, sc)).reduce((a, b) => b.cost < a.cost ? b : a), tf, sc };
}
const spotOf = (g, tf, old) => ({ at: r5(Q.rot(Q.inv(tf.q), V.sub(g.at, tf.pos))), out: r5(Q.rot(Q.inv(tf.q), g.out || [0, 1, 0])), ...(old?.spin ? { spin: old.spin } : {}) });

// ---------- nhật ký, để bỏ là về y như trước ----------
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Những key mà một thao tác vừa thêm / vừa đè, giờ tính lệch so với t (dời cả đoạn vẫn đúng). '' = track của chính vật thể. */
function logOf(before, after, i, t) {
  const sig = x => [x.actor, x.joint, x.axis].join('|'), old = new Map(before.tracks.map(x => [sig(x), x.keys])), out = []; for (const x of after.tracks) { if (x.axis === 'attach') continue; const was = old.get(sig(x)), add = x.keys.filter(k => !was?.some(o => same(o, k))), lost = (was || []).filter(o => !x.keys.some(k => same(o, k))); if (add.length || lost.length) out.push({ a: x.actor === prop(i) ? '' : x.actor, j: x.joint, x: x.axis, add: add.map(k => x.axis === 'preset' ? [k[0] - t, k[1]] : k[0] - t), lost: lost.map(k => [k[0] - t, ...k.slice(1)]), ...(was ? {} : { fresh: true }) }); } return out;
}
function unlog(q, log, i, t) {
  const back = v => { const f = (t + v) * q.fps, r = Math.round(f); return Math.abs(f - r) < 1e-3 ? r / q.fps : t + v; };
  for (const g of log || []) { const actor = g.a || prop(i), add = g.add.map(v => Array.isArray(v) ? [frameOf(q, t + v[0]), v[1]] : [frameOf(q, t + v)]), mine = k => add.some(([f, v]) => f === frameOf(q, k[0]) && (v === undefined || v === k[1])); let x = q.tracks.find(y => y.actor === actor && y.joint === g.j && y.axis === g.x);
    if (x) { const rest = x.keys.filter(k => !mine(k)); x.keys = g.fresh && rest.length ? x.keys.filter(k => !mine(k) || k[2] === 'hold' && k[0] < rest[0][0]) : rest; /* sau đó đã đặt thêm key riêng: giữ key nền phía trước */ }
    if (g.lost.length) { if (!x) q.tracks.push(x = { actor, joint: g.j, axis: g.x, keys: [] }); for (const k of g.lost) { const at = back(k[0]); if (!x.keys.some(y => frameOf(q, y[0]) === frameOf(q, at))) x.keys.push([at, ...k.slice(1)]); } x.keys.sort((a, b) => a[0] - b[0]); } }
  q.tracks = q.tracks.filter(x => x.keys.length);
}
// Khoá: mốc cầm là lúc tay chạm vật (touch), mốc thả cách đó log.len giây. Phần đưa tay tới / rời ra co giãn thế nào thì hai mốc này vẫn đứng yên.
const touch = c => c.from + c.fade;
function unpin(q, c, all = true) { const L = c.log; if (L?.drop) { unlog(q, L.drop, pinIndex(c), touch(c) + L.len); delete L.drop; delete L.len; } if (all) unlog(q, L?.grab, pinIndex(c), touch(c)); }
const setPins = (q, L) => { if (L.length) q.livePins = L; else delete q.livePins; };
const FALL = 'cubic-bezier(0.333,0,0.667,0.333)', RISE = 'cubic-bezier(0.333,0.667,0.667,1)';
// Lần thả không có nhật ký (thả bằng bảng bên phải, cảnh cũ): dò theo hình dạng đường rơi.
function guessRelease(p, h) { const py = p.tracks.find(x => x.actor === prop(h.index) && x.axis === 'py')?.keys || [], after = py.filter(k => k[0] > h.to + 1e-3), i = after.findIndex(k => k[2] === FALL); if (i < 0 || i > 1) return { how: 'stay', times: [h.to] }; const land = after[i][0], times = [h.to, ...after.slice(0, i + 1).map(k => k[0])], up = Math.ceil(.12 * p.fps - eps) + 1; for (const [n, e] of [[1, 'easeOut'], [2, 'easeIn']]) { const k = after[i + n]; if (k?.[2] === e && frameOf(p, k[0]) - frameOf(p, land) <= n * up) times.push(k[0]); else break; } return { how: i === 1 && after[0][2] === RISE ? 'throw' : 'fall', times }; }
// Bỏ lần thả ở cuối quãng cầm (kể cả đường rơi); vật lại nằm trong tay tới key cầm / thả kế tiếp. Trả về kiểu thả vừa bỏ.
function unrelease(q, h) {
  if (h.open || h.next) return null; const id = prop(h.index), tr = q.tracks.find(x => x.actor === id && x.axis === 'attach'), log = h.key[1].log, how = log?.drop ? log.how : guessRelease(q, h).how;
  if (log?.drop) unlog(q, log.drop, h.index, h.to); else { const F = guessRelease(q, h).times.map(t => frameOf(q, t)); for (const x of q.tracks) if (x.actor === id && /^[pr][xyz]$/.test(x.axis)) x.keys = x.keys.filter(k => !F.includes(frameOf(q, k[0]))); q.tracks = q.tracks.filter(x => x.keys.length); }
  tr.keys = tr.keys.filter(k => Math.abs(k[0] - h.to) > eps || k[1]?.to); if (log) { delete log.drop; delete log.how; } return how;
}
const again = (q, h) => carries(q, h.index).find(x => Math.abs(x.from - h.from) < eps && x.joint === h.joint);
// Tay kia đang nắm thêm vào quãng cầm này: những khoá second nằm trong quãng.
const helpers = (q, h) => (q.livePins || []).filter(c => c.second && c.actor === h.actor && c.reference?.index === h.index && c.joint !== h.joint && c.from + c.fade >= h.from - eps && c.from + c.fade < (h.open ? Infinity : h.to) - eps);
// Bỏ hẳn lần cầm đang có, trả mọi thứ về như trước khi cầm.
function undo(p, actor, side, s) {
  const q = structuredClone(p); if (s.kind !== 'carry') { const c = q.livePins[s.pin]; unpin(q, c); setPins(q, q.livePins.filter(x => x !== c)); return q; }
  let h = carries(q, s.index).find(x => Math.abs(x.from - s.from) < eps && x.joint === side + '_wrist'); const mates = helpers(q, h); for (const c of mates) unpin(q, c); unrelease(q, h); h = again(q, h);
  const tr = q.tracks.find(x => x.actor === prop(s.index) && x.axis === 'attach'); unlog(q, h.key[1].log?.grab, h.index, h.from); tr.keys = tr.keys.filter(k => k !== h.key); if (!tr.keys.some(k => k[1])) q.tracks = q.tracks.filter(x => x !== tr); setPins(q, (q.livePins || []).filter(c => !mates.includes(c) && !(c.toHand === h.index && Math.abs(c.to - c.fade - h.from) < 1.5 / q.fps))); return q;
}
// Bê thùng, ôm đồ to: cánh tay giữ nguyên dáng vừa với tới suốt lúc cầm (một đoạn Giữ dáng, chỉnh được ở mục Giữ dáng), nên vừa đi vừa bê được.
function keepArm(q, { actor, side, t, pose, name, up = .3 }) { const len = q.duration, n = addHold(q, { actor, at: t, parts: [side + '_arm'], pose, seconds: Math.max(.2, len - t), up, down: .4, move: null }); q.duration = len; n.hold.name = `${HANDS[side]}: cầm ${name}`; n.hold.grip = true; n.text = `${actor}: ${n.hold.name}`; }
// Đoạn giữ dáng của lần cầm nào thì dài đúng bằng lần cầm đó; bỏ lần cầm thì nó cũng đi theo.
function syncHolds(q) { if (!q.notes?.some(n => n.hold?.grip)) return q; q.notes = q.notes.filter(n => { const h = n.hold; if (!h?.grip) return true; const t = n.t + (h.in || 0) + 1 / q.fps, g = (q.objects || []).flatMap((o, i) => carries(q, i)).find(x => x.actor === n.actor && x.joint === h.parts[0][0] + '_wrist' && inside(x, t)); if (!g) return false; const m = g.open ? null : (q.livePins || []).find(c => c.toHand === g.index && c.actor === n.actor && c.joint === g.joint && Math.abs(c.to - c.fade - g.to) < 1.5 / q.fps); /* đưa vật ra trao cho tay khác: thôi giữ dáng dần trong lúc đưa */ n.until = g.open ? q.duration : m ? g.to : Math.min(q.duration, g.to + .4); h.out = g.open ? 0 : m ? +Math.min(m.fade, g.to - n.t - (h.in || 0)).toFixed(3) : +(n.until - g.to).toFixed(3); return true; }); if (!q.notes.length) delete q.notes; return q; }
// Tay thứ hai mà tay chính không còn giữ vật ở quãng đó nữa (đã bỏ, đã đổi tay) thì thôi.
function dropLoose(q) { const L = (q.livePins || []).filter(c => c.second && isGrip(q, c) && !mainOf(q, c)); for (const c of L) unpin(q, c); if (L.length) setPins(q, q.livePins.filter(c => !L.includes(c))); return q; }
const tidy = q => syncHolds(dropLoose(q)), done = (project, text, more = {}) => ({ project: tidy(project), text, ...more });
const cm = m => Math.max(1, Math.round(m * 100));
const holdAt = (p, i, t) => carries(p, i).find(h => inside(h, t)) || null;
function setAttach(q, i, t, v) { let tr = q.tracks.find(x => x.actor === prop(i) && x.axis === 'attach'); if (!tr) q.tracks.push(tr = { actor: prop(i), joint: '$root', axis: 'attach', keys: [] }); const f = frameOf(q, t); tr.keys = [...tr.keys.filter(k => frameOf(q, k[0]) !== f), [t, v]].sort((a, b) => a[0] - b[0]); }
// Gắn vật vào cổ tay đúng ở chỗ đang thấy (tf). Gắn trước rồi mới đo cổ tay: vật đã ở trong tay thì phần chống xuyên không đẩy tay ra nữa.
function attachHere(q, actor, joint, i, t, tf) { const old = holdAt(q, i, t)?.key[1]; setAttach(q, i, t, { to: actor, joint, offset: [0, 0, 0], rot: [0, 0, 0], ...(old?.to === actor && old.joint === joint && old.log ? { log: old.log } : {}) }); const w = fk(evalPose(q, actor, t)), inv = Q.inv(w.q[joint]); Object.assign(holdAt(q, i, t).key[1], { offset: Q.rot(inv, V.sub(tf.pos, w.pos[joint])).map(v => +v.toFixed(4)), rot: Q.toEuler(Q.mul(inv, tf.q)).map(v => +(v / R).toFixed(2)) }); }
// Chỗ trống cho một khoá mới trên cổ tay: tay bắt đầu đưa tới lúc a, chạm lúc t, giữ tới end rồi rời ra. Khoá trước đó đang rời dở thì cho rời nhanh hơn.
function room(q, actor, joint, t, end, want) {
  const L = pinsOf(q, actor, joint), gap = 1 / q.fps; for (const c of L) if (c.from + c.fade < t - eps && c.to > t - want) { const [from, to] = isGrip(q, c) ? span(q, c) : [c.from + c.fade, c.to - c.fade]; if (to <= t + eps) { c.to = Math.max(to + gap, Math.min(c.to, snap(q, t - want))); c.fade = Math.max(0, Math.min(c.fade, c.to - to)); c.from = from - c.fade; } }
  const prev = L.filter(c => c.from < t - eps).reduce((m, c) => Math.max(m, c.to), 0), next = L.filter(c => c.from > t + eps).reduce((m, c) => Math.min(m, c.from), Infinity), a = Math.max(prev ? prev + gap : 0, snap(q, t - want)), fade = Math.max(0, t - a), b = Math.min(q.duration, next - gap, end >= q.duration - eps ? q.duration : snap(q, end + Math.max(fade, .1)));
  if (a > t + eps || b - t < 1.5 * gap) throw Error('Chỗ này sát cuối cảnh hoặc sát lần cầm khác, không đủ thời gian để cầm'); return { a, b, fade };
}
/** Lần cầm kế tiếp của chính tay này (không tính vật `skip`): {t = lúc tay bắt đầu rời đi, name} hoặc null. Một tay một vật nên quãng cầm mới phải xong trước đó. */
function upNext(q, actor, side, t, skip) {
  const joint = side + '_wrist', L = pinsOf(q, actor, joint).filter(c => isGrip(q, c) && !(c.second && c.reference.index === skip) && c.from + c.fade > t + eps).map(c => ({ t: c.from, at: c.from + c.fade, name: pinName(q, c) })); (q.objects || []).forEach((o, i) => { if (i !== skip) for (const h of carries(q, i)) if (h.actor === actor && h.joint === joint && h.from > t + eps) L.push({ t: snap(q, h.from - .28), at: h.from, name: objectName(o, i) }); });
  const n = L.sort((a, b) => a.t - b.t)[0]; if (!n) return null; if (n.at - t < .2) throw Error(`Sát quá: ${low(side)} cầm ${n.name} ngay lúc ${n.at.toFixed(2)}s`); return { t: Math.max(n.t, snap(q, t + .1)), at: n.at, name: n.name };
}
/** Tay thứ hai có lúc nào với không tới vật không: {t, gap (m)} lúc hở nhiều nhất, first = lúc bắt đầu hở, hoặc null. */
export function slack(p, actor, side, at) {
  const s = gripState(p, actor, side, at); if (s?.kind !== 'also') return null; const r = p.livePins[s.pin].reference, n = Math.max(2, Math.min(90, Math.ceil((s.to - s.from) * 10))); let worst = null; for (let k = 0; k <= n; k++) { const t = Math.min(s.to - 1e-4, s.from + (s.to - s.from) * k / n), tf = propTransform(p, s.index, t), d = V.len(V.sub(fk(evalPose(p, actor, t)).pos[side + '_wrist'], V.add(tf.pos, Q.rot(tf.q, r.offset)))); if (d > .04) worst = { t: d > (worst?.gap || 0) ? t : worst.t, gap: Math.max(d, worst?.gap || 0), first: worst?.first ?? t }; } return worst;
}

// ---------- cầm ----------
/**
 * Cầm vật `index` lúc t bằng tay `side`. mode bỏ trống = tự chọn theo vật (nhẹ: carry, cố định: stick; vật đang ở tay khác: switch).
 *   also = nắm thêm vào vật đang ở tay kia, hai tay cùng giữ (bring: đưa vật ra trước ngực cho tay này với tới) · switch = chuyển vật từ tay khác sang tay này
 *   spot = cầm đúng mặt, đúng chỗ đó trên vật (xem spotAt, facesOf); bỏ trống thì app tự chọn chỗ hợp tay
 * Tay còn cách vật một chút thì tay tự với tới đúng giây đó; vật nhẹ mà ở xa quá thì đưa vật vào lòng bàn tay.
 */
export function grab(p, { actor, side, t, index, mode, palm = false, bring = false, spot }) {
  if (!HANDS[side]) throw Error('Chọn tay trái hoặc tay phải'); let q = structuredClone(p); t = snap(q, t); const o = q.objects?.[index]; if (!o) throw Error('Không có vật để cầm'); const joint = side + '_wrist', name = objectName(o, index), now = gripState(q, actor, side, t);
  if (now) { if (now.kind === 'also' && now.index === index && mode === 'switch') return letGo(p, { actor, side: OTHER[side], t, how: 'pass' }); if (now.index === index && (!mode || mode === now.kind) && !palm && !spot) throw Error(`${HANDS[side]} đang cầm ${now.name} rồi`); if (now.index !== index) throw Error(`${HANDS[side]} đang cầm ${now.name} · bấm Thả trước`); q = tidy(undo(q, actor, side, now)); }
  const from = holdAt(q, index, t), elsewhere = from && !(from.actor === actor && from.joint === joint); if (elsewhere && (!mode || mode === 'carry')) mode = 'switch'; if (mode === 'switch' && !elsewhere) mode = 'carry'; const tf = propTransform(q, index, t); mode ||= isLight(o, tf.size) ? 'carry' : 'stick';
  return { also: () => holdToo(q, { actor, side, t, index, h: from, bring, spot }), switch: () => handOver(q, { actor, side, t, index, h: from }), stick: () => spot ? place(q, { actor, side, t, on: { kind: 'object', index }, spot }) : hang(q, { actor, side, t, index, tf }), carry: () => pickUp(q, { actor, side, t, index, tf, palm, spot }) }[mode]();
}
// Tay dính vào vật: xà, dây, bàn, tường…
function hang(q, { actor, side, t, index, tf }) {
  const o = q.objects[index], name = objectName(o, index), joint = side + '_wrist', base = structuredClone(q), l = evalPose(q, actor, t), w = fk(l), sc = l.bodyScale || 1, pt = palmOf(w, side, sc), n = nearest(o, tf, pt), wrist = w.pos[joint], sh = w.pos[side + '_shoulder'], size = n.box.size.map(Math.abs);
  // cổ tay phải ở đâu để lòng bàn tay chạm đúng vật
  const thin = [...size].sort((a, b) => a - b)[1] <= .1, axis = thin ? size.indexOf(Math.max(...size)) : -1; let spot = n.at; if (thin) { const loc = Q.rot(Q.inv(n.box.q), V.sub(n.at, n.box.pos)); spot = V.add(n.box.pos, Q.rot(n.box.q, loc.map((v, k) => k === axis ? v : 0))); }
  const off = V.sub(n.d > .02 ? pt : wrist, spot), dir = V.len(off) > 1e-4 ? V.norm(off) : V.norm(V.sub(sh, spot)), want = V.add(spot, V.mul(dir, (thin ? .088 : .06) * sc)), near = n.d <= (thin ? .07 : .12) * sc, far = V.len(V.sub(want, sh)) - armReach(w, side);
  if (!near && far > .16 * sc) throw Error(`${HANDS[side]} không với tới ${name}, còn thiếu ${cm(far)} cm · đưa nhân vật lại gần rồi bấm Cầm`);
  const nx = upNext(q, actor, side, t), goal = near && !thin ? wrist : want, { a, b, fade } = room(q, actor, joint, t, nx ? nx.t : q.duration, near ? .1 : .22);
  (q.livePins ||= []).push({ actor, joint, from: a, to: b, target: goal, fade, rotation: null, assist: true, reference: { kind: 'object', index, offset: Q.rot(Q.inv(tf.q), V.sub(goal, tf.pos)), rotation: null } }); applyHand(q, actor, side, thin ? 'fist' : 'relaxed', t); q.livePins.at(-1).log = { grab: logOf(base, q, index, a + fade) };
  return done(q, `${HANDS[side]} ${thin ? 'nắm' : 'vịn'} ${name}, tay dính vào vật tới lúc ${nx ? `cầm ${nx.name}` : 'bấm Thả'}`, { mode: 'stick' });
}
// Vật rời chỗ đi theo tay. Vật chưa ở trong tay ai.
function pickUp(q, { actor, side, t, index, tf, palm, spot }) {
  const o = q.objects[index], name = objectName(o, index), joint = side + '_wrist'; return carryFrom(q, { actor, side, t, index }, q => {
    const mark = s => { const k = holdAt(q, index, t).key[1]; if (s) k.spot = s; }; const l = evalPose(q, actor, t), w = fk(l), sc = l.bodyScale || 1, n = nearest(o, tf, palmOf(w, side, sc)), thin = n.box.size.map(Math.abs).sort((a, b) => a - b)[1] <= .1, hand = handFor(o, { rod: thin }, tf.size); if (palm) { palmGrip(q, index, actor, side, t); return { text: `${HANDS[side]} cầm ${name} trong lòng bàn tay` }; }
    const g = spot ? spotSeat(o, tf, spot, l, side, sc) : bestSeat(q, o, index, l, side, null, t, .05), askew = thin && 2 * Math.acos(Math.min(1, Math.abs(Q.mul(Q.inv(g.q), w.q[joint])[3]))) > .7; // tay đang lệch hướng cán: xoay lại cho khít
    if (!spot && n.d <= (thin ? .07 : .12) * sc && !askew) { grabObject(q, index, actor, joint, t, { handPreset: hand }); attachHere(q, actor, joint, index, t, tf); return { text: `${HANDS[side]} cầm ${name}, vật đi theo tay` }; }
    if (g.far <= .05 * sc /* thiếu vài phân thì vẫn với hết tay ra cầm, đừng để vật bay vào tay */ && (spot || !g.blocked) && t > 1.5 / q.fps) { arrive(q, { actor, side, t, index, g, tf, stay: hand === 'relaxed' }); mark(spot || spotOf(g, tf)); applyHand(q, actor, side, hand, t); return { text: `${HANDS[side]} với tới cầm ${name}, vật đi theo tay`, reached: true }; }
    const S = t > .2 ? stoop(q, { actor, side, t, index, ...(spot ? { aim: { index, at: V.add(tf.pos, Q.rot(tf.q, spot.at)), seat: l => spotSeat(o, tf, spot, l, side, sc) } } : {}) }) : null; if (S) { const q0 = q; q.tracks = S.q.tracks; const up = hand === 'relaxed' && t + S.f < q.duration - .3 ? inFront(q0, S.g, l, side, sc, tf) : null; if (!up) arrive(q, { actor, side, t, index, g: S.g, tf, stay: hand === 'relaxed', slow: S.f }); else lift(q, { actor, side, t, index, g: S.g, tf, up, f: S.f, name, sc }); mark(spot || spotOf(S.g, tf)); applyHand(q, actor, side, hand, t); return { text: `${S.low ? 'Khom xuống' : 'Cúi người'} lấy ${name} bằng ${low(side)}`, reached: true, stoop: true }; }
    if (spot) { /* xa quá: vật vào tay, nhưng vẫn đúng mặt đã chọn */ const inv = Q.inv(g.q); grabObject(q, index, actor, joint, t, { handPreset: hand }); Object.assign(holdAt(q, index, t).key[1], { offset: Q.rot(inv, V.sub(tf.pos, g.pos)).map(v => +v.toFixed(4)), rot: Q.toEuler(Q.mul(inv, tf.q)).map(v => +(v / R).toFixed(2)), spot }); } else palmGrip(q, index, actor, side, t); return { text: g.far > .05 * sc ? `${name} ở xa ${cm(g.far)} cm nên đã đưa thẳng vào ${low(side)} · muốn tự với lấy thì cho nhân vật lại gần` : `Đã đưa ${name} thẳng vào ${low(side)}`, moved: true };
  }, 'carry');
}
/** Bắt đầu một quãng cầm mới lúc t rồi lo phần sau của nó: giữ nguyên lần thả đã có, nối với lần cầm sau, và nhả ra kịp lúc nếu tay này đã hẹn cầm món khác. */
function carryFrom(q, { actor, side, t, index }, make, mode) {
  const joint = side + '_wrist', cur = holdAt(q, index, t), nx = cur ? cur.next : carries(q, index).find(h => h.from > t + eps), stop = upNext(q, actor, side, t, index); let end = null, redo = null; if (cur && !cur.open && !cur.next) end = { t: cur.to, how: unrelease(q, cur) };
  if (nx) { const tail = nx.open || nx.next ? null : { t: nx.to, how: unrelease(q, nx) }; q = undo(q, nx.actor, nx.joint[0], { kind: 'carry', index, from: nx.from }); if (nx.actor === actor && nx.joint === joint) end = tail; else redo = { ...nx, tail }; } /* chính tay này cầm lại sau đó: nối thành một; tay khác cầm sau đó: thành lần đổi tay */
  const base = structuredClone(q), r = make(q), h = holdAt(q, index, t); h.key[1].log = { grab: logOf(base, q, index, t) }; let note = '';
  if (stop && stop.t < Math.min(end?.t ?? Infinity, redo?.from ?? Infinity)) { q = letGo(q, { actor, side, t: stop.t, how: isLight(q.objects[index], propTransform(q, index, t).size) ? 'fall' : 'stay' }).project; note = ` · thả ra lúc ${stop.t.toFixed(2)}s để kịp cầm ${stop.name}`; }
  else if (end && end.t > t + 1.5 / q.fps) q = letGo(q, { actor, side, t: end.t, how: end.how }).project; else if (redo && redo.from > t + 1.5 / q.fps) { q = grab(q, { actor: redo.actor, side: redo.joint[0], t: redo.from, index, mode: 'switch' }).project; if (redo.tail) q = letGo(q, { actor: redo.actor, side: redo.joint[0], t: redo.tail.t, how: redo.tail.how }).project; }
  return done(q, r.text + note, { mode, ...r, text: r.text + note });
}
// Tay phải cầm kiếm trước ngực; tay trái lấy đối xứng.
const READY = { clavicle: [0, 0, 0], shoulder: [-35, 0, 10], elbow: [-105, 0, 0], forearm: [0, 0, 0], wrist: [20, -40, -65] };
// Hai tay cùng giữ: tay này theo vật, vật theo tay kia. Mặc định giữ tới lúc tay kia thả.
function holdToo(q, { actor, side, t, index, h, bring, spot }) {
  const o = q.objects[index], name = objectName(o, index), joint = side + '_wrist', hand = OTHER[side]; if (!h || h.actor !== actor || h.joint !== hand + '_wrist') throw Error(`${name} phải đang ở ${low(hand)} thì ${low(side)} mới nắm thêm được`); if (!TWO_HANDS) throw Error('Bản này chưa giữ được một vật bằng hai tay');
  const base = structuredClone(q), nx = upNext(q, actor, side, t), short = d => Error(`${HANDS[side]} còn thiếu ${cm(d)} cm mới tới ${name} · đưa ${low(hand)} lại gần giữa người rồi bấm lại`);
  if (bring) { if (!isTool(o)) throw Error('Chỉ đồ có cán mới tự đưa ra trước ngực được'); keepArm(q, { actor, side: hand, t, name, pose: Object.fromEntries(Object.entries(READY).map(([j, v]) => [hand + '_' + j, hand === 'R' ? v : [v[0], -v[1] || 0, -v[2] || 0]])) }); syncHolds(q); }
  const l = evalPose(q, actor, t), g = spot ? spotSeat(o, propTransform(q, index, t), spot, l, side, l.bodyScale || 1) : bestSeat(q, o, index, l, side, palmOf(fk(l), hand, l.bodyScale || 1), t, .07); if (g.far > .07 * g.sc) throw short(g.far); if (g.blocked && !spot) throw Error(`Thân người chắn mất, ${low(side)} không vòng tới ${name} được · đưa ${low(hand)} ra trước ngực rồi bấm lại`);
  const { a, b, fade } = room(q, actor, joint, t, Math.min(h.open ? q.duration : h.to, nx?.t ?? Infinity), .22), inv = Q.inv(g.tf.q); (q.livePins ||= []).push({ actor, joint, from: a, to: b, target: g.pos, fade, rotation: g.q, second: true, spot: spot || spotOf(g, g.tf), reference: { kind: 'object', index, offset: Q.rot(inv, V.sub(g.pos, g.tf.pos)), rotation: Q.mul(inv, g.q) } });
  applyHand(q, actor, side, handFor(o, g, g.tf.size), t); q.livePins.at(-1).log = { grab: logOf(base, q, index, a + fade) }; const s = slack(q, actor, side, t), miss = V.len(V.sub(fk(evalPose(q, actor, t)).pos[joint], g.pos)); if (miss > .03 * g.sc) throw short(miss);
  return done(q, `${bring ? `Đã đưa ${name} ra trước ngực, hai` : 'Hai'} tay cùng giữ${bring ? '' : ' ' + name}${s ? ` · từ ${s.first.toFixed(2)}s ${low(side)} với không tới (hở ${cm(s.gap)} cm), kéo ngắn quãng cầm hoặc Giữ dáng ${low(hand)}` : ''}`, { mode: 'also', slack: s });
}
// Đưa tay tới đúng chỗ (lúc t là chạm), gắn vật vào tay, rồi cánh tay êm về chuyển động của chính nó (đồ to thì giữ nguyên dáng). Không đụng key nào của cánh tay.
function arrive(q, { actor, side, t, index, g, tf, stay, slow = .28 }) {
  const joint = side + '_wrist', { b, fade } = room(q, actor, joint, t, t, slow), f = Math.min(fade, b - t); (q.livePins ||= []).push({ actor, joint, from: t - f, to: t + f, target: g.pos, fade: f, rotation: g.q, toHand: index });
  if (stay) keepArm(q, { actor, side, t, pose: g.arm, name: objectName(q.objects[index], index) }); attachHere(q, actor, joint, index, t, tf);
}
// Cúi người ra với: lưng nghiêng thêm lean độ, xoay thêm twist độ, hông hạ thêm drop mét, đúng lúc t là nhiều nhất rồi trở về như cũ. Cộng lên key đang có; đứng yên thì chỉ thêm ba key mỗi trục.
function bend(q, actor, t, f, { lean = 0, twist = 0, drop = 0, hinge = 0, free = '', until }) {
  const te = until === undefined ? t : Math.max(t, snap(q, until)), last = te >= q.duration - eps, t0 = snap(q, Math.max(0, t - f)), t1 = last ? q.duration : snap(q, te + f), base = { ...q, tracks: q.tracks.map(x => x.actor === actor ? { ...x, keys: x.keys.slice() } : x) }, soft = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, w = x => x <= t ? soft((x - t0) / Math.max(1e-6, t - t0)) : x <= te || last ? 1 : t1 > te ? soft((t1 - x) / (t1 - te)) : 0;
  const put = (joint, axis, add) => { if (Math.abs(add) < 1e-4) return; const at = x => { const l = evalLocal(base, actor, x); return joint === '$root' ? l.pos['xyz'.indexOf(axis)] : (l.rot[joint] || [0, 0, 0])['xyz'.indexOf(axis)]; }; let x = q.tracks.find(y => y.actor === actor && y.joint === joint && y.axis === axis); const old = x?.keys || [], ins = old.filter(k => frameOf(q, k[0]) > frameOf(q, t0) && frameOf(q, k[0]) < frameOf(q, t1)), T = new Map(); for (const k of ins) T.set(frameOf(q, k[0]), [k[0], +(k[1] + add * w(k[0])).toFixed(4), ...k.slice(2)]);
    const n4 = v => +v.toFixed(4), add1 = x => { const fr = frameOf(q, x); if (!T.has(fr)) T.set(fr, [x, n4(at(x) + add * w(x)), 'smooth']); }; if (ins.length) for (let i = 1; i < 6; i++) add1(snap(q, t0 + (t1 - t0) * i / 6)); add1(t0); add1(t); if (te > t) add1(te); if (t1 > te) add1(t1);
    const keep = old.filter(k => !T.has(frameOf(q, k[0]))); if (!x) q.tracks.push(x = { actor, joint, axis, keys: [] }); x.keys = [...keep, ...T.values()].sort((a, b) => a[0] - b[0]); };
  put('spine', 'x', lean * .5); put('chest', 'x', lean * .5); put('spine', 'y', twist * .5); put('chest', 'y', twist * .5); put('neck', 'x', -(lean + hinge) * .2); for (const s of free) put(s + '_shoulder', 'x', -(lean + hinge) * .8); /* tay rảnh buông xuống theo sức nặng, không vểnh ra sau */ if (drop || hinge) { drop = Math.max(drop, hinge ? (.03 + .09 * Math.sin(hinge * R)) * (evalLocal(base, actor, t).bodyScale || 1) : 0); /* gập hông thì gối phải chùng một chút, không thì chân bị kéo khỏi sàn */ put('$root', 'y', -drop); put('hips', 'x', hinge); /* gập ở hông thì mông đưa ra sau cho cân; bàn chân khoá tại chỗ nên chân tự co theo */ const sc = evalLocal(base, actor, t).bodyScale || 1, yaw = evalLocal(base, actor, t).yaw * R, back = (.2 * Math.sin(hinge * R) + .12 * drop) * sc; put('$root', 'x', -Math.sin(yaw) * back); put('$root', 'z', -Math.cos(yaw) * back);
    for (const s of ['L', 'R']) { let x = q.tracks.find(y => y.actor === actor && y.joint === s + '_foot' && y.axis === 'contact'); if (!x) q.tracks.push(x = { actor, joint: s + '_foot', axis: 'contact', keys: [] }); const was = u => x.keys.filter(k => k[0] <= u + eps).at(-1)?.[1] || 0, a = was(t0), b = was(t1); x.keys = [...x.keys.filter(k => k[0] < t0 - eps || k[0] > t1 + eps), ...(a === 1 ? [] : [[t0, 1]]), ...(b === 1 || last ? [] : [[t1, b]])].sort((m, n) => m[0] - n[0]); } }
}
// Nhặt thùng, hộp thấp: chụp lên mặt trên, lòng bàn tay úp xuống. Đồ có cán, đồ mảnh thì không tính ở đây.
function topSeat(q, o, index, l, side, t) { const sc = l.bodyScale || 1, tf = propTransform(q, index, t), h = tf.size.map(v => Math.abs(v) / 2); if (isTool(o) || [...h].sort((a, b) => a - b)[1] <= .05) return null; const ups = [0, 1, 2].map(k => Q.rot(tf.q, [0, 1, 2].map(j => j === k ? 1 : 0))[1]), k = ups.findIndex(v => Math.abs(v) > .9); if (k < 0) return null; const sg = Math.sign(ups[k]), pt = Q.rot(Q.inv(tf.q), V.sub(palmOf(fk(l), side, sc), tf.pos)), e = pt.map((v, j) => j === k ? sg * h[k] : clamp(v, -Math.max(0, h[j] - .05), Math.max(0, h[j] - .05)) * .6); return { ...seat(l, side, { at: V.add(tf.pos, Q.rot(tf.q, e)), out: Q.rot(tf.q, [0, 1, 2].map(j => j === k ? sg : 0)) }, sc), tf, sc }; }
// Nhặt thùng xong đứng lên: dáng tay ôm thùng trước bụng, thùng vẫn thẳng đứng như lúc nằm dưới đất. l = tư thế khi chưa cúi.
function inFront(q, g, l, side, sc, tf) {
  const w = fk(l), yaw = Q.euler(0, l.yaw * R, 0), fwd = Q.rot(yaw, [0, 0, 1]), sg = side === 'L' ? 1 : -1; if (g.rod) return null; const deepOf = q => axes(q).reduce((m, a, k) => m + Math.abs(V.dot(a, fwd)) * Math.abs(tf.size[k]) / 2, 0), inv = Q.inv(tf.q), rel = Q.rot(inv, V.sub(g.pos, tf.pos)), rq = Q.mul(inv, g.q); let best = null; // vật ở trước bụng, vẫn thẳng đứng, không lấn vào người; được xoay quanh trục đứng cho thuận tay
  for (const turn of [0, 25, -25, 50, -50, 80, -80]) { const oq = Q.mul(Q.euler(0, turn * R, 0), tf.q), deep = deepOf(oq); for (const y of [-.24, -.32, -.14, -.42, -.05, .04]) for (const x of [.02, .1, .2]) for (const z of [0, .06]) { const at = V.add(w.pos.chest, Q.rot(yaw, [x * sg * sc, y * sc, (.17 + z) * sc + deep])), pos = V.add(at, Q.rot(oq, rel)), s = armTo(l, side, pos, Q.mul(oq, rq), sc); if (s.far > .005 * sc) continue; const cost = s.over * .02 + Math.max(0, s.bend - 40) * .01 + (s.blocked ? 1 : 0) + Math.abs(turn) * .003 + Math.abs(y + .24) * .6 + x * .4 + z; if (!best || cost < best.cost) best = { arm: s.arm, at, pos, oq, rel, rq, cost }; } } return best;
}
// Đưa tay tới theo hướng vuông góc với mặt đã chọn, chạm lúc t, rồi nâng vật lên trước bụng: vật đi thẳng, không nghiêng, không quệt gối. Chỗ nào nội suy lệch thì thêm key ở đó.
function lift(q, { actor, side, t, index, g, tf, up, f, name, sc }) {
  const joint = side + '_wrist', at = u => snap(q, t + f * u), fwd = Q.rot(Q.euler(0, evalLocal(q, actor, t).yaw * R, 0), [0, 0, 1]), want = x => { const u = clamp((x - t) / f, 0, 1), e = u * u * (3 - 2 * u), oq = Q.slerp(tf.q, up.oq, e), c = V.add(V.lerp(tf.pos, up.at, e), V.mul(fwd, .1 * Math.sin(Math.PI * u) * sc)); return { pos: V.add(c, Q.rot(oq, up.rel)), q: Q.mul(oq, up.rq) }; }, pose = x => { const k = want(x); return armTo(evalLocal(q, actor, x), side, k.pos, k.q, sc).arm; };
  const base = q.tracks, near = snap(q, t - f * .3), touchIn = armTo(evalLocal(q, actor, near), side, V.add(g.pos, V.mul(g.out, .07 * sc)), g.q, sc).arm, T = new Set([.17, .34, .5, .67, .84].map(u => at(u))), rows = () => [[snap(q, t - f), null], ...(near > t - f + .05 ? [[near, touchIn]] : []), [t, armTo(evalLocal({ ...q, tracks: base }, actor, t), side, g.pos, g.q, sc).arm], ...[...T].filter(x => x > t).sort((a, b) => a - b).map(x => [x, pose(x)]), [at(1), up.arm], [snap(q, Math.min(q.duration, at(1) + .25)), null]];
  for (let n = 0; n < 4; n++) { q.tracks = base.map(x => ({ ...x, keys: x.keys.slice() })); const L = rows(); armPath(q, actor, side, L); let more = 0; for (let x = t + 1 / q.fps; x < at(1); x += 1 / q.fps) { const w = fk(evalLocal(q, actor, x)), k = want(x); if (V.len(V.sub(w.pos[joint], k.pos)) < .02 * sc && Math.abs(Q.mul(Q.inv(k.q), w.q[joint])[3]) > .996) continue; const s = snap(q, x); if (![...L.map(r => r[0])].some(y => Math.abs(y - s) < 1.5 / q.fps)) { T.add(s); more++; } } if (!more) break; }
  attachHere(q, actor, joint, index, t, tf); keepArm(q, { actor, side, t: at(1), up: Math.max(1 / q.fps, f * .2), pose: up.arm, name });
}
// Cánh tay để cổ tay tới đúng pos và bàn tay xoay đúng hướng q.
function armTo(l, side, pos, q, sc) {
  const W = side + '_wrist', S = side + '_shoulder', El = side + '_elbow', base = fk(l), r = solveHinge(base, l, S, El, W, pos, null, V.sub(base.pos[El], base.pos[S]), -1), n = r ? fk({ ...l, rot: { ...l.rot, ...r } }) : base, g = Q.mul(Q.inv(n.q[El]), q), y = wrapDeg(2 * Math.atan2(g[1], g[3]) / R), sp = twistSpec(side + '_forearm'), P = n.pos;
  return { arm: { ...armOf(l, side), ...(r ? { [S]: r[S].map(v => +v.toFixed(2)), [El]: r[El].map(v => +v.toFixed(2)) } : {}), [side + '_forearm']: [0, +y.toFixed(2), 0], [W]: Q.toEuler(Q.mul(Q.inv(Q.euler(0, y * R, 0)), g)).map(v => +(v / R).toFixed(2)) }, over: Math.max(0, Math.abs(wrapDeg(y - sp.c)) - sp.r), bend: 2 * Math.acos(Math.min(1, Math.hypot(g[1], g[3]))) / R, far: V.len(V.sub(pos, base.pos[S])) - armReach(base, side), blocked: Math.min(apart(P.hips, P.spine, P[El], P[W]), apart(P.spine, P.chest, P[El], P[W])) < .1 * sc };
}
// Đường nâng: tay đi qua các dáng đã tính ở giữa, vật vẫn thẳng đứng và ở trước đầu gối. rows = [[giây, dáng tay | null = như cũ], …]; key cũ của cánh tay trong khoảng này được cất vào nhật ký.
function armPath(q, actor, side, rows) { const base = { ...q, tracks: q.tracks.map(x => x.actor === actor ? { ...x, keys: x.keys.slice() } : x) }, f0 = frameOf(q, rows[0][0]), f1 = frameOf(q, rows.at(-1)[0]); for (const j of ['clavicle', 'shoulder', 'elbow', 'forearm', 'wrist'].map(n => side + '_' + n)) { let was = null; const V3 = rows.map(([t, arm]) => { const v = arm?.[j] || evalLocal(base, actor, t).rot[j] || [0, 0, 0]; return was = nearAngles(v, was); }); if (V3.every(v => v.every(x => Math.abs(x) < .01))) continue; ['x', 'y', 'z'].forEach((axis, i) => { let x = q.tracks.find(y => y.actor === actor && y.joint === j && y.axis === axis); if (!x) q.tracks.push(x = { actor, joint: j, axis, keys: [] }); x.keys = [...x.keys.filter(k => frameOf(q, k[0]) < f0 || frameOf(q, k[0]) > f1), ...rows.map(([t], n) => [t, +V3[n][i].toFixed(2), n && n < rows.length - 1 ? 'flow' : 'smooth'])].sort((a, b) => a[0] - b[0]); }); } }
/** Tay với chưa tới: tìm cách cúi / khom gối nhẹ nhất mà lấy được vật. Trả {q, g, f} hoặc null. Đang đi thì chỉ cúi, không khom gối. aim = {at, seat(l)} khi người dùng chọn sẵn chỗ; until = giữ dáng cúi tới lúc đó (đặt tay). */
function stoop(q, { actor, side, t, index, aim, until }) {
  const o = aim ? null : q.objects[index], l0 = evalLocal(q, actor, t), l1 = evalLocal(q, actor, Math.min(q.duration, t + .1)), lb = evalLocal(q, actor, Math.max(0, t - .1)), sc = l0.bodyScale || 1, still = V.len(V.sub(l1.pos, lb.pos)) < .05, w = fk(evalPose(q, actor, t)), n = aim || nearest(o, propTransform(q, index, t), w.pos.chest), c = Q.rot(Q.inv(Q.euler(0, l0.yaw * R, 0)), V.sub(n.at, w.pos.chest)), turn = Math.atan2(c[0], c[2]) / R; if (Math.hypot(c[0], c[2]) > 1.25 * sc || Math.abs(turn) > 100) return null;
  const twist = clamp(turn + (side === 'L' ? -12 : 12), -38, 38), L = []; for (const drop of still ? [0, .12, .24, .36, .48, .56] : [0]) for (const lean of [8, 18, 30, 42, 54, 60]) for (const hinge of still ? [0, .5, 1] : [0]) L.push({ lean, twist, free: gripState(q, actor, OTHER[side], t) ? '' : OTHER[side], drop: drop * sc, hinge: hinge * lean * 1.15, cost: lean / 66 + hinge * lean / 110 + drop * (n.at[1] < .5 * sc ? 1.25 : 2.6) /* bàn, ghế thì cúi người, thấp hơn nữa mới khom gối */ }); L.sort((a, b) => a.cost - b.cost);
  // cúi mà đầu, ngực chui vào tường, bàn, sàn… thì không tính
  const thing = o || (aim.index >= 0 ? q.objects[aim.index] : null), bump = w => { const head = V.add(w.pos.head, Q.rot(w.q.head, [0, .09 * sc, .03 * sc])); if (head[1] < .13 * sc) return true; if (!thing || isTool(thing)) return false; const tf = propTransform(q, o ? index : aim.index, t); return nearest(thing, tf, head).d < .125 * sc || nearest(thing, tf, w.pos.chest).d < .1 * sc; };
  for (const b of L) { const f = Math.min(.34 + .42 * b.cost, t, Math.max(.2, q.duration - t)), d = structuredClone(q); if (f < .15) return null; bend(d, actor, t, f, { ...b, until }); const lt = evalPose(d, actor, t); let g = aim ? aim.seat(lt) : topSeat(d, o, index, lt, side, t) || bestSeat(d, o, index, lt, side, null, t); if (g.far <= .035 * sc && (aim || !g.blocked) && !bump(fk(lt))) return { q: d, g, f, low: b.drop > .2 * sc }; } return null;
}
// Hai tay đang ở xa nhau: tay đang cầm đưa vật tới chỗ tay kia với được (trước ngực; hai người thì ở giữa hai người), đúng lúc t là gặp. Trả về cảnh mới, hoặc null nếu không có chỗ nào vừa.
function meet(q, k) {
  if (k.h.actor === k.actor) return meetAt(q, k); for (const lean of [0, 14, 28, 42]) { const c = structuredClone(q); if (lean) for (const id of [k.actor, k.h.actor]) bend(c, id, k.t, Math.min(.55, k.t, Math.max(.2, q.duration - k.t)), { lean }); const m = meetAt(c, k, lean); if (m) return m; } return null;
}
function meetAt(q, { actor, side, t, index, h, giver }, lean = 0) {
  const o = q.objects[index], joint = giver + '_wrist', lg = evalPose(q, h.actor, t), lr = h.actor === actor ? lg : evalPose(q, actor, t), wg = fk(lg), wr = h.actor === actor ? wg : fk(lr), sc = lg.bodyScale || 1, sr = lr.bodyScale || 1, sg = side === 'L' ? 1 : -1, C = wg.pos.chest, spots = [];
  if (h.actor === actor) for (const [x, y, z] of [[.04, -.12, .34], [.1, -.2, .36], [.02, 0, .38], [.12, -.05, .32], [.06, -.3, .34], [.16, -.15, .28], [0, -.2, .44]]) spots.push(V.add(C, Q.rot(wg.q.chest, [x * sg * sc, y * sc, z * sc])));
  else { const m = V.mul(V.add(C, wr.pos.chest), .5); if (V.len(V.sub(C, wr.pos.chest)) > .66 * (sc + sr)) return null; for (const y of lean ? [-.05, -.18, .08] : [-.12, -.25, 0]) spots.push([m[0], m[1] + y * sc, m[2]]); }
  let best = null; for (const m of spots) {
    const c = structuredClone(q); let r; try { r = room(c, h.actor, joint, t, t, .45); } catch { return null; } const f = Math.min(r.fade, r.b - t), hand = V.norm(V.sub(m, wg.pos[giver + '_elbow'])), goal = V.sub(m, V.mul(hand, .08 * sc)); if (f < 2.5 / c.fps) return null;
    (c.livePins ||= []).push({ actor: h.actor, joint, from: t - f, to: t + f, target: goal, fade: f, rotation: null, toHand: index }); for (const n of c.notes || []) if (n.hold?.grip && n.actor === h.actor && n.hold.parts[0] === giver + '_arm' && n.t < t && n.until > t) { n.until = t; n.hold.out = Math.min(f, t - n.t - (n.hold.in || 0)); } const w = fk(evalPose(c, h.actor, t)); if (V.len(V.sub(w.pos[joint], goal)) > .04 * sc) continue; c.livePins.at(-1).rotation = w.q[joint]; /* bàn tay xoay dần tới hướng này: tay đang duỗi thẳng mà để tự do thì cổ tay lật, vật vung mạnh */
    const l = h.actor === actor ? evalPose(c, actor, t) : lr, g = bestSeat(c, o, index, l, side, palmOf(w, giver, sc), t); if (g.far > .02 * g.sc) continue; /* tay sát người thì chỉ xếp sau (cost), vẫn hơn để vật nhảy */ if (!best || g.cost < best.cost) best = { cost: g.cost, q: c };
  } return best?.q || null;
}
// Chuyển vật từ tay khác sang tay này: tay với tới đúng chỗ vật đang ở, vật đổi tay mà không giật.
function handOver(q, { actor, side, t, index, h }) {
  const o = q.objects[index], name = objectName(o, index), giver = /^[LR]_wrist$/.test(h.joint) ? h.joint[0] : null, tf0 = propTransform(q, index, t);
  if (t <= h.from + 1.5 / q.fps && giver) return grab(undo(q, h.actor, giver, { kind: 'carry', index, from: h.from }), { actor, side, t, index }); /* vừa cầm đúng lúc này: cầm thẳng bằng tay này */
  return carryFrom(q, { actor, side, t, index }, q => {
    let tf = tf0, met = false; const try1 = bestSeat(q, o, index, evalPose(q, actor, t), side, giver ? palmOf(fk(evalPose(q, h.actor, t)), giver, 1) : fk(evalPose(q, h.actor, t)).pos[h.joint], t); if (giver && t >= 3 / q.fps && (try1.far > .02 * try1.sc || try1.blocked)) { const m = meet(q, { actor, side, t, index, h, giver }); if (m) { q.livePins = m.livePins; q.tracks = m.tracks; if (m.notes) q.notes = m.notes; tf = propTransform(q, index, t); met = true; } }
    const l = evalPose(q, actor, t), w = fk(evalPose(q, h.actor, t)), g = bestSeat(q, o, index, l, side, giver ? palmOf(w, giver, l.bodyScale || 1) : w.pos[h.joint], t), far = g.far > .05 * g.sc || t < 1.5 / q.fps, hand = handFor(o, g, g.tf.size), mates = helpers(q, h);
    if (far) { setAttach(q, index, t, { to: actor, joint: side + '_wrist', offset: [0, 0, 0], rot: [0, 0, 0] }); palmGrip(q, index, actor, side, t, { handPreset: null }); } else arrive(q, { actor, side, t, index, g, tf, stay: hand === 'relaxed' });
    for (const c of mates) if (c.to > t + c.fade) c.to = snap(q, t + c.fade); applyHand(q, actor, side, hand, t); if (giver) applyHand(q, h.actor, giver, 'relaxed', snap(q, Math.min(q.duration, t + .12)));
    return { text: far ? `${name} đã nhảy thẳng sang ${low(side)}${g.far > 0 ? ` vì tay còn thiếu ${cm(g.far)} cm mới tới` : ''} · ${h.actor === actor ? 'đưa hai tay lại gần' : 'cho hai người đứng gần nhau, dưới 1,3 m,'} rồi làm lại cho mượt` : `${name} đã chuyển sang ${low(side)}${h.actor !== actor ? ` của ${actor}` : ''}${met ? h.actor === actor ? ', hai tay gặp nhau trước ngực' : ', hai người đưa tay ra gặp nhau' : ''}`, moved: far, met };
  }, 'switch');
}

// ---------- đặt tay lên ----------
const putOf = c => ({ on: c.reference ? c.reference.kind === 'object' ? { kind: 'object', index: c.reference.index } : { kind: 'actor', actor: c.reference.actor, joint: c.reference.joint, name: c.put.name } : null, spot: c.put.spot });
function frameOn(q, on, t) { if (!on) return { pos: [0, 0, 0], q: [0, 0, 0, 1] }; if (on.kind === 'object') return propTransform(q, on.index, t); const w = fk(evalPose(q, on.actor, t)); return { pos: w.pos[on.joint], q: w.q[on.joint] }; }
/** Điểm bấm trên người khác hay trên sàn → spot trong hệ trục của khớp đó (on) hoặc của cảnh (on = null). */
export function spotOn(p, on, t, point, normal) { if (on?.kind === 'object') return spotAt(p, on.index, t, point, normal); const f = frameOn(p, on, t), inv = Q.inv(f.q); return { at: r5(Q.rot(inv, V.sub(point, f.pos))), out: r5(Q.rot(inv, V.norm(normal))) }; }
/**
 * Đặt tay lên: on = null là sàn, {kind:'object', index} là đồ vật, {kind:'actor', actor, joint} là người khác. spot = chỗ đặt trong hệ trục của thứ đó.
 * Tay giữ nguyên chỗ ấy (vật, người dời thì tay theo) từ giây t tới until; bỏ trống until = tới lúc bấm Thả. Với không tới thì cúi, khom gối và giữ dáng đó tới lúc rời tay.
 */
export function place(p, { actor, side, t, on = null, spot, until }) {
  if (!HANDS[side]) throw Error('Chọn tay trái hoặc tay phải'); if (!spot) throw Error('Chưa chọn chỗ đặt tay'); if (on?.kind === 'actor' && on.actor === actor) throw Error('Chọn sàn, đồ vật hoặc người khác · tay đặt lên chính người mình thì dùng Giữ dáng'); let q = structuredClone(p); t = snap(q, t); const joint = side + '_wrist', now = gripState(q, actor, side, t); if (now) { if (now.kind === 'carry' || now.kind === 'also') throw Error(`${HANDS[side]} đang cầm ${now.name} · bấm Thả trước`); q = undo(q, actor, side, now); } tidy(q);
  const o = on?.kind === 'object' ? q.objects?.[on.index] : null; if (on?.kind === 'object') { if (!o) throw Error('Không có vật này'); const h = holdAt(q, on.index, t); if (h?.actor === actor) { if (h.joint === joint) throw Error('Tay này đang cầm vật đó'); return holdToo(q, { actor, side, t, index: on.index, h, spot }); } }
  const base = structuredClone(q), F = frameOn(q, on, t), l = evalPose(q, actor, t), sc = l.bodyScale || 1, name = o ? objectName(o, on.index) : on ? on.name || on.actor : 'sàn', fixed = { at: V.add(F.pos, Q.rot(F.q, spot.at)), out: Q.rot(F.q, spot.out), spin: spot.spin || 0 }, seatOf = l => o ? spotSeat(o, F, spot, l, side, sc) : { ...seat(l, side, fixed, sc), sc };
  let g = seatOf(l), f = .28, S = null; const nx = upNext(q, actor, side, t), root = x => evalLocal(q, actor, x).pos, goal = x => { const u = frameOn(q, on, x); return V.add(u.pos, Q.rot(u.q, spot.at)); }, gap0 = V.sub(goal(t), root(t)); let end = Math.min(until ?? q.duration, nx ? nx.t : Infinity, q.duration), why = nx && end === nx.t ? `cầm ${nx.name}` : '';
  for (let x = t + .1; x < end; x += .1) if (V.len(V.sub(V.sub(goal(x), root(x)), gap0)) > .3 * sc) { end = snap(q, Math.max(t + .1, x - .1)); why = 'người đi khỏi tầm tay'; break; }
  if (g.far > .02 * sc) { S = t > .2 ? stoop(q, { actor, side, t, aim: { index: o ? on.index : -1, at: fixed.at, seat: seatOf }, until: end }) : null; if (!S) throw Error(t <= .2 ? 'Sát đầu cảnh quá, chưa kịp cúi tới · đặt tay từ giây 0,5 trở đi' : `${HANDS[side]} không với tới chỗ đó trên ${name} dù đã cúi hết tầm · cho nhân vật lại gần, quay mặt về phía đó, hoặc dùng ${low(OTHER[side])}`); q.tracks = S.q.tracks; g = S.g; f = S.f; }
  const { a, b, fade } = room(q, actor, joint, t, end, f), inv = Q.inv(F.q); (q.livePins ||= []).push({ actor, joint, from: a, to: b, target: g.pos, fade, rotation: g.q, ...(on ? { reference: { ...(o ? { kind: 'object', index: on.index } : { kind: 'actor', actor: on.actor, joint: on.joint }), offset: Q.rot(inv, V.sub(g.pos, F.pos)), rotation: Q.mul(inv, g.q) } } : {}), put: { name, spot: structuredClone(spot) } });
  applyHand(q, actor, side, g.rod ? 'fist' : 'open', t); if (end < q.duration - eps) applyHand(q, actor, side, 'relaxed', snap(q, Math.min(q.duration, end + .15))); q.livePins.at(-1).log = { grab: logOf(base, q, pinIndex(q.livePins.at(-1)), a + fade) };
  return done(q, `${HANDS[side]} ${g.rod ? 'nắm' : 'đặt lên'} ${name}${S ? S.low ? ', người khom xuống' : ', người cúi tới' : ''}, giữ tới lúc ${why || (until === undefined ? 'bấm Thả' : `${end.toFixed(2)}s`)}`, { mode: 'put', stoop: !!S, end });
}
/** Chỗ đang cầm / đang đặt của quãng s (gripState): spot, hoặc null nếu cầm theo kiểu tự động trong lòng bàn tay. */
export function spotNow(p, s) { if (!s) return null; if (s.kind === 'carry') return s.hold.key[1].spot || null; const c = p.livePins[s.pin]; return c.put?.spot || c.spot || null; }
/** Đổi mặt cầm, chỗ cầm, xoay bàn tay của quãng cầm đang có ở giây `at`: lúc cầm, lúc thả, kiểu thả, tay thứ hai đều giữ nguyên. */
export function adjust(p, { actor, side, at, spot }) {
  const s = gripState(p, actor, side, at); if (!s) throw Error('Ở giây này tay không cầm gì'); const last = s.to >= p.duration - eps;
  if (s.kind === 'put') return place(undo(p, actor, side, s), { ...putOf(p.livePins[s.pin]), actor, side, t: s.from, spot, until: last ? undefined : s.to });
  if (s.kind !== 'carry') { const r = grab(p, { actor, side, t: s.from, index: s.index, mode: s.kind === 'also' ? 'also' : 'stick', spot }); if (last || r.mode === 'put' && r.end <= s.to) return r; const g = gripState(r.project, actor, side, s.from); return { ...moveRelease(r.project, { actor, side, at: g.from, t: s.to }), text: r.text }; }
  const h = s.hold, mates = helpers(p, h).map(c => ({ t: touch(c), side: c.joint[0], spot: c.spot, to: span(p, c)[1] })), tail = []; for (let x = h.next; x; x = x.next) tail.push(x); const lastHold = tail.at(-1) || h, how = lastHold.open ? null : unrelease(structuredClone(p), lastHold) || 'stay';
  let r = grab(p, { actor, side, t: s.from, index: s.index, mode: 'carry', spot }), q = r.project; const say = r.text; for (const x of tail) q = grab(q, { actor: x.actor, side: x.joint[0], t: x.from, index: s.index, mode: 'switch', spot: x.key[1].spot }).project; if (how) q = letGo(q, { actor: lastHold.actor, side: lastHold.joint[0], t: lastHold.to, how }).project;
  let lost = 0; for (const m of mates) try { q = grab(q, { actor, side: m.side, t: m.t, index: s.index, mode: 'also', ...(m.spot ? { spot: m.spot } : {}) }).project; const g = gripState(q, actor, m.side, m.t); if (g && g.to > m.to + 1.5 / q.fps) q = moveRelease(q, { actor, side: m.side, at: g.from, t: m.to }).project; } catch { lost++; }
  return { ...r, project: q, text: say + (lost ? ` · ${low(OTHER[side])} không còn với tới nên đã buông` : '') };
}

// ---------- dời, bỏ, thả ----------
/** Dời lúc thả của một quãng cầm tới giây t (kéo mép phải trên timeline); kiểu thả giữ nguyên. */
export function moveRelease(p, { actor, side, at, t }) {
  let q = structuredClone(p); t = snap(q, t); const s = gripState(q, actor, side, at); if (!s) throw Error('Không còn quãng cầm này'); if (t <= s.from + 1.5 / q.fps) throw Error('Quãng cầm quá ngắn'); const stop = upNext(q, actor, side, Math.max(s.from, at), s.kind === 'carry' ? s.index : undefined); let why = ''; if (stop && t > stop.t) { t = stop.t; why = ` · sau đó tay này cầm ${stop.name}`; }
  if (s.kind === 'put') { const c = q.livePins[s.pin]; const r = place(undo(q, actor, side, s), { ...putOf(c), actor, side, t: s.from, until: t >= q.duration - eps ? undefined : t }); return { ...r, text: `${HANDS[side]} đặt lên ${s.name} tới ${t.toFixed(2)}s${why}` }; }
  if (s.kind !== 'carry') { const c = q.livePins[s.pin], m = c.second ? mainOf(q, c) : null; if (m && !m.open) t = Math.min(t, m.to); if (t >= q.duration - eps) { unpin(q, c, false); c.to = q.duration; } else endPin(q, c, t); return done(q, `${HANDS[side]} giữ ${s.name} tới ${t.toFixed(2)}s${why}`, s); }
  const h = s.hold, nx = h.next; if (nx) { const other = nx.joint[0]; if (t >= nx.to - 1.5 / q.fps) throw Error(`Không kéo qua lúc ${low(other)} thả ${s.name}`); const end = nx.open || nx.next ? null : { t: nx.to, how: unrelease(q, nx) }; q = undo(q, nx.actor, other, { kind: 'carry', index: s.index, from: nx.from }); q = grab(q, { actor: nx.actor, side: other, t, index: s.index, mode: 'switch' }).project; if (end) q = letGo(q, { actor: nx.actor, side: other, t: end.t, how: end.how }).project; return done(q, `${s.name} chuyển sang ${low(other)} lúc ${t.toFixed(2)}s`, s); }
  for (const c of helpers(q, h)) if (Math.abs(span(q, c)[1] - h.to) < 1.5 / q.fps) { unpin(q, c, false); c.to = q.duration; } /* hai tay thả cùng lúc thì dời cùng nhau */
  const how = unrelease(q, h) || 'stay'; if (t >= q.duration - eps) return done(q, `${HANDS[side]} cầm ${s.name} tới hết cảnh`, s); const r = letGo(q, { actor, side, t, how }); return done(r.project, `${HANDS[side]} cầm ${s.name} tới ${t.toFixed(2)}s${why}`, s);
}
/** Bỏ hẳn một quãng cầm: vật, ngón tay, cánh tay về y như trước khi cầm. */
export function removeGrip(p, { actor, side, at }) { const s = gripState(p, actor, side, at); if (!s) throw Error('Không còn quãng cầm này'); return done(undo(p, actor, side, s), `Đã bỏ lần ${low(side)} cầm ${s.name}`, s); }
// Một khoá thôi giữ ở giây t: trước đó vẫn giữ chặt, sau đó rời ra êm và ngón tay thả lỏng.
function endPin(q, c, t) {
  const start = touch(c); unpin(q, c, false); c.to = Math.min(q.duration, snap(q, t + Math.min(Math.max(c.fade, .1), .22))); const next = pinsOf(q, c.actor, c.joint).filter(x => x !== c && x.from > c.from).reduce((m, x) => Math.min(m, x.from), Infinity); c.to = Math.max(t + 1 / q.fps, Math.min(c.to, next - 1 / q.fps)); c.to = Math.min(c.to, q.duration);
  if (c.to - t < c.fade) { c.fade = Math.max(0, c.to - t); c.from = start - c.fade; } const b = structuredClone(q); applyHand(q, c.actor, c.joint[0], 'relaxed', snap(q, Math.min(q.duration, t + .15))); Object.assign(c.log ||= {}, { drop: logOf(b, q, pinIndex(c), t), len: t - touch(c) });
}
/** Thả thứ tay này đang cầm lúc t. how: stay = để yên tại chỗ, fall = rơi xuống sàn, throw = văng theo đà tay, pass = tay này buông còn tay kia giữ tiếp. Vật đang ở cả hai tay thì hai tay cùng thả. */
export function letGo(p, { actor, side, t, how = 'stay' }) {
  let q = structuredClone(p); t = snap(q, t); const s = gripState(q, actor, side, t); if (!s) throw Error(`${HANDS[side]} đang không cầm gì ở giây này`); if (t <= s.from + .5 / q.fps) return done(undo(q, actor, side, s), `Đã bỏ lần cầm ${s.name}`, { ...s });
  if (s.kind === 'put') { const c = q.livePins[s.pin], r = place(undo(q, actor, side, s), { ...putOf(c), actor, side, t: s.from, until: t }); return { ...r, ...s, text: `${HANDS[side]} rời khỏi ${s.name}` }; }
  if (s.kind !== 'carry') { endPin(q, q.livePins[s.pin], t); return done(q, `${HANDS[side]} buông ${s.name}${s.kind === 'also' ? `, ${low(OTHER[side])} vẫn cầm` : ''}`, { ...s }); }
  let h = s.hold; const mate = helpers(q, h).find(c => { const [from, to] = span(q, c); return t >= from - eps && (t < to - eps || to >= q.duration - eps); });
  if (how === 'pass') {
    if (!mate) throw Error(`${HANDS[OTHER[side]]} chưa nắm ${s.name}`); return carryFrom(q, { actor, side: OTHER[side], t, index: s.index }, q => {
      const c = helpers(q, holdAt(q, s.index, t)).find(x => x.from === mate.from), o = q.objects[s.index], tf = propTransform(q, s.index, t); if (handFor(o, {}, tf.size) === 'relaxed') keepArm(q, { actor, side: OTHER[side], t, pose: armOf(evalPose(q, actor, t), OTHER[side]), name: s.name }); attachHere(q, actor, c.joint, s.index, t, tf); c.to = Math.min(q.duration, snap(q, t + Math.max(c.fade, .1))); applyHand(q, actor, side, 'relaxed', snap(q, Math.min(q.duration, t + .12))); return { text: `${HANDS[side]} buông, ${low(OTHER[side])} giữ tiếp ${s.name}` };
    }, 'pass');
  }
  while (h.next) { q = undo(q, h.next.actor, h.next.joint[0], { kind: 'carry', index: s.index, from: h.next.from }); h = again(q, h); } unrelease(q, h); h = again(q, h); // đã định thả / đổi tay muộn hơn: bỏ
  for (const c of helpers(q, h)) if (span(q, c)[1] > t - eps) endPin(q, c, t); const base = structuredClone(q); if (how === 'stay') releaseObject(q, s.index, t); else dropObject(q, s.index, t, { fling: how === 'throw' });
  h = again(q, h); h.key[1].log = { ...(h.key[1].log || {}), drop: logOf(base, q, s.index, t), how }; return done(q, { stay: `Đã thả ${s.name}, vật đứng yên tại chỗ`, fall: `Đã thả ${s.name} rơi xuống sàn`, throw: `Đã ném ${s.name} theo đà tay` }[how] + (mate ? ' · cả hai tay cùng thả' : ''), { ...s });
}
