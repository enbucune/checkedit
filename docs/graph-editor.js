// RC21.77 · Graph Editor cửa sổ lớn (kiểu After Effects): X đỏ / Y xanh lá / Z xanh dương hiện cùng lúc,
// lăn chuột = zoom thời gian, Shift + lăn = zoom giá trị, kéo nền (chuột phải / giữa, hoặc Space + kéo) = dịch,
// F = vừa khung, kéo chấm key = dời key (Shift: chỉ đổi giá trị, Alt: chỉ đổi thời gian), bấm nền = tua tới đó.
// Một lần kéo key = một bước hoàn tác. Hình 3D cập nhật ngay khi kéo.
import {sample,jointLimit,RIG} from './core.js';
import {editGraphKey} from './animation-tools.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit;
const COL = { x: '#ff5f5f', y: '#5fdc6a', z: '#57a6ff', yaw: '#ffc04d' };
const EASES = [['flow', 'Liền mạch'], ['smooth', 'Mượt (dừng ở key)'], ['linear', 'Đều'], ['easeIn', 'Tăng tốc'], ['easeOut', 'Giảm tốc'], ['easeInOut', 'Chậm–nhanh–chậm'], ['strike', 'Lực đánh'], ['overshoot', 'Nảy quá đà'], ['hold', 'Giữ / cắt']];

function css() {
  const s = document.createElement('style');
  s.textContent = `#geDlg{width:min(1400px,94vw);height:min(860px,88vh);padding:0;border:1px solid #2a3a4e;border-radius:10px;background:#0b121b;color:#d6e2f0}
#geDlg[open]{display:flex;flex-direction:column}#geDlg::backdrop{background:rgba(0,0,0,.55)}
#geDlg .geBar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-bottom:1px solid #22303f;font:12px system-ui}
#geDlg .geBar strong{margin-right:6px}#geDlg .geBar .sp{flex:1}#geDlg button.on{background:#2f6fd6;color:#fff;border-color:#2f6fd6}
#geDlg .geAx{font-weight:700;min-width:34px}#geCanvas{flex:1;width:100%;min-height:0;display:block;cursor:crosshair;touch-action:none}
#geDlg .geFoot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:7px 10px;border-top:1px solid #22303f;font:12px system-ui;color:#8da0b6}
#geDlg .geFoot input{width:80px}#geDlg .geFoot label{display:flex;gap:4px;align-items:center;color:#d6e2f0}`;
  document.head.append(s);
}

function build() {
  if ($('geDlg')) return null;
  const d = document.createElement('dialog'); d.id = 'geDlg';
  d.innerHTML = `<div class="geBar"><strong>Graph Editor</strong>
   <select id="geActor" aria-label="Nhân vật"></select><select id="geJoint" aria-label="Khớp"></select>
   <button id="geFollow" title="Lấy khớp đang chọn trên khung 3D">Khớp đang chọn</button>
   <span id="geAxes"></span><span class="sp"></span>
   <button id="geFit" title="Vừa khung (F)">⤢ Vừa khung</button><button id="geFitAll" title="Xem cả thời lượng cảnh">Cả cảnh</button>
   <button id="geClose" title="Đóng (Esc)">Đóng ×</button></div>
  <canvas id="geCanvas"></canvas>
  <div class="geFoot"><span id="geInfo">Lăn chuột: zoom thời gian · Shift+lăn: zoom giá trị · chuột phải / giữa (hoặc Space) + kéo: dịch · F: vừa khung · kéo chấm: dời key (Shift: chỉ giá trị, Alt: chỉ thời gian)</span><span class="sp" style="flex:1"></span>
   <label>Giây <input id="geT" type="number" step="0.01"></label><label>Giá trị <input id="geV" type="number" step="0.1"></label>
   <label>Nội suy tới key <select id="geEase">${EASES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
   <button id="geApply">Cập nhật key</button></div>`;
  document.body.append(d); return d;
}

