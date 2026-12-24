// RC21.146 · Thanh mục ngay trên timeline: Keyframe · Nhanh chậm · Giữ dáng. Bấm mục nào thì dải timeline và hàng nút đổi theo khâu đó.
// - Keyframe: đặt, xoá, dời key như cũ.
// - Nhanh chậm: mỗi đoạn giữa hai key là một "ngọn đồi" tốc độ. Cao là nhanh, thấp là chậm, bằng phẳng là đều. Kéo đỉnh đồi để đổi.
// - Giữ dáng: mỗi khối có bốn key kéo được: bắt đầu đưa lên, lên tới nơi, bắt đầu hạ, về lại gốc.
// Dùng chung dữ liệu và cách ghi với thẻ "Đoạn giữa 2 keyframe" (engine.js) và khối giữ dáng (holds-ui.js), không có bản thứ hai.
import { flowBias, flowEase, isHold, tempoPoints } from './core.js';
import { speeds, RAMPS } from './tempo.js';
import * as T from './tempo-ui.js';
import * as C from './cam-ui.js';
import { holdTimes, holdTitle } from './holds.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, S = () => globalThis.__amsSeg, H = () => globalThis.__amsHolds, say = t => { $('status').textContent = t; }, UNDO = ' · Ctrl+Z để hoàn tác';
const make = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };

// ---------- phần tính toán (chạy được trong Node) ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Tốc độ → chiều cao 0–1. Đều = nửa chiều cao; rất nhanh thì tiệm cận 1 nên không bị tràn. */
export const height = v => 1 - Math.exp(-Math.max(0, v) * Math.LN2);
export const unheight = h => -Math.log(1 - clamp(h, 0, .985)) / Math.LN2;
/** Đỉnh đồi: chỗ nhanh nhất. Đoạn đi đều thì lấy chính giữa. */
export function peak(shape) { const v = speeds(shape, 60); let k = 0; for (let i = 1; i < v.length; i++) if (v[i] > v[k] + 1e-6) k = i; const flat = Math.max(...v) - Math.min(...v) < .04; return { u: flat ? .5 : k / 60, h: height(flat ? 1 : v[k]) }; }
/** Đường cong có đỉnh đồi ở u (0 đầu đoạn, 1 cuối đoạn); gắt = 0 đi đều, 1 đứng yên ở hai đầu rồi lao đi. */
export function hill(u, sharp) { u = clamp(u, 0, 1); const s = clamp(sharp, 0, 1), mix = (a, b) => +(a + (b - a) * s).toFixed(3); return [mix(.333, .02 + .83 * u), mix(.333, 0), mix(.667, .15 + .83 * u), mix(.667, 1)]; }
/** Kéo đỉnh đồi tới (u, h): đoạn liền mạch thì chỉ dồn nhịp về trước hay sau, không tạo chỗ khựng ở key. */
export function dragHill(shape, u, h) {
  if (shape.bias !== null && shape.bias !== undefined) return flowEase(Math.round(clamp((.5 - u) * 2, -1, 1) * 20) / 20, 0);
  if (h <= .52) return 'linear'; let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (peak({ ease: `cubic-bezier(${hill(u, m)})` }).h < h) lo = m; else hi = m; } return `cubic-bezier(${hill(u, (lo + hi) / 2).join(',')})`;
}
/** Xếp các khối giữ dáng chồng giờ nhau thành nhiều hàng. */
export function rowsOf(list) { const ends = []; return list.slice().sort((a, b) => a.t - b.t || a.until - b.until).map(n => { let r = ends.findIndex(e => n.t >= e - 1e-6); if (r < 0) r = ends.length; ends[r] = n.until; return { n, row: r }; }); }
/** Đặt một trong bốn key của khối giữ dáng vào đúng giây now. T = holdTimes(n). Trả về thông số cho setHold, hoặc {error}. */
export function keyHold(T, which, now, fps = 30) {
  const one = 1 / fps, r = v => Math.round(v * 1000) / 1000, start = T.at - T.up, off = T.at + T.seconds, end = off + T.down;
  if (which === 'up') return now < T.at ? { up: r(T.at - now) } : { at: r(now + T.up) }; // sau lúc lên tới nơi: dời cả khối tới đây
  if (which === 'at') return now >= off - one / 2 ? { at: r(now) } : now <= start ? { at: r(now), up: r(Math.min(T.up, now)), seconds: r(off - now) } : { at: r(now), up: r(now - start), seconds: r(off - now) };
  if (which === 'off') return now <= T.at ? { error: 'Kéo đầu phát tới sau lúc đã lên tới nơi rồi đặt key hạ xuống' } : { seconds: r(now - T.at), down: r(now < end - one / 2 ? end - now : T.down) };
  if (which === 'end') return now > off + one / 2 ? { down: r(now - off) } : now - T.down > T.at + one / 2 ? { seconds: r(now - T.down - T.at) } : { error: 'Kéo đầu phát tới sau lúc bắt đầu hạ rồi đặt key về gốc' };
  return { error: 'Không có key ' + which };
}

