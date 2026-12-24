// RC21.62 · Giao diện dễ dùng (đợt 1). Chỉ sắp xếp lại + đặt tên rõ, không đổi tính năng có sẵn.
// 1. Thanh "Đang chỉnh": nhân vật › khớp · frame · chế độ (Xoay / IK, tự đổi theo khớp) · báo "chưa ghi key".
// 2. Hàng phát: lùi / tới 1 frame, nhãn Key trước / Key sau, "🔁 Lặp nhịp này" (lặp ±0,5 s quanh mốc, 0,5×).
// 3. (RC21.68: đã bỏ nút "GPT dựng cảnh"; Bảng JSON vẫn mở bằng nút { } JSON.)
const E = globalThis.__amsEdit;
import {wantMode, kindOf} from './edit-mode.js';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const status = t => { const s = $('status'); if (s) s.textContent = t; };

if (E) {
  // ---------- CSS ----------
  document.head.append(el('style', { id: 'editUiCss', textContent: `
#editBar{margin-top:8px;display:grid;gap:6px;font-size:12px}
#editBar[hidden]{display:none}
#editBar .who{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
#editBar .chip{width:10px;height:10px;border-radius:50%;flex:none;box-shadow:0 0 0 2px #0006}
#editBar .path{font-weight:600;color:var(--text)}#editBar .path em{font-style:normal;color:var(--sel)}
#editBar .when{color:var(--muted);margin-left:auto;font-variant-numeric:tabular-nums}
#editBar .modeRow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
#editBar .seg{display:inline-flex;border:1px solid var(--line2);border-radius:7px;overflow:hidden}
#editBar .seg button{border:0;border-radius:0;padding:3px 9px;font-size:12px;background:var(--panel2)}
#editBar .seg button.on{background:var(--accent2);color:#fff}
#editBar .auto{display:inline-flex;align-items:center;gap:4px;color:var(--muted)}
#editBar .unsaved{display:inline-flex;align-items:center;gap:6px;margin-left:auto;color:var(--warn);font-weight:600}
#editBar .unsaved[hidden],#editBar .seg[hidden],#editBar .auto[hidden]{display:none}
#editBar .unsaved button{padding:3px 9px;font-size:12px;background:var(--key);border-color:var(--key);color:#fff}
.transport .fstep{padding:0 8px;height:30px;font-size:12px}
.transport .keynav small{font-size:11px;color:var(--muted)}
#beatLoop.on{background:var(--accent2);border-color:var(--accent);color:#fff}
#scopeLanes .scopeHint{padding:8px 10px;color:var(--muted);font-size:12px;border:1px dashed var(--line);border-radius:7px;margin:4px 0}
.quickRow{display:flex;gap:6px;align-items:center}
body[data-workspace=film] #amsQuick{display:none}
#quickPin{padding:0 10px}#quickPin.on{background:#e5484d;border-color:#e5484d;color:#fff}
.quickPop{min-width:230px;gap:6px!important;padding:8px!important}
.quickPop .row{display:flex;gap:5px}.quickPop select{flex:1;min-width:0;height:28px}
.quickPop #applyPreset{text-align:center!important;justify-content:center!important;background:var(--accent2)!important;color:#fff!important}
body[data-workspace=animation] .tab[data-tab="edit"]>details:is(:has(#handCard),:has(#pinCard)){display:none!important}
` }));

  // ---------- Thanh "Đang chỉnh" ----------
  const autoBox = el('input', { type: 'checkbox', checked: localStorage.getItem('ams.editAutoMode') !== '0' });
  autoBox.onchange = () => localStorage.setItem('ams.editAutoMode', autoBox.checked ? '1' : '0');
  const saveNow = el('button', { textContent: '◆ Ghi key (K)', title: 'Ghi phần vừa chỉnh thành key tại mốc này' });
  const unsaved = el('span', { className: 'unsaved', hidden: true }, ['● Có chỉnh sửa chưa ghi', saveNow]);
  const bar = el('div', { id: 'editBar', hidden: true }, [unsaved]); // RC21.65 · chỉ báo chưa ghi; tên khớp / chế độ đã có ở đầu panel và thanh công cụ
  document.querySelector('.selhead')?.append(bar);
  saveNow.onclick = () => { E.commit(); saveNow.blur(); };

  // Chế độ người dùng tự chọn cho từng loại khớp (vd muốn xoay cổ tay thay vì IK) → nhớ trong phiên.
  const override = new Map();
  let pointerDown = false, pending = null;
  addEventListener('pointerdown', () => { pointerDown = true; }, true);
  addEventListener('pointerup', () => { pointerDown = false; if (pending) { const f = pending; pending = null; setTimeout(f, 0); } }, true);
  function applyMode(m) { if (m && $('tool').value !== m) E.setTool(m); }
  E.onSelect = s => {
    if (!autoBox.checked || E.workspace !== 'animation') return;
    const cur = $('tool').value; if (cur !== 'rotate' && cur !== 'ik') return; // Camera / Di chuyển / Co giãn: để người dùng tự quyết
    const m = wantMode(s, cur, override); if (!m || m === cur) return;
    const run = () => { if (E.selected === s) applyMode(m); };
    if (pointerDown) pending = run; else setTimeout(run, 0);
  };
  // Anh tự chọn chế độ ở thanh công cụ trên khi đang chọn khớp → nhớ cho loại khớp đó
  for (const b of document.querySelectorAll('#toolSeg [data-tool]')) b.addEventListener('click', () => { const s = E.selected; if (s?.kind === 'joint' && /^(rotate|ik)$/.test(b.dataset.tool)) override.set(kindOf(s.name), b.dataset.tool); });

  function refresh() {
    const n = E.unsaved;
    bar.hidden = !E.project || E.workspace !== 'animation' || !n;
    unsaved.hidden = !n;
  }
  setInterval(refresh, 120);

  // ---------- Hàng phát ----------
  const fr = () => Math.round(E.time * E.fps);
  let warnAt = 0;
  function stepFrame(d) {
    if (E.unsaved) {
      if ($('autoKey')?.checked) E.commit();
      else if (Date.now() - warnAt > 2500) { warnAt = Date.now(); status('Có chỉnh sửa chưa ghi · bấm ◆ Ghi key (K) trước, hoặc bấm lại để bỏ chỉnh sửa'); return; }
    }
    E.seek((fr() + d) / E.fps);
  }
  const prev = $('prevKey'), next = $('nextKey'), play = $('play');
  if (prev && next && play) {
    prev.insertAdjacentHTML('beforeend', '<small>Key</small>'); next.insertAdjacentHTML('afterbegin', '<small>Key</small>');
    prev.title = 'Về key trước (J) · giữ chuột để chạy liên tục · đang chọn khớp / nhân vật thì chỉ nhảy key của nó';
    next.title = 'Tới key sau (L) · giữ chuột để chạy liên tục · đang chọn khớp / nhân vật thì chỉ nhảy key của nó';
    const fb = el('button', { id: 'framePrev', className: 'fstep', textContent: '‹ 1 frame', title: 'Lùi 1 frame (phím ,)' });
    const ff = el('button', { id: 'frameNext', className: 'fstep', textContent: '1 frame ›', title: 'Tới 1 frame (phím .)' });
    fb.onclick = () => stepFrame(-1); ff.onclick = () => stepFrame(1);
    play.before(fb); play.after(ff);
  }
  // Lặp nhịp này: lặp ±0,5 s quanh mốc hiện tại, chậm 0,5× để soi; bấm lại để tắt.
  const loopBtn = el('button', { id: 'beatLoop', textContent: '🔁 Lặp nhịp này', title: 'Phát lặp 1 giây quanh mốc đang đứng (±0,5 s) ở tốc độ 0,5× để soi động tác · bấm lại để tắt' });
  let prevSpeed = null;
  function loopOff(stop = true) {
    if (!E.loopWin && !loopBtn.classList.contains('on')) return;
    E.setLoop(null); loopBtn.classList.remove('on'); loopBtn.textContent = '🔁 Lặp nhịp này';
    if (prevSpeed != null && $('speed')) { $('speed').value = prevSpeed; prevSpeed = null; }
    if (stop && E.playing) E.play();
  }
  E.loopOff = () => loopOff(false);
  loopBtn.onclick = () => {
    loopBtn.blur();
    if (loopBtn.classList.contains('on')) { loopOff(); status('Đã tắt lặp nhịp'); return; }
    if (E.unsaved) { status('Có chỉnh sửa chưa ghi · bấm ◆ Ghi key (K) trước rồi lặp'); return; }
    const t = E.time, w = [Math.max(0, t - .5), Math.min(E.duration, t + .5)];
    if (w[1] - w[0] < .1) return;
    if ($('loopSel')) $('loopSel').checked = false;
    if ($('speed')) { prevSpeed = $('speed').value; $('speed').value = '0.5'; }
    E.setLoop(w); loopBtn.classList.add('on'); loopBtn.textContent = `⏹ Tắt lặp (${w[0].toFixed(1)}–${w[1].toFixed(1)}s)`;
    if (!E.playing) E.play();
    status(`Đang lặp ${w[0].toFixed(2)}–${w[1].toFixed(2)}s ở 0,5× · bấm lại để tắt`);
  };
  $('loopSel')?.closest('label')?.after(loopBtn);
  $('loopSel')?.addEventListener('change', () => { if ($('loopSel').checked) loopOff(false); });

  // ---------- Thanh trên: tên rõ nghĩa (RC21.68: bỏ nút GPT dựng cảnh) ----------
  const up = document.querySelector('label[for="upload"]');
  if (up) { up.textContent = '📂 Mở project'; up.title = 'Mở file project .json đã tải về'; }
  // RC21.77 · Tạo project mới: cảnh trống 10 giây có 1 nhân vật A đứng giữa sân. Giữ nguyên kho nhân vật / bối cảnh / thư viện đòn.
  if (up && !$('newProject')) {
    const nb = el('button', { type: 'button', id: 'newProject', className: $('download')?.className || '', textContent: '＋ Project mới', title: 'Tạo cảnh mới trống (Ctrl+Z để quay lại cảnh cũ)' });
    nb.onclick = () => {
      if (!window.ams?.run) return;
      if (!confirm('Tạo project mới trống?\n\nCảnh đang làm sẽ được thay bằng cảnh mới. Muốn giữ cảnh cũ thì bấm Huỷ rồi "⬇ Tải project" trước.\n(Lỡ tay vẫn bấm Ctrl+Z để quay lại được.)')) return;
      try {
        const r = window.ams.run([{ op: 'reset', duration: 10 }, { op: 'character', id: 'A', name: 'A', position: [0, 0, 0], yaw: 0 }, { op: 'pose', actor: 'A', name: 'stand', at: 0 }]);
        const bad = r.find(x => !x.ok);
        if (bad) throw Error(bad.error || 'lệnh lỗi');
        E.seek(0);
        status('Đã tạo project mới · 10 giây, nhân vật A · Ctrl+Z để quay lại cảnh cũ');
      } catch (e) { status('Không tạo được project mới: ' + e.message); }
    };
    up.before(nb);
  }
  const dl = $('download');
  if (dl) { dl.textContent = '⬇ Tải project'; dl.title = 'Tải file project .json về máy (khác với ◆ Ghi key: ghi tư thế vào timeline)'; }

  // ---------- RC21.65 · Bàn tay + Khoá lên thanh công cụ trên khung 3D ----------
  const more = [...document.querySelectorAll('.tidyMenuBtn')].find(b => b.title?.startsWith('Công cụ khác'))?.closest('.tidyMenu');
  if (more && $('pinSelBtn2') && $('handCard')) {
    const pop = (label, title) => {
      const wrap = el('div', { className: 'seg tidyMenu quickMenu' }), btn = el('button', { type: 'button', className: 'tidyMenuBtn', textContent: label, title }), box = el('div', { className: 'tidyPop quickPop', hidden: true });
      const set = open => { box.hidden = !open; wrap.classList.toggle('open', open); };
      btn.onclick = e => { e.stopPropagation(); set(box.hidden); };
      document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) set(false); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
      wrap.append(btn, box); return { wrap, box, set };
    };
    const pinBtn = el('button', { id: 'quickPin', type: 'button', textContent: '📌 Khoá', title: 'Bấm một khớp rồi bấm để khoá / mở khoá (phím O)' });
    pinBtn.onclick = () => { $('pinSelBtn2').click(); pinBtn.blur(); };
    const pinSeg = el('div', { className: 'seg quickSeg' }, [pinBtn]);
    const hand = pop('✋ Bàn tay ▾', 'Dáng bàn tay tại mốc này');
    hand.box.append(...$('handCard').querySelector('.stack').children);
    $('applyPreset')?.addEventListener('click', () => hand.set(false));
    const reset = pop('↺ Reset ▾', 'Đưa tay/chân hoặc cả tư thế về gốc, mở khoá');
    for (const [id, t] of [['independentResetLimb', 'Reset tay / chân đang chọn'], ['independentResetPose', 'Reset tư thế'], ['clearPins', 'Mở khoá tất cả']]) {
      const src = $(id); if (!src) continue;
      const b = el('button', { type: 'button', textContent: t, title: src.title || t }); b.dataset.src = id;
      b.onclick = () => { src.click(); reset.set(false); }; reset.box.append(b);
    }
    const quick = el('div', { id: 'amsQuick', className: 'quickRow' }, [pinSeg, hand.wrap, reset.wrap]);
    more.after(quick);
    setInterval(() => {
      const src = $('pinSelBtn2'), on = src.classList.contains('on');
      pinBtn.disabled = src.disabled; pinBtn.classList.toggle('on', on);
      const t = on ? '🔓 Mở khoá' : '📌 Khoá'; if (pinBtn.textContent !== t) pinBtn.textContent = t;
      pinBtn.title = src.disabled ? 'Bấm một khớp trước rồi bấm Khoá (phím O)' : src.textContent.trim() + ' (phím O)';
      for (const b of reset.box.children) b.disabled = $(b.dataset.src)?.disabled;
    }, 200);
  }
}

