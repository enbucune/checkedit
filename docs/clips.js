// RC21.142 · Khối động tác: mỗi đoạn đi, chạy, đấm… (ghi chú có .motion, .actor, .t, .until) là một khối trên timeline của đúng nhân vật đó.
// Dữ liệu thuần, chạy trong trình duyệt và Node. Hàm nào cũng sửa thẳng vào p; lỗi thì ném ra trước khi đụng vào cảnh, nên gọi trên bản sao.
// Khối không bao giờ đè lên động tác khác hay key tự đặt của nhân vật: kéo tới đó thì dừng. ripple = đẩy mọi thứ phía sau của nhân vật đi cùng.
import { evalLocal, sample } from './core.js';
import { retuneGait, gaitHand, applyMotion, applyClip, extractClip, addNote } from './library.js';

const fr = (p, t) => Math.round(t * p.fps), step = tr => ['contact', 'preset', 'attach'].includes(tr.axis), R = Math.PI / 180;
export const isClip = n => !!(n && n.motion && n.actor && Number.isFinite(n.until) && n.until > n.t);
export const clipsOf = (p, actor) => (p.notes || []).filter(n => isClip(n) && (!actor || n.actor === actor)).sort((a, b) => a.t - b.t || b.until - a.until);
/** Khối đang nằm dưới đầu phát. Mốc cuối không tính: đứng ở đó là để thêm động tác nối tiếp. */
export function clipAt(p, actor, t) { const f = fr(p, t); return clipsOf(p, actor).filter(n => fr(p, n.t) <= f && f < fr(p, n.until)).at(-1) || null; }
/** Hết chuỗi động tác liền nhau bắt đầu từ n là giây nào: chỗ để nối động tác mới. */
export function chainEnd(p, n) { let end = n.until; for (const m of clipsOf(p, n.actor)) if (fr(p, m.t) <= fr(p, end) && m.until > end) end = m.until; return end; }
/** Tên hiện trên khối: bỏ phần "A: " vì khối đã nằm ở hàng của A. */
export const clipName = n => { const s = String(n.text || ''), head = n.actor + ':'; return (s.startsWith(head) ? s.slice(head.length) : s).trim() || n.motion; };
// Động tác chồng lên nhau (thêm cú đấm giữa lúc đang đi) dính thành một nhóm, vì chung key.
export function groupOf(p, n) { const all = clipsOf(p, n.actor); let a = fr(p, n.t), b = fr(p, n.until), items = [n]; for (let grew = true; grew;) { grew = false; for (const m of all) if (!items.includes(m) && fr(p, m.t) < b && fr(p, m.until) > a) { items.push(m); a = Math.min(a, fr(p, m.t)); b = Math.max(b, fr(p, m.until)); grew = true; } } return { a, b, items }; }

// Hai khung có cùng tư thế, cùng chỗ đứng không: chạm khít vào nhau được.
function samePose(p, actor, f, g) { return p.tracks.every(tr => tr.actor !== actor || step(tr) || !tr.keys.length || Math.abs(sample(tr.keys, f / p.fps) - sample(tr.keys, g / p.fps)) < (tr.joint === '$root' && tr.axis !== 'yaw' ? .004 : .4)); }
/** Khoảng trống quanh khối (khung hình): điểm đầu lùi được tới lo, điểm cuối kéo được tới hi. joinA, joinB = đang chung mốc với động tác liền trước, liền sau. */
export function clipRoom(p, n) {
  const { a, b, items } = groupOf(p, n), rest = clipsOf(p, n.actor).filter(m => !items.includes(m)), joinA = rest.some(m => fr(p, m.until) === a), joinB = rest.some(m => fr(p, m.t) === b); let prev = -1, next = Infinity;
  for (const tr of p.tracks) if (tr.actor === n.actor) for (const k of tr.keys) { const f = fr(p, k[0]); if (f < a && f > prev) prev = f; if (f > b && f < next) next = f; }
  return { a, b, items, joinA, joinB, prev, next, lo: joinA ? a : prev < 0 ? 0 : prev + (samePose(p, n.actor, prev, a) ? 0 : 1), hi: joinB ? b : next === Infinity ? Infinity : next - (samePose(p, n.actor, b, next) ? 0 : 1) };
}
const guard = (p, actor, a, b) => { if ((p.studio?.manualLocks || []).some(l => l.actor === actor && l.frame >= a && l.frame <= b)) throw Error('Đoạn này có key đang được bảo vệ · mở khoá trước'); };
const grow = p => { let m = 0; for (const tr of p.tracks) for (const k of tr.keys) if (k[0] > m) m = k[0]; if (m > p.duration + 1e-9) p.duration = Math.ceil(m); };

