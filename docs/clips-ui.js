// RC21.142 · Khối động tác trên timeline (dữ liệu: clips.js). Mỗi nhân vật một hàng, mỗi đoạn đi / chạy / đấm… là một khối có tên.
// Bấm khối = chọn và mở bảng chỉnh. Kéo khối = dời cả đoạn. Kéo mép phải = nhanh / chậm. Giữ Shift = đẩy mọi thứ phía sau đi cùng. Delete = xoá động tác. Chuột phải = thêm việc.
import { isClip, clipsOf, clipAt, clipRoom, clipName, moveClip, resizeClip, deleteClip, copyClip } from './clips.js';
import { validate, isHold } from './core.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, say = t => { $('status').textContent = t; }, LANE = 23, SNAP = 7;
const FIELDS = ['tracks', 'notes', 'studio', 'livePins', 'duration'], COLORS = ['#4aa3e8', '#ee8f4e', '#86cf62', '#c98be6', '#e3c94b', '#4fd0bd', '#f07c96', '#9fb0ff'];
const fr = t => Math.round(t * E().fps), sec = f => (f / E().fps).toFixed(2), editable = () => E()?.workspace === 'animation' && !E().recording;
let drag = null, menu = null, tip = null, loop = null, last = { key: '', at: 0 }, tickSig = '', panelSig = '';

function css() {
  const s = document.createElement('style');
  s.textContent = `#notes .note.clBar{height:20px;padding:0 9px 0 6px;box-sizing:border-box;display:flex;align-items:center;gap:6px;font:600 11.5px/1 system-ui;border:1px solid color-mix(in srgb,var(--c) 75%,#0b1118);border-left:4px solid var(--c);border-radius:5px;background:color-mix(in srgb,var(--c) 34%,#101923);color:#f2f7fc;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
#notes .clBar:hover{background:color-mix(in srgb,var(--c) 46%,#101923)}#notes .clBar.on{background:color-mix(in srgb,var(--c) 58%,#101923);box-shadow:0 0 0 1px #fff}#notes .clBar.sel{outline:2px solid #ffd23f;outline-offset:1px}
#notes .clBar b{flex:none;font-size:10px;padding:2px 4px;border-radius:3px;background:var(--c);color:#08121c}#notes .clBar span{overflow:hidden;text-overflow:ellipsis}#notes .clBar small{flex:none;margin-left:auto;font-weight:400;font-size:10.5px;opacity:.75}#notes .clBar.slim small,#notes .clBar.slim b{display:none}
#notes .clEnd{position:absolute;right:0;top:0;bottom:0;width:9px;cursor:ew-resize}#notes .clEnd::after{content:'';position:absolute;right:3px;top:5px;bottom:5px;width:2px;border-radius:1px;background:#ffffff99}#notes .clBar.moving{cursor:grabbing;opacity:.88;z-index:5;box-shadow:0 3px 12px #000a}#notes.clBusy .note:not(.moving){pointer-events:none}body:not([data-workspace=animation]) #notes .clBar{cursor:pointer}body:not([data-workspace=animation]) .clEnd{display:none}
#clTip{position:fixed;z-index:80;pointer-events:none;transform:translate(-50%,-100%);background:#120f1e;border:1px solid #ffd23f;color:#fff;font:600 12px system-ui;padding:4px 9px;border-radius:6px;white-space:nowrap}#clTip[hidden]{display:none}
#clMenu{position:fixed;z-index:81;min-width:200px;padding:5px;background:#151124;border:1px solid #483f6b;border-radius:9px;box-shadow:0 8px 28px #000a;display:grid;gap:2px}#clMenu button{height:30px;text-align:left;padding:0 10px;border:0;background:transparent;font-size:12.5px;color:var(--text);border-radius:6px;width:100%}#clMenu button:hover,#clMenu button:focus-visible{background:#2d264a}#clMenu button.bad{color:#ff9d9d}#clMenu hr{border:0;border-top:1px solid var(--line);margin:3px 4px}
#dots>.dot.clTick{width:3px;height:9px;top:8px;transform:translateX(-50%);border-radius:1px;opacity:.55}#dots>.dot.clTick:hover,#dots>.dot.clTick.active,#dots>.dot.clTick.sel{opacity:1}#dots>.dot.clTick.dim{opacity:.2}#dots>.dot.clTick::before{content:'';position:absolute;inset:-3px -2px}
#clBox{display:grid;gap:8px;padding:9px;border:1px solid #6553af;border-radius:8px;background:#1f1a34}#clBox[hidden]{display:none}#clHead{display:flex;align-items:center;gap:8px}#clHead b{flex:1;min-width:0;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#clBox button{width:auto;height:28px;padding:0 10px;font-size:12px}
#clNums{display:grid;grid-template-columns:1fr 1fr;gap:8px}#clNums label{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted)}#clNums input{flex:1;min-width:0;height:28px;text-align:right;color:var(--text);padding:0 6px}#clBtns{display:grid;grid-template-columns:1fr 1fr;gap:6px}#clDel{color:#ffb3b3}
.stack.gtTune #gtHead,.stack.gtTune #pwPath>*:not(#pwLen){display:none}`;
  document.head.append(s);
}
function build() {
  const box = $('gtBox') || $('addMotion'); if (!$('notes') || !box || $('clBox')) return false;
  const d = document.createElement('div'); d.id = 'clBox'; d.hidden = true;
  d.innerHTML = `<div id="clHead"><b id="clName"></b><button type="button" id="clPlay" title="Phát lặp riêng động tác này"></button></div>
<div id="clNums"><label title="Động tác bắt đầu ở giây nào">Bắt đầu<input id="clAt" type="number" min="0" step="0.1" aria-label="Bắt đầu ở giây"></label><label title="Động tác kéo dài mấy giây: ngắn hơn = nhanh hơn">Dài (giây)<input id="clLen" type="number" min="0.1" step="0.1" aria-label="Độ dài, giây"></label></div>
<div id="clBtns"><button type="button" id="clCopy" title="Làm lại đúng động tác này ngay sau động tác cuối của nhân vật">Nhân đôi ra sau</button><button type="button" id="clDel" title="Xoá cả động tác khỏi timeline (Delete)">Xoá động tác</button></div>`;
  box.before(d); tip = document.createElement('div'); tip.id = 'clTip'; tip.hidden = true; document.body.append(tip); return true;
}
const colorOf = id => COLORS[Math.max(0, E().project.characters.findIndex(c => c.id === id)) % COLORS.length];
const find = n => { const L = E().project.notes || []; return L.includes(n) ? n : L.find(m => m.motion === n.motion && m.actor === n.actor && fr(m.t) === fr(n.t)); };

