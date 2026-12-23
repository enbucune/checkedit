// RC21.135 · Chỉnh sâu dáng đi / chạy ngay trong nhóm "Chuyển động": Tay · Chân · Tư thế.
// - Đầu phát đang nằm trong một đoạn đi / chạy của nhân vật đang chọn: kéo thanh là đoạn đó đổi ngay (một lần kéo = một bước hoàn tác).
//   Giờ bắt đầu, giờ kết thúc và điểm đến đứng yên, những gì ở sau không bị dời.
// - Chưa có đoạn nào ở đó: thông số được giữ lại cho lần bấm "Thêm tại mốc này" kế tiếp.
import { GAIT_CONTROLS, GAIT_STYLES, gaitRange, resolveGait } from './gait.js';
import { gaitNoteAt, gaitEdited, retuneGait } from './library.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, KINDS = { walk: 'Đi bộ', run: 'Chạy' };
const GROUPS = [['arm', 'Tay'], ['leg', 'Chân'], ['body', 'Tư thế']];
const next = { walk: {}, run: {} }; // thông số cho lần thêm kế tiếp
let group = localStorage.getItem('ams-gait-group') || 'arm', linked = localStorage.getItem('ams-gait-link') !== '0';
let mode = { kind: null, note: null, locked: false }, sig = '', editing = null, frame = 0, loop = null, checked = { key: '', edited: false }, force = false, adding = false, fineFor = '';
const say = t => { $('status').textContent = t; };
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

function css() {
  const s = document.createElement('style');
  s.textContent = `#gtBox{display:grid;gap:7px;padding:8px;border:1px solid var(--line);border-radius:8px;background:rgba(0,0,0,.14)}#gtBox[hidden]{display:none}
#gtHead{display:flex;gap:6px;align-items:center;justify-content:space-between;font-size:12px;font-weight:600;color:var(--text)}#gtHead button{flex:none;width:auto;min-height:26px;padding:3px 8px;font-size:11.5px}
#gtInfo{font-size:11.5px;line-height:1.4;color:var(--muted)}#gtInfo.warn{color:#ffcf7a}#gtInfo button{width:auto;margin-top:5px;min-height:26px;padding:3px 8px;font-size:11.5px}
#gtTabs{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}#gtTabs button{min-height:28px;padding:3px;font-size:12px}#gtTabs button.on{background:#285a82;border-color:#7fc4ff}
#gtRows{display:grid;gap:7px}.gtRow{display:grid;grid-template-columns:1fr auto;gap:1px 6px;align-items:center;font-size:12px;color:var(--muted)}.gtRow.on>span:first-child{color:#ffe06b}
.gtRow>span:last-of-type{display:flex;align-items:center;gap:3px}.gtRow input[type=number]{width:58px;min-height:24px;padding:2px 4px;text-align:right;color:var(--text)}.gtRow i{font-style:normal;width:16px;font-size:11px}
.gtRow input[type=range]{grid-column:1/-1;width:100%;margin:0;accent-color:var(--accent)}#gtLinkL{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--muted)}#gtLinkL input{width:auto;margin:0}
#gtFine>summary{cursor:pointer;font-size:12.5px;font-weight:600;color:var(--text);padding:3px 0}#gtFine[open]>summary{margin-bottom:7px}#gtIn{display:grid;gap:8px}.stack.gtTune>#motionSel,.stack.gtTune>.grid2,.stack.gtTune>#addMotion,.stack.gtTune>#motionHint{display:none}#gtOther{border-style:dashed;background:transparent;color:var(--muted)}#gtOther[hidden]{display:none}
#gtBox.off #gtTabs,#gtBox.off #gtRows,#gtBox.off #gtStyleL{opacity:.45;pointer-events:none}`;
  document.head.append(s);
}
function build() {
  const add = $('addMotion'); if (!add || !E()) return false;
  const box = document.createElement('div'); box.id = 'gtBox'; box.hidden = true;
  box.innerHTML = `<div id="gtHead"><span id="gtTitle"></span><span><button type="button" id="gtPlay" title="Phát lặp riêng đoạn này để vừa xem vừa chỉnh">▶ Xem lặp</button></span></div>
<div id="gtInfo" role="status"></div>
<label class="field" id="gtStyleL">Kiểu dáng<select id="gtStyle"></select></label>
<details id="gtFine"><summary>Chỉnh chi tiết Tay, Chân, Tư thế</summary><div id="gtIn"><div id="gtTabs">${GROUPS.map(([k, n]) => `<button type="button" data-g="${k}">${n}</button>`).join('')}</div>
<label id="gtLinkL"><input type="checkbox" id="gtLink"> Hai tay như nhau</label><div id="gtRows"></div></div></details>`;
  add.before(box); $('gtLink').checked = linked;
  const other = document.createElement('button'); other.type = 'button'; other.id = 'gtOther'; other.textContent = '＋ Thêm động tác khác'; other.hidden = true; other.onclick = () => { other.blur(); adding = true; sig = ''; refresh(); }; box.after(other); return true;
}
const values = () => mode.note ? mode.note.gait.set : next[mode.kind];
const controls = () => GAIT_CONTROLS.filter(c => c.group === group);
const shown = (c, v) => +(v[c.key] ?? c[mode.kind]).toFixed(1);
const styleOf = v => Object.keys(GAIT_STYLES).find(k => GAIT_STYLES[k][mode.kind] && same(resolveGait(mode.kind, k), v)) || '';

