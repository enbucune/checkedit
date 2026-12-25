// RC21.18 · Logic nút bấm theo quy trình làm việc. Chỉ gom / đổi tên / chuyển tiếp tới các nút có sẵn
// (giữ id và sự kiện cũ, phím tắt K · Delete · Shift+Delete · C · V không đổi).
// Đợt 1: một nút "◆ Lưu key ▾" (vừa chỉnh / đang chọn / toàn cảnh), một nút "Xoá key ▾" (đang chọn / mọi key
//         tại mốc), Auto-key đứng cạnh nút lưu, menu "⬇ Xuất" trên thanh đầu dùng ở mọi Studio, tên tab theo Studio.
const $ = id => document.getElementById(id);
const ws = () => document.body.dataset.workspace || 'animation';
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, v) } catch {} }
};

// Nút tách đôi: bấm phần chính = làm theo lựa chọn đã nhớ; ▾ mở danh sách, chọn mục = làm ngay và nhớ lựa chọn.
function split(id, cls) {
  const wrap = document.createElement('div'), main = document.createElement('button'), caret = document.createElement('button'), pop = document.createElement('div');
  wrap.className = 'wfSplit'; wrap.id = id;
  main.type = caret.type = 'button'; main.className = cls; caret.className = cls + ' wfCaret'; caret.textContent = '▾';
  caret.setAttribute('aria-haspopup', 'true'); caret.setAttribute('aria-expanded', 'false');
  pop.className = 'wfPop'; pop.hidden = true; pop.setAttribute('role', 'menu');
  pop.classList.add('wfUp');
  const set = open => { pop.hidden = !open; caret.setAttribute('aria-expanded', String(open)); wrap.classList.toggle('open', open); if (open) place(pop, wrap) };
  caret.onclick = e => { e.stopPropagation(); if (pop.hidden) wrap.dispatchEvent(new Event('wfopen')); set(pop.hidden) };
  document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) set(false) });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false) });
  wrap.append(main, caret, pop);
  return { wrap, main, caret, pop, set };
}
// Danh sách nổi đặt theo toạ độ màn hình để không bị khung timeline / thanh đầu cắt mất.
function place(pop, anchor) {
  const r = anchor.getBoundingClientRect(), h = pop.offsetHeight, w = pop.offsetWidth, vh = innerHeight, vw = innerWidth;
  const up = r.top - h - 6 > 4 && (r.bottom + h + 6 > vh || pop.classList.contains('wfUp'));
  pop.style.top = (up ? r.top - h - 6 : Math.min(vh - h - 4, r.bottom + 6)) + 'px';
  pop.style.left = Math.max(4, Math.min(vw - w - 4, r.right - w)) + 'px';
}
function item(text, hint, run) {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem');
  const t = document.createElement('span'); t.textContent = text; b.append(t);
  if (hint) { const k = document.createElement('kbd'); k.textContent = hint; b.append(k) }
  b.onclick = run; return b;
}

// ---------- Lưu key / Xoá key ----------
const SAVE = {
  changed: { label: 'vừa chỉnh', text: 'Phần vừa chỉnh', hint: 'K', tip: 'Lưu các khớp / vật thể vừa chỉnh tại mốc này (như phím K)', run: () => window.ams?.saveAuto?.(), src: null },
  selected: { label: 'đang chọn', text: 'Đối tượng đang chọn', hint: '', tip: 'Lưu cả khớp hoặc nhân vật / vật thể đang chọn, không sửa đối tượng khác', run: () => $('scopeSave').click(), src: 'scopeSave' },
  all: { label: 'toàn cảnh', text: 'Toàn cảnh (nhân vật + vật thể)', hint: '', tip: 'Lưu key mọi nhân vật và vật thể tại mốc này, không đụng camera', run: () => $('allKey').click(), src: 'allKey' }
};
const DEL = {
  selected: { label: 'đang chọn', text: 'Keyframe đang đứng (ưu tiên phần đang chọn)', hint: 'Delete', tip: 'Xoá keyframe đang đứng: phần đang chọn nếu có key, chưa chọn gì thì cả mốc', src: 'scopeDelete' },
  all: { label: 'mọi key tại mốc', text: 'Mọi key tại mốc này', hint: 'Shift+Delete', tip: 'Xoá mọi key nhân vật và vật thể tại mốc này', src: 'delKey' }
};