// ---------- sửa cảnh: làm trên bản sao, xong xuôi mới ghi; một việc = một bước hoàn tác ----------
function edit(n, fn, msg) {
  const e = E(); if (!editable()) return null; if (e.unsaved && $('autoKey')?.checked) e.commit(); if (e.unsaved) { say('Bấm K để ghi key phần đang chỉnh trước đã'); return null; }
  n = find(n); if (!n) return null; const q = structuredClone({ ...e.project }), m = q.notes[e.project.notes.indexOf(n)]; let r;
  try { r = fn(q, m); const bad = validate(q).errors; if (bad.length) throw Error(bad[0]); } catch (err) { say(err.message); return null; }
  const text = msg(r, m); if (text === null) { e.redrawKeys(); return r; } e.mutate(p => { for (const k of FIELDS) if (q[k] !== undefined) p[k] = q[k]; }, text); return r;
}
const stopNote = r => r.blocked === 'sau' ? ' · chạm động tác sau nên dừng ở đó, giữ Shift khi kéo để đẩy cả phần sau' : r.blocked === 'trước' ? ' · chạm động tác trước nên dừng ở đó' : '';
const UNDO = ' · Ctrl+Z để hoàn tác';
function move(n, df, ripple) {
  const e = E(), t = e.time, inside = t >= n.t - 1e-6 && t < n.until - 1e-6, tail = ripple && t >= n.t - 1e-6; let m;
  const r = edit(n, (q, x) => { m = x; return moveClip(q, x, df, { ripple }); }, r => r.moved ? `Đã dời ${clipName(n)} ${r.moved > 0 ? 'trễ hơn' : 'sớm hơn'} ${sec(Math.abs(r.moved))}s${ripple ? ', cả phần sau' : ''}${stopNote(r)}${UNDO}` : null);
  if (r?.moved) { if (inside || tail) e.seek(Math.max(0, t + r.moved / e.fps)); e.pickNote(m); } else if (r) say(r.blocked === 'trước' ? 'Không lùi được nữa: đã chạm động tác trước' : 'Không dời được nữa: đã chạm động tác sau · giữ Shift khi kéo để đẩy cả phần sau');
}
function resize(n, len, ripple) {
  const e = E(), was = fr(n.until) - fr(n.t), u = (e.time - n.t) / (n.until - n.t); let m;
  const r = edit(n, (q, x) => { m = x; return resizeClip(q, x, len, { ripple }); }, r => r.frames === was ? null : `${clipName(n)}: ${sec(was)}s thành ${sec(r.frames)}s${ripple ? ', phần sau dời theo' : ''}${stopNote(r)}${UNDO}`);
  if (r && r.frames !== was) { if (u > 0 && u < 1) e.seek(Math.round((m.t + u * (m.until - m.t)) * e.fps) / e.fps); e.pickNote(m); } else if (r?.blocked) say('Không kéo dài được nữa: đã chạm động tác sau · giữ Shift khi kéo để đẩy cả phần sau');
}
function copy(n) { let m; if (edit(n, (q, x) => m = copyClip(q, x), () => `Đã nhân đôi ${clipName(n)}, bắt đầu ở ${m.t.toFixed(2)}s${UNDO}`)) { E().seek(m.t); E().pickNote(m); } }
function remove(n) { if (isHold(n)) return globalThis.__amsHolds?.remove(n); const r = edit(n, (q, x) => deleteClip(q, x), r => `Đã xoá ${clipName(n)}${r.restored ? `, ${clipName(r.restored)} trở lại như trước` : ''}${UNDO}`); if (r) { E().pickNote(null); E().seek(E().time); } return !!r; }
function rename(n) { const t = prompt('Tên động tác:', clipName(n)); if (t === null || !t.trim() || t.trim() === clipName(n)) return; n = find(n); if (n) E().mutate(() => { n.text = `${n.actor}: ${t.trim()}`; }, `Đã đổi tên thành ${t.trim()}${UNDO}`); }
function play(n) {
  const e = E(); if (loop && e.playing) { stop(); return; } if (e.unsaved && $('autoKey')?.checked) e.commit(); if (e.unsaved) { say('Bấm K để ghi key phần đang chỉnh trước đã'); return; }
  e.loopOff?.(); if ($('loopSel')) $('loopSel').checked = false; e.setLoop([n.t, n.until]); loop = [...e.loopWin]; if (!e.playing) e.play(); panelSig = ''; sync();
}
function stop() { const e = E(); loop = null; e.setLoop(null); if (e.playing) e.play(); panelSig = ''; sync(); }
function choose(n, { panel = true } = {}) {
  globalThis.__amsHolds?.close(); const e = E(); if (e.unsaved && $('autoKey')?.checked) e.commit(); if (e.selected?.actor !== n.actor) e.pickJoint(n.actor, '$root'); if (e.time < n.t - 1e-6 || fr(e.time) >= fr(n.until)) e.seek(n.t); e.pickNote(find(n));
  if (panel) { const tab = $('clBox').closest('.tab'), group = $('clBox').closest('details'); if (tab && !tab.classList.contains('on')) document.querySelector(`.tabs button[data-tab="${tab.dataset.tab}"]`)?.click(); if (group) group.open = true; }
  sync();
}

