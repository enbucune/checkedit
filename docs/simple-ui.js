// RC21.140 · Gọn và dễ dùng hơn. Nạp sau cùng; chỉ sắp lại chỗ, đổi tên hiển thị và thêm lối tắt, KHÔNG bỏ chức năng nào.
// - Thanh khung 3D: nhóm "Đường chuyển động · Vẽ lối đi · Hướng nhìn".   - Bảng phải: việc hay dùng lên đầu, công cụ hiếm dùng nằm trong "Công cụ nâng cao".
// - Timeline còn 2 hàng nút, chỉ "Ghi key" màu đỏ.                         - Thông báo hiện ngay dưới khung 3D, kèm nút Hoàn tác.
const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, ws = () => document.body.dataset.workspace;
const make = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const ICON = {
  trail: '<path d="M2 12c3-8 6 2 9-3 1.500-2.500 2-4 3-5"/><path d="M2 10.200 3.800 12 2 13.800.2 12zM14 2.200 15.800 4 14 5.800 12.200 4z" fill="currentColor" stroke="none"/>',
  path: '<path d="M2.500 13.500c5 0 1-7 6-7 3 0 2.500 4 5 3"/><path d="m11 2.500 2.500 2.500L10 8.500 7.500 9 8 6.500z"/>',
  hold: '<path d="M5 14.5V8.5L3.2 6.3a1 1 0 0 1 1.500-1.300L6 6.300V2.700a1 1 0 0 1 2 0V6m0-3.800a1 1 0 0 1 2 0V6m0-2.800a1 1 0 0 1 2 0V7m0-1.800a1 1 0 0 1 2 0V10c0 2-1 3-1.500 4.500"/>',
  eye: '<path d="M1.500 8S4 3.500 8 3.500 14.500 8 14.500 8 12 12.500 8 12.500 1.500 8 1.500 8z"/><circle cx="8" cy="8" r="2" fill="currentColor"/>',
};
const icon = k => `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

function css() {
  const s = document.createElement('style');
  s.textContent = `
