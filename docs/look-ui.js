// RC21.145 · Dọn giao diện: một hàng tiêu đề, timeline hai hàng nút, mỗi việc chỉ còn MỘT chỗ bấm, một tông tím. Nạp sau cùng.
// Chỉ dời chỗ, gom vào menu và ẩn bản trùng; mọi nút giữ nguyên id và sự kiện, không bỏ chức năng nào.
const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, ws = () => document.body.dataset.workspace;
const make = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };

function css() {
  const s = document.createElement('style'); s.id = 'lookCss';
  s.textContent = `
:root{--r:8px;--soft:#c9b9ff;--card:#1d1a30}
button,select,input,label.button{border-radius:7px}button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--soft);outline-offset:1px}
button.primary,#play{background:linear-gradient(#6b52c4,#583fae)!important;border-color:#8f77e4!important;color:#fff!important}button.primary:hover:not(:disabled),#play:hover{background:linear-gradient(#7a61d6,#6449c0)!important}
/* một hàng tiêu đề */
.topbar{height:46px!important;min-height:46px!important;flex-wrap:nowrap!important;gap:8px!important;padding:0 10px!important}.topbar .brand{flex:none;font-size:13.5px;line-height:1.15}.topbar .brand small{display:block;margin:1px 0 0;opacity:.6}.topbar>.sep{display:none}.topbar #status{flex:1 1 60px;min-width:0;margin:0;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.topbar #rc8Nav{display:flex;flex:none;gap:0!important;height:32px;padding:2px!important;margin:0;border:1px solid var(--line)!important;box-sizing:border-box;border-radius:9px;background:#0003}.topbar #rc8Nav>*{margin:0!important}.topbar #rc8Nav::before,.topbar #rc8Nav::after{display:none!important}.topbar #rc8Nav>button{height:26px!important;min-width:0;padding:0 13px;border:0;border-radius:7px;background:transparent;color:var(--muted);font-weight:600;font-size:12.5px}.topbar #rc8Nav>button:hover{color:var(--text)}.topbar #rc8Nav>button.on,.topbar #rc8Nav>button[aria-pressed=true],.topbar #rc8Nav>button.active{background:#5b46a8;color:#fff}
.topbar .grp{gap:4px}.topbar button.icon{background:transparent;border-color:transparent}.topbar button.icon:hover:not(:disabled){background:var(--panel3)}.topbar button.lkMenu,.topbar .wfMenu>button,#driveBtn{background:transparent;border-color:transparent;color:#d9d3ec}.topbar button.lkMenu:hover,.topbar button.lkMenu.open,.topbar .wfMenu>button:hover,#driveBtn:hover{background:var(--panel3);border-color:var(--line2)}
.lkPop{position:fixed;z-index:90;min-width:190px;max-width:320px;padding:6px;display:grid;gap:3px;background:var(--card);border:1px solid #57498a;border-radius:10px;box-shadow:0 12px 34px #000b}.lkPop[hidden]{display:none}.lkPop>:is(button,label.button){width:100%!important;height:32px!important;justify-content:flex-start!important;text-align:left!important;padding:0 10px!important;border:0!important;background:transparent!important;color:var(--text)!important;font-weight:400!important;font-size:13px!important;display:flex;align-items:center;margin:0!important;box-shadow:none!important}.lkPop>:is(button,label.button):hover:not(:disabled){background:#3a3163!important}.lkPop>button:disabled{opacity:.4}
.lkPop>[hidden]{display:none!important}.lkPop .lkRow{display:flex;align-items:center;gap:8px;min-height:32px;padding:0 10px;font-size:13px;color:var(--text)}.lkPop .lkRow input[type=number]{width:76px;height:26px;margin-left:auto}.lkPop .lkCap{padding:7px 10px 2px;font-size:11px;color:var(--muted)}
/* timeline: hàng phát và hàng key; công cụ vùng chọn chỉ hiện khi đã chọn vùng */
.transport .keynav small{display:none}.transport .fstep{min-width:30px;padding:0 8px!important;font-size:15px!important}.transport #tlZoom{height:28px}.transport #tlZoom input{width:88px}.transport #loopSel{width:auto}.timeline .raillegend{display:none}body.lkRange .timeline .raillegend{display:flex}.raillegend>:is(#stepMotion,#stepCam,.arrow){display:none!important}#wfKeys .lkGap{flex:1}
#actorQuick,body[data-workspace=film] #sxLen{display:none!important}#propLib button{height:auto!important;min-height:44px;line-height:1.25;padding-top:5px!important;padding-bottom:5px!important}.tidyPop .lkCap{margin-top:6px;border-top:1px solid var(--line)}#wfSaveBtn,#wfSaveBtn+.wfCaret{background:linear-gradient(#a8303f,#8d2533)!important;border-color:#d4596a!important;color:#fff!important}body[data-workspace=animation]:not(.sxLane) #prodContactRail{display:none}.wfKeys #scopeInfo{display:none!important}.lkBtn{height:28px;padding:0 11px;font-size:12.5px}.lkBtn.open{background:var(--panel3);border-color:var(--line2)}
/* bảng phải */
.selhead{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;min-height:44px;padding:7px 12px!important}.selhead .cap,.selhead #selection{position:absolute!important;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.selhead .selrow{margin-left:auto;gap:0}.selhead #editBar{flex-basis:100%;margin:0}
#lkWho{display:flex;gap:5px;flex-wrap:wrap}#lkWho button{height:28px;min-width:34px;padding:0 11px;border-radius:999px;font-size:12.5px;font-weight:600;background:transparent;border:1px solid var(--line2);color:var(--muted)}#lkWho button:hover{color:var(--text);border-color:#8f77e4}#lkWho button.on{background:#5b46a8;border-color:#a58bf0;color:#fff}#lkWho select{height:28px}#lkSel{min-width:0;font-size:13px;color:var(--sel);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tabs{padding:4px 8px 0!important;gap:2px!important;border-bottom:1px solid var(--line)}.tabs button{height:32px!important;border:0!important;border-radius:7px 7px 0 0!important;border-bottom:2px solid transparent!important;background:transparent!important;color:var(--muted)!important;font-size:12.5px}.tabs button:hover{color:var(--text)!important}.tabs button.on{color:#fff!important;border-bottom-color:#a58bf0!important;background:#a58bf01c!important}
.panel>.rc16Drawer{order:9;border-top:1px solid var(--line);border-bottom:0;max-height:60%;overflow:auto;flex:none}.panel>.rc16Drawer>summary{height:30px;font-size:12px}.panel{display:flex;flex-direction:column}.panel>.tabbody{flex:1;min-height:0;padding-top:9px!important}#gtInfo:empty{display:none}
.tabbody>.tab>details.rc2Group{margin:0 0 8px!important;border:1px solid var(--line)!important;border-radius:10px!important;background:var(--card)!important;overflow:hidden}.tabbody>.tab>details.rc2Group>summary{height:36px;padding:0 12px!important;font-size:13px;font-weight:600;background:transparent!important;border:0!important;display:flex;align-items:center;gap:8px;list-style:none;color:var(--text)}.tabbody>.tab>details.rc2Group>summary::-webkit-details-marker{display:none}.tabbody>.tab>details.rc2Group>summary::before{content:'';width:7px;height:7px;border-right:1.6px solid var(--muted);border-bottom:1.6px solid var(--muted);transform:rotate(-45deg);transition:transform .12s;flex:none}.tabbody>.tab>details.rc2Group[open]>summary::before{transform:rotate(45deg) translate(-1px,-1px)}.tabbody>.tab>details.rc2Group>summary:hover{background:#a58bf012!important}
.tabbody>.tab>details.rc2Group[open]>.card{border:0!important;background:transparent!important;padding:2px 12px 12px!important;margin:0!important}.stack.hdTune,.stack.gtTune{padding:0}#hdBox,#clBox,#gtBox{background:#0002!important;border-color:var(--line)!important}#hdBox{border-color:#7d66c9!important;background:#221d3d!important}
/* thanh X / Y / Z: mỗi trục một dòng, đủ chỗ cho số */
.slrow{margin-bottom:2px;display:grid!important;grid-template-columns:22px minmax(0,1fr) 70px!important;align-items:center;gap:8px}.slrow.wide{grid-template-columns:44px minmax(0,1fr) 70px!important}.slrow .lim{display:none!important}.slrow input[type=number]{width:70px!important;padding:0 6px!important;-moz-appearance:textfield}.slrow input[type=number]::-webkit-inner-spin-button{display:none}
.tidyPop button.on,.tidyPop button.on:hover{background:#a58bf02e!important;border-color:transparent!important;color:#e6dcff!important}body[data-workspace=animation] .tidyPop .seg:has(>#pinSelBtn){display:none!important}
.hint{line-height:1.45}.tabbody .card details{border-radius:7px}
#gtRows{gap:5px}.gtRow{grid-template-columns:96px minmax(0,1fr) 72px!important;gap:8px!important;min-height:30px;line-height:1.25}.gtRow input[type=range]{grid-column:2!important;grid-row:1}.gtRow>span:last-of-type{grid-column:3;grid-row:1}.gtRow input[type=number]{width:54px!important;min-height:26px}
/* chỗ trùng: giữ một bản */
#pwBtns,#clHold,#tidyHintBtn,body[data-workspace=animation] label:has(>#trail){display:none!important}body:not(.lkJoint) #amsQuick{display:none}#amsQuick .tidyEmpty{display:none}
#pwBox:not(:has(#pwPath:not([hidden]),.pwL,#pwFix,.pwO)){display:none}
/* Character Studio */
#characterStudio #libList button{display:flex;align-items:center;height:34px;padding:0 12px!important;line-height:1.2;margin-bottom:5px}#characterStudio .charCenter{display:flex;flex-direction:column}#characterStudio #libStage{flex:1;min-height:320px;display:flex;flex-direction:column}#characterStudio #libView{flex:1;min-height:0}
@media(max-width:1240px){.topbar .brand{display:none}}@media(max-width:1120px){.topbar #status{display:none}.topbar{gap:5px!important}}`;
  document.head.append(s);
}