function keyBar() {
  const anchor = $('delKey');
  if (!anchor || $('wfKeys')) return;
  const bar = document.createElement('div'); bar.id = 'wfKeys'; bar.className = 'wfKeys';
  const save = split('wfSave', 'keybtn'), del = split('wfDel', 'quiet');
  save.main.id = 'wfSaveBtn'; del.main.id = 'wfDelBtn';
  let saveScope = SAVE[store.get('ams:keyScope')] ? store.get('ams:keyScope') : 'changed';
  let delScope = DEL[store.get('ams:delScope')] ? store.get('ams:delScope') : 'selected';
  const film = () => ws() === 'film';
  const saveSrc = () => film() ? $('camKey') : SAVE[saveScope].src ? $(SAVE[saveScope].src) : $('allKey');
  const delSrc = () => film() ? $('delKey') : $(DEL[delScope].src);
  const noteSel = () => !!window.ams?.noteSelected?.(); // RC21.72 · ghi chú đang chọn thì Delete xoá ghi chú
  const doSave = () => { if (film()) $('camKey').click(); else SAVE[saveScope].run() };
  const chosen = () => globalThis.__amsEdit?.keySel?.length || 0; // RC21.149 · có key đang tô vàng thì Delete xoá đúng các key đó
  const doDel = () => { if (chosen()) { globalThis.__amsEdit.deleteChosen(); return } const b = delSrc(); if (b && !b.disabled) b.click() };
  save.main.onclick = () => { doSave(); save.main.blur() };
  del.main.onclick = () => { if (noteSel()) window.ams.deleteNote(); else doDel(); del.main.blur() };
  const sync = () => {
    if (film()) {
      { const r = globalThis.__amsEdit?.project?.cameraRig, n = r?.cams.find(c => c.id === r.edit)?.name; save.main.textContent = 'Ghi key ' + (n || 'camera') } /* nhiều cam: nói rõ đang ghi cho cam nào */ save.main.title = $('camKey').title; save.main.classList.add('cam');
      del.main.textContent = 'Delete'; del.main.title = 'Xoá key camera tại mốc này (Delete)';
    } else {
      save.main.textContent = '◆ Ghi key · ' + SAVE[saveScope].label; save.main.title = SAVE[saveScope].tip + ' · ▾ để đổi'; save.main.classList.remove('cam');
      del.main.textContent = delScope === 'all' ? 'Delete · ' + DEL.all.label : 'Delete'; // RC21.71
      del.main.title = DEL[delScope].tip + ' (' + DEL[delScope].hint + ') · ▾ để đổi';
    }
    save.main.disabled = !!saveSrc()?.disabled;
    del.main.disabled = !!delSrc()?.disabled;
    if (chosen()) { del.main.textContent = `Xoá ${chosen()} key`; del.main.title = 'Xoá các key đang tô vàng (Delete)'; del.main.disabled = false }
    if (noteSel()) { del.main.textContent = 'Delete'; del.main.title = 'Xoá ghi chú đang chọn (Delete)'; del.main.disabled = false }
  };
  const fill = () => {
    save.pop.replaceChildren(...Object.entries(SAVE).map(([k, o]) => {
      const b = item(o.text, o.hint, () => { saveScope = k; store.set('ams:keyScope', k); save.set(false); sync(); doSave() });
      b.title = o.tip; b.classList.toggle('on', k === saveScope); b.disabled = !!(o.src && $(o.src)?.disabled); return b;
    }));
    const rows = film()
      ? [Object.assign(item('Key camera tại mốc này', 'Delete', () => { del.set(false); doDel() }), { title: 'Xoá key camera tại mốc này' })]
      : Object.entries(DEL).map(([k, o]) => {
        const b = item(o.text, o.hint, () => { delScope = k; store.set('ams:delScope', k); del.set(false); sync(); doDel() });
        b.title = o.tip; b.classList.toggle('on', k === delScope); b.disabled = !!$(o.src)?.disabled; return b;
      });
    if (film()) rows[0].disabled = !!$('delKey')?.disabled;
    // Vùng kéo chọn trên timeline là thao tác riêng (không nhớ làm mặc định) và có phím riêng, không lẫn với Shift+Delete.
    const sep = document.createElement('div'); sep.className = 'wfSep';
    const range = item('Vùng đang chọn trên timeline', 'Ctrl/⌘+Delete', () => { del.set(false); const b = $('deleteRange'); if (b && !b.disabled) b.click() });
    range.title = 'Xoá mọi key trong vùng đã kéo chọn trên thanh thời gian'; range.disabled = !!$('deleteRange')?.disabled;
    del.pop.replaceChildren(...rows, sep, range);
  };
  save.wrap.addEventListener('wfopen', fill); del.wrap.addEventListener('wfopen', fill);
  bar.append(save.wrap, del.wrap);
  // Auto-key đứng cạnh nút lưu: đây là công tắc "lưu tự động khi chỉnh", cùng nhóm với lưu tay.
  const auto = $('autoKey')?.closest('label');
  if (auto) { auto.classList.add('wfAuto'); auto.lastChild.textContent = ' Auto-key'; bar.append(auto) }
  // RC21.129 · Gộp & làm mượt: dùng cho cả key nhân vật lẫn key camera, nên luôn hiện.
  if ($('mergeSmooth')) bar.append($('mergeSmooth'));
  if ($('footPlantLabel')) { $('footPlantLabel').classList.add('wfAuto'); bar.append($('footPlantLabel')) } // RC21.131 · ẩn trong Camera Studio như Auto-key
  anchor.before(bar);
  // Tên nút cũ (vẫn dùng qua menu chuột phải / trợ năng) cho đúng nghĩa.
  $('delKey').textContent = 'Xoá mọi key tại mốc';
  document.addEventListener('ams:note', sync); document.addEventListener('ams:range', sync);
  const mo = new MutationObserver(sync);
  for (const id of ['camKey', 'allKey', 'delKey', 'scopeSave', 'scopeDelete']) if ($(id)) mo.observe($(id), { attributes: true, attributeFilter: ['disabled', 'title'] });
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-workspace'] });
  sync();
}

