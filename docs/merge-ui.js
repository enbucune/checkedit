// RC21.129 · Khối = "keyframe lớn" trên timeline.
// - Thu gọn: cả nhóm key nhỏ hiện thành một khối. Bấm vào = bung key nhỏ + bảng nhanh / chậm ngay dưới timeline. Kéo khối = dời cả hành động (Alt+kéo: sao chép).
// - Bảng: mỗi khâu giữa hai key nhỏ có thanh Chậm ↔ Nhanh, chỉ đổi nhịp BÊN TRONG khâu đó: giờ, tư thế của mọi key và các khâu khác đứng yên.
//   Người dựng quyết định giờ: muốn khâu dài / ngắn hẳn thì gõ số giây hoặc kéo key trên timeline. Một lần kéo = một bước hoàn tác.
import { flowWarp } from './core.js';
import { mergeSmooth, stages, setStage, setPace, paceOf, blocksOf, syncBlocks, removeBlock, renameBlock } from './merge-smooth.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit;
const FIELDS = ['tracks', 'cameraKeys', 'cameraRig', 'notes', 'intendedContacts', 'livePins', 'studio', 'duration'];
const MAX_ROWS = 150, MEASURE = 6000; // quá dài thì thôi tô màu theo tốc độ cho nhẹ máy
// Ctrl+Z nạp lại cảnh thành đối tượng mới: nhận ra cùng một cảnh qua dàn nhân vật, để bảng không tự đóng.
const castOf = p => JSON.stringify([p.fps, p.characters.map(c => c.id), (p.objects || []).length]);
const say = t => { $('status').textContent = t; };
const copy = p => structuredClone(Object.fromEntries(FIELDS.filter(k => p[k] !== undefined).map(k => [k, p[k]])));
const layerNow = () => ({ film: 'camera', animation: 'motion' })[E()?.workspace] || null;
const titleOf = (b, i) => b.name || `Khối ${i + 1}`;

function css() {
  const s = document.createElement('style');
  s.textContent = `#dots{pointer-events:none}#dots>.dot{pointer-events:auto}#dots>.dot.mgHide{display:none!important}
#mgBlocks{position:absolute;inset:0;pointer-events:none}.mgBlock{position:absolute;top:15px;height:27px;min-width:18px;padding:0 8px;box-sizing:border-box;border:1.5px solid #ffe06b;border-radius:7px;background:linear-gradient(#5b4a12,#3c3110);color:#ffeaa0;font:600 11.5px system-ui;display:flex;align-items:center;gap:6px;overflow:hidden;white-space:nowrap;pointer-events:auto;cursor:grab;touch-action:none}
.mgBlock:hover{filter:brightness(1.25)}.mgBlock i{font-style:normal;font-size:15px;color:#ffe06b;flex:none}.mgBlock span{overflow:hidden;text-overflow:ellipsis}.mgBlock small{font-weight:400;color:#d9c98a}
.mgOpen{position:absolute;top:15px;height:27px;box-sizing:border-box;border:1.5px dashed #ffe06b99;border-radius:7px;display:flex;align-items:center;pointer-events:none}.mgOpen i{display:block;height:7px;box-sizing:border-box;min-width:1px;border-right:1px solid #0b121b}.mgOpen i.on{height:13px;outline:1.5px solid #fff}
.mgTag{position:absolute;top:1px;height:14px!important;padding:0 6px!important;font:600 10px/12px system-ui!important;border:0!important;border-radius:4px!important;background:#ffe06b!important;color:#241c00!important;pointer-events:auto;white-space:nowrap}
#mergeBox{display:flex;flex-direction:column;gap:6px;margin-top:6px;padding:8px 10px;background:#141122;border:1px solid #ffe06b66;border-radius:8px;color:#dbd6f0;font:12px system-ui}#mergeBox[hidden]{display:none}
#mergeBox .mh{display:flex;align-items:center;gap:7px;flex-wrap:wrap}#mergeBox .mh>span{color:#978fb4;flex:1;min-width:90px}#mgName{width:150px;height:26px;font-weight:600;color:#ffe06b}#mergeBox button{height:26px;padding:0 9px;font-size:12px}#mergeBox button.on{background:#6d50d4;border-color:#6d50d4;color:#fff}#mergeBox label{display:flex;gap:5px;align-items:center;color:#c0bbd6}
#mgRows{position:relative;display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:4px 12px;max-height:138px;overflow:auto}.mgRow{display:grid;grid-template-columns:56px minmax(0,1fr) 58px 28px;gap:7px;align-items:center;padding:3px 5px;border-radius:6px;background:#1c172f}.mgRow.mgOut{background:#211c30}.mgRow.mgOut b{color:#a89fca}.mgRow.on{background:#342b58}
body:has(#mergeBox:not([hidden])) #scopeLanes{display:none}
.mgRow b{color:#ffe06b;cursor:pointer;white-space:nowrap}.mgRow .sl{display:flex;align-items:center;gap:6px;color:#978fb4;font-size:11px}.mgRow input[type=range]{flex:1;min-width:0;padding:0}.mgRow input[type=number]{width:58px;height:24px;text-align:right;padding:0 4px}.mgRow button{padding:0!important;width:28px}`;
  document.head.append(s);
}

