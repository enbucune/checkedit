import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { world, KM_PER_UNIT, srcToWorld, uvAt } from '../src/world.js';

const data = new URL('../public/data/', import.meta.url);
const meta = JSON.parse(readFileSync(new URL('world.json', data)));
const { width: W, height: H } = meta;
const scale = meta.kmPerPx / KM_PER_UNIT;
Object.assign(world, { meta, originX: meta.originX, originZ: meta.originZ,
  sizeX: meta.srcWidth * scale, sizeZ: meta.srcHeight * scale, unitsPerSrcPx: scale });

// Captured from the 2784 × 1536 world before the northern extension.
const oldCities = [
  ['Vân Thành', -1683.7606837607, -948.7179487179],
  ['Phong Hà', -1162.3931623932, -1260.6837606838],
  ['Bạch Lâm', -2188.0341880342, -799.1452991453],
  ['Thịnh Châu', -64.1025641026, -1162.3931623932],
  ['Mộc Sơn', 282.0512820513, -1602.5641025641],
  ['Lục Giang', -641.0256410256, -1004.2735042735],
  ['An Hòa', 538.4615384615, -1004.2735042735],
  ['Sa Châu', 1564.1025641026, -1042.7350427350],
  ['Kim Lâm', 1764.9572649573, -1555.5555555556],
  ['Hoàng Hà', 2252.1367521368, -957.2649572650],
  ['Tân Uyên', 1205.1282051282, -756.4102564103],
  ['Dương Châu', -2004.2735042735, -51.2820512821],
  ['Hòa Sơn', -2418.8034188034, -414.5299145299],
  ['Minh Giang', -2611.1111111111, 153.8461538462],
  ['Phú An', -1923.0769230769, 376.0683760684],
  ['Trung Châu', -179.4871794872, -230.7692307692],
  ['Bình Nguyên', -760.6837606838, -564.1025641026],
  ['Thanh Phong', 615.3846153846, -495.7264957265],
  ['Văn Lạc', -803.4188034188, 98.2905982906],
  ['Ninh Khê', 529.9145299145, 106.8376068376],
  ['Lam Thành', 1670.9401709402, 128.2051282051],
  ['Hải An', 1393.1623931624, -226.4957264957],
  ['Cẩm Hải', 1978.6324786325, 491.4529914530],
  ['Trường Sa', 2538.4615384615, 205.1282051282],
  ['Thạch Châu', -111.1111111111, 918.8034188034],
  ['Nguyên Sơn', -961.5384615385, 957.2649572650],
  ['Lũng Thạch', 888.8888888889, 871.7948717949],
  ['Vân Thạch', 615.3846153846, 1260.6837606838],
  ['Hoa Kinh', 3564.1025641026, -98.2905982906],
  ['Anh Đào', 3461.5384615385, -632.4786324786],
  ['Vọng Hải', 3735.0427350427, 735.0427350427],
  ['Lam Phong', 3358.9743589744, 414.5299145299],
];

test('Tọa độ thế giới của 32 thành phố gốc và các góc atlas', () => {
  assert.equal(oldCities.length, 32);
  for (const [name, oldX, oldZ] of oldCities) {
    const city = meta.cities.find(c => c.name === name);
    assert.ok(city, name);
    const [x, z] = srcToWorld(city.x, city.y);
    assert.ok(Math.abs(x - oldX) < 1e-6 && Math.abs(z - oldZ) < 1e-6, name);
  }
  for (const [px, py, u, v] of [[-540, -1120, 0, 0], [1708, 1086, 1, 1]]) {
    const uv = uvAt(...srcToWorld(px, py));
    assert.ok(Math.abs(uv[0] - u) < 1e-12 && Math.abs(uv[1] - v) < 1e-12);
  }
});

const buffer = readFileSync(new URL('height.bin', data));
assert.equal(buffer.length, 2 * W * H);
const heights = new Uint16Array(buffer.buffer, buffer.byteOffset, W * H);
const meters = i => heights[i] / 65535 * (meta.hMax - meta.hMin) + meta.hMin;