// ---------- giao diện ----------
const ICON = { keys: '<path d="M8 2.500 13.500 8 8 13.500 2.500 8z" fill="currentColor" stroke="none"/>', ease: '<path d="M1.500 13c3.500 0 3.500-10 6.500-10s3 10 6.500 10"/>', cut: '<path d="M1.500 4.500h8v7h-8zM9.500 7.200l5-2.200v6l-5-2.200z" fill="currentColor"/>', hold: '<path d="M1.500 13 5 4.500h6L14.500 13"/><circle cx="5" cy="4.500" r="1.600" fill="currentColor" stroke="none"/><circle cx="11" cy="4.500" r="1.600" fill="currentColor" stroke="none"/>' };
const MODES = [['keys', 'Keyframe', 'Đặt, xoá, dời key chuyển động'], ['ease', 'Nhanh chậm', 'Chỉnh nhanh chậm, độ mượt giữa hai key'], ['hold', 'Giữ dáng', 'Vẫy tay, giữ tay, gật đầu trong lúc đi, và đặt key thời gian giữ'], ['cut', 'Chuyển cam', 'Cam nào lên hình lúc nào']];
const PRESETS = [['flow', 'Liền mạch', 'Đi xuyên qua key, không khựng lại'], ['smooth', 'Êm hai đầu', 'Khởi động êm, dừng êm ở mỗi key'], ['linear', 'Đều', 'Tốc độ không đổi'], ['easeIn', 'Nhanh dần', 'Bắt đầu chậm, càng về sau càng nhanh'], ['easeOut', 'Chậm dần', 'Lao đi ngay rồi chậm lại'], ['hold', 'Đứng rồi nhảy', 'Đứng yên tới key sau thì đổi ngay']];
const QUICK = 'ncn'; // kiểu nhiều nhịp hay dùng nhất nằm luôn trên hàng nút, các kiểu khác ở bảng lớn
const HOLD_KEYS = [['up', 'Đưa lên', 'Bắt đầu đưa lên từ giây này'], ['at', 'Tới nơi', 'Giây này đã lên tới nơi'], ['off', 'Hạ xuống', 'Bắt đầu hạ xuống từ giây này'], ['end', 'Về gốc', 'Giây này đã về lại chuyển động gốc']];
const area = (v, w = 100, H = 40, x0 = 0) => 'M' + x0 + ' ' + H + v.map((s, i) => `L${+(x0 + i / (v.length - 1) * w).toFixed(2)} ${+(H - height(s) * H).toFixed(2)}`).join('') + `L${+(x0 + w).toFixed(2)} ${H}Z`;
let mode = 'keys', bars = {}, sig = '', drag = null, svg, labels, knob, holds;
const film = () => E()?.workspace === 'film', on = m => mode === m && E()?.workspace !== 'character';

