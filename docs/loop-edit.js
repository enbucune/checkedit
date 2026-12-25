// RC21.149 · Vòng lặp để chỉnh từng bộ phận: khớp nào thuộc phần nào, lặp khúc nào, và nhân bản một động tác của riêng phần đó. Dữ liệu thuần.
import { evalLocal, sample } from './core.js';
const frameOf = (p, t) => Math.round(t * p.fps), num = v => Math.round(v * 1e4) / 1e4;
/** Các phần thân: nhãn, khớp chính để chọn khi bấm, khớp thuộc phần đó. */
export const PARTS = {
  all: { label: 'Cả người', pick: '$root', has: () => true },
  head: { label: 'Đầu', pick: 'head', has: j => /^(neck|head)$/.test(j) },
  body: { label: 'Thân', pick: 'chest', has: j => /^(\$root|hips|spine|chest)$/.test(j) },
  L_arm: { label: 'Tay trái', pick: 'L_wrist', has: j => /^L_(clavicle|shoulder|elbow|forearm|wrist|finger\d_\d|hand)$/.test(j) },
  R_arm: { label: 'Tay phải', pick: 'R_wrist', has: j => /^R_(clavicle|shoulder|elbow|forearm|wrist|finger\d_\d|hand)$/.test(j) },
  L_leg: { label: 'Chân trái', pick: 'L_ankle', has: j => /^L_(hip|knee|ankle|toe\d_\d|foot)$/.test(j) },
  R_leg: { label: 'Chân phải', pick: 'R_ankle', has: j => /^R_(hip|knee|ankle|toe\d_\d|foot)$/.test(j) },
};
export const partOf = joint => !joint || joint === '$root' ? 'all' : Object.keys(PARTS).find(k => k !== 'all' && PARTS[k].has(joint)) || 'all';
/** Các mốc key (khung hình) của một phần thân. */
export function partKeys(p, actor, part) { const S = new Set(), P = PARTS[part] || PARTS.all; for (const tr of p.tracks || []) if (tr.actor === actor && P.has(tr.joint)) for (const k of tr.keys) S.add(frameOf(p, k[0])); return [...S].sort((a, b) => a - b); }
/** Khúc nên lặp quanh giây t: từ key trước tới key sau của phần đang chỉnh (ít nhất 0,8 giây, nhiều nhất 4 giây). */
export function windowAt(p, actor, part, t, { min = .8, max = 4 } = {}) {
  const end = frameOf(p, p.duration), f = Math.max(0, Math.min(end, frameOf(p, t))), K = partKeys(p, actor, part), low = Math.round(min * p.fps), high = Math.round(max * p.fps); let a = K.filter(k => k < f).at(-1), b = K.find(k => k > f);
  if (a === undefined) a = Math.max(0, f - low); if (b === undefined) b = Math.min(end, f + low); for (let guard = 0; b - a < low && guard < 200; guard++) { const x = K.filter(k => k < a).at(-1), y = K.find(k => k > b), dx = x === undefined ? Infinity : f - x, dy = y === undefined ? Infinity : y - f; if (dx === Infinity && dy === Infinity) break; if (dy <= dx) b = y; else a = x; }
  if (b - a < low) { const need = low - (b - a); a = Math.max(0, a - Math.ceil(need / 2)); b = Math.min(end, a + low); a = Math.max(0, Math.min(a, b - low)); } if (b - a > high) { a = Math.max(a, f - Math.round(high / 2)); b = Math.min(b, a + high); } return [a / p.fps, b / p.fps];
}
/** Kéo mép vòng lặp về đúng một key của phần đó nếu ở sát (tính bằng khung hình). */
export function snapKey(p, actor, part, t, near = 3) { const f = frameOf(p, t); let best = null; for (const k of partKeys(p, actor, part)) if (Math.abs(k - f) <= near && (best === null || Math.abs(k - f) < Math.abs(best - f))) best = k; return (best ?? f) / p.fps; }
/**
 * Lặp lại động tác của MỘT phần thân trong [a, b] thêm `times` lần nối ngay sau b. Trả về cảnh mới.
 * Key của phần đó trong khoảng bị phủ được thay; các phần khác và mọi thứ sau đó giữ nguyên. Đầu và cuối khúc lệch nhau thì chia đều phần lệch để không giật ở chỗ nối.
 */
