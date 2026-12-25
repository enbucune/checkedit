// RC21.149 · Thanh keyframe dễ nhìn hơn. Chỉ đổi cách VẼ: key, giờ, tư thế và mọi thao tác kéo, chọn, xoá giữ nguyên.
// - Key thưa = hình thoi tím. Hai key sát nhau thì hình thoi nhỏ lại vừa đủ để không dính vào nhau, sát nữa thì thành vạch mảnh (phóng to timeline là hiện lại hình thoi).
// - Key của nhân vật khác: nhỏ, mờ, nằm dưới.   - Key nằm trong động tác có sẵn (đi, chạy, đấm…) gom thành một dải mờ, không còn thành khối đặc.
// - Đang chọn = vàng, đúng đầu phát = trắng.   - Đầu phát có tay nắm ở mép trên để kéo tua; nút của thanh trượt bên dưới luôn thẳng hàng với đầu phát.
import { clipsOf } from './clips.js';
const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit;

/** Cỡ dấu key theo khoảng trống (px) tới key gần nhất. k = bề rộng, g = vùng bấm, kind = '' hình thoi thường, ksM hình thoi nhỏ, ksS vạch, ksX dày tới mức mỗi key chưa được 2 px thì vẽ liền thành dải. */
export function dotSize(gap, max = 12) {
  const g = Math.max(1, Math.min(22, gap)); if (gap >= 9) { const k = Math.min(max, Math.round(gap * 6) / 10); return { k, g, kind: k < 12 ? 'ksM' : '' }; }
  return { k: Math.max(1, Math.min(3, Math.floor(gap * .45))), g, kind: gap < 2 ? 'ksX' : 'ksS' };
}

