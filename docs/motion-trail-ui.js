// RC21.139 · Đường chuyển động trên khung 3D (phím T): mỗi chấm nhỏ = một khung hình, hình thoi trắng = keyframe.
// Bấm vào một điểm = tới khung đó. Kéo điểm = sửa dáng ngay tại khung đó (kéo vào chấm nhỏ thì tự thêm keyframe). Giữ Shift = chỉ lên / xuống.
// RC21.142 · Giữ Alt (Option) kéo ngang một hình thoi = đổi giờ của keyframe đó: sang phải trễ hơn, sang trái sớm hơn, tư thế giữ nguyên.
// RC21.144 · Mềm theo → "Tự đặt thời gian": tay lên trong mấy giây, ở trên bao lâu, hạ về gốc mấy giây, nhanh trước hay chậm trước. Đổi số là lần kéo vừa rồi đổi theo.
// Vẽ bằng lớp phủ 2D nên không lọt vào ảnh và video xuất ra.
import { TRAILS, trailKeys, trailPoint, moveTrail, autoReach, retimeTrail } from './motion-trail.js';
import { holdAt, nudgeHold, holdTitle } from './holds.js';
import { softenEdit } from './soft-edit.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, KEY = 'ams-trail', say = t => { $('status').textContent = t; };
const OWN = { before: .3, stay: 0, after: .5, outBias: 0, over: 0 }; let st = { on: false, parts: Object.keys(TRAILS), span: 1.5, reach: 'auto', own: { ...OWN } }, last = null /* lần kéo vừa rồi, để đổi thời gian hồi cho chính nó */, redo = null; try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; st.parts = st.parts.filter(p => TRAILS[p]); st.own = { ...OWN, ...st.own }; } catch { }
const reachNow = () => st.reach === 'own' ? { ...st.own } : st.reach;
const save = () => localStorage.setItem(KEY, JSON.stringify(st));
let cv, bar, cache = new Map(), cacheKey = '', keys = {}, marks = [], hover = null, drag = null, raf = 0;