// ---------- Menu ⬇ Xuất trên thanh đầu, dùng được ở Animation lẫn Camera Studio ----------
const EXPORTS = [
  ['@video', 'Video, phông xanh, nền trong…', 'Chọn kiểu nền, khổ và đoạn rồi xuất'],
  ['download', 'Dự án (.json)', 'Lưu project JSON để mở lại sau'],
  ['glbBtn', 'Cả cảnh 3D (.glb)', 'Mở trong Blender / Unity / Unreal'],
  ['-more'],
  ['briefBtn', 'Gói gửi AI (ai-brief.json)', 'Mô tả chuyển động cho Claude / ChatGPT'],
  ['promptBtn', 'Prompt video (.txt)', 'Prompt mô tả cảnh cho AI tạo video'],
  ['bvhBtn', 'Chuyển động xương (.bvh)', 'Mocap cho phần mềm 3D'],
  ['reportBtn', 'Báo cáo chuyển động (.json)', 'Kiểm tra lỗi chuyển động'],
  ['ctlBtn', 'Video điều khiển (MP4)', 'Theo cài đặt ở tab Xuất', 'film'],
  ['flowBtn', 'Gói Flow (.zip)', 'Theo cài đặt ở tab Xuất', 'film']
];
function exportMenu() {
  const rec = $('record')?.closest('.grp');
  if (!rec || $('wfExport')) return;
  const grp = document.createElement('div'), wrap = document.createElement('div'), btn = document.createElement('button'), pop = document.createElement('div');
  grp.className = 'grp'; wrap.className = 'wfMenu'; wrap.id = 'wfExport';
  btn.type = 'button'; btn.id = 'wfExportBtn'; btn.textContent = '⬇ Xuất ▾'; btn.title = 'Xuất dự án, gói AI, 3D, video';
  btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
  pop.className = 'wfPop'; pop.hidden = true; pop.setAttribute('role', 'menu');
  const set = open => { pop.hidden = !open; btn.setAttribute('aria-expanded', String(open)); wrap.classList.toggle('open', open); if (open) place(pop, btn) };
  const fill = () => {
    const film = ws() === 'film';
    pop.classList.remove('all');
    pop.replaceChildren(...EXPORTS.filter(r => !r[3] || film).map(([id, text, tip]) => {
      if (id === '-more') { const s = item('Kiểu khác…', '', ev => { ev.stopPropagation(); pop.classList.add('all'); place(pop, btn) }); s.className = 'wfMore'; return s } // RC21.146 · chế độ Gọn: các kiểu ít dùng nằm sau dòng này
      const b = item(text, '', () => {
        set(false);
        if (id === '@video') { globalThis.__amsBackdropUI?.openExport(); return }
        const src = $(id); if (src && !src.disabled) src.click();
      });
      b.dataset.src = id; b.title = tip; if (id[0] !== '@') b.disabled = !$(id) || $(id).disabled; return b;
    }));
  };
  btn.onclick = e => { e.stopPropagation(); if (pop.hidden) fill(); set(pop.hidden) };
  document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) set(false) });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false) });
  wrap.append(btn, pop); grp.append(wrap); rec.before(grp);
}

