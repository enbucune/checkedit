// RC21.146 · Đường tốc độ tự do giữa hai key: tính toán thuần, chạy trong trình duyệt và Node. Cách nội suy nằm ở core.js (tempoCurve).
// Mỗi điểm = [u, v]: u là chỗ trong đoạn (0 đầu, 1 cuối), v là nhanh gấp mấy lần tốc độ trung bình của đoạn. 0 = đứng yên, âm = lùi lại.
// Đoạn vẫn dài đúng bấy nhiêu giây và tới đúng tư thế của key, nên nhanh chỗ này thì chỗ khác phải chậm bớt. balance() lo phần chia lại đó.
import { easeValue, flowTime, flowSoft, tempoCurve, tempoEase, tempoPoints } from './core.js';
import { isAnimeEase } from './anime-curves.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r3 = v => Math.round(v * 1000) / 1000, copy = P => P.map(p => p.slice()), GAP = .02;
/** Hàm tiến độ của một đoạn. shape = {ease, bias, bez}: bez là đường Liền mạch của đoạn đó, null nếu không phải kiểu Liền mạch. */
export const progress = ({ ease, bez } = {}) => bez ? u => { const r = flowTime(u, ease); return r <= 0 || r >= 1 ? r : easeValue(r, `cubic-bezier(${bez.join(',')})`); } : u => easeValue(u, ease || 'smooth');
/** Tốc độ có dấu tại u, 1 = trung bình. */
export const speedAt = (f, u, e = .004) => { const a = Math.max(0, u - e), b = Math.min(1, u + e); return (f(b) - f(a)) / (b - a); };
/** Đường tốc độ lấy mẫu đều n + 1 điểm. */
export function speeds(shape, n = 32) { const f = progress(shape), out = []; for (let i = 0; i <= n; i++) out.push(speedAt(f, i / n, Math.min(.5 / n, .01))); return out; }

const mean = P => { const c = tempoCurve(P); return c ? c.total : NaN; };
/** Chia lại để trung bình đúng bằng 1. Điểm nào nằm trong keep thì giữ nguyên số, các điểm còn lại co giãn bù. Không bù nổi thì co cả đường. */
export function balance(P, keep = []) {
  P = copy(P); const hold = new Set(keep), free = P.map((_, i) => i).filter(i => !hold.has(i)), at = c => P.map(([u, v], i) => [u, hold.has(i) ? v : v * c]), all = () => { const m = mean(P); return m > 0 ? P.map(([u, v]) => [u, v / m]) : null; };
  if (!free.length || !free.some(i => P[i][1] > .02)) return all(); const f = c => { const m = tempoMean(at(c)); return m - 1; }; let lo = 0, hi = 1; if (f(lo) > 0) return all(); while (f(hi) < 0 && hi < 200) hi *= 2; if (f(hi) < 0) return all();
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; } const Q = at(hi); return tempoCurve(Q) ? Q : all();
}
// trung bình tính cả khi đường đi gần bằng 0 hoặc âm (tempoCurve từ chối các đường đó)
function tempoMean(P) { const lift = 60, c = tempoCurve(P.map(([u, v]) => [u, clamp((v + lift) / 10, -50, 50)])); return c ? c.total * 10 - lift : NaN; }
const snap0 = v => Math.abs(v) < .03 ? 0 : v; // đoạn đứng yên ở key thì đúng bằng 0, không để sót số lẻ
const flat = () => [[0, 1], [.25, 1], [.5, 1], [.75, 1], [1, 1]];
/** Các điểm của đoạn. Kiểu có sẵn thì lấy mẫu từ đường đang có, nên mở ra kéo tiếp là dáng cũ vẫn còn. */
export function pointsOf(shape) {
  const own = tempoPoints(shape?.ease); if (own) return balance(own) || flat(); if (!shape || shape.ease === 'hold') return flat(); const f = progress(shape), us = isAnimeEase(shape.ease) ? Array.from({ length: 13 }, (_, i) => i / 12) : [0, .25, .5, .75, 1];
  if (us.length === 5) { let k = 0, best = -9; for (let i = 0; i <= 100; i++) { const v = speedAt(f, i / 100); if (v > best + 1e-6) { best = v; k = i / 100; } } if (k > .04 && k < .96 && us.every(u => Math.abs(u - k) >= .1)) us.push(k); us.sort((a, b) => a - b); }
  return balance(us.map(u => [r3(u), snap0(clamp(r3(speedAt(f, u, u && u < 1 ? .004 : .002)), -20, 20))])) || flat();
}
/** Kéo điểm i tới (u, v). Hai đầu chỉ đổi tốc độ. Điểm đang kéo và tốc độ ở hai key được giữ đúng số, các điểm khác bù. */
export function movePoint(P, i, u, v) {
  const Q = copy(P), last = Q.length - 1; if (i > 0 && i < last) Q[i][0] = r3(clamp(u, Q[i - 1][0] + GAP, Q[i + 1][0] - GAP)); Q[i][1] = clamp(v, -8, 30); return balance(Q, [0, i, last]) || balance(Q, [i]) || P;
}
/** Thêm điểm tại u, nằm đúng trên đường đang có nên dáng gần như không đổi. Sát điểm cũ quá thì trả về điểm cũ. */
export function addPoint(P, u, v) {
  if (P.length >= 32) return { points: P, index: -1 }; const near = P.findIndex(p => Math.abs(p[0] - u) < GAP); if (near >= 0) return { points: P, index: near }; const c = tempoCurve(P), Q = copy(P), k = Q.findIndex(p => p[0] > u); Q.splice(k, 0, [r3(u), v ?? c.speed(u) * c.total]); return { points: balance(Q, v === undefined ? [] : [0, k, Q.length - 1]) || P, index: k };
}
/** Chỗ trống rộng nhất, để thêm điểm khi đầu phát không nằm trong đoạn. */
export const widest = P => { let k = 1; for (let i = 2; i < P.length; i++) if (P[i][0] - P[i - 1][0] > P[k][0] - P[k - 1][0] + 1e-9) k = i; return (P[k][0] + P[k - 1][0]) / 2; };
export const removePoint = (P, i) => i <= 0 || i >= P.length - 1 ? P : balance(P.filter((_, k) => k !== i)) || P;
export const flipPoints = P => P.map(([u, v]) => [r3(1 - u), v]).reverse();
/** Danh sách điểm thành ease cho đoạn có dáng shape. Đoạn Liền mạch thì vẫn đi xuyên qua key. */
export const easeFrom = (P, shape) => tempoEase(P.map(([u, v]) => [r3(u), r3(v)]), shape?.bez || null, shape?.bez ? flowSoft(shape.ease) : 0);