function css() {
  const s = document.createElement('style');
  s.textContent = `#mtCv{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}#view.mtGrab canvas{cursor:grab!important}#view.mtDrag canvas{cursor:grabbing!important}
#mtBar{position:absolute;left:8px;top:48px;z-index:6;display:flex;align-items:center;gap:5px;background:#151124ee;border:1px solid #3e375a;border-radius:10px;padding:6px 8px;box-shadow:0 4px 18px #0007;max-width:calc(100% - 16px);flex-wrap:wrap}#mtBtn{height:30px;margin-left:6px;padding:0 11px;font-size:12.5px;width:auto}#mtBtn.on{background:#3d2f7b;border-color:#b1a0f8}#mtBar[hidden]{display:none}
#mtBar button{height:26px;padding:0 9px;font-size:12px;border-radius:7px;width:auto;opacity:.5}#mtBar button.on{opacity:1}#mtBar button i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:0}#mtBar select{height:26px;font-size:12px;padding:0 4px;max-width:150px}#mtBar label{font-size:11.5px;color:var(--muted);display:flex;align-items:center;gap:4px;margin-left:6px}#mtBar #mtOff{opacity:.8;padding:0 8px}#mtOwn{flex-basis:100%;display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center;border-top:1px solid #3e375a;padding-top:5px;margin-top:2px}#mtOwn[hidden]{display:none}#mtOwn label{margin-left:0;color:#dbd6f0;font-size:12px!important;gap:5px!important}#mtOwn input[type=number]{width:56px;height:24px;text-align:right;padding:0 4px;color:var(--text)}#mtOwn input[type=range]{width:86px;margin:0;accent-color:#ffd23f}`;
  document.head.append(s);
}
function build() {
  const view = $('view'), box = $('trail'); if (!view || !box || $('mtCv')) return false;
  cv = document.createElement('canvas'); cv.id = 'mtCv'; view.append(cv);
  bar = document.createElement('div'); bar.id = 'mtBar'; bar.hidden = true;
  bar.innerHTML = Object.entries(TRAILS).map(([k, p]) => `<button type="button" data-p="${k}"><i style="background:${p.color}"></i>${p.label}</button>`).join('') +
    `<label title="Hiện đường đi trước và sau mốc đang đứng">Hiện<select id="mtSpan"><option value="0.75">0,75 giây</option><option value="1.5">1,5 giây</option><option value="3">3 giây</option><option value="0">Cả cảnh</option></select></label>
<label title="Kéo một điểm thì các keyframe hai bên mềm theo tới đâu. Tự động: kéo càng xa thì càng nhiều khung mềm theo, key ở xa đứng yên. Chỉ key này: không key nào khác đổi, tay có thể giật nếu key kề nằm sát">Mềm theo<select id="mtReach"><option value="auto">Tự động</option><option value="0">Chỉ key này</option><option value="0.15">0,15 giây</option><option value="0.3">0,3 giây</option><option value="0.6">0,6 giây</option><option value="own">Tự đặt thời gian…</option></select></label><button type="button" id="mtOff" title="Tắt đường chuyển động (T)">✕</button><div id="mtOwn" hidden>${[['before', 'Lên trong', 0, 2, .05, 'Bắt đầu rời chuyển động gốc trước đó mấy giây'], ['stay', 'Ở trên', 0, 5, .1, 'Giữ ở chỗ vừa kéo bao lâu'], ['after', 'Hạ về gốc trong', .05, 4, .05, 'Mất mấy giây để về đúng chuyển động gốc: ngắn = hạ nhanh, dài = hạ từ từ']].map(([k, n, a, b, s, t]) => `<label title="${t}">${n}<input type="number" data-own="${k}" min="${a}" max="${b}" step="${s}">giây</label>`).join('')}<label title="Trái: rời tay từ từ rồi rơi nhanh. Phải: hạ nhanh ngay rồi êm dần khi về tới gốc">Nhịp hạ: chậm trước<input type="range" data-own="outBias" min="-1" max="1" step="0.05">nhanh trước</label><label title="Tay hạ lố qua gốc một chút rồi mới về đúng">Hạ quá đà<input type="range" data-own="over" min="0" max="0.4" step="0.02"></label></div>`;
  view.append(bar); $('mtSpan').value = String(st.span); $('mtReach').value = String(st.reach); showOwn(); box.checked = st.on;
  const tools = document.querySelector('.toolbar'), ik = tools?.querySelector('[data-tool="ik"]'), seg = ik?.closest('.seg') || ik?.parentElement;
  if (seg && !$('mtBtn')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'mtBtn'; b.textContent = 'Đường chuyển động'; b.title = 'Hiện đường chuyển động của đầu, hông, tay, chân và kéo thẳng trên đường để sửa (T)'; seg.after(b); b.onclick = () => { b.blur(); toggle(); }; }
  return true;
}
function showOwn() { $('mtOwn').hidden = st.reach !== 'own'; for (const i of bar.querySelectorAll('[data-own]')) if (i !== document.activeElement) i.value = st.own[i.dataset.own]; }
function toggle(on = !st.on) { st.on = on; $('trail').checked = on; save(); hover = null; sync(); if (on && !E()?.selected?.actor) say('Bấm chọn nhân vật để hiện đường chuyển động'); redraw(); }
const redraw = () => { E()?.redraw?.(); paint(); };
const live = () => { const e = E(); return st.on && !!e?.project && e.workspace === 'animation' && !e.recording && !!e.selected?.actor && e.project.characters.some(c => c.id === e.selected.actor); };
function sync() { const on = live(); bar.hidden = !on; $('mtBtn')?.classList.toggle('on', st.on); for (const b of bar.querySelectorAll('[data-p]')) b.classList.toggle('on', st.parts.includes(b.dataset.p)); }