/* thanh trên khung 3D: chữ đồng đều, màn hẹp thì chỉ còn biểu tượng */
#sxMove button{display:inline-flex;align-items:center;gap:6px;height:26px;margin:0;padding:0 9px;font-size:12.5px;background:transparent;border:0;color:var(--muted)}#sxMove button:hover{color:var(--text)}#sxMove button.on{background:#3d2f7b;color:#fff;border-radius:5px}#sxMove button.sxDim{opacity:.5}
body.tidy .viewport .toolbar .tidyMenuBtn,body.tidy .viewport .toolbar .quickSeg button{letter-spacing:0;font-weight:500;font-size:12.5px}
body.sxNarrow #sxMove button span,body:not(.sxRoom) #sxMove #sxLook span{display:none}body.sxMid #sxMove button span{display:none}body.sxNarrow #sxMove button{padding:0 6px}body.sxNarrow .viewport .toolbar{gap:4px}body.sxNarrow .viewport .toolbar :is(.tidyMenuBtn,.quickSeg button){padding:0 7px}body.sxNarrow #amsQuick{gap:4px}body.sxNarrow .viewport .toolbar .seg button{padding:0 6px;font-size:12px}
#mtBar{padding:4px 6px!important;gap:3px!important}#mtBar button{height:24px!important;padding:0 7px!important}body.sxNarrow #mtBar label{font-size:0;gap:0}body.sxNarrow #mtBar button{font-size:11px;padding:0 5px!important}body.sxNarrow #mtBar select{max-width:92px;font-size:11px}
/* timeline: hai hàng nút; đỏ chỉ dành cho Ghi key */
.sxTwo>.scopeControls{display:none}.sxTwo .transport .wfKeys{flex:1 1 100%;flex-wrap:wrap}.sxTwo .wfKeys #actorQuick{height:28px;max-width:130px}.sxTwo .wfKeys #scopeInfo{flex:1 1 120px;min-width:0;font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body:not(.sxWide) .sxTwo .wfKeys #scopeInfo{display:none}.sxTwo #sxLen{margin-left:auto}.sxTwo>#scopeLanes{margin-top:5px}
body.sxNarrow .sxTwo .transport #exactSeek,body.sxNarrow .sxTwo .transport #keyPos,body.sxNarrow .sxTwo .keynav small,body.sxNarrow .sxTwo #scopeToggle{display:none}body.sxNarrow .sxTwo .transport button{padding:0 8px}body.sxNarrow .sxTwo .wfKeys #actorQuick{max-width:74px}body.sxNarrow .sxTwo .wfKeys{gap:4px}body.sxNarrow .sxTwo .wfKeys button{padding:0 7px;font-size:12px}body.sxNarrow .sxTwo .wfKeys label{font-size:12px;gap:3px}body.sxNarrow .sxTwo .transport #play{min-width:66px}
.raillegend button{height:26px!important}.raillegend>.keybtn,.raillegend>.keybtn:hover{background:var(--panel2);border-color:var(--line);color:var(--text);font-weight:500}.raillegend>.keybtn:hover{border-color:#6e629c}
body[data-workspace=animation] .raillegend #stepMotion{background:none!important;border:0!important;box-shadow:none!important;color:var(--text)!important;padding:0 4px 0 2px;font-weight:600;cursor:default}
#prodContactRail:empty{display:none}body[data-workspace=animation] #scopeLanes:has(>.scopeHint),body[data-workspace=animation]:not(.sxLane) #scopeLanes{display:none}
body[data-workspace=animation] #prodContactRail{height:8px;min-height:0;opacity:.75}body[data-workspace=animation] #prodContactRail button.contact{top:1px;height:6px!important;width:3px;min-width:0;border-radius:1px}
#sxLenPop{position:fixed;top:auto;left:auto;z-index:70;min-width:250px;padding:10px;gap:8px}#sxLenPop .rc16dur{flex-wrap:wrap}#sxLenPop button{width:auto;height:28px!important;border:1px solid var(--line)!important;background:var(--panel2)!important}#sxLenPop .rc16durLab{display:none}#sxLen{position:relative;display:inline-flex}#sxLenPop::before{content:'Độ dài cả cảnh (giây)';font-size:12px;color:var(--muted)}
/* bảng phải */
body[data-workspace=animation] .tabbody>.tab.on{display:flex;flex-direction:column}body[data-workspace=animation] .tabbody>.tab.on>*{flex:none}
body[data-workspace=animation]:not(.sxFind) .tab:not(.sxAll)>details.sxAdv{display:none}body[data-workspace=animation] .tab>details.sxAdv{order:60}.sxMore{display:none;order:50;margin:10px 0 4px;height:32px;font-size:12px;color:var(--muted);background:transparent;border:1px dashed var(--line)}body[data-workspace=animation]:not(.sxFind) .sxMore{display:block}.sxMore:hover{color:var(--text);border-color:#6e629c}
.sxOld{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
/* thông báo ngay trong tầm mắt */
#sxToast{position:absolute;left:50%;bottom:14px;transform:translate(-50%,8px);z-index:8;display:flex;align-items:center;gap:10px;max-width:min(620px,calc(100% - 130px));background:#151124f2;border:1px solid #483f6b;border-radius:9px;padding:7px 8px 7px 14px;color:#efecfa;font:13px/1.35 system-ui;box-shadow:0 6px 22px #0008;opacity:0;pointer-events:none;transition:opacity .16s,transform .16s}#sxToast.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}#sxToast.warn{border-color:#d9a441}
#sxToast button{flex:none;height:26px;padding:0 11px;font-size:12px;border-radius:6px;background:#3d2f7b;border-color:#6553af;color:#fff;width:auto}#sxToast.plain button{display:none}#sxToast.plain{padding-right:14px}#view:has(#pwTip:not([hidden])) #sxToast{bottom:60px}
@media (prefers-reduced-motion:reduce){#sxToast{transition:none}}`;
  document.head.append(s);
}

// ---------- thanh trên khung 3D ----------
function toolbar() {
  const tools = $('toolSeg'), trail = $('mtBtn'); if (!tools || !trail || $('sxMove')) return;
  const btn = (id, ic, text, title, fn) => { const b = make('button', { type: 'button', id, title }); b.innerHTML = icon(ic) + `<span>${text}</span>`; b.setAttribute('aria-label', text); b.onclick = () => { b.blur(); fn(); }; return b; };
  // chưa chọn ai: cảnh một nhân vật thì chọn luôn; nhiều nhân vật thì nhớ việc đang định làm, chọn xong là làm tiếp
  let wait = null; const pick = (what, run) => { const e = E(), c = e?.project?.characters || []; if (!e?.selected?.actor && c.length === 1) e.pickJoint(c[0].id, '$root'); if (e?.selected?.actor || !c.length) { wait = null; run(); return; } wait = { run, until: performance.now() + 15000 }; $('status').textContent = `Bấm vào nhân vật muốn ${what}`; };
  window.addEventListener('keydown', ev => { if (ev.key === 'Escape') wait = null; }, true);
  const seg = make('div', { className: 'seg', id: 'sxMove' }); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Đường đi và hướng nhìn');
  const t = btn('sxTrail', 'trail', 'Đường chuyển động', 'Hiện đường đi của đầu, hông, tay, chân rồi kéo thẳng trên đường để sửa (T)', () => { if ($('trail').checked) trail.click(); else pick('xem đường chuyển động', () => trail.click()); });
  const d = btn('sxDraw', 'path', 'Vẽ lối đi', 'Vẽ đường trên sàn, nhân vật đi hoặc chạy theo đường đó', () => pick('vẽ lối đi', () => globalThis.__amsPathUI?.start('draw')));
  const l = btn('sxLook', 'eye', 'Hướng nhìn', 'Đang ở giây nào thì chọn chỗ nhân vật nhìn ở giây đó', () => pick('đặt hướng nhìn', () => globalThis.__amsPathUI?.start('look')));
  const h = btn('sxHold', 'hold', 'Giữ dáng', 'Vẫy tay, chống hông, gật đầu… ngay trong lúc đi. Vừa kéo tay xong thì bấm để giữ đúng dáng đó', () => pick('giữ dáng', () => globalThis.__amsHolds?.quick()));
  seg.append(t, d, l, h); trail.style.display = 'none'; tools.after(seg);
  const sync = () => { if (wait) { if (performance.now() > wait.until || ws() !== 'animation') wait = null; else if (E()?.selected?.actor) { const w = wait; wait = null; setTimeout(w.run, 60); } } const on = $('trail')?.checked, m = globalThis.__amsPathUI?.mode; t.classList.toggle('on', !!on); d.classList.toggle('on', m === 'draw'); l.classList.toggle('on', m === 'look'); l.classList.toggle('sxDim', !globalThis.__amsPathUI?.ready); h.classList.toggle('on', !!globalThis.__amsHolds?.current); seg.hidden = ws() !== 'animation'; };
  sync(); setInterval(sync, 200); new ResizeObserver(() => { const w = $('view').clientWidth; document.body.classList.toggle('sxNarrow', w < 980); document.body.classList.toggle('sxWide', w >= 1250); document.body.classList.toggle('sxRoom', w >= 1060); document.body.classList.toggle('sxMid', w < 985); }).observe($('view'));
}

// ---------- timeline ----------
function timeline() {
  const keys = $('wfKeys'), row = document.querySelector('.scopeControls'), dur = row?.querySelector(':scope>.rc16dur'), root = document.querySelector('.timeline'); if (!keys || !row || !dur || $('sxLen')) return;
  const box = make('span', { id: 'sxLen', className: 'tidyMenu' }), b = make('button', { type: 'button', id: 'sxLenBtn', title: 'Đổi độ dài cả cảnh' }), pop = make('div', { id: 'sxLenPop', className: 'tidyPop', hidden: true }, [dur]); box.append(b); document.body.append(pop); // để ngoài timeline: khung 3D nằm trên timeline nên bảng con bên trong bị đè
  const place = () => { const r = b.getBoundingClientRect(); pop.style.right = Math.max(8, innerWidth - r.right) + 'px'; pop.style.bottom = innerHeight - r.top + 6 + 'px'; };
  b.onclick = ev => { ev.stopPropagation(); b.blur(); pop.hidden = !pop.hidden; if (!pop.hidden) { place(); $('quickDuration')?.focus(); } }; document.addEventListener('pointerdown', ev => { if (!pop.hidden && !box.contains(ev.target) && !pop.contains(ev.target)) pop.hidden = true; }, true); pop.addEventListener('keydown', ev => { if (ev.key === 'Escape') pop.hidden = true; });
  keys.append($('actorQuick'), $('scopeInfo'), box, $('scopeToggle')); root.classList.add('sxTwo');
  const lab = (id, t) => { const n = $(id); if (n && n.textContent !== t) n.textContent = t; };
  const sync = () => { const s = E()?.duration; if (s) lab('sxLenBtn', `${document.body.classList.contains('sxNarrow') ? '' : 'Cảnh dài '}${+s.toFixed(2)}s ▾`); const tight = document.body.classList.contains('sxNarrow'); lab('framePrev', '‹'); lab('frameNext', '›'); if (ws() === 'animation') lab('scopeToggle', document.body.classList.contains('sxLane') && !$('scopeLanes').hidden ? 'Ẩn track' : 'Hiện track'); if (ws() === 'animation') lab('stepMotion', 'Keyframe'); else lab('stepMotion', 'Keyframe nhân vật & vật thể'); };
  // hàng riêng của phần đang chọn trùng với thanh keyframe (key của nhân vật khác đã mờ sẵn): ẩn cho gọn, cần thì bấm Hiện track. Camera Studio giữ như cũ.
  const tog = $('scopeToggle'), old = tog.onclick, setLane = on => { document.body.classList.toggle('sxLane', on); localStorage.setItem('ams-lane', on ? '1' : '0'); if (on && $('scopeLanes').hidden) old.call(tog); }; document.body.classList.toggle('sxLane', localStorage.getItem('ams-lane') === '1');
  tog.title = 'Hàng keyframe riêng của nhân vật hoặc khớp đang chọn'; tog.onclick = ev => { if (ws() !== 'animation') return old.call(tog, ev); setLane(!document.body.classList.contains('sxLane')); E().redrawLanes?.(); window.dispatchEvent(new Event('resize')); sync(); };
  lab('rc5OpenTimeline', 'Timeline chi tiết'); sync(); setInterval(sync, 300);
  for (const g of document.querySelectorAll('.raillegend>.keybtn')) if (g.textContent.trim() === 'Graph Editor') { g.textContent = 'Đồ thị'; g.title = 'Graph Editor: chỉnh đường cong của từng khớp'; }
}

// ---------- bảng phải ----------
// [mẫu tên gốc, tên mới (null = giữ), nâng cao?, thứ tự]
const GROUPS = [
  [/^Chuyển động$/, 'Đi, chạy & động tác có sẵn', 0, 1], [/^Smart Motion/, 'Làm mượt, lật cả đoạn', 0, 2, 'shut'], [/^Góc nhìn nhanh/, null, 1], [/^Graph Editor/, 'Đồ thị đường cong', 1], [/^Animation Layers/, 'Trộn nhiều lớp chuyển động', 1], [/^Tìm và nối/, null, 1],
  [/^Multi-person Motion Capture/, 'Nhập mocap nhiều người', 1], [/^Motion Polish/, 'Pha trộn, chống va chạm', 1], [/^Kiểm tra chuyển động/, 'Kiểm tra lỗi chuyển động', 0, 3],
  [/^Active Ragdoll/, 'Trúng đòn, ngã (ragdoll)', 0, 3], [/^Combat/, 'Vùng trúng đòn & quỹ đạo', 1], [/^Khoảng thời gian & cân bằng/, null, 1], [/^Khoá động/, null, 1], [/^Auto Walk/, 'Đi theo toạ độ gõ tay', 1], [/^Timeline · /, 'Đổi độ dài cảnh', 1], [/^Motion Capture/, 'Lấy chuyển động từ video (thử nghiệm)', 1],
  [/^Hỗ trợ animation/, 'Bóng mờ trước và sau', 0, 3], [/^Thời gian$/, null, 1], [/^Đối tượng trong cảnh/, null, 1], [/^Dựng cảnh/, 'Cầu thang, bục & tìm đường', 1], [/^Video tham chiếu/, null, 0, 4, 'shut'], [/^Danh sách đối tượng/, null, 0, 1], [/^Đạo cụ/, null, 0, 2],
];
function panel() {
  const body = document.querySelector('.tabbody'); if (!body || body.dataset.sx) return; body.dataset.sx = '1';
  for (const d of body.querySelectorAll(':scope>.tab>details.rc2Group')) {
    const sum = d.querySelector(':scope>summary'), old = sum?.textContent.trim(), g = GROUPS.find(x => x[0].test(old || '')); if (!g) continue;
    if (g[1]) { sum.textContent = g[1]; sum.append(make('span', { className: 'sxOld', textContent: ' ' + old })); sum.title = old; } // tên cũ vẫn tìm được ở ô tìm kiếm
    if (g[2]) { d.classList.add('sxAdv'); d.open = false; d.addEventListener('toggle', () => { if (d.open) d.closest('.tab')?.classList.add('sxAll'), more(); }); } else if (g[3]) d.style.order = g[3]; if (g[4]) d.open = false;
  }
  const main = $('motionSel')?.closest('details'); if (main) main.open = true;
  for (const tab of body.querySelectorAll(':scope>.tab')) { const b = make('button', { type: 'button', className: 'sxMore' }); b.onclick = () => { b.blur(); tab.classList.toggle('sxAll'); more(); }; tab.append(b); }
  const more = () => { for (const b of body.querySelectorAll('.sxMore')) { const tab = b.parentElement, lite = document.body.classList.contains('ltLite'), n = [...tab.querySelectorAll(':scope>details')].filter(d => (d.classList.contains('sxAdv') && ws() === 'animation' || lite && d.classList.contains('ltAdv')) && !d.matches('.rc8Off,.lkTwin')).length; b.hidden = !n; b.style.display = n ? '' : 'none'; b.textContent = tab.classList.contains('sxAll') ? '▴ Ẩn công cụ nâng cao' : `▾ Công cụ nâng cao (${n})`; } };
  globalThis.__amsMore = more; more(); new MutationObserver(() => setTimeout(more, 60)).observe(document.body, { attributes: true, attributeFilter: ['data-workspace'] });
}

// ---------- thông báo ----------
/** Câu nào đáng hiện lớn: việc vừa làm (có thể hoàn tác) hoặc lời nhắc. Câu chỉ báo trạng thái thì để ở thanh trên. */
export function toastKind(text) { const t = (text || '').trim(); if (!t || /^Chế độ:|^Đã (hoàn tác|làm lại)$/.test(t)) return null; if (/Ctrl\+Z|hoàn tác/i.test(t) || /^＋ /.test(t) || /^Đã (xoá|dời|thêm|nắn|đổi|sao chép|gộp|co giãn|dán|bỏ)/.test(t)) return 'undo'; return /^(Bấm|Chọn|Kéo|Không|Chưa|Đoạn này|Dừng|Lối đi|Chỗ đó|Key đang|Ghi key|Cần|Lỗi|Đích|Thời|Tay |Hai |Tua tới|Trong )/.test(t) || /không hợp lệ|không thể|chưa có/i.test(t) ? 'warn' : null; }
const short = t => t.replace(/\s*·\s*(Ctrl\+Z (để )?hoàn tác|Có thể hoàn tác)\s*/gi, '').replace(/\s*\((Ctrl\+Z (để )?hoàn tác)\)\s*/gi, '').replace(/\s*·\s*Ctrl\+Z.*$/i, '').trim();
function toast() {
  const st = $('status'), view = $('view'); if (!st || !view || $('sxToast')) return; const box = make('div', { id: 'sxToast', className: 'plain' }), msg = make('span'), undo = make('button', { type: 'button', textContent: 'Hoàn tác' }); box.setAttribute('role', 'status'); box.append(msg, undo); view.append(box);
  let timer = 0, down = false, late = null; const hide = () => { clearTimeout(timer); box.classList.remove('on'); };
  const show = text => { const k = ws() === 'animation' || ws() === 'film' ? toastKind(text) : null; if (!k) return; if (down) { late = text; return; } msg.textContent = short(text); box.className = 'on ' + (k === 'undo' ? '' : 'plain warn'); clearTimeout(timer); timer = setTimeout(hide, k === 'undo' ? 3200 : 4200); };
  window.addEventListener('pointerdown', ev => { if (!box.contains(ev.target)) { down = true; late = null; hide(); } }, true); for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, () => { down = false; setTimeout(() => { if (late && late === st.textContent) show(late); late = null; }, 30); }, true);
  box.addEventListener('pointerdown', ev => ev.stopPropagation()); undo.onclick = () => { hide(); $('undo')?.click(); };
  new MutationObserver(() => show(st.textContent)).observe(st, { childList: true, characterData: true, subtree: true });
}

if (typeof document !== 'undefined' && E()) { css(); toolbar(); timeline(); panel(); toast(); }
