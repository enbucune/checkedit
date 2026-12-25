// RC21.149 · Lặp chỉnh: phát lặp một khúc ngắn quanh chỗ đang đứng và chỉnh ngay trong lúc nó chạy.
// - Bấm "Lặp chỉnh" (phím U): khúc lặp tự lấy từ key trước tới key sau của phần đang chọn. Ở mục Nhanh chậm thì lặp đúng đoạn đang chỉnh, ở mục Giữ dáng thì lặp đúng khối giữ dáng.
// - Bấm một bộ phận: chọn đúng khớp chính của nó để kéo, khúc lặp đổi theo key của phần đó. Kéo hai đầu hoặc cả dải trên timeline để tự đặt khúc lặp.
// - Kéo tay, chân, đường tốc độ, thanh số… ngay lúc đang chạy: app dừng ở đó, thả chuột thì ghi key rồi tự chạy tiếp.
// - Space dừng ở key gần nhất của phần đang chỉnh và đứng yên cho chỉnh bao nhiêu lần cũng được, Space lần nữa mới chạy tiếp.
import { evalPose, fk, isHold, objectName, propTransform } from './core.js';
import { PARTS, partOf, partKeys, windowAt, snapKey, repeatPart, seam } from './loop-edit.js';
const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, say = t => { $('status').textContent = t; };
const make = (t, a = {}, k = []) => { const x = Object.assign(document.createElement(t), a); x.append(...k); return x; };
const LOOP = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.500A5 4.200 0 0 1 8 3.500h4.500M10.500 1.500l2.200 2-2.200 2M13 8.500a5 4.200 0 0 1-5 4H3.500M5.500 14.500l-2.200-2 2.200-2"/></svg>';
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('ams-loop-' + k); localStorage.setItem('ams-loop-' + k, v); } catch { return null; } };
const LV = ['lp1', 'lp2', 'lp3']; // khung hình hẹp dần: bỏ số giây, rồi tốc độ (nút Tốc độ dưới timeline hiện lại), rồi thu chữ
const STOP = '#play,#reset,#prevKey,#nextKey,#framePrev,#frameNext,#time,#exactSeek,#ksHead'; // bấm mấy chỗ này lúc đang chạy là muốn dừng hẳn

