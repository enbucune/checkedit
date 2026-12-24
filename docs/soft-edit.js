// RC21.143 · Chỉnh bằng IK / xoay khớp ngay trong một động tác có sẵn (đi, chạy, đấm…): key của các động tác này nằm sát nhau,
// chỉ ghi đúng một khung thì khung kế nhảy giật về chỗ cũ. Ở đây độ chỉnh tắt dần sang các key hai bên, y như kéo trên đường chuyển động.
// Ngoài các động tác có sẵn thì không đụng gì: key người dựng tự đặt luôn giữ nguyên.
import { evalLocal, fk, jointLimit, Q, V } from './core.js';
import { reachFrames, stayFrames, softZone, footStep } from './motion-trail.js';
import { reachLimb } from './precision.js';

const R = Math.PI / 180, fr = (p, t) => Math.round(t * p.fps), isPose = tr => !['contact', 'preset', 'attach'].includes(tr.axis), XYZ = ['x', 'y', 'z'];
const ARM = /^[LR]_(clavicle|shoulder|elbow|forearm|wrist)$/, LEG = /^[LR]_(hip|knee|ankle)$/, BODY = /^(spine|chest|neck|head)$/;
const LIMBS = { L_arm: [j => j[0] === 'L' && ARM.test(j), ['L_wrist', 'L_elbow']], R_arm: [j => j[0] === 'R' && ARM.test(j), ['R_wrist', 'R_elbow']], L_leg: [j => j[0] === 'L' && LEG.test(j), ['L_ankle', 'L_knee']], R_leg: [j => j[0] === 'R' && LEG.test(j), ['R_ankle', 'R_knee']], body: [j => BODY.test(j), ['head', 'L_wrist', 'R_wrist']] };
const WHOLE = { all: [j => j === '$root' || j === 'hips' || BODY.test(j) || ARM.test(j) || LEG.test(j), ['hips', 'head', 'L_wrist', 'R_wrist']] };
const chain = e => [e[0] + (e.endsWith('wrist') ? '_shoulder' : '_hip'), e[0] + (e.endsWith('wrist') ? '_elbow' : '_knee'), e];
const quat = r => Q.euler(...(r || [0, 0, 0]).map(v => v * R)), between = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, v, i) => s + v * b[i], 0)))), turned = (a, b) => between(quat(a), quat(b));
// Góc Euler của q sát nhất với `near`, để đường cong không quay vòng.
function euler(q, near) { const e = Q.toEuler(q).map(v => v / R), wrap = v => v.map((x, i) => x + 360 * Math.round((near[i] - x) / 360)), A = wrap(e), B = wrap([e[0] + 180, 180 - e[1], e[2] + 180]), far = v => v.reduce((s, x, i) => s + Math.abs(x - near[i]), 0); return far(B) < far(A) ? B : A; }
const inLimit = (j, v, orig) => v.map((x, i) => { const l = jointLimit(j, XYZ[i]); return l ? Math.max(Math.min(l[0], orig[i]), Math.min(Math.max(l[1], orig[i]), x)) : x; });

/** Động tác có sẵn đang chứa khung này (không tính hai mốc biên). */
export const insideClip = (p, id, frame) => (p.notes || []).some(n => n.motion && n.actor === id && n.until > n.t && fr(p, n.t) < frame && frame < fr(p, n.until));

/**
 * p = cảnh trước khi chỉnh, tracks = sau khi ghi key tại `frame`. Trả về {tracks, keys: số key kề mềm theo}, hoặc null nếu không cần.
 * Tư thế tại chính khung đó giữ nguyên tuyệt đối. reach: xem moveTrail (người dựng tự đặt thời gian hồi về gốc).
 */
