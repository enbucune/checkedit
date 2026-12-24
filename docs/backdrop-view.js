// RC21.146 · Nạp và vẽ ảnh / video nền. engine.js gọi qua globalThis.__amsBackdrop mỗi lần dựng khung.
// File nền lưu trong trình duyệt của máy này (IndexedDB riêng), project chỉ giữ mã file nên không bị phình.
import * as T from 'three';
import { activeBackdrop, keepObject, plateRect, plateTime } from './backdrop.js';

const DB = 'ams-backdrops', MAX = 600 * 1024 * 1024, EXT = /\.(png|jpe?g|webp|gif|avif|bmp|mp4|webm|mov|m4v)$/i;
let dbp; const open = () => dbp ??= new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }).catch(e => { dbp = null; throw e; });
const read = async id => { const db = await open(); return new Promise((ok, no) => { const r = db.transaction('files').objectStore('files').get(id); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
const write = async rec => { const db = await open(); await new Promise((ok, no) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(rec); tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error || Error('Không lưu được file nền')); }); };

const media = new Map(); // mã file → { kind, el, ratio, length, error, ready }
const changed = () => { dispatchEvent(new Event('ams-backdrop')); globalThis.__amsEdit?.redraw?.(); };
async function element(blob, kind) {
  const url = URL.createObjectURL(blob), el = document.createElement(kind === 'video' ? 'video' : 'img'); if (kind === 'video') { el.muted = true; el.playsInline = true; el.preload = 'auto'; el.loop = false; }
  const why = kind === 'video' ? 'Trình duyệt không đọc được video này, đổi sang MP4 (H.264) rồi thử lại' : 'Trình duyệt không đọc được ảnh này, đổi sang PNG hoặc JPG rồi thử lại';
  await new Promise((ok, no) => { el.addEventListener(kind === 'video' ? 'loadeddata' : 'load', ok, { once: true }); el.addEventListener('error', () => no(Error(why)), { once: true }); el.src = url; }).catch(e => { URL.revokeObjectURL(url); throw e; });
  const w = el.videoWidth || el.naturalWidth, h = el.videoHeight || el.naturalHeight; if (!w || !h) throw Error(why); return { kind, el, w, h, ratio: w / h, length: kind === 'video' && Number.isFinite(el.duration) ? el.duration : 0 };
}
function load(f, kind) {
  let m = media.get(f.id); if (m) return m; m = { kind, ready: null, el: null }; media.set(f.id, m);
  m.ready = (async () => { const r = await read(f.id); if (!r) throw Error('missing'); Object.assign(m, await element(r.blob, r.kind)); if (m.kind === 'video') m.el.addEventListener('seeked', () => { m.seeking = false; globalThis.__amsEdit?.redraw?.(); }); })().catch(e => { m.error = e.message; }).finally(changed); return m;
}
/** Cất file người dùng chọn. Trả về { id, name, ratio, length?, kind }. Chọn lại đúng file cũ thì dùng lại bản đã cất. */
export async function keepFile(file) {
  const kind = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name) ? 'video' : file.type.startsWith('image/') || EXT.test(file.name) ? 'image' : null; if (!kind) throw Error('Chọn file ảnh hoặc video'); if (file.size > MAX) throw Error('File nền lớn hơn 600 MB, nén nhỏ lại rồi thử lại');
  const head = new Uint8Array(await file.slice(0, 1 << 20).arrayBuffer()), sum = new Uint8Array(await crypto.subtle.digest('SHA-256', head)), id = `${kind[0]}${file.size.toString(36)}-${[...sum.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('')}`;
  const m = await element(file, kind); if (!(await read(id))) await write({ id, kind, name: file.name, blob: file }); media.set(id, Object.assign(media.get(id) || {}, m, { error: null, ready: Promise.resolve() })); if (kind === 'video') m.el.addEventListener('seeked', () => { m.seeking = false; globalThis.__amsEdit?.redraw?.(); });
  changed(); return { kind, id, name: file.name, ratio: +m.ratio.toFixed(4), ...(m.length ? { length: +m.length.toFixed(3) } : {}) };
}