function css() {
  const s = document.createElement('style'); s.textContent = `
#lpBtn{display:inline-flex;align-items:center;gap:6px}#lpBtn.on{background:#5b46a8;border-color:#a58bf0;color:#fff}body.sxNarrow #lpBtn span{display:none}#lpBtn[hidden]{display:none}
#lpBar{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:7;display:flex;align-items:center;gap:9px;max-width:calc(100% - 24px);box-sizing:border-box;padding:7px 9px;background:#151124f5;border:1px solid #6553af;border-radius:12px;box-shadow:0 8px 28px #000a;font:12.5px system-ui;color:var(--text)}#lpBar[hidden]{display:none}#lpBar>*{flex:none}body.lpOn #view #sxToast{bottom:66px}body.lpOn.lp1:not(.lpLow) #view #sxToast{bottom:118px}
body.lpOn .viewport>:is(#ikXyz,#prodViewTools){bottom:67px!important}body.lpOn.lpLow .viewport>#ikXyz:has(#ikXyzBody[hidden]){min-width:0;padding:4px 6px}body.lpOn.lpLow .viewport>#ikXyz:has(#ikXyzBody[hidden]) #ikXyzTitle{display:none}body.lpOn.lpLow .viewport>#ikXyz:has(#ikXyzBody[hidden])>.r::before{content:'IK';color:#978fb4}
#lpBar .g{display:inline-flex;gap:2px;padding:2px;border-radius:8px;background:#211b38}#lpBar .g button{height:27px;padding:0 9px;border:0;border-radius:6px;background:transparent;color:#b9b0d6;font-size:12.5px;white-space:nowrap}#lpBar .g button:hover{color:#fff}#lpBar .g button.on{background:#5b46a8;color:#fff}#lpBar .g button.none:not(.on){opacity:.55}
#lpBar>button{height:29px;padding:0 10px;font-size:12.5px;white-space:nowrap}#lpBar>button[hidden],#lpBar .g[hidden]{display:none}#lpBar #lpX{width:29px;padding:0;border-color:transparent;background:transparent;color:var(--muted)}#lpBar #lpX:hover{color:#fff}#lpTime{white-space:nowrap;color:#d6cdf5;font-variant-numeric:tabular-nums}
body.lp1 #lpTime,body.lp2 #lpBar .g.sp,body.lp3 #lpFit{display:none}body.lp1 #lpBar{gap:6px;padding:6px 7px}body.lp1 #lpBar .g button,body.lp1 #lpBar>button:not(#lpX){padding:0 7px;font-size:12px}body.lp3 #lpBar .g button{padding:0 5px;font-size:11.5px}body.ltLite.lpOn:not(.lp2) #lkLoop{display:none}
#lpRange{position:absolute;top:0;bottom:0;pointer-events:none;box-sizing:border-box;background:linear-gradient(#8d75f530,#8d75f514)}#lpRange[hidden]{display:none}#lpRange::before,#lpRange::after{content:'';position:absolute;top:0;bottom:0;width:1px;background:#a58bf0b0}#lpRange::before{left:0}#lpRange::after{right:0}
#lpRange i{position:absolute;top:0;left:0;right:0;height:16px;pointer-events:auto;cursor:grab;touch-action:none}#lpRange i::before{content:'';position:absolute;inset:0 0 auto;height:4px;background:#a58bf0}#lpRange i:hover::before{background:#cbbcf7}#lpRange i:active{cursor:grabbing}
#lpRange u{position:absolute;top:0;width:16px;height:21px;pointer-events:auto;cursor:ew-resize;touch-action:none}#lpRange u.a{left:-9px}#lpRange u.b{right:-9px}#lpRange u::after{content:'';position:absolute;top:0;width:5px;height:17px;background:#cbbcf7}#lpRange u.a::after{left:9px;border-radius:0 0 4px 0}#lpRange u.b::after{right:9px;border-radius:0 0 0 4px}#lpRange u:hover::after{background:#fff}body.lpOn #ksHead{pointer-events:none}
#lpPop{position:fixed;z-index:93;width:268px;padding:12px;display:grid;gap:9px;background:#151124;border:1px solid #57498a;border-radius:11px;box-shadow:0 12px 34px #000b;font:12.5px/1.45 system-ui;color:var(--text)}#lpPop .r{display:flex;align-items:center;gap:8px}#lpPop input{width:62px;height:30px;text-align:right}#lpPop p{margin:0;color:var(--muted);font-size:12px}#lpPop button{height:31px}`; document.head.append(s);
}
// rest = người dùng tự dừng: chỉnh xong vẫn đứng yên chờ Space. auto = khúc lặp do app chọn, chưa bị kéo tay.
const S = { on: false, part: 'all', win: null, auto: true, rest: false, rev: 0, up: 0, key: 0, pick: 0, wait: 380 }; let drag = null, sig = '', roomSig = '', pop = null;
const step = () => { const c = document.body.classList; return c.contains('tmEase') ? 'ease' : c.contains('tmHold') ? 'hold' : 'keys'; }, isThing = id => /^@object:/.test(id || ''), thing = () => +S.actor.slice(8);
/** Đang chỉnh ai: nhân vật hoặc vật thể đang chọn; chưa chọn gì thì vẫn là người vừa chỉnh. */
function actor() { const e = E(), s = e.selected, p = e.project; if (s?.kind === 'object' || s?.kind === 'propBone') return '@object:' + s.index; if (s?.actor) return s.actor; if (S.actor && (isThing(S.actor) ? p.objects?.[thing()] : p.characters.some(c => c.id === S.actor))) return S.actor; return p.characters[0]?.id || (p.objects?.length ? '@object:0' : undefined); }
const label = () => isThing(S.actor) ? objectName(E().project.objects[thing()], thing()) : PARTS[S.part].label;
const running = () => { const g = step() !== 'keys' && S.auto && target(), n = g ? g[0] === 'e' ? 'đoạn đang chỉnh nhanh chậm' : 'khối giữ dáng' : isThing(S.actor) ? label() : label().toLowerCase(); return `Đang lặp ${n}, ${S.win[0].toFixed(2)}–${S.win[1].toFixed(2)}s`; };

