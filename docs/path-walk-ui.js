// RC21.138 · Vẽ lối đi trên sàn và đặt hướng nhìn theo từng thời điểm (nằm trong bảng dáng đi / chạy).
// - ✏ Vẽ lối đi: giữ chuột trái vẽ trên sàn, thả ra là nhân vật đi theo. Bấm một cái = đi thẳng tới đó. Chấm vàng kéo được, bấm vào đường để thêm chấm, nhấp đúp chấm để bỏ.
// - 👁 Nhìn vào đây: dừng ở giây nào thì bấm chỗ cần nhìn ở giây đó. Bấm vào nhân vật khác = nhìn theo người đó.
// Đường và mũi tên là lớp phủ trên màn hình nên không lọt vào video xuất ra.
import { simplifyStroke } from './walk-path.js';
import { gaitNoteAt, gaitEdited, retuneGait, applyMotion, pathLine } from './library.js';
import { evalPose, fk, Q } from './core.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, NS = 'http://www.w3.org/2000/svg', KINDS = { walk: 'Đi bộ', run: 'Chạy' };
const say = t => { $('status').textContent = t; }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
let svg, mode = null, stroke = null, drag = null, sig = '', lineKey = '', line = [], timer = 0, listSig = '';
const actorOf = p => p.characters.find(c => c.id === E().selected?.actor);
const noteNow = (strict = false) => { const e = E(), p = e.project, a = e.selected?.actor; if (!p || !a) return null; const n = gaitNoteAt(p, a, e.time); return n && strict && e.time > n.until - .5 / e.fps ? null : n; };

function css() {
  const s = document.createElement('style');
  s.textContent = `#pwSvg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;overflow:hidden}#pwSvg .ln{fill:none;stroke:#ffd23f;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 2px #000a)}#pwSvg .hit{fill:none;stroke:#0000;stroke-width:16;pointer-events:stroke;cursor:copy}
#pwSvg .pt{fill:#ffd23f;stroke:#2b2205;stroke-width:1.5;pointer-events:all;cursor:grab}#pwSvg .pt:hover{fill:#fff3b0}#pwSvg .pt.end{fill:#ff8a3d}#pwSvg .ink{fill:none;stroke:#fff;stroke-width:3;stroke-dasharray:2 6;stroke-linecap:round}
#pwSvg .lk{stroke:#4fd8ff;stroke-width:2;fill:none;opacity:.55}#pwSvg .lk.now{opacity:1;stroke-width:3}#pwSvg .eye{fill:#0d2a36;stroke:#4fd8ff;stroke-width:2;pointer-events:all;cursor:grab}#pwSvg text{font:600 11px system-ui;fill:#dff7ff;paint-order:stroke;stroke:#0b1620;stroke-width:3px}
#view.pwDraw,#view.pwDraw canvas{cursor:crosshair!important}#pwTip{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:7;background:#0d1620ee;border:1px solid #ffd23f;color:#fff;padding:7px 14px;border-radius:8px;font:13px system-ui;pointer-events:none;white-space:nowrap}#pwTip[hidden]{display:none}
#pwBox{display:grid;gap:6px;border-bottom:1px solid var(--line);padding-bottom:8px}#pwBtns{display:grid;grid-template-columns:1fr 1fr;gap:5px}#pwBtns button{white-space:normal;min-height:32px;font-size:12px;padding:4px}#pwBtns button.on{background:#285a82;border-color:#7fc4ff}
#pwPath{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted)}#pwPath[hidden]{display:none}#pwPath input{width:62px;min-height:24px;text-align:right;color:var(--text);padding:2px 4px}#pwLooks{display:grid;gap:4px}
.pwL{display:grid;grid-template-columns:44px 1fr auto auto;gap:5px;align-items:center;font-size:12px;color:var(--text)}.pwL.now{color:#8fe6ff}.pwL button{min-height:24px;padding:2px 6px;font-size:11.5px;width:auto}.pwL input{width:52px;min-height:24px;text-align:right;color:var(--text);padding:2px 4px}.pwL small{color:var(--muted)}`;
  document.head.append(s);
}
function build() {
  const box = $('gtBox'), view = $('view'); if (!box || !view || $('pwBox')) return false;
  svg = document.createElementNS(NS, 'svg'); svg.id = 'pwSvg'; view.append(svg);
  const tip = document.createElement('div'); tip.id = 'pwTip'; tip.hidden = true; view.append(tip);
  const d = document.createElement('div'); d.id = 'pwBox';
  d.innerHTML = `<div id="pwBtns"><button type="button" id="pwDraw"></button><button type="button" id="pwLook"></button></div>
<div id="pwPath" hidden><span id="pwLen"></span><span style="margin-left:auto">Đi trong</span><input id="pwSecs" type="number" min=".5" step=".1" aria-label="Số giây đi hết lối"><span>giây</span></div><div id="pwLooks"></div>`;
  $('gtInfo').after(d); return true;
}