// ---------- trạng thái ----------
let view = null, sel = null /* {axis,index} */, drag = null, pan = null, spaceDown = false, sig = '';
const st = { actor: '', joint: '', axes: new Set(['x', 'y', 'z']) };
const P = () => E()?.project;
const axesOf = j => j === '$root' ? ['x', 'y', 'z', 'yaw'] : ['x', 'y', 'z'];
const unit = (j, a) => j === '$root' && a !== 'yaw' ? 'm' : '°';
const track = a => P()?.tracks.find(t => t.actor === st.actor && t.joint === st.joint && t.axis === a);
const visible = () => axesOf(st.joint).filter(a => st.axes.has(a)).map(a => ({ a, tr: track(a) })).filter(x => x.tr && x.tr.keys.length);

function fillSelects() {
  const e = E(), p = P(); if (!p) return;
  const acts = p.characters.map(c => [c.id, c.id + (c.name && c.name !== c.id ? ' · ' + c.name : '')]);
  const ga = $('geActor'); if (ga.options.length !== acts.length || [...ga.options].some((o, i) => o.value !== acts[i][0])) ga.replaceChildren(...acts.map(([v, l]) => new Option(l, v)));
  if (!acts.some(([v]) => v === st.actor)) st.actor = acts[0]?.[0] || '';
  ga.value = st.actor;
  const used = new Set(p.tracks.filter(t => t.actor === st.actor && ['x', 'y', 'z', 'yaw'].includes(t.axis)).map(t => t.joint));
  const joints = [['$root', 'Toàn thân (vị trí, hướng)'], ...RIG.map(([n]) => [n, e.jointVN?.(n) || n])].filter(([n]) => n === '$root' || used.has(n));
  const gj = $('geJoint'), key = joints.map(j => j[0]).join(',');
  if (gj.dataset.k !== key) { gj.dataset.k = key; gj.replaceChildren(...joints.map(([v, l]) => new Option(l + (used.has(v) ? '' : ' (chưa có key)'), v))); }
  if (!joints.some(([v]) => v === st.joint)) st.joint = used.has('hips') ? 'hips' : joints[0][0];
  gj.value = st.joint;
  const box = $('geAxes'), want = axesOf(st.joint).join(',');
  if (box.dataset.k !== want) {
    box.dataset.k = want;
    box.replaceChildren(...axesOf(st.joint).map(a => { const b = document.createElement('button'); b.className = 'geAx'; b.dataset.a = a; b.textContent = a.toUpperCase(); b.style.color = COL[a]; b.onclick = () => { st.axes.has(a) ? st.axes.delete(a) : st.axes.add(a); if (!st.axes.size) st.axes.add(a); paint(); }; return b; }));
  }
  for (const b of box.children) { b.classList.toggle('on', st.axes.has(b.dataset.a)); b.style.color = st.axes.has(b.dataset.a) ? '#fff' : COL[b.dataset.a]; b.style.background = st.axes.has(b.dataset.a) ? COL[b.dataset.a] : ''; }
}

