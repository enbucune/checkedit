// RC21.139 · Đường chuyển động sửa được: đầu, hông, hai tay, hai chân để lại đường đi; kéo một điểm trên đường = sửa dáng ở đúng khung đó.
// Dữ liệu thuần (chạy trong trình duyệt và Node). Kết quả ghi thành key FK bình thường, khúc ngoài hai key kề không đổi (independent-keys.js).
import { evalPose, evalLocal, fk, contactAt, isContactTrack, ankleHeight, rampShape, Q, V } from './core.js';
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
export function autoReach(p, id, part, frame) { const K = trailKeys(p, id, part), near = K.filter(k => k !== frame && Math.abs(k - frame) <= p.fps * .2 + 1e-6).length; return near >= 3 ? .25 : 0; }
// Bán kính mềm (khung hình) khi để Tự động, tuỳ quãng kéo (m, tính theo người cỡ chuẩn): kéo xa thì cần nhiều khung hơn mới không giật.
// Đoạn dày key (đi bộ, mocap): mềm rộng. Đoạn thưa: key kề đứng yên, trừ khi nó sát quá (dưới 0,15 giây) làm tay phải bay về nhanh hơn 1,6 m/giây.
const dense = (K, fps, frame) => K.filter(k => k !== frame && Math.abs(k - frame) <= fps * .2 + 1e-6).length >= 3;
export const softRadius = (K, fps, frame, dist) => fps * (dense(K, fps, frame) ? Math.max(.2, Math.min(.5, .12 + .6 * dist)) : Math.min(.15, dist / 1.6));
/** Số khung giữ nguyên độ dời trước khi hồi về (chỉ khi tự đặt). */
export const stayFrames = (reach, fps, most) => typeof reach === 'object' && reach ? Math.max(0, Math.min(most, Math.round((reach.stay || 0) * fps))) : 0;
/** Đổi lựa chọn "Mềm theo" (giây, 'auto' hoặc tự đặt hai bên) ra khung hình cho softZone. */
export const reachFrames = (reach, K, fps, frame, dist) => reach === 'auto' || reach === undefined ? softRadius(K, fps, frame, dist) : typeof reach === 'object' ? { ...reach, before: Math.max(0, reach.before || 0) * fps, after: Math.max(0, reach.after || 0) * fps } : reach * fps;
/**
 * Vùng tắt dần quanh [a, b]: K = các khung có key, R = bán kính mềm (khung), stop(k) = key phải đứng yên (bàn chân đã đặt).
 * RC21.144 · R = {before, after, inBias, outBias, over} (before, after tính bằng khung): đúng `after` khung sau là về hẳn chuyển động gốc, nhịp hồi chỉnh được.
 * fade(f) = phần độ dời còn lại ở khung f (1 tại chỗ kéo, 0 từ key đứng yên trở đi). keys = các key cùng mềm theo. anchors = mốc trả về tư thế cũ khi phía đó hết key.
 */
