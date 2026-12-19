// Địa hình CDLOD: một lưới dùng chung được instance theo quadtree, tự morph giữa các mức chi tiết.
import * as THREE from 'three';
import { world } from './world.js';
import { shared, noiseGLSL, atmosphereGLSL, cloudShadowGLSL } from './shaders.js';

const GRID = 32;
const ROOT = 8192;
const MIN_SIZE = 32;
const RANGE = 2.6;
const MAX_NODES = 1400;

function patchGeometry() {
  const pos = [], idx = [];
  const n = GRID + 1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) pos.push(x / GRID, 0, y / GRID);
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const a = y * n + x;
      idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  // "váy" che khe hở giữa các patch (y = 1 nghĩa là kéo xuống)
  const edge = [];
  for (let x = 0; x < GRID; x++) edge.push([x, 0, x + 1, 0]);
  for (let y = 0; y < GRID; y++) edge.push([GRID, y, GRID, y + 1]);
  for (let x = GRID; x > 0; x--) edge.push([x, GRID, x - 1, GRID]);
  for (let y = GRID; y > 0; y--) edge.push([0, y, 0, y - 1]);
  for (const [x0, y0, x1, y1] of edge) {
    const base = pos.length / 3;
    pos.push(x0 / GRID, 1, y0 / GRID, x1 / GRID, 1, y1 / GRID);
    const a = y0 * n + x0, b = y1 * n + x1;
    idx.push(a, b, base, b, base + 1, base);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

const vertexShader = /* glsl */ `
precision highp float;
attribute vec3 iNode; // x, z, kích thước
uniform sampler2D uHeight;
uniform sampler2D uMask0;
uniform sampler2D uMask1;
uniform vec2 uWorldSize;
uniform vec2 uTexSize;
varying vec3 vWorld;
varying float vBase;
${noiseGLSL}

float baseHeight(vec2 uv) {
  vec2 t = clamp(uv * uTexSize - 0.5, vec2(0.0), uTexSize - 1.001);
  ivec2 i = ivec2(floor(t));
  vec2 f = t - vec2(i);
  float a = texelFetch(uHeight, i, 0).r, b = texelFetch(uHeight, i + ivec2(1, 0), 0).r;
  float c = texelFetch(uHeight, i + ivec2(0, 1), 0).r, d = texelFetch(uHeight, i + ivec2(1, 1), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// phải khớp heightAt() trong world.js
float vnoiseExact(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 a = ivec2(i) & 255, b = (ivec2(i) + 1) & 255;
  float n00 = texelFetch(uNoise, a, 0).r, n10 = texelFetch(uNoise, ivec2(b.x, a.y), 0).r;
  float n01 = texelFetch(uNoise, ivec2(a.x, b.y), 0).r, n11 = texelFetch(uNoise, b, 0).r;
  return mix(mix(n00, n10, f.x), mix(n01, n11, f.x), f.y);
}
float heightFull(vec2 p, out float base) {
  vec2 uv = p / uWorldSize + 0.5;
  vec2 out2 = max(abs(uv - 0.5) - 0.5, 0.0);
  float h = baseHeight(clamp(uv, 0.0, 1.0));
  if (out2.x + out2.y > 0.0) h = -25.0;
  base = h;
  float flat_ = textureLod(uMask0, uv, 0.0).a;
  float river = textureLod(uMask1, uv, 0.0).b;
  float desert = textureLod(uMask0, uv, 0.0).g;
  float amp = (0.3 + smoothstep(8.0, 70.0, h) * 4.2) * (1.0 - flat_) * (1.0 - smoothstep(0.02, 0.4, river))
              * smoothstep(0.0, 1.2, h) * (1.0 - 0.6 * desert);
  float d = 0.0, a = 1.0, fr = 1.0 / 26.0;
  for (int o = 0; o < 4; o++) {
    float n = vnoiseExact(p * fr + float(o) * vec2(17.3, 9.1));
    d += a * (1.0 - abs(n * 2.0 - 1.0) - 0.55);
    a *= 0.48;
    fr *= 2.17;
  }
  float res = h + amp * d;
  if (desert > 0.01) {
    float ph = dot(p, vec2(0.55, 0.83)) / 21.0 + vnoiseExact(p / 47.0) * 3.2;
    float s = fract(ph);
    float crest = s < 0.76 ? s / 0.76 : (1.0 - s) / 0.24;
    float field = smoothstep(0.3, 0.7, vnoiseExact(p / 130.0 + vec2(5.5, 2.5)));
    res += crest * sqrt(crest) * 2.4 * field * desert * (1.0 - flat_) * smoothstep(0.6, 3.0, res) * (1.0 - smoothstep(25.0, 45.0, res));
  }
  return res;
}

void main() {
  float size = iNode.z;
  float cellSize = size / ${GRID}.0;
  vec2 gridPos = position.xz * ${GRID}.0;
  vec2 p = iNode.xy + gridPos * cellSize;
  float dist = distance(cameraPosition, vec3(p.x, 0.0, p.y));
  float end = ${(RANGE * 2).toFixed(2)} * size;
  float morph = clamp((dist - end * 0.72) / (end * 0.26), 0.0, 1.0);
  vec2 odd = fract(gridPos * 0.5) * 2.0;
  p -= odd * cellSize * morph;
  float base;
  float h = heightFull(p, base);
  float y = h - position.y * (cellSize * 1.5 + 0.5);
  vWorld = vec3(p.x, h, p.y);
  vBase = base;
  gl_Position = projectionMatrix * viewMatrix * vec4(p.x, y, p.y, 1.0);
}
`;

const fragmentShader = /* glsl */ `
precision highp float;
uniform sampler2D uNormalMap;
uniform sampler2D uMask0;
uniform sampler2D uMask1;
uniform sampler2D uRegion;
uniform sampler2D uShadow;
uniform sampler2D uNoise;
#define CITY_N 32
uniform vec4 uCities[CITY_N];
uniform vec2 uWorldSize;
uniform vec2 uTexSize;
uniform float uBorders;
uniform float uHScale;
varying vec3 vWorld;
varying float vBase;
${atmosphereGLSL}
${cloudShadowGLSL}

float n1(vec2 p) { return texture(uNoise, p / 256.0).r; }
float n2(vec2 p) { return texture(uNoise, p / 256.0).b; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// ngẫu nhiên theo ô đọc thẳng bảng nhiễu: JS (world.cellHash) ra đúng cùng giá trị
float cellHash(vec2 c) { return texelFetch(uNoise, ivec2(mod(c, 256.0)), 0).g; }
vec3 srgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }

float detailH(vec2 p) {
  return n1(p * 0.31) * 1.0 + n2(p * 0.83) * 0.45 + n1(p * 2.9) * 0.14;
}

// Bật một lớp khi nó có mặt ở bất kỳ điểm nào trong nhóm 2x2 điểm ảnh, để cả nhóm cùng vào nhánh
// và texture() vẫn chọn đúng mức mipmap như khi không rẽ nhánh. Gọi ở luồng chính, không lồng trong if.
bool on(float w) { return w + 2.0 * fwidth(w) > 0.0; }

int regionAt(vec2 uv) { return int(texture(uRegion, uv).r * 255.0 / REGION_STEP + 0.5); }

void main() {
  vec2 p = vWorld.xz;
  vec2 uv = p / uWorldSize + 0.5;
  bool inside = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0;
  vec4 m0 = texture(uMask0, uv);
  vec4 m1 = texture(uMask1, uv);
  if (!inside) { m0 = vec4(0.0); m1 = vec4(0.0); }
  vec4 nm = texture(uNormalMap, uv);
  float forest = m0.r, desert = m0.g, red = m0.b, city = m0.a;
  float cold = m1.r, road = m1.g, river = m1.b;
  float h = vWorld.y;
  float meters = h / uHScale;
  float camD = distance(cameraPosition, vWorld);

  // pháp tuyến: nền + chi tiết hình học (đạo hàm màn hình) + gợn bề mặt
  vec3 nBase = normalize(nm.xyz * 2.0 - 1.0);
  vec3 nGeo = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (nGeo.y < 0.0) nGeo = -nGeo;
  vec3 N = normalize(mix(nGeo, nBase, mix(0.45, 1.0, smoothstep(150.0, 800.0, camD))));
  float slope = 1.0 - N.y;

  float macro = n1(p * 0.021) * 0.6 + n2(p * 0.09) * 0.4;
  float meso = n1(p * 0.27);
  float fine = n2(p * 1.7);
  float nearK = 1.0 - smoothstep(60.0, 420.0, camD);

  float e = 0.35;
  float d0 = detailH(p);
  vec3 bump = vec3(d0 - detailH(p + vec2(e, 0.0)), 0.0, d0 - detailH(p + vec2(0.0, e))) / e;
  float bumpK = (0.12 + smoothstep(0.08, 0.4, slope) * 0.4) * (0.25 + 0.75 * nearK);

  // ---- cỏ & đồng bằng
  vec3 albedo = mix(srgb(86.0, 116.0, 50.0), srgb(140.0, 148.0, 74.0), smoothstep(0.35, 0.65, macro));
  albedo = mix(albedo, srgb(112.0, 132.0, 58.0), meso * 0.5);
  albedo *= 0.88 + fine * 0.24;
  // bụi cỏ và mảng đất trống để đồng cỏ không phẳng lì
  albedo = mix(albedo, srgb(62.0, 94.0, 40.0), smoothstep(0.6, 0.78, n1(p * 0.83 + 5.0)) * 0.6 * (0.4 + 0.6 * nearK));
  albedo = mix(albedo, srgb(156.0, 134.0, 88.0), smoothstep(0.66, 0.84, n2(p * 0.16 + 9.0)) * 0.55);

  // Mỗi lớp dưới đây chỉ được tính khi trọng số của nó > 0: mix(a, b, 0.0) == a,
  // nên bỏ qua lớp không có mặt cho ra đúng từng điểm ảnh như trước mà GPU đỡ việc.
  // ruộng đồng ở đất thấp, bằng phẳng
  float farmZone = smoothstep(0.52, 0.62, n2(p * 0.013 + 31.0) + city * 0.45) * (1.0 - smoothstep(500.0, 900.0, meters))
                   * (1.0 - smoothstep(0.03, 0.12, slope)) * (1.0 - desert) * smoothstep(8.0, 30.0, meters) * (1.0 - forest)
                   * m1.a; // kênh alpha = 0: đất hoang quanh kỳ cảnh, không có ruộng
  if (on(farmZone)) {
    vec2 warp = vec2(n1(p * 0.07), n2(p * 0.07)) * 5.0;
    vec2 fp = (p + warp) / vec2(5.5, 4.0);
    vec2 cellId = floor(fp);
    float fr = cellHash(cellId);
    vec3 crop = fr < 0.3 ? srgb(196.0, 170.0, 84.0) : fr < 0.55 ? srgb(108.0, 150.0, 56.0) : fr < 0.8 ? srgb(150.0, 120.0, 78.0) : srgb(160.0, 176.0, 80.0);
    vec2 edgeD = min(fract(fp), 1.0 - fract(fp)) * vec2(5.5, 4.0);
    float hedge = 1.0 - smoothstep(0.1, 0.35, min(edgeD.x, edgeD.y));
    float furrow = 0.92 + 0.16 * step(0.5, fract((fr > 0.5 ? p.x : p.y) * 1.6)) * nearK;
    crop = mix(crop * furrow, srgb(70.0, 90.0, 40.0), hedge * 0.7);
    albedo = mix(albedo, crop, farmZone * step(0.2, cellHash(cellId + 7.0)));
  }

  float band = on(red + desert) ? n1(vec2(meters * 0.012, macro * 3.0)) : 0.0;
  // đất đỏ cao nguyên (Hòa Dương)
  if (on(red)) {
    vec3 redCol = mix(srgb(168.0, 96.0, 62.0), srgb(196.0, 142.0, 96.0), smoothstep(0.35, 0.65, macro));
    redCol = mix(redCol, srgb(122.0, 124.0, 62.0), smoothstep(0.55, 0.75, meso) * (1.0 - smoothstep(0.05, 0.2, slope)));
    redCol = mix(redCol, mix(srgb(140.0, 66.0, 46.0), srgb(205.0, 128.0, 82.0), band), smoothstep(0.06, 0.22, slope));
    albedo = mix(albedo, redCol * (0.85 + fine * 0.3), red);
  }

  // sa mạc: cát, gợn gió, đá
  if (on(desert)) {
    vec3 sand = mix(srgb(214.0, 170.0, 104.0), srgb(184.0, 128.0, 72.0), smoothstep(0.35, 0.7, macro));
    float ripple = sin(dot(p, vec2(0.83, 0.55)) * 4.2 + n1(p * 0.2) * 9.0);
    sand *= 1.0 + ripple * 0.06 * nearK;
    sand = mix(sand, mix(srgb(150.0, 102.0, 68.0), srgb(186.0, 136.0, 90.0), band), smoothstep(0.1, 0.3, slope + (meters - 1500.0) / 9000.0));
    sand *= 1.0 - smoothstep(0.03, 0.16, 1.0 - nGeo.y) * 0.22 * (1.0 - smoothstep(300.0, 900.0, camD));
    sand = mix(sand, srgb(232.0, 198.0, 138.0), smoothstep(0.55, 0.8, n2(p * 0.035 + 11.0)) * 0.6);
    albedo = mix(albedo, sand * (0.94 + fine * 0.12), desert);
  }

  // rừng: tán cây lốm đốm (khi bay gần, cây 3D mọc phía trên)
  float fk = smoothstep(0.15, 0.75, forest + (meso - 0.5) * 0.5) * (1.0 - smoothstep(0.2, 0.45, slope));
  if (on(fk)) {
    vec3 canopy = mix(srgb(34.0, 66.0, 34.0), srgb(60.0, 96.0, 42.0), n1(p * 0.9));
    canopy = mix(canopy, srgb(38.0, 62.0, 50.0), cold);
    canopy *= 0.7 + 0.6 * n2(p * 0.55);
    albedo = mix(albedo, mix(canopy, albedo * 0.55, nearK * 0.6), fk);
  }

  // khe xói chạy dọc theo hướng dốc (dùng cho cả đá lẫn tuyết; mặt thoải thì gully = 1)
  // pha hai mặt chiếu đứng theo pháp tuyến mượt, tránh xoáy vân
  float gully = 1.0;
  if (on(slope - 0.1)) {
    vec2 wB = pow(abs(nBase.xz) + 1e-3, vec2(4.0));
    wB /= wB.x + wB.y;
    float g = n1(vec2(vWorld.z * 0.55 + meso * 1.5, vWorld.y * 0.05)) * wB.x
            + n1(vec2(vWorld.x * 0.55 + meso * 1.5, vWorld.y * 0.05)) * wB.y;
    gully = mix(1.0, 0.68 + smoothstep(0.3, 0.7, g) * 0.5, smoothstep(0.1, 0.35, slope));
  }

  // đá trên sườn dốc và núi cao
  float rk = smoothstep(0.16, 0.34, slope + (meso - 0.5) * 0.14);
  rk = max(rk, smoothstep(3000.0, 4200.0, meters + (macro - 0.5) * 1400.0));
  if (on(rk)) {
    // phân tầng địa chất uốn lượn: rõ ở vùng đất đỏ/sa mạc, mờ ở núi đá
    float bend = n1(p * 0.045) * 900.0 + n2(p * 0.17) * 260.0;
    float strata = mix(
      n1(p * 0.11) * 0.6 + n2(p * 0.33) * 0.4,
      n2(vec2((meters + bend) * 0.014, macro * 2.0)),
      clamp(red + desert + 0.15, 0.0, 1.0));
    // chiếu ba mặt cho vân đá, tránh vệt kéo dọc trên vách đứng
    vec2 side = abs(nGeo.x) > abs(nGeo.z) ? vWorld.zy : vWorld.xy;
    float cliff = n1(side * 0.45) * 0.6 + n2(side * 1.5) * 0.4;
    vec3 rock = mix(srgb(96.0, 90.0, 84.0), srgb(150.0, 140.0, 126.0), strata);
    rock = mix(rock, rock * srgb(255.0, 190.0, 160.0) * 1.25, red);
    rock = mix(rock, rock * srgb(255.0, 215.0, 160.0) * 1.3, desert);
    albedo = mix(albedo, rock * (0.62 + mix(fine, cliff, smoothstep(0.15, 0.45, slope)) * 0.76) * gully, rk);
  }

  // tuyết: phụ thuộc độ cao, độ lạnh và độ dốc
  float snowLine = mix(4300.0, 2300.0, cold) + (macro - 0.5) * 1500.0 + (meso - 0.5) * 500.0;
  float snow = smoothstep(snowLine - 250.0, snowLine + 450.0, meters) * (1.0 - smoothstep(0.3, 0.52, slope + (fine - 0.5) * 0.2));
  if (on(cold)) snow = max(snow, cold * smoothstep(0.55, 0.75, n1(p * 0.045) + meso * 0.25) * smoothstep(400.0, 1200.0, meters) * 0.85);
  snow *= 1.0 - desert;
  // tuyết đọng thành vệt trong khe, trơ đá trên gờ
  snow = clamp(snow * (1.0 + (1.0 - gully) * 2.2 * step(0.18, slope)) - smoothstep(1.0, 1.15, gully) * smoothstep(0.18, 0.4, slope) * 0.7, 0.0, 1.0);
  albedo = mix(albedo, srgb(232.0, 238.0, 246.0), snow);
  bumpK *= 1.0 - snow * 0.7;

  // bãi cát ven biển và đáy biển
  float beach = (1.0 - smoothstep(0.18, 0.55, h + (meso - 0.5) * 0.5)) * (1.0 - smoothstep(0.15, 0.3, slope));
  albedo = mix(albedo, srgb(214.0, 194.0, 148.0) * (0.9 + fine * 0.2), beach * (1.0 - smoothstep(0.1, 0.4, river)));
  albedo = mix(albedo, srgb(70.0, 104.0, 96.0), smoothstep(0.0, -6.0, h));

  // nền thành phố: trong tường thành và quảng trường giữa lát đá, ngoại ô là đất nện
  // xen cỏ mòn, phố xá chạy theo đúng ô phố của từng thành (uCities: x, z, góc, bán kính tường)
  float paved = 0.0, lane = 0.0;
  if (on(city - 0.3)) {
    // kênh G của uRegion = số thứ tự thành gần nhất + 1 (tính sẵn khi tải)
    int idx = int(texture(uRegion, uv).g * 255.0 + 0.5) - 1;
    vec4 ci = uCities[clamp(idx, 0, CITY_N - 1)];
    float best = idx < 0 ? 1e9 : distance(p, ci.xy);
    vec2 rel = p - ci.xy;
    float ca = cos(ci.z), sa = sin(ci.z);
    vec2 l = vec2(rel.x * ca + rel.y * sa, -rel.x * sa + rel.y * ca);
    bool cap = ci.w > 0.5;
    // kinh đô: ô phố lớn 14 × 17,5 (khớp capital.js), thành thường 7 × 8,75
    vec2 blk = cap ? vec2(14.0, 17.5) : vec2(7.0, 8.75);
    vec2 sd = abs(fract(l / blk + 0.5) - 0.5) * blk;
    float town = smoothstep(0.35, 0.8, city + (meso - 0.5) * 0.4);
    float jag = (meso - 0.5) * 1.6 + (fine - 0.5) * 0.5;
    // kinh đô: lát đá trong hoàng thành (≈ 0,3 bán kính tường); thành thường: quảng trường giữa
    float core = cap ? ci.w * 0.32 : 6.5;
    float inner = 1.0 - smoothstep(core - 0.5, core + 0.5, best + jag);
    // đất nện, chỗ đậm chỗ nhạt, vá cỏ ở chỗ ít người qua
    vec3 earth = mix(srgb(140.0, 124.0, 90.0), srgb(122.0, 116.0, 78.0), smoothstep(0.4, 0.75, n1(p * 0.45 + 3.0)));
    // đám cỏ mọc lại ở chỗ ít người qua, sỏi lấm tấm, vệt ẩm sẫm
    earth = mix(earth, srgb(92.0, 120.0, 56.0), smoothstep(0.52, 0.72, n2(p * 0.9 + 7.0)) * 0.8);
    earth = mix(earth, srgb(84.0, 110.0, 50.0), smoothstep(0.62, 0.7, n1(p * 3.1 + 2.0)) * 0.5 * nearK);
    earth *= 1.0 - smoothstep(0.7, 0.78, n2(p * 7.0)) * 0.22 * nearK;
    earth *= 1.0 - smoothstep(0.55, 0.8, n1(p * 0.21 + 9.0)) * 0.12;
    // thành sa mạc: cát nện vàng thay cho đất cỏ
    earth = mix(earth, srgb(204.0, 168.0, 112.0) * (0.9 + fine * 0.2), desert);
    float outskirts = smoothstep(cap ? ci.w * 1.25 : 31.0, cap ? ci.w * 1.8 : 42.0, best + jag * 4.0);
    albedo = mix(albedo, earth * (0.86 + fine * 0.28), town * (1.0 - inner) * (1.0 - outskirts) * 0.85);
    // phố: mặt đá lát giữa hai rãnh nước, ra ngoại ô thành đường đất sáng màu
    float street = 1.0 - smoothstep(cap ? 0.9 : 0.5, cap ? 1.4 : 0.8, min(sd.x, sd.y));
    lane = street * town * (1.0 - outskirts) * (1.0 - inner) * step(core * 0.5, best) * (1.0 - desert * 0.6);
    paved = inner * town * (1.0 - desert * 0.6);
  }
  if (paved > 0.0) {
    vec2 st = p * 2.4 + vec2(step(1.0, mod(floor(p.y * 2.4), 2.0)) * 0.5, 0.0);
    vec2 g = fract(st);
    float joint = smoothstep(0.03, 0.12, min(min(g.x, 1.0 - g.x), min(g.y, 1.0 - g.y)));
    vec3 stone = srgb(168.0, 158.0, 140.0) * (0.82 + hash(floor(st)) * 0.3);
    stone *= mix(1.0, 0.7 + joint * 0.3, nearK);
    albedo = mix(albedo, stone, paved * 0.85);
  }
  if (lane > 0.0) {
    vec3 grit = srgb(176.0, 160.0, 124.0) * (0.86 + fine * 0.26);
    grit *= 1.0 - smoothstep(0.62, 0.8, n1(p * 6.0)) * 0.25 * nearK;
    albedo = mix(albedo, grit, lane * 0.8);
    // mép phố sẫm như nét vẽ, hai vệt bánh xe giữa phố
    float rim = lane * (1.0 - lane) * 4.0;
    albedo *= 1.0 - rim * 0.28 * nearK;
    albedo *= 1.0 - smoothstep(0.88, 0.99, lane) * smoothstep(0.4, 0.9, n1(p * 1.3)) * 0.12 * nearK;
  }

  // mép đường lởm chởm, sỏi và vết bánh xe
  float roadV = road + ((meso - 0.5) * 0.35 + (fine - 0.5) * 0.3) * nearK;
  float roadK = smoothstep(mix(0.35, 0.52, nearK), mix(0.8, 0.66, nearK), roadV);
  if (on(roadK)) {
    vec3 dirt = srgb(178.0, 150.0, 108.0) * (0.82 + fine * 0.36);
    dirt *= 1.0 - smoothstep(0.62, 0.8, n1(p * 6.0)) * 0.3 * nearK;
    dirt *= 1.0 - (1.0 - smoothstep(0.02, 0.07, abs(road - 0.82))) * 0.18 * nearK;
    albedo = mix(albedo, dirt, roadK * (1.0 - paved * 0.6));
  }

  N = normalize(N + bump * bumpK);

  // ---- chiếu sáng
  float sh = inside ? texture(uShadow, uv).r : 1.0;
  float cloud = cloudCover(p + uSunDir.xz / max(uSunDir.y, 0.15) * (240.0 - h));
  float diff = max(dot(N, uSunDir), 0.0);
  float sunVis = sh * (1.0 - cloud * 0.55);
  float ao = nm.a;
  vec3 col = albedo * (uSunColor * cel(diff * sunVis) + uAmbient * mix(0.55 + 0.45 * N.y, 0.82 + 0.18 * N.y, uAnime) * ao);

  // ---- sông hồ
  float wk = smoothstep(0.36, 0.56, river + (meso - 0.5) * 0.12) * step(0.0, h);
  if (wk > 0.0) {
    vec2 flow = vec2(uTime * 0.35, uTime * 0.22);
    vec3 wn = normalize(vec3(
      (n1(p * 1.3 + flow) - 0.5) * 0.22 + (n2(p * 0.5 - flow) - 0.5) * 0.18, 1.0,
      (n2(p * 1.3 - flow) - 0.5) * 0.22 + (n1(p * 0.5 + flow) - 0.5) * 0.18));
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(V, wn), 0.0), 5.0);
    vec3 R = reflect(-V, wn);
    vec3 water = srgb(30.0, 92.0, 112.0) * (uAmbient + uSunColor * 0.3);
    water = mix(water, skyColor(R), fres);
    water += uSunColor * pow(max(dot(R, uSunDir), 0.0), 220.0) * 2.0 * sunVis;
    if (uAnime > 0.5) {
      // anime: lòng sông xanh ngọc, ven bờ nông sáng, vệt lấp lánh và viền bọt trắng
      float deep = smoothstep(0.5, 0.85, river + (meso - 0.5) * 0.1);
      vec3 shallow = srgb(96.0, 196.0, 186.0), body = srgb(40.0, 128.0, 168.0);
      vec3 toon = mix(shallow, body, deep) * (uAmbient * 0.9 + uSunColor * 0.42);
      toon = mix(toon, skyColor(R), fres * 0.55);
      // dải sáng chạy dọc dòng, đứt quãng theo gợn sóng
      float glint = smoothstep(0.72, 0.8, n1(p * vec2(0.9, 2.4) + flow * 1.6)) * smoothstep(0.65, 0.75, n2(p * 0.7 - flow));
      toon += uSunColor * glint * 0.32 * sunVis * nearK;
      toon += uSunColor * smoothstep(0.55, 0.62, pow(max(dot(R, uSunDir), 0.0), 40.0)) * 0.9 * sunVis;
      // bọt ven bờ: dải trắng mảnh ở mép nước, lượn theo thời gian
      float edge = 1.0 - smoothstep(0.0, 0.22, wk - 0.08 + (n1(p * 1.7 + vec2(uTime * 0.2, 0.0)) - 0.5) * 0.12);
      toon = mix(toon, vec3(0.95, 0.98, 1.0) * (uAmbient + uSunColor * 0.55), edge * 0.75 * smoothstep(0.02, 0.1, wk));
      water = toon;
    }
    water = mix(water, srgb(214.0, 230.0, 240.0) * (uAmbient + uSunColor * 0.4), cold * smoothstep(1300.0, 2000.0, meters));
    col = mix(col, water, wk);
  }

  // ---- biên giới quốc gia
  if (uBorders > 0.5 && inside && vBase > 0.0) {
    float w = clamp(camD * 0.0021, 0.45, 8.0);
    vec2 du = vec2(w) / uWorldSize;
    vec2 jit = vec2(n1(p * 0.05) - 0.5, n2(p * 0.05) - 0.5) * 8.0 / uWorldSize;
    int c = regionAt(uv + jit);
    if (regionAt(uv + jit + vec2(du.x, 0.0)) != c || regionAt(uv + jit - vec2(du.x, 0.0)) != c ||
        regionAt(uv + jit + vec2(0.0, du.y)) != c || regionAt(uv + jit - vec2(0.0, du.y)) != c) {
      col = mix(col, srgb(196.0, 62.0, 74.0) * (uAmbient * 0.5 + uSunColor * 0.4), mix(0.4, 0.8, smoothstep(100.0, 900.0, camD)) * (1.0 - smoothstep(0.12, 0.35, slope)));
    }
  }

  gl_FragColor = vec4(finalColor(applyFog(col, vWorld)), 1.0);
}
`;

export class Terrain {
  constructor() {
    const geo = patchGeometry();
    this.nodes = new THREE.InstancedBufferAttribute(new Float32Array(MAX_NODES * 3), 3);
    this.nodes.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iNode', this.nodes);
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: fragmentShader.replace('REGION_STEP', (world.meta.regionStep ?? 32).toFixed(1)), // mã vùng trong region.png = id × bước
      uniforms: {
        ...shared,
        uHeight: { value: world.tex.height },
        uNormalMap: { value: world.tex.normal },
        uMask0: { value: world.tex.mask0 },
        uMask1: { value: world.tex.mask1 },
        uRegion: { value: world.tex.region },
        uShadow: { value: world.tex.shadow },
        uWorldSize: { value: new THREE.Vector2(world.sizeX, world.sizeZ) },
        uTexSize: { value: new THREE.Vector2(world.W, world.H) },
        uHScale: { value: 0.017 },
        uBorders: { value: 1 },
        uCities: { value: Array.from({ length: 32 }, () => new THREE.Vector4(1e6, 1e6, 0, 0)) },
      },
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8; // sau cây và nhà để khỏi tô phần bị che
    this.frustum = new THREE.Frustum();
    this.box = new THREE.Box3();
    this.mat = new THREE.Matrix4();
  }

  // tâm, hướng ô phố và bán kính tường thành của từng thành phố cho nền đất/lát đá
  setCities(sites) {
    const arr = this.material.uniforms.uCities.value;
    const list = sites.slice(0, arr.length);
    list.forEach((s, i) => arr[i].set(s.wx, s.wz, s.base || 0, s.wallR || 0));
    // ghi thành gần nhất vào kênh G của bản đồ vùng cho những ô có nền thành phố
    const { W, H, mask0, regionIds, sizeX, sizeZ } = world;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = (y * W + x) * 4;
        if (mask0[k + 3] < 40) continue;
        const wx = ((x + 0.5) / W - 0.5) * sizeX, wz = ((y + 0.5) / H - 0.5) * sizeZ;
        let best = 1e9, bi = -1;
        list.forEach((s, i) => {
          const d = (s.wx - wx) ** 2 + (s.wz - wz) ** 2;
          if (d < best) { best = d; bi = i; }
        });
        regionIds[k + 1] = bi + 1;
      }
    }
    world.tex.region.needsUpdate = true;
  }

  update(camera) {
    this.mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.mat);
    const arr = this.nodes.array;
    const cam = camera.position;
    let count = 0;
    const visit = (x, z, size) => {
      this.box.min.set(x, -30, z);
      this.box.max.set(x + size, 170, z + size);
      if (!this.frustum.intersectsBox(this.box)) return;
      // khoảng cách tính trên mặt y=0 để khớp công thức morph trong shader
      const dx = Math.max(x - cam.x, 0, cam.x - x - size);
      const dz = Math.max(z - cam.z, 0, cam.z - z - size);
      if (size > MIN_SIZE && Math.hypot(dx, cam.y, dz) < RANGE * size) {
        const h = size / 2;
        visit(x, z, h);
        visit(x + h, z, h);
        visit(x, z + h, h);
        visit(x + h, z + h, h);
      } else if (count < MAX_NODES) {
        arr[count * 3] = x;
        arr[count * 3 + 1] = z;
        arr[count * 3 + 2] = size;
        count++;
      }
    };
    visit(-ROOT / 2, -ROOT / 2, ROOT);
    this.mesh.geometry.instanceCount = count;
    this.nodes.needsUpdate = true;
    return count;
  }
}
