// Dữ liệu thế giới: nạp, lấy mẫu trên CPU, tạo texture cho GPU.
// Quy ước: 1 đơn vị Three.js = 2 km theo phương ngang. Độ cao được phóng đại để nhìn rõ địa hình.
import * as THREE from 'three';
import { ja } from './ja.js';
import { sculptWonders } from './sculpt.js';
import { sculptCities } from './atlas.js';

export const KM_PER_UNIT = 2;
export const H_SCALE = 0.017; // đơn vị / mét
export const NOISE_SIZE = 256;

export const world = { originX: 0, originZ: 0 };

function mulberry(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export { mulberry };

async function loadPixels(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
  g.drawImage(img, 0, 0);
  return new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer);
}

function dataTex(data, w, h, { type = THREE.UnsignedByteType, format = THREE.RGBAFormat, linear = true, repeat = false, mips = false } = {}) {
  const t = new THREE.DataTexture(data, w, h, format, type);
  t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : t.magFilter;
  t.generateMipmaps = mips;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

export async function loadWorld() {
  const meta = await (await fetch('data/world.json')).json();
  for (const k of ['regions', 'cities', 'seas']) for (const it of meta[k]) it.name = ja(it.name);
  // Chỉ giữ một thành phố: kinh đô Orc 石州 (vùng 7) dựng theo ảnh tham khảo (docs/thanh-pho-orc.md).
  // Các thành phố cũ bỏ hết; allCities giữ tọa độ cũ cho bay tự động và nút vùng.
  meta.allCities = meta.cities;
  meta.cities = meta.cities.filter((c) => c.kind === 'capital' && c.region === 7);
  const [buf, biome, water, region] = await Promise.all([
    fetch('data/height.bin').then((r) => r.arrayBuffer()),
    loadPixels('data/biome.png'),
    loadPixels('data/water.png'),
    loadPixels('data/region.png'),
  ]);
  const { width: W, height: H } = meta;
  const raw = new Uint16Array(buf);
  const heights = new Float32Array(W * H);
  for (let i = 0; i < raw.length; i++) {
    const m = (raw[i] / 65535) * (meta.hMax - meta.hMin) + meta.hMin;
    heights[i] = m * H_SCALE;
  }

  const unitsPerSrcPx = meta.kmPerPx / KM_PER_UNIT;
  const { originX = 0, originZ = 0 } = meta;
  const sizeX = meta.srcWidth * unitsPerSrcPx;
  const sizeZ = meta.srcHeight * unitsPerSrcPx;

  // mask0: rừng, sa mạc, đất đỏ, nền thành phố | mask1: lạnh, đường, sông, mã vùng
  // Các PNG đã giải mã thành RGBA. Dùng lại ba buffer đó cho texture để tránh
  // giữ thêm ba bản sao toàn lưới trong lúc nạp.
  const mask0 = biome, mask1 = water, regionIds = region;
  const STEP = meta.regionStep ?? 32;
  for (let k = 0; k < regionIds.length; k += 4) {
    mask0[k + 3] = regionIds[k + 1];
    regionIds[k] = Math.round(regionIds[k] / STEP) * STEP;
    regionIds[k + 1] = 0; // Terrain.setCities ghi chỉ số thành phố sau khi dựng
  }

  // nắn địa hình cho các kỳ cảnh và đô thị trước khi tính pháp tuyến, bóng và mọi thứ dựng sau
  sculptWonders({ heights, mask0, mask1, W, H, sizeX, sizeZ, originX, originZ });
  sculptCities(meta, heights, mask0, mask1, W, H, sizeX, sizeZ);

  // Nhiễu lặp dùng chung cho CPU và GPU
  const rnd = mulberry(1234);
  const noise = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < noise.length; i++) noise[i] = (rnd() * 256) | 0;

  // Pháp tuyến nền + che khuất môi trường (AO)
  const cell = sizeX / W;
  const normals = new Uint8Array(W * H * 4);
  const blur = boxBlur(heights, W, H, 6);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const l = Math.max(heights[y * W + Math.max(x - 1, 0)], 0);
      const r = Math.max(heights[y * W + Math.min(x + 1, W - 1)], 0);
      const u = Math.max(heights[Math.max(y - 1, 0) * W + x], 0);
      const d = Math.max(heights[Math.min(y + 1, H - 1) * W + x], 0);
      const nx = (l - r) / (2 * cell), nz = (u - d) / (2 * cell);
      const len = Math.hypot(nx, 1, nz);
      normals[i * 4] = ((nx / len) * 0.5 + 0.5) * 255;
      normals[i * 4 + 1] = ((1 / len) * 0.5 + 0.5) * 255;
      normals[i * 4 + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      const ao = Math.min(1, Math.max(0.45, 1 + (heights[i] - blur[i]) * 0.07));
      normals[i * 4 + 3] = ao * 255;
    }
  }

  const SW = 1024, SH = 768;
  const shadow = new Uint8Array(SW * SH).fill(255);

  Object.assign(world, {
    meta, W, H, heights, mask0, mask1, regionIds, noise, sizeX, sizeZ, originX, originZ, unitsPerSrcPx, cell,
    shadow, shadowW: SW, shadowH: SH,
    tex: {
      height: dataTex(heights, W, H, { type: THREE.FloatType, format: THREE.RedFormat, linear: false }),
      normal: dataTex(normals, W, H, { mips: true }),
      mask0: dataTex(mask0, W, H, { mips: true }),
      mask1: dataTex(mask1, W, H),
      region: dataTex(regionIds, W, H, { linear: false }),
      noise: dataTex(noise, NOISE_SIZE, NOISE_SIZE, { repeat: true, mips: true }),
      shadow: dataTex(shadow, SW, SH, { format: THREE.RedFormat }),
    },
  });
  world.tex.noise.anisotropy = 4;
  return world;
}

