// Viền nét kiểu anime: vẽ cảnh vào bộ đệm có độ sâu, rồi tô đậm mép bóng (silhouette)
// ở chỗ độ sâu nhảy bậc. Nét mờ dần theo khoảng cách để núi xa không thành rối nét.
import * as THREE from 'three';
import { shared } from './shaders.js';

/** Giới hạn vùng vẽ (điểm ảnh, gốc dưới trái) trên bộ đệm hoặc trên canvas (target = null). */
export function setScissor(renderer, target, rect) {
  if (target) {
    target.scissorTest = !!rect;
    if (rect) target.scissor.set(...rect);
    else target.scissor.set(0, 0, target.width, target.height);
    renderer.setRenderTarget(target);
    return;
  }
  renderer.setRenderTarget(null);
  renderer.setScissorTest(!!rect);
  if (rect) {
    const k = 1 / renderer.getPixelRatio();
    renderer.setScissor(rect[0] * k, rect[1] * k, rect[2] * k, rect[3] * k);
  }
}

export class Outline {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(2, 2, { samples: Outline.samples });
    this.rt.depthTexture = new THREE.DepthTexture(2, 2);
    this.rt.depthTexture.type = THREE.UnsignedIntType;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.rt.texture },
        tDepth: { value: this.rt.depthTexture },
        uTexel: { value: new THREE.Vector2() },
        uNear: { value: 0.1 },
        uFar: { value: 1000 },
        uWidth: { value: 1 },
        // hàng z và w của ma trận chiếu ngược; w hàng z = 0 nghĩa là phép chiếu thường
        uRowZ: { value: new THREE.Vector4() },
        uRowW: { value: new THREE.Vector4() },
        uSkewed: { value: false },
        uNight: shared.uNight,
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform vec2 uTexel;
        uniform float uNear, uFar, uWidth, uNight;
        uniform vec4 uRowZ, uRowW;
        uniform bool uSkewed;
        varying vec2 vUv;
        float lin(vec2 uv) {
          float z = texture2D(tDepth, uv).r * 2.0 - 1.0;
          if (uSkewed) {
            vec4 p = vec4(uv * 2.0 - 1.0, z, 1.0);
            return min(uFar, -dot(uRowZ, p) / max(dot(uRowW, p), 1e-7));
          }
          return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear));
        }
        void main() {
          vec3 col = texture2D(tColor, vUv).rgb;
          vec2 o = uTexel * uWidth;
          float c = lin(vUv);
          float l = lin(vUv - vec2(o.x, 0.0)), r = lin(vUv + vec2(o.x, 0.0));
          float d = lin(vUv - vec2(0.0, o.y)), u = lin(vUv + vec2(0.0, o.y));
          // mép phía vật ở gần: điểm giữa gần hơn hẳn một bên (so tương đối và tuyệt đối)
          float jump = max(max(l, r), max(u, d)) - c;
          float e = smoothstep(0.05, 0.12, jump / c) * smoothstep(0.25, 0.6, jump);
          // nếp gãy trên cùng một mặt (mái, vách): đạo hàm bậc hai
          float crease = max(l + r - 2.0 * c, u + d - 2.0 * c) / c;
          e = max(e, smoothstep(0.03, 0.07, crease) * 0.6);
          // nét chi tiết trên nhà cửa: chỗ độ sáng đổi gắt (hàng ngói, khung cửa, cột, mép mái)
          vec4 cc = texture2D(tColor, vUv);
          float marked = step(cc.a, 0.75);
          if (marked > 0.0 && c < 90.0) {
            float lc = dot(cc.rgb, vec3(0.299, 0.587, 0.114));
            float gx = dot(texture2D(tColor, vUv + vec2(o.x, 0.0)).rgb - texture2D(tColor, vUv - vec2(o.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
            float gy = dot(texture2D(tColor, vUv + vec2(0.0, o.y)).rgb - texture2D(tColor, vUv - vec2(0.0, o.y)).rgb, vec3(0.299, 0.587, 0.114));
            float g = length(vec2(gx, gy)) / (lc + 0.25);
            // chỉ tô phía tối của bậc sáng để nét gọn một bên
            float darkSide = step(lc, dot(texture2D(tColor, vUv + vec2(o.x, o.y)).rgb + texture2D(tColor, vUv - vec2(o.x, o.y)).rgb, vec3(0.1495, 0.2935, 0.057)) + 0.01);
            e = max(e, smoothstep(0.22, 0.42, g) * darkSide * 0.75 * (1.0 - smoothstep(35.0, 90.0, c)));
          }
          e *= 1.0 - smoothstep(120.0, 380.0, c);
          e *= step(c, uFar * 0.98);
          vec3 ink = col * vec3(0.3, 0.27, 0.36);
          gl_FragColor = vec4(mix(col, ink, e * (0.85 - uNight * 0.35)), 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(quad);
    this.cam = new THREE.Camera();
    this.size = new THREE.Vector2();
    this.shade = null; // SoftShade khi bật bóng khe góc
  }

  /**
   * under(renderer, rt): vẽ lót trước thế giới, để lại độ sâu cho thế giới che đúng (cửa đại sảnh orc).
   * rect: chỉ vẽ trong ô [x, y, w, h] điểm ảnh; skewed: phép chiếu đã bị nghiêng mặt cắt gần.
   */
  render(renderer, scene, camera, { under = null, rect = null, skewed = false } = {}) {
    renderer.getDrawingBufferSize(this.size);
    if (this.rt.width !== this.size.x || this.rt.height !== this.size.y) this.rt.setSize(this.size.x, this.size.y);
    const u = this.mat.uniforms;
    u.uTexel.value.set(1 / this.size.x, 1 / this.size.y);
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    // nét khoảng 1 điểm màn hình khi xem; khi chụp siêu lấy mẫu thì to theo số mẫu
    u.uWidth.value = Math.max(renderer.getPixelRatio(), 1) * shared.uPixelScale.value;
    u.uSkewed.value = skewed;
    if (skewed) {
      const e = camera.projectionMatrixInverse.elements;
      u.uRowZ.value.set(e[2], e[6], e[10], e[14]);
      u.uRowW.value.set(e[3], e[7], e[11], e[15]);
    }
    const prev = renderer.getRenderTarget();
    const auto = renderer.autoClear;
    setScissor(renderer, this.rt, rect);
    if (under) {
      under(renderer, this.rt);
      renderer.autoClear = false;
    }
    renderer.render(scene, camera);
    renderer.autoClear = auto;
    setScissor(renderer, this.rt, null);
    // cảnh thấy qua ô cửa dùng phép chiếu nghiêng nên bỏ qua bóng khe góc
    u.tColor.value = this.shade && !rect && !skewed ? this.shade.apply(renderer, this.rt, camera) : this.rt.texture;
    setScissor(renderer, prev, rect);
    renderer.render(this.scene, this.cam);
    if (rect) setScissor(renderer, prev, null);
  }
}
// số mẫu khử răng cưa của bộ đệm (đổi khi cần thử hiệu năng)
Outline.samples = 0;