export function softZone(K, a, b, R, last, stop = () => false) {
  const own = typeof R === 'object' ? R : null, sides = [-1, 1].map(s => {
    const list = s < 0 ? K.filter(k => k < a).reverse() : K.filter(k => k > b), from = s < 0 ? a : b;
    if (own) { // người dựng tự đặt số khung: tới đúng khung đó là về hẳn gốc; vướng chân đã đặt hoặc hết cảnh thì về sớm hơn
      const n = Math.round(s < 0 ? own.before : own.after), hit = list.find(k => stop(k)), far = s < 0 ? from : last - from, span = Math.min(n, far, hit === undefined ? Infinity : Math.abs(hit - from)); if (span < 1) return { list, from, end: list[0], back: false, span: list.length ? Math.abs(list[0] - from) : 1, bias: 0, over: 0, solo: true };
      const end = from + s * span; return { list, from, end, back: !K.includes(end), span, bias: s < 0 ? own.inBias : own.outBias, over: s < 0 ? 0 : own.over };
    }
    let end = list.find(k => Math.abs(k - from) >= R || stop(k)), back = false;
    // sau key sát bên không còn key nào nữa: đặt một mốc trả về tư thế cũ, không thì độ dời kéo dài tới hết cảnh. Hết chỗ đặt (giây 0, cuối cảnh) thì key đó đứng yên.
    if (end === undefined && R > 0 && list.length) { const far = Math.abs(list.at(-1) - from), e = from + s * Math.max(Math.ceil(R), far + 2); if (e >= 0 && e <= last) { end = e; back = true; } else end = list.at(-1); }
    return { list, from, end, back, span: end === undefined ? 1 : Math.abs(end - from) };
  });
  const fade = f => { if (f >= a && f <= b) return 1; const S = sides[f < a ? 0 : 1], d = Math.abs(f - S.from) / S.span; if (d >= 1) return 0; return S.bias || S.over ? 1 - rampShape(d, S.bias, S.over) : (1 - d * d) ** 2; }, keys = [];
  if (own || R > 0) for (const S of sides) if (!S.solo) for (const k of S.list) { if (k === S.end || Math.abs(k - S.from) >= S.span) break; keys.push(k); }
  return { fade, keys, anchors: sides.filter(S => S.back).map(S => S.end), lo: sides[0].end, hi: sides[1].end };
}
/**
 * Dời điểm của `part` tại `frame` một đoạn delta (m). reach = 'auto', số giây hai bên cùng mềm theo (0 = chỉ khung này),
 * hoặc {before, stay, after, inBias, outBias, over} (giây): bắt đầu lệch khỏi gốc trước đó `before` giây, giữ nguyên độ dời `stay` giây, rồi hồi về đúng gốc trong `after` giây.
 * body = tay không với tới thì thân nghiêng rồi hông nhích theo. Trả về {tracks, frames: các khung đã sửa, missed: còn thiếu bao nhiêu mét vì tay / chân không với tới}.
 * RC21.143 · 'auto' và reach > 0: từ chỗ kéo tới key đứng yên kế tiếp, độ dời tắt dần đều từng khung; chỗ nào nối key bị lệch khỏi đó thì tự thêm key.
 */
