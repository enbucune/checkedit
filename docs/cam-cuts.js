// RC21.147 · Chuyển cam: tính toán thuần, chạy trong trình duyệt và Node. Dữ liệu vẫn là project.cameraRig.cuts = [[giây, mã cam]] như RC21.66.
// Người dựng nhìn thấy các KHỐI nối nhau kín cả cảnh: mỗi khối = cam nào đang lên hình, từ giây nào tới giây nào.
import { rigCuts } from './core.js';

export const CAM_COLORS = ['#3d8bfd', '#2ecc71', '#f39c12', '#e05cff', '#ff5d6c', '#1abc9c', '#c0a060', '#8e9bff'];
const fr = (p, t) => Math.round(t * p.fps), sec = (p, f) => f / p.fps, last = p => Math.max(1, Math.floor(p.duration * p.fps + 1e-6));
export const colorOf = (p, id) => CAM_COLORS[Math.max(0, (p.cameraRig?.cams || []).findIndex(c => c.id === id)) % CAM_COLORS.length];
export const nameOf = (p, id) => p.cameraRig?.cams?.find(c => c.id === id)?.name || 'Cam 1';
/** Các khối theo thứ tự thời gian, luôn phủ kín từ 0 tới hết cảnh: [{from, to, id}] (giây). */
export function blocks(p) {
  const r = p.cameraRig; if (!r?.cams?.length) return [{ from: 0, to: p.duration, id: 'cam1' }]; const out = []; let id = r.cams[0].id, from = 0;
  for (const [t, next] of rigCuts(p)) { if (t <= 1e-6) { id = next; continue; } if (fr(p, t) >= last(p)) break; if (next === id) continue; out.push({ from, to: t, id }); from = t; id = next; } out.push({ from, to: p.duration, id }); return out;
}
/** Ghi lại các khối thành cuts, bỏ chỗ chuyển thừa (hai khối liền nhau cùng một cam). */
function put(p, list) { const cuts = []; for (const b of list) if (!cuts.length || cuts.at(-1)[1] !== b.id) cuts.push([cuts.length ? sec(p, fr(p, b.from)) : 0, b.id]); p.cameraRig.cuts = cuts; return blocks(p); }
export const indexAt = (list, t) => { let i = 0; while (i < list.length - 1 && t >= list[i + 1].from - 1e-6) i++; return i; };
/** Từ giây t trở đi lên hình cam id, tới lần chuyển kế tiếp. Trả về false nếu cam đó đang lên hình rồi. */
export function cutTo(p, t, id) {
  if (!p.cameraRig?.cams.some(c => c.id === id)) throw Error('Không có cam ' + id); const B = blocks(p), f = Math.max(0, Math.min(last(p) - 1, fr(p, t))), i = indexAt(B, sec(p, f)), b = B[i]; if (b.id === id) return false;
  if (fr(p, b.from) === f) b.id = id; else B.splice(i, 1, { ...b, to: sec(p, f) }, { from: sec(p, f), to: b.to, id }); put(p, B); return true;
}
/** Dời ranh giữa khối i - 1 và khối i tới giây t. Mỗi khối còn ít nhất một khung, không đè qua khối bên cạnh. */
export function moveEdge(p, i, t) { const B = blocks(p); if (i < 1 || i >= B.length) return null; const lo = fr(p, B[i - 1].from) + 1, hi = Math.min(fr(p, B[i].to), last(p)) - 1, f = Math.max(lo, Math.min(hi, fr(p, t))); B[i].from = B[i - 1].to = sec(p, f); put(p, B); return sec(p, f); }
/** Bỏ khối i: cam trước kéo dài ra; khối đầu thì cam sau lùi về đầu cảnh. */
export function dropBlock(p, i) { const B = blocks(p); if (B.length < 2 || !B[i]) return false; if (i) B[i - 1].to = B[i].to; else B[1].from = 0; B.splice(i, 1); put(p, B); return true; }
/** Đổi cả khối i sang cam khác. */
export function setBlock(p, i, id) { const B = blocks(p); if (!B[i] || B[i].id === id) return false; B[i].id = id; put(p, B); return true; }
/** Nhân đôi một cam cùng mọi key của nó. */
export function copyCam(p, id) { const r = p.cameraRig, c = r.cams.find(x => x.id === id); if (!c) return null; let n = 1; while (r.cams.some(x => x.id === 'cam' + n)) n++; const m = { id: 'cam' + n, name: (c.name + ' bản 2').slice(0, 24), keys: structuredClone(id === r.edit ? p.cameraKeys || [] : c.keys || []) }; r.cams.push(m); return m; }
/** Xoá một cam: khối của nó nhường cho cam đứng trước (hoặc sau). Còn một cam thì trở về cảnh một camera. */
export function removeCam(p, id) {
  const r = p.cameraRig; if (!r || r.cams.length < 2) return false; let B = blocks(p).filter(b => b.id !== id); const rest = r.cams.filter(c => c.id !== id); if (!B.length) B = [{ from: 0, to: p.duration, id: rest[0].id }];
  if (r.edit === id) { p.cameraKeys = rest[0].keys || []; rest[0].keys = []; r.edit = rest[0].id; } r.cams = rest; B[0].from = 0; put(p, B); if (rest.length === 1) delete p.cameraRig; return true;
}