function css() {
  const s = document.createElement('style'); s.id = 'tmCss';
  s.textContent = `#tmTabs{display:inline-flex;flex:none;height:30px;padding:2px;box-sizing:border-box;border:1px solid var(--line);border-radius:9px;background:#0003;gap:2px}#tmTabs button{display:inline-flex;align-items:center;gap:6px;height:24px!important;padding:0 9px!important;border:0!important;border-radius:7px!important;background:transparent;color:var(--muted);font-size:12.5px;font-weight:600;white-space:nowrap}#tmTabs button:hover{color:var(--text)}#tmTabs button[aria-selected=true]{background:#5b46a8;color:#fff}#tmTabs svg{flex:none}
body.tmTight #tmTabs button:not([aria-selected=true]) span,body.tmSnug :is(#tmNow,#cuHint,#tmHoldBar .tmText),body.tmTiny :is(#tmAll,#segScope){display:none!important}body:is(.tmEase,.tmHold) .sxTwo .transport .wfKeys{flex-wrap:nowrap;min-width:0;max-width:100%}.tmBar{display:none;align-items:center;gap:6px;flex:1 1 auto;min-width:0}body.tmEase #tmEaseBar,body.tmHold #tmHoldBar{display:flex}body:is(.tmEase,.tmHold) .wfKeys>:not(#tmTabs,.tmBar,.tmKeep){display:none!important}
.tmBar button,.tmBar select{flex:none;height:28px;font-size:12.5px;padding:0 9px}.tmBar select{flex:none;width:104px;padding:0 4px}.tmBar .tmText{flex:none;font-size:12.5px;color:var(--muted);white-space:nowrap}.tmBar .tmText.now{color:var(--sel);font-weight:600;min-width:78px}.tmBar .gap{flex:1}
#tmKinds{display:inline-flex;gap:3px}#tmKinds button{width:32px;padding:0!important;display:grid;place-items:center;background:var(--panel2);border:1px solid var(--line)}#tmKinds button:hover{border-color:#8f77e4}#tmKinds button.on{background:#5b46a8;border-color:#a58bf0}#tmKinds svg{display:block}#tmKinds path{fill:#a58bf0}#tmKinds .on path{fill:#fff}#tmLenBox{display:inline-flex;flex:none;align-items:center;gap:5px;font-size:12.5px;color:var(--muted)}#tmLen{width:54px;height:28px;text-align:right;color:var(--text)}
#tmHills,#tmHolds,#tmLabels{position:absolute;inset:0;display:none}body.tmEase :is(#tmHills,#tmLabels),body.tmHold #tmHolds{display:block}#tmHills{width:100%;height:100%;cursor:pointer;touch-action:none}#tmHills path{fill:#8f77e4;fill-opacity:.42;stroke:#b7a3f5;stroke-width:1.5;vector-effect:non-scaling-stroke}#tmHills path:hover{fill-opacity:.62}#tmHills path.on{fill:#ffd23f;fill-opacity:.4;stroke:#ffd23f;stroke-width:2}
#tmLabels{pointer-events:none}#tmLabels span{position:absolute;top:calc(82% - 20px);transform:translateX(-50%);font:600 10.500px/1 system-ui;color:#d9cffb;text-shadow:0 1px 2px #000}#tmLabels span.on{color:#ffe27a}#tmKnob{position:absolute;width:13px;height:13px;margin:-6.5px 0 0 -6.5px;box-sizing:border-box;border-radius:50%;background:#fff;border:3px solid #ffd23f;cursor:grab;pointer-events:auto;touch-action:none;box-shadow:0 1px 5px #000a}#tmKnob::before{content:'';position:absolute;inset:-9px}#tmKnob:active{cursor:grabbing}#tmKnob[hidden]{display:none}
body.tmEase #rail #ticks b,body.tmHold #rail #ticks b{display:none}body:is(.tmEase,.tmHold) #mgBlocks{display:none}body.tmEase #dots>.dot.mgHide{display:block!important}body[data-workspace].tmEase #rail #dots>.dot{top:calc(82% - 4px);width:9px;height:9px;z-index:2}body[data-workspace].tmEase #dots>.segBand{display:none}
body[data-workspace].tmHold #rail #dots>.dot{top:auto;bottom:1px;width:3px;height:6px;transform:translateX(-50%);opacity:.4;pointer-events:none;outline:0!important;box-shadow:none!important}body.tmHold #notes .hdBar{visibility:hidden}body[data-workspace] #rail{height:var(--tmRail,76px)!important}body[data-workspace] #rail #ticks b{font-size:10.500px}
body[data-workspace]:not(.tmEase,.tmHold,.tmCut) #rail .dot:is(.motion,.cam):not(.clTick){top:calc(50% - 4px);width:14px;height:14px;border-radius:2px}body:not(.tmEase,.tmHold,.tmCut) #dots>.dot.clTick{top:calc(50% - 7px)!important;height:22px;width:4px}body:not(.tmEase,.tmHold,.tmCut) #dots>.segBand{top:calc(50% - 22px)!important}.mgBlock,.mgOpen{top:calc(50% - 14px)!important;height:36px!important}.mgTag{top:5px!important}
#tmHolds{pointer-events:none}#tmHolds .note.hdBar{position:absolute;pointer-events:auto;height:var(--hdH,22px)}#tmHolds .hdBar b.g{top:50%;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:2px;transform:rotate(45deg);background:var(--sel);border:1.5px solid #2a1f00}#tmHolds .hdBar b.g:hover{transform:rotate(45deg) scale(1.3)}#tmHolds .hdBar :is(b.in,b.out){top:1px}#tmHolds .hdBar :is(b.k0,b.k3){top:calc(100% - 1px)}#tmHolds .hdBar .k0{left:0}#tmHolds .hdBar .k3{left:100%}#tmHolds .hdBar u{display:none}#tmHolds .hdBar:not(.on) b.g{background:#cbbcf7;border-color:#1a1030}
#tmHolds .hdBar span{overflow:visible}body.tmHold.tmSolo #notes{display:none}#tmHolds .none{position:absolute;inset:0;display:grid;place-items:center;font-size:12.5px;color:var(--muted)}#tmHoldKeys{display:inline-flex;gap:4px}#tmHoldKeys button::before{content:'';display:inline-block;width:7px;height:7px;margin:0 7px 1px 1px;transform:rotate(45deg);background:var(--sel)}#tmHoldKeys button:disabled::before{background:var(--muted)}
#tmTip{position:fixed;z-index:80;pointer-events:none;transform:translate(-50%,-100%);background:#120f1e;border:1px solid #ffd23f;color:#fff;font:600 12px system-ui;padding:4px 9px;border-radius:6px;white-space:nowrap}#tmTip[hidden]{display:none}`;
  document.head.append(s);
}
function build() {
  const row = $('wfKeys'), rail = $('rail'); if (!row || !rail || !S() || $('tmTabs')) return false;
  const tabs = make('div', { id: 'tmTabs' }); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Khâu đang làm trên timeline');
  for (const [k, t, tip] of MODES) { const b = make('button', { type: 'button', id: 'tm_' + k, title: tip }); b.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg><span>${t}</span>`; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', t); b.onclick = () => { b.blur(); go(k); }; tabs.append(b); }
  tabs.onkeydown = ev => { if (!/^Arrow(Left|Right)$/.test(ev.key)) return; ev.preventDefault(); ev.stopPropagation(); const L = MODES.map(m => m[0]).filter(k => !$('tm_' + k).hidden), k = L[(L.indexOf(mode) + (ev.key === 'ArrowRight' ? 1 : -1) + L.length) % L.length]; go(k); $('tm_' + k).focus(); };
  // hàng nút của mục Nhanh chậm
  const kinds = make('div', { id: 'tmKinds' }); kinds.setAttribute('role', 'group'); kinds.setAttribute('aria-label', 'Kiểu nhanh chậm của đoạn này');
  for (const [e, t, tip] of PRESETS) { const b = make('button', { type: 'button', title: `${t}: ${tip}` }); b.dataset.e = e; b.setAttribute('aria-label', t); b.innerHTML = `<svg viewBox="0 0 24 16" width="24" height="16" aria-hidden="true"><path d="${area(e === 'hold' ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 9] : e === 'flow' ? [.75, .9, 1.05, 1.2, 1.25, 1.2, 1.05, .9, .75] : speeds({ ease: e }, 16), 24, 16)}"/></svg>`; b.onclick = () => { b.blur(); kind(e); }; kinds.append(b); }
  { const b = make('button', { type: 'button', title: RAMPS[QUICK].label + ': lao đi, chậm lại ở giữa, rồi lao tiếp' }); b.dataset.e = QUICK; b.setAttribute('aria-label', RAMPS[QUICK].label); b.innerHTML = `<svg viewBox="0 0 24 16" width="24" height="16" aria-hidden="true"><path d="${area([0, 1.7, 2.6, 1.7, .5, .15, .5, 1.7, 2.6, 1.7, 0], 24, 16)}"/></svg>`; b.onclick = () => { b.blur(); T.ramp(QUICK); }; kinds.append(b); }
  const len = make('input', { id: 'tmLen', type: 'number', min: .03, step: .05 }); len.setAttribute('aria-label', 'Đoạn này dài mấy giây'); len.onchange = () => { const v = parseFloat(len.value), c = S().cur; len.blur(); sig = ''; if (v > 0 && c && ready()) S().retime(Math.max(1, Math.round(v * E().fps)) / E().fps); }; len.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') len.blur(); };
  const all = make('button', { type: 'button', id: 'tmAll', textContent: 'Mọi đoạn', title: 'Dùng kiểu của đoạn này cho tất cả các đoạn trong phạm vi đang chọn' }), play = make('button', { type: 'button', id: 'tmPlay', textContent: '▶ Lặp', title: 'Phát lặp riêng đoạn này' }), deep = make('button', { type: 'button', id: 'tmDeep', textContent: 'Bảng lớn', title: 'Mở / thu bảng chỉnh đường tốc độ: thêm bao nhiêu điểm nhanh chậm cũng được' });
  all.onclick = () => { all.blur(); spread(); }; play.onclick = () => { play.blur(); $('segPlay')?.click(); }; deep.onclick = () => { deep.blur(); if (big && document.body.classList.contains('tpNone')) { document.querySelector('.rc16split')?.dispatchEvent(new MouseEvent('dblclick')); roomSig = ''; sync(); return; } setBig(!big); }; // timeline đang kéo thấp quá thì trả về cỡ tự động cho đủ chỗ
  const scope = $('segScope'); scope.title = 'Áp dụng cho ai, phần nào';
  bars.ease = make('div', { id: 'tmEaseBar', className: 'tmBar' }, [kinds, make('span', { id: 'tmNow', className: 'tmText now' }), make('label', { id: 'tmLenBox', title: 'Ngắn hơn là nhanh hơn. Mọi key phía sau của cả cảnh dời theo' }, ['Dài', len, 's']), scope, all, make('span', { className: 'gap' }), play, deep]);
  // hàng nút của mục Giữ dáng
  const add = make('button', { type: 'button', id: 'tmAdd', className: 'primary', textContent: '＋ Giữ dáng', title: 'Kéo tay xong rồi bấm: giữ đúng dáng đó. Chưa kéo gì thì giơ tay vẫy chào' }), keys = make('div', { id: 'tmHoldKeys' }), del = make('button', { type: 'button', id: 'tmHoldDel', textContent: 'Xoá', title: 'Bỏ khối giữ dáng, chuyển động gốc còn nguyên' });
  add.onclick = () => { add.blur(); H()?.quick(); }; del.onclick = () => { del.blur(); const n = target(); if (n) H().remove(n); };
  for (const [k, t, tip] of HOLD_KEYS) { const b = make('button', { type: 'button', textContent: t, title: 'Đặt key tại đầu phát: ' + tip }); b.dataset.k = k; b.onclick = () => { b.blur(); setKey(k); }; keys.append(b); }
  bars.hold = make('div', { id: 'tmHoldBar', className: 'tmBar' }, [add, make('span', { className: 'tmText', textContent: 'Đặt key tại đây:' }), keys, make('span', { className: 'gap' }), del]);
  const cut = C.build({ go: m => go(m), tip }); bars.cut = cut.bar;
  row.prepend(tabs, bars.ease, bars.hold, bars.cut);
  svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'tmHills'; svg.setAttribute('preserveAspectRatio', 'none'); labels = make('div', { id: 'tmLabels' }); knob = make('div', { id: 'tmKnob', hidden: true, title: 'Kéo ngang: nhanh ở đầu hay cuối đoạn · Kéo lên: gắt hơn · Kéo xuống: đều hơn' }); labels.append(knob); holds = make('div', { id: 'tmHolds' }); $('dots').before(svg); $('cursor').before(labels, holds, cut.lane);
  document.body.append(make('div', { id: 'tmTip', hidden: true })); svg.addEventListener('pointerdown', down); knob.addEventListener('pointerdown', down);
  T.build($('tlScroll') || rail, { ready, kind, tip, changed: () => { sig = ''; draw(); } }); return true;
}

// ---------- đổi mục ----------
export function go(m, keep = true) {
  if (m === (film() ? 'hold' : 'cut')) m = 'keys'; mode = m; const c = document.body.classList; c.toggle('tmEase', m === 'ease'); c.toggle('tmHold', m === 'hold'); c.toggle('tmCut', m === 'cut'); C.view(); if (keep) try { localStorage.setItem('ams-tl-mode', m); } catch { /* trình duyệt chặn lưu */ }
  for (const [k] of MODES) { const b = $('tm_' + k); b.setAttribute('aria-selected', String(k === m)); b.tabIndex = k === m ? 0 : -1; } sig = ''; sync(); if (film()) C.sync(true); E()?.redraw?.();
}
function setBig(v, keep = true) { big = v; document.body.classList.toggle('tpOpen', v); $('tmDeep').classList.toggle('on', v); $('tmDeep').textContent = v ? 'Thu bảng' : 'Bảng lớn'; if (keep) try { localStorage.setItem('ams-tempo-open', v ? '1' : '0'); } catch { /* trình duyệt chặn lưu */ } T.reset(); sig = ''; roomSig = ''; sync(); }
// Chiều cao: dải key và bảng lớn có cỡ sẵn; kéo mép trên của timeline thì phần dư dồn hết vào đây, kéo xuống thì thu bớt.
let big = true, roomSig = '', rows = 0; const stage = () => document.querySelector('.stage');
function room() {
  const tl = document.querySelector('.timeline'), want = parseInt(getComputedStyle(stage()).getPropertyValue('--rc16-tl')) || 0, open = mode === 'ease' && big, s = [want, mode, open, rows, $('notes').offsetHeight, $('wfKeys').offsetHeight, document.querySelector('.transport').offsetHeight, $('mergeBox')?.hidden, innerHeight].join('|'); if (s === roomSig || !tl.offsetWidth) return; roomSig = s;
  const base = mode === 'hold' ? Math.max(76, rows) : mode === 'ease' ? (open ? 60 : 100) : 76, ed = open ? Math.max(178, Math.min(230, Math.round(innerHeight * .23))) : 0, set = (r, e) => { document.body.style.setProperty('--tmRail', r + 'px'); document.body.style.setProperty('--tpH', e + 'px'); }; document.body.classList.remove('tpSlim', 'tpNone'); $('tmDeep').textContent = big ? 'Thu bảng' : 'Bảng lớn'; set(base, ed); if (!want) return dispatchEvent(new Event('resize'));
  let spare = want - tl.scrollHeight; if (tl.scrollHeight <= tl.clientHeight && tl.offsetHeight < want) spare = want - tl.offsetHeight; if (open) { // thu nhỏ dần: bớt cột nút, rồi cất bảng, để dải key lúc nào cũng còn trong màn
    const left = ed + spare, none = left < 96; document.body.classList.toggle('tpNone', none); if (none) $('tmDeep').textContent = 'Bảng lớn'; document.body.classList.toggle('tpSlim', !none && left < 172); if (none) set(clamp(base + left + 14, 44, 160), 0); else { const e = Math.min(left, 520); set(clamp(base + (left - e), 44, 200), e); } } else set(clamp(base + spare, 44, mode === 'hold' ? Math.max(base, 170) : 130), 0); // chỉ có một hàng key thì cao quá cũng không thấy thêm gì dispatchEvent(new Event('resize'));
}

// ---------- nhanh chậm ----------
const ready = () => { const e = E(); if (!e?.project || e.recording) return false; if (e.unsaved && $('autoKey')?.checked) e.commit(); if (e.unsaved) { say('Bấm K để ghi key phần đang chỉnh trước đã'); return false; } return true; };
function kind(e) { const c = S().cur; if (!c || !ready()) return; if (e === 'flow') { if (S().shape(c.t1).bias === null) $('segFlow').click(); else say('Đoạn này đang liền mạch rồi · kéo đỉnh đồi để dồn nhanh về đầu hay cuối đoạn'); } else document.querySelector(`#segEases button[data-e="${e}"]`)?.click();
  // đoạn kề đang liền mạch thì tự nối vận tốc theo kiểu vừa chọn cho khỏi khựng ở key: báo để người dựng biết
  const T0 = S().times(), i = T0.findIndex(t => Math.abs(t - c.t1) < 1e-6), near = [T0[i - 1], T0[i + 1]].filter((t, k) => t !== undefined && (k || i > 1)); if (near.some(t => S().shape(t).bias !== null)) say(`Đã đổi kiểu của đoạn này, đoạn kề nối theo cho khỏi khựng. Muốn đoạn kề đứng yên thì kéo đường ở bảng lớn${UNDO}`); sig = ''; sync(); }
function spread() {
  if (S().cur && tempoPoints(S().shape(S().cur.t1).ease)) { T.spread(S().times().slice(1)); return; }
  const c = S().cur, list = S().times().slice(1); if (!c || !ready() || !list.length) return; const { ease } = S().shape(c.t1), name = S().name(ease); if (!E().tweenBegin()) return; let n = 0; E().tweenLive(() => { n = S().put(list, ease || 'smooth'); }); E().tweenEnd(`Đã đổi ${list.length} đoạn thành ${name}${UNDO}`); S().sync(); sig = '';
}
const tip = (t, x, y) => { const el = $('tmTip'); el.hidden = !t; if (t) { el.textContent = t; el.style.left = clamp(x, 110, innerWidth - 110) + 'px'; el.style.top = y + 'px'; } };
function down(ev) {
  if (ev.button !== 0 || !E()?.project || E().recording) return; ev.preventDefault(); ev.stopPropagation(); document.activeElement?.blur?.(); const e = E(); if (e.playing) e.play();
  const r = $('rail').getBoundingClientRect(), t = clamp((ev.clientX - r.left) / r.width, 0, 1) * e.duration, T = S().times(); if (ev.currentTarget !== knob) { const i = T.findIndex((x, k) => k && t < x), a = T[i - 1]; e.seek(i > 0 ? clamp(Math.round(t * e.fps) / e.fps, a, Math.max(a, T[i] - 1 / e.fps)) : t); S().sync(); sync(); }
  const c = S().cur; if (!c) return; drag = { c, x: ev.clientX, y: ev.clientY, r, shape: S().shape(c.t1), on: false }; addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
}
function move(ev) {
  const g = drag; if (!g) return; if (!g.on) { if (Math.hypot(ev.clientX - g.x, ev.clientY - g.y) < 4) return; if (!ready() || !E().tweenBegin()) { off(); return; } g.on = true; }
  const d = E().duration, x0 = g.r.left + g.c.t0 / d * g.r.width, w = (g.c.t1 - g.c.t0) / d * g.r.width, u = clamp((ev.clientX - x0) / w, 0, 1), h = clamp((g.r.bottom - ev.clientY) / g.r.height, 0, .97), e = dragHill(g.shape, u, h); g.e = e;
  E().tweenLive(() => S().put([g.c.t1], e)); S().sync(); draw(); const b = flowBias(e); $('tmNow').textContent = b !== null ? 'Liền mạch' : e === 'linear' ? 'Đều' : 'Tự chỉnh'; for (const x of $('tmKinds').children) x.classList.toggle('on', x.dataset.e === (b !== null ? 'flow' : e)); tip(b !== null ? b > .05 ? 'Liền mạch, nhanh ở đầu đoạn' : b < -.05 ? 'Liền mạch, nhanh ở cuối đoạn' : 'Liền mạch, đều nhịp' : e === 'linear' ? 'Đều' : u < .4 ? 'Nhanh ở đầu đoạn' : u > .6 ? 'Nhanh ở cuối đoạn' : 'Nhanh ở giữa đoạn', x0 + u * w, g.r.top - 7);
}
function off() { removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); const g = drag; drag = null; tip(''); return g; }
function up() { const g = off(); if (g?.on) E().tweenEnd(`Đoạn ${g.c.t0.toFixed(2)} tới ${g.c.t1.toFixed(2)}s: ${S().name(g.e)}${UNDO}`); sig = ''; sync(); }
function draw() {
  const e = E(), T = S().times(), D = e.duration || 1, c = S().cur, W = $('rail').clientWidth, kids = [], text = []; svg.setAttribute('viewBox', `0 0 ${D * 100} 44`);
  for (let i = 1; i < T.length; i++) {
    const a = T[i - 1], b = T[i], px = (b - a) / D * W, sel = !!c && Math.abs(c.t1 - b) < 1e-6; if (px < 3 && !sel) continue;
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', area(speeds(S().shape(b), px > 60 ? 32 : 14), (b - a) * 100, 36, a * 100)); if (sel) p.setAttribute('class', 'on'); kids.push(p);
    if (px > 46) { const s = make('span', { textContent: (b - a).toFixed(2) + 's', className: sel ? 'on' : '' }); s.style.left = (a + b) / 2 / D * 100 + '%'; text.push(s); }
  }
  svg.replaceChildren(...kids); labels.replaceChildren(...text, knob); knob.hidden = !c || big || (c.t1 - c.t0) / D * W < 18 || !!tempoPoints(S().shape(c.t1).ease); if (c) { const k = peak(S().shape(c.t1)); knob.style.left = (c.t0 + k.u * (c.t1 - c.t0)) / D * 100 + '%'; knob.style.top = (36 - k.h * 36) / 44 * 100 + '%'; }
}

