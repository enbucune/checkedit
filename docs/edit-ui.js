// RC21.62 · Giao diện dễ dùng (đợt 1). Chỉ sắp xếp lại + đặt tên rõ, không đổi tính năng có sẵn.
// 1. Thanh "Đang chỉnh": nhân vật › khớp · frame · chế độ (Xoay / IK, tự đổi theo khớp) · báo "chưa ghi key".
// 2. Hàng phát: lùi / tới 1 frame, nhãn Key trước / Key sau, "🔁 Lặp nhịp này" (lặp ±0,5 s quanh mốc, 0,5×).
// 3. Nút "🤖 GPT dựng cảnh" mở Bảng JSON. Nút gốc giữ nguyên id nên phím tắt và test cũ vẫn chạy.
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
#gptBtn{background:#2b6b4f;border-color:#3d9a72;color:#fff;font-weight:600}
` }));

  // ---------- Thanh "Đang chỉnh" ----------
  const autoBox = el('input', { type: 'checkbox', checked: localStorage.getItem('ams.editAutoMode') !== '0' });
  autoBox.onchange = () => localStorage.setItem('ams.editAutoMode', autoBox.checked ? '1' : '0');
  const chip = el('span', { className: 'chip' }), path = el('span', { className: 'path' }), when = el('span', { className: 'when' });
  const segRot = el('button', { textContent: '⟳ Xoay khớp', title: 'Xoay khớp đang chọn bằng vòng xoay (phím 2)' });
  const segIK = el('button', { textContent: '✋ IK kéo', title: 'Kéo cổ tay / cổ chân, cả tay / chân đi theo (phím 8)' });
  const segMove = el('button', { textContent: '✥ Di chuyển', title: 'Dời cả nhân vật / vật thể (phím 3)' });
  const saveNow = el('button', { textContent: '◆ Ghi key (K)', title: 'Ghi phần vừa chỉnh thành key tại mốc này' });
  const unsaved = el('span', { className: 'unsaved', hidden: true }, ['● Có chỉnh sửa chưa ghi', saveNow]);
  const bar = el('div', { id: 'editBar', hidden: true }, [
    el('div', { className: 'who' }, [chip, path, when]),
    el('div', { className: 'modeRow' }, [el('span', { className: 'seg' }, [segRot, segIK, segMove]),
      el('label', { className: 'auto', title: 'Chọn cổ tay / cổ chân → tự sang IK; khớp khác → Xoay khớp. Bấm nút chế độ để chọn tay, studio nhớ cho khớp đó.' }, [autoBox, 'Tự đổi chế độ']), unsaved]),
    ]);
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
  const pickMode = m => () => { const s = E.selected; if (s?.kind === 'joint') override.set(kindOf(s.name), m); applyMode(m); };
  segRot.onclick = pickMode('rotate'); segIK.onclick = pickMode('ik'); segMove.onclick = () => applyMode('move');

  let last = '';
  function refresh() {
    const p = E.project, ws = E.workspace;
    bar.hidden = !p || ws !== 'animation';
    if (bar.hidden) return;
    const s = E.selected, tool = $('tool').value, fps = E.fps, t = E.time, n = E.unsaved;
    const sig = [s?.kind, s?.actor, s?.name, s?.index, tool, Math.round(t * fps), n, autoBox.checked, E.loopWin?.[0]].join('|');
    if (sig === last) return; last = sig;
    const ac = E.actors().find(x => x.id === s?.actor);
    chip.style.background = ac?.color || (s ? 'var(--sel)' : 'var(--muted)');
    path.replaceChildren();
    if (!s) path.append('Chưa chọn · bấm vào khớp trên nhân vật');
    else if (s.kind === 'joint') path.append(ac?.name || s.actor, ' › ', el('em', { textContent: E.jointVN(s.name) }));
    else if (s.kind === 'actor') path.append(ac?.name || s.actor, ' › ', el('em', { textContent: 'cả người (gốc)' }));
    else path.append(el('em', { textContent: $('selection').textContent }));
    when.textContent = `Frame ${Math.round(t * fps)} · ${t.toFixed(2)}s`;
    for (const [b, m] of [[segRot, 'rotate'], [segIK, 'ik'], [segMove, 'move']]) b.classList.toggle('on', tool === m);
    segIK.disabled = !(s?.kind === 'joint') && tool !== 'ik';
    unsaved.hidden = !n;
    bar.querySelector('.seg').hidden = bar.querySelector('.auto').hidden = !s && !n; // chưa chọn gì → chỉ hiện 1 dòng hướng dẫn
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

  // ---------- Thanh trên: tên rõ nghĩa + GPT ----------
  const up = document.querySelector('label[for="upload"]');
  if (up) { up.textContent = '📂 Mở project'; up.title = 'Mở file project .json đã tải về'; }
  const dl = $('download');
  if (dl) { dl.textContent = '⬇ Tải project'; dl.title = 'Tải file project .json về máy (khác với ◆ Ghi key: ghi tư thế vào timeline)'; }
  const jb = $('jsonBtn');
  if (jb) {
    const g = el('button', { id: 'gptBtn', textContent: '🤖 GPT dựng cảnh', title: 'Bước 1: Chép hướng dẫn → dán cho GPT kèm mô tả cảnh. Bước 2: dán mảng lệnh GPT trả về → Chạy. Bước 3: chép báo cáo gửi lại GPT nếu có ✖' });
    g.onclick = () => { jb.click(); g.blur(); };
    jb.before(g);
  }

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
