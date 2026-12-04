// RC21.9 · Gọn giao diện. Chỉ di chuyển / gom các phần tử có sẵn (giữ id và sự kiện), không đổi logic.
// - Thanh công cụ viewport: 1 hàng; Tham chiếu, Khoá khớp, Kích thước gom vào menu "⋯".
// - Bảng góc nhìn (4 góc, Toàn màn hình, Trên/Trái/…) thu vào một nút "Góc nhìn".
// - Dòng hướng dẫn chuột ẩn sau nút "?" ở góc viewport.
// - Công cụ vùng chọn trên timeline chỉ hiện khi đã chọn vùng (xem tidy.css).
const $ = id => document.getElementById(id);

function menu(label, title) {
  const wrap = document.createElement('div'), btn = document.createElement('button'), pop = document.createElement('div');
  wrap.className = 'seg tidyMenu'; btn.type = 'button'; btn.className = 'tidyMenuBtn'; btn.textContent = label; btn.title = title;
  btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
  pop.className = 'tidyPop'; pop.hidden = true;
  const set = open => { pop.hidden = !open; btn.setAttribute('aria-expanded', String(open)); wrap.classList.toggle('open', open); };
  btn.onclick = e => { e.stopPropagation(); set(pop.hidden); };
  document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  wrap.append(btn, pop);
  return { wrap, pop, set };
}

function tidyToolbar() {
  const bar = document.querySelector('.viewport .toolbar');
  if (!bar || bar.dataset.tidy) return;
  bar.dataset.tidy = '1';
  const more = menu('⋯', 'Công cụ khác: tham chiếu, khoá khớp, kích thước');
  for (const id of ['refBtn', 'pinSelBtn']) { const seg = $(id)?.closest('.seg'); if (seg && seg.parentElement === bar) more.pop.append(seg); }
  const metric = bar.querySelector('.rc9Metric'); if (metric) more.pop.append(metric.closest('.seg') || metric);
  // Bấm một mục trong menu thì đóng menu.
  more.pop.addEventListener('click', e => { if (e.target.closest('button')) more.set(false); });
  bar.append(more.wrap);
  // Segment rỗng (mọi nút bên trong đều ẩn) không còn để lại các chấm tròn trên thanh.
  // Chỉ đo khi thanh đang hiện (Character Studio ẩn cả viewport); bỏ class trước khi đo để đo đúng nút con.
  let busy = false;
  const sweep = () => {
    if (busy || !bar.offsetWidth) return;
    busy = true;
    for (const seg of bar.querySelectorAll(':scope > .seg:not(.tidyMenu)')) {
      seg.classList.remove('tidyEmpty');
      seg.classList.toggle('tidyEmpty', !!seg.children.length && ![...seg.children].some(c => c.getClientRects().length && c.offsetWidth > 0));
    }
    mo.takeRecords(); busy = false;
  };
  const mo = new MutationObserver(sweep);
  mo.observe(bar, { subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
  new ResizeObserver(sweep).observe(bar);
  // Đổi studio có thể ẩn/hiện nút bằng CSS mà không chạm vào thanh công cụ.
  $('rc8Nav')?.addEventListener('click', () => requestAnimationFrame(sweep));
  sweep();
}

function tidyViewTools() {
  const tools = $('prodViewTools');
  if (!tools || tools.dataset.tidy) return;
  tools.dataset.tidy = '1';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'tidyViewToggle'; btn.textContent = '◫ Góc nhìn'; btn.title = 'Góc nhìn: 4 góc, toàn màn hình, trên / trái / trước…';
  btn.setAttribute('aria-expanded', 'false');
  btn.onclick = e => { e.stopPropagation(); const open = !tools.classList.contains('open'); tools.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  document.addEventListener('pointerdown', e => { if (!tools.contains(e.target)) { tools.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  tools.prepend(btn);
}

function tidyHint() {
  const hint = $('navHint'), vp = hint?.closest('.viewport');
  if (!hint || !vp || $('tidyHintBtn')) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'tidyHintBtn'; btn.textContent = '?'; btn.title = 'Cách điều khiển chuột';
  btn.onclick = () => vp.classList.toggle('tidyHint');
  vp.append(btn);
}

function tidyNav() {
  const hint = $('rc8ModeHint'), nav = $('rc8Nav');
  if (!hint || !nav) return;
  // Chú thích chế độ chuyển thành tooltip của thanh studio thay vì một dòng chữ dài.
  const sync = () => { nav.title = hint.textContent; };
  new MutationObserver(sync).observe(hint, { childList: true, characterData: true, subtree: true });
  sync();
}

export function tidy() {
  document.body.classList.add('tidy');
  tidyToolbar(); tidyViewTools(); tidyHint(); tidyNav();
}
tidy();