export function repeatPart(p, actor, part, a, b, times, name = (PARTS[part] || PARTS.all).label) {
  const fps = p.fps, A = frameOf(p, a), B = frameOf(p, b), len = B - A, n = Math.max(1, Math.min(60, Math.round(times))); if (len < 2) throw Error('Khúc lặp quá ngắn'); const q = structuredClone(p), P = PARTS[part] || PARTS.all, end = B + len * n; let used = 0;
  for (const tr of q.tracks) {
    if (tr.actor !== actor || !P.has(tr.joint) || part === 'all' && tr.joint === '$root' && ['x', 'z', 'yaw'].includes(tr.axis)) continue; const step = ['contact', 'preset', 'attach'].includes(tr.axis), K = tr.keys, inside = K.filter(k => frameOf(p, k[0]) >= A && frameOf(p, k[0]) <= B); if (!inside.length) continue; used++;
    if (step) { const own = inside.filter(k => frameOf(p, k[0]) < B), out = K.filter(k => frameOf(p, k[0]) < B || frameOf(p, k[0]) > end); for (let i = 1; i <= n; i++) for (const k of own) out.push([num((frameOf(p, k[0]) + len * i) / fps), ...k.slice(1)]); tr.keys = out.sort((x, y) => x[0] - y[0]); continue; }
    const va = sample(K, A / fps), vb = sample(K, B / fps), gap = vb - va, after = sample(K, end / fps), had = K.some(k => frameOf(p, k[0]) > B), at = f => { const k = K.find(k => frameOf(p, k[0]) === f); return k ? [k[1], k[2] || 'smooth'] : [sample(K, f / fps), 'smooth']; }, marks = [...new Set([...inside.map(k => frameOf(p, k[0])), B])].filter(f => f > A).sort((x, y) => x - y), out = K.filter(k => frameOf(p, k[0]) <= B || frameOf(p, k[0]) > end); if (!out.some(k => frameOf(p, k[0]) === B)) out.push([num(B / fps), num(vb), 'smooth']);
    // mỗi vòng bắt đầu từ chỗ vòng trước dừng (vb) rồi trở về đúng động tác gốc trong nửa đầu vòng, nên chỗ nối không giật mà nhịp vẫn đủ biên độ
    const back = u => { const x = Math.min(1, u / .5); return 1 - x * x * (3 - 2 * x); };
    for (let i = 1; i <= n; i++) for (const f of marks) { const [v, e] = at(f), u = (f - A) / len; out.push([num((f + len * i) / fps), num(v + gap * back(u)), e]); }
    if (had && Math.abs(after - vb) > .5 && !K.some(k => frameOf(p, k[0]) === end)) { /* phía sau còn key: để đường cong tự nối từ cuối vòng lặp sang key kế */ } tr.keys = out.sort((x, y) => x[0] - y[0]);
  }
  if (!used) throw Error(`${name} chưa có key nào trong khúc này để lặp lại`); if (end / fps > q.duration) q.duration = Math.ceil(end / fps); return { project: q, end: end / fps, tracks: used };
}
/** Tư thế một phần thân ở đầu và cuối khúc lệch nhau nhiều nhất bao nhiêu độ (để báo vòng lặp có liền không). */
export function seam(p, actor, part, a, b) { const x = evalLocal(p, actor, a), y = evalLocal(p, actor, b), P = PARTS[part] || PARTS.all; let m = 0; for (const j in x.rot) if (P.has(j) && j !== '$root') for (let i = 0; i < 3; i++) m = Math.max(m, Math.abs((((y.rot[j]?.[i] || 0) - (x.rot[j]?.[i] || 0)) % 360 + 540) % 360 - 180)); return m; }