export function softenEdit(p, tracks, id, frame, reach = 'auto') {
  if (typeof reach !== 'object' && !insideClip(p, id, frame)) return null; // người dựng tự đặt thời gian hồi thì ở đâu cũng theo
  const t = frame / p.fps, a = evalLocal(p, id, t), b = evalLocal({ ...p, tracks }, id, t); if (!a || !b) return null;
  const A = fk(a), B = fk(b), size = a.bodyScale || 1, moved = Math.max(...a.pos.map((v, i) => Math.abs(v - b.pos[i]))) > .002 || Math.abs(a.yaw - b.yaw) > .3 || turned(a.rot.hips, b.rot.hips) > .3 * R;
  let out = tracks; const soft = new Set();
  for (const [name, [has, tips]] of Object.entries(moved ? WHOLE : LIMBS)) {
    const joints = Object.keys({ ...a.rot, ...b.rot }).filter(j => has(j) && turned(a.rot[j], b.rot[j]) > .3 * R), leg = name.endsWith('_leg') ? name[0] + '_foot' : null;
    if (!joints.length && !moved || leg && footStep(p, id, leg, frame)) continue; // chân đang bám đất: để khoá chân lo
    const r = softenPart({ p, base: out, id, frame, t, a, b, A, B, size, moved, has, tips, joints, leg, reach }); out = r.tracks; for (const f of r.frames) soft.add(f);
  }
  return out === tracks ? null : { tracks: out, keys: soft.size };
}

