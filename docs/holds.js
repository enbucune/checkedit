// RC21.144 · Giữ dáng: tay, đầu, thân trên hoặc chân làm việc riêng trong khi phần còn lại vẫn đi / chạy như cũ.
// Dữ liệu thuần, chạy trong trình duyệt và Node. Cách hiển thị nằm ở core.js (holdLayer); file này lo tạo, đổi dáng, cử động và chỉnh bằng tay.
import { JOINTS, HOLD_PARTS, holdJoints, holdPartOf, holdAdds, isHold, holdWeight, holdRamps, holdTarget, eulerNear, evalLocal, evalPose, fk, presetAngles, withoutHolds, Q, V } from './core.js';
import { reachLimb } from './precision.js';
import { applyMotion, addNote } from './library.js';

const R = Math.PI / 180, r2 = v => +v.toFixed(2) || 0, quat = r => Q.euler(...(r || [0, 0, 0]).map(v => v * R)), I4 = [0, 0, 0, 1], frame = (p, t) => Math.round(t * p.fps) / p.fps;
export const PART_LABEL = { R_arm: 'Tay phải', L_arm: 'Tay trái', head: 'Đầu', body: 'Thân trên', R_leg: 'Chân phải', L_leg: 'Chân trái' };
export const kindOf = part => part.endsWith('_arm') ? 'arm' : part.endsWith('_leg') ? 'leg' : part;
const spin = (axis, deg) => { const a = V.norm(axis), s = Math.sin(deg * R / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(deg * R / 2)]; };

