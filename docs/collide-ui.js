// RC21.110 · Nút "Chống xuyên" trong menu ⋯ của khung 3D (collide.js làm phần tính).
// Bật (mặc định): chân không lún sàn / vật thể, tay chân không đâm vào vật thể, thân mình, người khác.
// "Giữ chân giữa 2 key": chân đứng cùng chỗ ở key trước và sau thì giữa hai key đứng yên (giống Plant Feet của Blaze AutoPose).
// Lưu trong project.studio.collide nên xuất file cũng giống hệt khung 3D. Mỗi lần đổi hoàn tác được (Ctrl+Z).
const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit;
const bar = $('camSeg')?.parentElement;
if (bar && !$('collideSeg')) {
  const seg = document.createElement('div'); seg.className = 'seg'; seg.id = 'collideSeg';
  seg.innerHTML = `<button type="button" id="collideBtn"></button><label id="collidePlantL" style="display:flex;gap:4px;align-items:center;font-size:12px;padding:0 6px" title="Chân đứng cùng một chỗ ở key trước và key sau thì giữa hai key cũng đứng yên, không trượt"><input type="checkbox" id="collidePlant"> Giữ chân giữa 2 key</label>`;
  bar.append(seg);
  const place = () => { const pop = document.querySelector('.tidyPop'); if (pop && seg.parentElement !== pop) pop.append(seg); };
  const opts = () => { const c = E()?.project?.studio?.collide; return c === false ? null : (c && typeof c === 'object' ? c : {}); };
  const set = (val, msg) => { const e = E(); if (!e?.project || !e.tweenBegin()) return; e.tweenLive(p => { p.studio ||= {}; p.studio.collide = val; }); e.tweenEnd(msg); paint(); };
  const paint = () => {
    place(); const e = E(); seg.hidden = !e?.project || e.workspace === 'character';
    const o = opts(); $('collideBtn').textContent = o ? 'Chống xuyên: bật' : 'Chống xuyên: tắt'; $('collideBtn').classList.toggle('on', !!o);
    $('collideBtn').title = 'Chân không lún sàn / vật thể, tay chân không đâm vào vật thể, thân mình và người khác · bấm để ' + (o ? 'tắt' : 'bật');
    $('collidePlantL').hidden = !o; $('collidePlant').checked = !!o?.plant;
  };
  $('collideBtn').onclick = () => { const o = opts(); set(o ? false : {}, o ? 'Tắt chống xuyên · Ctrl+Z để hoàn tác' : 'Bật chống xuyên · Ctrl+Z để hoàn tác'); $('collideBtn').blur(); };
  $('collidePlant').onchange = () => { const o = opts() || {}; set({ ...o, plant: $('collidePlant').checked }, ($('collidePlant').checked ? 'Bật' : 'Tắt') + ' giữ chân giữa 2 key · Ctrl+Z để hoàn tác'); };
  setInterval(paint, 500); paint();
}
