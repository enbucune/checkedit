// RC21.146 · Ảnh phẳng dựng đứng trong cảnh: ảnh tách nền (PNG) thì có bóng theo đúng hình, ảnh kín khung thì làm vách / cảnh xa.
// Ảnh hiện đúng màu gốc: bù trước phần chỉnh màu phim (ACES) mà cảnh 3D áp lên sau cùng, nên không bị xỉn hay ngả màu.
import * as T from 'three';

export const pictureLight = { value: 1 };   // độ phơi sáng đang dùng, engine.js cập nhật mỗi khung
const M = (...v) => new T.Matrix3().set(...v);
const IN = M(.59719, .35458, .04823, .076, .90834, .01566, .0284, .13383, .83777).invert(), OUT = M(1.60475, -.53108, -.07367, -.10208, 1.10813, -.00605, -.00327, -.07276, 1.07602).invert();
export function keepColours(mat) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { picIn: { value: IN }, picOut: { value: OUT }, picLight: pictureLight });
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform mat3 picIn, picOut; uniform float picLight;
vec3 picUndo(vec3 c){ vec3 y = clamp(picOut * clamp(c, 0.0, 0.985), 0.0, 1.0), A = 1.0 - 0.983729 * y, B = 0.0245786 - 0.432951 * y; vec3 v = (sqrt(B * B + 4.0 * A * (0.000090537 + 0.238081 * y)) - B) / (2.0 * A); return max(picIn * v, 0.0) * 0.6 / max(picLight, 0.01); }
void main() {`).replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = picUndo(gl_FragColor.rgb);\n#include <tonemapping_fragment>');
  };
  mat.customProgramCacheKey = () => 'ams-picture'; return mat;
}
export async function pictureScene(bytes, name) {
  const type = /\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg', bmp = await createImageBitmap(new Blob([bytes], { type })).catch(() => { throw Error('Không đọc được ảnh này, đổi sang PNG hoặc JPG rồi thử lại'); });
  const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k)); const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close?.();
  let cut = false; if (type !== 'image/jpeg') { const d = cx.getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 28) if (d[i] < 200) { cut = true; break; } }
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; const H = cut ? 2 : 3; // mét
  const mesh = new T.Mesh(new T.PlaneGeometry(H * cv.width / cv.height, H), keepColours(new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, fog: false, transparent: cut, alphaTest: cut ? .35 : 0 }))); mesh.userData.flat = cut ? 'cut' : 'full'; const g = new T.Group(); g.add(mesh); return g;
}
