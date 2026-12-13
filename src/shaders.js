// Khối GLSL dùng chung: bầu trời, sương khí quyển, tone mapping, bóng mây.
import * as THREE from 'three';

export const shared = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
  uSunColor: { value: new THREE.Color() },
  uSkyZenith: { value: new THREE.Color() },
  uSkyHorizon: { value: new THREE.Color() },
  uAmbient: { value: new THREE.Color() },
  uNight: { value: 0 },
  uFogDensity: { value: 0.00016 },
  uNoise: { value: null },
  uOvercast: { value: 0 },
  uRainbow: { value: 0 },
  // >1 khi chụp ảnh siêu lấy mẫu: hạt và nét mảnh phải to theo để ảnh gộp lại trông như lúc xem
  uPixelScale: { value: 1 },
  // 1: phong cách anime (đổ bóng theo mảng, màu tươi, bóng ngả lạnh)
  uAnime: { value: 1 },
};

// Đổi giờ trong ngày -> màu mặt trời, trời, ánh sáng môi trường
export function setTimeOfDay(hour) {
  const a = ((hour - 6) / 12) * Math.PI;
  const elev = Math.sin(a);
  shared.uSunDir.value.set(Math.cos(a) * 0.9, Math.max(elev, -0.25) * 0.95 + 0.02, 0.42).normalize();
  // khi mặt trời lặn hẳn, nguồn sáng chuyển thành mặt trăng
  if (elev < -0.1) shared.uSunDir.value.set(-Math.cos(a) * 0.5, 0.65, -0.45).normalize();
  const day = THREE.MathUtils.smoothstep(elev, -0.12, 0.35);
  const golden = THREE.MathUtils.smoothstep(elev, -0.1, 0.05) * (1 - THREE.MathUtils.smoothstep(elev, 0.12, 0.6));
  const mix = (n, d, g, gk) => new THREE.Color(n).lerp(new THREE.Color(d), day).lerp(new THREE.Color(g), golden * gk);
  // giá trị tuyến tính (THREE.Color tự đổi từ sRGB)
  shared.uSunColor.value.copy(mix(0x8fa6da, 0xfff2dc, 0xff9a4a, 0.85)).multiplyScalar(0.55 + 2.1 * day);
  shared.uSkyZenith.value.copy(mix(0x0b1530, 0x3d78c8, 0x4a5f9a, 0.6));
  shared.uSkyHorizon.value.copy(mix(0x22335c, 0xb4d0ea, 0xf3a972, 0.8));
  shared.uAmbient.value.copy(mix(0x4a64a0, 0x8fa9cc, 0xb08a8a, 0.5)).multiplyScalar(0.9);
  shared.uNight.value = 1 - THREE.MathUtils.smoothstep(elev, -0.05, 0.18);
}

export const noiseGLSL = /* glsl */ `
uniform sampler2D uNoise;
float tnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return textureLod(uNoise, (i + f + 0.5) / 256.0, 0.0).r;
}
`;

export const atmosphereGLSL = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uAmbient;
uniform float uNight;
uniform float uFogDensity;
uniform float uOvercast;
uniform float uAnime;

// ánh nắng 0..1 -> ba mảng sáng / bán bóng / bóng, mép mảng mịn theo điểm ảnh
float cel(float x) {
  float w = fwidth(x) * 0.8 + 0.008;
  float b = smoothstep(0.1 - w, 0.1 + w, x) * 0.62 + smoothstep(0.52 - w, 0.52 + w, x) * 0.38;
  return mix(x, b, uAnime);
}

vec3 skyColor(vec3 dir) {
  float y = max(dir.y, 0.0);
  vec3 col = mix(uSkyHorizon, uSkyZenith, pow(y, 0.55));
  float s = max(dot(dir, uSunDir), 0.0);
  col += uSunColor * (pow(s, 6.0) * 0.07 + pow(s, 64.0) * 0.13) * (1.0 - uOvercast);
  return col;
}

// phối cảnh không khí: sương mỏng dần theo độ cao
vec3 applyFog(vec3 col, vec3 wpos) {
  vec3 v = wpos - cameraPosition;
  float d = length(v);
  vec3 dir = v / d;
  float k = 1.0 / 260.0;
  float c = max(cameraPosition.y, 0.0), p = max(wpos.y, 0.0);
  float dh = p - c;
  float avg = abs(dh) < 1.0 ? exp(-c * k) : (exp(-c * k) - exp(-p * k)) / (dh * k);
  float f = 1.0 - exp(-d * uFogDensity * (0.25 + 1.5 * avg) * (1.0 + uOvercast * 2.2));
  vec3 fogCol = skyColor(normalize(vec3(dir.x, max(dir.y, 0.02) * 0.4, dir.z)));
  return mix(col, fogCol, clamp(f, 0.0, 1.0));
}

vec3 finalColor(vec3 c) {
  c *= 0.86;
  vec3 t = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  if (uAnime > 0.5) {
    // nén sáng mềm như tranh vẽ: ít cháy trắng, màu tươi, vùng tối ngả xanh tím chứ không đen
    vec3 a = c * 1.08 / (c * 0.92 + 0.5);
    float l = dot(a, vec3(0.299, 0.587, 0.114));
    a = mix(vec3(l), a, 1.25);
    a += vec3(-0.012, 0.004, 0.05) * (1.0 - smoothstep(0.05, 0.5, l));
    t = clamp(a, 0.0, 1.0);
  }
  return pow(t, vec3(1.0 / 2.2));
}
`;

export const cloudShadowGLSL = /* glsl */ `
float cloudCover(vec2 p) {
  vec2 q = (p + vec2(uTime * 4.0, uTime * 1.3)) / 520.0;
  float n = texture(uNoise, q / 16.0).g * 0.65 + texture(uNoise, q / 5.0).g * 0.35;
  return smoothstep(0.52 - uOvercast * 0.4, 0.72 - uOvercast * 0.35, n);
}
`;
