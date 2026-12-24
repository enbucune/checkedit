// RC21.146 · Phông nền: ảnh, video, màu trơn, phông xanh để ghép. Dữ liệu thuần, chạy trong trình duyệt và Node.
// Lưu ở p.studio.backdrop. File ảnh / video nằm trong trình duyệt (backdrop-view.js), project chỉ ghi mã file và cách đặt.
import { attachAt } from './core.js';

export const KINDS = { scene: 'Cảnh 3D', image: 'Ảnh', video: 'Video', color: 'Màu', green: 'Phông xanh' };
export const CHROMA = { green: '#00b140', blue: '#0047bb' };
const HEX = /^#[0-9a-f]{6}$/i, num = (v, lo, hi, d) => Number.isFinite(+v) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, +v)) : d;
export const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

/** Đọc cài đặt phông của cảnh, thiếu hay sai chỗ nào thì lấy mặc định chỗ đó. */
export function backdropOf(p) {
  const b = p?.studio?.backdrop && typeof p.studio.backdrop === 'object' ? p.studio.backdrop : {};
  return {
    kind: Object.hasOwn(KINDS, b.kind) ? b.kind : 'scene', color: HEX.test(b.color) ? b.color : '#8f86a8', chroma: HEX.test(b.chroma) ? b.chroma : CHROMA.green,
    image: file(b.image), video: file(b.video), fit: b.fit === 'contain' ? 'contain' : 'cover', zoom: num(b.zoom, .2, 5, 1), x: num(b.x, -2, 2, 0), y: num(b.y, -2, 2, 0), blur: num(b.blur, 0, 1, 0), light: num(b.light, .1, 2, 1), flip: b.flip === true, start: num(b.start, 0, 86400, 0),
    shadow: num(b.shadow, 0, 1, .4), props: b.props !== false, keyShadow: num(b.keyShadow, 0, 1, 0), keyProps: b.keyProps === true, // phông xanh mặc định chỉ lấy nhân vật và đồ đang cầm
  };
}
const file = f => f && typeof f.id === 'string' && f.id ? { id: f.id, name: String(f.name || 'file nền'), ratio: num(f.ratio, .05, 20, 16 / 9), ...(Number.isFinite(f.length) ? { length: f.length } : {}) } : null;
/** Đổi cài đặt phông. Chỉ ghi những gì khác mặc định cho project gọn. */
export function setBackdrop(p, c = {}) {
  if (c.kind !== undefined && !Object.hasOwn(KINDS, c.kind)) throw Error('kind phải là ' + Object.keys(KINDS).join('/')); for (const k of ['color', 'chroma']) if (c[k] !== undefined && !HEX.test(c[k])) throw Error(k + ' phải là màu dạng #rrggbb');
  const base = backdropOf({}), next = backdropOf({ studio: { backdrop: { ...p.studio?.backdrop, ...c } } }), out = {}; for (const k in next) if (JSON.stringify(next[k]) !== JSON.stringify(base[k])) out[k] = next[k];
  p.studio = { ...p.studio }; if (Object.keys(out).length) p.studio.backdrop = out; else delete p.studio.backdrop; return next;
}
/** Phông đang có hiệu lực, null = để nguyên cảnh 3D. force: 'green' | 'alpha' khi xuất để ghép. */
export function activeBackdrop(p, force = null) {
  const b = backdropOf(p), kind = force || b.kind; if (kind === 'scene') return null; const key = kind === 'green' || kind === 'alpha';
  return { ...b, kind, key, rgb: hexRGB(kind === 'green' ? b.chroma : kind === 'color' ? b.color : '#000000'), file: kind === 'image' ? b.image : kind === 'video' ? b.video : null, shadow: key ? b.keyShadow : b.shadow, props: key ? b.keyProps : b.props };
}
/** Vật có lúc được nhân vật cầm: luôn giữ lại khi tách nền, kể cả lúc đã đặt xuống. */
export const carried = (p, i) => !!p.tracks?.find(t => t.actor === '@object:' + i && t.axis === 'attach')?.keys.some(k => p.characters.some(c => c.id === k[1]?.to)) || !!attachAt(p, i, 0)?.to;
/** Vật thể i có hiện trước phông không. Khối bối cảnh dựng sẵn (hang, vách…) thuộc về cảnh 3D nên không theo ra phông. */
export const keepObject = (p, i, b) => carried(p, i) || !!b.props && !p.objects?.[i]?.visual;

/** Khung video nằm lọt trong khung xem: k = phải thu nhỏ hình bao nhiêu lần để thấy đủ bề ngang, w × h = cỡ khung trên màn. */
export function frameIn(viewW, viewH, aspect) { const k = Math.max(1, aspect / (viewW / viewH)), h = viewH / k; return { k, h, w: Math.min(viewW, h * aspect) }; }
/** Chỗ đặt ảnh nền, đơn vị là chiều cao khung video, gốc ở giữa khung. x, y dương = sang phải, lên trên. */
export function plateRect(ratio, aspect, b) { const fit = b.fit === 'contain' ? Math.min(1, aspect / ratio) : Math.max(1, aspect / ratio), h = fit * b.zoom; return { w: h * ratio, h, x: b.x, y: b.y }; }
/** Giây của video nền tại giây t của cảnh; hết thì phát lại từ đầu. */
export function plateTime(b, t, length) { const s = b.start + t; return length > 0 ? s % length : s; }

const hue = ([r, g, b]) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (!d) return [0, 0]; const h = M === r ? (g - b) / d % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, d / M]; };
/** Nhân vật / đồ vật trùng tông với phông: tách nền sẽ bị thủng chỗ đó. Trả về tên. */
export function keyClash(p, hex) { const [H] = hue(hexRGB(hex)), near = c => { if (!HEX.test(c)) return false; const [h, s] = hue(hexRGB(c)), d = Math.abs(h - H); return s > .3 && Math.min(d, 360 - d) < 38; }; return [...p.characters.filter(c => near(c.color)).map(c => c.name || c.id), ...(p.objects || []).filter((o, i) => near(o.color) && keepObject(p, i, { props: backdropOf(p).keyProps })).map(o => o.name || 'vật thể')]; }

/** Kiểu xuất video. */
export const OUTPUTS = { see: { label: 'Như đang thấy', ext: 'mp4', file: 'video' }, green: { label: 'Phông xanh để ghép', ext: 'mp4', file: 'phong-xanh', force: 'green' }, webm: { label: 'Nền trong suốt, video WebM', ext: 'webm', file: 'nen-trong', force: 'alpha' }, png: { label: 'Nền trong suốt, từng ảnh PNG', ext: 'zip', file: 'nen-trong-png', force: 'alpha' } };