function build() {
  if (!$('rail') || !$('time') || $('mergeBox')) return false;
  const box = document.createElement('div'); box.id = 'mergeBox'; box.hidden = true; box.setAttribute('aria-label', 'Nhanh chậm giữa các key nhỏ');
  box.innerHTML = `<div class="mh"><input id="mgName" type="text" maxlength="40" aria-label="Tên khối" title="Đặt tên hành động, ví dụ: Cúi chào"><span id="mgSum"></span>
   <button id="mgPlay" title="Phát lặp cả khối">▶ Phát khối</button><button id="mgEven" title="Để app tự chia lại giây cho các key ở giữa, tốc độ đều nhau. Key đầu và key cuối giữ nguyên">Tự chia đều nhịp</button>
   <label title="Dùng khi gõ số giây. Bật: các hành động phía sau vẫn đúng giờ đã đặt, chỉ khâu kế bên co giãn bù. Tắt: các bước phía sau dời theo"><input id="mgHold" type="checkbox"> Giữ giờ các bước sau</label>
   <button id="mgSplit" title="Bỏ gộp: trả lại các key rời, chuyển động vẫn mượt">Tách khối</button><button id="mgClose" title="Thu key nhỏ lại thành một khối">Thu gọn ▴</button></div>
  <div id="mgRows"></div>`;
  ($('tlScroll') || $('time')).after(box);
  const lane = document.createElement('div'); lane.id = 'mgBlocks'; $('dots').before(lane);
  return true;
}

let open = null /* id khối đang bung */, cast = '', blocks = [], list = [], base = null, loop = null, rev = -1, lit = -1;
const dur = s => (s.b - s.a) / E().fps, cur = () => blocks.find(b => b.id === open);
const pct = f => Math.max(0, Math.min(100, f / E().fps / E().duration * 100));