function fit(all = false) {
  const p = P(); if (!p) return;
  let t0 = 0, t1 = p.duration, lo = Infinity, hi = -Infinity;
  const vis = visible();
  if (!all) { let ts = vis.flatMap(x => x.tr.keys.map(k => k[0])); if (ts.length > 1) { t0 = Math.min(...ts); t1 = Math.max(...ts); } }
  for (const { tr } of vis) for (let i = 0; i <= 200; i++) { const v = sample(tr.keys, t0 + (t1 - t0) * i / 200); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (!Number.isFinite(lo)) { lo = -10; hi = 10; }
  const padT = (t1 - t0) * .06 || .5, padV = (hi - lo) * .12 || 1;
  view = { t0: t0 - padT, t1: t1 + padT, v0: lo - padV, v1: hi + padV };
  paint();
}

// ---------- vẽ ----------
const cv = () => $('geCanvas');
const M = { l: 58, r: 14, t: 12, b: 26 };
function geom() { const c = cv(), w = c.clientWidth, h = c.clientHeight; return { w, h, X: t => M.l + (t - view.t0) / (view.t1 - view.t0) * (w - M.l - M.r), Y: v => h - M.b - (v - view.v0) / (view.v1 - view.v0) * (h - M.t - M.b), T: x => view.t0 + (x - M.l) / (w - M.l - M.r) * (view.t1 - view.t0), V: y => view.v0 + (h - M.b - y) / (h - M.t - M.b) * (view.v1 - view.v0) }; }
function niceStep(span, px) { const raw = span / Math.max(1, px), p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map(m => m * p).find(s => s >= raw) || raw; }

function paint() {
  const c = cv(), p = P(); if (!c || !p || !$('geDlg').open) return;
  if (!view) { fit(); return; }
  const d = Math.min(2, devicePixelRatio || 1), g = geom(); c.width = Math.round(g.w * d); c.height = Math.round(g.h * d);
  const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = '#0b121b'; x.fillRect(0, 0, g.w, g.h);
  x.font = '11px system-ui'; x.lineWidth = 1;
  // lưới thời gian (theo frame khi zoom sâu)
  const fps = p.fps, ts = Math.max(1 / fps, niceStep(view.t1 - view.t0, (g.w - M.l) / 90));
  for (let t = Math.ceil(view.t0 / ts) * ts; t <= view.t1; t += ts) { const X = g.X(t); x.strokeStyle = '#1b2735'; x.beginPath(); x.moveTo(X, M.t); x.lineTo(X, g.h - M.b); x.stroke(); x.fillStyle = '#6f8297'; x.fillText(ts < .1 ? Math.round(t * fps) + 'f' : +t.toFixed(2) + 's', X + 2, g.h - 8); }
  const vs = niceStep(view.v1 - view.v0, (g.h - M.t - M.b) / 45);
  for (let v = Math.ceil(view.v0 / vs) * vs; v <= view.v1; v += vs) { const Y = g.Y(v); x.strokeStyle = Math.abs(v) < vs / 2 ? '#3a4d63' : '#1b2735'; x.beginPath(); x.moveTo(M.l, Y); x.lineTo(g.w - M.r, Y); x.stroke(); x.fillStyle = '#6f8297'; x.fillText(+v.toFixed(3) + '', 4, Y + 4); }
  // vùng ngoài thời lượng cảnh
  x.fillStyle = 'rgba(0,0,0,.35)'; if (view.t0 < 0) x.fillRect(M.l, M.t, g.X(0) - M.l, g.h - M.t - M.b); if (view.t1 > p.duration) x.fillRect(g.X(p.duration), M.t, g.w - M.r - g.X(p.duration), g.h - M.t - M.b);
  // đường cong
  const vis = visible();
  for (const { a, tr } of vis) {
    x.strokeStyle = COL[a]; x.lineWidth = 2; x.beginPath();
    const n = Math.max(80, Math.round(g.w - M.l - M.r) / 2);
    for (let i = 0; i <= n; i++) { const t = view.t0 + (view.t1 - view.t0) * i / n, Y = g.Y(sample(tr.keys, Math.max(0, Math.min(p.duration, t)))); i ? x.lineTo(g.X(t), Y) : x.moveTo(g.X(t), Y); }
    x.stroke();
    tr.keys.forEach((k, i) => { const on = sel && sel.axis === a && sel.index === i; x.fillStyle = on ? '#fff' : COL[a]; x.strokeStyle = '#0b121b'; x.lineWidth = 1.5; x.beginPath(); x.arc(g.X(k[0]), g.Y(k[1]), on ? 6 : 4.5, 0, 7); x.fill(); x.stroke(); });
  }
  if (!vis.length) { x.fillStyle = '#8da0b6'; x.fillText('Khớp này chưa có keyframe trên các trục đang bật', M.l + 12, M.t + 20); }
  // playhead
  const X = g.X(E().time); x.strokeStyle = '#ff4d5e'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X, M.t); x.lineTo(X, g.h - M.b); x.stroke();
  fields();
}

