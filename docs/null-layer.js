// RC21.77 · Null layer (kiểu Null Object của After Effects): điểm điều khiển vô hình.
// Gắn nhân vật, vật thể, camera vào null → dời / xoay null thì mọi thứ gắn vào chạy theo (xoay quanh tâm null).
// Null không hiện khi xuất video và trong Camera Studio. Lưu trong project.nulls:
//   {id, name, pos:[x,y,z], yaw, keys:{x:[[t,v,ease]],y,z,yaw}, kids:[{kind:'actor',id,bind}|{kind:'object',index,bind}|{kind:'camera',bind}]}
//   bind = [x,y,z,yaw] của null lúc gắn → gắn vào không bị nhảy, chỉ phần null dời / xoay sau đó mới tác động.
// engine.js: evaluate() gọi __amsNull.apply(...) (nhân vật, vật thể); draw() gọi __amsNull.camera(state,...) khi xem qua camera.
import * as T from 'three';
import { sample } from './core.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, rad = Math.PI / 180;
const CH = ['x', 'y', 'z', 'yaw'];

export function nullAt(n, t) { return CH.map((c, i) => n.keys?.[c]?.length ? sample(n.keys[c], t) : (i < 3 ? n.pos[i] : n.yaw || 0)); }
// Vị trí / hướng mới của một điểm con khi null đang ở v (gắn lúc null ở b)
function moveBy(v, b, p) { const th = (v[3] - b[3]) * rad, c = Math.cos(th), s = Math.sin(th), dx = p.x - b[0], dz = p.z - b[2]; p.set(v[0] + dx * c + dz * s, p.y - b[1] + v[1], v[2] - dx * s + dz * c); return th; }
const same = (v, b) => Math.abs(v[0] - b[0]) + Math.abs(v[1] - b[1]) + Math.abs(v[2] - b[2]) + Math.abs(v[3] - b[3]) < 1e-9;
const parentsOf = (p, kind, key) => (p.nulls || []).flatMap(n => n.kids.filter(k => k.kind === kind && (kind === 'camera' || k[kind === 'actor' ? 'id' : 'index'] === key)).map(k => ({ n, k })));

// ---------- vẽ null trên khung 3D ----------
const vis = new T.Group(); vis.name = 'nullLayers'; vis.renderOrder = 6;
const lineMat = c => new T.LineBasicMaterial({ color: c, depthTest: false, transparent: true });
function marker(sel) {
  const g = new T.Group(), L = sel ? .45 : .32;
  for (const [c, d] of [[0xff5f5f, [1, 0, 0]], [0x5fdc6a, [0, 1, 0]], [0x57a6ff, [0, 0, 1]]]) {
    const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(-d[0] * L, -d[1] * L, -d[2] * L), new T.Vector3(d[0] * L, d[1] * L, d[2] * L)]);
    g.add(new T.Line(geo, lineMat(c)));
  }
  const ring = new T.Line(new T.BufferGeometry().setFromPoints([...Array(33)].map((_, i) => new T.Vector3(Math.cos(i / 32 * 6.2832) * L * .8, 0, Math.sin(i / 32 * 6.2832) * L * .8))), lineMat(sel ? 0xffe06b : 0xc8d3df));
  const nose = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, 0), new T.Vector3(0, 0, L * 1.1)]), lineMat(sel ? 0xffe06b : 0xc8d3df));
  g.add(ring, nose); g.traverse(o => { o.raycast = () => { }; o.renderOrder = 6; });
  return g;
}
let visSig = '';

