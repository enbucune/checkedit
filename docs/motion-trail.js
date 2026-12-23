// RC21.139 · Đường chuyển động sửa được: đầu, hông, hai tay, hai chân để lại đường đi; kéo một điểm trên đường = sửa dáng ở đúng khung đó.
// Dữ liệu thuần (chạy trong trình duyệt và Node). Kết quả ghi thành key FK bình thường, khúc ngoài hai key kề không đổi (independent-keys.js).
import { evalPose, evalLocal, fk, contactAt, isContactTrack, ankleHeight, Q, V } from './core.js';
import { readGoal, setPrecisionGoal } from './precision.js';

// goal = khớp mà bộ giải IK kéo, joint = điểm vẽ đường, keys = khớp có key thì điểm đó là keyframe (hình thoi)
export const TRAILS = {
  head: { label: 'Đầu', joint: 'head', goal: 'spine', keys: /^(spine|chest|neck|head)$/, color: '#c9c6ff' },
  hips: { label: 'Hông', joint: 'hips', goal: 'hips', keys: /^(\$root|hips)$/, color: '#ffe08a' },
  L_hand: { label: 'Tay trái', joint: 'L_wrist', goal: 'L_wrist', keys: /^L_(clavicle|shoulder|elbow|forearm|wrist)$/, color: '#ff8f8f' },
  R_hand: { label: 'Tay phải', joint: 'R_wrist', goal: 'R_wrist', keys: /^R_(clavicle|shoulder|elbow|forearm|wrist)$/, color: '#67e0a0' },
  L_foot: { label: 'Chân trái', joint: 'L_ankle', goal: 'L_ankle', keys: /^L_(hip|knee|ankle)$/, color: '#ff6b6b' },
  R_foot: { label: 'Chân phải', joint: 'R_ankle', goal: 'R_ankle', keys: /^R_(hip|knee|ankle)$/, color: '#36c37c' },
};
const frameOf = (p, t) => Math.round(t * p.fps), isPose = tr => !['contact', 'preset', 'attach'].includes(tr.axis);
/** Các khung có key của một phần thân. */
export function trailKeys(p, id, part) { const re = TRAILS[part].keys, out = new Set(); for (const tr of p.tracks) if (tr.actor === id && isPose(tr) && re.test(tr.joint)) for (const k of tr.keys) out.add(frameOf(p, k[0])); return [...out].sort((a, b) => a - b); }
/** Vị trí cả sáu điểm tại một khung. */
export function trailPoint(p, id, frame) { const w = fk(evalPose(p, id, Math.min(p.duration, frame / p.fps))).pos, o = {}; for (const k in TRAILS) o[k] = w[TRAILS[k].joint].slice(); return o; }

// Mũi chân và gót của một bàn chân tại khung k.
function sole(p, id, side, k) { const l = evalPose(p, id, Math.min(p.duration, k / p.fps)), w = fk(l), a = w.pos[side + '_ankle'], sc = l.bodyScale || 1; return { sc, toe: w.pos[side + '_toe2_0'], heel: V.add(a, Q.rot(w.q[side + '_ankle'], [0, -ankleHeight(l), -.046 * sc])) }; }
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Bước chân đang đặt xuống tại khung f: [khung gót chạm, khung mũi rời đất], hoặc null nếu chân đang trên không / không có khoá chân. */
export function footStep(p, id, part, f) {
  if (!part.endsWith('_foot')) return null; const side = part[0], tr = p.tracks.find(t => t.actor === id && isContactTrack(t) && t.joint[0] === side); if (!tr) return null; const last = frameOf(p, p.duration), lock = k => contactAt(tr.keys, k / p.fps + 1e-6);
  const near = k => { const s = sole(p, id, side, k); return Math.min(s.toe[1], s.heel[1]) < .025 * s.sc; }; let k = f; // gót vừa nhấc / vừa chạm: tìm lần khoá sát đó
  if (!lock(k)?.on) { if (!near(f)) return null; k = -1; for (let d = 1; d <= Math.round(.4 * p.fps) && k < 0; d++) for (const x of [f - d, f + d]) if (x >= 0 && x <= last && lock(x)?.on) { const a = sole(p, id, side, x), b = sole(p, id, side, f); if ((x < f ? flat(a.toe, b.toe) : flat(a.heel, b.heel)) < .02 * a.sc) { k = x; break; } } if (k < 0) return null; }
  let a = k, b = k; while (a > 0 && lock(a - 1)?.on) a--; while (b < last && lock(b + 1)?.on) b++; const s0 = sole(p, id, side, k), most = Math.round(.5 * p.fps);
  for (let n = 0; n < most && b < last; n++) { const s = sole(p, id, side, b + 1); if (flat(s.toe, s0.toe) > .02 * s0.sc || s.toe[1] > .035 * s0.sc) break; b++; } for (let n = 0; n < most && a > 0; n++) { const s = sole(p, id, side, a - 1); if (flat(s.heel, s0.heel) > .02 * s0.sc || s.heel[1] > .035 * s0.sc) break; a--; }
  return [a, b];
}
/** Đổi GIỜ của một keyframe trên đường (df khung, âm = sớm hơn), tư thế giữ nguyên. Chỉ key của phần thân đó dời, và không vượt qua key kề. */
export function retimeTrail(p, id, part, frame, df) {
  const T = TRAILS[part], K = trailKeys(p, id, part), i = K.indexOf(frame); if (i < 0) throw Error('Chỗ này chưa có keyframe để đổi giờ'); if (footStep(p, id, part, frame)) throw Error('Chân đang đặt trên sàn ở khung này nên không đổi giờ riêng được');
  const lo = i ? K[i - 1] + 1 : 0, hi = i < K.length - 1 ? K[i + 1] - 1 : frameOf(p, p.duration), to = Math.max(lo, Math.min(hi, frame + df));
  return { to, lo, hi, tracks: to === frame ? p.tracks : p.tracks.map(tr => tr.actor !== id || !isPose(tr) || !T.keys.test(tr.joint) || !tr.keys.some(k => frameOf(p, k[0]) === frame) ? tr : { ...tr, keys: tr.keys.map(k => frameOf(p, k[0]) === frame ? [to / p.fps, ...k.slice(1, 3)] : k).sort((a, b) => a[0] - b[0]) }) };
}
/** Kéo mềm tự động: key dày (đi bộ, mocap) thì 0,25 giây, key thưa thì chỉ đúng key đang kéo. */
export function autoReach(p, id, part, frame) { const K = trailKeys(p, id, part), near = K.filter(k => k !== frame && Math.abs(k - frame) <= p.fps * .17).length; return near >= 2 ? .25 : 0; }
/**
 * Dời điểm của `part` tại `frame` một đoạn delta (m). reach = số giây hai bên cùng mềm theo (0 = chỉ khung này).
 * body = tay không với tới thì thân nghiêng rồi hông nhích theo. Trả về {tracks, frames: các khung đã sửa, missed: còn thiếu bao nhiêu mét vì tay / chân không với tới}.
 */