// ---------- vẽ nền ra một tấm đúng cỡ khung ----------
let cv = null, cx = null, tex = null, sig = '';
/** b = activeBackdrop, W × H = cỡ khung vẽ (px), aspect = khổ video, fh = chiều cao khung video trên khung vẽ (px). null = nền một màu. */
function plate(b, W, H, aspect, fh) {
  if (!b.file) return null; const m = load(b.file, b.kind); if (!m.el) return null;
  const s = [b.file.id, W, H, aspect.toFixed(4), fh.toFixed(1), b.fit, b.zoom, b.x, b.y, b.blur, b.light, b.flip, m.kind === 'video' ? m.el.currentTime : 0].join('|'); if (s === sig && tex) return tex; sig = s;
  if (!cv || cv.width !== W || cv.height !== H) { cv = document.createElement('canvas'); cv.width = W; cv.height = H; cx = cv.getContext('2d', { alpha: false }); tex?.dispose(); tex = new T.CanvasTexture(cv); tex.colorSpace = T.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = T.LinearFilter; }
  const r = plateRect(m.ratio, aspect, b), w = r.w * fh, h = r.h * fh, x = W / 2 + r.x * fh, y = H / 2 - r.y * fh; cx.filter = 'none'; cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
  cx.filter = [b.blur ? `blur(${(b.blur * .04 * fh).toFixed(1)}px)` : '', b.light !== 1 ? `brightness(${b.light})` : ''].join(' ').trim() || 'none'; cx.imageSmoothingQuality = 'high';
  // khung xem rộng hơn ảnh thì lật gương ảnh sang hai bên cho kín, để mép không lộ khoảng đen
  const N = b.fit === 'contain' ? 0 : 1 + Math.ceil(W / w), M = b.fit === 'contain' ? 0 : 1 + Math.ceil(H / h);
  for (let j = -M; j <= M; j++) for (let i = -N; i <= N; i++) { const X = x + i * w, Y = y + j * h; if (X - w / 2 > W + 40 || X + w / 2 < -40 || Y - h / 2 > H + 40 || Y + h / 2 < -40) continue; cx.save(); cx.translate(X, Y); cx.scale((i & 1 ? -1 : 1) * (b.flip ? -1 : 1), j & 1 ? -1 : 1); cx.drawImage(m.el, -w / 2 - .5, -h / 2 - .5, w + 1, h + 1); cx.restore(); }
  tex.needsUpdate = true; return tex;
}
// Xem trên màn hình: video tự chạy cùng cảnh, lệch quá 0,1 giây thì kéo lại; dừng thì đứng đúng khung.
function follow(b, t, playing, speed) {
  for (const m of media.values()) m.shown = null;
  for (const m of media.values()) if (m.kind === 'video' && m.el && m !== media.get(b?.file?.id) && !m.el.paused) m.el.pause(); if (b?.kind !== 'video' || !b.file) return; const m = load(b.file, 'video'), v = m.el; if (!v) return; const want = plateTime(b, t, m.length);
  if (playing) { v.playbackRate = Math.max(.1, Math.min(8, speed || 1)); if (Math.abs(v.currentTime - want) > .12 && !m.seeking) { m.seeking = true; v.currentTime = want; } if (v.paused) v.play().catch(() => {}); } else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - want) > .012 && !m.seeking) { m.seeking = true; v.currentTime = want; } }
}
/** Khi xuất: chờ video nền tới đúng khung của giây t rồi mới vẽ. */
async function at(p, t) {
  const b = activeBackdrop(p, api.force); if (!b?.file) return; const m = load(b.file, b.kind); await m.ready; if (m.error) throw Error(m.error === 'missing' ? `không thấy file nền "${b.file.name}" trên máy này, chọn lại ở thẻ Dựng cảnh` : m.error); if (m.kind !== 'video') return;
  const v = m.el, want = Math.min(plateTime(b, t, m.length) + .002, Math.max(0, m.length - .02) || Infinity); if (!v.paused) v.pause(); if (m.shown === want) return;
  // 'seeked' báo xong khi hình mới có khi chưa lên: chờ thêm đúng lúc khung hình đó hiện ra, không thì video nền trễ một khung
  await new Promise(ok => { let seek = false, frame = !v.requestVideoFrameCallback, over = false; const end = () => { if (over) return; over = true; clearTimeout(k); v.removeEventListener('seeked', done); ok(); }, check = () => { if (seek && frame) end(); }, done = () => { seek = true; check(); setTimeout(end, 120); }, k = setTimeout(end, 4000); if (!frame) v.requestVideoFrameCallback(() => { frame = true; check(); }); v.addEventListener('seeked', done); v.currentTime = want; }); m.seeking = false; m.shown = want; sig = '';
}
/** Tình trạng file nền: 'ok' | 'loading' | 'missing' | câu báo lỗi. */
export function fileState(f, kind) { if (!f) return 'none'; const m = load(f, kind); return m.error || (m.el ? 'ok' : 'loading'); }

export const api = globalThis.__amsBackdrop = { force: null /* 'green' | 'alpha' trong lúc xuất để ghép */, active(p) { return activeBackdrop(p, this.force); }, keep: keepObject, plate, follow, at };