// ---------- RC21.65 · Bỏ icon / emoji khỏi chữ giao diện (giữ ▶ ◀ ◆ và ✖ ⚠ ✔ có nghĩa) ----------
{
  const KEEP = new Set(['▶', '◀', '✖', '⚠', '✔']);
  const RX = /(\p{Extended_Pictographic})️?(‍\p{Extended_Pictographic}️?)*/gu;
  const SKIP = 'TEXTAREA,PRE,SCRIPT,STYLE,CODE';
  const clean = t => t.replace(RX, m => KEEP.has(m[0]) ? m : '').replace(/^\s+(?=\S)/, m => m.includes('\n') ? m : '').replace(/ {2,}/g, ' ');
  const fix = node => {
    if (node.nodeType !== 3) return;
    const p = node.parentElement; if (!p || p.closest(SKIP) || p.closest('#jsonReport,.noStrip')) return;
    const t = node.nodeValue; if (!RX.test(t)) return; RX.lastIndex = 0;
    const c = clean(t);
    // nút chỉ có icon (vd ⏮): giữ nguyên để khỏi thành nút trống
    if (!c.trim() && !(p.textContent.replace(t, '').trim())) return;
    if (c !== t) node.nodeValue = c;
  };
  const walk = root => { if (root.nodeType === 3) return fix(root); const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) fix(n); };
  walk(document.body);
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') fix(m.target); else for (const n of m.addedNodes) walk(n); } })
    .observe(document.body, { subtree: true, childList: true, characterData: true });
}

// RC21.147 · Nhiều camera (RC21.66) chuyển sang cam-ui.js và cam-cuts.js.

// RC21.67 · Lưu lên Google Drive (nút "Drive" cạnh "Lưu JSON")
import("./drive-sync.js").then(m => m.installDriveUI(E)).catch(e => console.error("Drive:", e));
