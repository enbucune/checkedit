// Hiệu ứng ống kính cho camera quay: xoá phông (DOF) và mờ chuyển động (motion blur) theo màn trập.
// Viết bằng GLSL cho WebGLRenderer r160 (TSL cần WebGPURenderer bản mới nên chưa dùng được ở đây).
//
// DOF: vòng nhoè (CoC) tính theo quang học thật từ tiêu cự (mm, đã có key), khẩu độ f/ và khoảng lấy nét
// (= khoảng cách từ camera tới điểm nhìn, cũng đã có key). Cảm biến full-frame cao 24mm như lensToFov.
// Motion blur: render nhiều mẫu thời gian trong khoảng màn trập rồi lấy trung bình, nên cả nhân vật
// lẫn camera đều nhoè đúng như máy quay phim. Ảnh trộn ở dạng HDR tuyến tính rồi mới tone map.
// RC21.146 · Tách nền (matte): cảnh vẽ trên nền trong suốt, có khử răng cưa, chỉnh màu xong mới đặt lên ảnh / màu / phông xanh.
// Nhờ vậy màu phông ra đúng từng số, không bị đèn, sương hay hậu kỳ làm lệch.
import * as THREE from 'three';

const SENSOR_H = 24; // mm, khớp với lensToFov trong core.js

const quadVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Bokeh một lượt (Dennis Gustafsson): lấy mẫu theo xoắn ốc vàng, mỗi mẫu tự so vòng nhoè của nó.
const dofFS = `
#include <packing>
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 texel;
uniform float cameraNear, cameraFar;
uniform float focusMM, focalMM, fstop, pxPerMM, maxBlur, weight, matte;
varying vec2 vUv;
#define GOLDEN 2.39996323
#define RAD_SCALE 1.2
float viewZ(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar) * 1000.0; }
float cocPx(float z){
  float f = focalMM, S = max(focusMM, f * 1.01);
  float c = (f * f / fstop) * abs(z - S) / (z * (S - f));   // đường kính vòng nhoè trên cảm biến (mm)
  return min(c * pxPerMM * 0.5, maxBlur);                    // bán kính theo pixel
}
vec4 look(vec2 uv){ vec4 c = texture2D(tColor, uv); return vec4(c.rgb, matte > 0.5 ? c.a : 1.0); }
void main(){
  float cz = viewZ(vUv), cs = cocPx(cz);
  vec4 col = look(vUv);
  if (maxBlur > 0.5) {
    float tot = 1.0, r = RAD_SCALE, ang = 0.0;
    for (int i = 0; i < 400; i++) {
      if (r >= maxBlur) break;
      vec2 tc = vUv + vec2(cos(ang), sin(ang)) * texel * r;
      vec4 sc = look(tc);
      float sz = viewZ(tc), ss = cocPx(sz);
      if (sz > cz) ss = clamp(ss, 0.0, cs * 2.0);              // nền phía sau không loang đè lên vật nét phía trước
      float m = smoothstep(r - 0.5, r + 0.5, ss);
      col += mix(col / tot, sc, m); tot += 1.0;
      r += RAD_SCALE / r; ang += GOLDEN;
    }
    col /= tot;
  }
  gl_FragColor = col * weight;
}`;

// Cộng một mẫu thời gian (ảnh HDR) vào bộ trộn mờ chuyển động với trọng số 1/n.
const addFS = `
uniform sampler2D tColor;
uniform float weight, matte;
varying vec2 vUv;
void main(){ vec4 c = texture2D(tColor, vUv); gl_FragColor = vec4(c.rgb, matte > 0.5 ? c.a : 1.0) * weight; }`;

// Ảnh HDR đã trộn → tone map + chuyển màu ra màn hình theo cài đặt hiện tại của renderer.
const outFS = `
uniform sampler2D tAccum, tPlate;
uniform float matte, hasPlate, view;   // view: 0 = ghép lên nền, 1 = chỉ độ phủ (trắng đen), 2 = chỉ màu, chưa ghép
uniform vec3 back;                     // màu nền, đúng số sRGB
varying vec2 vUv;
void main(){
  vec4 a = texture2D(tAccum, vUv);
  gl_FragColor = vec4(a.rgb / max(a.a, 1e-4), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if (matte > 0.5) {
    float k = clamp(a.a, 0.0, 1.0);
    if (view > 1.5) gl_FragColor.a = 1.0;
    else if (view > 0.5) gl_FragColor = vec4(vec3(k), 1.0);
    else gl_FragColor = vec4(mix(hasPlate > 0.5 ? texture2D(tPlate, vUv).rgb : back, clamp(gl_FragColor.rgb, 0.0, 1.0), k), 1.0);
  }
}`;

