// RC21.146 · Thẻ Dựng cảnh: phông nền (cảnh 3D, ảnh, video, màu, phông xanh), ánh sáng, thêm ảnh / model từ máy. Và thẻ Xuất video.
// Dữ liệu: backdrop.js. Nạp và vẽ: backdrop-view.js. Chọn kiểu nào thì chỉ hiện nút của kiểu đó.
import { KINDS, CHROMA, backdropOf, setBackdrop, keyClash, frameIn } from './backdrop.js';
import { keepFile, fileState } from './backdrop-view.js';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, say = t => { $('status').textContent = t; }, UNDO = ' · Ctrl+Z để hoàn tác', film = () => document.body.dataset.workspace === 'film';
const make = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
const SHORT = { scene: 'Cảnh 3D', image: 'Ảnh', video: 'Video', color: 'Màu', green: 'Phông xanh' }, COLORS = ['#8f86a8', '#e9e6f0', '#17151f', '#c9a08a', '#6f8fb0'];
let sig = '', live = false, busy = '';

function css() {
  const s = document.createElement('style'); s.id = 'bdCss';
  s.textContent = `#bdKinds{display:grid;grid-template-columns:repeat(5,auto);gap:3px;padding:3px;border:1px solid var(--line);border-radius:9px;background:#0003}#bdKinds button{height:28px;padding:0 4px;border:0;border-radius:6px;background:transparent;color:var(--muted);font-size:12.5px;font-weight:600;white-space:nowrap}#bdKinds button:hover{color:var(--text)}#bdKinds button.on{background:#5b46a8;color:#fff}
#bdBox{gap:9px}#bdBox [hidden]{display:none!important}.bdPart{display:grid;gap:8px}.bdRow{display:flex;align-items:center;gap:8px;min-width:0;font-size:12.5px;color:var(--muted)}.bdRow>span:first-child{flex:none;width:96px;white-space:nowrap}.bdRow>button{flex:none!important;width:auto!important}.bdRow>:is(select,input[type=range]){flex:1;min-width:0;width:auto}.bdRow input[type=range]{accent-color:#a58bf0;padding:0;margin:0}.bdRow output{flex:none;width:40px;text-align:right;color:var(--text)}.bdRow input[type=number]{width:70px;margin-left:auto;height:28px;text-align:right}
.bdBtns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.bdBtns>button{width:100%;margin:0}.bdBtns>button:only-of-type{grid-column:1/-1}#bdName{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text)}#bdName.bad{color:#ffb3a8;white-space:normal}#bdPick{flex:none;height:28px}.bdSw{display:flex;gap:6px;flex:1}.bdSw button{width:30px;height:28px;padding:0;border-radius:7px;border:2px solid #0000;background:var(--c);background-clip:padding-box}.bdSw button.on{border-color:#fff}.bdSw input[type=color]{width:38px;height:28px;padding:2px;margin-left:auto}
#bdBox .hint{margin:0;line-height:1.45}#bdWarn{color:#ffd98a!important}#bdBox details>summary{cursor:pointer;font-size:12.5px;color:var(--text);padding:2px 0}#bdBox details[open]>summary{margin-bottom:8px}#bdBox .toggle{font-size:12.5px}
#bdScene #p3dBar{display:contents}#bdScene #p3dBar>.hint{display:none!important}#bdScene #p3dBar>:is(select,button){width:100%;max-width:none;height:30px}.bdSep{height:1px;background:var(--line);margin:2px 0}
#p3dLight,#p3dLens{right:calc(var(--bdPanel,370px) + 10px)!important}#record{width:100%;height:34px;justify-content:center;display:flex;align-items:center;font-weight:600}#record.busy{background:linear-gradient(#a8303f,#8d2533)!important;border-color:#d4596a!important}
#bdFrame{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:2}#bdFrame[hidden]{display:none}#bdFrame i{position:absolute;box-shadow:0 0 0 4000px #0c0a14b8;outline:1px solid #ffffff55}`;
  document.head.append(s);
}
const row = (label, ...k) => make('div', { className: 'bdRow' }, [make('span', { textContent: label }), ...k]);
const slide = (id, label, min, max, step, title) => { const i = make('input', { id, type: 'range', min, max, step, title }), o = make('output', { id: id + 'O' }); i.setAttribute('aria-label', label); return row(label, i, o); };

