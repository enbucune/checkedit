// RC21.137 · Phóng to / thu nhỏ timeline keyframe.
// Ghi chú, thanh keyframe, khối gộp và thanh thời gian nằm chung trong một khung cuộn ngang; mọi thứ bên trong đặt theo %, nên nới khung ra là giãn đều.
// ⌘ / Ctrl + lăn hoặc chụm hai ngón: phóng to ngay tại con trỏ. Vuốt ngang hoặc giữ nút giữa kéo: trượt. Lăn thường vẫn nhích từng khung như cũ.
const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit;
const PAD = 7; // chừa hai mép để key ở giây 0 và giây cuối không bị cắt
const FRAME_PX = 46; // phóng hết cỡ: mỗi khung hình rộng chừng này
let grip = null, wrap, inner, z = 1, last = null, range = null, tickSig = '', held = false;
const dur = () => E()?.duration || 0, fps = () => E()?.fps || 30, base = () => wrap.clientWidth || 1;
export const maxZoom = (duration, rate, width) => Math.max(1, duration * rate * FRAME_PX / Math.max(1, width));
/** Chọn khoảng cách vạch: nhãn cách nhau ít nhất `label` px, vạch nhỏ ít nhất `line` px. Đơn vị: khung hình. */
export function tickSteps(pxPerFrame, rate, { label = 44, line = 7 } = {}) {
  const half = rate % 2 ? [] : [rate / 2], steps = [...new Set([1, 2, 5, ...(rate % 10 ? [] : [10]), ...half, rate, 2 * rate, 5 * rate, 10 * rate, 30 * rate, 60 * rate, 300 * rate])].filter(s => s >= rate || rate % s === 0).sort((a, b) => a - b);
  const pick = px => steps.find(s => s * pxPerFrame >= px) ?? steps.at(-1); return { label: pick(label), line: pick(line) };
}
const top = () => maxZoom(dur(), fps(), base());

function css() {
  const s = document.createElement('style');
  s.textContent = `#tlScroll{overflow-x:auto;overflow-y:hidden;position:relative;scrollbar-width:none}#tlScroll::-webkit-scrollbar{height:0}#tlScroll.zoomed{scrollbar-width:auto}#tlScroll.zoomed::-webkit-scrollbar{height:11px}
#tlScroll.zoomed::-webkit-scrollbar-track{background:#141122;border-radius:6px}#tlScroll.zoomed::-webkit-scrollbar-thumb{background:#5c5380;border-radius:6px;border:2px solid #141122}#tlScroll.zoomed::-webkit-scrollbar-thumb:hover{background:#9083c7}
#tlInner{position:relative;box-sizing:border-box;min-width:100%;padding:3px ${PAD}px 0}#tlScroll.pan,#tlScroll.pan *{cursor:grabbing!important}#tlInner #notes{margin-left:0;margin-right:0}
#tlZoom{display:flex;align-items:center;gap:4px;flex:none}#tlZoom button{height:24px;min-width:26px;padding:0 7px;font-size:12px}#tlZoom input{width:92px;margin:0;padding:0;accent-color:var(--accent)}#tlZoom b{font-size:11px;font-weight:600;color:var(--muted);min-width:34px;text-align:right}
#ticks i.fr{background:rgba(255,255,255,.05)}#ticks b.fr{opacity:.55;font-size:8.5px}#ticks b.sec{opacity:1;color:#e0dbf3;font-weight:600}
#tlTip{position:fixed;z-index:60;pointer-events:none;background:#120f1e;border:1px solid #5c5380;color:#efecfa;font:11px system-ui;padding:2px 7px;border-radius:5px;transform:translate(-50%,-100%);white-space:nowrap}#tlTip[hidden]{display:none}`;
  document.head.append(s);
}
function build() {
  const rail = $('rail'), time = $('time'), legend = document.querySelector('.raillegend'); if (!rail || !time || !legend || $('tlScroll')) return false;
  wrap = document.createElement('div'); wrap.id = 'tlScroll'; inner = document.createElement('div'); inner.id = 'tlInner'; wrap.append(inner); rail.before(wrap);
  inner.append(...[$('prodContactRail'), $('notes'), rail, time].filter(Boolean));
  const box = document.createElement('span'); box.id = 'tlZoom'; box.title = 'Phóng to timeline để thấy từng khung hình · ⌘ / Ctrl + lăn chuột hoặc chụm hai ngón ngay trên timeline · vuốt ngang để trượt · phím + và −';
  box.innerHTML = '<button type="button" id="tlOut" aria-label="Thu nhỏ timeline">−</button><input id="tlRange" type="range" min="0" max="100" step="1" value="0" aria-label="Độ phóng timeline"><button type="button" id="tlIn" aria-label="Phóng to timeline">+</button><button type="button" id="tlFit" hidden>Toàn cảnh</button><button type="button" id="tlSel" hidden title="Phóng vừa khít vùng keyframe đang chọn">Vừa vùng chọn</button>';
  const step = $('stepCam'); step && step.parentElement === legend ? step.after(box) : legend.append(box);
  const tip = document.createElement('div'); tip.id = 'tlTip'; tip.hidden = true; document.body.append(tip); return true;
}
/** Phần timeline đang nhìn thấy, theo tỷ lệ 0–1 của cả cảnh. */
const long = () => inner.offsetWidth - 2 * PAD, fracAt = x => (wrap.scrollLeft + x - PAD) / long(), xAt = u => PAD + u * long() - wrap.scrollLeft;
const view = () => z <= 1 ? [0, 1] : [Math.max(0, fracAt(0)), Math.min(1, fracAt(wrap.clientWidth))];