// Pillow is the generator's PNG decoder. Pack water and political membership
// into one byte per cell so the flood fill can run directly against the export.
const flags = execFileSync('python3', ['-c', `
from PIL import Image
import numpy as np, sys
from pathlib import Path
path = Path(sys.argv[1])
with Image.open(path/'water.png') as img, Image.open(path/'region.png') as borders:
    assert img.size == borders.size == (int(sys.argv[2]), int(sys.argv[3]))
    water = np.asarray(img)
    codes = np.asarray(borders)[..., 0]
    assert np.all(codes % 16 == 0)
    sys.stdout.buffer.write(((codes // 16) * 8 + (water[..., 0] > 127) * 2
                             + (water[..., 2] > 0)).astype('B').tobytes())
`, fileURLToPath(data), String(W), String(H)], { maxBuffer: W * H + 1024 });
const region = i => flags[i] >> 3;
const dry = i => meters(i) > 0 && !(flags[i] & 1);
function cell(px, py) {
  return Math.floor((px - meta.srcMinX) / meta.srcWidth * W)
    + W * Math.floor((py - meta.srcMinY) / meta.srcHeight * H);
}

test('Khung, mật độ lưới và mã vùng 9–15 trên đất', () => {
  assert.deepEqual([meta.srcWidth, meta.srcHeight, meta.srcMinX, meta.srcMinY,
    meta.westX0, meta.westY0, meta.regionStep], [2248, 2206, -540, -1120, -500, -1085, 16]);
  assert.ok(Math.abs(W / meta.srcWidth / (2784 / 1968) - 1) <= 0.005);
  assert.ok(Math.abs(H / meta.srcHeight / (1536 / 1086) - 1) <= 0.005);
  const landIds = new Set();
  for (let i = 0; i < flags.length; i++) if (dry(i)) landIds.add(region(i));
  for (let id = 9; id <= 15; id++) {
    assert.ok(meta.regions.some(r => r.id === id) && landIds.has(id), String(id));
  }
});

test('Hai đầu núi tuyết nối bằng ô kề cạnh, cao >2500 m, cold >0.5, hoàn toàn khô', () => {
  const start = cell(1000 + meta.westX0, 1050 + meta.westY0), end = cell(450, 120);
  const pass = i => (flags[i] & 3) === 2 && meters(i) > 2500;
  assert.ok(pass(start) && pass(end));
  const seen = new Uint8Array(W * H), queue = [start];
  seen[start] = 1;
  for (let j = 0; j < queue.length; j++) {
    const i = queue[j];
    if (i === end) return;
    for (const n of [i - W, i + W, i % W === 0 ? -1 : i - 1, (i + 1) % W === 0 ? -1 : i + 1]) {
      if (n < 0 || n >= seen.length || seen[n] || !pass(n)) continue;
      seen[n] = 1;
      queue.push(n);
    }
  }
  assert.fail('Đứt đường núi tuyết giữa hai mốc ảnh');
});

test('Diện tích đất hai ảnh và bề rộng eo nước', () => {
  // Count each shore once in the 40 px overlap. The original comparison
  // footprint is the 1448 × 1086 painting, excluding its artificial side strips.
  let north = 0, south = 0, gap = Infinity;
  for (let col = 0; col < W; col++) {
    const px = meta.srcMinX + (col + 0.5) * meta.srcWidth / W;
    let lastNorth = -1;
    for (let row = 0; row < H; row++) {
      const i = row * W + col;
      if (!dry(i)) continue;
      const py = meta.srcMinY + (row + 0.5) * meta.srcHeight / H;
      if (region(i) >= 9 && px >= -500 && px < 1500 && py >= -1085 && py < 40) {
        north++;
        lastNorth = row;
      } else if (region(i) >= 1 && region(i) <= 8 && px >= 0 && px < 1448 && py >= 0 && py < 1086) {
        south++;
        if (lastNorth >= 0) gap = Math.min(gap, (row - lastNorth - 1) * meta.srcHeight / H);
      }
    }
  }
  assert.ok(south > 0 && north / south >= 1.3, `BẮC/cũ = ${north}/${south}`);
  assert.ok(gap <= 80, `Khoảng nước theo cột ≤ ${gap} px`);
});

test('Hai miệng núi lửa thấp hơn vành và hồ băng là đất lạnh', () => {
  for (const [nx, ny, radius] of [[1840, 985, 15], [1720, 290, 5]]) {
    const x = nx + meta.westX0, y = ny + meta.westY0, center = meters(cell(x, y));
    assert.ok(center > 0);
    for (const [dx, dy] of [[radius, 0], [-radius, 0], [0, radius], [0, -radius]]) {
      assert.ok(meters(cell(x + dx, y + dy)) > center + 400, `Vành núi lửa ${nx},${ny}`);
    }
  }
  const ice = cell(775 + meta.westX0, 905 + meta.westY0);
  assert.ok(dry(ice) && (flags[ice] & 2));
  assert.ok(meters(cell(1780 + meta.westX0, 195 + meta.westY0)) < 0);
});