export class LensFX {
  constructor(renderer) {
    this.renderer = renderer;
    const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true };
    this.sceneRT = new THREE.WebGLRenderTarget(1, 1, opt);
    this.sceneRT.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.accumRT = new THREE.WebGLRenderTarget(1, 1, { ...opt, depthBuffer: false });
    this.dofMat = new THREE.ShaderMaterial({
      vertexShader: quadVS, fragmentShader: dofFS, depthTest: false, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: {
        tColor: { value: this.sceneRT.texture }, tDepth: { value: this.sceneRT.depthTexture }, texel: { value: new THREE.Vector2() },
        cameraNear: { value: .1 }, cameraFar: { value: 100 }, focusMM: { value: 3000 }, focalMM: { value: 35 }, fstop: { value: 2.8 },
        pxPerMM: { value: 45 }, maxBlur: { value: 0 }, weight: { value: 1 }, matte: { value: 0 },
      },
    });
    this.dofRT = new THREE.WebGLRenderTarget(1, 1, { ...opt, depthBuffer: false });
    this.addMat = new THREE.ShaderMaterial({
      vertexShader: quadVS, fragmentShader: addFS, depthTest: false, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { tColor: { value: this.sceneRT.texture }, weight: { value: 1 }, matte: { value: 0 } },
    });
    this.outMat = new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: outFS, depthTest: false, depthWrite: false, uniforms: { tAccum: { value: this.accumRT.texture }, tPlate: { value: null }, matte: { value: 0 }, hasPlate: { value: 0 }, view: { value: 0 }, back: { value: new THREE.Vector3() } } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.dofMat); this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.size = new THREE.Vector2();
  }

  fit() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    if (!s.equals(this.size)) { this.size.copy(s); this.sceneRT.setSize(s.x, s.y); this.accumRT.setSize(s.x, s.y); this.dofRT.setSize(s.x, s.y); this.matteRT?.setSize(s.x, s.y); }
    return s;
  }

  // Khung vẽ riêng cho kiểu tách nền: khử răng cưa 4 mẫu để viền nhân vật mịn khi ghép.
  matteTarget(s) {
    if (!this.matteRT) { this.matteRT = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: 4 }); this.matteRT.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType); }
    return this.matteRT;
  }
  // Vẽ lại ảnh vừa xong ở dạng khác (độ phủ, màu chưa ghép) mà không phải dựng cảnh lần nữa.
  show(view) { const r = this.renderer, auto = r.autoClear; r.autoClear = false; this.outMat.uniforms.view.value = view; this.quad.material = this.outMat; try { r.setRenderTarget(null); r.render(this.quadScene, this.quadCam); } finally { r.autoClear = auto; this.outMat.uniforms.view.value = 0; } }

  // samples: danh sách hàm, mỗi hàm đặt cảnh + camera về một thời điểm trong màn trập.
  // dof: null (tắt) hoặc { focus: mét, focal: mm, fstop }.
  // matte: null hoặc { color: [r, g, b] 0–1 (sRGB), plate: texture ảnh nền }. Cảnh phải để nền trống.
  render(scene, camera, samples, dof, matte = null) {
    const r = this.renderer, s = this.fit(), u = this.dofMat.uniforms;
    const oldClear = r.getClearColor(new THREE.Color()), oldAlpha = r.getClearAlpha(), oldAuto = r.autoClear;
    r.autoClear = false;   // tự xoá từng đích, để các mẫu cộng dồn vào accumRT
    const o = this.outMat.uniforms, on = matte ? 1 : 0;
    for (const m of [this.dofMat, this.addMat, this.outMat]) m.uniforms.matte.value = on;
    o.hasPlate.value = matte?.plate ? 1 : 0; o.tPlate.value = matte?.plate || null; if (matte) o.back.value.fromArray(matte.color || [0, 0, 0]);
    try { this._render(scene, camera, samples, dof, s, u, matte ? new THREE.Color(0) : oldClear, matte ? 0 : oldAlpha, matte ? this.matteTarget(s) : this.sceneRT); }
    finally { r.autoClear = oldAuto; r.setClearColor(oldClear, oldAlpha); }
  }

  _render(scene, camera, samples, dof, s, u, oldClear, oldAlpha, sceneRT) {
    const r = this.renderer, n = samples.length, mid = (n - 1) >> 1;
    // Mẫu giữa màn trập vẽ sau cùng: độ sâu của nó (tư thế đúng frame key) dùng cho xoá phông.
    const order = [...samples.keys()].filter(k => k !== mid).concat(mid);
    r.setRenderTarget(this.accumRT); r.setClearColor(0x000000, 0); r.clear(true, false, false);
    let lensAt = dof;
    for (const k of order) {
      const d = samples[k]() ?? dof; if (k === mid) lensAt = d;
      r.setRenderTarget(sceneRT); r.setClearColor(oldClear, oldAlpha); r.clear(); r.render(scene, camera);
      this.addMat.uniforms.weight.value = 1 / n; this.addMat.uniforms.tColor.value = sceneRT.texture; this.quad.material = this.addMat;
      r.setRenderTarget(this.accumRT); r.render(this.quadScene, this.quadCam);
    }
    let src = this.accumRT;
    if (lensAt) {   // xoá phông MỘT lần trên ảnh đã trộn (trước đây chạy lại cho từng mẫu → nặng gấp n lần)
      u.tColor.value = this.accumRT.texture; u.tDepth.value = sceneRT.depthTexture;
      u.texel.value.set(1 / s.x, 1 / s.y); u.cameraNear.value = camera.near; u.cameraFar.value = camera.far; u.weight.value = 1;
      u.focusMM.value = lensAt.focus * 1000; u.focalMM.value = lensAt.focal; u.fstop.value = lensAt.fstop;
      u.pxPerMM.value = s.y / SENSOR_H; u.maxBlur.value = Math.round(s.y * .014);
      this.quad.material = this.dofMat; r.setRenderTarget(this.dofRT); r.setClearColor(0x000000, 0); r.clear(true, false, false); r.render(this.quadScene, this.quadCam);
      src = this.dofRT;
    }
    this.outMat.uniforms.tAccum.value = src.texture;
    this.quad.material = this.outMat; r.setRenderTarget(null); r.render(this.quadScene, this.quadCam);
  }
}