function rows() {
  const v = values(), list = controls().filter(c => !(linked && c.key === 'armR'));
  $('gtRows').innerHTML = list.map(c => {
    const [a, b] = gaitRange(c, mode.kind), x = shown(c, v), name = linked && c.key === 'armL' ? 'Biên độ vung tay' : c.label;
    return `<div class="gtRow" data-k="${c.key}" title="Bấm đúp vào tên để trả về tự nhiên (${c[mode.kind]}${c.unit})"><span>${name}</span><span><input type="number" min="${a}" max="${b}" step="${c.step}" value="${x}" aria-label="${name}"><i>${c.unit}</i></span><input type="range" min="${a}" max="${b}" step="${c.step}" value="${x}" aria-label="${name}"></div>`;
  }).join('');
}
function paint() {
  const v = values(), kind = mode.kind, st = $('gtStyle'), cur = styleOf(v), n = mode.note;
  $('gtTitle').textContent = n ? `Đang chỉnh: ${n.actor} · ${KINDS[kind]} ${n.t.toFixed(1)}–${n.until.toFixed(1)}s` : `Dáng ${KINDS[kind].toLowerCase()} · cho lần thêm tới`;
  st.innerHTML = Object.entries(GAIT_STYLES).filter(([, s]) => s[kind]).map(([k, s]) => `<option value="${k}">${s.label}</option>`).join('') + (cur ? '' : '<option value="">Tự chỉnh</option>'); st.value = cur;
  for (const b of $('gtTabs').children) { const g = b.dataset.g, on = GAIT_CONTROLS.some(c => c.group === g && v[c.key] !== undefined && Math.abs(v[c.key] - c[kind]) > .05); b.classList.toggle('on', g === group); b.setAttribute('aria-pressed', String(g === group)); b.textContent = GROUPS.find(x => x[0] === g)[1] + (on ? ' •' : ''); }
  $('gtLinkL').style.display = group === 'arm' ? '' : 'none';
  for (const r of $('gtRows').children) { const c = GAIT_CONTROLS.find(x => x.key === r.dataset.k), x = shown(c, v); r.classList.toggle('on', Math.abs(x - c[kind]) > .05); for (const i of r.querySelectorAll('input')) if (i !== document.activeElement || i.type === 'range') i.value = x; }
  $('gtPlay').style.display = n ? '' : 'none'; $('gtPlay').textContent = loop && E().playing ? '■ Dừng' : '▶ Xem lặp';
  $('gtBox').classList.toggle('off', mode.locked);
}
function info() {
  const el = $('gtInfo'), d = parseFloat($('mDistance')?.value); el.className = mode.locked || mode.old ? 'warn' : ''; el.textContent = '';
  if (mode.locked) {
    el.textContent = 'Đoạn này đã được sửa key bằng tay. Chỉnh dáng sẽ dựng lại cả đoạn, phần sửa tay trong đó sẽ mất (Ctrl+Z lấy lại được). ';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Vẫn chỉnh dáng'; b.onclick = () => { force = checked.key; sig = ''; refresh(); }; el.append(document.createElement('br'), b);
  } else if (mode.old) el.textContent = 'Đoạn đi / chạy ở mốc này được tạo từ bản cũ hoặc là kiểu bước cơ bản nên chưa nhớ thông số. Muốn chỉnh dáng thì xoá đoạn đó rồi thêm lại.';
  else if (mode.note) el.textContent = 'Kéo thanh là nhân vật đổi ngay. Giờ và điểm đến giữ nguyên.';
  else if (!(d >= .45)) el.textContent = 'Đi lùi hoặc nhích dưới 45 cm dùng bước cơ bản, chưa chỉnh dáng được.';
  else el.textContent = 'Chọn nhân vật, chỉnh trước rồi bấm Thêm. Hoặc thêm xong kéo tiếp, nhân vật đổi ngay.';
}
function refresh() {
  if (editing) return; const e = E(), p = e.project; if (!p || !$('gtBox')) return;
  const actor = e.selected?.actor, sel = $('motionSel').value, note = actor ? gaitNoteAt(p, actor, e.time) : null, kind = note?.motion || (KINDS[sel] ? sel : null);
  if (loop && (!e.loopWin || Math.abs(e.loopWin[0] - loop[0]) > 1e-6 || Math.abs(e.loopWin[1] - loop[1]) > 1e-6)) loop = null; // nơi khác đã đổi vòng lặp
  const now = [e.revision, actor, kind, note?.t, note?.until, $('mDistance')?.value, loop && e.playing].join('|'); if (now === sig) return;
  $('gtBox').hidden = !kind; if (!kind) { $('gtBox').parentElement.classList.remove('gtTune'); $('gtOther').hidden = true; sig = now; mode = { kind: null, note: null, locked: false }; return; }
  if ($('gtBox').offsetParent === null) return; // tab đang đóng: để dành tới lúc mở
  sig = now; let locked = false;
  if (note) { const key = [e.revision, actor, note.t, note.until].join('|'); if (checked.key !== key) checked = { key, edited: gaitEdited(p, note) }; locked = checked.edited && force !== key; }
  const old = !note && !!actor && (p.notes || []).some(n => KINDS[n.motion] && n.actor === actor && !n.gait && n.until > n.t && e.time > n.t - 1e-6 && e.time < n.until - 1e-6);
  { const key = note ? actor + note.t : ''; if (key !== fineFor) { fineFor = key; adding = false; $('gtFine').open = !!note; } const tune = !!note && !adding; $('gtBox').parentElement.classList.toggle('gtTune', tune); $('gtOther').hidden = !tune; }
  const fresh = mode.kind !== kind || !$('gtRows').children.length; mode = { kind, note, locked, old }; if (fresh) rows(); paint(); info();
}