// Góc của tay PHẢI: [vai xyz, khuỷu x, cẳng tay y, cổ tay xyz]. Tay trái lấy đối xứng; both: tay trái có góc riêng.
const arm = (label, v, hand, move = null, more = {}) => ({ label, v, hand, move, ...more });
/** Dáng có sẵn cho từng phần. move = cử động đi kèm khi chọn. */
export const LOOKS = {
  arm: {
    chao: arm('Giơ tay chào', [-70.8, -18.1, -63.3, -106.5, -70.7, -9.4, -.3, 3.4], 'open', 'wave'),
    vaycao: arm('Giơ cao vẫy', [-91.7, 45.8, -80.3, -39.4, -83.4, -5.5, -.3, 3.6], 'open', 'wave'),
    dung: arm('Đưa tay ra hiệu dừng', [-59.4, 20.8, -13.8, -52, -19.2, -56.3, 4.4, -6.8], 'open'),
    chi: arm('Chỉ tay về trước', [-78.9, 25.1, -5.3, -22, -39.5, 7.7, -.6, -5.4], 'point'),
    hong: arm('Chống hông', [65.1, 27.4, -68.7, -101.2, -132.3, -22.1, -7.9, 28.1], 'relaxed'),
    tran: arm('Che trán nhìn xa', [-64.7, 33.3, -73.6, -103.1, -132.9, 33.9, 4, 9.8], 'open'),
    phone: arm('Nghe điện thoại', [-72.4, 4.9, -31.5, -137.5, -119.9, -26.7, 4.6, -13.9], 'sword'),
    nghi: arm('Chống cằm suy nghĩ', [-29.9, 19.2, -6.1, -128.8, -167.1, 10.3, -.4, -1.9], 'relaxed'),
    bung: arm('Bưng đồ trước bụng', [-15.9, 14, -9.5, -66.1, -180.1, 4.8, -10.8, 3.8], 'relaxed'),
    tui: arm('Đút túi quần', [29.5, 24.6, -27.4, -66.3, -122.4, -6.4, 1.6, -21], 'relaxed'),
    khoanh: arm('Khoanh tay (hai tay)', [-12.9, 63.8, -23, -96.4, -123.7, 22.1, .2, .8], 'relaxed', null, { both: [-9.9, 64.4, -25.5, -83.5, -122.3, 32.9, 4.9, 11.8] }),
    mung: arm('Giơ cao nắm đấm', [-170, 0, -12, -10, -65, 0, 0, 0], 'fist'),
    thu: arm('Thủ thế', [-45, 0, -12, -110, -65, 0, 0, 0], 'fist'),
  },
  head: { thang: { label: 'Theo nhịp đi', neck: [0, 0, 0], head: [0, 0, 0] }, cui: { label: 'Cúi xuống', neck: [12, 0, 0], head: [18, 0, 0] }, ngua: { label: 'Ngửa lên', neck: [-10, 0, 0], head: [-16, 0, 0] }, trai: { label: 'Quay sang trái', neck: [0, 22, 0], head: [0, 33, 0] }, phai: { label: 'Quay sang phải', neck: [0, -22, 0], head: [0, -33, 0] }, nghieng: { label: 'Nghiêng đầu', neck: [0, 0, 6], head: [0, 0, 12] } },
  body: { cui: { label: 'Chúi người tới', spine: [10, 0, 0], chest: [14, 0, 0] }, ngua: { label: 'Ngả người ra sau', spine: [-6, 0, 0], chest: [-10, 0, 0] }, trai: { label: 'Vặn sang trái', spine: [0, 14, 0], chest: [0, 20, 0] }, phai: { label: 'Vặn sang phải', spine: [0, -14, 0], chest: [0, -20, 0] } },
  leg: { co: { label: 'Co chân lên', hip: [-75, 0, -3], knee: [95, 0, 0], ankle: [10, 0, 0] }, sau: { label: 'Gập chân ra sau', hip: [5, 0, -2], knee: [95, 0, 0], ankle: [20, 0, 0] } },
};
/** Cử động lặp lại trong lúc giữ. amp = độ rộng (độ), hz = số lần mỗi giây. */
export const MOVES = {
  wave: { label: 'Vẫy qua vẫy lại', kinds: ['arm'], amp: 24, hz: 1.7, max: 50 }, pump: { label: 'Nhấc lên xuống', kinds: ['arm'], amp: 16, hz: 1.5, max: 45 }, beckon: { label: 'Ngoắc cổ tay', kinds: ['arm'], amp: 28, hz: 1.8, max: 55 },
  nod: { label: 'Gật đầu', kinds: ['head'], amp: 13, hz: 1.4, max: 30 }, shake: { label: 'Lắc đầu', kinds: ['head'], amp: 22, hz: 1.2, max: 45 }, soft: { label: 'Đung đưa nhẹ', kinds: ['arm', 'head', 'body', 'leg'], amp: 5, hz: .45, max: 20 },
};
const flip = r => [r[0], -r[1] || 0, -r[2] || 0];
/** Góc khớp của một dáng có sẵn cho một phần thân. */
export function lookPose(part, look) {
  const kind = kindOf(part), L = LOOKS[kind]?.[look]; if (!L) throw Error(`Không có dáng "${look}" cho ${PART_LABEL[part] || part}`); if (kind === 'head' || kind === 'body') return Object.fromEntries(holdJoints(part).map(j => [j, L[j].slice()]));
  const s = part[0], side = r => s === 'L' ? flip(r) : r.slice(); if (kind === 'leg') return { [s + '_hip']: side(L.hip), [s + '_knee']: side(L.knee), [s + '_ankle']: side(L.ankle) };
  const v = s === 'L' && L.both || L.v, out = { [s + '_clavicle']: [0, 0, 0], [s + '_shoulder']: side(v.slice(0, 3)), [s + '_elbow']: [v[3], 0, 0], [s + '_forearm']: side([0, v[4], 0]), [s + '_wrist']: side(v.slice(5)) }, h = presetAngles(L.hand, s); for (const j in h) out[j] = [h[j].x, h[j].y, h[j].z].map(r2); return out;
}
/** Dáng đang thấy tại t. under = cảnh bên dưới (đầu và thân ghi phần cộng thêm so với nó). */
export function capturePose(p, id, t, parts, under = withoutHolds(p)) {
  const now = evalPose(p, id, t), base = evalPose(under, id, t), out = {}; if (!now) throw Error('Không có nhân vật ' + id);
  for (const part of parts) for (const j of holdJoints(part)) { const a = now.rot[j] || [0, 0, 0]; if (holdAdds(part)) out[j] = eulerNear(Q.mul(Q.inv(quat(base.rot[j])), quat(a)), [0, 0, 0]).map(r2); else if (!/finger|toe/.test(j) || a.some(v => Math.abs(v) > .01)) out[j] = a.map(r2); }
  return out;
}
/** Dáng đầy đủ của nhân vật khi khối hiện rõ 100% (không tính cử động lặp). */
export function fullPose(p, n, t = (n.t + n.until) / 2) { const l = evalLocal(withoutHolds(p), n.actor, t), rot = { ...l.rot }; for (const part of n.hold.parts) for (const j of holdJoints(part)) { const v = n.hold.pose?.[j]; if (holdAdds(part)) { if (v) rot[j] = eulerNear(Q.mul(quat(rot[j]), quat(v)), rot[j] || [0, 0, 0]); } else if (v) rot[j] = v.slice(); else if (!/finger|toe/.test(j)) rot[j] = [0, 0, 0]; } return { ...l, rot }; }