// ---------- menu thả: đặt thẳng vào body, vì khung 3D nằm trên timeline nên bảng con bên trong bị đè ----------
const pops = new Set();
function menu(id, label, title, cls = 'lkBtn') {
  const btn = make('button', { type: 'button', id, className: cls, textContent: label + ' ▾', title }), pop = make('div', { className: 'lkPop', hidden: true, id: id + 'Pop' }); btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
  const set = open => { if (open) for (const o of pops) if (o !== set) o(false); pop.hidden = !open; btn.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); if (!open) return; const r = btn.getBoundingClientRect(), h = pop.offsetHeight, w = pop.offsetWidth; pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; pop.style.top = (r.bottom + h + 12 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px'; };
  btn.onclick = ev => { ev.stopPropagation(); btn.blur(); set(pop.hidden); }; pop.addEventListener('click', ev => { if (ev.target.closest('button,label.button') && !ev.target.closest('.lkStay')) setTimeout(() => set(false), 0); }); pops.add(set); document.body.append(pop);
  document.addEventListener('pointerdown', ev => { if (!pop.hidden && !pop.contains(ev.target) && !btn.contains(ev.target)) set(false); }, true); document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !pop.hidden) { ev.stopPropagation(); set(false); btn.focus(); } }, true); return { btn, pop, set };
}
const cap = t => make('div', { className: 'lkCap', textContent: t }), row = (...k) => make('div', { className: 'lkRow' }, k);