/** Khối giữ dáng đang chỉnh: khối đang chọn, không thì khối trong khúc lặp, không nữa thì khối dưới đầu phát. */
function hold(fresh) {
  const e = E(), cur = globalThis.__amsHolds?.current; if (cur) return cur; const L = (e.project.notes || []).filter(n => isHold(n) && (!S.actor || n.actor === S.actor)), under = L.find(n => e.time >= n.t - 1e-6 && e.time <= n.until + 1e-6); if (fresh || !S.on || !S.win) return under || null;
  const over = n => Math.min(n.until, S.win[1]) - Math.max(n.t, S.win[0]); return L.filter(n => over(n) > 0).sort((a, b) => over(b) - over(a))[0] || under || null;
}
/** Mục Nhanh chậm, Giữ dáng: khúc phải lặp là đoạn / khối đang chỉnh. Mục Keyframe: null, lấy theo key của bộ phận. */
function target(fresh) { const e = E(), m = step(); if (m === 'ease') { const c = globalThis.__amsSeg?.cur; return c ? ['e', c.t0, c.t1] : null; } if (m === 'hold') { const n = hold(fresh); return n ? ['h', Math.max(0, n.t - .4), Math.min(e.duration, n.until + .5)] : null; } return null; }
const mark = g => g ? g[0] + g[1].toFixed(3) + '|' + g[2].toFixed(3) : '';
function best(t, fresh) { const e = E(), g = target(fresh); if (!g) return windowAt(e.project, S.actor, S.part, t); const pad = Math.max(0, .5 - g[2] + g[1]) / 2; return [Math.max(0, g[1] - pad), Math.min(e.duration, g[2] + pad)]; }

/** Chạy lặp. Đang chỉnh dở: Auto-key thì ghi luôn, tắt Auto-key thì nhắc bấm K chứ không tự ghi. */
function run() { const e = E(); if (e.unsaved) { if ($('autoKey')?.checked) { try { e.commit(); } catch { /* không có gì để ghi */ } } else { say('Bấm K để ghi key phần đang chỉnh, rồi Space để chạy tiếp'); return false; } } S.rest = false; if (!e.playing) e.play(); return true; }
function apply(win, keep = false) { const e = E(); S.win = [Math.max(0, win[0]), Math.min(e.duration, win[1])]; e.loopOff?.(); if ($('loopSel')?.checked) $('loopSel').checked = false; e.setLoop(S.win); const ok = keep || run(); paint(true); return ok; }
function start(part) {
  const e = E(); if (!e?.project || e.recording || e.workspace !== 'animation') return; const id = actor(); if (!id) { say('Cảnh chưa có nhân vật hay vật thể để lặp'); return; }
  S.actor = id; if (!isThing(id)) S.who = id; S.part = part || (isThing(id) ? 'all' : e.selected?.kind === 'joint' ? partOf(e.selected.name) : e.selected?.actor ? 'all' : S.part); const K = step() === 'keys' ? e.keySel || [] : [];
  S.auto = K.length < 2; S.rest = false; S.mark = null; S.win = null; S.speed = $('speed')?.value; const win = K.length > 1 ? [K[0] / e.fps, K.at(-1) / e.fps] : best(e.time, true); S.on = true; document.body.classList.add('lpOn'); const ok = apply(win); S.rev = S.seenRev = e.revision; S.step = step(); S.seen = mark(target());
  if (ok) say(`${running()} · kéo chỉnh ngay lúc đang chạy cũng được, Space để dừng`);
}
function quit() { S.on = S.rest = false; S.mark = null; shut(); document.body.classList.remove('lpOn', 'lpLow', ...LV); roomSig = ''; for (const b of document.querySelectorAll('#pwChips>*')) b.style.marginTop = ''; if (S.speed && $('speed') && $('speed').value !== S.speed) setSpeed(+S.speed); paint(true); } // trả tốc độ xem về như trước khi lặp
function stop(msg = true) { const e = E(); if (!S.on) return; const mine = e.loopWin && S.win && Math.abs(e.loopWin[0] - S.win[0]) < 1e-6; quit(); if (mine) { e.setLoop(null); if (e.playing) e.play(); } if (msg) say('Đã tắt lặp chỉnh'); }
function choose(part) {
  const e = E(), now = actor(), id = !isThing(now) ? now : S.who && e.project.characters.some(c => c.id === S.who) ? S.who : e.project.characters[0]?.id; if (!id) return; const t = e.time, was = e.playing; S.part = part; S.actor = S.who = id; e.pickJoint(id, PARTS[part].pick);
  if (S.auto && step() === 'keys') apply(windowAt(e.project, id, part, was ? (S.win[0] + S.win[1]) / 2 : t), !was); else if (was && !E().playing) run(); setTimeout(() => { if (S.on && !E().unsaved) say(partKeys(E().project, id, part).length ? running() + (E().playing ? ' · Space để dừng' : ' · đang dừng, Space để chạy') : `${PARTS[part].label} chưa có key nào riêng · kéo để tạo key đầu tiên`); }, 40); paint(true); // chọn khớp thì công cụ tự đổi và ghi đè dòng chữ, nên nhắc sau một nhịp
}
const keysIn = (id, part) => { const e = E(); return partKeys(e.project, id, part).map(f => f / e.fps); }, near = (L, t, max) => L.filter(k => Math.abs(k - t) <= max).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
/** Dừng để chỉnh kỹ. Mục Keyframe: dừng đúng key gần nhất của phần đang chỉnh, để sửa key đó thay vì đẻ thêm key mới. */
function rest() {
  const e = E(); if (e.playing) e.play(); S.rest = true; S.rev = e.revision; if (step() !== 'keys') { say('Đang dừng · chỉnh xong bấm Space để chạy tiếp'); return; }
  const k = near(keysIn(S.actor, S.part).filter(t => t >= S.win[0] - 1e-6 && t <= S.win[1] + 1e-6), e.time, .35); e.seek(k ?? Math.round(e.time * e.fps) / e.fps); say(`Dừng ở ${k === undefined ? '' : 'key '}${E().time.toFixed(2)}s · chỉnh xong bấm Space để chạy tiếp`);
}
/** Kéo lúc đang chạy mà ngay cạnh một key có sẵn của phần đó: chỉnh vào key đó, khỏi đẻ thêm key vụn. Chỉ làm khi thứ đang nắm gần như không nhảy chỗ trên màn hình, để không bị trượt tay. */
function toKey(ev) {
  const e = E(), hit = e.grabbable?.(ev), p = e.project; if (!hit) return; const id = hit.actor || '@object:' + hit.index, t = e.time, k = near(keysIn(id, hit.kind === 'joint' ? partOf(hit.name) : 'all'), t, .14); if (k === undefined || Math.abs(k - t) < .5 / e.fps) return;
  const at = s => { try { const v = hit.actor ? (w => w[hit.name] || w.hips)(fk(evalPose(p, id, s)).pos) : propTransform(p, hit.index, s).pos; return e.toScreen(v); } catch { return null; } }, a = at(t), b = at(k); if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) > (hit === e.selected ? 5 : 9)) return;
  e.play(); e.seek(k); if (!e.grabbable(ev)) { e.seek(t); e.play(); }
}

