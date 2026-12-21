// Chụp ảnh chất lượng cao để làm phim: vẽ khung hình ở độ phân giải gấp `ss` lần theo từng ô nhỏ
// (mỗi ô có khử răng cưa MSAA của canvas), rồi gộp mỗi ss×ss điểm thành 1 điểm trong không gian màu tuyến tính.
// Vẽ theo ô nên bộ nhớ GPU chỉ cần cho một ô, chạy được trên máy 8 GB.
import * as THREE from 'three';
import { shared } from './shaders.js';

const TILE = 1024;
// vẽ tràn ra ngoài ô để hạt/khói lớn nằm ở mép ô không bị cắt; bóng khe góc cần tràn rộng hơn để không lộ đường ráp
const MARGIN = 96, SHADE_MARGIN = 0.21; // tỉ lệ theo chiều cao khung vẽ

// sRGB 8 bit <-> tuyến tính
const toLin = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  toLin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
const ENC = 16384; // đủ mịn cho vùng tối
const toSrgb = new Uint8ClampedArray(ENC + 1);
for (let i = 0; i <= ENC; i++) {
  const c = i / ENC;
  toSrgb[i] = Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255);
}

/**
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.PerspectiveCamera} o.camera
 * @param {(viewportHeight: number) => void} o.prepare cập nhật cảnh (LOD, kích thước hạt) cho khung hình lớn
 * @param {() => void} o.draw vẽ cảnh một lần lên canvas
 * @param {number} [o.width] @param {number} [o.height] kích thước ảnh ra
 * @param {number} [o.ss] hệ số siêu lấy mẫu (2 = 4 mẫu/điểm, cộng thêm MSAA)
 * @param {boolean} [o.wide] vẽ tràn rộng quanh mỗi ô (khi bật bóng khe góc)
 * @param {(done: number) => void} [o.onProgress]
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function captureFrame({ renderer, camera, prepare, draw, width = 3840, height = 2160, ss = 2, wide = false, onProgress }) {
  const fullW = width * ss, fullH = height * ss;
  const margin = wide ? Math.max(MARGIN, Math.ceil(fullH * SHADE_MARGIN)) : MARGIN;
  const side = TILE + margin * 2;
  const gl = renderer.getContext();
  const buf = new Uint8Array(TILE * TILE * 4);
  // cộng dồn ss*ss mẫu tuyến tính vào số nguyên 16 bit (một nửa bộ nhớ so với Float32)
  const unit = Math.floor(65535 / (ss * ss));
  const lin = toLin.map((v) => Math.round(v * unit));
  const acc = new Uint16Array(width * height * 3);

  // Vẽ thẳng lên canvas (không qua render target) để màu đi đúng đường như lúc xem trên màn hình.
  const canvasEl = renderer.domElement;
  const saved = { aspect: camera.aspect, ratio: renderer.getPixelRatio(), size: renderer.getSize(new THREE.Vector2()), target: renderer.getRenderTarget() };
  canvasEl.style.visibility = 'hidden';
  renderer.setRenderTarget(null);
  renderer.setPixelRatio(1);
  renderer.setSize(side, side, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  shared.uPixelScale.value = ss;
  try {
    prepare(fullH);
    const tilesX = Math.ceil(fullW / TILE), tilesY = Math.ceil(fullH / TILE);
    for (let ty = 0; ty < tilesY; ty++) {
      for (let tx = 0; tx < tilesX; tx++) {
        const x = tx * TILE, y = ty * TILE;
        const tw = Math.min(TILE, fullW - x), th = Math.min(TILE, fullH - y);
        // ô luôn vẽ đủ side x side; phần ra ngoài khung ảnh bị bỏ khi đọc
        camera.setViewOffset(fullW, fullH, x - margin, y - margin, side, side);
        draw();
        // đọc ngay trong cùng tác vụ, trước khi trình duyệt xoá bộ đệm vẽ; gốc toạ độ ở góc dưới
        gl.readPixels(margin, side - margin - th, tw, th, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        for (let r = 0; r < th; r++) {
          const oy = ((y + th - 1 - r) / ss) | 0;
          let k = r * tw * 4;
          for (let c = 0; c < tw; c++, k += 4) {
            const o = (oy * width + (((x + c) / ss) | 0)) * 3;
            acc[o] += lin[buf[k]];
            acc[o + 1] += lin[buf[k + 1]];
            acc[o + 2] += lin[buf[k + 2]];
          }
        }
        onProgress?.((ty * tilesX + tx + 1) / (tilesX * tilesY));
        await new Promise((res) => setTimeout(res, 0)); // cho giao diện kịp cập nhật
      }
    }
  } finally {
    camera.clearViewOffset();
    camera.aspect = saved.aspect;
    camera.updateProjectionMatrix();
    shared.uPixelScale.value = 1;
    renderer.setPixelRatio(saved.ratio);
    renderer.setSize(saved.size.x, saved.size.y, false);
    renderer.setRenderTarget(saved.target);
    canvasEl.style.visibility = '';
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  const img = g.createImageData(width, height);
  const k = ENC / (unit * ss * ss);
  for (let i = 0, j = 0; i < acc.length; i += 3, j += 4) {
    img.data[j] = toSrgb[Math.min(ENC, Math.round(acc[i] * k))];
    img.data[j + 1] = toSrgb[Math.min(ENC, Math.round(acc[i + 1] * k))];
    img.data[j + 2] = toSrgb[Math.min(ENC, Math.round(acc[i + 2] * k))];
    img.data[j + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

export async function downloadCanvas(canvas, name, format = 'png') {
  const blob = await new Promise((res) => canvas.toBlob(res, format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.95));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