function build() {
  const box = $('bdBox'), p3d = $('p3dBar'); if (!box || !p3d || $('bdKinds')) return false;
  const kinds = make('div', { id: 'bdKinds' }); kinds.setAttribute('role', 'group'); kinds.setAttribute('aria-label', 'Phía sau nhân vật là gì'); for (const k in KINDS) { const b = make('button', { type: 'button', textContent: SHORT[k] }); b.dataset.k = k; b.onclick = () => { b.blur(); pick(k); }; kinds.append(b); }
  const file = make('input', { id: 'bdFile', type: 'file', hidden: true }), add = make('input', { id: 'bdAddFile', type: 'file', hidden: true, accept: '.png,.jpg,.jpeg,.webp,.glb,.fbx,.obj' });
  // cảnh 3D: không gian có sẵn và bối cảnh dựng sẵn (ô chọn cũ, giữ nguyên id và sự kiện)
  const [env] = p3d.querySelectorAll(':scope>select'), ground = $('groundSel'), preset = $('sceneryMenu'), light = [...p3d.querySelectorAll('button')].find(b => /Ánh sáng/.test(b.textContent)), lens = $('p3dLensBtn'), scene = make('div', { id: 'bdScene', className: 'bdPart' }, [p3d]);
  scene.prepend(row('Không gian', env, ground), row('Dựng sẵn', preset)); if (preset?.options[0]) preset.options[0].textContent = 'Chọn bối cảnh…';
  const media = make('div', { id: 'bdMedia', className: 'bdPart' }, [
    make('div', { className: 'bdRow' }, [make('div', { id: 'bdName' }), make('button', { type: 'button', id: 'bdPick', textContent: 'Đổi file' })]), slide('bdZoom', 'Phóng to', .3, 3, .01, 'Phóng to, thu nhỏ hình nền'),
    make('details', { id: 'bdMore' }, [make('summary', { textContent: 'Căn chỉnh thêm' }), make('div', { className: 'bdPart' }, [slide('bdX', 'Ngang', -1, 1, .005, 'Dời nền sang trái, sang phải'), slide('bdY', 'Lên xuống', -1, 1, .005, 'Dời nền lên, xuống'), slide('bdBlur', 'Mờ', 0, 1, .02, 'Làm mờ nền cho nhân vật nổi lên'), slide('bdLight', 'Sáng tối', .2, 1.8, .02, 'Nền sáng hay tối'),
      row('Cách phủ', (() => { const s = make('select', { id: 'bdFit' }, [new Option('Phủ kín khung', 'cover'), new Option('Thấy trọn hình', 'contain')]); s.setAttribute('aria-label', 'Cách phủ'); return s; })()), make('label', { className: 'toggle' }, [make('input', { id: 'bdFlip', type: 'checkbox' }), ' Lật ngang']), Object.assign(row('Bắt đầu từ', make('input', { id: 'bdStart', type: 'number', min: 0, step: .1, title: 'Giây của video hiện ở đầu cảnh' }), 'giây'), { id: 'bdStartRow' }), make('button', { type: 'button', id: 'bdReset', textContent: 'Đưa về mặc định' })])])]);
  const swatch = (id, list, key) => { const w = make('div', { id, className: 'bdSw' }); for (const [c, t] of list) { const b = make('button', { type: 'button', title: t }); b.style.setProperty('--c', c); b.dataset.c = c; b.setAttribute('aria-label', t); b.onclick = () => { b.blur(); edit({ [key]: c }, 'Đã đổi màu phông'); }; w.append(b); } const i = make('input', { type: 'color', title: 'Màu khác' }); i.setAttribute('aria-label', 'Màu khác'); i.oninput = () => slideLive({ [key]: i.value }); i.onchange = () => slideEnd('đã đổi màu phông'); w.append(i); return w; };
  const color = make('div', { id: 'bdColor', className: 'bdPart' }, [row('Màu nền', swatch('bdColors', COLORS.map(c => [c, 'Màu ' + c]), 'color'))]);
  const green = make('div', { id: 'bdGreen', className: 'bdPart' }, [row('Màu phông', swatch('bdKeys', [[CHROMA.green, 'Xanh lá'], [CHROMA.blue, 'Xanh dương']], 'chroma')), make('p', { id: 'bdWarn', className: 'hint', hidden: true }), make('button', { type: 'button', id: 'bdToExport', className: 'primary', textContent: 'Xuất video phông xanh…' })]);
  const common = make('div', { id: 'bdCommon', className: 'bdPart' }, [slide('bdShadow', 'Bóng dưới chân', 0, 1, .02, 'Bóng nhân vật đổ xuống sàn, 0 là không có'), make('label', { className: 'toggle', title: 'Đồ nhân vật đang cầm thì luôn được giữ' }, [make('input', { id: 'bdProps', type: 'checkbox' }), ' Hiện cả vật thể trong cảnh'])]);
  box.append(kinds, file, scene, media, color, green, common, make('div', { className: 'bdSep' }), make('div', { id: 'bdLightRow', className: 'bdBtns' }, [light, lens]));
  document.body.append(add); $('bdExport')?.querySelector('.stack').append($('record')); $('record').classList.add('primary');
  const view = $('view'); if (view) view.append(make('div', { id: 'bdFrame', hidden: true }, [make('i')])); wire(file, add); return true;
}

