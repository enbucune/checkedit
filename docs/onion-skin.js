// RC21.77 · Bóng mờ frame trước / sau (onion skin) cho Animation Studio.
// Vẽ "người que" trong suốt: tư thế trước màu cam, tư thế sau màu xanh, càng xa càng mờ.
// Dùng cho cả Pose to Pose (bóng ở key trước / sau) lẫn Straight Ahead (bóng cách vài frame).
// Chỉ hiện cho nhân vật đang chọn (chưa chọn ai thì mọi nhân vật), ẩn khi đang phát / ghi video.
// engine.js draw() gọi globalThis.__amsOnion({sample, scene, time, revision, recording, playing, workspace}) trước khi dựng mốc hiện tại.
import * as T from 'three';

const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, KEY = 'ams-onion';
const MODES = [
  ['k1', 'Key trước / sau'], ['k2', '2 key trước / sau'],
  ['f1', '1 frame trước / sau'], ['f3', '3 frame trước / sau'], ['f3x3', 'Mỗi 3 frame × 3'],
];
const SKIP = /(thumb|index|middle|ring|pinky|finger|toe)|^acc:/i;
const BEFORE = 0xff8a3d, AFTER = 0x3fd6a0;

let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { }
const st = { on: !!saved.on, mode: MODES.some(m => m[0] === saved.mode) ? saved.mode : 'k1' };
const save = () => localStorage.setItem(KEY, JSON.stringify(st));

const group = new T.Group(); group.name = 'onionSkin'; group.renderOrder = 5;
const CYL = new T.CylinderGeometry(1, 1, 1, 8, 1, true), SPH = new T.SphereGeometry(1, 12, 8);
const mats = new Map();
const mat = (color, op) => { const k = color + ':' + op; if (!mats.has(k)) mats.set(k, new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, depthTest: false }) /* vẽ đè lên người thật để luôn thấy bóng */); return mats.get(k); };
const _a = new T.Vector3(), _b = new T.Vector3(), _up = new T.Vector3(0, 1, 0);
let sig = '';

function ghostTimes(p, t, actorIds) {
  const fps = p.fps, eps = .5 / fps, out = [];
  if (st.mode[0] === 'k') {
    const n = +st.mode[1], ts = [...new Set(p.tracks.filter(tr => actorIds.includes(tr.actor) && tr.axis !== 'contact' && tr.axis !== 'attach').flatMap(tr => tr.keys.map(k => Math.round(k[0] * fps) / fps)))].sort((a, b) => a - b);
    const prev = ts.filter(x => x < t - eps).slice(-n).reverse(), next = ts.filter(x => x > t + eps).slice(0, n);
    prev.forEach((x, i) => out.push({ t: x, side: -1, i })); next.forEach((x, i) => out.push({ t: x, side: 1, i }));
  } else {
    const [step, cnt] = st.mode === 'f3x3' ? [3, 3] : [+st.mode.slice(1), 1];
    for (let i = 0; i < cnt; i++) for (const side of [-1, 1]) { const x = t + side * step * (i + 1) / fps; if (x >= -eps && x <= p.duration + eps) out.push({ t: Math.max(0, Math.min(p.duration, x)), side, i }); }
  }
  return out;
}

function segment(parent, a, b, r, m) {
  const len = a.distanceTo(b); if (len < 1e-4) return;
  const c = new T.Mesh(CYL, m); c.scale.set(r, len, r); c.position.copy(a).add(b).multiplyScalar(.5);
  c.quaternion.setFromUnitVectors(_up, _b.copy(b).sub(a).normalize()); parent.add(c);
}