// Hai dáng ở hai đầu của cử động lặp; core.js chỉ việc đưa qua đưa lại giữa hai dáng này.
function setSway(p, n) {
  const h = n.hold, M = MOVES[h.move]; delete h.sway; if (!M) { delete h.move; delete h.amp; delete h.hz; return; } const amp = Math.max(0, Math.min(M.max, h.amp ?? M.amp)), hz = Math.max(.1, Math.min(5, h.hz ?? M.hz)); h.amp = amp; h.hz = hz;
  const a = {}, b = {}, l = fullPose(p, n), w = fk(l), size = l.bodyScale || 1, add = (j, d, out) => { const v = h.pose?.[j] || [0, 0, 0]; out[j] = v.map((x, i) => r2(x + d[i])); };
  for (const part of h.parts) {
    const kind = kindOf(part), s = part[0], m = s === 'L' ? -1 : 1; if (!M.kinds.includes(kind)) continue;
    if (kind === 'head') { const [d1, d2] = h.move === 'nod' ? [[amp, 0, 0], [-amp * .35, 0, 0]] : h.move === 'shake' ? [[0, amp, 0], [0, -amp, 0]] : [[amp * .4, amp * .5, amp * .3], [-amp * .3, -amp * .5, -amp * .3]]; for (const [j, k] of [['neck', .35], ['head', .65]]) { add(j, d1.map(v => v * k), a); add(j, d2.map(v => v * k), b); } continue; }
    if (kind === 'body') { for (const j of ['spine', 'chest']) { add(j, [amp * .35, amp * .2, 0], a); add(j, [-amp * .35, -amp * .2, 0], b); } continue; }
    if (kind === 'leg') { add(s + '_knee', [amp, 0, 0], a); add(s + '_knee', [-amp, 0, 0], b); add(s + '_hip', [-amp * .3, 0, 0], a); add(s + '_hip', [amp * .3, 0, 0], b); continue; }
    if (h.move === 'beckon') { add(s + '_wrist', [amp, 0, 0], a); add(s + '_wrist', [-amp * .5, 0, 0], b); continue; }
    if (h.move === 'soft') { add(s + '_shoulder', [amp * .5, 0, m * amp * .4], a); add(s + '_shoulder', [-amp * .5, 0, -m * amp * .4], b); add(s + '_elbow', [amp * .5, 0, 0], a); add(s + '_elbow', [-amp * .7, 0, 0], b); continue; }
    // vẫy: cả cẳng tay nghiêng qua nghiêng lại quanh khuỷu, trong mặt phẳng lòng bàn tay. Nhấc: bàn tay đi lên đi xuống
    const wrist = s + '_wrist', E = w.pos[s + '_elbow'], W = w.pos[wrist], palm = Q.rot(w.q[wrist], [0, 0, -1]);
    for (const [out, g] of [[a, m], [b, -m]]) { const turn = h.move === 'wave' ? spin(palm, amp * g) : I4, target = h.move === 'wave' ? V.add(E, Q.rot(turn, V.sub(W, E))) : V.add(W, [0, g * m * amp * .0045 * size, 0]), r = reachLimb(l, wrist, target, l, turn); if (r) for (const j in r) out[j] = r[j].map(r2); }
  }
  h.sway = { a, b, hz };
}
const partsText = parts => { const P = new Set(parts), out = []; if (P.has('L_arm') && P.has('R_arm')) { out.push('Hai tay'); P.delete('L_arm'); P.delete('R_arm'); } if (P.has('L_leg') && P.has('R_leg')) { out.push('Hai chân'); P.delete('L_leg'); P.delete('R_leg'); } for (const k of HOLD_PARTS) if (P.has(k)) out.push(PART_LABEL[k]); return out.join(', '); };
/** Tên tự đặt: "Tay phải: Giơ tay chào, vẫy". */
export function holdTitle(h) {
  if (h.name) return h.name; if (h.from) return `${partsText(h.parts)}: ${h.from}`; const kinds = [...new Set(h.parts.map(kindOf))], looks = kinds.filter(k => h.look?.[k] !== 'thang').map(k => LOOKS[k]?.[h.look?.[k]]?.label).filter(Boolean), move = { wave: 'vẫy', pump: 'nhấc lên xuống', beckon: 'ngoắc', nod: 'gật', shake: 'lắc', soft: 'đung đưa' }[h.move];
  const what = looks.length ? looks.join(' + ').replace(' (hai tay)', '') : move ? MOVES[h.move].label.toLowerCase() : 'giữ dáng'; return `${partsText(h.parts)}: ${what}${looks.length && move && !new RegExp(move, 'i').test(what) ? ', ' + move : ''}`;
}
const relabel = n => { n.text = `${n.actor}: ${holdTitle(n.hold)}`; };
const checkParts = parts => { const P = [...new Set(Array.isArray(parts) ? parts : [parts])]; if (!P.length || P.some(k => !HOLD_PARTS.includes(k))) throw Error('Phần thân phải là: ' + HOLD_PARTS.join(', ')); return HOLD_PARTS.filter(k => P.includes(k)); };