export function moveTrail(p, id, part, frame, delta, { reach = 0, ease = 'flow', floor = false, body = false } = {}) {
  const P = TRAILS[part]; if (!P) throw Error('Không có đường ' + part); if (!p.characters.some(c => c.id === id)) throw Error('Không tìm thấy nhân vật'); if (!delta.every(Number.isFinite)) throw Error('Vị trí không hợp lệ');
  const K = trailKeys(p, id, part), R = Math.round(reach * p.fps), foot = footStep(p, id, part, frame), a = foot ? foot[0] : frame, b = foot ? foot[1] : frame, w = new Map();
  // không kéo bàn chân, bàn tay chui xuống sàn (chỗ đang đứng thấp sẵn thì không thấp hơn nữa)
  if (floor && /_(foot|hand)$/.test(part)) { const l = evalLocal(p, id, frame / p.fps), y = fk(l).pos[P.joint][1], low = part.endsWith('_foot') ? ankleHeight(l) : .03 * (l.bodyScale || 1); delta = [delta[0], Math.max(delta[1], Math.min(0, low - y)), delta[2]]; }
  // chân đang bám đất: dời cả chỗ đặt chân (mọi key trong lần đặt đó) chứ không kéo lê một khung
  if (foot) { w.set(a, 1); for (const k of K) if (k >= a && k <= b) w.set(k, 1); } else w.set(frame, 1);
  if (R > 0) for (const side of [-1, 1]) { const list = side < 0 ? K.filter(k => k < a).reverse() : K.filter(k => k > b); for (const k of list) { const d = (side < 0 ? a - k : k - b) / R; if (d >= 1) break; if (part.endsWith('_foot') && footStep(p, id, part, k)) break; /* chân đã đặt xuống ở bước khác thì đứng yên */ w.set(k, (1 - d * d) ** 2); } }
  let q = p; const before = fk(evalLocal(p, id, frame / p.fps)).pos[P.joint], solve = (goal, t, d) => { const g = readGoal(q, id, goal, t); q = { ...q, tracks: setPrecisionGoal(q, id, goal, t, { ...g, target: V.add(g.target, d) }, { ease, keepFeet: true }).project.tracks }; };
  const frames = [...w.keys()].sort((x, y) => x - y);
  for (const f of frames) { const t = f / p.fps, d = V.mul(delta, w.get(f)); if (V.len(d) < 1e-6 && f !== frame) continue; const at = part === 'head' || body && part.endsWith('_hand') ? V.add(fk(evalLocal(q, id, t)).pos[P.joint], d) : null, rest = () => V.sub(at, fk(evalLocal(q, id, t)).pos[P.joint]); solve(P.goal, t, d);
    // đầu: lưng cong theo trước, còn thiếu bao nhiêu thì hông nhích theo (kéo đầu lên / xuống thì cả thân nhún)
    if (at && part === 'head') for (let n = 0; n < 2; n++) { const r = rest(); if (V.len(r) > .003) solve('hips', t, r); }
    // tay: quá tầm thì lưng vươn theo (tối đa 18 cm), rồi hông (tối đa 15 cm), sau đó tay với lại
    else if (at) for (const [g, most] of [['spine', .18], ['hips', .15]]) for (let n = 0; n < 2; n++) { const r = rest(), L = V.len(r); if (L < .01) break; solve(g, t, V.mul(r, Math.min(1, most / 2 / L))); solve(P.goal, t, rest()); } }
  // các key vừa cùng dời: bỏ vận tốc ghim giữa chúng để đường cong nối mượt lại; key đứng ngoài vẫn giữ vận tốc cũ
  if (frames.length > 1) { const moved = new Set(frames), old = new Map(p.tracks.map(t => [t.actor + '|' + t.joint + '|' + t.axis, t])); q = { ...q, tracks: q.tracks.map(tr => tr.actor !== id || !isPose(tr) || old.get(tr.actor + '|' + tr.joint + '|' + tr.axis) === tr ? tr : { ...tr, keys: tr.keys.map(k => k.length > 3 && moved.has(frameOf(p, k[0])) ? k.slice(0, 3) : k) }) }; }
  const after = fk(evalLocal(q, id, frame / p.fps)).pos[P.joint]; return { tracks: q.tracks, frames, missed: V.len(V.sub(V.add(before, delta), after)) };
}
