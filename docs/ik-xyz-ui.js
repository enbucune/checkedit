// RC21.77 · Hộp "IK X Y Z" nổi trên khung 3D (Animation Studio).
// - Khoá trục khi kéo chấm IK: Tự do / X / Y / Z, chọn được 2 trục cùng lúc (mặt phẳng) (engine.js lockHit đọc globalThis.__amsIKAxis).
// - Cổ tay / cổ chân: ô X Y Z (cm, toạ độ thế giới, sàn = Y 0). Đổi một ô thì chỉ trục đó đổi, hai trục kia giữ nguyên.
// - Khớp khác (hông, vai, thân, cổ, đầu, khuỷu, gối): ô Xoay X Y Z (độ), nút − / +, kéo chuột trên chữ ⟲X ⟲Y ⟲Z.
//   Ghi qua nút "Áp dụng IK tại key này" có sẵn (thẻ IK chính xác), nên giữ hướng bàn tay/chân, giới hạn khớp và Ctrl+Z.
const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit;
const VN = { L_wrist: 'Tay trái', R_wrist: 'Tay phải', L_ankle: 'Chân trái', R_ankle: 'Chân phải' };
const AX = ['x', 'y', 'z'];

function css() {
  const s = document.createElement('style');
  s.textContent = `#ikXyz{position:absolute;left:52px;bottom:12px;z-index:6;background:rgba(20,16,33,.92);border:1px solid #342e4a;border-radius:8px;padding:6px 8px;font:12px system-ui;color:#dbd6f0;display:flex;flex-direction:column;gap:5px;min-width:210px}
#ikXyz[hidden]{display:none}#ikXyz .t{color:#978fb4}#ikXyz .r{display:flex;gap:4px;align-items:center}
#ikXyz button{padding:2px 7px;min-width:26px}#ikXyz button.on{background:#6d50d4;color:#fff;border-color:#6d50d4}
#ikXyz input{width:64px;text-align:right}#ikXyz .ax{width:12px;font-weight:600}#ikXyz .ax.x{color:#ff6b6b}#ikXyz .ax.y{color:#6bdc6b}#ikXyz .ax.z{color:#9982f6}#ikXyz .scrub{width:22px;cursor:ew-resize;user-select:none;touch-action:none}`;
  document.head.append(s);
}

function build() {
  const host = document.querySelector('.viewport') || $('view')?.parentElement;
  if (!host || $('ikXyz')) return null;
  const box = document.createElement('div'); box.id = 'ikXyz'; box.hidden = true;
  box.innerHTML = `<div class="r"><span class="t" id="ikXyzTitle" style="flex:1">IK</span><button id="ikXyzFold" title="Thu gọn / mở hộp IK">▾</button></div><div id="ikXyzBody">
  <div class="r" title="Chọn 1 trục: chỉ chạy dọc trục đó · chọn 2 trục (ví dụ X + Y): chạy trong mặt phẳng 2 trục, trục còn lại đứng yên"><span class="t">Kéo theo</span>
   <button data-ax="">Tự do</button><button data-ax="x">X</button><button data-ax="y">Y</button><button data-ax="z">Z</button></div>
  <div id="ikXyzRows">${AX.map((a, i) => `<div class="r"><span class="ax ${a}">${a.toUpperCase()}</span><button data-step="${i},-1" title="Lùi 1 cm (Shift: 5 cm)">−</button><input id="ikXyz${i}" type="number" step="0.5" aria-label="${a.toUpperCase()} (cm)"><button data-step="${i},1" title="Tiến 1 cm (Shift: 5 cm)">+</button><span class="t">cm</span></div>`).join('')}</div>
  <div id="ikRotRows">${AX.map((a, i) => `<div class="r"><span class="ax ${a} scrub" data-scrub="${i}" title="Kéo chuột sang trái / phải trên chữ này để xoay (Shift: chậm)">⟲${a.toUpperCase()}</span><button data-rot="${i},-1" title="Xoay −2° (Shift: −10°)">−</button><input id="ikRot${i}" type="number" step="1" aria-label="Xoay ${a.toUpperCase()} (độ)"><button data-rot="${i},1" title="Xoay +2° (Shift: +10°)">+</button><span class="t">°</span></div>`).join('')}</div>
  <div class="t" id="ikXyzInfo"></div></div>`;
  host.append(box);
  // gọn: bấm ▾ để thu hộp lại chỉ còn tên khớp (nhớ trên máy)
  const fold = on => { $('ikXyzBody').hidden = on; $('ikXyzFold').textContent = on ? '▸' : '▾'; localStorage.setItem('ams-ik-fold', on ? '1' : '0'); };
  $('ikXyzFold').onclick = () => { fold(!$('ikXyzBody').hidden); $('ikXyzFold').blur(); }; fold(localStorage.getItem('ams-ik-fold') === '1');
  return box;
}

const cur = () => { const s = E()?.selected; return s?.kind === 'joint' && s.actor && !String(s.actor).startsWith('@') ? s : null; };
const endJoint = s => s && /^[LR]_(wrist|ankle)$/.test(s.name) ? s.name : null;
function worldCm(g) { g.updateWorldMatrix?.(true, false); const m = g.matrixWorld.elements; return [m[12], m[13], m[14]].map(v => v * 100); }
const info = t => { $('ikXyzInfo').textContent = t; };

function setAxisLock(a) {
  // RC21.111 · chọn được 1 hoặc 2 trục: 1 trục = chạy dọc trục, 2 trục = chạy trong mặt phẳng 2 trục đó (trục thứ ba đứng yên)
  a = a ? [...new Set(a)].filter(c => 'xyz'.includes(c)).sort().join('') : '';
  if (a.length === 3) a = '';
  globalThis.__amsIKAxis = a || null;
  for (const b of document.querySelectorAll('#ikXyz [data-ax]')) b.classList.toggle('on', b.dataset.ax ? a.includes(b.dataset.ax) : !a);
}

