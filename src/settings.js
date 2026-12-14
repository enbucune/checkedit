// Bảng Cài đặt (O): độ nét khi xem và thông số chụp ảnh làm phim. Lưu lại giữa các lần mở.
const KEY = 'the-gioi-settings-v1';

export const PREVIEW_MODES = [
  { key: 'auto', label: '自動：滑らかさを保って最高画質' },
  { key: 'max', label: '常に最高画質（カクつく場合あり）' },
  { key: 'saver', label: '省電力 (1×)' },
];
export const STYLES = [
  { key: 'anime', label: 'アニメ：ベタ塗り・輪郭線' },
  { key: 'real', label: '自然（なめらかな陰影）' },
];
export const ASPECTS = [
  { key: '16:9', label: '16:9 (phim, YouTube)', value: 16 / 9 },
  { key: '2.39:1', label: '2.39:1（シネマスコープ）', value: 2.39 },
  { key: '4:3', label: '4:3', value: 4 / 3 },
  { key: '1:1', label: '1:1（正方形）', value: 1 },
  { key: '9:16', label: '9:16（縦・スマホ）', value: 9 / 16 },
];
export const SIZES = [
  { key: 1920, label: 'フルHD（長辺 1920）' },
  { key: 2560, label: '2K（長辺 2560）' },
  { key: 3840, label: '4K（長辺 3840）' },
];
export const SAMPLES = [
  { key: 1, label: '1× — 高速・表示と同じ' },
  { key: 2, label: '2× — とても滑らか（推奨）' },
  { key: 3, label: '3× — 最も滑らか・低速' },
];
export const FORMATS = [
  { key: 'png', label: 'PNG（劣化なし）' },
  { key: 'jpeg', label: 'JPEG 95%（軽量）' },
];

const DEFAULTS = { style: 'anime', preview: 'auto', aspect: '16:9', size: 3840, ss: 2, format: 'png', borders: true };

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
  return `P 撮影 ${width}×${height}`;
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
    <header><b>設定</b><button data-close title="閉じる (O)">✕</button></header>
    <h4>Khi xem</h4>
    ${select('style', '画風', STYLES)}
    ${select('preview', '画質', PREVIEW_MODES)}
    <label class="check"><input type="checkbox" data-k="borders" /> 国境を表示 (B)</label>
    <div class="note" data-status></div>
    <h4>映画用撮影 (P)</h4>
    ${select('aspect', 'Khung hình', ASPECTS)}
    ${select('size', '解像度', SIZES)}
    ${select('ss', 'アンチエイリアス', SAMPLES)}
    ${select('format', '形式', FORMATS)}
    <div class="note" data-estimate></div>
    <button data-reset class="reset">初期設定に戻す</button>`;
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
    const secs = Math.max(0.3, (px * settings.ss * settings.ss) / 30e6);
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