// Dời key trong [a, b] của một nhân vật đi df khung. keepA, keepB: mốc biên dùng chung với động tác bên cạnh thì để lại một bản cho nó.
function shift(p, actor, a, b, df, { keepA = false, keepB = false } = {}) {
  const inn = f => f >= a && f <= b, go = t => Math.max(0, (fr(p, t) + df) / p.fps), alone = !p.tracks.some(tr => tr.actor !== actor && tr.keys.some(k => inn(fr(p, k[0]))));
  for (const tr of p.tracks) {
    if (tr.actor !== actor || !tr.keys.some(k => inn(fr(p, k[0])))) continue; const at = new Map();
    for (const k of tr.keys) { const f = fr(p, k[0]); if (!inn(f) || keepA && f === a || keepB && f === b) at.set(f, keepB && f === b && !step(tr) ? [k[0], k[1], 'smooth'] : k.slice()); }
    for (const k of tr.keys) {
      const f = fr(p, k[0]); if (!inn(f)) continue; const g = f + df, m = [g / p.fps, ...k.slice(1)], old = at.get(g); if (f === a && !step(tr)) m.splice(2, 2, 'smooth');
      // chạm vào mốc của động tác bên cạnh: tư thế giống nhau; trạng thái chân, tay thì theo động tác bắt đầu ở mốc đó
      if (old && (f === a ? !step(tr) : step(tr))) continue; at.set(g, m);
    }
    tr.keys = [...at].sort((x, y) => x[0] - y[0]).map(x => x[1]);
  }
  for (const n of p.notes || []) if (n.actor === actor && inn(fr(p, n.t)) && (n.until === undefined || inn(fr(p, n.until))) && !(keepB && fr(p, n.t) === b)) { n.t = go(n.t); if (n.until !== undefined) n.until = go(n.until); }
  p.notes?.sort((x, y) => x.t - y.t);
  for (const l of [...p.livePins || [], ...p.studio?.locks || []]) if (l.actor === actor && inn(fr(p, l.from)) && (l.to == null || inn(fr(p, l.to)))) { l.from = go(l.from); if (l.to != null) l.to = go(l.to); if (Array.isArray(l.rot) && Array.isArray(l.rot[0])) for (const r of l.rot) r[0] = go(r[0]); }
  for (const l of p.studio?.manualLocks || []) if (l.actor === actor && inn(l.frame)) l.frame = Math.max(0, l.frame + df);
  for (const k of p.studio?.ikKeys || []) if (k.actor === actor && inn(fr(p, k.t))) k.t = go(k.t);
  if (alone) for (const k of p.studio?.keyBlocks || []) if ((k.layer || 'motion') === 'motion' && inn(fr(p, k.from)) && inn(fr(p, k.to))) { k.from = go(k.from); k.to = go(k.to); }
  grow(p);
}
/** Dời cả khối đi df khung (âm = sớm hơn). Trả về số khung đã dời thật, và lý do nếu bị chặn. */
export function moveClip(p, n, df, { ripple = false } = {}) {
  const r = clipRoom(p, n), d = Math.max(r.lo - r.a, ripple ? df : Math.min(df, r.hi - r.b)); if (d) shift(p, n.actor, r.a, ripple ? Infinity : r.b, d, { keepA: r.joinA, keepB: !ripple && r.joinB });
  return { moved: d, blocked: d === df ? null : d > df ? 'trước' : 'sau' };
}
/** Đổi độ dài khối (khung hình), mốc đầu đứng yên. Đi và chạy dựng lại theo nhịp mới, động tác khác co giãn đều. */
export function resizeClip(p, n, len, { ripple = false } = {}) {
  const r = clipRoom(p, n), { a, b } = r; if (r.items.length > 1) throw Error('Hai động tác đang chồng lên nhau · tách ra trước rồi đổi độ dài'); guard(p, n.actor, a, b);
  const want = Math.max(Math.round(len), n.gait ? Math.ceil(p.fps * .5) : Math.max(3, Math.ceil((b - a) * .2))), end = ripple ? a + want : Math.min(a + want, r.hi), df = end - b; if (!df) return { frames: b - a, blocked: a + want > end ? 'sau' : null };
  const tail = r.joinB ? b : r.next; if (ripple && df > 0 && tail < Infinity) shift(p, n.actor, tail, Infinity, df, { keepA: r.joinB });
  // held: mốc cuối cũ dùng chung với động tác liền sau thì để lại một bản cho nó. start: mốc cuối mới chạm đúng mốc đầu của động tác sau thì giữ mốc đầu đó.
  const keysAt = f => p.tracks.filter(tr => tr.actor === n.actor).map(tr => [tr.joint, tr.axis, tr.keys.find(k => fr(p, k[0]) === f)]).filter(x => x[2]);
  const held = r.joinB && !(ripple && df > 0) ? keysAt(b) : [], start = end > b ? keysAt(end) : [];
  if (n.gait) retuneGait(p, n, n.gait.set, { seconds: (end - a) / p.fps });
  else {
    const K = (end - a) / (b - a), S = f => f <= a ? f : f <= b ? Math.max(a + 1, Math.round(a + (f - a) * K)) : f;
    for (const tr of p.tracks) { if (tr.actor !== n.actor) continue; const at = new Map(); for (const k of tr.keys) { const f = fr(p, k[0]), g = S(f); if (f > b && at.has(f)) { if (!step(tr)) continue; } const m = k.slice(); if (g !== f) m[0] = g / p.fps; at.set(g, m); } tr.keys = [...at].sort((x, y) => x[0] - y[0]).map(x => x[1]); }
    n.until = end / p.fps;
  }
  const put = (list, f, only) => { for (const [joint, axis, k] of list) { const tr = p.tracks.find(t => t.actor === n.actor && t.joint === joint && t.axis === axis); if (!tr || only && !step(tr) && tr.keys.some(q => fr(p, q[0]) === f)) continue; const x = [f / p.fps, k[1], ...step(tr) ? k.slice(2) : ['smooth']]; tr.keys = [...tr.keys.filter(q => fr(p, q[0]) !== f), x].sort((u, v) => u[0] - v[0]); } };
  if (held.length && end !== b) put(held, b); if (end > b && start.length) put(start, end, true);
  if (ripple && df < 0 && tail < Infinity) shift(p, n.actor, tail, Infinity, df);
  grow(p); return { frames: end - a, blocked: end < a + want ? 'sau' : null };
}
/** Xoá cả động tác: key của nhân vật trong khối và tên khối. Động tác chồng lên một đoạn đi / chạy thì đoạn đó được dựng lại như chưa có nó. */
export function deleteClip(p, n) {
  const g = groupOf(p, n), under = g.items.find(m => m !== n && m.gait && fr(p, m.t) <= fr(p, n.t) && fr(p, m.until) >= fr(p, n.until)); p.notes = p.notes.filter(m => m !== n);
  if (under) { retuneGait(p, under, under.gait.set, { hand: null }); return { restored: under }; }
  const a = fr(p, n.t), b = fr(p, n.until), rest = clipsOf(p, n.actor), keepA = rest.some(m => fr(p, m.until) >= a && fr(p, m.t) < a), keepB = rest.some(m => fr(p, m.t) <= b && fr(p, m.until) > b); guard(p, n.actor, a, b);
  for (const tr of p.tracks) if (tr.actor === n.actor) tr.keys = tr.keys.filter(k => { const f = fr(p, k[0]); return f < a || f > b || keepA && f === a || keepB && f === b; });
  // động tác liền trước vốn nhả chân ở cuối: trả lại như vậy, không thì chân bị ghim ở chỗ cũ suốt khoảng trống vừa tạo ra
  for (const tr of p.tracks) if (tr.actor === n.actor && tr.axis === 'contact') { const k = tr.keys.filter(k => fr(p, k[0]) <= a).at(-1); if (k?.[1] && rest.some(m => fr(p, m.until) === fr(p, k[0]))) k[1] = 0; }
  p.tracks = p.tracks.filter(tr => tr.keys.length); return { restored: null };
}
/** Nhân đôi: làm lại đúng động tác đó, bắt đầu từ chỗ và hướng nhân vật đang đứng sau động tác cuối cùng của nó. */
export function copyClip(p, n) {
  let last = fr(p, n.until); for (const tr of p.tracks) if (tr.actor === n.actor) for (const k of tr.keys) last = Math.max(last, fr(p, k[0])); const t = last / p.fps, len = n.until - n.t, g = n.gait; let made;
  if (g) {
    const A = evalLocal(p, n.actor, n.t), B = evalLocal(p, n.actor, t), w = (B.yaw - A.yaw) * R, c = Math.cos(w), s = Math.sin(w), go = ([x, z]) => { const dx = x - A.pos[0], dz = z - A.pos[2]; return [+(B.pos[0] + dx * c + dz * s).toFixed(4), +(B.pos[2] - dx * s + dz * c).toFixed(4)]; };
    const hand = gaitHand(p, n), look = g.look?.map(k => k.to ? { ...k, to: (([x, z]) => [x, k.to[1] + B.pos[1] - A.pos[1], z])(go([k.to[0], k.to[2]])) } : { ...k }), had = new Set(p.notes);
    applyMotion(p, n.actor, n.motion, t, { distance: g.distance, direction: g.direction, skip: g.skip, gait: g.set, speed: g.speed, look, fitUntil: (last + fr(p, n.until) - fr(p, n.t)) / p.fps, note: n.text, ...g.path ? { path: g.path.map(go) } : {} });
    made = p.notes.find(m => !had.has(m)); if (hand.layer) retuneGait(p, made, made.gait.set, { hand: { ...hand, keep: [] } });
  } else { const r = applyClip(p, n.actor, t, extractClip(p, n.actor, n.t, n.until)); made = addNote(p, { t: r.start, until: r.start + len, actor: n.actor, text: n.text, motion: n.motion }); }
  grow(p); return made;
}