// Đặt toạ độ (cm) cho một trục rồi áp dụng IK tại key hiện tại.
function applyAxis(i, cm) {
  const e = E(), s = cur(), j = endJoint(s);
  if (!e || !j || !Number.isFinite(cm)) return;
  if (e.playing) e.play();
  if (e.unsaved) e.commit(); // phần kéo dở chưa bấm K: ghi luôn để không bị mất
  $('rc5Limb').value = j; $('rc5Read').click();
  const pos = [0, 1, 2].map(k => Number($('rc5Pos' + k).value));
  pos[i] = cm / 100;
  pos.forEach((v, k) => { $('rc5Pos' + k).value = +v.toFixed(5); });
  $('rc5Apply').click();
  info($('rc5IKInfo')?.textContent || '');
  refresh(true);
}

// Xoay khớp đang chọn qua 3 thanh "Xoay" có sẵn ở thẻ Khớp: input = xem trước, change = ghi key (Auto-key).
const rotRanges = () => [...($('inspector')?.querySelectorAll('.slrow input[type=range]') || [])].slice(0, 3);
function setRot(i, deg, commit) {
  const r = rotRanges()[i]; if (!r) return;
  if (E()?.playing) E().play();
  r.value = String(deg); r.dispatchEvent(new Event('input', { bubbles: true }));
  if (commit) r.dispatchEvent(new Event('change', { bubbles: true }));
  $('ikRot' + i).value = (+r.value).toFixed(1);
}
let scrubbing = false;

let last = '';
function refresh(force = false) {
  const e = E(), box = $('ikXyz'); if (!e || !box) return;
  const s = cur(), show = e.workspace === 'animation' && !!s;
  box.hidden = !show; if (!show) return;
  const j = endJoint(s);
  $('ikXyzTitle').textContent = 'IK · ' + s.actor + ' · ' + (VN[j] || e.jointVN?.(s.name) || s.name);
  $('ikXyzRows').hidden = !j;
  const rr = rotRanges(); $('ikRotRows').hidden = !!j || rr.length < 3;
  if (!j && !scrubbing) rr.forEach((r, k) => { if (document.activeElement !== $('ikRot' + k)) $('ikRot' + k).value = (+r.value).toFixed(1); });
  if (!j) { if (force || last !== s.name) info('Xoay: gõ số, bấm − / +, hoặc kéo chuột trên chữ ⟲X ⟲Y ⟲Z'); last = s.name; return; }
  const v = worldCm(s.g), focused = document.activeElement?.id?.startsWith('ikXyz');
  if (!focused) v.forEach((x, k) => { $('ikXyz' + k).value = x.toFixed(1); });
  if (force || last !== j) info('Toạ độ thế giới · sàn là Y = 0 · Enter để ghi'); last = j;
}

function wire() {
  for (const b of document.querySelectorAll('#ikXyz [data-ax]')) b.onclick = () => { const cur = globalThis.__amsIKAxis || '', x = b.dataset.ax; setAxisLock(!x ? '' : cur.includes(x) ? cur.replace(x, '') : cur.length >= 2 ? cur.slice(1) + x : cur + x); b.blur(); }; /* bấm X rồi Y = khoá mặt phẳng XY; bấm lại để bỏ; chọn trục thứ 3 thì bỏ trục chọn trước */
  for (const b of document.querySelectorAll('#ikXyz [data-step]')) b.onclick = ev => {
    const [i, dir] = b.dataset.step.split(',').map(Number), s = cur(); if (!endJoint(s)) return;
    applyAxis(i, worldCm(s.g)[i] + dir * (ev.shiftKey ? 5 : 1));
  };
  for (let i = 0; i < 3; i++) {
    const n = $('ikXyz' + i);
    // phím gõ trong ô không lọt ra phím tắt của studio; Enter / rời ô / mũi tên của ô số = ghi
    n.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') n.blur(); if (ev.key === 'Escape') { n.dataset.skip = '1'; n.blur(); setTimeout(() => { delete n.dataset.skip; refresh(true); }); } });
    n.addEventListener('change', () => { if (n.dataset.skip) { delete n.dataset.skip; return; } applyAxis(i, Number(n.value)); });
  }
  for (const b of document.querySelectorAll('#ikXyz [data-rot]')) b.onclick = ev => {
    const [i, dir] = b.dataset.rot.split(',').map(Number), r = rotRanges()[i]; if (!r) return;
    setRot(i, +r.value + dir * (ev.shiftKey ? 10 : 2), true);
  };
  for (let i = 0; i < 3; i++) {
    const n = $('ikRot' + i);
    n.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') n.blur(); });
    n.addEventListener('change', () => { if (Number.isFinite(+n.value)) setRot(i, +n.value, true); });
  }
  for (const h of document.querySelectorAll('#ikXyz [data-scrub]')) h.addEventListener('pointerdown', ev => {
    const i = +h.dataset.scrub, r = rotRanges()[i]; if (!r) return;
    ev.preventDefault(); h.setPointerCapture(ev.pointerId); scrubbing = true;
    const x0 = ev.clientX, v0 = +r.value;
    const move = e => setRot(i, +(v0 + (e.clientX - x0) * (e.shiftKey ? .1 : .5)).toFixed(1), false);
    const up = e => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); scrubbing = false; setRot(i, +rotRanges()[i].value, true); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  });
  setAxisLock(null);
  setInterval(refresh, 200); refresh(true);
}

css(); if (build()) wire();