function build(ctx, actorIds) {
  for (const c of [...group.children]) group.remove(c);
  const p = E().project, list = ghostTimes(p, ctx.time, actorIds);
  for (const g of list) {
    const actors = ctx.sample(g.t).filter(a => actorIds.includes(a.spec.id));
    const op = [.34, .2, .12][g.i] ?? .1, m = mat(g.side < 0 ? BEFORE : AFTER, op);
    const holder = new T.Group(); holder.userData.t = g.t; group.add(holder);
    for (const a of actors) {
      const js = a.joints, set = new Set(Object.values(js)), sc = a.spec.bodyScale || 1;
      for (const [n, j] of Object.entries(js)) {
        if (SKIP.test(n)) continue;
        j.getWorldPosition(_a);
        if (/^head$/.test(n)) { const h = new T.Mesh(SPH, m); h.scale.setScalar(.085 * sc); h.position.copy(_a).addScaledVector(_up, .07 * sc); holder.add(h); }
        let par = j.parent; while (par && !set.has(par)) par = par.parent;
        if (!par) continue;
        const pn = Object.keys(js).find(k => js[k] === par); if (pn && SKIP.test(pn)) continue;
        par.getWorldPosition(_b);
        segment(holder, _b.clone(), _a.clone(), (/^(hips|spine|chest|neck)$/.test(n) ? .03 : .02) * sc, m);
      }
    }
  }
  group.traverse(o => { o.raycast = () => { }; }); /* bóng mờ không bắt chuột, bấm xuyên qua tới nhân vật thật */
  return list.length;
}

globalThis.__amsOnion = ctx => {
  if (group.parent !== ctx.scene) ctx.scene.add(group);
  const e = E(), show = st.on && ctx.workspace === 'animation' && !ctx.recording && !ctx.playing && !!e?.project;
  group.visible = show; if (!show) { sig = ''; return; }
  const s = e.selected, chars = e.project.characters.map(c => c.id);
  const actorIds = s?.actor && chars.includes(s.actor) ? [s.actor] : chars;
  const k = [st.mode, ctx.time, ctx.revision, actorIds.join(',')].join('|');
  if (k === sig) return; sig = k;
  const n = build(ctx, actorIds);
  const info = $('onionInfo'); if (info) info.textContent = n ? '' : 'Không có key trước / sau';
};

// ---------- nút trên thanh công cụ khung 3D (chỉ Animation Studio) ----------
const bar = $('camSeg')?.parentElement;
if (bar && !$('onionBtn')) {
  const seg = document.createElement('div'); seg.className = 'seg'; seg.id = 'onionSeg';
  seg.innerHTML = `<button type="button" id="onionBtn"></button><select id="onionMode" aria-label="Kiểu bóng mờ" title="Pose to Pose: bóng ở key trước / sau · Straight Ahead: bóng cách vài frame">${MODES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select><span id="onionInfo" style="font-size:11px;color:#8da0b6;align-self:center"></span>`;
  bar.append(seg); const _tp=()=>{const pop=document.querySelector('.tidyPop');if(pop&&seg.parentElement!==pop){pop.append(seg);const mb=document.querySelector('.tidyMenuBtn');if(mb)mb.title='Công cụ khác: tham chiếu, khoá khớp, kích thước, bóng mờ, null, tên';}};_tp();setInterval(_tp,1000);/* gọn: nằm trong menu ⋯ */
  const btn = $('onionBtn'), sel = $('onionMode');
  const redraw = () => { sig = ''; const e = E(); if (e?.project) e.seek(e.time); };
  const paint = () => {
    seg.hidden = E()?.workspace !== 'animation';
    btn.textContent = st.on ? '👻 Bóng mờ: bật' : '👻 Bóng mờ';
    btn.classList.toggle('on', st.on);
    btn.title = 'Hiện bóng mờ tư thế trước (cam) và sau (xanh) của nhân vật đang chọn · bấm để ' + (st.on ? 'tắt' : 'bật');
    sel.hidden = !st.on; if (!st.on) $('onionInfo').textContent = '';
    sel.value = st.mode;
  };
  btn.onclick = () => { st.on = !st.on; save(); paint(); redraw(); btn.blur(); };
  sel.onchange = () => { st.mode = sel.value; save(); redraw(); sel.blur(); };
  sel.addEventListener('keydown', ev => ev.stopPropagation());
  setInterval(paint, 300); paint();
}
