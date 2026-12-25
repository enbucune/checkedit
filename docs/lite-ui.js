// RC21.146 · Hai mức giao diện: Gọn (mặc định) và Đầy đủ. Nạp sau cùng.
// Gọn: màn hình chỉ có thứ đang cần cho việc đang làm. Chọn nhân vật mới hiện nút của nhân vật, chọn khớp mới hiện nút của khớp; phần chuyên sâu nằm sau "Công cụ nâng cao".
// Đầy đủ: như trước. Không nút nào bị bỏ: đổi mức, mở "Công cụ nâng cao" hoặc gõ ở ô Tìm công cụ là thấy.
const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, ws = () => document.body.dataset.workspace;
const make = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
// nhóm ở bảng phải chỉ cần khi làm kỹ (tên hiển thị trên đầu nhóm)
const DEEP = [/^Làm mượt/, /^Kiểm tra/, /^Bóng mờ/, /^Video tham chiếu/, /^Hiển thị/, /^Đoạn giữa/, /^Camera đang xem/, /^Gửi cho AI/, /^Video điều khiển/, /^Gói cho Google/, /^Phần mềm 3D/, /^Thông tin/];
let lite = true; const homes = new Map();

function css() {
  const s = document.createElement('style'); s.id = 'ltCss';
  s.textContent = `#ltMode{display:inline-flex;flex:none;height:28px;padding:2px;box-sizing:border-box;gap:0;border:1px solid var(--line);border-radius:8px;background:#0003}#ltMode button{height:22px!important;padding:0 9px!important;border:0!important;border-radius:6px!important;background:transparent!important;color:var(--muted)!important;font-size:12px;font-weight:600}#ltMode button:hover{color:var(--text)!important}#ltMode button.on{background:#3a3163!important;color:#fff!important}body[data-workspace=character] #ltMode{display:none}
body.ltLite[data-workspace=animation] :is(#beatLoop,label:has(>#loopSel),#tmPlay){display:none!important}body.ltLite.lkRange .timeline .raillegend{display:none}
#ltRange{display:none}body.ltLite.lkRange #ltRange{display:grid;gap:3px;margin-bottom:4px;padding-bottom:6px;border-bottom:1px solid var(--line)}#ltRange #selInfo{padding:6px 10px 3px;font-size:12.5px;line-height:1.35;color:#ffe08a}#ltRange #selInfo small{display:none}#ltRange>button{width:100%;height:32px;justify-content:flex-start;text-align:left;padding:0 10px;border:0;background:transparent;color:var(--text);font-weight:400;font-size:13px;display:flex;align-items:center;margin:0}#ltRange>button[hidden]{display:none}#ltRange>button:hover:not(:disabled){background:#3a3163}#ltRange>button:disabled{opacity:.4}#ltRange .lkRow input{width:64px}#ltRange .lkRow button{height:26px;padding:0 9px;font-size:12.5px}body.ltLite.lkRange #lkTools{border-color:#ffd23f80;color:#ffe9a8}body.tmTiny .tmBar{gap:4px}body.tmTiny #tmKinds{gap:2px}body.ltLite:not(.ltActor) #sxMove,body.ltLite #sxHold,body.ltLite #sxLook.sxDim,body.ltLite:not(.ltThing) #toolSeg [data-tool=scale],body.ltLite:not(.ltHand) #amsQuick .ltHandMenu,body.ltLite:not(.lkRange) #mergeSmooth{display:none!important}
body.ltLite:not(.sxFind) .tabs button.ltDeep:not(.on){display:none}body.ltLite .tabs{grid-template-columns:none!important;grid-auto-flow:column;grid-auto-columns:1fr}body.ltLite:not(.sxFind) .tab:not(.sxAll)>details.ltAdv{display:none}body.ltLite[data-workspace=film]:not(.sxFind) .sxMore{display:block}body.ltLite[data-workspace=film] .tabbody>.tab.on{display:flex;flex-direction:column}body.ltLite[data-workspace=film] .tabbody>.tab.on>*{flex:none}
#ltStart{display:none;gap:6px;padding:4px 2px 10px}body.ltLite[data-workspace=animation]:not(.ltAny,.sxFind) #ltStart{display:grid}body.ltLite[data-workspace=animation]:not(.ltAny,.sxFind) .tab:not(.sxAll)>details.ltJoint{display:none}body.ltLite[data-workspace=animation]:not(.ltAny,.sxFind) .tab[data-tab=edit]>.sxMore{display:none!important}#ltStart p{margin:4px 2px 6px;font-size:13px;line-height:1.5;color:var(--muted)}#ltStart button{display:grid;gap:3px;width:100%;height:auto;padding:10px 12px;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:10px;font-weight:600;font-size:13px}#ltStart button small{font-weight:400;font-size:12px;line-height:1.35;color:var(--muted);white-space:normal}#ltStart button:hover{border-color:#8f77e4}
.wfPop .wfMore{display:none!important}body.ltLite .wfPop:not(.all) .wfMore{display:flex!important;color:var(--muted)!important}body.ltLite .wfPop:not(.all) .wfMore~button{display:none!important}.wfPop.all .wfMore{display:none!important}
.lkPop .toggle{min-height:32px;padding:0 10px;display:flex;align-items:center;gap:8px;font-size:13px}.lkPop #speed{width:92px;height:28px;margin-left:auto}@media(max-width:1180px){#ltMode button:not(.on){padding:0 6px!important}}`;
  document.head.append(s);
}
/** Gửi một nút sang chỗ khác khi ở mức Gọn, trả về đúng chỗ cũ khi sang Đầy đủ. */
function lend(nodes, to, wrap) { const list = [nodes].flat().filter(Boolean); if (!list.length || !to) return; const box = wrap ? make('div', { className: 'lkRow lkStay' }, [wrap]) : null; for (const n of list) { const mark = document.createComment('lt'); n.before(mark); homes.set(n, { mark, to, box }); } }
function place() { for (const [n, h] of homes) { if (lite) { if (h.box) { h.box.append(n); h.to.append(h.box); } else h.to.append(n); } else { h.mark.after(n); h.box?.remove(); } } }