// ---------- khối trên timeline ----------
function marks() { // engine gọi mỗi lần vẽ lại key
  const e = E(), lane = $('mgBlocks'); if (!lane) return; const layer = layerNow();
  if (!e?.project || !layer) { lane.replaceChildren(); blocks = []; return; }
  if (!base) syncBlocks(e.project, { layer }); blocks = blocksOf(e.project, { layer });
  const shut = blocks.filter(b => b.id !== open);
  for (const d of $('dots').querySelectorAll('.dot')) { const f = +d.dataset.f; d.classList.toggle('mgHide', shut.some(b => f >= b.a && f <= b.b)); }
  lane.replaceChildren(...blocks.flatMap((b, i) => b.id === open ? opened(b, i) : [closed(b, i)]));
}
const place = (x, b) => { x.style.left = `calc(${pct(b.a)}% - 7px)`; x.style.width = `calc(${pct(b.b) - pct(b.a)}% + 14px)`; };
function closed(b, i) {
  const x = document.createElement('button'), s = (b.b - b.a) / E().fps, t = document.createElement('span'), m = document.createElement('small'), g = document.createElement('i');
  x.type = 'button'; x.className = 'mgBlock'; x.dataset.id = b.id; place(x, b); g.textContent = '◆'; m.textContent = `${b.frames.length} key · ${s.toFixed(2)}s ▾`; t.append(titleOf(b, i) + ' ', m); x.append(g, t);
  x.title = `${titleOf(b, i)} · ${b.frames.length} key · ${(b.a / E().fps).toFixed(2)}→${(b.b / E().fps).toFixed(2)}s\nBấm: mở key nhỏ và bảng nhanh chậm · Kéo: dời cả hành động · Alt+kéo: sao chép`;
  x.onpointerdown = ev => grab(ev, b, x); x.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); expand(b.id); } };
  return x;
}
function opened(b, i) {
  const box = document.createElement('div'), tag = document.createElement('button'), c = colors(); box.className = 'mgOpen'; place(box, b); box.style.paddingInline = '5.5px';
  list.forEach((s, k) => { if (s.out) return; const x = document.createElement('i'); x.style.cssText = `flex:${s.b - s.a} 0 0;background:${c[k]}`; box.append(x); });
  tag.type = 'button'; tag.className = 'mgTag'; tag.textContent = '▴ ' + titleOf(b, i); tag.title = 'Thu key nhỏ lại thành một khối'; tag.style.left = `calc(${pct(b.a)}% - 7px)`;
  tag.onpointerdown = ev => ev.stopPropagation(); tag.onclick = shutPanel;
  return [box, tag];
}
// Bấm = mở; kéo = dời cả khối (dùng đúng cách kéo key sẵn có của timeline).
function grab(ev, b, x) {
  if (ev.button !== 0) return; ev.stopPropagation(); ev.preventDefault(); const e = E(), x0 = ev.clientX; let far = false;
  if (e.unsaved && $('autoKey')?.checked) e.commit(); if (e.unsaved) { say('Bấm K để ghi key phần đang chỉnh trước đã'); return; }
  const ok = e.dragKeys(ev, b.frames), per = $('rail').clientWidth / (e.duration * e.fps);
  const move = m => { const dx = m.clientX - x0; if (!far && Math.abs(dx) < 4) return; far = true; x.style.cursor = 'grabbing'; x.style.transform = `translateX(${Math.max(-b.a, Math.round(dx / per)) * per}px)`; };
  const up = () => { for (const [t, fn] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) removeEventListener(t, fn); setTimeout(() => { E().clearKeySel(); if (!far || !ok) expand(b.id); else marks(); }, 0); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

// ---------- bảng dưới timeline ----------
function measure(l) { // quãng đường từng khâu, để tô màu nhanh / chậm
  const p = E().project, layer = layerNow(), frames = l.length ? l.at(-1).b - l[0].a : 0, who = layer === 'camera' ? 1 : Math.max(1, p.characters.length);
  if (!frames || frames * who > MEASURE) return l; const m = stages(p, { layer, from: l[0].a / p.fps, to: l.at(-1).b / p.fps }); return m.length === l.length ? l.map((s, i) => ({ ...s, dist: m[i].dist })) : l;
}
const read = () => {
  const b = cur(), p = E().project, layer = layerNow(); if (!b) return [];
  const all = stages(p, { layer, measure: false }), i = all.findIndex(s => s.a >= b.a), j = all.findLastIndex(s => s.b <= b.b); if (i < 0 || j < i) return [];
  return all.slice(Math.max(0, i - 1), j + 2).map(s => ({ ...s, out: s.b <= b.a ? 'trước' : s.a >= b.b ? 'sau' : '', pace: paceOf(p, { layer, a: s.a, b: s.b }) }));
};
function colors() { // xanh dương = chậm, xanh lá = vừa, đỏ = nhanh (so với khâu ở giữa); khâu có nhịp riêng thì đổi màu dần theo tốc độ bên trong
  const v = list.map(s => s.dist === null ? null : s.dist / dur(s)), ok = v.filter(x => x > .02).sort((a, b) => a - b), mid = ok[ok.length >> 1];
  const hue = x => `hsl(${Math.round(Math.max(0, Math.min(215, 130 - 55 * Math.log2(Math.max(x, .001) / mid))))} 62% 48%)`;
  return v.map((x, i) => { if (x === null || !mid) return '#4a6a8a'; const s = list[i].pace; if (!s) return hue(x); return `linear-gradient(90deg,${[.05, .25, .5, .75, .95].map(u => `${hue(x * (flowWarp(u + .02, s) - flowWarp(u - .02, s)) / .04)} ${u * 100}%`).join(',')})`; });
}
const words = s => s > 0 ? 'nhanh trước, êm dần về sau' : s < 0 ? 'từ từ trước, nhanh dần về sau' : 'đều';
// Khâu nối sang key đứng ngay trước / ngay sau khối cũng nằm trong bảng, để chỉnh được chỗ chuyển giữa hai khối.
const inner = () => list.filter(s => !s.out);

function expand(id) {
  const e = E(); if (loop !== null) stop(); open = id; cast = castOf(e.project); rev = -1; lit = -1; $('mgRows').replaceChildren(); $('mergeBox').hidden = false; refresh();
  if (!cur()) return; // không tự dời đầu phát: nhân vật đứng yên tại chỗ đang xem
  $('mergeBox').scrollIntoView?.({ block: 'nearest' }); say('Kéo thanh để đổi nhịp bên trong đoạn đó, giờ và tư thế các key đứng yên · bấm ▶ để xem lặp · Ctrl+Z để hoàn tác');
}
function shutPanel() { if (loop !== null && E()?.project) stop(); open = null; base = null; $('mergeBox').hidden = true; marks(); }

// ◆2 → 3; chỗ nối với key ngoài khối: ⇠ ◆1 (vào khối), ◆4 ⇢ (ra khỏi khối)
const nameOf = i => { const k = i - (list[0]?.out === 'trước' ? 1 : 0); return list[i].out === 'trước' ? '⇢ ◆1' : list[i].out ? `◆${k + 1} ⇢` : `◆${k + 1} → ${k + 2}`; };
function rows() {
  $('mgRows').replaceChildren(...list.slice(0, MAX_ROWS).map((s, i) => {
    const r = document.createElement('div'); r.className = 'mgRow'; r.dataset.i = i;
    r.classList.toggle('mgOut', !!s.out);
    r.innerHTML = `<b></b><span class="sl">Chậm<input type="range" min="-100" max="100" step="5" title="Nhanh: vọt tới tư thế sau sớm hơn rồi êm lại · Chậm: từ từ rời tư thế trước, về cuối mới nhanh · giữa: đều. Giờ của hai key không đổi">Nhanh</span><input type="number" min="0.03" step="0.05" title="Số giây của đoạn này. Gõ số khác = dời key sau"><button title="Phát lặp đoạn này">▶</button>`;
    r.querySelector('b').textContent = nameOf(i); r.querySelector('[type=range]').setAttribute('aria-label', 'Nhanh chậm đoạn ' + nameOf(i)); r.querySelector('[type=number]').setAttribute('aria-label', 'Số giây đoạn ' + nameOf(i));
    return r;
  }));
  if (list.length > MAX_ROWS) say(`Khối có ${list.length} khâu, bảng hiện ${MAX_ROWS} khâu đầu · tách khối rồi kéo chọn từng vùng nhỏ để gộp riêng`);
}
function paint() {
  const e = E(), b = cur(), i = blocks.indexOf(b); if (!b || !list.length) return;
  if (document.activeElement !== $('mgName')) $('mgName').value = titleOf(b, i);
  $('mgSum').textContent = `${b.frames.length} key · ${(b.a / e.fps).toFixed(2)}→${(b.b / e.fps).toFixed(2)}s`;
  [...$('mgRows').children].forEach((r, k) => {
    const s = list[k]; if (!s) return; const num = r.querySelector('[type=number]'), sl = r.querySelector('[type=range]');
    r.title = `${(s.a / e.fps).toFixed(2)} → ${(s.b / e.fps).toFixed(2)}s · ${words(s.pace)}${s.baked ? ' · đoạn thu sẵn' : ''}${s.out ? ' · đoạn nối với key ' + s.out + ' khối' : ''}`;
    if (document.activeElement !== num) num.value = +dur(s).toFixed(2); if (base?.i !== k) sl.value = Math.round(s.pace * 100);
  });
  mark();
}
function mark() { // khâu đang đứng / đang phát
  const f = E().time * E().fps, on = list.findIndex((s, i) => f >= s.a - 1e-6 && (f < s.b - 1e-6 || i === list.length - 1 && f <= s.b + 1e-6)), R = [...$('mgRows').children];
  R.forEach((r, i) => { r.classList.toggle('on', i === on); r.querySelector('button').classList.toggle('on', loop === i && !!E().playing); });
  document.querySelectorAll('.mgOpen i').forEach((x, i) => x.classList.toggle('on', i + (list[0]?.out === 'trước' ? 1 : 0) === on)); $('mgPlay').classList.toggle('on', loop === 'all' && !!E().playing);
  if (on === lit) return; lit = on; const r = R[on], box = $('mgRows'); if (!r || base) return;
  if (r.offsetTop < box.scrollTop) box.scrollTop = r.offsetTop; else if (r.offsetTop + r.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = r.offsetTop + r.offsetHeight - box.clientHeight;
}
function refresh() {
  if (open === null || base) return; const e = E();
  if (!e?.project || !layerNow()) { shutPanel(); return; }
  if (e.revision === rev) { mark(); return; }
  rev = e.revision; if (castOf(e.project) !== cast) { shutPanel(); return; }
  blocks = blocksOf(e.project, { layer: layerNow() }); const l = read(); if (!l.length) { shutPanel(); return; }
  list = measure(l); const shape = list.map(s => s.out || '·').join(); if (shape !== $('mgRows').dataset.shape || !$('mgRows').children.length) { $('mgRows').dataset.shape = shape; rows(); }
  marks(); paint();
}

// ---------- chỉnh một khâu ----------
function begin(i) {
  if (base) return base.i === i; const e = E(), was = loop; if (e.unsaved && $('autoKey')?.checked) e.commit();
  if (!e.tweenBegin()) return false; base = { i, data: copy(e.project), list: list.map(s => ({ ...s })), was }; return true;
}
function live(change) {
  const { i, data, list: l } = base, s = l[i], layer = layerNow();
  try { E().tweenLive(p => { Object.assign(p, structuredClone(data)); change(p, { layer, a: s.a, b: s.b }, l[i + 1]); }); } catch (err) { say(err.message); return; }
  blocks = blocksOf(E().project, { layer }); const now = read(); if (now.length === l.length) { list = now.map((x, k) => ({ ...x, dist: l[k].dist })); E().redrawKeys(); paint(); }
}
const livePace = v => live((p, at) => setPace(p, { ...at, s: v / 100 }));
const liveSecs = v => live((p, at, next) => setStage(p, { ...at, n: v * p.fps, next: $('mgHold').checked && next ? next.b : null }));
function end() {
  if (!base) return; const { i, list: l, was } = base, a = dur(l[i]), b = dur(list[i]), name = nameOf(i); base = null; rev = -1;
  E().tweenEnd(a === b ? `Đoạn ${name}: ${words(list[i].pace)} · giờ và tư thế các key đứng yên · Ctrl+Z để hoàn tác` : `Đoạn ${name}: ${a.toFixed(2)}s → ${b.toFixed(2)}s${$('mgHold').checked && l[i + 1] ? ' · các bước sau giữ giờ' : ' · các bước sau dời theo'} · Ctrl+Z để hoàn tác`);
  refresh(); if (was !== null) play(was);
}

// ---------- phát lặp ----------
function stop() { loop = null; const e = E(); if (e.loopWin) e.setLoop(null); if (e.playing) e.play(); mark(); }
function play(what) {
  const e = E(); if (e.unsaved) { say('Bấm K để ghi key phần đang chỉnh trước đã'); return; }
  const own = inner(), s = what === 'all' ? { a: own[0].a, b: own.at(-1).b } : list[what]; if (!s) return;
  const pad = what === 'all' ? 0 : .3; e.loopOff?.(); if ($('loopSel')) $('loopSel').checked = false;
  e.setLoop([Math.max(0, s.a / e.fps - pad), Math.min(e.duration, s.b / e.fps + pad)]); loop = what; if (!e.playing) e.play(); mark();
}

function wire() {
  const box = $('mergeBox'), at = ev => { const r = ev.target.closest('[data-i]'); return r ? +r.dataset.i : -1; }, go = i => { if (list[i]) E().seek(Math.round((list[i].a + list[i].b) / 2) / E().fps); };
  // Gõ số / đặt tên thì phím không lọt ra phím tắt của app; Ctrl+Z trên thanh kéo vẫn hoàn tác.
  box.addEventListener('keydown', ev => { if (ev.target.matches('input') && !((ev.ctrlKey || ev.metaKey) && ev.target.type === 'range')) ev.stopPropagation(); });
  $('mgHold').checked = localStorage.getItem('ams-merge-hold') !== '0';
  $('mgHold').onchange = () => { localStorage.setItem('ams-merge-hold', $('mgHold').checked ? '1' : '0'); $('mgHold').blur(); };
  $('mgClose').onclick = shutPanel;
  $('mgPlay').onclick = () => { $('mgPlay').blur(); if (loop === 'all' && E().playing) stop(); else play('all'); };
  $('mgSplit').onclick = () => { const id = open; shutPanel(); E().mutate(p => removeBlock(p, id), 'Đã tách khối thành các key rời, chuyển động vẫn mượt · Ctrl+Z để hoàn tác'); };
  $('mgName').onkeydown = ev => { if (ev.key === 'Enter') $('mgName').blur(); };
  $('mgName').onchange = () => { const b = cur(), v = $('mgName').value.trim(); if (!b || v === titleOf(b, blocks.indexOf(b))) return; E().mutate(p => renameBlock(p, open, v), v ? `Đã đặt tên khối: ${v}` : 'Đã bỏ tên khối'); };
  $('mgEven').onclick = () => {
    $('mgEven').blur(); const e = E(), q = { ...e.project, ...copy(e.project) }; let r;
    try { r = mergeSmooth(q, { layer: layerNow(), even: true, from: inner()[0].a / e.fps, to: inner().at(-1).b / e.fps }); } catch (err) { say(err.message); return; }
    if (!r.moved) { say('Nhịp các khâu đã đều rồi'); return; }
    e.mutate(p => { for (const k of FIELDS) if (q[k] !== undefined) p[k] = q[k]; }, `Đã tự chia đều nhịp: canh lại giây ${r.moved} key ở giữa · Ctrl+Z để hoàn tác`); rev = -1; refresh();
  };
  const R = $('mgRows');
  R.addEventListener('input', ev => {
    const i = at(ev); if (ev.target.type !== 'range') return;
    if (!begin(i)) { ev.target.value = Math.round(list[i].pace * 100); return; }
    livePace(+ev.target.value);
  });
  R.addEventListener('change', ev => {
    const i = at(ev); if (i < 0) return;
    if (ev.target.type === 'number') { const v = parseFloat(ev.target.value); ev.target.blur(); if (v > 0 && Math.abs(v - dur(list[i])) > .004 && begin(i)) liveSecs(v); else { rev = -1; refresh(); return; } }
    end(); ev.target.blur();
  });
  R.addEventListener('click', ev => {
    const i = at(ev); if (i < 0) return;
    if (ev.target.closest('button')) { ev.target.blur(); if (loop === i && E().playing) stop(); else play(i); } else if (ev.target.closest('b')) go(i);
  });
  setInterval(refresh, 150);
}

css();
if (build()) {
  wire();
  // Gộp xong: thu về một khối; khối đang mở mà vừa được gộp thêm key thì giữ mở.
  globalThis.__amsMerge = { marks, open: expand, close: shutPanel, merged: id => { if (open !== null && open !== id) shutPanel(); else { rev = -1; marks(); } } };
  marks();
}