// ---------- ghi vào cảnh ----------
function ready() { const e = E(); if (!e?.project || e.recording) return false; if (e.unsaved && $('autoKey')?.checked) e.commit(); return true; }
function edit(c, msg) { if (!ready()) return false; let ok = false; try { ok = E().mutate(p => setBackdrop(p, c), msg + UNDO); } catch (err) { say(err.message); } sig = ''; sync(); return ok; }
function slideLive(c) { if (!live) { if (!ready() || !E().tweenBegin()) return; live = true; } E().tweenLive(p => setBackdrop(p, c)); sig = ''; sync(); }
function slideEnd(msg) { if (!live) return; live = false; E().tweenEnd('Phông nền: ' + msg + UNDO); sig = ''; sync(); }
function pick(k) {
  const b = backdropOf(E().project); if ((k === 'image' || k === 'video') && !b[k]) { chooseFile(k); return; } if (k === b.kind) return; const name = { scene: 'cảnh 3D', image: 'ảnh', video: 'video', color: 'màu trơn', green: 'phông xanh' }[k]; edit({ kind: k }, `Phía sau nhân vật giờ là ${name}`);
}
function chooseFile(k) { const f = $('bdFile'); f.accept = k === 'video' ? 'video/*' : 'image/*'; f.click(); }
async function takeFile(f) {
  if (!f) return; busy = 'Đang nạp ' + f.name + '…'; sig = ''; sync(); try { const { kind, ...rec } = await keepFile(f); edit({ kind, [kind]: rec, zoom: 1, x: 0, y: 0 }, `Đã đặt ${kind === 'video' ? 'video' : 'ảnh'} "${f.name}" làm phông nền`); } catch (e) { say(e.message); } finally { busy = ''; sig = ''; sync(); }
}
// ảnh phẳng hoặc model đứng trong cảnh: đặt phía sau nhân vật, chạm sàn
async function addFile(f) {
  if (!f) return; const e = E(); say('Đang nạp ' + f.name + '…');
  try { const { importSceneModel, PICTURE_EXT } = await import('./3d/character-models.js'), a = await importSceneModel(f), C = e.project.characters.map(c => c.position || [0, 0, 0]), flat = PICTURE_EXT.test(f.name), x = C.reduce((s, c) => s + c[0], 0) / (C.length || 1), z = Math.min(0, ...C.map(c => c[2])) - (flat ? 2.5 : 1.5 + a.size[2] / 2); const i = e.addModel(a, [+x.toFixed(2), +(a.size[1] / 2).toFixed(3), +z.toFixed(2)]); if (i >= 0) say(`Đã đặt "${a.name}" phía sau nhân vật, kéo mũi tên để dời, mục Co giãn để phóng to${UNDO}`); } catch (err) { say(err.message); }
}
/** Sang Camera Studio, mở thẻ Xuất video với kiểu nền đã chọn. */
function openExport(kind) {
  const go = () => { document.querySelector('.tabs button[data-tab="export"]')?.click(); const d = $('bdExport')?.closest('details'); if (d) { d.open = true; const b = d.closest('.tabbody'); if (b) b.scrollTop = 0; } if (kind && $('bdOut')) $('bdOut').value = kind; hint(); }; if (film()) return go(); document.querySelector('#rc8Nav [data-workspace="film"]')?.click(); setTimeout(go, 80);
}
const HINTS = { see: 'Video đúng những gì đang thấy qua camera quay, kể cả phông nền ở thẻ Dựng cảnh.', green: 'Nền một màu xanh, chỉ có nhân vật và đồ đang cầm. Đưa vào CapCut, Premiere… rồi dùng công cụ tách phông (chroma key). Màu phông và bóng chỉnh ở thẻ Dựng cảnh.', webm: 'Không cần tách phông, thả thẳng lên cảnh khác là xong. Trình duyệt, OBS và một số phần mềm dựng đọc được.', png: 'Mỗi khung một ảnh nền trong suốt, phần mềm nào cũng đọc được. File nặng, hợp với đoạn ngắn.' };
function hint() { if ($('bdOutHint')) $('bdOutHint').textContent = HINTS[$('bdOut').value] || ''; }