// ---------- giữ dáng ----------
const list = () => { const p = E().project, a = E().selected?.actor, all = (p.notes || []).filter(isHold), mine = all.filter(n => n.actor === a); return a && p.characters.some(c => c.id === a) ? mine : all; };
/** Khối đang chọn; chưa chọn thì khối nằm ngay dưới đầu phát. */
const target = () => H()?.current || list().find(n => E().time >= n.t - 1e-6 && E().time <= n.until + 1e-6) || null;
function setKey(k) { const n = target(), e = E(); if (!n || !ready()) return; const now = Math.round(e.time * e.fps) / e.fps, c = keyHold(holdTimes(n), k, now, e.fps); if (c.error) { say(c.error); return; } if (H().current !== n) H().choose(n, false); H().change(c, `${holdTitle(n.hold)}: ${HOLD_KEYS.find(x => x[0] === k)[2].replace('giây này', now.toFixed(2) + 's').replace('Giây này', now.toFixed(2) + 's')}`); sig = ''; sync(); }
function drawHolds() {
  const D = E().duration || 1, L = rowsOf(list()), lines = Math.max(1, ...L.map(x => x.row + 1)), many = !E().selected?.actor && E().project.characters.length > 1, body = document.body, notes = $('notes');
  // hàng trên chỉ toàn khối giữ dáng thì ẩn, khỏi thấy hai lần
  body.classList.toggle('tmSolo', !!notes.children.length && [...notes.children].every(d => d.classList.contains('hdBar')));
  rows = lines * 30 + 12; room(); const tall = $('rail').offsetHeight;
  const high = Math.min(40, Math.floor((tall - 14) / lines) - 8), gap = high + 8; body.style.setProperty('--hdH', high + 'px');
  holds.replaceChildren(...L.map(({ n, row }) => { const d = make('div', { className: 'note' }); d.style.cssText = `left:${n.t / D * 100}%;width:${(n.until - n.t) / D * 100}%;max-width:none;top:${(tall - lines * gap) / 2 + row * gap + 2}px`; H().bar(d, n, true); if (many) d.querySelector('span').prepend(n.actor + ' · '); return d; }));
  if (!L.length) holds.append(make('div', { className: 'none', textContent: 'Đưa đầu phát tới chỗ cần, kéo tay lên rồi bấm ＋ Giữ dáng' }));
}