function start() {
  const tab = document.querySelector('.tabbody>.tab[data-tab="edit"]'); if (!tab || $('ltStart')) return; const go = t => document.querySelector(`.tabs button[data-tab="${t}"]`)?.click(), open = id => { const d = $(id)?.closest('details'); if (d) d.open = true; };
  const act = (t, sub, fn) => { const b = make('button', { type: 'button' }, [t, make('small', { textContent: sub })]); b.onclick = () => { b.blur(); fn(); }; return b; };
  tab.prepend(make('div', { id: 'ltStart' }, [make('p', { textContent: 'Bấm vào nhân vật, hoặc chọn tên ở trên, để tạo dáng.' }), act('Cho nhân vật đi, chạy, đánh', 'Chọn động tác có sẵn hoặc vẽ lối đi trên sàn', () => { go('motionlab'); open('motionSel'); }), act('Dựng cảnh, đổi phông nền', 'Ảnh, video, màu trơn, phông xanh, ánh sáng, vật thể', () => { go('scene'); open('bdCard'); }), act('Xuất video', 'MP4, phông xanh để ghép, hoặc nền trong suốt', () => globalThis.__amsBackdropUI?.openExport())]));
}
function mark() {
  for (const d of document.querySelectorAll('.tabbody>.tab>details.rc2Group')) { const t = d.querySelector(':scope>summary')?.textContent.trim() || ''; if (t === 'Khớp') d.classList.add('ltJoint'); if (d.querySelector('#segCard')) d.classList.add('ltSeg'); if (!DEEP.some(r => r.test(t))) continue; d.classList.add('ltAdv'); d.addEventListener('toggle', () => { if (d.open && lite && d.offsetParent) { d.closest('.tab')?.classList.add('sxAll'); globalThis.__amsMore?.(); } }); }
  for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('ltDeep', /^(production|library)$/.test(b.dataset.tab));
  const hand = [...document.querySelectorAll('#amsQuick .quickMenu')].find(m => /Bàn tay/.test(m.textContent)); hand?.classList.add('ltHandMenu');
}
function set(on, keep = true) {
  lite = on; document.body.classList.toggle('ltLite', on); place(); for (const b of $('ltMode').children) { const v = (b.dataset.v === '1') === on; b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); }
  if ($('tlSel')) $('tlSel').textContent = on ? 'Phóng timeline vừa vùng chọn' : 'Vừa vùng chọn'; if (on) { for (const t of document.querySelectorAll('.tab.sxAll')) t.classList.remove('sxAll'); const cur = document.querySelector('.tabs button.on'); if (cur?.classList.contains('ltDeep')) document.querySelector('.tabs button[data-tab="edit"]')?.click(); }
  // hộp toạ độ IK che chân nhân vật: lần đầu ở mức Gọn thì thu lại, sau đó theo ý người dùng
  if (on && !localStorage.getItem('ams-lite-ik') && $('ikXyzFold') && !$('ikXyzBody')?.hidden) { $('ikXyzFold').click(); try { localStorage.setItem('ams-lite-ik', '1'); } catch { /* trình duyệt chặn lưu */ } }
  if (keep) try { localStorage.setItem('ams-lite', on ? '1' : '0'); } catch { /* trình duyệt chặn lưu */ } globalThis.__amsMore?.(); sync(); dispatchEvent(new Event('resize'));
}
function sync() { const b = $('lkLoop'), t = !lite ? 'Lặp ▾' : ws() === 'animation' ? 'Tốc độ ▾' : 'Tốc độ, lặp ▾'; if (b && b.textContent !== t) b.textContent = t; const s = E()?.selected, c = document.body.classList, actor = !!s?.actor && !String(s.actor).startsWith('@'); c.toggle('ltAny', !!s); c.toggle('ltActor', actor); c.toggle('ltThing', s?.kind === 'object' || s?.kind === 'propBone' || s?.kind === 'actor'); c.toggle('ltHand', s?.kind === 'joint' && /wrist|finger/.test(s.name || '')); }
function build() {
  const right = $('wfExport')?.closest('.grp'); if (!right || $('ltMode')) return false; const box = make('div', { id: 'ltMode' }); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Mức giao diện');
  for (const [v, t, tip] of [['1', 'Gọn', 'Chỉ hiện thứ đang cần'], ['0', 'Đầy đủ', 'Hiện mọi công cụ chuyên sâu']]) { const b = make('button', { type: 'button', textContent: t, title: tip }); b.dataset.v = v; b.onclick = () => { b.blur(); set(v === '1'); }; box.append(b); } right.prepend(box);
  const loop = $('lkLoopPop'), tools = $('lkToolsPop'); lend($('speed'), loop, 'Tốc độ xem'); for (const n of [$('footPlantLabel'), $('copyPose'), $('pastePose')]) lend(n, tools);
  // RC21.149 · việc làm với các key đang tô vàng: nằm đầu bảng Công cụ, khỏi mọc thêm một hàng nút đẩy khung hình lên mỗi lần chọn vùng. "Xoá vùng" đã có ở nút Xoá N key ▾
  if (tools && $('selInfo')) { const box = make('div', { id: 'ltRange' }); tools.prepend(box); lend($('selInfo'), box); lend([$('scaleFactor'), $('scaleRange')], box, 'Co giãn thời gian ×'); for (const n of [$('saveClip'), $('tlSel')]) lend(n, box); }
  mark(); start(); return true;
}

if (typeof document !== 'undefined' && E()) { css(); if (build()) { let v = '1'; try { v = localStorage.getItem('ams-lite') || '1'; } catch { /* trình duyệt chặn lưu */ } set(v !== '0', false); setInterval(sync, 150); addEventListener('click', ev => { if (ev.detail) ev.target.closest?.('#rc8Nav button,.tabs button')?.blur(); }); /* bấm bằng chuột xong thì thôi giữ viền chọn, không thì bấm U hay Space là nút đó tự viền sáng */ const before = E().onSelect; E().onSelect = x => { before?.(x); sync(); }; globalThis.__amsLite = { set, get on() { return lite; } }; } }