// ---------- khối ----------
/** engine gọi cho từng ghi chú mỗi lần vẽ lại timeline. */
function bar(d, n) {
  if (isHold(n)) return globalThis.__amsHolds?.bar(d, n); if (!isClip(n)) return; const c = document.createElement('span'), b = document.createElement('b'), s = document.createElement('small'), h = document.createElement('i'), name = clipName(n);
  d.classList.add('clBar'); d.style.setProperty('--c', colorOf(n.actor)); b.textContent = n.actor; c.textContent = name; s.textContent = (n.until - n.t).toFixed(1) + 's'; h.className = 'clEnd'; h.title = 'Kéo để đổi độ dài: ngắn hơn = nhanh hơn'; d.replaceChildren(b, c, s, h); d._note = n;
  d.title = `${n.actor} · ${name} · ${n.t.toFixed(2)}–${n.until.toFixed(2)}s\nBấm: chọn và chỉnh · Kéo: dời cả động tác · Kéo mép phải: nhanh, chậm\nGiữ Shift khi kéo: đẩy cả phần sau · Delete: xoá · Chuột phải: thêm việc`;
  d.onclick = d.ondblclick = null; d.onpointerdown = ev => down(ev, n, d); d.oncontextmenu = ev => { ev.preventDefault(); if (editable()) { choose(n, { panel: false }); open(ev, n); } };
}
/** Xếp hàng: ghi chú thường ở trên, dưới là mỗi nhân vật một hàng. Hai cái chạm nhau thì cái sau xuống hàng phụ. */
function layout(el) {
  const kids = [...el.children], bars = kids.filter(d => d._note), who = E().project.characters.map(c => c.id).filter(id => bars.some(d => d._note.actor === id)), W = el.clientWidth || 1, dur = E().duration || 1; let top = 0; el.classList.toggle('empty', !kids.length);
  const clips = bars.filter(d => !isHold(d._note)); for (const d of clips) { d.firstChild.style.display = who.length > 1 ? '' : 'none'; d.classList.toggle('slim', (d._note.until - d._note.t) / dur * W < 92); }
  const pack = (list, h) => { const rows = []; for (const [d, a, z] of list) { let i = rows.findIndex(x => a >= x - .5); if (i < 0) i = rows.length < 4 ? rows.push(0) - 1 : 3; rows[i] = z; d.style.top = top + i * h + 'px'; } top += rows.length * h; };
  const plain = kids.filter(d => !d._note).map(d => [d, d.offsetLeft, d.offsetLeft + d.offsetWidth + 3]).sort((x, y) => x[1] - y[1]); if (plain.length) { pack(plain, 15); top += 3; }
  for (const id of who) pack(bars.filter(d => d._note.actor === id).sort((x, y) => isHold(x._note) - isHold(y._note)/* giữ dáng nằm dưới khối động tác */ || x._note.t - y._note.t || y._note.until - x._note.until).map(d => [d, fr(d._note.t), fr(d._note.until)]), LANE);
  el.style.height = kids.length ? Math.max(top, 14) + 'px' : ''; tickSig = ''; ticks(); sync();
}
// Key nằm giữa một động tác có sẵn mà chen chúc thì thu thành vạch mảnh; phóng to timeline là hiện lại hình thoi. Key đầu, key cuối và key tự đặt luôn là hình thoi.
function ticks() {
  const e = E(), dots = $('dots'); if (!e?.project || !dots) return; const w = $('rail').clientWidth, sig = [e.revision, w, e.workspace, dots.childElementCount, e.duration].join('|'); if (sig === tickSig) return; tickSig = sig;
  const list = [...dots.querySelectorAll('.dot.motion')]; if (!list.length) return; const px = w / Math.max(1, e.duration * e.fps), clips = clipsOf(e.project).map(n => ({ who: n.actor, a: fr(n.t), b: fr(n.until) })), F = list.map(d => +d.dataset.f), out = new Set();
  // cả đoạn hoặc là vạch hết, hoặc là hình thoi hết, tuỳ trung bình mỗi key được mấy điểm ảnh
  for (const c of clips) c.dense = (c.b - c.a) * px / (F.filter(f => f > c.a && f < c.b).length + 1) < 14; const edge = new Set(clips.flatMap(c => [c.a, c.b]));
  if (clips.length) for (const tr of e.project.tracks) { const L = clips.filter(c => c.who === tr.actor && c.dense); for (const k of tr.keys) { const f = fr(k[0]); if (!L.some(c => f > c.a && f < c.b)) out.add(f); } }
  list.forEach((d, i) => d.classList.toggle('clTick', clips.length > 0 && !out.has(F[i]) && !edge.has(F[i])));
}
function sync() {
  const e = E(); if (!e?.project) return; const n = e.selected?.actor && e.workspace === 'animation' ? clipAt(e.project, e.selected.actor, e.time) : null; for (const d of $('notes').children) d.classList?.toggle('on', !!n && d._note === n);
  if (loop && (!e.loopWin || Math.abs(e.loopWin[0] - loop[0]) > 1e-6 || Math.abs(e.loopWin[1] - loop[1]) > 1e-6)) loop = null; ticks();
  const box = $('clBox'), sig = n ? [e.revision, n.actor, n.t, n.until, n.text, !!loop && e.playing].join('|') : ''; box.hidden = !n; if (!n || sig === panelSig) return; panelSig = sig;
  $('clName').textContent = `${n.actor} · ${clipName(n)}`; $('clName').title = clipName(n); $('clPlay').textContent = loop && e.playing ? '■ Dừng' : '▶ Xem lặp'; if (document.activeElement !== $('clAt')) $('clAt').value = +n.t.toFixed(2); if (document.activeElement !== $('clLen')) $('clLen').value = +(n.until - n.t).toFixed(2);
}

