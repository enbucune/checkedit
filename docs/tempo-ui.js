// RC21.146 · Bảng lớn chỉnh nhanh chậm của MỘT đoạn giữa hai key, nằm ngay trên dải timeline ở mục Nhanh chậm (tl-modes.js mở và gọi).
// Đường cong = tốc độ thật: cao là nhanh, thấp là chậm, chạm vạch 0 là đứng yên, dưới vạch 0 là lùi lại. Tính toán ở tempo.js.
// Bấm lên đường = thêm điểm rồi kéo luôn. Kéo điểm = đổi tốc độ và chỗ. Bấm chỗ trống = đưa đầu phát tới đó. Mũi tên = nhích từng chút, Delete = bỏ điểm.
import { tempoCurve, tempoPoints } from './core.js';
import { RAMPS, addPoint, applyPoints, balance, clamp, easeFrom, flipPoints, movePoint, pointsOf, progress, removePoint, speedAt, widest } from './tempo.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, S = () => globalThis.__amsSeg, UNDO = ' · Ctrl+Z để hoàn tác', NS = 'http://www.w3.org/2000/svg';
const make = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; }, el = (tag, a) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); return n; };
const L = 44, R = 14, T = 20, B = 20, say = t => { $('status').textContent = t; };
let svg, box, sel = -1, drag = null, sig = '', view = null, clip = null, api = null, mine = [];
const cur = () => S()?.cur, shape = () => { const c = cur(); return c ? S().shape(c.t1) : null; };
try { mine = JSON.parse(localStorage.getItem('ams-tempo-mine') || '[]').filter(x => Array.isArray(x?.points) && tempoCurve(x.points)); } catch { mine = []; }