function fields() {
  const tr = sel && track(sel.axis), k = tr?.keys[sel.index];
  for (const id of ['geT', 'geV', 'geEase', 'geApply']) $(id).disabled = !k;
  if (!k || document.activeElement?.closest?.('.geFoot')) return;
  $('geT').value = +k[0].toFixed(4); $('geV').value = +k[1].toFixed(3);
  const e = k[2] || 'smooth'; if (![...$('geEase').options].some(o => o.value === e)) $('geEase').append(new Option(e, e)); $('geEase').value = e;
  $('geInfo').textContent = `${st.actor} · ${E().jointVN?.(st.joint) || st.joint} · ${sel.axis.toUpperCase()} · key ${sel.index + 1}/${tr.keys.length} · ${unit(st.joint, sel.axis)}`;
}

// ---------- sửa key ----------
const locked = (t) => (P()?.studio?.manualLocks || []).some(l => l.actor === st.actor && l.frame === Math.round(t * P().fps));
function editKey(axis, index, t, v, ease, phase) {
  const e = E(); let res = null, err = null;
  const fn = p => { const tr = p.tracks.find(x => x.actor === st.actor && x.joint === st.joint && x.axis === axis); if (!tr) return; const copy = structuredClone(tr); try { res = editGraphKey(p, copy, index, t, v, ease); tr.keys = copy.keys; } catch (x) { err = x; } };
  if (phase === 'once') { if (!e.tweenBegin()) return null; e.tweenLive(fn); e.tweenEnd(err ? err.message : `Graph Editor: ${st.actor} / ${e.jointVN?.(st.joint) || st.joint} / ${axis.toUpperCase()} · ${res?.[0].toFixed(2)}s = ${res?.[1].toFixed(2)} · Ctrl+Z để hoàn tác`); }
  else e.tweenLive(fn);
  if (err) $('geInfo').textContent = err.message;
  return res;
}

function hitKey(mx, my) {
  const g = geom(); let best = null;
  for (const { a, tr } of visible()) tr.keys.forEach((k, i) => { const d = Math.hypot(g.X(k[0]) - mx, g.Y(k[1]) - my); if (d < 9 && (!best || d < best.d)) best = { d, axis: a, index: i }; });
  return best;
}