export function moveTrail(p, id, part, frame, delta, { reach = 0, ease = 'flow', floor = false, body = false } = {}) {
  const P = TRAILS[part]; if (!P) throw Error('Không có đường ' + part); if (!p.characters.some(c => c.id === id)) throw Error('Không tìm thấy nhân vật'); if (!delta.every(Number.isFinite)) throw Error('Vị trí không hợp lệ');
  const K = trailKeys(p, id, part), foot = footStep(p, id, part, frame), a = foot ? foot[0] : frame, b = foot ? foot[1] : frame + stayFrames(reach, p.fps, frameOf(p, p.duration) - frame), w = new Map(), scale = p.characters.find(c => c.id === id).bodyScale || 1, spot = (q, f) => fk(evalLocal(q, id, f / p.fps)).pos[P.joint];
  // không kéo bàn chân, bàn tay chui xuống sàn (chỗ đang đứng thấp sẵn thì không thấp hơn nữa)
  if (floor && /_(foot|hand)$/.test(part)) { const l = evalLocal(p, id, frame / p.fps), y = fk(l).pos[P.joint][1], low = part.endsWith('_foot') ? ankleHeight(l) : .03 * (l.bodyScale || 1); delta = [delta[0], Math.max(delta[1], Math.min(0, low - y)), delta[2]]; }
  const dist = V.len(delta), R = reachFrames(reach, K, p.fps, frame, dist / scale);
  // chân đang bám đất: dời cả chỗ đặt chân (mọi key trong lần đặt đó) chứ không kéo lê một khung
  w.set(frame, 1); if (foot) w.set(a, 1); else w.set(b, 1); for (const k of K) if (k >= a && k <= b) w.set(k, 1); if (foot && !K.includes(frame) && frame !== a) w.delete(frame);
  // chân đã đặt xuống ở bước khác thì đứng yên, độ dời tắt hết trước lúc đó
  const zone = softZone(K, a, b, R, frameOf(p, p.duration), part.endsWith('_foot') ? k => !!footStep(p, id, part, k) : undefined), { fade, anchors } = zone; for (const k of zone.keys) w.set(k, fade(k));
  let q = p; const marks = /_hand$/.test(part) ? new Set([...K, ...anchors]) : anchors.length ? new Set([...anchors, ...p.tracks.filter(tr => tr.actor === id).flatMap(tr => tr.keys.map(k => frameOf(p, k[0])))]) : null, solve = (goal, t, aim, base) => { const g = readGoal(base, id, goal, t); q = { ...q, tracks: setPrecisionGoal(q, id, goal, t, { ...g, target: aim(g.target) }, { ease, keepFeet: true, marks: goal === P.goal || anchors.length ? marks : null }).project.tracks }; };
  // đích luôn tính từ cảnh GỐC: đọc lại từ cảnh đang sửa thì khung nằm giữa hai key vừa dời bị cộng độ dời hai lần
  const put = f => {
    const t = f / p.fps, at = V.add(spot(p, f), V.mul(delta, fade(f))), add = r => v => V.add(v, r), rest = () => V.sub(at, spot(q, f)); marks?.add(f);
    if (part === 'head') { solve(P.goal, t, add(rest()), q); for (let n = 0; n < 2; n++) { const r = rest(); if (V.len(r) > .003) solve('hips', t, add(r), q); } return; } // lưng cong theo trước, còn thiếu bao nhiêu thì hông nhích theo
    if (part === 'hips') { solve(P.goal, t, add(rest()), q); return; }
    solve(P.goal, t, () => at, p);
    // tay: quá tầm thì lưng vươn theo (tối đa 18 cm), rồi hông (tối đa 15 cm), sau đó tay với lại
    if (body && part.endsWith('_hand')) for (const [g, most] of [['spine', .18], ['hips', .15]]) for (let n = 0; n < 2; n++) { const r = rest(), L = V.len(r); if (L < .01) break; solve(g, t, add(V.mul(r, Math.min(1, most / 2 / L))), q); solve(P.goal, t, () => at, p); }
  };
  // chỗ kéo làm trước, các key hai bên sau
  const order = [...w.keys()].sort((x, y) => Math.abs(x - frame) - Math.abs(y - frame)); for (const f of order) if (f === frame || dist * fade(f) > 1e-6) put(f);
  const frames = [...w.keys()], touched = () => { if (frames.length < 2) return; const moved = new Set(frames), old = new Map(p.tracks.map(t => [t.actor + '|' + t.joint + '|' + t.axis, t])); // các key vừa cùng dời: bỏ vận tốc ghim giữa chúng để đường cong nối mượt lại; key đứng ngoài vẫn giữ vận tốc cũ
    q = { ...q, tracks: q.tracks.map(tr => tr.actor !== id || !isPose(tr) || old.get(tr.actor + '|' + tr.joint + '|' + tr.axis) === tr ? tr : { ...tr, keys: tr.keys.map(k => k.length > 3 && moved.has(frameOf(p, k[0])) ? k.slice(0, 3) : k) }) }; }; touched();
  // soi từng khung giữa hai key: lệch khỏi độ dời tắt dần quá nhiều (tay quay vòng, vọt quá) thì thêm một key đúng chỗ lệch nhất
  if (R !== 0 && dist > .02 * scale && !foot) {
    const got = V.sub(spot(q, frame), spot(p, frame)), tol = Math.max(.025 * scale, .16 * V.len(got)), skip = new Set(frames), cache = new Map(), orig = f => cache.get(f) || cache.set(f, spot(p, f)).get(f);
    const lo = zone.lo ?? Math.min(...frames), hi = zone.hi ?? Math.max(...frames);
    for (let n = 0; n < 14; n++) { let bad = tol, at = null; for (let f = lo + 1; f < hi; f++) { if (skip.has(f)) continue; const e = V.len(V.sub(V.sub(spot(q, f), orig(f)), V.mul(got, fade(f)))); if (e > bad) { bad = e; at = f; } } if (at === null) break; skip.add(at); put(at); frames.push(at); touched(); }
  }
  const seen = (r, f) => foot ? fk(evalPose(r, id, f / p.fps)).pos[P.joint] : spot(r, f); // chân đang khoá: đo chỗ nhìn thấy
  return { tracks: q.tracks, frames: frames.sort((x, y) => x - y), missed: V.len(V.sub(V.add(seen(p, frame), delta), seen(q, frame))) };
}