let curId = null; // null đang chọn trong bảng
const _p = new T.Vector3(), _q = new T.Quaternion(), _y = new T.Vector3(0, 1, 0);
globalThis.__amsNull = {
  apply(t, { actors, props, project, scene, recording, workspace }) {
    if (vis.parent !== scene) scene.add(vis);
    const nulls = project?.nulls || [];
    for (const n of nulls) {
      const v = nullAt(n, t);
      for (const k of n.kids) {
        if (k.kind === 'camera' || same(v, k.bind)) continue;
        const o = k.kind === 'actor' ? actors.find(a => a.spec.id === k.id)?.root : props[k.index];
        if (!o) continue;
        _p.copy(o.position); const th = moveBy(v, k.bind, _p); o.position.copy(_p);
        if (th) o.quaternion.premultiply(_q.setFromAxisAngle(_y, th));
        o.updateMatrixWorld(true);
      }
    }
    // dấu null: chỉ ở Character / Animation Studio, không lúc ghi video
    const show = !recording && workspace !== 'film' && nulls.length > 0;
    vis.visible = show; if (!show) return;
    const sig = nulls.map(n => n.id).join(',') + '|' + curId;
    if (sig !== visSig) { visSig = sig; vis.clear(); for (const n of nulls) { const m = marker(n.id === curId); m.userData.id = n.id; vis.add(m); } }
    for (const m of vis.children) { const n = nulls.find(x => x.id === m.userData.id); if (!n) continue; const v = nullAt(n, t); m.position.set(v[0], v[1], v[2]); m.rotation.set(0, v[3] * rad, 0); }
  },
  camera(state, t, project) {
    const list = parentsOf(project, 'camera'); if (!list.length) return state;
    const s = state.slice();
    for (const { n, k } of list) { const v = nullAt(n, t); if (same(v, k.bind)) continue; _p.set(s[3], s[4], s[5]); const th = moveBy(v, k.bind, _p); s[3] = _p.x; s[4] = _p.y; s[5] = _p.z; s[0] += th / rad; }
    return s;
  },
};

// ---------- sửa dữ liệu (một lần sửa = một bước hoàn tác) ----------
const P = () => E()?.project;
const cur = () => P()?.nulls?.find(n => n.id === curId) || null;
function edit(msg, fn) { const e = E(); if (!e?.project || !e.tweenBegin()) return false; e.tweenLive(p => { p.nulls ||= []; fn(p); }); e.tweenEnd(msg); return true; }
function frameT() { const e = E(); return Math.round(e.time * e.project.fps) / e.project.fps; }
function setKey(n, ch, t, v) { const ks = (n.keys[ch] ||= []), f = Math.round(t * P().fps), i = ks.findIndex(k => Math.round(k[0] * P().fps) === f); if (i >= 0) ks[i][1] = v; else { ks.push([t, v, 'smooth']); ks.sort((a, b) => a[0] - b[0]); } }
// Đổi một kênh ở mốc hiện tại: nếu null chưa có key nào thì đổi luôn vị trí gốc (không tạo key) — giống đặt null tĩnh
function writeChannel(n, ch, val, t) {
  const hasKeys = CH.some(c => n.keys[c]?.length);
  if (!hasKeys && !$('autoKey')?.checked) { const i = CH.indexOf(ch); if (i < 3) n.pos[i] = val; else n.yaw = val; return; }
  // khi đã có key: ghi key cho cả 4 kênh ở mốc này để null giữ đúng chỗ (kênh khác lấy giá trị hiện tại)
  const now = nullAt(n, t); now[CH.indexOf(ch)] = val;
  CH.forEach((c, i) => setKey(n, c, t, +now[i].toFixed(4)));
}

