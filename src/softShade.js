// Bóng khe góc toàn cảnh cho lúc quay phim (N8AO, CC0): chỗ các vật sát nhau tối dần, kể cả vật đang động.
// Dùng lại ảnh và độ sâu mà lớp viền nét đã vẽ nên không vẽ cảnh lần hai. Chỉ tải thư viện khi bật.
import * as THREE from 'three';

export class SoftShade {
  constructor() {
    this.pass = null;
    this.loading = null;
  }

  load() {
    this.loading ||= import('n8ao').then(({ N8AOPass }) => {
      const pass = new N8AOPass(new THREE.Scene(), new THREE.PerspectiveCamera(), 2, 2);
      Object.assign(pass.configuration, {
        autoRenderBeauty: false,
        gammaCorrection: false, // màu vào đã là màu cuối
        aoRadius: 0.7, // đơn vị thế giới, gần nửa chiều cao một orc
        distanceFalloff: 0.6,
        intensity: 2.6,
        color: new THREE.Color(0.1, 0.07, 0.2), // bóng ngả tím như nét mực
      });
      pass.autoDetectTransparency = false;
      pass.setQualityMode('High');
      pass.beautyRenderTarget.dispose();
      this.out = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
      this.pass = pass;
    });
    return this.loading;
  }

  /** Trả về ảnh đã thêm bóng; chưa tải xong thì trả ảnh gốc. */
  apply(renderer, rt, camera) {
    const { pass, out } = this;
    if (!pass) return rt.texture;
    if (pass.beautyRenderTarget !== rt || out.width !== rt.width || out.height !== rt.height) {
      pass.beautyRenderTarget = rt;
      pass.setSize(rt.width, rt.height);
      out.setSize(rt.width, rt.height);
    }
    pass.camera = camera;
    const target = renderer.getRenderTarget();
    pass.render(renderer, out);
    renderer.setRenderTarget(target);
    return out.texture;
  }
}