function wire(file, add) {
  file.onchange = () => { const f = file.files[0]; file.value = ''; takeFile(f); }; add.onchange = () => { const f = add.files[0]; add.value = ''; addFile(f); };
  $('bdPick').onclick = () => { $('bdPick').blur(); chooseFile(backdropOf(E().project).kind); }; $('bdToExport').onclick = () => { $('bdToExport').blur(); openExport('green'); }; $('bdReset').onclick = () => { $('bdReset').blur(); edit({ zoom: 1, x: 0, y: 0, blur: 0, light: 1, flip: false, fit: 'cover', start: 0 }, 'Đã đưa nền về mặc định'); };
  const key = () => backdropOf(E().project).kind === 'green', S = { bdZoom: v => [{ zoom: v }, 'đã phóng to thu nhỏ'], bdX: v => [{ x: v }, 'đã dời ngang'], bdY: v => [{ y: v }, 'đã dời lên xuống'], bdBlur: v => [{ blur: v }, 'đã đổi độ mờ'], bdLight: v => [{ light: v }, 'đã đổi sáng tối'], bdShadow: v => [key() ? { keyShadow: v } : { shadow: v }, 'đã đổi bóng dưới chân'] };
  for (const id in S) { const i = $(id); i.oninput = () => slideLive(S[id](+i.value)[0]); i.onchange = () => { slideEnd(S[id](0)[1]); i.blur(); }; i.ondblclick = () => edit(S[id]({ bdZoom: 1, bdLight: 1 }[id] ?? 0)[0], 'Đã đưa về mặc định'); }
  $('bdFit').onchange = () => { $('bdFit').blur(); edit({ fit: $('bdFit').value }, 'Đã đổi cách phủ nền'); }; $('bdFlip').onchange = () => { $('bdFlip').blur(); edit({ flip: $('bdFlip').checked }, 'Đã lật nền'); }; $('bdStart').onchange = () => { const v = +$('bdStart').value; $('bdStart').blur(); edit({ start: v >= 0 ? v : 0 }, 'Đã đổi giây bắt đầu của video nền'); };
  $('bdProps').onchange = () => { const v = $('bdProps').checked; $('bdProps').blur(); edit(key() ? { keyProps: v } : { props: v }, v ? 'Đã hiện vật thể trong cảnh' : 'Chỉ còn nhân vật và đồ đang cầm'); };
  if ($('bdOut')) { $('bdOut').onchange = () => { $('bdOut').blur(); hint(); }; hint(); } $('bdRange')?.addEventListener('change', () => $('bdRange').blur());
  addEventListener('ams-backdrop', () => { sig = ''; sync(); }); new ResizeObserver(() => { const p = document.querySelector('aside.panel'); if (p) document.body.style.setProperty('--bdPanel', p.offsetWidth + 'px'); }).observe(document.querySelector('aside.panel')); setInterval(sync, 200);
}
// khung sẽ xuất ra: phần ngoài khung làm tối đi, chỉ ở Camera Studio
function frame() { const f = $('bdFrame'), v = $('view'), e = E(); if (!f) return; const W = v.clientWidth, H = v.clientHeight, a = film() && e?.videoAspect?.(), r = a && frameIn(W, H, a), show = !!r && !e.recording && (W - r.w > 3 || H - r.h > 3); f.hidden = !show; if (!show) return; const w = Math.round(r.w), h = Math.round(r.h), s = f.firstChild.style; s.width = w + 'px'; s.height = h + 'px'; s.left = Math.round((W - w) / 2) + 'px'; s.top = Math.round((H - h) / 2) + 'px'; }
function sync() {
  const e = E(); frame(); if (!e?.project || !$('bdKinds')) return; const b = backdropOf(e.project), f = b.kind === 'image' ? b.image : b.kind === 'video' ? b.video : null, st = f ? fileState(f, b.kind) : 'none', s = [e.revision, b.kind, st, busy].join('|'); if (s === sig) return; sig = s;
  for (const x of $('bdKinds').children) { const on = x.dataset.k === b.kind; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); } const k = b.kind, key = k === 'green';
  $('bdScene').hidden = k !== 'scene'; $('bdMedia').hidden = !f; $('bdColor').hidden = k !== 'color'; $('bdGreen').hidden = !key; $('bdCommon').hidden = k === 'scene'; $('bdStartRow').hidden = k !== 'video';
  if (f || busy) { const bad = !busy && st !== 'ok' && st !== 'loading'; $('bdName').textContent = busy || (st === 'missing' ? `Máy này không có file "${f.name}", bấm Đổi file để chọn lại` : bad ? st : f.name); $('bdName').classList.toggle('bad', bad); $('bdName').title = f?.name || ''; }
  const put = (id, v, t) => { const i = $(id); if (document.activeElement !== i || !live) i.value = v; const o = $(id + 'O'); if (o) o.textContent = t; }, pc = v => Math.round(v * 100) + '%', sh = key ? b.keyShadow : b.shadow; put('bdZoom', b.zoom, pc(b.zoom)); put('bdX', b.x, pc(b.x)); put('bdY', b.y, pc(b.y)); put('bdBlur', b.blur, pc(b.blur)); put('bdLight', b.light, pc(b.light)); put('bdShadow', sh, sh ? pc(sh) : 'tắt'); $('bdFit').value = b.fit; $('bdFlip').checked = b.flip; if (document.activeElement !== $('bdStart')) $('bdStart').value = b.start; $('bdProps').checked = key ? b.keyProps : b.props;
  for (const [id, v] of [['bdColors', b.color], ['bdKeys', b.chroma]]) { for (const x of $(id).querySelectorAll('button')) x.classList.toggle('on', x.dataset.c === v.toLowerCase()); if (!live) $(id).querySelector('input').value = v; }
  const bad = key ? keyClash(e.project, b.chroma) : []; $('bdWarn').hidden = !bad.length; if (bad.length) { const other = [['xanh lá', CHROMA.green], ['xanh dương', CHROMA.blue]].find(([, c]) => !keyClash(e.project, c).length); $('bdWarn').textContent = `${bad.join(', ')} có màu gần với phông nên lúc tách nền sẽ bị thủng.${other ? ` Đổi sang phông ${other[0]} là ổn.` : ' Đổi màu nhân vật, hoặc xuất kiểu nền trong suốt.'}`; }
}

if (typeof document !== 'undefined' && E()) { css(); if (build()) { globalThis.__amsBackdropUI = { openExport, takeFile, addFile }; sync(); E().redraw?.(); } }
