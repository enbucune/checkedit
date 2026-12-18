// RC21.77 · Camera Studio: nút "Tên" trên thanh công cụ khung 3D để hiện / ẩn nhãn tên nhân vật và vật thể (#labels).
// Chỉ ảnh hưởng Camera Studio; Character / Animation Studio vẫn hiện tên như cũ. Nhớ lựa chọn trên máy này.
const $ = id => document.getElementById(id), E = () => globalThis.__amsEdit, KEY = 'ams-cam-labels';

const st = document.createElement('style');
st.textContent = 'body.amsCamNoLabels #labels{display:none!important}';
document.head.append(st);

const bar = $('camSeg')?.parentElement;
if (bar && !$('camLabelsBtn')) {
  const seg = document.createElement('div'), btn = document.createElement('button');
  seg.className = 'seg'; seg.id = 'camLabelsSeg';
  btn.type = 'button'; btn.id = 'camLabelsBtn';
  seg.append(btn); bar.append(seg); const _tp=()=>{const pop=document.querySelector('.tidyPop');if(pop&&seg.parentElement!==pop){pop.append(seg);const mb=document.querySelector('.tidyMenuBtn');if(mb)mb.title='Công cụ khác: tham chiếu, khoá khớp, kích thước, bóng mờ, null, tên';}};_tp();setInterval(_tp,1000);/* gọn: nằm trong menu ⋯ */
  let show = localStorage.getItem(KEY) !== '0';
  const paint = () => {
    const film = E()?.workspace === 'film';
    seg.hidden = !film;
    document.body.classList.toggle('amsCamNoLabels', film && !show);
    btn.textContent = show ? '🏷 Tên: hiện' : '🏷 Tên: ẩn';
    btn.classList.toggle('on', show);
    btn.title = (show ? 'Đang hiện' : 'Đang ẩn') + ' tên nhân vật và vật thể trong khung 3D · bấm để ' + (show ? 'ẩn' : 'hiện');
  };
  btn.onclick = () => { show = !show; localStorage.setItem(KEY, show ? '1' : '0'); paint(); };
  setInterval(paint, 250); paint();
}