// ---------- dữ liệu ----------
function prepare() {
  const e = E(), p = e.project, id = e.selected.actor, k = [id, p.fps, p.duration, drag ? 'kéo' : e.revision].join('|');
  if (k !== cacheKey) { if (!drag) cache.clear(); cacheKey = k; keys = Object.fromEntries(st.parts.map(x => [x, new Set(trailKeys(p, id, x))])); }
  const last = Math.round(p.duration * p.fps), now = Math.round(e.time * p.fps), w = st.span ? Math.round(st.span * p.fps) : last, a = Math.max(0, now - w), b = Math.min(last, now + w), step = Math.max(1, Math.ceil((b - a) / 900));
  const F = []; for (let f = a; f <= b; f += step) F.push(f); if (F.at(-1) !== b) F.push(b); for (const f of F) if (!cache.has(f)) cache.set(f, trailPoint(p, id, f)); return { F, now, w: Math.max(1, st.span ? w : Math.min(last, 3 * p.fps)) };
}
function paint() {
  if (!cv) return; const W = cv.clientWidth, H = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); marks = []; if (!live()) return; const e = E(), { F, now, w } = prepare(), focus = Object.keys(TRAILS).find(k => TRAILS[k].joint === e.selected.name || TRAILS[k].keys.test(e.selected.name || ''));
  g.lineJoin = g.lineCap = 'round';
  for (const part of st.parts) {
    const T = TRAILS[part], dim = focus && e.selected.name !== '$root' && focus !== part ? .55 : 1, S = F.map(f => ({ f, part, key: !!keys[part]?.has(f), ...e.toScreen(cache.get(f)[part]) })), al = f => dim * (.28 + .72 * Math.max(0, 1 - Math.abs(f - now) / w));
    g.strokeStyle = T.color; for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i]; if (!a.front || !b.front) continue; g.globalAlpha = al(b.f); g.lineWidth = 2.4; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    g.fillStyle = T.color; for (const s of S) if (s.front && !s.key) { g.globalAlpha = al(s.f); g.beginPath(); g.arc(s.x, s.y, 2.3, 0, 7); g.fill(); }
    // key sát nhau (đoạn đi bộ) thì hình thoi nhỏ lại cho khỏi dính chùm; trỏ vào vẫn phóng to
    let last = null; for (const s of S) if (s.front) { marks.push(s); if (!s.key) continue; const near = last ? Math.hypot(s.x - last.x, s.y - last.y) : 99; last = s; g.globalAlpha = Math.min(1, al(s.f) + .2); dia(g, s.x, s.y, near < 13 && s.f !== now ? 3 : 4.8, '#fff', near < 13 ? '#0b111855' : '#0b1118aa'); }
    const cur = S.find(s => s.f === now); if (cur?.front) { g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(cur.x, cur.y, 8, 0, 7); g.stroke(); }
  }
  const h = drag ? marks.find(m => m.part === drag.part && m.f === drag.f) : hover && marks.find(m => m.part === hover.part && m.f === hover.f);
  if (h) { g.globalAlpha = 1; dia(g, h.x, h.y, 7.5, '#ffd23f', '#0b1118'); const t = `${TRAILS[h.part].label} · ${(h.f / e.fps).toFixed(2)}s · khung ${h.f}${h.key ? '' : drag ? '' : ' · kéo để thêm key'}`; g.font = '600 12px system-ui'; const tw = g.measureText(t).width, x = Math.min(W - tw - 16, h.x + 14), y = Math.max(24, h.y - 14); g.fillStyle = '#0b1118dd'; g.beginPath(); g.roundRect(x - 6, y - 15, tw + 12, 21, 5); g.fill(); g.fillStyle = '#fff'; g.fillText(t, x, y); }
  g.globalAlpha = 1;
}
function dia(g, x, y, r, fill, line) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 1.4; g.stroke(); }