// ---------- chỉnh ----------
function begin() {
  if (editing) return true; if (mode.locked) return false; if (!mode.note) { editing = { note: null, set: { ...next[mode.kind] } }; return true; }
  const e = E(), was = e.playing; if (e.unsaved && $('autoKey')?.checked) e.commit(); if (!e.tweenBegin()) return false; if (was) e.play(); // đang phát thì phát tiếp, vừa xem vừa chỉnh
  editing = { t: mode.note.t, until: mode.note.until, actor: mode.note.actor, note: mode.note, set: { ...mode.note.gait.set }, before: JSON.stringify(mode.note.gait.set) }; return true;
}
function apply() {
  frame = 0; if (!editing) return; const { note, set } = editing;
  if (note) try { E().tweenLive(p => retuneGait(p, note, set)); } catch (err) { say(err.message); }
  next[mode.kind] = { ...set }; paint();
}
function change(set) { editing.set = set; if (!frame) frame = requestAnimationFrame(apply); }
function end(what) {
  if (!editing) return; if (frame) { cancelAnimationFrame(frame); apply(); } const { note, before, set } = editing; editing = null;
  if (note) { E().tweenEnd(before === JSON.stringify(note.gait.set) ? 'Dáng không đổi' : `${note.actor} · ${KINDS[note.motion]}: ${what} · Ctrl+Z để hoàn tác`); checked = { key: [E().revision, note.actor, note.t, note.until].join('|'), edited: false }; }
  else say(`Lần thêm tới: ${what}`);
  sig = ''; refresh();
}
const withKey = (set, c, x) => { const out = { ...set, [c.key]: x }; if (linked && c.key === 'armL') out.armR = x; for (const k of linked && c.key === 'armL' ? ['armL', 'armR'] : [c.key]) if (Math.abs(out[k] - GAIT_CONTROLS.find(q => q.key === k)[mode.kind]) < .05) delete out[k]; return out; };
const words = (c, x) => `${linked && c.key === 'armL' ? 'Biên độ vung tay' : c.label} ${x}${c.unit}`;