function createNull() {
  const e = E(), p = P(); if (!p) return;
  const used = new Set((p.nulls || []).map(n => n.id)); let i = 1; while (used.has('N' + i)) i++;
  const s = e.selected, a = s?.actor && p.characters.find(c => c.id === s.actor);
  let pos = [0, 0, 0];
  if (a) pos = (a.position || pos).slice(); /* đặt null ở chỗ nhân vật đang chọn */
  const id = 'N' + i;
  if (edit('Tạo Null ' + i + ' · Ctrl+Z để hoàn tác', p => p.nulls.push({ id, name: 'Null ' + i, pos: pos.map(v => +(+v).toFixed(3)), yaw: 0, keys: { x: [], y: [], z: [], yaw: [] }, kids: [] }))) curId = id;
  paint(true);
}
function deleteNull() { const n = cur(); if (!n) return; if (!confirm(`Xoá ${n.name}? Những thứ đang gắn sẽ trở về chỗ cũ (không theo null nữa).`)) return; edit('Xoá ' + n.name + ' · Ctrl+Z để hoàn tác', p => { p.nulls = p.nulls.filter(x => x.id !== n.id); }); curId = P().nulls?.[0]?.id || null; paint(true); }
function toggleKid(kind, key) {
  const n = cur(); if (!n) return; const t = E().time;
  const match = k => k.kind === kind && (kind === 'camera' || k[kind === 'actor' ? 'id' : 'index'] === key);
  const on = n.kids.some(match);
  // một thứ chỉ gắn vào một null: gắn vào null này thì gỡ khỏi null khác
  edit((on ? 'Gỡ khỏi ' : 'Gắn vào ') + n.name + ' · Ctrl+Z để hoàn tác', p => {
    for (const m of p.nulls) m.kids = m.kids.filter(k => !match(k));
    if (!on) { const nn = p.nulls.find(x => x.id === n.id); nn.kids.push({ kind, ...(kind === 'actor' ? { id: key } : kind === 'object' ? { index: key } : {}), bind: nullAt(nn, t).map(v => +v.toFixed(5)) }); }
  });
  paint(true);
}