function css() {
  const s = document.createElement('style'), on = 'body.ks[data-workspace]:not(.tmEase,.tmHold,.tmCut)', dot = `${on} #rail #dots>.dot`; s.id = 'ksCss';
  s.textContent = `
body.ks{--key:#b9a7ff}body.ks .keybtn{border-color:#ff4d5e}body.ks #recKey,body.ks .keynav i,body.ks #keyPos.on{color:#c9bbff}body.ks #tlScroll{user-select:none;-webkit-user-select:none}
body.ks[data-workspace] #rail{background:linear-gradient(#1d1833,#161228);border:1px solid #362e57;border-radius:9px;background-clip:padding-box}
body.ks #rail #ticks i{background:#ffffff0b}body.ks #rail #ticks i.major{background:#ffffff1c}body.ks #rail #ticks b{color:#8d84ac;font-weight:500;letter-spacing:.02em;margin-left:2px}
${dot}:is(.motion,.cam){--k:12px;--g:20px;top:calc(var(--ksY) - var(--k) / 2);width:var(--k);height:var(--k);border-radius:calc(var(--k) * .28);background:linear-gradient(135deg,#dcd2ff,#9a83f3);border:1px solid #f4f0ff55;box-shadow:0 1px 4px #0a071a99;opacity:1;outline:0;z-index:1;transition:transform .1s}
${dot}.cam{background:linear-gradient(135deg,#d5e6ff,#7fa8f0)}${dot}.ksM{border-color:#f4f0ff33}
${dot}:is(.motion,.cam):not(.ksS,.clTick)::before{content:'';position:absolute;left:50%;top:50%;width:var(--g);height:26px;transform:translate(-50%,-50%) rotate(-45deg)}
${dot}:is(.motion,.cam):hover{transform:translateX(-50%) rotate(45deg) scale(1.22);box-shadow:0 0 0 2px #ffffff55}
${dot}.ksS{top:calc(var(--ksY) - 8px);height:16px;border-radius:1px;border:0;background:#c3b3ff;transform:none;margin-left:calc(var(--k) / -2);box-shadow:none}${dot}.ksS.cam{background:#a9c6fb}${dot}.ksX{top:calc(var(--ksY) - 5px);width:2px;height:10px;border-radius:0;background:#7c6fb8}
${dot}.ksS:hover{transform:scaleY(1.4);box-shadow:none;background:#fff}${dot}.ksS::before{content:'';position:absolute;inset:-6px calc((var(--k) - var(--g)) / 2)}
${dot}.clTick{top:calc(var(--ksY) - 3px)!important;width:2px;height:6px;margin:0;border:0;border-radius:1px;background:#cabdff;opacity:.5;transform:translateX(-50%);box-shadow:none}${dot}.clTick:hover{transform:translateX(-50%) scale(1.8);opacity:1}
${dot}.dim{opacity:.3;z-index:0;box-shadow:none}${dot}.dim:hover{opacity:.8}${dot}.clTick.dim{opacity:.14}
${dot}.active{background:#fff;border-color:#fff;box-shadow:0 0 0 3px #8d75f599,0 1px 6px #000a;opacity:1;z-index:3}
${dot}.sel{background:linear-gradient(135deg,#fff0a8,#ffc92e);border-color:#fff3c0;box-shadow:0 0 0 2.5px #ffd23f55;opacity:1;z-index:2}${dot}.sel.active{box-shadow:0 0 0 2px #fff,0 0 0 4.5px #ffd23f88}
${dot}.ksS.sel{background:#ffd23f;box-shadow:none}${dot}.ksS.active{box-shadow:0 0 0 2px #8d75f5aa}
${dot}.clTick:is(.sel,.active){height:12px;top:calc(var(--ksY) - 6px)!important;width:3px}
${on} #rail #dots>.segBand{top:calc(var(--ksY) - 1.5px)!important;height:3px;background:#ffe06b77}
${on} :is(.mgBlock,.mgOpen){top:calc(var(--ksY) - 15px)!important;height:30px!important}
body.ks[data-workspace].tmEase #rail #dots>.dot.ksM{width:min(9px,var(--k));height:min(9px,var(--k));top:calc(82% - min(9px,var(--k)) / 2)}body.ks[data-workspace].tmEase #rail #dots>.dot:is(.ksS,.clTick):not(.active){width:1px;height:7px;top:calc(82% - 3.5px)!important;border:0;border-radius:0;transform:translateX(-50%);opacity:.6}
body.ks #rail{--ksY:40px}#ksBands{position:absolute;inset:0;pointer-events:none;border-radius:8px;overflow:hidden}body:is(.tmEase,.tmHold,.tmCut) #ksBands{display:none}
#ksBands i{position:absolute;display:block}#ksBands .ln{top:calc(var(--ksY) - 1px);height:2px;border-radius:1px;background:#8d75f540}#ksBands .bd{top:calc(var(--ksY) - 6px);height:12px;border-radius:6px;background:linear-gradient(#8d75f53d,#8d75f526);box-shadow:inset 0 0 0 1px #a58bf044}#ksBands .bd.off{opacity:.35}
body.ks #railSel{z-index:2;border:1px solid #ffd23fb0;border-radius:6px;background:#ffd23f1c}
body.ks #cursor{z-index:2;margin-left:-1px;box-shadow:0 0 3px #000a}#ksHead{position:absolute;left:-7px;top:0;width:16px;height:14px;pointer-events:auto;cursor:ew-resize;touch-action:none}#ksHead::after{content:'';position:absolute;left:2.5px;top:2px;width:11px;height:11.5px;background:#fff;clip-path:polygon(0 0,100% 0,100% 55%,50% 100%,0 55%)}#ksHead:hover::after{background:#ffe48a}
body.ks #time{-webkit-appearance:none;appearance:none;display:block;box-sizing:border-box;width:calc(100% + 12px);height:16px;margin:4px -6px 0;cursor:pointer}
body.ks #time::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(#8d75f5,#8d75f5) 0 0/calc(7px + (100% - 14px) * var(--p,0)) 100% no-repeat,#2f2850}body.ks #time::-webkit-slider-thumb{-webkit-appearance:none;box-sizing:border-box;width:14px;height:14px;margin-top:-5px;border-radius:50%;background:#e4dcff;border:3px solid #7a60e0;box-shadow:0 1px 4px #000a}body.ks #time:hover::-webkit-slider-thumb{background:#fff}
body.ks #time::-moz-range-track{height:4px;border-radius:2px;background:#2f2850}body.ks #time::-moz-range-progress{height:4px;border-radius:2px;background:#8d75f5}body.ks #time::-moz-range-thumb{box-sizing:border-box;width:14px;height:14px;border-radius:50%;background:#e4dcff;border:3px solid #7a60e0}
body.ks #tmLen{-moz-appearance:textfield;appearance:textfield;padding:0 8px}body.ks #tmLen::-webkit-inner-spin-button{display:none}body.ks[data-workspace=film] #wfSave #wfSaveBtn{border-radius:7px!important}body.ks[data-workspace=film] .scopeRow{margin:0 7px 3px}body.ks[data-workspace=film] .scopeRow canvas{border-radius:7px}body.ks[data-workspace=film] .scopeRow>button{background:#1b1630d9}
body.ks #notes .clBar{border-radius:7px;border-color:color-mix(in srgb,var(--c) 55%,#1b1630);background:linear-gradient(color-mix(in srgb,var(--c) 30%,#1b1630),color-mix(in srgb,var(--c) 20%,#1b1630))}body.ks #notes .clBar.on{box-shadow:0 0 0 1px color-mix(in srgb,var(--c) 70%,#fff);background:linear-gradient(color-mix(in srgb,var(--c) 44%,#1b1630),color-mix(in srgb,var(--c) 30%,#1b1630))}`;
  document.head.append(s); document.body.classList.add('ks');
}
let sig = '';
// Đặt cỡ cho một nhóm key đã xếp theo thời gian.
function fit(list, px, max) {
  list.forEach(([d, f], i) => {
    const gap = Math.min(i ? f - list[i - 1][1] : 1e9, i < list.length - 1 ? list[i + 1][1] - f : 1e9) * px, { k, g, kind } = dotSize(gap, max), c = d.classList;
    c.toggle('ksM', kind === 'ksM'); c.toggle('ksS', kind === 'ksS' || kind === 'ksX'); c.toggle('ksX', kind === 'ksX'); d.style.setProperty('--k', k + 'px'); d.style.setProperty('--g', g.toFixed(1) + 'px');
  });
}
function paint() {
  const e = E(), dots = $('dots'), rail = $('rail'); if (!e?.project || !dots || !rail) return; const w = rail.clientWidth, sel = e.selected, s = [e.revision, w, dots.childElementCount, dots.querySelectorAll('.clTick,.mgHide').length, e.workspace, e.duration, sel?.actor || '', sel?.index ?? '', document.body.className.match(/tm(Ease|Hold|Cut)/)?.[0]].join('|'); if (s === sig) return; sig = s;
  const px = w / Math.max(1, e.duration * e.fps), all = [...dots.querySelectorAll('.dot')], list = all.filter(d => !d.classList.contains('clTick') && !d.classList.contains('mgHide')).map(d => [d, +d.dataset.f]).sort((a, b) => a[1] - b[1]);
  fit(list.filter(([d]) => !d.classList.contains('dim')), px, 12); fit(list.filter(([d]) => d.classList.contains('dim')), px, 8); for (const d of all) if (d.classList.contains('clTick')) d.classList.remove('ksM', 'ksS', 'ksX');
  let box = $('ksBands'); if (!box) { box = document.createElement('div'); box.id = 'ksBands'; dots.before(box); } const out = [], bar = (cls, a, b) => { const i = document.createElement('i'); i.className = cls; i.style.left = Math.max(0, a / (e.duration * e.fps) * 100) + '%'; i.style.width = Math.max(0, (b - a) / (e.duration * e.fps) * 100) + '%'; out.push(i); };
  if (e.workspace === 'animation') { const own = all.filter(d => !d.classList.contains('dim')).map(d => +d.dataset.f); if (own.length > 1) bar('ln', Math.min(...own), Math.max(...own)); for (const n of clipsOf(e.project)) if (all.some(d => d.classList.contains('clTick') && +d.dataset.f > n.t * e.fps && +d.dataset.f < n.until * e.fps)) bar('bd' + (sel?.actor && sel.actor !== n.actor ? ' off' : ''), n.t * e.fps, n.until * e.fps); }
  else if (list.length > 1) bar('ln', list[0][1], list.at(-1)[1]); box.replaceChildren(...out);
}
// Tay nắm của đầu phát: kéo để tua từng khung hình. Bấm giữa thanh vẫn là chọn vùng như cũ.
function head() {
  const h = document.createElement('i'); h.id = 'ksHead'; h.title = 'Kéo để tua'; $('cursor').append(h); let on = false;
  const go = ev => { const e = E(), r = $('rail').getBoundingClientRect(), t = Math.round(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * e.duration * e.fps) / e.fps; if (Math.abs(t - e.time) > 1e-6) e.seek(t); };
  h.addEventListener('pointerdown', ev => { const e = E(); if (ev.button !== 0 || !e?.project || e.recording) return; ev.preventDefault(); ev.stopPropagation(); on = true; h.setPointerCapture(ev.pointerId); if (e.playing) e.play(); }); h.addEventListener('pointermove', ev => { if (on) go(ev); });
  for (const n of ['pointerup', 'pointercancel']) h.addEventListener(n, () => { on = false; });
}
// Phần đã chạy qua của thanh trượt, tô theo đúng giờ đang đứng.
let last = -1; function fill() { const e = E(), p = e?.project && e.duration ? e.time / e.duration : 0; if (p !== last) { last = p; $('time').style.setProperty('--p', p.toFixed(5)); } requestAnimationFrame(fill); }
if (typeof document !== 'undefined' && E() && $('rail')) { css(); if ($('cursor')) head(); if ($('time')) fill(); globalThis.__amsKeyStrip = { paint() { sig = ''; paint(); } }; paint(); setInterval(paint, 140); }