/**
 * Thêm một khối giữ dáng. at = lúc dáng đã lên tới nơi, seconds = giữ bao lâu, up / down = đưa lên và hồi về gốc mất mấy giây.
 * look = tên dáng có sẵn ({arm:'chao', head:'cui'} hoặc 'chao'), pose = góc khớp tự có (từ capturePose), move = cử động lặp.
 */
export function addHold(p, { actor, at = 0, parts = ['R_arm'], look, pose, move, amp, hz, seconds = 2, up = .35, down = .5 } = {}) {
  if (!p.characters.some(c => c.id === actor)) throw Error('Không có nhân vật ' + actor); parts = checkParts(parts); if (!(seconds > 0) || !(up >= 0) || !(down >= 0)) throw Error('Số giây không hợp lệ');
  at = frame(p, at); const t = Math.max(0, frame(p, at - up)), n = addNote(p, { t, until: frame(p, at + seconds + down), actor, text: '-' }), h = n.hold = { parts, pose: {}, in: r2(Math.max(0, at - t)), out: down };
  if (pose) h.pose = Object.fromEntries(Object.entries(pose).filter(([j]) => parts.includes(holdPartOf(j))).map(([j, v]) => [j, v.slice()])); else setLook(n, look);
  const first = Object.entries(h.look || {}).map(([k, v]) => LOOKS[k]?.[v]?.move).find(Boolean); h.move = move === undefined ? first || null : move; if (amp !== undefined) h.amp = amp; if (hz !== undefined) h.hz = hz;
  setSway(p, n); relabel(n); if (n.until > p.duration + 1e-9) p.duration = Math.ceil(n.until); return n;
}
function setLook(n, look) { const h = n.hold, L = h.look = {}; for (const part of h.parts) { const k = kindOf(part), v = (typeof look === 'string' ? (LOOKS[k]?.[look] ? look : null) : look?.[k]) || { arm: 'chao', head: 'thang', body: 'cui', leg: 'co' }[k]; Object.assign(h.pose, lookPose(part, v)); L[k] = v; } }
/** Đổi thông số: parts, look ({arm:…}), move, amp, hz, name, seconds (giữ bao lâu), at (lúc lên tới nơi), up, down, inBias, outBias, inOver, outOver, lag. */
export function setHold(p, n, c = {}) {
  const h = n.hold; if (!isHold(n)) throw Error('Không phải khối giữ dáng');
  if (c.parts) { const next = checkParts(c.parts), fresh = next.filter(k => !h.parts.includes(k)), twin = { L_arm: 'R_arm', R_arm: 'L_arm', L_leg: 'R_leg', R_leg: 'L_leg' }; for (const part of fresh) { const o = twin[part], k = kindOf(part); if (h.parts.includes(o) && !h.look?.[k]) for (const j of holdJoints(o)) { if (h.pose[j]) h.pose[part[0] + j.slice(1)] = flip(h.pose[j]); } else { const v = h.look?.[k] || { arm: 'chao', head: 'thang', body: 'cui', leg: 'co' }[k]; Object.assign(h.pose, lookPose(part, v)); (h.look ||= {})[k] = v; } } h.parts = next; for (const j in h.pose) if (!next.includes(holdPartOf(j))) delete h.pose[j]; for (const k in h.look || {}) if (!next.some(x => kindOf(x) === k)) delete h.look[k]; }
  if (c.look) for (const k in c.look) if (c.look[k]) { if (k === 'arm' && LOOKS.arm[c.look[k]]?.both && !c.parts) { h.parts = checkParts([...h.parts, 'L_arm', 'R_arm']); } for (const part of h.parts) if (kindOf(part) === k) Object.assign(h.pose, lookPose(part, c.look[k])); (h.look ||= {})[k] = c.look[k]; if (c.move === undefined && k === 'arm') { h.move = LOOKS.arm[c.look[k]].move; delete h.amp; delete h.hz; } delete h.clip; delete h.from; }
  if (c.move !== undefined) { h.move = c.move || null; delete h.amp; delete h.hz; } for (const k of ['amp', 'hz']) if (c[k] !== undefined) h[k] = c[k]; if (c.name !== undefined) { if (c.name) h.name = String(c.name).slice(0, 60); else delete h.name; }
  if (h.move && !h.parts.some(x => MOVES[h.move]?.kinds.includes(kindOf(x)))) h.move = null;
  let [up, down] = holdRamps(n), full = n.t + up, stay = n.until - down - full; const num = (k, lo, hi) => { if (c[k] !== undefined) { const v = Math.max(lo, Math.min(hi, +c[k])); if (!Number.isFinite(v)) throw Error('Số không hợp lệ'); if (v) h[k] = r2(v); else delete h[k]; } }; for (const k of ['inBias', 'outBias']) num(k, -1, 1); for (const k of ['inOver', 'outOver']) num(k, 0, .4); if (c.lag !== undefined) h.lag = r2(Math.max(0, Math.min(3, +c.lag)));
  if (['seconds', 'at', 'up', 'down'].some(k => c[k] !== undefined)) { if (c.at !== undefined) full = Math.max(0, frame(p, +c.at)); if (c.seconds !== undefined) stay = Math.max(1 / p.fps, +c.seconds); if (c.up !== undefined) up = Math.max(0, +c.up); if (c.down !== undefined) down = Math.max(0, +c.down); if (![full, stay, up, down].every(Number.isFinite)) throw Error('Số giây không hợp lệ'); n.t = Math.max(0, frame(p, full - up)); n.until = frame(p, full + stay + down); h.in = r2(full - n.t); h.out = r2(down); if (n.until > p.duration + 1e-9) p.duration = Math.ceil(n.until); }
  setSway(p, n); relabel(n); p.notes.sort((x, y) => x.t - y.t); return n;
}
/** Số liệu để hiện trên bảng: lúc lên tới nơi, giữ bao lâu, đưa lên và hồi về mất mấy giây. */
export function holdTimes(n) { const [up, down] = holdRamps(n); return { at: r2(n.t + up), seconds: r2(n.until - down - n.t - up), up: r2(up), down: r2(down) }; }
/** Khối trên cùng đang quản khớp này tại t. */
export const holdAt = (p, id, joint, t) => { const part = holdPartOf(joint); return part ? (p.notes || []).filter(n => isHold(n) && n.actor === id && t > n.t && t < n.until && n.hold.parts.includes(part)).sort((a, b) => a.t - b.t).at(-1) || null : null; };
/** Người dựng vừa kéo / xoay khớp ngay trong lúc giữ: đổi dáng giữ chứ không đụng key bên dưới. rots = {khớp: [x, y, z] đang thấy}. */
export function reshapeHold(p, n, t, rots) {
  const h = n.hold, base = evalPose({ ...p, notes: (p.notes || []).filter(m => m !== n) }, n.actor, t), touched = new Set();
  for (const [j, v] of Object.entries(rots)) {
    const part = holdPartOf(j); if (!h.parts.includes(part)) continue; const w = holdWeight(n, t), q0 = quat(base.rot[j]), want = quat(v), d = Q.mul(Q.inv(q0), want), full = w >= .5 ? Q.slerp(I4, d, 1 / Math.min(1, w)) : d, goal = holdAdds(part) ? full : Q.mul(q0, full);
    // đang vẫy thì dáng thấy được lệch khỏi dáng giữa một chút: chỉ lấy phần vừa kéo thêm
    const cur = holdTarget(n, j, t) || I4, mid = quat(h.pose?.[j]), next = h.sway?.a?.[j] ? Q.mul(Q.mul(goal, Q.inv(cur)), mid) : goal; (h.pose ||= {})[j] = eulerNear(next, h.pose[j] || [0, 0, 0]).map(r2); touched.add(kindOf(part));
  }
  if (!touched.size) return false; if (h.clip) { delete h.clip; delete h.from; } for (const k of touched) if (h.look) delete h.look[k]; setSway(p, n); relabel(n); return true;
}
/** Tách những khớp vừa kéo mà đang thuộc một khối giữ dáng. edits = [{actor, joint, axis, value}] sắp ghi thành key; moved = Set 'nhân vật|khớp' đang kéo dở; main = khớp đang chọn. */
export function splitHoldEdits(p, t, edits, moved, main) {
  const plan = new Map(), rest = []; for (const e of edits) { const n = moved.has(e.actor + '|' + e.joint) && 'xyz'.includes(e.axis) ? holdAt(p, e.actor, e.joint, t) : null; if (!n) { rest.push(e); continue; } if (!plan.has(n)) plan.set(n, {}); const r = plan.get(n); (r[e.joint] ||= [0, 0, 0])['xyz'.indexOf(e.axis)] = e.value; }
  // đang kéo chính tay / chân được giữ: phần thân vươn theo không ghi vào đoạn đi bên dưới
  const own = main && [...plan].some(([n]) => n.actor === main.actor && n.hold.parts.includes(holdPartOf(main.name || ''))); return { plan: [...plan], rest: own ? rest.filter(e => e.actor !== main.actor || !moved.has(e.actor + '|' + e.joint)) : rest };
}
/** Kéo cổ tay / cổ chân một đoạn (m) ngay trên đường chuyển động trong lúc giữ. */
export function nudgeHold(p, n, joint, t, delta) { const l = evalPose(p, n.actor, t), r = reachLimb(l, joint, V.add(fk(l).pos[joint], delta), l); return r ? reshapeHold(p, n, t, r) : false; }
/** Cùng dáng đó cho tay / chân bên kia. */
export function mirrorHold(p, n) { const h = n.hold, sw = k => k[1] === '_' && 'LR'.includes(k[0]) ? (k[0] === 'L' ? 'R' : 'L') + k.slice(1) : k; h.parts = checkParts(h.parts.map(sw)); h.pose = Object.fromEntries(Object.entries(h.pose || {}).map(([j, v]) => [sw(j), flip(v)])); if (h.clip) h.clip = { len: h.clip.len, keys: Object.fromEntries(Object.entries(h.clip.keys).map(([k, L]) => { const [j, x] = k.split('|'); return [sw(j) + '|' + x, x === 'x' ? L : L.map(q => [q[0], -q[1], ...q.slice(2)])]; })) }; setSway(p, n); relabel(n); return n; }
export function copyHold(p, n) { const m = structuredClone(n), gap = 1 / p.fps, len = n.until - n.t; m.t = frame(p, n.until + gap); m.until = frame(p, m.t + len); p.notes.push(m); p.notes.sort((a, b) => a.t - b.t); if (m.until > p.duration + 1e-9) p.duration = Math.ceil(m.until); return m; }