function css() {
  const s = document.createElement('style'); s.id = 'tpCss';
  s.textContent = `#tpBox{display:none;grid-template-columns:minmax(0,1fr) 236px;gap:10px;margin:8px 0 6px}body.tmEase.tpOpen #tpBox{display:grid}#tpGraph{display:block;width:100%;height:var(--tpH,190px);background:#110e1c;border:1px solid var(--line);border-radius:10px;touch-action:none;cursor:default;outline:0}#tpGraph:focus-visible{border-color:#8f77e4}
#tpGraph text{font:10.500px system-ui;fill:var(--muted);user-select:none;-webkit-user-select:none}#tpGraph .g{stroke:#ffffff12}#tpGraph .one{stroke:#ffffff38;stroke-dasharray:4 4}#tpGraph .zero{stroke:#ffffff52}#tpGraph .area{fill:#ffd23f;fill-opacity:.16}#tpGraph .line{fill:none;stroke:#ffd23f;stroke-width:2.2}#tpGraph .hit{fill:none;stroke:transparent;stroke-width:20;cursor:copy}#tpGraph .now{stroke:#fff;stroke-width:1.5}
#tpGraph .pt{fill:#fff;stroke:#ffd23f;stroke-width:3;cursor:grab}#tpGraph .pt.end{fill:#ffd23f;stroke:#fff;stroke-width:1.5}#tpGraph .pt.on{stroke:#a58bf0;fill:#fff;stroke-width:4}#tpGraph .grab{fill:transparent;cursor:grab}#tpGraph.busy .grab{cursor:grabbing}#tpGraph .tick{fill:#b7a3f5}#tpGraph .key{fill:var(--sel)}
#tpSide{display:grid;align-content:start;gap:6px;height:var(--tpH,190px);overflow:auto;scrollbar-width:thin}#tpRamps{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}#tpRamps button{height:27px;padding:0;display:grid;place-items:center;background:var(--panel2);border:1px solid var(--line)}#tpRamps button:hover{border-color:#a58bf0;background:#2d264a}#tpRamps svg{width:36px;height:20px;overflow:visible}#tpRamps path{fill:#a58bf0}#tpRamps .own path{fill:#ffd23f}
#tpNums{display:grid;grid-template-columns:1fr 1fr;gap:6px}#tpNums label{display:flex;align-items:center;gap:5px;font-size:12px;color:var(--muted)}#tpNums input{flex:1;min-width:0;width:40px;height:28px;padding:0 5px;text-align:right;color:var(--text)}#tpSide .r{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}#tpSide .r button,#tpMore{height:28px;padding:0 4px;font-size:12px;width:100%}@media(max-width:1180px){#tpBox{grid-template-columns:minmax(0,1fr) 214px;gap:8px}}@media(max-height:860px){#tpSide{gap:5px}#tpRamps button{height:24px}#tpNums input,#tpSide .r button,#tpMore{height:26px}}body.tpSlim #tpBox{grid-template-columns:minmax(0,1fr)}body.tpSlim #tpSide,body.tpNone #tpBox{display:none!important}`;
  document.head.append(s);
}
const icon = P => { const c = tempoCurve(P[0][0] === 0 ? P : [[0, 0], ...P, [1, 0]]), n = 28, Y = v => 15 - clamp(v / c.total, -.9, 3.4) * 4.2; let d = 'M0 15'; for (let i = 0; i <= n; i++) d += `L${(i / n * 36).toFixed(1)} ${Y(c.speed(i / n) * c.total).toFixed(1)}`; return `<svg viewBox="0 0 36 20" aria-hidden="true"><path d="${d}L36 15Z"/></svg>`; };
export function build(before, hooks) {
  if ($('tpBox')) return; api = hooks; css(); svg = el('svg', { id: 'tpGraph', tabindex: 0, role: 'application', 'aria-label': 'Đường tốc độ của đoạn đang chọn' }); svg.dataset.keys = 'own';
  const ramps = make('div', { id: 'tpRamps' }), num = (id, label, unit, title, step) => { const i = make('input', { id, type: 'number', step, title }); i.setAttribute('aria-label', title); i.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') i.blur(); }; i.onchange = typed; return make('label', { title }, [label, i, unit]); }, b = (id, t, title, fn) => { const x = make('button', { type: 'button', id, textContent: t, title }); x.onclick = () => { x.blur(); fn(); }; return x; };
  const more = make('select', { id: 'tpMore', title: 'Các kiểu đường cong có tên sẵn' }); more.setAttribute('aria-label', 'Kiểu có tên sẵn'); more.onchange = () => { const v = more.value; more.value = ''; more.blur(); if (v) api.kind(v); };
  box = make('div', { id: 'tpBox' }, [svg, make('div', { id: 'tpSide' }, [ramps, make('div', { id: 'tpNums' }, [num('tpU', 'Lúc', '%', 'Điểm đang chọn nằm ở bao nhiêu phần trăm của đoạn', 1), num('tpV', 'Nhanh', '×', 'Tốc độ tại điểm đang chọn: 1 là trung bình, 0 là đứng yên, số âm là lùi lại', .1)]),
    make('div', { className: 'r' }, [b('tpAdd', '＋ Điểm', 'Thêm một điểm tại đầu phát', plus), b('tpDel', 'Bỏ điểm', 'Bỏ điểm đang chọn (Delete)', minus), b('tpFlip', 'Lật', 'Đảo đầu thành cuối', () => write(flipPoints(points()), 'đã lật đường tốc độ'))]),
    make('div', { className: 'r' }, [b('tpCopy', 'Chép', 'Chép đường này để dán sang đoạn khác', () => { clip = points(); say('Đã chép đường tốc độ · bấm đoạn khác rồi bấm Dán'); sync(true); }), b('tpPaste', 'Dán', 'Dán đường vừa chép vào đoạn này', () => clip && write(applyPoints(clip, shape()), 'đã dán đường tốc độ')), b('tpSave', 'Lưu kiểu', 'Cất đường này vào hàng kiểu ở trên để dùng lại', keep)]), more])]);
  before.before(box); fill(); svg.addEventListener('pointerdown', down); svg.addEventListener('keydown', key); svg.addEventListener('contextmenu', ev => { ev.preventDefault(); const i = hitPoint(ev); if (i > 0 && i < points().length - 1) { sel = i; minus(); } }); svg.addEventListener('pointermove', hover); svg.addEventListener('pointerleave', () => { if (!drag) api.tip(''); }); new ResizeObserver(() => sync(true)).observe(svg);
}
function fill() {
  const w = $('tpRamps'); w.replaceChildren(...Object.entries(RAMPS).map(([k, r]) => { const b = make('button', { type: 'button', title: r.label }); b.dataset.k = k; b.setAttribute('aria-label', r.label); b.innerHTML = icon(r.points); b.onclick = () => { b.blur(); ramp(k); }; return b; }),
    ...mine.map((m, i) => { const b = make('button', { type: 'button', className: 'own', title: `${m.name} · chuột phải để bỏ` }); b.setAttribute('aria-label', m.name); b.innerHTML = icon(m.points); b.onclick = () => { b.blur(); write(applyPoints(m.points, shape()), m.name); }; b.oncontextmenu = ev => { ev.preventDefault(); mine.splice(i, 1); store(); say(`Đã bỏ kiểu "${m.name}" khỏi danh sách`); }; return b; }));
  $('tpMore').replaceChildren(new Option('Kiểu có tên sẵn…', ''), ...[...document.querySelectorAll('#segEases button')].map(b => new Option(b.textContent, b.dataset.e)));
}
const store = () => { try { localStorage.setItem('ams-tempo-mine', JSON.stringify(mine)); } catch { say('Trình duyệt không cho lưu kiểu riêng'); } fill(); };
function keep() { const P = points(); if (!P) return; const name = (prompt('Đặt tên cho kiểu này:', `Kiểu ${mine.length + 1}`) || '').trim(); if (!name) return; mine.push({ name: name.slice(0, 30), points: P.map(p => p.map(v => Math.round(v * 1000) / 1000)) }); if (mine.length > 20) mine.shift(); store(); say(`Đã lưu kiểu "${name}", nằm cuối hàng kiểu`); }

// ---------- ghi ----------
const points = () => drag?.P || (cur() ? pointsOf(shape()) : null);
/** Ghi một lần = một bước hoàn tác. */
export function write(P, msg) { const c = cur(); if (!c || !P || !api.ready() || !E().tweenBegin()) return false; const e = easeFrom(P, shape()); E().tweenLive(() => S().put([c.t1], e)); E().tweenEnd(`Đoạn ${c.t0.toFixed(2)} tới ${c.t1.toFixed(2)}s: ${msg}${UNDO}`); S().sync(); api.changed(); sync(true); return true; }
export const ramp = k => { sel = -1; return write(applyPoints(RAMPS[k].points, shape()), RAMPS[k].label.toLowerCase()); };
/** Dùng đường của đoạn này cho mọi đoạn trong danh sách; tốc độ ở hai key của từng đoạn vẫn theo đoạn đó. */
export function spread(list) { const P = points(); if (!P || !api.ready() || !E().tweenBegin()) return 0; E().tweenLive(() => { for (const t of list) { const sh = S().shape(t); S().put([t], easeFrom(P, sh)); } }); E().tweenEnd(`Đã dùng đường tốc độ này cho ${list.length} đoạn${UNDO}`); S().sync(); api.changed(); sync(true); return list.length; }
function plus() { const c = cur(), P = points(), t = E().time; if (!P) return; const u = (t - c.t0) / (c.t1 - c.t0), r = addPoint(P, u > .02 && u < .98 ? u : widest(P)); if (r.index < 0) { say('Đoạn này đã đủ 32 điểm'); return; } sel = r.index; if (r.points === P) { say('Chỗ này đã có điểm rồi, kéo nó để đổi tốc độ'); sync(true); return; } write(r.points, 'đã thêm điểm'); }
const LEAST = 'Đoạn này đứng yên ở hai key nên cần ít nhất một điểm ở giữa';
function minus() { const P = points(); if (!P || sel <= 0 || sel >= P.length - 1) { say(sel < 0 ? 'Bấm chọn một điểm trước' : 'Hai điểm ở hai key không bỏ được, chỉ đổi tốc độ'); return; } const i = sel, Q = removePoint(P, i); if (Q === P) { say(LEAST); return; } sel = -1; write(Q, 'đã bỏ điểm'); }
// đoạn chỉ dài bấy nhiêu nên có lúc không lên / xuống được tới số muốn: nói rõ số thật
const told = (Q, v) => Math.abs(Q[sel][1] - v) > .04 ? `chỉ tới được ${Q[sel][1].toFixed(2)}× vì thời gian đoạn không đổi, thêm điểm để có chỗ bù` : `tốc độ tại điểm này là ${Q[sel][1].toFixed(2)}×`;
function typed() { const P = points(), u = parseFloat($('tpU').value) / 100, v = parseFloat($('tpV').value); if (!P || sel < 0 || !Number.isFinite(u) || !Number.isFinite(v)) { sync(true); return; } const Q = movePoint(P, sel, u, v); write(Q, told(Q, v)); }

// ---------- vẽ ----------
const LEVELS = [2, 3, 4, 6, 8, 12, 20, 30];
function scale(P, grow) { const c = tempoCurve(P); let hi = 0, lo = 0; for (let i = 0; i <= 80; i++) { const v = c.speed(i / 80); hi = Math.max(hi, v); lo = Math.min(lo, v); } let top = LEVELS.find(x => x >= hi * 1.06) || 30, low = lo < -.02 ? Math.min(-.5, Math.floor(lo * 2.4) / 2) : -.35; if (grow && view) { top = Math.max(top, view.top); low = Math.min(low, view.low); } return { top, low }; }
const X = u => L + u * (view.W - L - R), Y = v => T + (view.top - v) / (view.top - view.low) * (view.H - T - B), U = x => (x - L) / (view.W - L - R), V = y => view.top - (y - T) / (view.H - T - B) * (view.top - view.low);
function draw() {
  const c = cur(), W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); if (!c) { svg.replaceChildren(Object.assign(el('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle' }), { textContent: 'Cần ít nhất hai key. Đưa đầu phát vào giữa hai key để chỉnh.' })); return; }
  const P = points(), sh = drag ? { ...drag.shape, ease: easeFrom(P, drag.shape) } : shape(), own = !!tempoPoints(sh.ease), f = progress(sh); view = { W, H, ...scale(P, !!drag) }; const kids = [], add = (t, a, txt) => { const n = el(t, a); if (txt !== undefined) n.textContent = txt; kids.push(n); return n; }, fps = E().fps, frames = Math.max(1, Math.round((c.t1 - c.t0) * fps));
  const step = view.top <= 4 ? 1 : view.top <= 8 ? 2 : view.top <= 12 ? 3 : 5; for (let v = 0; v <= view.top + 1e-6; v += step) { add('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 0 ? 'zero' : v === 1 ? 'one' : 'g' }); add('text', { x: L - 7, y: Y(v) + 3.5, 'text-anchor': 'end' }, v === 0 ? '0' : v + '×'); } if (step > 1) { add('line', { x1: L, x2: W - R, y1: Y(1), y2: Y(1), class: 'one' }); add('text', { x: L - 7, y: Y(1) + 3.5, 'text-anchor': 'end' }, '1×'); }
  const every = [1, 2, 5, 10, 15, 30, 60, 150, 300].find(n => n * (W - L - R) / frames >= 9) || 600; for (let i = every; i < frames; i += every) add('line', { x1: X(i / frames), x2: X(i / frames), y1: T, y2: H - B, class: 'g' });
  // vết từng khung hình: chấm thưa là đang nhanh, chấm dày là đang chậm
  const dots = Math.min(frames, 240); for (let i = 0; i <= dots; i++) add('circle', { cx: X(clamp(f(i / dots), -.03, 1.03)), cy: 9, r: 1.7, class: 'tick' });
  let d = ''; const n = Math.min(400, Math.max(80, Math.round((W - L - R) / 3))), cv = own ? tempoCurve(P) : null; for (let i = 0; i <= n; i++) { const u = i / n, v = cv ? cv.speed(u) : speedAt(f, u, .004); d += (i ? 'L' : 'M') + X(u).toFixed(1) + ' ' + Y(clamp(v, view.low, view.top)).toFixed(1); }
  add('path', { d: `${d}L${X(1)} ${Y(0)}L${X(0)} ${Y(0)}Z`, class: 'area' }); add('path', { d, class: 'line' }); add('path', { d, class: 'hit' });
  for (const [u, t, a] of [[0, c.t0, 'start'], [1, c.t1, 'end']]) { const x = X(u), y = H - 8; add('path', { d: `M${x} ${y - 5}l5 5l-5 5l-5 -5z`, class: 'key' }); add('text', { x: x + (u ? -9 : 9), y: y + 3.5, 'text-anchor': a }, `key ${t.toFixed(2)}s`); } add('text', { x: (L + W - R) / 2, y: H - 4.5, 'text-anchor': 'middle' }, `${(c.t1 - c.t0).toFixed(2)} giây, ${frames} khung`);
  const now = (E().time - c.t0) / (c.t1 - c.t0); if (now >= 0 && now <= 1) add('line', { x1: X(now), x2: X(now), y1: T - 4, y2: H - B + 2, class: 'now' });
  P.forEach(([u, v], i) => { const x = X(u), y = Y(clamp(v, view.low, view.top)); add('circle', { cx: x, cy: y, r: i === sel ? 7 : 6, class: 'pt' + (i && i < P.length - 1 ? '' : ' end') + (i === sel ? ' on' : '') }); add('circle', { cx: x, cy: y, r: 13, class: 'grab', 'data-i': i }); }); svg.replaceChildren(...kids);
}
/** Vẽ lại khi có gì đổi. */
export function sync(force = false) {
  if (!box || !document.body.classList.contains('tpOpen') || !document.body.classList.contains('tmEase') || !E()?.project) return; const c = cur(), s = [E().revision, c?.t0, c?.t1, $('segScope').value, E().time, sel, svg.clientWidth, svg.clientHeight].join('|'); if (!force && s === sig) return; const moved = !sig.startsWith([E().revision, c?.t0, c?.t1].join('|')); sig = s; if (!drag && moved && c && sel >= pointsOf(shape()).length) sel = -1; draw();
  const P = points(), p = P?.[sel], off = !c || E().recording; for (const [id, v, on] of [['tpU', p && Math.round(p[0] * 1000) / 10, !!p && sel > 0 && sel < P.length - 1], ['tpV', p && Math.round(p[1] * 100) / 100, !!p]]) { const i = $(id); i.disabled = off || !on; if (document.activeElement !== i) i.value = p ? v : ''; } $('tpDel').disabled = off || !p || sel === 0 || sel === P.length - 1; $('tpPaste').disabled = off || !clip; for (const id of ['tpAdd', 'tpFlip', 'tpCopy', 'tpSave', 'tpMore']) $(id).disabled = off; for (const b of $('tpRamps').children) b.disabled = off;
}

// ---------- kéo ----------
const at = ev => { const r = svg.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
function hitPoint(ev) { const i = ev.target?.dataset?.i; return i === undefined ? -1 : +i; }
function hover(ev) { if (drag || !view || !cur()) return; const [x, y] = at(ev), u = U(x); if (u < 0 || u > 1 || y < T || y > view.H - B) { api.tip(''); return; } const v = speedAt(progress(shape()), clamp(u, 0, 1)), r = svg.getBoundingClientRect(); api.tip(`${(cur().t0 + u * (cur().t1 - cur().t0)).toFixed(2)}s, nhanh ${v.toFixed(2)}×`, ev.clientX, r.top - 6); }
function down(ev) {
  if (ev.button !== 0 || !cur() || !view || E().recording) return; ev.preventDefault(); svg.focus({ preventScroll: true }); const [x, y] = at(ev), u = clamp(U(x), 0, 1), line = ev.target.classList?.contains('hit'); let i = hitPoint(ev), P = points(), fresh = false;
  if (i < 0 && line && u > .02 && u < .98) { const r = addPoint(P, u); if (r.index < 0) { say('Đoạn này đã đủ 32 điểm'); return; } i = r.index; fresh = r.points !== P; P = r.points; }
  if (i < 0) { sel = -1; if (E().playing) E().play(); const go = e2 => { const c = cur(); if (c) E().seek(clamp(Math.round((c.t0 + clamp(U(at(e2)[0]), 0, 1) * (c.t1 - c.t0)) * E().fps) / E().fps, c.t0, c.t1 - 1 / E().fps)); }; go(ev); const end = () => { removeEventListener('pointermove', go, true); removeEventListener('pointerup', end, true); removeEventListener('pointercancel', end, true); }; addEventListener('pointermove', go, true); addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); sync(true); return; }
  sel = i; drag = { back: S().keep(cur().t1), c: cur(), shape: shape(), P, base: P, i, fresh, x: ev.clientX, y: ev.clientY, on: false, dx: x - X(P[i][0]), dy: y - Y(P[i][1]) }; svg.classList.add('busy'); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('keydown', esc, true); sync(true);
}
function live() { const g = drag; if (!g.on) { if (!api.ready() || !E().tweenBegin()) { stop(); return false; } g.on = true; } E().tweenLive(() => S().put([g.c.t1], easeFrom(g.P, g.shape))); S().sync(); api.changed(true); return true; }
function move(ev) {
  const g = drag; if (!g) return; if (!g.on && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) < 3) return; const [x, y] = at(ev); let u = U(x - g.dx), v = V(y - g.dy); if (ev.shiftKey) u = g.base[g.i][0]; if (ev.altKey) v = g.base[g.i][1]; if (Math.abs(v) < (view.top - view.low) * .018) v = 0; else if (Math.abs(v - 1) < (view.top - view.low) * .012) v = 1; if (y < T + 2) v = view.top * 1.12; // kéo sát mép trên thì thang tự nới
  g.P = movePoint(g.base, g.i, u, clamp(v, -8, 30)); if (!live()) return; sync(true); const p = g.P[g.i], r = svg.getBoundingClientRect(); api.tip(p[1] === 0 ? 'Đứng yên' : `${p[1] < 0 ? 'Lùi lại ' : 'Nhanh '}${Math.abs(p[1]).toFixed(2)}×, ở ${(g.c.t0 + p[0] * (g.c.t1 - g.c.t0)).toFixed(2)}s`, r.left + X(p[0]), r.top + Y(clamp(p[1], view.low, view.top)) - 14);
}
function stop() { removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); removeEventListener('keydown', esc, true); svg.classList.remove('busy'); const g = drag; drag = null; api.tip(''); return g; }
function up() { const g = drag; if (!g) return; if (g.fresh && !g.on) live(); stop(); if (g.on) E().tweenEnd(`Đoạn ${g.c.t0.toFixed(2)} tới ${g.c.t1.toFixed(2)}s: đã chỉnh đường tốc độ${UNDO}`); S().sync(); api.changed(); sync(true); }
function esc(ev) { if (ev.key !== 'Escape' || !drag) return; ev.preventDefault(); ev.stopImmediatePropagation(); const g = drag; stop(); if (g.on) { E().tweenLive(g.back); E().tweenEnd('Đã thôi, đường tốc độ về như cũ'); } sel = -1; S().sync(); api.changed(); sync(true); }
function key(ev) {
  const P = points(), k = ev.key; if (!P || ev.ctrlKey || ev.metaKey) return; const own = () => { ev.preventDefault(); ev.stopPropagation(); };
  if (k === 'Delete' || k === 'Backspace') { own(); if (sel >= 0) minus(); } else if (k === 'Escape' && sel >= 0) { own(); sel = -1; sync(true); } else if (k === 'Tab' && P.length && !ev.shiftKey && sel < P.length - 1 && sel >= 0) { own(); sel++; sync(true); } else if (/^Arrow/.test(k) && sel >= 0) { own(); const big = ev.shiftKey ? 5 : 1, [u, v] = P[sel]; const to = v + (k === 'ArrowUp' ? .05 : k === 'ArrowDown' ? -.05 : 0) * big, Q = movePoint(P, sel, u + (k === 'ArrowRight' ? .01 : k === 'ArrowLeft' ? -.01 : 0) * big, to); if (JSON.stringify(Q) === JSON.stringify(P)) { say('Không nhích thêm được, thêm điểm để có chỗ bù'); return; } write(Q, told(Q, to)); }
}
export const busy = () => !!drag;
export const reset = () => { sel = -1; sig = ''; };