// ---------- nhân bản động tác của một phần ----------
const shut = () => { pop?.remove(); pop = null; };
function repeatBox(btn) {
  if (pop) { shut(); return; } const e = E(), who = S.actor, part = S.part, win = S.win.slice(), name = label(), len = win[1] - win[0], inp = make('input', { type: 'number', min: 1, max: 60, step: 1, value: pref('n') || 2 }), sum = make('p'), go = make('button', { type: 'button', className: 'primary', textContent: 'Lặp lại' }), d = isThing(who) ? 0 : seam(e.project, who, part, ...win); inp.setAttribute('aria-label', 'Số lần lặp lại thêm');
  const upd = () => { const n = Math.max(1, Math.min(60, Math.round(+inp.value || 1))); sum.textContent = `${name} làm lại khúc ${win[0].toFixed(2)}–${win[1].toFixed(2)}s, kéo tới ${(win[1] + len * n).toFixed(1)}s. ${isThing(who) ? 'Nhân vật và vật khác' : part === 'all' ? 'Chỗ đứng' : 'Các phần khác'} giữ nguyên.${d > 25 ? ` Đầu và cuối khúc lệch nhau ${d.toFixed(0)}°, app tự nối cho khỏi giật.` : ''}`; return n; }; upd(); inp.oninput = upd;
  go.onclick = () => { const n = upd(); pref('n', n); try { const r = repeatPart(e.project, who, part, ...win, n, name); shut(); const was = e.playing; e.mutate(p => { p.tracks = r.project.tracks; p.duration = r.project.duration; }, `${name}: đã lặp lại thêm ${n} lần, tới ${r.end.toFixed(2)}s · Ctrl+Z để hoàn tác`); S.auto = false; S.rev = e.revision; e.setLoop(S.win); if (was && !E().playing) E().play(); paint(true); } catch (err) { say(err.message); } };
  inp.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') go.click(); if (ev.key === 'Escape') shut(); }; pop = make('div', { id: 'lpPop' }, [make('div', { className: 'r' }, ['Lặp lại thêm', inp, 'lần']), sum, go]); document.body.append(pop); const r = btn.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(r.left, innerWidth - 276)) + 'px'; pop.style.top = Math.max(8, r.top - pop.offsetHeight - 8) + 'px'; inp.focus(); inp.select();
}