// ---------- đồng bộ ----------
// màn hẹp, hoặc mức Đầy đủ nhiều nút hơn: mục không chọn chỉ còn biểu tượng để hàng nút không rớt dòng
let fitSig = ''; function fit() {
  const row = $('wfKeys'), c = document.body.classList, s = [$('view').clientWidth, mode, c.contains('ltLite'), c.contains('lkRange'), $('tmNow').textContent, $('cuDraft')?.style.display, film(), row.childElementCount].join('|'); if (s === fitSig || !row.offsetWidth) return; fitSig = s; const steps = ['tmSnug', 'tmTight', 'tmTiny']; c.remove(...steps);
  const full = () => { const r = row.getBoundingClientRect(), L = [...row.querySelectorAll(':scope button,:scope select')].filter(b => b.offsetWidth); return mode === 'keys' ? row.offsetHeight > 40 : row.scrollWidth > row.clientWidth + 1 || L.some(b => b.getBoundingClientRect().right > r.right + 1); }; for (const k of steps) { if (!full()) return; c.add(k); }
}
function sync() {
  const e = E(); if (!e?.project || !svg || drag || T.busy() || H()?.busy) return; room(); if (mode === (film() ? 'hold' : 'cut') && e.workspace !== 'character') return go('keys', false); $('tm_hold').hidden = film(); $('tm_cut').hidden = !film(); $('tm_keys').title = film() ? 'Đặt, xoá, dời key camera' : MODES[0][2];
  if (on('ease')) {
    T.sync(); const c = S().cur, k = ['e', e.revision, c?.t0, c?.t1, $('segScope').value, $('rail').clientWidth, e.duration, e.workspace, e.selected?.name].join('|'); if (k === sig) return; sig = k; draw(); const sh = c && S().shape(c.t1), now = !c ? '' : tempoPoints(sh.ease) ? 'tempo' : sh.bias !== null ? 'flow' : sh.ease || 'smooth';
    for (const b of $('tmKinds').children) { const v = b.dataset.e === now; b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); b.disabled = !c; } $('tmNow').textContent = !c ? 'Cần 2 key' : PRESETS.find(p => p[0] === now)?.[1] || (/^cubic|^tempo/.test(now) ? 'Tự chỉnh' : S().name(sh.ease)); for (const id of ['tmLen', 'tmAll', 'tmPlay']) $(id).disabled = !c; if (document.activeElement !== $('tmLen')) $('tmLen').value = c ? (c.t1 - c.t0).toFixed(2) : ''; $('tmLen').disabled = !c || $('segScope').value.includes('|'); $('segScope').hidden = film();
  } else if (on('hold')) {
    const n = target(), k = ['h', e.revision, e.selected?.actor, e.duration, $('rail').offsetHeight].join('|'); if (k !== sig) { sig = k; drawHolds(); } for (const b of $('tmHoldKeys').children) b.disabled = !n; $('tmHoldDel').disabled = !n;
  }
}

if (typeof document !== 'undefined' && E()) { css(); if (build()) { globalThis.__amsTlMode = { go, get mode() { return mode; } }; let m = 'keys'; try { m = localStorage.getItem('ams-tl-mode') || 'keys'; } catch { /* trình duyệt chặn lưu */ } try { big = localStorage.getItem('ams-tempo-open') !== '0'; } catch { /* trình duyệt chặn lưu */ } setBig(big, false); go(MODES.some(x => x[0] === m) ? m : 'keys', false); addEventListener('pointerup', () => setTimeout(() => { if (!drag && !T.busy()) sync(); }, 0)); setInterval(() => { fit(); sync(); }, 150); new MutationObserver(() => { sig = ''; sync(); }).observe(document.body, { attributes: true, attributeFilter: ['data-workspace'] }); } }
