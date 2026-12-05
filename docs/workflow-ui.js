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
  selected: { label: 'đang chọn', text: 'Key của đối tượng đang chọn', hint: 'Delete', tip: 'Chỉ xoá key của khớp / đối tượng đang chọn tại mốc này', src: 'scopeDelete' },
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
  const doSave = () => { if (film()) $('camKey').click(); else SAVE[saveScope].run() };
  const doDel = () => { const b = delSrc(); if (b && !b.disabled) b.click() };
  save.main.onclick = () => { doSave(); save.main.blur() };
  del.main.onclick = () => { doDel(); del.main.blur() };
  const sync = () => {
    if (film()) {
      save.main.textContent = '🎥 Lưu key camera'; save.main.title = $('camKey').title; save.main.classList.add('cam');
      del.main.textContent = 'Xoá key camera'; del.main.title = 'Xoá key camera tại mốc này (Delete)';
    } else {
      save.main.textContent = '◆ Lưu key · ' + SAVE[saveScope].label; save.main.title = SAVE[saveScope].tip + ' · ▾ để đổi'; save.main.classList.remove('cam');
      del.main.textContent = 'Xoá key · ' + DEL[delScope].label; del.main.title = DEL[delScope].tip + ' (' + DEL[delScope].hint + ') · ▾ để đổi';
    }
    save.main.disabled = !!saveSrc()?.disabled;
    del.main.disabled = !!delSrc()?.disabled;
  };
  const fill = () => {
    save.pop.replaceChildren(...Object.entries(SAVE).map(([k, o]) => {
      const b = item(o.text, o.hint, () => { saveScope = k; store.set('ams:keyScope', k); save.set(false); sync(); doSave() });
      b.title = o.tip; b.classList.toggle('on', k === saveScope); b.disabled = !!(o.src && $(o.src)?.disabled); return b;
    }));
    del.pop.replaceChildren(...Object.entries(DEL).map(([k, o]) => {
      const b = item(o.text, o.hint, () => { delScope = k; store.set('ams:delScope', k); del.set(false); sync(); doDel() });
      b.title = o.tip; b.classList.toggle('on', k === delScope); b.disabled = !!$(o.src)?.disabled; return b;
    }));
  };
  save.wrap.addEventListener('wfopen', fill); del.wrap.addEventListener('wfopen', fill);
  bar.append(save.wrap, del.wrap);
  // Auto-key đứng cạnh nút lưu: đây là công tắc "lưu tự động khi chỉnh", cùng nhóm với lưu tay.
  const auto = $('autoKey')?.closest('label');
  if (auto) { auto.classList.add('wfAuto'); auto.lastChild.textContent = ' Auto-key'; bar.append(auto) }
  anchor.before(bar);
  // Tên nút cũ (vẫn dùng qua menu chuột phải / trợ năng) cho đúng nghĩa.
  $('delKey').textContent = 'Xoá mọi key tại mốc';
  const mo = new MutationObserver(sync);
  for (const id of ['camKey', 'allKey', 'delKey', 'scopeSave', 'scopeDelete']) if ($(id)) mo.observe($(id), { attributes: true, attributeFilter: ['disabled', 'title'] });
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-workspace'] });
  sync();
}

// ---------- Menu ⬇ Xuất trên thanh đầu, dùng được ở Animation lẫn Camera Studio ----------
const EXPORTS = [
  ['download', 'Dự án (.json)', 'Lưu project JSON để mở lại sau'],
  ['briefBtn', 'Gói gửi AI (ai-brief.json)', 'Mô tả chuyển động cho Claude / ChatGPT'],
  ['promptBtn', 'Prompt video (.txt)', 'Prompt mô tả cảnh cho AI tạo video'],
  ['glbBtn', 'Cả cảnh 3D (.glb)', 'Mở trong Blender / Unity / Unreal'],
  ['bvhBtn', 'Chuyển động xương (.bvh)', 'Mocap cho phần mềm 3D'],
  ['reportBtn', 'Báo cáo chuyển động (.json)', 'Kiểm tra lỗi chuyển động'],
  ['-film'],
  ['record', '● Ghi video xem trước', 'Ghi thời gian thực qua camera quay', 'film'],
  ['ctlBtn', 'Video điều khiển (MP4)', 'Theo cài đặt ở tab Xuất', 'film'],
  ['flowBtn', 'Gói Flow (.zip)', 'Theo cài đặt ở tab Xuất', 'film'],
  ['@export', 'Cài đặt xuất…', 'Mở tab Xuất: kích thước, đoạn, chế độ', 'film']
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
    pop.replaceChildren(...EXPORTS.filter(r => !r[3] || film).filter(r => film || r[0] !== '-film').map(([id, text, tip]) => {
      if (id === '-film') { const s = document.createElement('div'); s.className = 'wfSep'; return s }
      const b = item(text, '', () => {
        set(false);
        if (id === '@export') { document.querySelector('.tabs button[data-tab="export"]')?.click(); return }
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

// ---------- Tên tab theo Studio ----------
const TAB_NAMES = {
  film: { edit: 'Camera', production: 'Phân cảnh', export: 'Xuất' }
};
function tabNames() {
  const buttons = [...document.querySelectorAll('.tabs button[data-tab]')];
  for (const b of buttons) b.dataset.wfBase ??= b.textContent;
  const sync = () => { const map = TAB_NAMES[ws()] || {}; for (const b of buttons) { const t = map[b.dataset.tab] || b.dataset.wfBase; if (b.textContent !== t) b.textContent = t } };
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
    const info = $('selInfo'); if (info && !/công cụ theo đoạn/.test(info.textContent)) info.textContent += ' · đã điền cho công cụ theo đoạn';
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
    const picker = $('assetPicker');
    for (const o of picker ? [...picker.options].filter(o => o.value) : []) rows.push(item('＋ ' + o.textContent, '', ev => { ev.stopPropagation(); close(); picker.value = o.value; $('assetAdd')?.click() }));
    if ($('propLib')) rows.push(item('🧰 Đạo cụ có sẵn (thư viện)…', '', ev => {
      ev.stopPropagation(); close();
      const tab = $('propLib').closest('.tab[data-tab]'), d = $('propLib').closest('details');
      document.querySelector(`.tabs button[data-tab="${tab?.dataset.tab}"]`)?.click(); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }) }
    }));
    for (const r of rows) r.classList?.add('wfAddExtra');
    // Nhóm vật thể ngắn nên đặt trên cùng; danh sách nhân vật trong kho có thể rất dài.
    pop.prepend(...rows); pop.scrollTop = 0;
  };
  btn.onclick = e => { open?.(e); if (!pop.hidden) extra() };
}

export function workflow() {
  document.body.classList.add('wf');
  keyBar(); exportMenu(); tabNames(); sharedRange(); addMenu();
}
workflow();