// ---------- sửa cảnh ----------
const guard = () => { const e = E(); if (e.unsaved && $('autoKey')?.checked) e.commit(); if (e.unsaved) { say('Bấm K để ghi key phần đang chỉnh trước đã'); return false; } return true; };
// Đoạn đã sửa key bằng tay: chỉ dựng lại khi người dùng đã bấm "Vẫn chỉnh dáng" ở bảng bên phải.
const locked = n => { const box = $('gtBox'), no = box.offsetParent ? box.classList.contains('off') : gaitEdited(E().project, n); if (no) say('Đoạn này đã sửa key bằng tay · mở tab Chuyển động và bấm "Vẫn chỉnh dáng" trước'); return no; };
function change(note, what, msg) { // một lần sửa = một bước hoàn tác; lỗi thì cảnh giữ nguyên
  if (locked(note) || !guard()) return false; const e = E(); try { const q = structuredClone({ ...e.project }), m = twin(q, note); retuneGait(q, m, m.gait.set, what); e.mutate(p => { p.tracks = q.tracks; p.notes = q.notes; p.duration = q.duration; }, msg); return true; } catch (err) { say(err.message); return false; }
}
const twin = (q, n) => q.notes.find(m => m.gait && m.actor === n.actor && m.t === n.t && m.until === n.until && m.motion === n.motion);
function finishStroke(points) {
  const e = E(), p = e.project, c = actorOf(p); if (!c || !guard()) return; const old = noteNow(true), t = old ? old.t : Math.round(e.time * e.fps) / e.fps, start = evalPose(p, c.id, t).pos, s = [start[0], start[2]];
  let pts = points.filter((q, i) => i === points.length - 1 || dist(q, s) > .25); pts = simplifyStroke([s, ...pts], .07).slice(1).map(q => q.map(v => +v.toFixed(3)));
  if (!pts.length || dist(pts.at(-1), s) < .1 && pts.length < 3) { say('Lối đi quá ngắn · vẽ dài hơn một chút'); return; }
  if (old) { change(old, { path: pts }, `${old.actor}: đã vẽ lại lối đi · kéo chấm vàng để nắn · Ctrl+Z để hoàn tác`); return; }
  const kind = KINDS[$('motionSel').value] ? $('motionSel').value : 'walk', speed = parseFloat($('mSpeed')?.value) || 1;
  try { const q = structuredClone({ ...p }), r = applyMotion(q, c.id, kind, t, { path: pts, speed, gait: e.gaitStyle?.(kind) }); e.mutate(x => { x.tracks = q.tracks; x.notes = q.notes; x.duration = q.duration; }, `${c.id} · ${KINDS[kind].toLowerCase()} theo lối vẽ, ${r.start.toFixed(1)}–${r.end.toFixed(1)}s · kéo chấm vàng để nắn, Space để xem · Ctrl+Z để hoàn tác`); } catch (err) { say(err.message); }
}
const looks = n => (n.gait.look || []).map(k => ({ ...k })), timeOf = (n, k) => n.t + k.u * (n.until - n.t);
function putLook(key, msg) { const n = noteNow(), e = E(); if (!n) return; const u = Math.max(0, Math.min(1, (e.time - n.t) / (n.until - n.t))), half = .5 / e.fps / (n.until - n.t); change(n, { look: [...looks(n).filter(k => Math.abs(k.u - u) > half), { u, ...key }] }, msg); }
function lookFrom(ev) {
  const e = E(), n = noteNow(); if (!n) return; const hit = e.pointAt(ev), at = `${e.time.toFixed(2)}s`; if (!hit) return;
  if (hit.actor && hit.actor !== n.actor) return putLook({ actor: hit.actor }, `${n.actor}: từ ${at} nhìn theo ${hit.actor}`);
  // bấm sàn = nhìn về phía đó, ngang tầm mắt; giữ Shift = nhìn đúng chỗ vừa bấm trên sàn
  const eye = fk(evalPose(e.project, n.actor, e.time)).pos.head[1], to = hit.point.slice(); if (hit.floor && !ev.shiftKey) to[1] = eye; putLook({ to }, `${n.actor}: từ ${at} nhìn về chỗ vừa bấm · kéo chấm xanh để đổi`);
}