// ---------- giao diện ----------
function build() {
  const play = $('play'), view = $('view'); if (!play || !view || $('lpBtn')) return false; const btn = make('button', { type: 'button', id: 'lpBtn', title: 'Phát lặp một khúc ngắn để chỉnh từng bộ phận (U)' }); btn.innerHTML = LOOP + '<span>Lặp chỉnh</span>'; btn.setAttribute('aria-label', 'Lặp chỉnh'); btn.onclick = () => { btn.blur(); if (S.on) stop(); else start(); }; ($('nextKey') || play).after(btn);
  const parts = make('span', { className: 'g pt' }, Object.entries(PARTS).map(([k, o]) => { const b = make('button', { type: 'button', textContent: o.label }); b.dataset.p = k; b.onclick = () => { b.blur(); choose(k); }; return b; })), speed = make('span', { className: 'g sp', title: 'Tốc độ xem lúc lặp, không đổi tốc độ thật của động tác. Tắt lặp thì về như cũ' }, [.25, .5, 1].map(v => { const b = make('button', { type: 'button', textContent: v + '×' }); b.dataset.v = v; b.onclick = () => { b.blur(); setSpeed(v); }; return b; }));
  const fit = make('button', { type: 'button', id: 'lpFit', textContent: 'Khít key' }), rep = make('button', { type: 'button', id: 'lpRep', textContent: 'Lặp lại thêm…', title: 'Nhân bản động tác của riêng phần này thêm nhiều lần, ví dụ vẫy tay 5 cái' }), x = make('button', { type: 'button', id: 'lpX', textContent: '✕', title: 'Tắt lặp chỉnh (U)' }); x.setAttribute('aria-label', 'Tắt lặp chỉnh'); fit.onclick = () => { fit.blur(); refit(); }; rep.onclick = () => repeatBox(rep); x.onclick = () => stop();
  const bar = make('div', { id: 'lpBar', hidden: true }, [parts, speed, make('span', { id: 'lpTime' }), fit, rep, x]); bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Lặp chỉnh từng bộ phận'); for (const n of ['pointerdown', 'dblclick', 'wheel']) bar.addEventListener(n, ev => ev.stopPropagation()); view.append(bar);
  const R = make('div', { id: 'lpRange', hidden: true }, [make('i', { title: 'Kéo để dời cả khúc lặp · nhấp đúp: khít theo key' }), make('u', { className: 'a', title: 'Kéo để đổi chỗ bắt đầu lặp' }), make('u', { className: 'b', title: 'Kéo để đổi chỗ kết thúc lặp' })]); $('dots').before(R); return true;
}
function refit() { const e = E(); S.auto = true; const was = e.playing; apply(best(e.time, true), !was); S.step = step(); S.seen = mark(target()); }
function setSpeed(v) { const s = $('speed'); if (!s) return; const o = [...s.options].find(o => Math.abs(parseFloat(o.value) - v) < 1e-6); if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); } paint(true); }
// Thanh luôn vừa khung hình: hẹp tới đâu bỏ bớt tới đó. Khung hình thấp thì hộp IK đang thu gọn chỉ còn một nút.
function room() { const bar = $('lpBar'), v = $('view'), c = document.body.classList, s = [v.clientWidth, v.clientHeight, step(), S.auto, isThing(S.actor)].join('|'); if (s === roomSig) return; roomSig = s; c.remove(...LV); c.toggle('lpLow', v.clientHeight < 330); for (const k of LV) { if (bar.scrollWidth <= bar.clientWidth + 1) break; c.add(k); } }
// Nhãn trên lối đi rơi đúng chỗ thanh lặp thì nhích lên trên thanh.
function dodge() { const L = document.querySelectorAll('#pwChips>*'); if (!L.length) return; const b = $('lpBar').getBoundingClientRect(); for (const c of L) { c.style.marginTop = ''; const r = c.getBoundingClientRect(); if (r.bottom > b.top - 4 && r.top < b.bottom && r.right > b.left && r.left < b.right) c.style.marginTop = b.top - 8 - r.bottom + 'px'; } }
function paint(force) {
  const e = E(), bar = $('lpBar'); if (!e?.project || !bar) return; const show = S.on && e.workspace === 'animation', R = $('lpRange'), W = S.win, m = step(); if (show) dodge(); const s = [show, W, S.part, S.actor, S.auto, m, $('speed')?.value, e.duration, e.revision, $('view').clientWidth, $('view').clientHeight].join('|'); if (!force && s === sig) return; sig = s;
  $('lpBtn').classList.toggle('on', S.on); $('lpBtn').hidden = e.workspace !== 'animation'; bar.hidden = R.hidden = !show; if (!show) return;
  for (const b of bar.querySelectorAll('[data-p]')) { const k = b.dataset.p, on = !isThing(S.actor) && k === S.part; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('none', k !== 'all' && !!S.who && !partKeys(e.project, S.who, k).some(f => f >= W[0] * e.fps - .5 && f <= W[1] * e.fps + .5)); } for (const b of bar.querySelectorAll('[data-v]')) b.classList.toggle('on', Math.abs(parseFloat($('speed')?.value) - b.dataset.v) < 1e-6);
  bar.querySelector('.pt').hidden = m === 'ease' || !e.project.characters.length; $('lpRep').hidden = m === 'ease'; const F = $('lpFit'), g = m === 'ease' ? 'đoạn' : m === 'hold' ? 'khối' : 'key'; F.hidden = m !== 'keys' && S.auto; F.textContent = 'Khít ' + g; F.title = m === 'keys' ? 'Đặt lại khúc lặp: từ key trước tới key sau của phần đang chỉnh, quanh đầu phát' : `Đặt lại khúc lặp vừa đúng ${m === 'ease' ? 'đoạn đang chỉnh nhanh chậm' : 'khối giữ dáng đang chỉnh'}`;
  $('lpTime').textContent = `${W[0].toFixed(2)}–${W[1].toFixed(2)}s`; R.style.left = W[0] / e.duration * 100 + '%'; R.style.width = Math.max(.2, (W[1] - W[0]) / e.duration * 100) + '%'; room();
}
const typing = n => !!n && (n.isContentEditable || n.matches?.('textarea,select,input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=file])'));
function wire() {
  const R = $('lpRange'), T = ev => { const r = $('rail').getBoundingClientRect(), e = E(); return (ev.clientX - r.left) / r.width * e.duration; };
  R.addEventListener('pointerdown', ev => { if (ev.button !== 0) return; ev.preventDefault(); ev.stopPropagation(); drag = { k: ev.target.className || 'm', t: T(ev), w: S.win.slice(), on: false, was: E().playing }; R.setPointerCapture(ev.pointerId); });
  R.addEventListener('pointermove', ev => { if (!drag) return; const e = E(), d = T(ev) - drag.t, min = 4 / e.fps, px = $('rail').clientWidth / (e.duration * e.fps), sn = t => snapKey(e.project, S.actor, S.part, Math.max(0, Math.min(e.duration, t)), Math.max(1, Math.round(6 / px))); if (!drag.on && Math.abs(d * e.fps * px) < 3) return; drag.on = true; let [a, b] = drag.w; if (drag.k === 'a') a = Math.min(b - min, sn(a + d)); else if (drag.k === 'b') b = Math.max(a + min, sn(b + d)); else { const L = b - a; a = Math.max(0, Math.min(e.duration - L, sn(a + d))); b = a + L; } S.auto = false; apply([a, b], true); say(`Lặp ${a.toFixed(2)}–${b.toFixed(2)}s`); });
  const up = () => { const g = drag; drag = null; if (g?.on && g.was && !E().playing) run(); }; R.addEventListener('pointerup', up); R.addEventListener('pointercancel', up); R.addEventListener('dblclick', ev => { ev.stopPropagation(); refit(); });
  addEventListener('keydown', ev => {
    S.key = performance.now(); const e = E(); if (!e?.project || ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev.target) || e.workspace !== 'animation' || document.querySelector('dialog[open]')) return; const own = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (ev.code === 'KeyU' && !ev.shiftKey) { own(); if (!ev.repeat) S.on ? stop() : start(); } else if (!S.on) return; else if (ev.code === 'Space') { own(); if (ev.repeat) return; if (e.playing) rest(); else { e.setLoop(S.win); if (run()) say(`${running()} · Space để dừng`); } } else if (ev.key === 'Escape' && pop) { ev.stopPropagation(); shut(); } else if (e.playing && /^(KeyJ|KeyL|Comma|Period|Home|End)$/.test(ev.code)) S.rest = true;
  }, true);
  addEventListener('pointerdown', ev => { const q = s => !!ev.target.closest?.(s); if (pop && !pop.contains(ev.target) && ev.target.id !== 'lpRep') shut(); if (!S.on) return; const e = E(); S.down = true; S.pick = q('#tlScroll,#wfKeys,#tpBox') ? performance.now() : 0; S.mark = { rev: e.revision, was: e.playing, lane: q('#tlScroll') }; S.wait = q('#view') ? 380 : 800; if (!e.playing || q('#lpBar,#lpRange,#lpPop')) return; if (q('#view')) { if (ev.target.tagName === 'CANVAS') toKey(ev); } else if (q(STOP) || step() === 'keys' && q('#rail')) S.rest = true; }, true);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { S.down = false; S.up = performance.now(); }, true);
  setInterval(() => {
    const e = E(); if (!S.on || !e?.project) { paint(); return; } if (e.workspace !== 'animation') { stop(false); return; } const w = e.loopWin, now = performance.now(), idle = !S.down && !drag;
    if (!drag && (!w || Math.abs(w[0] - S.win[0]) > 1e-6 || Math.abs(w[1] - S.win[1]) > 1e-6)) { if (w || S.win[1] > e.duration + 1e-6) { quit(); return; } e.setLoop(S.win); } // nơi khác đã đổi vòng lặp, hoặc vừa mở cảnh khác
    const s = e.selected; if (s?.kind === 'object' || s?.kind === 'propBone') { S.actor = '@object:' + s.index; S.part = 'all'; } else if (s?.actor) { if (s.actor !== S.actor && s.kind !== 'joint') S.part = 'all'; S.actor = S.who = s.actor; const k = s.kind === 'joint' ? partOf(s.name) : 'all'; if (k !== 'all') S.part = k; } // bấm thẳng vào tay, chân, vật trong khung hình cũng đổi phần đang chỉnh, khúc lặp giữ nguyên
    if (S.mark && idle && now - S.up > 380) { if (S.mark.was && e.revision !== S.mark.rev) { S.rest = false; S.rev = S.mark.rev; } else if (S.mark.was && S.mark.lane && !S.rest && !e.playing && step() !== 'keys') run(); /* bấm trúng đúng đoạn / khối đang lặp: lặp tiếp */ S.mark = null; } // dời key, kéo đường tốc độ… lúc đang chạy là chỉnh, không phải dừng
    if (S.auto && idle) { // Nhanh chậm, Giữ dáng: bấm sang đoạn / khối khác, hoặc đoạn đó dài ra, thì khúc lặp đi theo. Chỉ tua đi xem chỗ khác thì khúc lặp đứng yên
      const m = step(), g = target(), k = mark(g), turn = m !== S.step, picked = now - S.pick < 1500; if (turn || k !== S.seen && (picked || e.revision !== S.seenRev)) { S.step = m; S.seen = k; if (g || turn && m === 'keys') { apply(best(Math.max(S.win[0], Math.min(S.win[1], e.time))), S.rest || !e.playing && !picked); if (E().playing) say(`${running()} · Space để dừng`); } } S.seenRev = e.revision;
    }
    if (E().playing) { if (idle && now - S.up > 300) S.rest = false; S.rev = e.revision; } else if (S.rest) S.rev = e.revision; else if (idle && !e.unsaved && !pop && e.revision !== S.rev && now - S.up > S.wait && now - S.key > 900) { S.rev = e.revision; e.setLoop(S.win); e.play(); } paint(); // vừa chỉnh xong: chạy tiếp
  }, 120);
}
if (typeof document !== 'undefined' && E()) { css(); if (build()) { wire(); globalThis.__amsLoop = { start, stop, choose, get state() { return { on: S.on, part: S.part, win: S.win, actor: S.actor, auto: S.auto, rest: S.rest }; } }; } }