// Động tác thân trên thêm vào lúc đang đi / chạy: chỉ phần trên cử động, chân vẫn bước.
const UPPER = { wave_hand: null, nod: null, punch: 1, hook: 1, uppercut: 1, combo_punch: 1, block: 1, draw_sword: 1, swing_sword: 1, sword_slash: 1, sword_thrust: 1, sword_combo: 1, sword_parry: 1, sheathe_sword: 1 };
export const canLayer = name => Object.hasOwn(UPPER, name);
/** Nhân vật đang đi / chạy tại t (không tính hai mốc biên). */
export const walkingAt = (p, id, t) => { const f = Math.round(t * p.fps); return (p.notes || []).find(n => n.actor === id && ['walk', 'run'].includes(n.motion) && Math.round(n.t * p.fps) < f && f < Math.round(n.until * p.fps)) || null; };
export function layerMotion(p, actor, name, t, opts = {}, label = name) {
  if (!canLayer(name)) throw Error('Động tác này cần cả hai chân, không phủ lên lúc đang đi được'); const left = /^(l|left|trái|trai)$/i.test(String(opts.side || ''));
  if (name === 'wave_hand') return addHold(p, { actor, at: t + .35, parts: [left ? 'L_arm' : 'R_arm'], look: 'chao', seconds: opts.duration || 2 }); if (name === 'nod') return addHold(p, { actor, at: t + .25, parts: ['head'], look: 'thang', move: 'nod', seconds: opts.duration || 1.5, up: .25, down: .3 });
  const c = p.characters.find(x => x.id === actor), q = { version: p.version, fps: p.fps, duration: 10, characters: [{ ...structuredClone(c), position: [0, 0, 0], yaw: 0 }], objects: [], tracks: [], cameraKeys: [], notes: [], library: p.library }, r = applyMotion(q, actor, name, 0, { speed: opts.speed, duration: opts.duration, side: opts.side, note: false }), len = r.end;
  const parts = ['body', 'head', 'L_arm', 'R_arm'], keys = {}; for (const tr of q.tracks) if (tr.actor === actor && !/finger/.test(tr.joint) && 'xyz'.includes(tr.axis) && parts.includes(holdPartOf(tr.joint))) keys[tr.joint + '|' + tr.axis] = tr.keys.map(k => [+k[0].toFixed(4), r2(k[1]), ...k.slice(2, 3)]);
  const mid = evalLocal(q, actor, len * .5), pose = {}; for (const j of JOINTS) if (/finger/.test(j) && mid.rot[j]) pose[j] = mid.rot[j].map(r2); const until = frame(p, t + len), n = addNote(p, { t: frame(p, t), until, actor, text: '-' }); n.hold = { parts, pose, clip: { len: +len.toFixed(4), keys }, from: label, in: r2(Math.min(.15, len * .2)), out: r2(Math.min(.3, len * .3)) }; relabel(n); if (n.until > p.duration + 1e-9) p.duration = Math.ceil(n.until); return n;
}