// ---------- chế độ ----------
function setMode(m) {
  mode = m; stroke = null; $('view').classList.toggle('pwDraw', !!m); const tip = $('pwTip'); tip.hidden = !m;
  tip.textContent = m === 'draw' ? 'Giữ chuột trái và vẽ trên sàn · thả ra là xong · bấm một cái = đi thẳng tới đó · Esc: huỷ' : m === 'look' ? `Bấm chỗ cần nhìn tại ${E().time.toFixed(2)}s · bấm nhân vật khác = nhìn theo người đó · Esc: huỷ` : ''; sig = listSig = ''; paint(); panel();
}
function start(m) {
  const e = E(); if (mode === m) return setMode(null); if (!e.project) return; if (!e.selected?.actor) { say('Bấm chọn nhân vật trước'); return; } if (m === 'look' && !noteNow()) { say('Kéo đầu phát vào một đoạn đi hoặc chạy của nhân vật này trước, rồi đặt hướng nhìn'); return; }
  if (!guard()) return; if (e.playing) e.play(); setMode(m);
}

// ---------- vẽ lớp phủ ----------
const el = (tag, at, text) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (text !== undefined) n.textContent = text; return n; };
const poly = pts => { let d = '', pen = false; for (const q of pts) { const s = E().toScreen(q); if (!s.front) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`; pen = true; } return d; };
function paint() {
  const e = E(); if (!svg || !e?.project) return; const show = e.workspace === 'animation' && !e.recording, n = show ? noteNow() : null, out = [];
  if (n) {
    const p = e.project, floor = evalPose(p, n.actor, n.t).pos[1] + .01, pts = drag?.path || n.gait.path;
    if (pts) {
      const key = JSON.stringify([n.actor, n.t, pts, n.motion, e.revision]); if (key !== lineKey) { lineKey = key; try { line = pathLine(p, { ...n, gait: { ...n.gait, path: pts } }); } catch { line = pts; } }
      const d = poly(line.map(q => [q[0], floor, q[1]])); out.push(el('path', { class: 'ln', d }), el('path', { class: 'hit', d }));
      pts.forEach((q, i) => { const s = e.toScreen([q[0], floor, q[1]]); if (s.front) { const c = el('circle', { class: 'pt' + (i === pts.length - 1 ? ' end' : ''), cx: s.x, cy: s.y, r: i === pts.length - 1 ? 8 : 6, 'data-i': i }); c.append(el('title', {}, i === pts.length - 1 ? 'Điểm đến · kéo để dời' : 'Kéo để nắn lối đi · nhấp đúp để bỏ')); out.push(c); } });
    }
    const L = drag?.look || n.gait.look || [], cur = L.reduce((a, k, i) => timeOf(n, k) <= e.time + .5 / e.fps ? i : a, -1);
    L.forEach((k, i) => { const t = timeOf(n, k), w = fk(evalPose(p, n.actor, t)), o = [w.pos.head[0], w.pos.head[1] + .05, w.pos.head[2]], now = i === cur;
      const f = Q.rot(w.q.head, [0, 0, 1]), to = k.ahead ? o.map((v, j) => v + f[j] * .7) : k.actor ? fk(evalPose(p, k.actor, now ? e.time : t)).pos.head : k.to, from = now ? fk(evalPose(p, n.actor, e.time)).pos.head : o, a = e.toScreen(from), b = e.toScreen(to); if (!a.front || !b.front) return;
      out.push(el('path', { class: 'lk' + (now ? ' now' : ''), d: `M${a.x} ${a.y}L${b.x} ${b.y}`, 'stroke-dasharray': k.ahead ? '3 4' : '' })); if (!k.ahead) { const c = el('circle', { class: 'eye', cx: b.x, cy: b.y, r: 7, 'data-look': i }); c.append(el('title', {}, k.actor ? 'Nhìn theo ' + k.actor : 'Kéo để đổi chỗ nhìn')); out.push(c, el('circle', { cx: b.x, cy: b.y, r: 2.5, fill: '#4fd8ff' })); } out.push(el('text', { x: b.x + 10, y: b.y - 8 }, `${t.toFixed(1)}s`)); });
  }
  if (stroke?.length) out.push(el('path', { class: 'ink', d: poly(stroke.map(q => [q[0], stroke.y + .01, q[1]])) }));
  svg.replaceChildren(...out);
}
function panel() {
  const e = E(); if (!e?.project || $('gtBox').hidden || $('gtBox').offsetParent === null) return; const n = noteNow(), again = noteNow(true), active = document.activeElement;
  const s = JSON.stringify([e.revision, n?.t, n?.until, !!again, mode, e.selected?.actor, n?.gait.look?.length ? Math.round(e.time * e.fps) : 0]); if (s === listSig) return; listSig = s;
  $('pwDraw').textContent = mode === 'draw' ? '✕ Thôi vẽ' : again?.gait.path ? '✏ Vẽ lại lối đi' : '✏ Vẽ lối đi'; $('pwDraw').classList.toggle('on', mode === 'draw'); $('pwDraw').title = 'Vẽ lối đi ngay trên sàn, nhân vật đi theo đúng đường đó';
  $('pwLook').textContent = mode === 'look' ? '✕ Thôi chọn' : '👁 Đặt hướng nhìn'; $('pwLook').classList.toggle('on', mode === 'look'); $('pwLook').disabled = !n; $('pwLook').title = n ? 'Dừng ở giây nào thì chọn chỗ nhìn của giây đó' : 'Kéo đầu phát vào trong đoạn đi / chạy trước';
  $('pwPath').hidden = !n?.gait.path; if (n?.gait.path) { $('pwLen').textContent = `Lối đi ${n.gait.distance.toFixed(1)} m`; if (active !== $('pwSecs')) $('pwSecs').value = +(n.until - n.t).toFixed(2); }
  const L = n?.gait.look || [], cur = L.reduce((a, k, i) => timeOf(n, k) <= e.time + .5 / e.fps ? i : a, -1); if (active?.closest?.('#pwLooks') && active.type === 'number') return;
  $('pwLooks').replaceChildren(...L.map((k, i) => { const r = document.createElement('div'); r.className = 'pwL' + (i === cur ? ' now' : ''); r.dataset.i = i; r.innerHTML = `<button type="button" data-do="go" title="Tới giây này">${timeOf(n, k).toFixed(1)}s</button><span>${k.ahead ? 'Nhìn theo lối đi' : k.actor ? 'Nhìn theo ' + k.actor : 'Nhìn vào một điểm'}</span>${k.to ? `<label title="Độ cao chỗ nhìn (mét): nhỏ = nhìn xuống, lớn = nhìn lên"><small>cao </small><input type="number" step=".1" value="${+k.to[1].toFixed(2)}"></label>` : '<span></span>'}<button type="button" data-do="del" title="Bỏ">✕</button>`; return r; }));
  if (n && L.length && cur >= 0 && !L[cur].ahead) { const b = document.createElement('button'); b.type = 'button'; b.id = 'pwAhead'; b.textContent = `Từ ${e.time.toFixed(1)}s nhìn lại theo lối đi`; b.onclick = () => putLook({ ahead: true }, `${n.actor}: từ ${e.time.toFixed(2)}s nhìn theo lối đi`); $('pwLooks').append(b); }
}

// ---------- chuột ----------
function wire() {
  const view = $('view');
  $('pwDraw').onclick = ev => { ev.currentTarget.blur(); start('draw'); }; $('pwLook').onclick = ev => { ev.currentTarget.blur(); start('look'); };
  view.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || !E()?.project) return; const t = ev.target;
    if (mode) { if (t.closest?.('.toolbar,button,input,select')) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (mode === 'look') { lookFrom(ev); setMode(null); return; }
      const c = actorOf(E().project), y = evalPose(E().project, c.id, noteNow(true)?.t ?? E().time).pos[1], q = E().floorAt(ev, y); if (!q) { say('Chỗ đó không phải sàn · vẽ trên mặt sàn'); return; } stroke = [q]; stroke.y = y; view.setPointerCapture?.(ev.pointerId); return; }
    const n = noteNow(); if (!n || t.ownerSVGElement !== svg) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (locked(n)) return;
    if (!guard()) return; const y = evalPose(E().project, n.actor, n.t).pos[1];
    if (t.dataset.look !== undefined) { const k = n.gait.look[+t.dataset.look]; if (k.actor) return; drag = { kind: 'look', i: +t.dataset.look, look: looks(n), y: k.to[1] }; }
    else { const path = n.gait.path.map(q => q.slice()); let i = +t.dataset.i; if (t.dataset.i === undefined) { const q = E().floorAt(ev, y); if (!q) return; const near = v => line.reduce((a, r, j) => dist(r, v) < dist(line[a], v) ? j : a, 0), s = near(q); i = path.findIndex(v => near(v) > s); if (i < 0) i = path.length - 1; path.splice(i, 0, q); } drag = { kind: 'path', i, path, y }; }
    if (!E().tweenBegin()) { drag = null; return; } Object.assign(drag, { n: { actor: n.actor, t: n.t, until: n.until, motion: n.motion }, base: structuredClone({ tracks: E().project.tracks, notes: E().project.notes, duration: E().project.duration }), moved: false }); view.setPointerCapture?.(ev.pointerId);
  }, true);
  const live = () => { timer = 0; if (!drag) return; const d = drag; E().tweenLive(p => { const q = { ...p, ...structuredClone(d.base) }; try { const m = twin(q, d.n); retuneGait(q, m, m.gait.set, d.kind === 'path' ? { path: d.path } : { look: d.look }); Object.assign(p, { tracks: q.tracks, notes: q.notes, duration: q.duration }); d.ok = true; } catch (err) { say(err.message); } }); };
  view.addEventListener('pointermove', ev => {
    if (stroke) { ev.stopImmediatePropagation(); const q = E().floorAt(ev, stroke.y); if (q && dist(q, stroke.at(-1)) > .03 && dist(q, stroke[0]) < 80) { stroke.push(q); paint(); } return; }
    if (!drag) return; ev.stopImmediatePropagation(); const q = E().floorAt(ev, drag.y); if (!q) return; drag.moved = true; if (drag.kind === 'path') drag.path[drag.i] = q.map(v => +v.toFixed(3)); else drag.look[drag.i].to = [q[0], drag.y, q[1]]; paint(); if (!timer) timer = setTimeout(live, 90);
  }, true);
  const up = ev => {
    if (stroke) { ev.stopImmediatePropagation(); const s = stroke; stroke = null; setMode(null); let L = 0; for (let i = 1; i < s.length; i++) L += dist(s[i], s[i - 1]); finishStroke(L < .2 ? [s.at(-1)] : [...s]); return; }
    if (!drag) return; ev.stopImmediatePropagation(); clearTimeout(timer); if (drag.moved) live(); const d = drag; drag = null; timer = 0; E().tweenEnd(d.moved ? (d.kind === 'path' ? 'Đã nắn lối đi · Ctrl+Z để hoàn tác' : 'Đã đổi chỗ nhìn · Ctrl+Z để hoàn tác') : ''); listSig = ''; paint(); panel();
  };
  view.addEventListener('pointerup', up, true); view.addEventListener('pointercancel', up, true);
  view.addEventListener('dblclick', ev => { const n = noteNow(), t = ev.target; if (!n?.gait.path || t.ownerSVGElement !== svg || t.dataset.i === undefined) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (n.gait.path.length < 2) { say('Lối đi cần ít nhất một điểm đến'); return; } change(n, { path: n.gait.path.filter((_, i) => i !== +t.dataset.i) }, 'Đã bỏ một chấm trên lối đi'); }, true);
  window.addEventListener('keydown', ev => { if (ev.key === 'Escape' && mode) { ev.preventDefault(); ev.stopImmediatePropagation(); setMode(null); say('Đã huỷ'); } }, true);
  $('pwBox').addEventListener('keydown', ev => { if (ev.target.matches('input')) { ev.stopPropagation(); if (ev.key === 'Enter') ev.target.blur(); } });
  $('pwSecs').onchange = ev => { const n = noteNow(), v = parseFloat(ev.target.value); ev.target.blur(); listSig = ''; if (n && v >= .5) change(n, { seconds: v }, `${n.actor}: đi hết lối trong ${v} giây`); panel(); };
  $('pwLooks').addEventListener('click', ev => { const b = ev.target.closest('[data-do]'), n = noteNow(); if (!b || !n) return; const i = +b.closest('.pwL').dataset.i; b.blur(); if (b.dataset.do === 'go') E().seek(Math.round(timeOf(n, n.gait.look[i]) * E().fps) / E().fps); else change(n, { look: looks(n).filter((_, j) => j !== i) }, 'Đã bỏ một hướng nhìn'); });
  $('pwLooks').addEventListener('change', ev => { const n = noteNow(), i = +ev.target.closest('.pwL')?.dataset.i, v = parseFloat(ev.target.value); ev.target.blur(); listSig = ''; if (n && Number.isFinite(v)) { const L = looks(n); L[i].to = [L[i].to[0], v, L[i].to[2]]; change(n, { look: L }, 'Đã đổi độ cao chỗ nhìn'); } });
  globalThis.__amsPath = () => paint(); setInterval(() => { panel(); if (mode === 'look' && !noteNow()) setMode(null); }, 150);
}
css();
if (E() && build()) { wire(); globalThis.__amsPathUI = { start, get mode() { return mode; }, get ready() { return !!noteNow(); } }; }