function boxBlur(src, W, H, r) {
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    let s = 0;
    for (let x = -r; x <= r; x++) s += src[y * W + Math.min(Math.max(x, 0), W - 1)];
    for (let x = 0; x < W; x++) {
      tmp[y * W + x] = s / (2 * r + 1);
      s += src[y * W + Math.min(x + r + 1, W - 1)] - src[y * W + Math.max(x - r, 0)];
    }
  }
  for (let x = 0; x < W; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[Math.min(Math.max(y, 0), H - 1) * W + x];
    for (let y = 0; y < H; y++) {
      out[y * W + x] = s / (2 * r + 1);
      s += tmp[Math.min(y + r + 1, H - 1) * W + x] - tmp[Math.max(y - r, 0) * W + x];
    }
  }
  return out;
}

// Đổ bóng núi theo hướng mặt trời (dò tia trên lưới thấp)
export function updateShadows(sun) {
  const { shadow, shadowW: SW, shadowH: SH, sizeX, sizeZ } = world;
  const horiz = Math.hypot(sun.x, sun.z) || 1e-4;
  const dx = sun.x / horiz, dz = sun.z / horiz, slope = sun.y / horiz;
  const base = new Float32Array(SW * SH);
  for (let j = 0; j < SH; j++) {
    for (let i = 0; i < SW; i++) {
      base[j * SW + i] = Math.max(0, world.heights[Math.floor(((j + 0.5) / SH) * world.H) * world.W + Math.floor(((i + 0.5) / SW) * world.W)]);
    }
  }
  const px = sizeX / SW;
  for (let j = 0; j < SH; j++) {
    for (let i = 0; i < SW; i++) {
      const h0 = base[j * SW + i] + 0.6;
      let lit = 1;
      let t = px;
      for (let s = 0; s < 40; s++) {
        const x = Math.round(i + (dx * t) / px);
        const y = Math.round(j + (dz * t) / (sizeZ / SH));
        const ray = h0 + slope * t;
        if (x < 0 || y < 0 || x >= SW || y >= SH || ray > 160) break;
        const over = base[y * SW + x] - ray;
        if (over > 0) {
          lit = Math.min(lit, 1 - over / (t * 0.05 + 0.5));
          if (lit <= 0) break;
        }
        t += px * (1 + s * 0.08);
      }
      shadow[j * SW + i] = Math.max(0, lit) * 255;
    }
  }
  world.tex.shadow.needsUpdate = true;
}

// ---------------------------------------------------------------- lấy mẫu CPU (khớp shader)
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export { smooth };

export function uvAt(x, z) {
  return [(x - world.originX) / world.sizeX + 0.5, (z - world.originZ) / world.sizeZ + 0.5];
}

function bilinear(arr, stride, off, u, v) {
  const { W, H } = world;
  const x = Math.min(Math.max(u * W - 0.5, 0), W - 1.001);
  const y = Math.min(Math.max(v * H - 0.5, 0), H - 1.001);
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const i = (y0 * W + x0) * stride + off;
  const a = arr[i], b = arr[i + stride], c = arr[i + W * stride], d = arr[i + W * stride + stride];
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

function vnoise(x, y, ch) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const N = NOISE_SIZE, n = world.noise;
  const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = yi & 255, y1 = (yi + 1) & 255;
  const a = n[(y0 * N + x0) * 4 + ch], b = n[(y0 * N + x1) * 4 + ch];
  const c = n[(y1 * N + x0) * 4 + ch], d = n[(y1 * N + x1) * 4 + ch];
  return ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy) / 255;
}

// nhiễu đọc đúng như texture(uNoise, p / 256.0) trong shader (lọc tuyến tính, lặp)
function texNoise(x, y, ch) {
  const N = NOISE_SIZE, n = world.noise;
  const tx = x - 0.5, ty = y - 0.5;
  const xi = Math.floor(tx), yi = Math.floor(ty), fx = tx - xi, fy = ty - yi;
  const x0 = xi & (N - 1), x1 = (xi + 1) & (N - 1), y0 = yi & (N - 1), y1 = (yi + 1) & (N - 1);
  const a = n[(y0 * N + x0) * 4 + ch], b = n[(y0 * N + x1) * 4 + ch];
  const c = n[(y1 * N + x0) * 4 + ch], d = n[(y1 * N + x1) * 4 + ch];
  return ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy) / 255;
}