// ---------- kéo ----------
const scroll = () => globalThis.__amsTimeline?.scroll() || 0;
function down(ev, n, d) {
  if (ev.button !== 0) return; if (!editable()) { E().seek(n.t); return; } ev.preventDefault(); ev.stopPropagation(); document.activeElement?.blur?.();
  drag = { n, d, x: ev.clientX, s: scroll(), size: ev.target.classList.contains('clEnd'), on: false, df: 0, ev }; addEventListener('pointermove', live, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', cancel, true); addEventListener('keydown', key, true); addEventListener('keyup', key, true);
}
function live(ev) {
  const g = drag; if (!g) return; if (ev.clientX !== undefined) g.ev = ev; const e = E(), dx = g.ev.clientX - g.x + scroll() - g.s; if (!g.on && Math.abs(dx) < 4) return;
  if (!g.on) { if (e.playing) e.play(); g.on = true; g.room = clipRoom(e.project, g.n); g.px = $('notes').clientWidth / (e.duration * e.fps); g.d.classList.add('moving'); $('notes').classList.add('clBusy'); if (g.size && g.room.items.length > 1) { say('Hai động tác đang chồng lên nhau · tách ra trước rồi đổi độ dài'); cancel(); return; } }
  const { a, b, lo, hi } = g.room, shift = !!(ev.shiftKey ?? g.ev.shiftKey), play = fr(e.time), len = b - a; let df = Math.round(dx / g.px); g.shift = shift;
  for (const f of g.size ? [b] : [a, b]) if (Math.abs(f + df - play) * g.px < SNAP) { df = play - f; break; } // hút vào đầu phát
  const want = df; df = g.size ? Math.max(df, Math.max(3, Math.ceil(len * .2)) - len) : Math.max(df, lo - a); if (!shift) df = Math.min(df, hi - b); g.df = df;
  if (g.size) g.d.style.width = Math.max(6, (len + df) * g.px) + 'px'; else g.d.style.transform = `translateX(${df * g.px}px)`;
  const r = g.d.getBoundingClientRect(); tip.hidden = false; tip.style.left = Math.max(90, Math.min(innerWidth - 90, g.size ? r.right : r.left + r.width / 2)) + 'px'; tip.style.top = r.top - 5 + 'px';
  tip.textContent = (g.size ? `Dài ${sec(len + df)}s` : `${sec(a + df)}s – ${sec(b + df)}s`) + (shift ? ' · đẩy cả phần sau' : want > df ? ' · chạm động tác sau, giữ Shift để đẩy' : want < df && !g.size ? ' · chạm động tác trước' : '');
}
function key(ev) { if (!drag) return; if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); cancel(); say('Đã thôi, động tác về chỗ cũ'); } else if (ev.key === 'Shift' && drag.on) live({ shiftKey: ev.type === 'keydown' }); }
function off() { for (const [t, f] of [['pointermove', live], ['pointerup', up], ['pointercancel', cancel], ['keydown', key], ['keyup', key]]) removeEventListener(t, f, true); const g = drag; drag = null; tip.hidden = true; $('notes').classList.remove('clBusy'); if (g) { g.d.classList.remove('moving'); g.d.style.transform = ''; } return g; }
function cancel() { off(); E().redrawKeys(); }
function up() {
  const g = off(); if (!g) return; if (g.on) { if (!g.df) { const why = tip.textContent; E().redrawKeys(); choose(g.n, { panel: false }); if (/chạm/.test(why)) say(`${clipName(g.n)}: ${/trước/.test(why) ? 'đã chạm động tác trước, không lùi được nữa' : 'đã chạm động tác sau · giữ Shift khi kéo để đẩy cả phần sau'}`); return; } if (E().selected?.actor !== g.n.actor) E().pickJoint(g.n.actor, '$root'); g.size ? resize(g.n, g.room.b - g.room.a + g.df, g.shift) : move(g.n, g.df, g.shift); E().redrawKeys(); return; }
  const k = [g.n.actor, g.n.t, g.n.motion].join('|'), now = performance.now(), twice = last.key === k && now - last.at < 380; last = { key: k, at: now }; if (twice) { last.at = 0; rename(g.n); return; }
  choose(g.n); say(`${clipName(g.n)}: kéo để dời, kéo mép phải để nhanh hoặc chậm, Delete để xoá`);
}