// ---------- bảng điều khiển gọn (mở bằng nút ◎ Null trên thanh công cụ) ----------
function css() {
  const s = document.createElement('style');
  s.textContent = `#nullBox{position:absolute;right:12px;top:52px;z-index:6;width:250px;background:rgba(14,22,32,.94);border:1px solid #2a3a4e;border-radius:8px;padding:8px;font:12px system-ui;color:#d6e2f0;display:grid;gap:6px}
#nullBox[hidden]{display:none}#nullBox .r{display:flex;gap:4px;align-items:center}#nullBox select{flex:1;min-width:0}#nullBox input[type=number]{width:70px}
#nullBox .t{color:#8da0b6;font-size:11px}#nullBox .chips{display:flex;flex-wrap:wrap;gap:4px}#nullBox .chips button{padding:2px 7px;font-size:11px}
#nullBox button.on{background:#2f6fd6;color:#fff;border-color:#2f6fd6}#nullBox .ax{width:34px;font-weight:700;cursor:ew-resize;user-select:none;touch-action:none}
#nullBox .ax.x{color:#ff5f5f}#nullBox .ax.y{color:#5fdc6a}#nullBox .ax.z{color:#57a6ff}#nullBox .ax.yaw{color:#ffc04d}
#nullBox .keys{display:flex;flex-wrap:wrap;gap:3px}#nullBox .keys button{padding:1px 5px;font-size:10px}`;
  document.head.append(s);
}
const LBL = { x: 'X', y: 'Y', z: 'Z', yaw: '⟲' }, UNIT = { x: 'm', y: 'm', z: 'm', yaw: '°' }, STEP = { x: .1, y: .1, z: .1, yaw: 5 };
function build() {
  const vp = document.querySelector('.viewport'), bar = $('camSeg')?.parentElement; if (!vp || !bar || $('nullBox')) return false;
  const box = document.createElement('div'); box.id = 'nullBox'; box.hidden = true;
  box.innerHTML = `<div class="r"><strong>Null</strong><select id="nullSel" aria-label="Chọn null"></select><button id="nullNew" title="Tạo null mới (đặt ở nhân vật đang chọn)">＋</button><button id="nullDel" title="Xoá null này">🗑</button></div>
  <div id="nullBody"><div class="t">Gắn vào null (bấm để gắn / gỡ):</div><div class="chips" id="nullKids"></div>
  ${CH.map(c => `<div class="r"><span class="ax ${c}" data-scrub="${c}" title="Kéo chuột trái / phải để chỉnh (Shift: chậm)">${LBL[c]}</span><button data-step="${c},-1" title="Bớt (Shift: ×5)">−</button><input id="null_${c}" type="number" step="${STEP[c]}" aria-label="${c}"><button data-step="${c},1" title="Thêm (Shift: ×5)">+</button><span class="t">${UNIT[c]}</span></div>`).join('')}
  <div class="t" id="nullInfo"></div><div class="keys" id="nullKeys"></div></div>
  <div class="t" id="nullEmpty">Chưa có null. Bấm ＋ để tạo.</div>`;
  vp.append(box);
  const seg = document.createElement('div'); seg.className = 'seg'; seg.id = 'nullSeg';
  seg.innerHTML = '<button type="button" id="nullBtn" title="Null layer: điểm điều khiển vô hình, gắn nhân vật / vật thể / camera để dời, xoay cả nhóm">◎ Null</button>';
  bar.append(seg); const _tp=()=>{const pop=document.querySelector('.tidyPop');if(pop&&seg.parentElement!==pop){pop.append(seg);const mb=document.querySelector('.tidyMenuBtn');if(mb)mb.title='Công cụ khác: tham chiếu, khoá khớp, kích thước, bóng mờ, null, tên';}};_tp();setInterval(_tp,1000);/* gọn: nằm trong menu ⋯ */
  $('nullBtn').onclick = () => { box.hidden = !box.hidden; $('nullBtn').classList.toggle('on', !box.hidden); if (!box.hidden && !cur()) curId = P()?.nulls?.[0]?.id || null; paint(true); $('nullBtn').blur(); };
  $('nullNew').onclick = createNull; $('nullDel').onclick = deleteNull;
  $('nullSel').onchange = () => { curId = $('nullSel').value; paint(true); $('nullSel').blur(); };
  for (const b of box.querySelectorAll('[data-step]')) b.onclick = ev => { const [c, d] = b.dataset.step.split(','), n = cur(); if (!n) return; const t = frameT(), v = nullAt(n, t)[CH.indexOf(c)] + (+d) * STEP[c] * (ev.shiftKey ? 5 : 1); edit(`${n.name} · ${LBL[c]} = ${v.toFixed(2)}${UNIT[c]} · Ctrl+Z để hoàn tác`, p => writeChannel(p.nulls.find(x => x.id === n.id), c, v, t)); paint(true); };
  for (const c of CH) { const inp = $('null_' + c); inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') inp.blur(); }); inp.addEventListener('change', () => { const n = cur(), v = +inp.value; if (!n || !Number.isFinite(v)) return; const t = frameT(); edit(`${n.name} · ${LBL[c]} = ${v}${UNIT[c]} · Ctrl+Z để hoàn tác`, p => writeChannel(p.nulls.find(x => x.id === n.id), c, v, t)); paint(true); }); }
  for (const h of box.querySelectorAll('[data-scrub]')) h.addEventListener('pointerdown', ev => {
    const n = cur(), c = h.dataset.scrub, e = E(); if (!n || !e.tweenBegin()) return; ev.preventDefault(); h.setPointerCapture(ev.pointerId);
    const t = frameT(), x0 = ev.clientX, v0 = nullAt(n, t)[CH.indexOf(c)], per = c === 'yaw' ? .5 : .01;
    const move = m => { const v = +(v0 + (m.clientX - x0) * per * (m.shiftKey ? .2 : 1)).toFixed(c === 'yaw' ? 1 : 3); e.tweenLive(p => writeChannel(p.nulls.find(x => x.id === n.id), c, v, t)); paint(true); };
    const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); const nn = cur(); e.tweenEnd(nn ? `${nn.name} · ${LBL[c]} = ${nullAt(nn, t)[CH.indexOf(c)].toFixed(2)}${UNIT[c]} · Ctrl+Z để hoàn tác` : ''); paint(true); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  });
  return true;
}