// ---------- chuột ----------
function hit(ev) { // hình thoi được ưu tiên hơn chấm nhỏ; đang dùng công cụ IK thì chừa chấm IK ở dáng hiện tại ra
  const r = $('view').getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, now = Math.round(E().time * E().fps), ik = $('tool').value === 'ik'; let best = null, bd = 1e9;
  // công cụ IK đang bật và trỏ trúng dáng hiện tại: đoạn ít key thì để IK lo; đoạn dày key (đi bộ) thì kéo theo đường để hai bên mềm theo, không lòi gai
  if (ik) { const c = marks.filter(m => m.f === now && Math.hypot(m.x - x, m.y - y) < 14).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (c) return (st.reach === 'auto' ? autoReach(E().project, E().selected.actor, c.part, now) : st.reach === 'own' ? 1 : st.reach) > 0 ? { part: c.part, f: c.f, key: c.key } : null; }
  for (const m of marks) { const d = Math.hypot(m.x - x, m.y - y), lim = m.key ? 11 : 7; if (d > lim) continue; const s = d - (m.key ? 6 : 0) - (m.f === now ? 4 : 0)/* hình thoi và khung đang đứng được ưu tiên hơn chấm kế bên */; if (s < bd) { bd = s; best = m; } } return best && { part: best.part, f: best.f, key: best.key };
}
const guard = () => { const e = E(); if (e.unsaved && $('autoKey')?.checked) e.commit(); if (e.unsaved) { say('Bấm K để ghi key phần đang chỉnh trước đã'); return false; } return true; };
function wire() {
  const view = $('view'), busy = () => view.classList.contains('pwDraw');
  view.addEventListener('pointermove', ev => {
    if (drag) { ev.stopImmediatePropagation(); if (!drag.on && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 4) return; if (!drag.on && !begin()) { drag = null; return; } drag.ev = { clientX: ev.clientX, clientY: ev.clientY, shiftKey: ev.shiftKey }; if (!raf) raf = requestAnimationFrame(step); return; }
    if (!live() || busy() || ev.buttons || ev.target.closest?.('#mtBar')) { if (hover) { hover = null; view.classList.remove('mtGrab'); paint(); } return; }
    const h = hit(ev); if (h?.part !== hover?.part || h?.f !== hover?.f) { hover = h; view.classList.toggle('mtGrab', !!h); paint(); }
  }, true);
  view.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || !live() || busy() || ev.target.closest?.('#mtBar,button,select,input')) return; const h = hit(ev); if (!h) return; ev.preventDefault(); ev.stopImmediatePropagation(); const e = E(); if (e.playing) e.play();
    drag = { ...h, x: ev.clientX, y: ev.clientY, on: false, time: ev.altKey && h.key }; view.setPointerCapture?.(ev.pointerId);
  }, true);
  const up = ev => { if (!drag) return; ev.stopImmediatePropagation(); if (raf) { cancelAnimationFrame(raf); step(); } const d = drag; drag = null; cacheKey = ''; view.classList.remove('mtDrag');
    if (!d.on) { E().seek(d.f / E().fps); E().pickJoint(E().selected.actor, TRAILS[d.part].joint); say(`${TRAILS[d.part].label} · khung ${d.f}${d.key ? ' · keyframe' : ''} · kéo điểm này để sửa${d.key ? ', giữ Alt kéo ngang để đổi giờ' : ''}`); return; }
    if (d.time) { const e = E(), a = (d.f0 / e.fps).toFixed(2), b = (d.f / e.fps).toFixed(2); e.tweenEnd(d.f === d.f0 ? (d.stuck || 'Giờ của key không đổi') : `${TRAILS[d.part].label}: đã dời key từ ${a}s sang ${b}s · Ctrl+Z để hoàn tác`); e.seek(d.f / e.fps); redraw(); return; }
    if (d.held) { E().tweenEnd(`Đã đổi dáng giữ · ${holdTitle(d.held.hold)} · Ctrl+Z để hoàn tác`); redraw(); return; }
    E().tweenEnd(`${TRAILS[d.part].label} tại ${(d.f / E().fps).toFixed(2)}s: đã dời ${(d.far * 100).toFixed(1)} cm${d.n > 1 ? ` · ${d.n} key mềm theo` : ''}${d.missed > .01 ? ` · còn thiếu ${(d.missed * 100).toFixed(0)} cm vì không với tới` : ''} · Ctrl+Z để hoàn tác`); last = d.delta ? { rev: E().revision, base: d.base, snap: d.snap, id: d.id, part: d.part, f: d.f, delta: d.delta } : null; redraw(); };
  view.addEventListener('pointerup', up, true); view.addEventListener('pointercancel', up, true);
  bar.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; b.blur(); if (b.id === 'mtOff') return toggle(false); const p = b.dataset.p; if (!p) return; st.parts = st.parts.includes(p) ? st.parts.filter(x => x !== p) : Object.keys(TRAILS).filter(x => x === p || st.parts.includes(x)); save(); cacheKey = ''; sync(); paint(); });
  bar.addEventListener('dblclick', ev => { const p = ev.target.closest('[data-p]')?.dataset.p; if (p) { st.parts = [p]; save(); cacheKey = ''; sync(); paint(); } });
  $('mtSpan').onchange = ev => { st.span = +ev.target.value; ev.target.blur(); save(); paint(); }; $('mtReach').onchange = ev => { const v = ev.target.value; st.reach = v === 'auto' || v === 'own' ? v : +v; ev.target.blur(); save(); showOwn(); again(); againEnd(); };
  $('mtOwn').addEventListener('keydown', ev => { if (!((ev.ctrlKey || ev.metaKey) && ev.target.type === 'range')) ev.stopPropagation(); if (ev.key === 'Enter') ev.target.blur(); });
  $('mtOwn').addEventListener('input', ev => { const k = ev.target.dataset.own, v = parseFloat(ev.target.value); if (!k || !Number.isFinite(v)) return; st.own[k] = Math.max(+ev.target.min, Math.min(+ev.target.max, v)); if (k === 'outBias' && Math.abs(v) < .04) st.own[k] = 0; again(); });
  $('mtOwn').addEventListener('change', ev => { save(); ev.target.blur(); showOwn(); againEnd(); });
  $('trail').addEventListener('change', () => toggle($('trail').checked));
  setInterval(() => { if ($('trail').checked !== st.on) toggle($('trail').checked); else sync(); }, 150); // phím T của app đổi ô này
}
function begin() {
  const e = E(), id = e.selected.actor; if (!guard()) return false; e.seek(drag.f / e.fps); if (!e.tweenBegin()) return false; const p = e.project, at = trailPoint(p, id, drag.f)[drag.part];
  if (drag.time) { Object.assign(drag, { on: true, id, f0: drag.f, base: p.tracks, snap: { ...p } }); hover = null; $('view').classList.add('mtDrag'); return true; }
  // tay, chân đang được giữ dáng (vẫy, chống hông…): kéo là đổi dáng giữ, đoạn đi bên dưới không đụng tới
  const held = /_(hand|foot)$/.test(drag.part) && holdAt(p, id, TRAILS[drag.part].joint, drag.f / e.fps); if (held) { Object.assign(drag, { on: true, id, at, held, base: structuredClone({ ...held }), from: e.planePoint({ clientX: drag.x, clientY: drag.y }, at), far: 0 }); hover = null; $('view').classList.add('mtDrag'); return !!drag.from; }
  const K = trailKeys(p, id, drag.part), reach = reachNow(); Object.assign(drag, { on: true, id, at, base: p.tracks, snap: { ...p }, reach, from: e.planePoint({ clientX: drag.x, clientY: drag.y }, at), K, far: 0, n: 1, missed: 0 }); hover = null; $('view').classList.add('mtDrag'); return !!drag.from;
}
function step() {
  raf = 0; const d = drag; if (!d?.on || !d.ev) return; if (d.time) return slide(d); const e = E(), to = e.planePoint(d.ev, d.at); if (!to) return; let delta = to.map((v, i) => v - d.from[i]); if (d.ev.shiftKey) delta = [0, delta[1], 0];
  if (d.held) { d.far = Math.hypot(...delta); e.tweenLive(p => { for (const k in d.held) if (!(k in d.base)) delete d.held[k]; Object.assign(d.held, structuredClone(d.base)); try { nudgeHold(p, d.held, TRAILS[d.part].joint, d.f / e.fps, delta); } catch (err) { say(err.message); } }); cache.clear(); cacheKey = ''; paint(); return; }
  d.delta = delta; try {
    const r = moveTrail({ ...d.snap, tracks: d.base }, d.id, d.part, d.f, delta, { reach: d.reach, floor: e.floorOn, body: $('fullIK')?.checked !== false }); d.far = Math.hypot(...delta); d.n = r.frames.length; d.missed = r.missed; e.tweenLive(p => { p.tracks = r.tracks; });
    const lo = Math.min(...r.frames), hi = Math.max(...r.frames), all = [...new Set(Object.keys(TRAILS).flatMap(k => trailKeys(e.project, d.id, k)))].sort((a, b) => a - b), a = Math.min(d.lo ?? 1e9, all.filter(k => k < lo).at(-1) ?? 0), b = Math.max(d.hi ?? 0, all.find(k => k > hi) ?? 1e9); d.lo = a; d.hi = b; for (const f of [...cache.keys()]) if (f >= a && f <= b) cache.delete(f); cacheKey = '';
    say(`${TRAILS[d.part].label} · khung ${d.f} · dời ${(d.far * 100).toFixed(1)} cm${d.missed > .01 ? ` · không với tới thêm ${(d.missed * 100).toFixed(0)} cm` : ''}`); paint();
  } catch (err) { say(err.message); }
}
// Vừa kéo xong (đường chuyển động hoặc IK) mà đổi số giây: tính lại đúng lần kéo đó theo thời gian mới, không cộng chồng lên nhau.
function again() {
  const e = E(), pose = e.lastPose, mine = redo || (last && last.rev === e.revision ? { trail: last } : pose?.raw ? { pose, snap: { ...e.project } } : null); if (!mine) return; if (!redo) { if (!guard() || !e.tweenBegin()) return; redo = mine; }
  try { const L = redo.trail, P = redo.pose, tracks = L ? moveTrail({ ...L.snap, tracks: L.base }, L.id, L.part, L.f, L.delta, { reach: reachNow(), floor: e.floorOn, body: $('fullIK')?.checked !== false }).tracks : softenEdit({ ...redo.snap, tracks: P.before }, P.raw, P.actor, P.frame, reachNow())?.tracks || P.raw; e.tweenLive(p => { p.tracks = tracks; }); cache.clear(); cacheKey = ''; paint(); } catch (err) { say(err.message); }
}
function againEnd() { if (!redo) return; const e = E(), r = redo, o = st.own; redo = null; e.tweenEnd(st.reach === 'own' ? `Lần kéo vừa rồi: lên trong ${o.before}s, ở trên ${o.stay}s, hạ về gốc trong ${o.after}s · Ctrl+Z để hoàn tác` : 'Đã tính lại lần kéo vừa rồi · Ctrl+Z để hoàn tác'); if (r.trail) last = { ...r.trail, rev: e.revision }; else { last = null; e.keepLastPose(); } redraw(); }
function slide(d) { // 7 px = một khung hình
  const e = E(), df = Math.round((d.ev.clientX - d.x) / 7);
  try { const r = retimeTrail({ ...d.snap, tracks: d.base }, d.id, d.part, d.f0, df); d.f = r.to; d.stuck = r.lo === r.hi ? 'Key ở đây sát nhau, không còn chỗ để đổi giờ · muốn nhanh chậm cả đoạn thì kéo mép khối trên timeline' : ''; e.tweenLive(p => { p.tracks = r.tracks; }); cache.clear(); cacheKey = ''; say(`${TRAILS[d.part].label} · key ${(d.f0 / e.fps).toFixed(2)}s sang ${(r.to / e.fps).toFixed(2)}s${r.to !== d.f0 + df ? ' · chạm key bên cạnh' : ''}`); } catch (err) { d.stuck = err.message; say(err.message); }
  paint();
}
css();
if (E() && build()) { wire(); sync(); globalThis.__amsTrail = { paint, toggle, get marks() { return marks; }, get reach() { return reachNow(); } }; if (st.on) redraw(); }
