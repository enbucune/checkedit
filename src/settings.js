// Bảng Cài đặt (O): độ nét khi xem và thông số chụp ảnh làm phim. Lưu lại giữa các lần mở.
const KEY = 'the-gioi-settings-v1';

export const PREVIEW_MODES = [
  { key: 'auto', label: 'Tự động: nét nhất mà vẫn mượt' },
  { key: 'max', label: 'Luôn nét nhất (có thể giật)' },
  { key: 'saver', label: 'Tiết kiệm pin (1×)' },
];
export const STYLES = [
  { key: 'anime', label: 'Anime: tô mảng, viền nét' },
  { key: 'real', label: 'Tự nhiên (đổ bóng mượt)' },
];
export const SHADES = [
  { key: 'capture', label: 'Chỉ khi chụp ảnh (khuyên dùng)' },
  { key: 'always', label: 'Luôn bật (nặng hơn)' },
  { key: 'off', label: 'Tắt' },
];
export const ASPECTS = [
  { key: '16:9', label: '16:9 (phim, YouTube)', value: 16 / 9 },
  { key: '2.39:1', label: '2.39:1 (màn ảnh rộng điện ảnh)', value: 2.39 },
  { key: '4:3', label: '4:3', value: 4 / 3 },
  { key: '1:1', label: '1:1 (vuông)', value: 1 },
  { key: '9:16', label: '9:16 (dọc, điện thoại)', value: 9 / 16 },
];
export const SIZES = [
  { key: 1920, label: 'Full HD (cạnh dài 1920)' },
  { key: 2560, label: '2K (cạnh dài 2560)' },
  { key: 3840, label: '4K (cạnh dài 3840)' },
];
export const SAMPLES = [
  { key: 1, label: '1× — nhanh, như lúc xem' },
  { key: 2, label: '2× — rất mịn (khuyên dùng)' },
  { key: 3, label: '3× — mịn nhất, chậm hơn' },
];
export const FORMATS = [
  { key: 'png', label: 'PNG (không mất chất lượng)' },
  { key: 'jpeg', label: 'JPEG 95% (file nhẹ)' },
];

const DEFAULTS = { style: 'anime', preview: 'auto', shade: 'capture', aspect: '16:9', size: 3840, ss: 2, format: 'png', borders: true };

export const settings = { ...DEFAULTS };
try {
  Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch {
  /* bỏ qua dữ liệu hỏng */
}
const save = () => localStorage.setItem(KEY, JSON.stringify(settings));

/** Kích thước ảnh chụp theo cài đặt hiện tại. */
export function captureSize() {
  const a = (ASPECTS.find((x) => x.key === settings.aspect) || ASPECTS[0]).value;
  const L = settings.size;
  // làm tròn số chẵn cho bộ mã hoá video
  const even = (v) => Math.round(v / 2) * 2;
  return a >= 1 ? { width: L, height: even(L / a) } : { width: even(L * a), height: L };
}

export function captureLabel() {
  const { width, height } = captureSize();
  return `P Chụp ${width}×${height}`;
}

/**
 * @param {object} o
 * @param {() => void} o.onChange gọi mỗi khi một cài đặt đổi
 * @param {() => string} o.status dòng trạng thái (độ nét đang dùng, FPS)
 */
export function createSettingsPanel({ onChange, status }) {
  const panel = document.createElement('section');
  panel.id = 'settings';
  panel.className = 'panel hidden';
  const select = (name, label, list) =>
    `<label>${label}<select data-k="${name}">${list.map((x) => `<option value="${x.key}">${x.label}</option>`).join('')}</select></label>`;
  panel.innerHTML = `
    <header><b>Cài đặt</b><button data-close title="Đóng (O)">✕</button></header>
    <h4>Khi xem</h4>
    ${select('style', 'Phong cách hình ảnh', STYLES)}
    ${select('preview', 'Độ nét', PREVIEW_MODES)}
    ${select('shade', 'Bóng khe góc (anime)', SHADES)}
    <label class="check"><input type="checkbox" data-k="borders" /> Hiện biên giới quốc gia (B)</label>
    <div class="note" data-status></div>
    <h4>Chụp ảnh làm phim (P)</h4>
    ${select('aspect', 'Khung hình', ASPECTS)}
    ${select('size', 'Độ phân giải', SIZES)}
    ${select('ss', 'Khử răng cưa', SAMPLES)}
    ${select('format', 'Định dạng', FORMATS)}
    <div class="note" data-estimate></div>
    <button data-reset class="reset">Về mặc định</button>`;
  document.body.appendChild(panel);

  const fields = [...panel.querySelectorAll('[data-k]')];
  const estimate = panel.querySelector('[data-estimate]');
  const statusEl = panel.querySelector('[data-status]');
  const refresh = () => {
    for (const f of fields) {
      const v = settings[f.dataset.k];
      if (f.type === 'checkbox') f.checked = !!v;
      else f.value = String(v);
    }
    const { width, height } = captureSize();
    const px = width * height;
    // đo trên M1: ~33 triệu mẫu/giây; RAM: bộ cộng 16 bit + ảnh ra + canvas
    // bật bóng khe góc phải vẽ tràn rộng nên lâu hơn khoảng 4 lần
    const slow = settings.shade !== 'off' && settings.style === 'anime' ? 4 : 1;
    const secs = Math.max(0.3, (px * settings.ss * settings.ss * slow) / 30e6);
    const mb = Math.round((px * 14) / 1e6);
    estimate.textContent = `Ảnh ra ${width}×${height}, vẽ ở ${width * settings.ss}×${height * settings.ss}. Khoảng ${secs.toLocaleString("vi", { maximumFractionDigits: 1 })} giây, cần thêm khoảng ${mb} MB RAM.`;
  };
  for (const f of fields) {
    f.addEventListener('change', () => {
      const k = f.dataset.k;
      settings[k] = f.type === 'checkbox' ? f.checked : typeof DEFAULTS[k] === 'number' ? Number(f.value) : f.value;
      save();
      refresh();
      onChange();
    });
  }
  panel.querySelector('[data-reset]').addEventListener('click', () => {
    Object.assign(settings, DEFAULTS);
    save();
    refresh();
    onChange();
  });
  panel.querySelector('[data-close]').addEventListener('click', () => panel.classList.add('hidden'));
  // không để phím bấm trong bảng điều khiển bay camera
  panel.addEventListener('keydown', (e) => e.stopPropagation());
  setInterval(() => {
    if (!panel.classList.contains('hidden')) statusEl.textContent = status();
  }, 500);
  refresh();

  return {
    toggle: () => {
      panel.classList.toggle('hidden');
      statusEl.textContent = status();
    },
    set: (k, v) => {
      settings[k] = v;
      save();
      refresh();
    },
  };
}