function header() {
  const bar = document.querySelector('header.topbar'), nav = $('rc8Nav'), brand = bar?.querySelector('.brand'); if (!bar || !nav || !brand) return;
  brand.after(nav); const short = { character: 'Character', animation: 'Animation', film: 'Camera' }; for (const b of nav.querySelectorAll('[data-workspace]')) { b.title = b.textContent.replace(/^\d+ · /, ''); b.textContent = short[b.dataset.workspace] || b.textContent; }
  const st = $('status'), quiet = () => { st.style.visibility = /^Chế độ:/.test(st.textContent) ? 'hidden' : ''; }; quiet(); new MutationObserver(quiet).observe(st, { childList: true, characterData: true, subtree: true }); // thanh công cụ đã sáng đúng chế độ rồi
  const file = menu('lkFile', 'Tệp', 'Project mới, mở, tải về, bảng JSON', 'lkMenu'), first = $('newProject')?.closest('.grp'); if (first) { for (const n of [$('newProject'), bar.querySelector('label[for="upload"]'), $('download'), $('jsonBtn')]) if (n) file.pop.append(n); first.prepend(file.btn); }
  // RC21.146 · bối cảnh, ánh sáng, ống kính nằm chung ở thẻ Dựng cảnh (backdrop-ui.js), không còn menu riêng trên đầu
}
function timeline() {
  const t = document.querySelector('.timeline .transport'), keys = $('wfKeys'), spacer = t?.querySelector(':scope>.spacer'); if (!t || !keys || !spacer) return;
  const loop = menu('lkLoop', 'Lặp', 'Phát lặp một vùng hoặc nhịp đang đứng'), tools = menu('lkTools', 'Công cụ', 'Ghi chú, timeline chi tiết, đồ thị, hàng track'), region = $('loopSel')?.closest('label'), graph = [...document.querySelectorAll('.raillegend>.keybtn')].find(b => b !== $('rc5OpenTimeline') && /Đồ thị|Graph/.test(b.textContent));
  if (region) { region.classList.add('lkRow', 'lkStay'); loop.pop.append(region); } if ($('beatLoop')) loop.pop.append($('beatLoop')); $('speed')?.after(loop.btn);
  if ($('tlZoom')) spacer.after($('tlZoom')); const end = $('tlZoom') || spacer; if ($('sxLen')) end.after($('sxLen'));
  keys.append(make('span', { className: 'lkGap' }), ...[$('copyPose'), $('pastePose')].filter(Boolean), tools.btn);
  tools.pop.append(...[$('addNote'), $('rc5OpenTimeline'), graph, $('scopeToggle')].filter(Boolean)); if ($('exactSeek')) tools.pop.append(row('Tới giây', $('exactSeek')));
  const sync = () => { const e = E(), on = !!$('deleteRange') && !$('deleteRange').disabled && ws() !== 'character'; document.body.classList.toggle('lkRange', on); loop.btn.classList.toggle('on', !!($('loopSel')?.checked || $('beatLoop')?.classList.contains('on') || e?.loopWin)); }; sync(); setInterval(sync, 200);
}
// ---------- bảng phải: chọn nhân vật bằng một chạm, tên khớp bằng tiếng Việt ----------
function who() {
  const head = document.querySelector('.selhead'); if (!head || $('lkWho')) return; const box = make('div', { id: 'lkWho' }), name = make('div', { id: 'lkSel' }); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Chọn nhân vật'); head.prepend(box, name); let sig = '';
  const pick = id => { const e = E(); if (e.unsaved && $('autoKey')?.checked) e.commit(); e.pickJoint(id, '$root'); };
  const sync = () => {
    const e = E(), p = e?.project; if (!p) return; const film = ws() === 'film', s = film ? null : e.selected, a = s?.actor || ''; document.body.classList.toggle('lkJoint', !!a && s.kind === 'joint');
    const text = film ? 'Camera' : !s ? 'Chưa chọn gì' : s.kind === 'joint' ? (e.jointVN?.(s.name) || s.name) : s.kind === 'actor' ? 'Cả nhân vật' : s.label || ''; if (name.textContent !== text) { name.textContent = text; name.title = text; } box.hidden = film;
    const list = p.characters.map(c => [c.id, c.name && c.name !== c.id ? c.name : c.id]), k = JSON.stringify([list, a]); if (k === sig) return; sig = k;
    if (list.length > 6) { const x = make('select', {}, [new Option('Chọn nhân vật…', ''), ...list.map(([id, n]) => new Option(n, id))]); x.value = a; x.onchange = () => { x.blur(); if (x.value) pick(x.value); }; box.replaceChildren(x); }
    else box.replaceChildren(...list.map(([id, n]) => { const b = make('button', { type: 'button', textContent: n.length > 12 ? n.slice(0, 11) + '…' : n, title: 'Chọn ' + n }); b.classList.toggle('on', id === a); b.setAttribute('aria-pressed', String(id === a)); b.onclick = () => { b.blur(); pick(id); }; return b; }));
  }; sync(); setInterval(sync, 150); const before = E().onSelect; E().onSelect = v => { before?.(v); sync(); }; // chọn là đổi ngay, khỏi chờ nhịp
}
// ---------- thanh trên khung 3D: Khoá và Bàn tay chỉ hiện khi đang chọn một khớp; Reset vào menu "…" ----------
function toolbar() {
  const quick = $('amsQuick'), more = [...document.querySelectorAll('.viewport .toolbar .tidyMenuBtn')].find(b => b.title?.startsWith('Công cụ khác')), pop = more?.closest('.tidyMenu')?.querySelector('.tidyPop'), reset = quick && [...quick.querySelectorAll('.quickMenu')].find(m => /Reset/.test(m.querySelector('.tidyMenuBtn')?.textContent || ''));
  if (pop && reset) { const list = [...reset.querySelectorAll('.tidyPop button')]; pop.append(cap('Đưa về gốc'), ...list); reset.style.display = 'none'; setInterval(() => { for (const b of list) b.disabled = !!$(b.dataset.src)?.disabled; }, 300); } const v = $('tidyViewToggle'); if (v) v.textContent = 'Hướng xem';
}
// ---------- nhóm trùng trong bảng phải ----------
function groups() {
  const hide = [/^Góc nhìn nhanh/, /^Đối tượng trong cảnh/]; for (const d of document.querySelectorAll('.tabbody>.tab>details.rc2Group')) { const t = d.querySelector(':scope>summary')?.textContent.trim() || ''; if (hide.some(r => r.test(t))) d.classList.add('lkTwin'); } const st = make('style'); st.textContent = 'body[data-workspace=animation]:not(.sxFind) details.lkTwin{display:none!important}'; document.head.append(st);
  const s = document.querySelector('.rc16Drawer>summary'); if (s) s.textContent = 'Tìm công cụ · kho nhân vật, bối cảnh'; const j = [...document.querySelectorAll('.tabbody summary')].find(x => x.textContent.trim() === 'Khớp'); if (j) { j.title = 'Vị trí, góc xoay của phần đang chọn'; j.parentElement.style.order = -1; }
}

if (typeof document !== 'undefined' && E() && !$('lookCss')) { css(); header(); timeline(); who(); toolbar(); groups(); setTimeout(() => dispatchEvent(new Event('resize')), 60); }