function set(nz, clientX = null) {
  const r = wrap.getBoundingClientRect(), max = top(), play = xAt(E().time / (dur() || 1));
  // không có con trỏ: giữ đầu phát đứng yên nếu đang thấy, không thì giữ giữa khung
  const x = clientX !== null ? Math.max(0, Math.min(r.width, clientX - r.left)) : play >= 0 && play <= r.width ? play : r.width / 2, now = performance.now();
  // phóng liên tục tại một chỗ: nhớ đúng giờ ban đầu dưới con trỏ, không cộng dồn sai số làm tròn
  const at = grip && grip.x === x && now - grip.t < 700 ? grip.at : fracAt(x); grip = { x, at, t: now };
  z = Math.max(1, Math.min(max, nz)); if (z < 1.02) z = 1; inner.style.width = z * 100 + '%'; wrap.classList.toggle('zoomed', z > 1); wrap.scrollLeft = PAD + at * long() - x; sync();
}
function fit(a, b) { const d = dur(), pad = Math.max((b - a) * .06, 2 / fps()), lo = Math.max(0, a - pad), hi = Math.min(d, b + pad); set(d / Math.max(hi - lo, 4 / fps())); wrap.scrollLeft = PAD + lo / d * long(); grip = null; sync(); }
function sync() {
  const m = top(); $('tlRange').value = m > 1 ? Math.round(100 * Math.log(z) / Math.log(m)) : 0; $('tlRange').disabled = m <= 1; $('tlFit').hidden = z <= 1; $('tlSel').hidden = !range; tickSig = ''; ticks($('ticks')); E().redrawLanes?.();
}
// Vạch giờ: chỉ vẽ phần đang thấy (cộng hai bên), phóng to thì hiện tới từng khung hình. Trả về false = dùng vạch thường của app.
function ticks(el) {
  if (!wrap || !el || !dur()) return false; if (z <= 1) { if (el.dataset.zoom) { delete el.dataset.zoom; delete el.dataset.d; el.replaceChildren(); globalThis.__amsEdit.redrawTicks?.(); } return false; }
  const F = dur() * fps(), px = long() / F, s = tickSteps(px, fps()), [v0, v1] = view(), pad = (v1 - v0) * .6, a = Math.max(0, Math.floor((v0 - pad) * F)), b = Math.min(F, Math.ceil((v1 + pad) * F));
  const block = Math.max(1, Math.round((v1 - v0) * F * .5)), sig = [z.toFixed(3), F, fps(), Math.floor(v0 * F / block)].join('|'); if (sig === tickSig && el.dataset.zoom) return true; tickSig = sig; el.dataset.zoom = '1';
  const out = []; for (let f = Math.ceil(a / s.line) * s.line; f <= b; f += s.line) { if (f <= 0 || f >= F) continue; const i = document.createElement('i'), sec = f % fps() === 0; i.className = sec ? 'major' : 'fr'; i.style.left = f / F * 100 + '%'; out.push(i); }
  for (let f = Math.ceil(a / s.label) * s.label; f <= b; f += s.label) { if (f < 0 || f >= F) continue; const t = document.createElement('b'), sec = f % fps() === 0; t.className = sec ? 'sec' : 'fr'; t.textContent = sec ? f / fps() + 's' : f % fps(); t.style.left = f / F * 100 + '%'; out.push(t); }
  el.replaceChildren(...out); return true;
}
// Đầu phát chạy ra ngoài khung nhìn thì cuộn theo; đang đứng yên thì để người dùng tự trượt đi xem chỗ khác.
function follow() {
  const e = E(); if (e?.project && z > 1) {
    if (z > top() + .01) set(top());
    const t = e.time, w = wrap.clientWidth; if (last !== null && t !== last) { const x = xAt(t / dur()); if (x < 0 || x > w) wrap.scrollLeft += held ? (x < 0 ? x : x - w) : e.playing ? x - w * .08 : x - w / 2; } last = t;
  } else last = e?.time ?? null;
  requestAnimationFrame(follow);
}
function wire() {
  const zoomBy = (k, x = null) => { if (E()?.project) set(z * k, x); }, pct = v => Math.pow(top(), v / 100);
  $('tlIn').onclick = ev => { ev.currentTarget.blur(); zoomBy(1.6); }; $('tlOut').onclick = ev => { ev.currentTarget.blur(); zoomBy(1 / 1.6); }; $('tlFit').onclick = ev => { ev.currentTarget.blur(); set(1); };
  $('tlSel').onclick = ev => { ev.currentTarget.blur(); if (range) fit(range.start, range.end); };
  $('tlRange').oninput = ev => { if (E()?.project) set(pct(+ev.target.value)); }; $('tlRange').onchange = ev => ev.target.blur();
  document.addEventListener('ams:range', ev => { range = ev.detail; $('tlSel').hidden = !range; });
  wrap.addEventListener('wheel', ev => {
    if (!E()?.project) return;
    if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); ev.stopPropagation(); if (ev.buttons) return; const d = Math.max(-40, Math.min(40, ev.deltaY * (ev.deltaMode === 1 ? 16 : 1))); zoomBy(Math.exp(-d * .012), ev.clientX); }
    else if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { ev.stopPropagation(); if (z > 1 && ev.buttons) ev.preventDefault(); }
  }, { capture: true, passive: false });
  // Safari và app Mac báo thao tác chụm hai ngón bằng sự kiện riêng
  let g0 = 1; wrap.addEventListener('gesturestart', ev => { ev.preventDefault(); g0 = z; }); wrap.addEventListener('gesturechange', ev => { ev.preventDefault(); if (E()?.project) set(g0 * ev.scale, ev.clientX); }); wrap.addEventListener('gestureend', ev => ev.preventDefault());
  wrap.addEventListener('scroll', () => { $('tlTip').hidden = true; ticks($('ticks')); E()?.redrawLanes?.(); }, { passive: true });
  // Kéo key hoặc kéo chọn vùng ra sát mép: timeline tự cuộn theo để kéo tiếp được xa hơn
  let edge = null; const slide = now => { if (!edge) return; const dt = Math.min(.2, (now - (edge.t ?? now)) / 1000); edge.t = now; const r = wrap.getBoundingClientRect(), over = edge.x < r.left + 26 ? edge.x - r.left - 26 : edge.x > r.right - 26 ? edge.x - r.right + 26 : 0; if (over && z > 1) { const s = wrap.scrollLeft; wrap.scrollLeft += Math.max(-1300, Math.min(1300, over * 27)) * dt; if (wrap.scrollLeft !== s) window.dispatchEvent(new PointerEvent('pointermove', { clientX: edge.x, clientY: edge.y })); } requestAnimationFrame(slide); };
  $('rail').addEventListener('pointerdown', ev => { if (ev.button === 0 && z > 1) { edge = { x: ev.clientX, y: ev.clientY }; requestAnimationFrame(slide); } }, true);
  window.addEventListener('pointermove', ev => { if (edge && ev.isTrusted) { edge.x = ev.clientX; edge.y = ev.clientY; } }, true); for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, () => { edge = null; }, true);
  let pan = null; wrap.addEventListener('pointerdown', ev => { held = true; if (ev.button !== 1 || z <= 1) return; ev.preventDefault(); ev.stopPropagation(); pan = { x: ev.clientX, s: wrap.scrollLeft }; wrap.classList.add('pan'); wrap.setPointerCapture(ev.pointerId); }, true);
  wrap.addEventListener('pointermove', ev => { if (pan) wrap.scrollLeft = pan.s - (ev.clientX - pan.x); });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, () => { held = false; pan = null; wrap.classList.remove('pan'); });
  $('rail').addEventListener('pointermove', ev => { const tip = $('tlTip'); if (z <= 1 || pan || !E()?.project) { tip.hidden = true; return; } const r = $('rail').getBoundingClientRect(), f = Math.round(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * dur() * fps()); tip.textContent = `${(f / fps()).toFixed(2)}s · khung ${f}`; tip.style.left = ev.clientX + 'px'; tip.style.top = r.top - 4 + 'px'; tip.hidden = false; });
  $('rail').addEventListener('pointerleave', () => { $('tlTip').hidden = true; });
  window.addEventListener('keydown', ev => { if (ev.ctrlKey || ev.metaKey || ev.altKey || !['+', '=', '-', '_'].includes(ev.key) || document.body.dataset.workspace === 'character' || document.querySelector('dialog[open]') || ev.target?.matches?.('input,textarea,select,[contenteditable=true]')) return; ev.preventDefault(); zoomBy(ev.key === '-' || ev.key === '_' ? 1 / 1.6 : 1.6); });
  new ResizeObserver(() => { if (E()?.project) sync(); }).observe(wrap); requestAnimationFrame(follow);
}
if (typeof document !== 'undefined') { css(); if (E() && build()) { globalThis.__amsTimeline = { view, ticks, set, fit, scroll: () => wrap.scrollLeft, get zoom() { return z; } }; wire(); if (E().project) sync(); } }