export function cellHash(ix, iy) {
  const N = NOISE_SIZE;
  return world.noise[((((iy % N) + N) % N) * N + (((ix % N) + N) % N)) * 4 + 1] / 255;
}

/** Ô ruộng tại (x, z) đúng như shader: { fr, on, edge, axis } hoặc null. */
export function fieldAt(x, z) {
  const wx = texNoise(x * 0.07, z * 0.07, 0) * 5, wz = texNoise(x * 0.07, z * 0.07, 2) * 5;
  const fx = (x + wx) / 5.5, fz = (z + wz) / 4;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  const ex = Math.min(fx - ix, 1 - (fx - ix)) * 5.5, ez = Math.min(fz - iz, 1 - (fz - iz)) * 4;
  const fr = cellHash(ix, iz);
  return { fr, on: cellHash(ix + 7, iz + 7) >= 0.2, edge: Math.min(ex, ez), axis: fr > 0.5 ? 0 : 1 };
}

// mức "ruộng" giống farmZone của shader địa hình (bỏ phần độ dốc, nơi gọi tự xét)
export function farmAt(x, z, m) {
  const [u, v] = uvAt(x, z);
  if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
  const wild = bilinear(world.mask1, 4, 3, u, v) / 255;
  const meters = heightAt(x, z) / 0.017;
  const sm = (a, b, t) => { const k = Math.min(Math.max((t - a) / (b - a), 0), 1); return k * k * (3 - 2 * k); };
  return sm(0.52, 0.62, texNoise(x * 0.013 + 31, z * 0.013 + 31, 2) + m.flat * 0.45)
    * (1 - sm(500, 900, meters)) * sm(8, 30, meters) * (1 - m.desert) * (1 - m.forest) * wild;
}

export function masksAt(x, z) {
  const [u, v] = uvAt(x, z);
  if (u < 0 || u > 1 || v < 0 || v > 1) return { forest: 0, desert: 0, red: 0, flat: 0, cold: 0, road: 0, river: 0 };
  return {
    forest: bilinear(world.mask0, 4, 0, u, v) / 255,
    desert: bilinear(world.mask0, 4, 1, u, v) / 255,
    red: bilinear(world.mask0, 4, 2, u, v) / 255,
    flat: bilinear(world.mask0, 4, 3, u, v) / 255,
    cold: bilinear(world.mask1, 4, 0, u, v) / 255,
    road: bilinear(world.mask1, 4, 1, u, v) / 255,
    river: bilinear(world.mask1, 4, 2, u, v) / 255,
  };
}

export function heightAt(x, z) {
  const [u, v] = uvAt(x, z);
  if (u < 0 || u > 1 || v < 0 || v > 1) return -20;
  let h = bilinear(world.heights, 1, 0, u, v);
  const flat = bilinear(world.mask0, 4, 3, u, v) / 255;
  const river = bilinear(world.mask1, 4, 2, u, v) / 255;
  const desert = bilinear(world.mask0, 4, 1, u, v) / 255;
  const amp = (0.3 + smooth(8, 70, h) * 4.2) * (1 - flat) * (1 - smooth(0.02, 0.4, river)) * smooth(0, 1.2, h) * (1 - 0.6 * desert);
  let d = 0, a = 1, f = 1 / 26;
  for (let o = 0; o < 4; o++) {
    const n = vnoise(x * f + o * 17.3, z * f + o * 9.1, 0);
    d += a * (1 - Math.abs(n * 2 - 1) - 0.55);
    a *= 0.48;
    f *= 2.17;
  }
  h += amp * d;
  if (desert > 0.01) {
    // cồn cát: sườn đón gió thoải, mặt trượt dốc
    const ph = (x * 0.55 + z * 0.83) / 21 + vnoise(x / 47, z / 47, 0) * 3.2;
    const s = ph - Math.floor(ph);
    const crest = s < 0.76 ? s / 0.76 : (1 - s) / 0.24;
    const field = smooth(0.3, 0.7, vnoise(x / 130 + 5.5, z / 130 + 2.5, 0));
    h += crest * Math.sqrt(crest) * 2.4 * field * desert * (1 - flat) * smooth(0.6, 3, h) * (1 - smooth(25, 45, h));
  }
  return h;
}

export function regionAt(x, z) {
  const [u, v] = uvAt(x, z);
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  if (bilinear(world.heights, 1, 0, u, v) <= 0) return null;
  const i = (Math.min(world.H - 1, Math.floor(v * world.H)) * world.W + Math.min(world.W - 1, Math.floor(u * world.W))) * 4;
  return world.meta.regions.find((r) => r.id === world.regionIds[i] / (world.meta.regionStep ?? 32)) || null;
}

export function srcToWorld(px, py) {
  const { srcMinX = -(world.meta.srcPad ?? 0), srcMinY = 0, srcWidth, srcHeight } = world.meta;
  return [
    world.originX + (px - srcMinX - srcWidth / 2) * world.unitsPerSrcPx,
    world.originZ + (py - srcMinY - srcHeight / 2) * world.unitsPerSrcPx,
  ];
}