/** Kiểu nhiều nhịp. Hai đầu lấy theo đoạn đang có, nên chỗ nối với đoạn bên cạnh không bị khựng thêm. */
export const RAMPS = {
  ncn: { label: 'Nhanh, chậm, nhanh', points: [[.13, 2], [.5, .15], [.87, 2]] }, cnc: { label: 'Chậm, nhanh, chậm', points: [[.22, .25], [.5, 2.6], [.78, .25]] },
  slow: { label: 'Lướt chậm ở giữa', points: [[.18, 2.4], [.3, .25], [.7, .25], [.82, 2.4]] }, stop: { label: 'Dừng giữa chừng', points: [[.2, 2.3], [.4, 0], [.6, 0], [.8, 2.3]] },
  rush: { label: 'Khựng rồi lao', points: [[.4, .12], [.68, .8], [.92, 3.6]] }, brake: { label: 'Lao rồi khựng', points: [[.08, 3.6], [.32, .8], [.6, .12]] },
  wind: { label: 'Lấy đà rồi lao', points: [[.14, -.7], [.3, 0], [.62, 2.8], [.86, 1.5]] }, over: { label: 'Đi lố rồi về', points: [[.22, 2.6], [.52, 1.5], [.76, -.6], [.92, -.1]] },
  beat: { label: 'Giật từng nhịp', points: [[.1, 2.6], [.28, 0], [.42, 2.6], [.6, 0], [.74, 2.6], [.92, 0]] }, calm: { label: 'Đều, êm hai đầu', points: [[.15, 1.1], [.5, 1.1], [.85, 1.1]] },
};
/** Tốc độ ở hai key của đoạn. Đường tự vẽ thì đọc thẳng số đã đặt, không đo lại (đo lại nhiều lần sẽ trôi dần). */
export function endsOf(shape) { const own = tempoPoints(shape?.ease); if (own) { const P = balance(own); return [P[0][1], P.at(-1)[1]].map(v => clamp(v, 0, 3)); } const f = progress(shape); return [snap0(clamp(speedAt(f, 0, .002), 0, 3)), snap0(clamp(speedAt(f, 1, .002), 0, 3))]; }
/** Áp một bộ điểm giữa vào đoạn: tốc độ ở hai key giữ như đang có. Bộ điểm đủ cả hai đầu thì dùng nguyên. */
export function applyPoints(points, shape) { const whole = points[0][0] === 0 && points.at(-1)[0] === 1, [a, b] = endsOf(shape), P = whole ? copy(points) : [[0, a], ...copy(points), [1, b]]; return (whole ? balance(P) : balance(P, [0, P.length - 1])) || flat(); }