// ---------- Đợt 3 · Tab theo trình tự làm việc của từng Studio ----------
// Animation: Tạo dáng → Chuyển động → Vật lý & va chạm → Cảnh → Dự án. Camera: Camera → Phân cảnh → Xuất.
// Chỉ chuyển nhóm (details.rc2Group) giữa các tab; không đụng tab Xuất vì luật ẩn / hiện của Camera Studio dựa vào nó.
// Mỗi lần đổi Studio: trả mọi nhóm về chỗ gốc rồi áp kế hoạch của Studio đó, nên không lệch dần.
const TAB_NAMES = {
  animation: { edit: 'Tạo dáng', motionlab: 'Chuyển động', production: 'Vật lý', scene: 'Dựng cảnh', library: 'Dự án' },
  film: { edit: 'Camera', scene: 'Dựng cảnh', production: 'Phân cảnh', export: 'Xuất' }
};
const TAB_ORDER = {
  animation: ['edit', 'motionlab', 'production', 'scene', 'library', 'export'],
  film: ['edit', 'scene', 'production', 'export', 'motionlab', 'library']
};
// tab đích: [id có trong nhóm, ...] theo thứ tự; nhóm khác giữ nguyên tab gốc. Công cụ dùng chung ô "Nhân vật & nhóm khớp" ở lại tab Vật lý.
const TAB_PLAN = {
  animation: {
    edit: ['segCard', 'poseSel'], // RC21.65 · chỉnh nhanh/chậm giữa 2 key về lại tab Tạo dáng, ngay dưới nhóm Khớp
    motionlab: ['motionSel', 'v1MatchGroup', 'v1MultiFile', 'polishMask', 'prodValidate'],
    production: ['prodActor', 'rc12RangeCard', 'rc2RagdollCard', 'rc5CombatCard', 'v1Force', 'prodBalance', 'targetX', 'walkPoints', 'durationFit', 'mocapVideo', 'v1Panel'],
    scene: ['prodTree', 'v1World', 'propLib'],
    library: ['myLib', 'prodProjectSave', 'v1Eco']
  }
};
function tabPlan() {
  const body = document.querySelector('.tabbody'), buttons = [...document.querySelectorAll('.tabs button[data-tab]')];
  if (!body || body.dataset.wf) return;
  body.dataset.wf = '1';
  for (const b of buttons) b.dataset.wfBase ??= b.textContent;
  const tabEl = k => body.querySelector(`:scope > .tab[data-tab="${k}"]`);
  // dấu chỗ gốc của từng nhóm (sau khi rc16.js đã sắp nhóm tab Chỉnh)
  const groups = [...body.querySelectorAll(':scope > .tab > details.rc2Group')].map(d => {
    const mark = document.createComment('wf'); d.before(mark); return { d, mark, home: d.parentElement.dataset.tab };
  });
  const find = id => groups.find(g => g.home !== 'export' && (g.d.querySelector(':scope > .card')?.id === id || g.d.querySelector('#' + id)));
  const visible = d => !d.classList.contains('rc8Off') && !!d.querySelector('.card');
  let last = null;
  const sync = () => {
    const mode = ws();
    if (mode === 'character') return;
    if (mode !== last) {
      last = mode;
      for (const g of groups) if (g.d.previousSibling !== g.mark) g.mark.after(g.d);
      for (const [tab, ids] of Object.entries(TAB_PLAN[mode] || {})) { const el = tabEl(tab); if (el) for (const id of ids) { const g = find(id); if (!g) continue; const first = el.querySelector(':scope > details.rc2Group'); if (id === 'segCard' && first && first !== g.d) first.after(g.d); else el.append(g.d) } }
    }
    const names = TAB_NAMES[mode] || {}, order = TAB_ORDER[mode] || [];
    for (const b of buttons) {
      const k = b.dataset.tab, t = names[k] || b.dataset.wfBase;
      if (b.textContent !== t) b.textContent = t;
      b.style.order = order.includes(k) ? order.indexOf(k) : 99;
      const el = tabEl(k); if (el) b.classList.toggle('rc8Off', ![...el.querySelectorAll(':scope > details.rc2Group')].some(visible));
    }
    // tab đang mở bị trống sau khi chuyển nhóm: mở tab đầu tiên còn nội dung theo thứ tự mới
    const on = buttons.find(b => b.classList.contains('on'));
    if (!on || on.classList.contains('rc8Off')) buttons.filter(b => !b.classList.contains('rc8Off')).sort((a, b) => a.style.order - b.style.order)[0]?.click();
  };
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-workspace'] });
  sync();
}