// ---------- chuột phải ----------
function shut() { menu?.remove(); menu = null; }
function open(ev, n) {
  shut(); menu = document.createElement('div'); menu.id = 'clMenu'; menu.setAttribute('role', 'menu'); const add = (text, fn, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = cls; b.setAttribute('role', 'menuitem'); b.onclick = () => { shut(); fn(); }; menu.append(b); };
  add('▶ Xem lặp động tác này', () => play(n)); add('Nhân đôi ra sau', () => copy(n)); add('Đổi tên…', () => rename(n)); menu.append(document.createElement('hr'));
  add('Bỏ khối, giữ lại các keyframe', () => { const m = find(n); if (m) E().mutate(p => { p.notes = p.notes.filter(x => x !== m); }, `Đã bỏ khối ${clipName(n)}, các keyframe vẫn còn${UNDO}`); }); add('Xoá động tác', () => remove(n), 'bad');
  document.body.append(menu); const r = menu.getBoundingClientRect(); menu.style.left = Math.min(ev.clientX, innerWidth - r.width - 8) + 'px'; menu.style.top = Math.max(8, Math.min(ev.clientY - r.height - 6, innerHeight - r.height - 8)) + 'px'; menu.firstChild.focus();
}

function wire() {
  addEventListener('pointerdown', ev => { if (menu && !menu.contains(ev.target)) shut(); }, true); addEventListener('keydown', ev => { if (!menu) return; if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); shut(); } else if (['ArrowDown', 'ArrowUp'].includes(ev.key)) { ev.preventDefault(); ev.stopImmediatePropagation(); const L = [...menu.querySelectorAll('button')], i = L.indexOf(document.activeElement); L[(i + (ev.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length].focus(); } }, true);
  const now = () => clipAt(E().project, E().selected?.actor, E().time), box = $('clBox'); box.addEventListener('keydown', ev => { if (ev.target.matches('input')) { ev.stopPropagation(); if (ev.key === 'Enter') ev.target.blur(); } });
  const act = (id, fn) => { $(id).onclick = ev => { ev.currentTarget.blur(); const n = now(); if (n) fn(n); }; }; act('clPlay', play); act('clCopy', copy); act('clDel', remove);
  $('clAt').onchange = ev => { const n = now(), v = parseFloat(ev.target.value); ev.target.blur(); panelSig = ''; if (n && v >= 0 && fr(v) !== fr(n.t)) move(n, fr(v) - fr(n.t), false); sync(); }; $('clLen').onchange = ev => { const n = now(), v = parseFloat(ev.target.value); ev.target.blur(); panelSig = ''; if (n && v > 0) resize(n, Math.round(v * E().fps), false); sync(); };
  new ResizeObserver(() => { if (E()?.project && !drag) layout($('notes')); }).observe($('rail')); setInterval(() => { if (!drag) sync(); }, 150);
}
if (typeof document !== 'undefined') { css(); if (E() && build()) { globalThis.__amsClips = { bar, layout, remove, owns: n => isClip(n) || isHold(n), copy, move, resize }; wire(); if (E().project) E().redrawKeys(); } }