function wire() {
  const R = $('gtRows'), at = ev => GAIT_CONTROLS.find(c => c.key === ev.target.closest('.gtRow')?.dataset.k);
  $('gtBox').addEventListener('keydown', ev => { if (ev.target.matches('input,select') && !((ev.ctrlKey || ev.metaKey) && ev.target.type === 'range')) ev.stopPropagation(); });
  R.addEventListener('input', ev => { const c = at(ev); if (!c || ev.target.type !== 'range') return; if (!begin()) { paint(); return; } change(withKey(editing.set, c, +ev.target.value)); });
  R.addEventListener('change', ev => {
    const c = at(ev); if (!c) return; const t = ev.target;
    if (t.type === 'number') { const [a, b] = gaitRange(c, mode.kind), v = parseFloat(t.value); t.blur(); if (!Number.isFinite(v) || !begin()) { paint(); return; } const x = Math.max(a, Math.min(b, v)); change(withKey(editing.set, c, x)); end(words(c, x)); return; }
    end(words(c, +t.value)); t.blur();
  });
  R.addEventListener('dblclick', ev => { const c = at(ev); if (!c || ev.target.matches('input') || !begin()) return; change(withKey(editing.set, c, c[mode.kind])); end(words(c, c[mode.kind]) + ' (tự nhiên)'); });
  $('gtStyle').onchange = () => { const k = $('gtStyle').value; $('gtStyle').blur(); if (!k) return; if (!begin()) { paint(); return; } change(resolveGait(mode.kind, k)); end(`kiểu ${GAIT_STYLES[k].label}`); };
  $('gtTabs').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; group = b.dataset.g; localStorage.setItem('ams-gait-group', group); b.blur(); rows(); paint(); };
  $('gtLink').onchange = () => { linked = $('gtLink').checked; localStorage.setItem('ams-gait-link', linked ? '1' : '0'); $('gtLink').blur(); rows(); paint(); };
  $('gtPlay').onclick = () => {
    const e = E(), n = mode.note; $('gtPlay').blur(); if (loop && e.playing) { loop = null; e.setLoop(null); e.play(); sig = ''; refresh(); return; }
    if (!n) return; if (e.unsaved) { say('Bấm K để ghi key phần đang chỉnh trước đã'); return; }
    e.loopOff?.(); if ($('loopSel')) $('loopSel').checked = false; e.setLoop([n.t, n.until]); loop = [...e.loopWin]; if (!e.playing) e.play(); sig = ''; refresh();
  };
  E().gaitStyle = name => KINDS[name] && Object.keys(next[name]).length ? { ...next[name] } : undefined;
  setInterval(refresh, 150);
}

css();
if (build()) { if (!GROUPS.some(([k]) => k === group)) group = 'arm'; wire(); refresh(); }