// ---------- Đợt 2 · Vùng thời gian dùng chung ----------
// Kéo chọn vùng trên thanh thời gian là đủ: mọi công cụ làm theo đoạn nhận luôn đầu / cuối, không phải gõ lại.
const RANGE_PAIRS = [['prodStart', 'prodEnd'], ['smartStart', 'smartEnd'], ['mixFrom', 'mixTo'], ['rc5From', 'rc5To']];
function sharedRange() {
  document.addEventListener('ams:range', e => {
    const r = e.detail; if (!r) return;
    const fmt = v => String(Math.round(v * 1000) / 1000);
    for (const [a, b] of RANGE_PAIRS) {
      const s = $(a), t = $(b); if (!s || !t) continue;
      s.value = fmt(r.start); t.value = fmt(r.end);
      for (const el of [s, t]) el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const info = $('selInfo'); if (info && !/công cụ theo đoạn/.test(info.textContent)) info.append(Object.assign(document.createElement('small'), { textContent: ' · đã điền cho công cụ theo đoạn' }));
  });
  for (const [a, b] of RANGE_PAIRS) for (const id of [a, b]) { const el = $(id); if (el && !/vùng chọn/.test(el.title)) el.title = (el.title ? el.title + ' · ' : '') + 'Tự điền khi kéo chọn vùng trên thanh thời gian' }
}

// ---------- Đợt 2 · Một nút "＋ Thêm ▾" trên thanh công cụ ----------
// Gộp "👥 Nhân vật" và "＋ Vật thể": nhân vật (trong cảnh / từ kho / tạo mới), vật thể trống, tài nguyên trong kho, đạo cụ có sẵn.
function addMenu() {
  const btn = $('addChar'), pop = $('addCharPop');
  if (!btn || !pop || btn.dataset.wf) return;
  btn.dataset.wf = '1'; btn.textContent = '＋ Thêm ▾'; btn.title = 'Thêm nhân vật, vật thể, bối cảnh / phụ kiện, đạo cụ vào cảnh';
  const open = btn.onclick;
  const head = t => Object.assign(document.createElement('div'), { className: 'addCharHead', textContent: t });
  const extra = () => {
    for (const h of pop.querySelectorAll('.addCharHead')) if (h.textContent === 'Thêm từ kho') h.textContent = 'Nhân vật từ kho';
    const rows = [head('Vật thể & bối cảnh')];
    const close = () => { pop.hidden = true };
    if ($('addObj')) rows.push(item('＋ Vật thể trống (chỗ camera đang nhìn)', '', ev => { ev.stopPropagation(); close(); $('addObj').click() }));
    if ($('bdAddFile')) rows.push(item('＋ Ảnh hoặc model 3D từ máy…', '', ev => { ev.stopPropagation(); close(); $('bdAddFile').click() }));
    const props = $('propLib') ? [...$('propLib').querySelectorAll('.propgrid button')] : [], quick = name => props.find(b => b.querySelector('span')?.textContent === name); // vài món hay dùng để leo trèo, đu
    for (const [name, label] of [['Khối hộp', 'Khối vuông 1 m để trèo'], ['Xà đơn', 'Xà đơn để đu'], ['Dây đu', 'Dây đu']]) if (quick(name)) rows.push(item('＋ ' + label, '', ev => { ev.stopPropagation(); close(); const who = $('propEquipWho'), was = who?.value; if (who) who.value = 'floor'; quick(name).click(); if (who) who.value = was; }));
    const picker = $('assetPicker');
    for (const o of picker ? [...picker.options].filter(o => o.value) : []) rows.push(item('＋ ' + o.textContent, '', ev => { ev.stopPropagation(); close(); picker.value = o.value; $('assetAdd')?.click() }));
    if ($('propLib')) rows.push(item('🧰 Đạo cụ có sẵn (thư viện)…', '', ev => {
      ev.stopPropagation(); close();
      const tab = $('propLib').closest('.tab[data-tab]'), d = $('propLib').closest('details');
      document.querySelector(`.tabs button[data-tab="${tab?.dataset.tab}"]`)?.click(); if (d) { d.open = true; const box = d.closest('.tabbody'); requestAnimationFrame(() => { box.scrollTop += d.getBoundingClientRect().top - box.getBoundingClientRect().top - 8 }) }
    }));
    for (const r of rows) r.classList?.add('wfAddExtra');
    // Nhóm vật thể ngắn nên đặt trên cùng; danh sách nhân vật trong kho có thể rất dài.
    pop.prepend(...rows); pop.scrollTop = 0;
  };
  btn.onclick = e => { open?.(e); if (!pop.hidden) extra() };
}

export function workflow() {
  document.body.classList.add('wf');
  keyBar(); exportMenu(); tabPlan(); sharedRange(); addMenu();
}
workflow();