function wire() {
  const c = cv(), dlg = $('geDlg');
  const pos = ev => { const r = c.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  c.addEventListener('wheel', ev => {
    ev.preventDefault(); const g = geom(), [mx, my] = pos(ev), f = Math.exp(ev.deltaY * .0015);
    if (ev.shiftKey) { const v = g.V(my); view.v0 = v + (view.v0 - v) * f; view.v1 = v + (view.v1 - v) * f; }
    else { const t = g.T(mx); view.t0 = t + (view.t0 - t) * f; view.t1 = t + (view.t1 - t) * f; }
    paint();
  }, { passive: false });
  c.addEventListener('contextmenu', ev => ev.preventDefault());
  c.addEventListener('pointerdown', ev => {
    const [mx, my] = pos(ev); c.setPointerCapture(ev.pointerId);
    if (ev.button === 1 || ev.button === 2 || spaceDown) { pan = { mx, my, v: { ...view } }; return; }
    const h = hitKey(mx, my);
    if (h) {
      sel = { axis: h.axis, index: h.index }; const k = track(h.axis).keys[h.index];
      if (locked(k[0])) { $('geInfo').textContent = 'Key đang được bảo vệ (IK chính xác › Bảo vệ key); mở bảo vệ trước khi dời'; paint(); return; }
      if (E().playing) E().play();
      if (!E().tweenBegin()) { $('geInfo').textContent = 'Ghi key K hoặc bỏ chỉnh sửa đang dở trước'; return; }
      drag = { axis: h.axis, index: h.index, k0: k.slice(), mx, my, moved: false }; paint(); return;
    }
    sel = null; const t = Math.max(0, Math.min(P().duration, geom().T(mx))); E().seek(Math.round(t * P().fps) / P().fps); paint();
  });
  c.addEventListener('pointermove', ev => {
    const [mx, my] = pos(ev), g = geom();
    if (pan) { const dt = (mx - pan.mx) / (g.w - M.l - M.r) * (pan.v.t1 - pan.v.t0), dv = (my - pan.my) / (g.h - M.t - M.b) * (pan.v.v1 - pan.v.v0); view = { t0: pan.v.t0 - dt, t1: pan.v.t1 - dt, v0: pan.v.v0 + dv, v1: pan.v.v1 + dv }; paint(); return; }
    if (!drag) { c.style.cursor = hitKey(mx, my) ? 'grab' : spaceDown ? 'move' : 'crosshair'; return; }
    drag.moved = true;
    const t = ev.shiftKey ? drag.k0[0] : drag.k0[0] + (g.T(mx) - g.T(drag.mx)), v = ev.altKey ? drag.k0[1] : drag.k0[1] + (g.V(my) - g.V(drag.my));
    const r = editKey(drag.axis, drag.index, t, v, drag.k0[2], 'live');
    if (r) { const tr = track(drag.axis); sel = { axis: drag.axis, index: tr.keys.findIndex(k => Math.abs(k[0] - r[0]) < 1e-9) }; }
    paint();
  });
  const end = () => {
    if (pan) { pan = null; return; }
    if (!drag) return; const d = drag; drag = null;
    const k = track(d.axis)?.keys[sel?.index];
    E().tweenEnd(d.moved && k ? `Graph Editor: ${st.actor} / ${E().jointVN?.(st.joint) || st.joint} / ${d.axis.toUpperCase()} · ${k[0].toFixed(2)}s = ${k[1].toFixed(2)} · Ctrl+Z để hoàn tác` : '');
    paint();
  };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  dlg.addEventListener('keydown', ev => {
    if (ev.target.closest?.('input,select')) { ev.stopPropagation(); return; }
    if (ev.key === ' ') { spaceDown = true; ev.preventDefault(); }
    if (ev.key === 'f' || ev.key === 'F') { fit(); ev.preventDefault(); }
    ev.stopPropagation();
  });
  dlg.addEventListener('keyup', ev => { if (ev.key === ' ') spaceDown = false; ev.stopPropagation(); });
  $('geActor').onchange = () => { st.actor = $('geActor').value; st.joint = ''; sel = null; fillSelects(); fit(); };
  $('geJoint').onchange = () => { st.joint = $('geJoint').value; sel = null; fillSelects(); fit(); };
  $('geFollow').onclick = follow;
  $('geFit').onclick = () => fit(); $('geFitAll').onclick = () => fit(true); $('geClose').onclick = () => dlg.close();
  $('geApply').onclick = () => { if (!sel) return; const r = editKey(sel.axis, sel.index, +$('geT').value, +$('geV').value, $('geEase').value, 'once'); if (r) sel.index = track(sel.axis).keys.findIndex(k => Math.abs(k[0] - r[0]) < 1e-9); paint(); };
  for (const id of ['geT', 'geV']) $(id).addEventListener('keydown', ev => { if (ev.key === 'Enter') $('geApply').click(); });
  $('geEase').onchange = () => $('geApply').click();
  new ResizeObserver(() => paint()).observe(c);
  // vẽ lại khi cảnh đổi (Ctrl+Z, sửa ở chỗ khác) hoặc playhead chạy
  setInterval(() => { const e = E(); if (!dlg.open || !e?.project || drag) return; const s = [e.revision, e.time].join('|'); if (s !== sig) { sig = s; fillSelects(); paint(); } }, 120);
}

function follow() {
  const s = E()?.selected;
  if (s?.actor && !String(s.actor).startsWith('@')) { st.actor = s.actor; st.joint = s.kind === 'joint' ? s.name : '$root'; }
  sel = null; fillSelects(); fit();
}
export function openGraphEditor() { const d = $('geDlg'); if (!d || !P()) return; if (!d.open) d.showModal(); follow(); }

function buttons() {
  const mk = (where, cls) => { if (!where) return; const b = document.createElement('button'); b.type = 'button'; b.className = cls || ''; b.textContent = 'Graph Editor ↗'; b.title = 'Mở Graph Editor cửa sổ lớn: X Y Z cùng lúc, zoom, kéo key'; b.onclick = openGraphEditor; where.after(b); return b; };
  mk($('rc5OpenTimeline'), $('rc5OpenTimeline')?.className);
}

css(); if (build()) { wire(); buttons(); }