let lastSig = '';
function paint(force) {
  const e = E(), p = e?.project, box = $('nullBox'); if (!box || !p) return;
  $('nullSeg').hidden = e.workspace === 'character';
  if (e.workspace === 'character' && !box.hidden) { box.hidden = true; $('nullBtn').classList.remove('on'); }
  if (box.hidden) return;
  const nulls = p.nulls || []; if (!nulls.some(n => n.id === curId)) curId = nulls[0]?.id || null;
  const sig = [e.revision, e.time, curId, nulls.length].join('|'); if (!force && sig === lastSig) return; lastSig = sig;
  const sel = $('nullSel'); sel.replaceChildren(...nulls.map(n => new Option(n.name, n.id))); sel.value = curId || '';
  const n = cur(); $('nullBody').hidden = !n; $('nullEmpty').hidden = !!n; $('nullDel').disabled = !n; sel.disabled = !n;
  if (!n) return;
  const has = (kind, key) => n.kids.some(k => k.kind === kind && (kind === 'camera' || k[kind === 'actor' ? 'id' : 'index'] === key));
  const other = (kind, key) => nulls.find(m => m !== n && m.kids.some(k => k.kind === kind && (kind === 'camera' || k[kind === 'actor' ? 'id' : 'index'] === key)));
  const items = [...p.characters.map(c => ['actor', c.id, '🧍 ' + c.id + (c.name && c.name !== c.id ? ' · ' + c.name : '')]), ...(p.objects || []).map((o, i) => ['object', i, '📦 ' + (o.name || 'Vật thể ' + (i + 1))]), ['camera', null, '🎥 Camera']];
  $('nullKids').replaceChildren(...items.map(([kind, key, label]) => { const b = document.createElement('button'), m = other(kind, key); b.type = 'button'; b.textContent = label; b.classList.toggle('on', has(kind, key)); b.title = has(kind, key) ? 'Đang gắn vào ' + n.name + ' · bấm để gỡ' : m ? 'Đang gắn vào ' + m.name + ' · bấm để chuyển sang ' + n.name : 'Bấm để gắn vào ' + n.name; if (m && !has(kind, key)) b.style.opacity = .6; b.onclick = () => toggleKid(kind, key); return b; }));
  const v = nullAt(n, e.time);
  CH.forEach((c, i) => { const inp = $('null_' + c); if (document.activeElement !== inp) inp.value = v[i].toFixed(c === 'yaw' ? 1 : 2); });
  const times = [...new Set(CH.flatMap(c => (n.keys[c] || []).map(k => +k[0].toFixed(3))))].sort((a, b) => a - b), f = Math.round(e.time * p.fps);
  const here = times.some(x => Math.round(x * p.fps) === f);
  $('nullInfo').textContent = times.length ? `${times.length} key${here ? ' · ◆ có key ở mốc này' : ''} · chỉnh ô số là ghi key ở mốc hiện tại` : 'Chưa có key: chỉnh ô số là dời null (đứng yên). Bật Auto-key để ghi key.';
  $('nullKeys').replaceChildren(...times.map(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = '◆ ' + x.toFixed(2) + 's'; b.title = 'Tua tới key này · Shift+bấm: xoá key'; if (Math.round(x * p.fps) === f) b.classList.add('on'); b.onclick = ev => { if (ev.shiftKey) { edit(`${n.name} · xoá key ${x.toFixed(2)}s · Ctrl+Z để hoàn tác`, pp => { const nn = pp.nulls.find(q => q.id === n.id); for (const c of CH) nn.keys[c] = (nn.keys[c] || []).filter(k => Math.round(k[0] * pp.fps) !== Math.round(x * pp.fps)); }); paint(true); } else e.seek(x); }; return b; }));
}

css(); if (build()) setInterval(() => paint(false), 200);
