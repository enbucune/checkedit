// RC21.62 · Giao diện dễ dùng (đợt 1). Chỉ sắp xếp lại + đặt tên rõ, không đổi tính năng có sẵn.
// 1. Thanh "Đang chỉnh": nhân vật › khớp · frame · chế độ (Xoay / IK, tự đổi theo khớp) · báo "chưa ghi key".
// 2. Hàng phát: lùi / tới 1 frame, nhãn Key trước / Key sau, "🔁 Lặp nhịp này" (lặp ±0,5 s quanh mốc, 0,5×).
// 3. (RC21.68: đã bỏ nút "GPT dựng cảnh"; Bảng JSON vẫn mở bằng nút { } JSON.)
const E = globalThis.__amsEdit;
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
  const kindOf = n => n.replace(/^[LR]_/, '');
  function wantMode(s, cur) {
    if (!s || s.kind !== 'joint' || /^acc:/.test(s.name)) return null;
    const k = kindOf(s.name);
    if (override.has(k)) return override.get(k);
    if (/^(wrist|ankle)$/.test(k)) return 'ik';
    if (cur === 'ik' && /^(hips|spine|chest|neck|head|elbow|knee)$/.test(k)) return null; // IK cũng kéo được các khớp này
    return 'rotate';
  }
  let pointerDown = false, pending = null;
  addEventListener('pointerdown', () => { pointerDown = true; }, true);
  addEventListener('pointerup', () => { pointerDown = false; if (pending) { const f = pending; pending = null; setTimeout(f, 0); } }, true);
  function applyMode(m) { if (m && $('tool').value !== m) E.setTool(m); }
  E.onSelect = s => {
    if (!autoBox.checked || E.workspace !== 'animation') return;
    const cur = $('tool').value; if (cur !== 'rotate' && cur !== 'ik') return; // Camera / Di chuyển / Co giãn: để người dùng tự quyết
    const m = wantMode(s, cur); if (!m || m === cur) return;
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

// ---------- RC21.66 · Nhiều camera: mỗi cam có key riêng, nút BẬT / TẮT chuyển cam theo mốc thời gian ----------
// project.cameraRig={cams:[{id,name,keys}],cuts:[[t,camId]],edit}. Cam đang BẬT ở đầu phát = cam lên hình (bản dựng).
if (E) {
  document.head.append(el('style', { id: 'camRigCss', textContent: `
#camRigGroup{display:none}
body[data-workspace=film] #camRigGroup{display:block}
#camRigCard .rows{display:grid;gap:5px}
#camRigCard .row{display:grid;grid-template-columns:54px minmax(0,1fr) auto;gap:5px;align-items:center;padding:4px;border:1px solid var(--line);border-radius:7px}
#camRigCard .row.edit{border-color:var(--accent);background:#4aa3ff14}
#camRigCard .row button{padding:3px 8px;font-size:12px;min-width:0}
#camRigCard .onoff{font-weight:700;background:var(--panel2);color:var(--muted)}
#camRigCard .onoff.on{background:#1f9d55;border-color:#2ecc71;color:#fff}
#camRigCard .name{text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#camRigCard .name small{color:var(--muted);font-weight:400;margin-left:4px}
#camRigCard .bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px}
#camRigCard .bar label{display:inline-flex;gap:4px;align-items:center;font-size:12px}
#camRigCard .cuts{display:grid;gap:3px;margin-top:6px;font-size:12px}
#camRigCard .cut{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center}
#camRigCard .cut button{padding:1px 7px;font-size:11px}
#camRigCard .cut.now{color:var(--sel);font-weight:600}
#camRigCard .hint{font-size:11px;color:var(--muted);margin-top:6px}
#camRigCard .span{grid-column:1/-1;display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted);padding:0 2px;font-variant-numeric:tabular-nums}
#camRigCard .span .on{flex:1;min-width:0}
#camRigCard .span button{padding:1px 7px;font-size:11px}
#camRigCard .keyBtn{background:var(--key);border-color:var(--key);color:#fff;font-weight:600}
#camRigCard .span b{color:#7ee2a8;font-weight:600}
#camRigCard .cut{grid-template-columns:72px minmax(0,1fr) auto}
#camRigCard .cut input{width:72px;padding:2px 4px;font-size:12px}
#camRigCard .cut span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#camCutRow canvas{height:22px;cursor:pointer}
#camCutRow[hidden]{display:none}
` }));
  const tab = document.querySelector('.tabbody>.tab[data-tab="edit"]');
  const card = el('div', { className: 'card', id: 'camRigCard' });
  const group = el('details', { className: 'rc2Group', id: 'camRigGroup', open: true }, [el('summary', { textContent: 'Nhiều camera' }), card]);
  tab?.prepend(group);
  const rows = el('div', { className: 'rows' }), cuts = el('div', { className: 'cuts' });
  const addBtn = el('button', { id: 'camRigAdd', textContent: '+ Thêm cam', title: 'Thêm một góc quay mới, lấy đúng góc đang nhìn' });
  const prog = el('input', { type: 'checkbox', id: 'camRigProgram', checked: true });
  const progLbl = el('label', { title: 'Bật: màn hình hiện cam đang BẬT theo từng mốc (bản dựng). Tắt: chỉ xem cam đang sửa.' }, [prog, 'Xem bản dựng']);
  const hint = el('div', { className: 'hint', textContent: 'Bấm tên cam để xem và chỉnh key của cam đó. Đưa đầu phát tới mốc cần chuyển rồi bấm TẮT của cam muốn lên hình để BẬT nó.' });
  card.append(rows, el('div', { className: 'bar' }, [addBtn, progLbl]), cuts, hint);

  const fr = t => Math.round(t * E.fps);
  const sameFrame = (a, b) => fr(a) === fr(b);
  const rig = () => E.project?.cameraRig;
  const keyOf = (t, v) => [t, v[0], v[1], v[2], 'smooth', v[3], v[4], v[5], v[6]];
  const camName = id => rig()?.cams.find(c => c.id === id)?.name || id;
  const nextId = r => { let n = 1; while (r.cams.some(c => c.id === 'cam' + n)) n++; return 'cam' + n; };

  addBtn.onclick = () => {
    if (!E.project) return;
    const t = Math.round(E.time * E.fps) / E.fps, v = E.viewNow();
    const ok = E.mutate(p => {
      if (!p.cameraRig) p.cameraRig = { cams: [{ id: 'cam1', name: 'Cam 1', keys: [] }], cuts: [[0, 'cam1']], edit: 'cam1' };
      const r = p.cameraRig, id = nextId(r), old = r.cams.find(x => x.id === r.edit);
      if (old) old.keys = p.cameraKeys;
      p.cameraKeys = [keyOf(t, v)];
      r.cams.push({ id, name: 'Cam ' + id.slice(3), keys: [] });
      r.edit = id;
    }, 'Đã thêm cam mới · chỉnh góc rồi bấm K để ghi key cho cam này');
    if (ok) { E.rigProgram = false; render(); }
  };
  prog.onchange = () => { E.rigProgram = prog.checked; render(); };

  const toggle = id => {
    const r = rig(); if (!r) return;
    const t = Math.round(E.time * E.fps) / E.fps, live = E.liveCam(t);
    if (live === id) {
      const at = (r.cuts || []).findIndex(c => sameFrame(c[0], t) && c[1] === id);
      if (at < 0) { status(camName(id) + ' đang BẬT. Bấm TẮT của cam khác để chuyển sang cam đó.'); return; }
      E.mutate(p => p.cameraRig.cuts.splice(at, 1), 'Đã bỏ chuyển sang ' + camName(id) + ' tại ' + t.toFixed(2) + ' s');
    } else {
      E.mutate(p => { const c = p.cameraRig; c.cuts = (c.cuts || []).filter(x => !sameFrame(x[0], t)); c.cuts.push([t, id]); c.cuts.sort((a, b) => a[0] - b[0]); },
        'Từ ' + t.toFixed(2) + ' s lên hình ' + camName(id));
    }
    E.rigProgram = true; render();
  };
  const remove = id => {
    const r = rig(); if (!r || r.cams.length < 2) return;
    const name = camName(id);
    if (!confirm('Xoá ' + name + ' và mọi key của nó?')) return;
    E.mutate(p => {
      const c = p.cameraRig;
      if (c.edit === id) {
        const next = c.cams.find(x => x.id !== id);
        if (next) { p.cameraKeys = next.keys || []; next.keys = []; c.edit = next.id; }
      }
      c.cams = c.cams.filter(x => x.id !== id); c.cuts = (c.cuts || []).filter(x => x[1] !== id);
      if (c.cams.length === 1) { delete p.cameraRig; }
    }, 'Đã xoá ' + name);
    render();
  };
  const rename = id => {
    const n = prompt('Tên cam', camName(id)); if (!n || !n.trim()) return;
    E.mutate(p => { p.cameraRig.cams.find(c => c.id === id).name = n.trim().slice(0, 24); }, 'Đã đổi tên cam'); render();
  };

  const segments = () => {
    const p = E.project, r = p?.cameraRig; if (!r) return [];
    const list = (r.cuts || []).filter(c => r.cams.some(x => x.id === c[1])).slice().sort((a, b) => a[0] - b[0]);
    let cur = r.cams[0].id, start = 0; const out = [];
    for (const [t, id] of list) { if (t <= 1e-6) { cur = id; continue; } if (t >= p.duration) break; if (id === cur) continue; out.push([start, t, cur]); start = t; cur = id; }
    out.push([start, p.duration, cur]); return out;
  };
  const moveCut = (from, id, to) => {
    to = Math.max(0, Math.min(E.duration, Math.round(to * E.fps) / E.fps));
    if (sameFrame(from, to)) return;
    E.mutate(q => { const c = q.cameraRig; c.cuts = c.cuts.filter(x => !(sameFrame(x[0], from) && x[1] === id) && !sameFrame(x[0], to)); c.cuts.push([to, id]); c.cuts.sort((a, b) => a[0] - b[0]); },
      'Key chuyển ' + camName(id) + ': ' + from.toFixed(2) + ' s → ' + to.toFixed(2) + ' s');
  };
  let sig = '';
  const render = () => {
    const p = E.project, r = p?.cameraRig;
    const t = E.time, live = r ? E.liveCam(t) : null;
    const s = JSON.stringify([E.workspace, !!r, r && r.cams.map(c => [c.id, c.name, c.id === r.edit ? p.cameraKeys.length : c.keys.length]), r?.edit, r?.cuts, live, fr(t), E.rigProgram]);
    if (s === sig) return; sig = s;
    prog.checked = E.rigProgram; progLbl.hidden = !r;
    if (!r) {
      const k1 = el('button', { className: 'keyBtn', textContent: 'Ghi key', title: 'Ghi góc đang nhìn thành key camera tại mốc hiện tại (K)' });
      k1.onclick = () => $('camKey')?.click();
      rows.replaceChildren(el('div', { className: 'row edit' }, [el('button', { className: 'onoff on', textContent: 'BẬT', disabled: true }), el('span', { className: 'name', textContent: 'Cam 1' }, [el('small', { textContent: (p?.cameraKeys?.length || 0) + ' key' })]), k1]));
      cuts.replaceChildren(); return;
    }
    rows.replaceChildren(...r.cams.map(c => {
      const on = live === c.id, n = c.id === r.edit ? p.cameraKeys.length : c.keys.length;
      const b = el('button', { className: 'onoff' + (on ? ' on' : ''), textContent: on ? 'BẬT' : 'TẮT', title: on ? 'Cam này đang lên hình ở mốc hiện tại' : 'Bấm để lên hình cam này từ mốc hiện tại' });
      b.onclick = () => toggle(c.id);
      const nm = el('button', { className: 'name', title: c.id === r.edit ? 'Đang chỉnh key của ' + c.name + ' (viền sáng)' : 'Xem và chỉnh key của ' + c.name }, [c.name, el('small', { textContent: n + ' key' })]);
      nm.onclick = () => { if (E.rigSwap(c.id)) { E.rigProgram = false; render(); status('Đang xem ' + c.name + ' · kéo góc rồi bấm K để ghi key'); } };
      const rn = el('button', { textContent: 'Đổi tên' }); rn.onclick = () => rename(c.id);
      const del = el('button', { textContent: 'Xoá', disabled: r.cams.length < 2 }); del.onclick = () => remove(c.id);
      const segs = segments().filter(x => x[2] === c.id);
      const kb = el('button', { className: 'keyBtn', textContent: 'Ghi key', title: 'Ghi góc đang nhìn thành key của ' + c.name + ' tại mốc hiện tại' });
      kb.onclick = () => { if (E.keyCam(c.id)) render(); };
      const onTxt = el('span', { className: 'on' }, segs.length ? [el('b', { textContent: 'Bật ' }), segs.map(x => x[0].toFixed(2) + '–' + x[1].toFixed(2) + ' s').join(', ')] : ['Tắt cả cảnh']);
      const span = el('div', { className: 'span' }, [onTxt, rn, del]);
      return el('div', { className: 'row' + (c.id === r.edit ? ' edit' : '') }, [b, nm, kb, span]);
    }));
    const list = (r.cuts || []).slice().sort((a, b) => a[0] - b[0]);
    if (!list.some(c => c[0] <= 1e-6)) list.unshift([0, r.cams[0].id]);
    cuts.replaceChildren(el('div', { textContent: list.length ? 'Key bật / tắt cam (giây):' : 'Chưa có key bật cam · đang lên hình ' + r.cams[0].name + ' cả cảnh' }),
      ...list.map(([ct, id]) => {
        const x = el('button', { textContent: 'Bỏ', title: 'Bỏ key chuyển cam này' });
        x.onclick = () => E.mutate(q => { q.cameraRig.cuts = q.cameraRig.cuts.filter(c => !(sameFrame(c[0], ct) && c[1] === id)); }, 'Đã bỏ key chuyển cam');
        const tIn = el('input', { type: 'number', min: 0, max: E.duration, step: (1 / E.fps).toFixed(4), value: ct.toFixed(2), title: 'Giây bật cam (sửa để dời key)' });
        tIn.onchange = () => { const v = parseFloat(tIn.value); if (Number.isFinite(v)) moveCut(ct, id, v); else tIn.value = ct.toFixed(2); };
        const prev = E.liveCam(ct - 1 / E.fps), txt = ct <= 1e-6 || prev === id ? 'BẬT ' + camName(id) : 'TẮT ' + camName(prev) + ' · BẬT ' + camName(id);
        const go = el('span', { textContent: txt, style: 'cursor:pointer', title: 'Tới mốc này' }); go.onclick = () => E.seek(ct);
        return el('div', { className: 'cut' + (sameFrame(ct, t) ? ' now' : '') }, [tIn, go, x]);
      }));
  };
  setInterval(render, 150);

  // hàng timeline "Bật / tắt cam": dải màu = cam đang lên hình, hình thoi = key bật cam; bấm để tua, kéo hình thoi để dời key
  const COLORS = ['#3d8bfd', '#2ecc71', '#f39c12', '#e05cff', '#ff5d6c', '#1abc9c', '#c0a060', '#8e9bff'];
  const lanes = $('scopeLanes'), cv = el('canvas', { title: 'Bấm để tua · kéo hình thoi để dời key bật cam' });
  const rowBtn = el('button', { textContent: 'Bật / tắt cam', title: 'Mỗi hình thoi là một key bật cam' });
  const row = el('div', { className: 'scopeRow', id: 'camCutRow', hidden: true }, [rowBtn, cv]);
  lanes?.after(row);
  let drag = null, psig = '';
  const tOf = e => { const b = cv.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * E.duration; };
  const paint = () => {
    const r = rig(), show = !!r && E.workspace === 'film' && lanes && !lanes.hidden;
    document.body.classList.toggle('multicam', !!r);
    row.hidden = !show; if (!show) return;
    const w = cv.clientWidth, h = cv.clientHeight, s = JSON.stringify([w, h, fr(E.time), r.cuts, r.cams.map(c => c.name), E.duration, drag?.to]);
    if (!w || s === psig) return; psig = s;
    const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#101923'; g.fillRect(0, 0, w, h);
    const X = t => t / E.duration * w, idx = id => r.cams.findIndex(c => c.id === id);
    g.font = '11px system-ui,sans-serif'; g.textBaseline = 'middle';
    for (const [a, b, id] of segments()) {
      g.fillStyle = COLORS[idx(id) % COLORS.length] + '55'; g.fillRect(X(a), 3, X(b) - X(a), h - 6);
      const name = camName(id); if (X(b) - X(a) > g.measureText(name).width + 14) { g.fillStyle = '#e6eef8'; g.fillText(name, X(a) + 9, h / 2); }
    }
    const keys = (r.cuts || []).slice(); if (!keys.some(c => c[0] <= 1e-6)) keys.push([0, r.cams[0].id]);
    for (const [t, id] of keys) {
      const x = Math.max(5, Math.min(w - 5, X(drag && sameFrame(drag.from, t) && drag.id === id ? drag.to : t)));
      g.fillStyle = COLORS[idx(id) % COLORS.length]; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(x, 3); g.lineTo(x + 5, h / 2); g.lineTo(x, h - 3); g.lineTo(x - 5, h / 2); g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = '#ff5d6c'; g.fillRect(X(E.time) - 1, 0, 2, h);
  };
  cv.onpointerdown = e => {
    const r = rig(); if (!r) return;
    const b = cv.getBoundingClientRect(), t = tOf(e), tol = 7 / b.width * E.duration;
    const hit = (r.cuts || []).map(c => [Math.abs(c[0] - t), c]).sort((a, b) => a[0] - b[0])[0];
    if (hit && hit[0] < tol) { drag = { from: hit[1][0], id: hit[1][1], to: hit[1][0] }; cv.setPointerCapture(e.pointerId); E.seek(hit[1][0]); }
    else E.seek(Math.round(t * E.fps) / E.fps);
  };
  cv.onpointermove = e => { if (drag) { drag.to = Math.round(tOf(e) * E.fps) / E.fps; paint(); } };
  cv.onpointerup = () => { if (!drag) return; const d = drag; drag = null; psig = ''; if (!sameFrame(d.from, d.to)) { moveCut(d.from, d.id, d.to); E.seek(d.to); } };
  const loop = () => { paint(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}

// RC21.67 · Lưu lên Google Drive (nút "Drive" cạnh "Lưu JSON")
import("./drive-sync.js").then(m => m.installDriveUI(E)).catch(e => console.error("Drive:", e));