function softenPart({ p, base, id, frame, t, a, b, A, B, size, moved, has, tips, joints, leg, reach }) {
  const own = p.tracks.filter(tr => tr.actor === id && isPose(tr) && has(tr.joint)), K = [...new Set(own.flatMap(tr => tr.keys.map(k => fr(p, k[0]))))].sort((x, y) => x - y);
  const dist = Math.max(...tips.map(j => V.len(V.sub(A.pos[j], B.pos[j]))), ...joints.map(j => .12 * size * turned(a.rot[j], b.rot[j]))) / size;
  const last = fr(p, p.duration), hold = frame + (leg ? 0 : stayFrames(reach, p.fps, last - frame)), zone = softZone(K, frame, hold, reachFrames(reach, K, p.fps, frame, dist), last, leg ? k => !!footStep(p, id, leg, k) : undefined);
  if (hold > frame) zone.keys.push(...new Set([...K.filter(k => k > frame && k < hold), hold])); // giữ nguyên độ chỉnh trong lúc tay ở trên cao
  const turn = new Map(joints.map(j => [j, Q.mul(Q.inv(quat(a.rot[j])), quat(b.rot[j]))])), shift = b.pos.map((v, i) => v - a.pos[i]), spin = b.yaw - a.yaw;
  // Kéo IK (vai và khuỷu cùng đổi): ở key kề, đầu mút cũng đi đúng đường cũ cộng độ dời tắt dần. Lúc đấm khớp quay rất nhanh, chỉ cộng góc thì tay văng đi chỗ khác.
  // byIK = khuỷu và hướng bàn tay y như IK tự tính: key kề giải IK thẳng từ dáng gốc, khỏi cộng góc. Xoay riêng một khớp thì chỉ cộng góc, không đụng khớp khác. Dời thân thì hai bàn chân giữ đường cũ.
  const byIK = new Set(), ends = ['L_wrist', 'R_wrist', 'L_ankle', 'R_ankle'].filter(e => {
    const C = chain(e); if (!C.some(j => turn.has(j))) return false; if (moved && e.endsWith('ankle')) return true; if (!turn.has(C[0]) || !turn.has(C[1])) return false; if (moved) return true; // tay với xa làm cả thân vươn theo
    const s = reachLimb(a, e, B.pos[e]); if (!s) return false; const x = fk({ ...a, rot: { ...a.rot, ...s } }); if (V.len(V.sub(x.pos[C[1]], B.pos[C[1]])) < .04 * size && between(x.q[e], B.q[e]) < 12 * R) for (const j of C) byIK.add(j); return true;
  });
  /** Dáng cần có ở khung f: dáng gốc cộng phần chỉnh đã tắt dần. */
  const aim = f => {
    const l = evalLocal(p, id, f / p.fps), w = zone.fade(f), rot = {}, orig = j => l.rot[j] || [0, 0, 0];
    for (const [j, d] of turn) rot[j] = w && !byIK.has(j) ? inLimit(j, euler(Q.mul(quat(orig(j)), Q.slerp([0, 0, 0, 1], d, w)), orig(j)), orig(j)) : orig(j);
    const pose = { ...l, pos: l.pos.map((v, i) => v + shift[i] * w), yaw: l.yaw + spin * w }, from = fk(l).pos;
    for (const e of ends) { if (!w) { for (const j of chain(e)) rot[j] = orig(j); continue; } const s = reachLimb({ ...pose, rot: { ...l.rot, ...rot } }, e, V.add(from[e], V.mul(V.sub(B.pos[e], A.pos[e]), w)), l); if (s) Object.assign(rot, s); }
    return { ...pose, rot: { ...l.rot, ...rot }, changed: Object.keys(rot) };
  };
  const write = new Map(), plan = new Map(), at = f => plan.get(f) || plan.set(f, aim(f)).get(f), read = (l, j, x) => j !== '$root' ? (l.rot[j] || [0, 0, 0])[XYZ.indexOf(x)] : x === 'yaw' ? l.yaw : l.pos[XYZ.indexOf(x)];
  const put = f => { const l = at(f), set = (j, x) => { const k = j + '|' + x; if (!write.has(k)) write.set(k, new Map()); write.get(k).set(f, read(l, j, x)); }; for (const j of l.changed) for (const x of XYZ) set(j, x); if (moved) { XYZ.forEach((x, i) => { if (Math.abs(shift[i]) > 1e-6) set('$root', x); }); if (Math.abs(spin) > 1e-4) set('$root', 'yaw'); } };
  // Khớp nào được ghi ở key kề thì cũng phải có key tại khung đang chỉnh (đúng tư thế vừa chỉnh) và tại hai key đứng yên (đúng tư thế cũ).
  const still = [zone.lo, zone.hi].filter(f => f !== undefined && !zone.anchors.includes(f)), sig = tr => tr.joint + '|' + tr.axis, was = new Map(own.map(tr => [sig(tr), new Set(tr.keys.map(k => fr(p, k[0])))]));
  const build = () => {
    const fresh = [...write].filter(([k, W]) => !base.some(tr => tr.actor === id && sig(tr) === k) && [...W.values()].some(v => Math.abs(v) > .01)).map(([k]) => ({ actor: id, joint: k.split('|')[0], axis: k.split('|')[1], keys: [] }));
    return [...base, ...fresh].map(tr => {
      const W = tr.actor === id && write.get(sig(tr)); if (!W) return tr; const keys = new Map(), orig = was.get(sig(tr));
      // trong vùng mềm: bỏ key canh gác vừa tự thêm, và bỏ vận tốc ghim để đường cong nối mượt lại
      for (const k of tr.keys) { const f = fr(p, k[0]), inside = zone.fade(f) > 0; if (inside && f !== frame && !orig?.has(f) && !W.has(f)) continue; keys.set(f, inside ? k.slice(0, 3) : k); }
      for (const [f, v] of W) { const old = keys.get(f), ease = old?.[2] || 'flow'; keys.set(f, [old?.[0] ?? f / p.fps, +v.toFixed(4), ease === 'hold' ? 'flow' : ease]); }
      if (!keys.has(frame)) keys.set(frame, [t, +read(b, tr.joint, tr.axis).toFixed(4), 'flow']); for (const f of still) if (!keys.has(f)) keys.set(f, [f / p.fps, read(evalLocal(p, id, f / p.fps), tr.joint, tr.axis), 'flow']);
      return { ...tr, keys: [...keys].sort((x, y) => x[0] - y[0]).map(x => x[1]) };
    });
  };
  for (const f of [...zone.keys, ...zone.anchors]) put(f); let tracks = build();
  // Giữa hai key còn lệch khỏi dáng cần có (khớp quay vòng) thì thêm key ở chỗ lệch nhất.
  const lo = zone.lo ?? frame, hi = zone.hi ?? frame, tol = Math.max(.02, .16 * dist) * size, done = new Set([frame, ...zone.keys, ...zone.anchors]), ideal = new Map();
  for (let n = 0; n < 12; n++) {
    let worst = tol, pick = null; for (let f = lo + 1; f < hi; f++) { if (done.has(f)) continue; if (!ideal.has(f)) ideal.set(f, fk(at(f)).pos); const got = fk(evalLocal({ ...p, tracks }, id, f / p.fps)).pos, e = Math.max(...tips.map(j => V.len(V.sub(got[j], ideal.get(f)[j])))); if (e > worst) { worst = e; pick = f; } }
    if (pick === null) break; done.add(pick); put(pick); tracks = build();
  }
  return write.size ? { tracks, frames: [...done].filter(f => f !== frame && !zone.anchors.includes(f)) } : { tracks: base, frames: [] };
}
