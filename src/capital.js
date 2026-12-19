// Dựng kinh đô các vương quốc từ quy hoạch kingdom.js:
// hoàng thành, tường thành & cổng, lưới phố 14×17.5 theo trục k.axis, các phường theo tầng lớp,
// ngoại thành & xóm nghèo ven sông/cổng sau, vành ruộng 290–400. Không sửa đổi dữ liệu realm.
import * as THREE from 'three';
import { wardAt } from './kingdom.js';
import { buildingModels, instancedMaterial, merge, part } from './models.js';
import { heightAt, masksAt, mulberry } from './world.js';

const TAU = Math.PI * 2;
const TILE = 96; // kích thước ô gộp để ẩn/hiện theo camera
const HIDE_DIST = 900;
const STREET_X = 14;
const STREET_Z = 17.5;
const STREET_HALF = 1.25;
const AVENUE_HALF = 3.05;

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const hip = (w, h, d) => cyl(0.28, 0.72, h, 4).rotateY(Math.PI / 4).scale(w, 1, d);
const gable = (w, h, d) => {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
};

// Bảng màu mái theo tầng lớp (docs/vuong-quoc.md mục 3)
export const WARD_ROOFS = {
  palace: [0xe8b830, 0xd9a424], // hoàng gia: vàng lưu ly
  nobles: [0x2c5686, 0x3b6c9c, 0x7a262e, 0x8d2e38], // quý tộc: xanh lam / đỏ sẫm
  market: [0xb83828, 0xc94632, 0xa22e22], // thương nhân: ngói đỏ
  artisans: [0x8a5a36, 0x9c6840, 0x764c2c], // thợ thủ công: ngói nâu
  temple: [0xc89a38, 0x8a5a36], // chùa: vàng đồng / nâu
  commons: [0x6e747a, 0x7e848a, 0x5c6268], // dân thường: ngói xám
  slums: [0xb8a878, 0xa8986c, 0x9c9070], // xóm nghèo: rơm vàng xám
};

// Tên kinh đô kiểu Nhật 'X都' theo vùng
const CAPITAL_NAMES = {
  1: '雪都', 2: '嵐都', 3: '砂都', 4: '桜都',
  5: '中都', 6: '海都', 7: '鉄都', 8: '東都',
};
const capitalName = (k) => CAPITAL_NAMES[k.region] ?? '帝都';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Chuyển đổi giữa tọa độ thế giới và hệ trục địa phương của kinh đô (xoay theo k.axis)
export function toLocal(k, x, z) {
  const dx = x - k.x, dz = z - k.z;
  const c = Math.cos(k.axis), s = Math.sin(k.axis);
  return [dx * c + dz * s, -dx * s + dz * c];
}
export function toWorld(k, lx, lz) {
  const c = Math.cos(k.axis), s = Math.sin(k.axis);
  return [k.x + lx * c - lz * s, k.z + lx * s + lz * c];
}

// Kiểm tra điểm có nằm ngoài vùng chừa giao thương (bazaar, warehouses, fair) không
export function isClearOfTrade(k, x, z, pad = 0) {
  const t = k.trade;
  if (!t) return true;
  if (t.bazaar && Math.hypot(x - t.bazaar.x, z - t.bazaar.z) < (t.bazaar.r ?? 24) + pad) return false;
  if (t.warehouses && Math.hypot(x - t.warehouses.x, z - t.warehouses.z) < 22 + pad) return false;
  if (t.fair && Math.hypot(x - t.fair.x, z - t.fair.z) < (t.fair.r ?? 16) + pad) return false;
  return true;
}

// Kiểm tra điểm có nằm trên trục đường lưới (lx = 14i hoặc lz = 17.5j) hay không
export function isOnStreet(k, x, z, pad = 0) {
  const [lx, lz] = toLocal(k, x, z);
  if (Math.abs(lx) < AVENUE_HALF + pad || Math.abs(lz) < AVENUE_HALF + pad) return true;
  const rx = Math.abs(lx - Math.round(lx / STREET_X) * STREET_X);
  const rz = Math.abs(lz - Math.round(lz / STREET_Z) * STREET_Z);
  return rx < STREET_HALF + pad || rz < STREET_HALF + pad;
}

// Sân trại cấm quân 20×14 sát cổng Ngọ (cách cổng 12 đơn vị vào trong trên trục chính)
function inGuardYard(k, lx, lz, pad = 0) {
  const half = k.citadel?.half ?? 42;
  const cx = half - 12;
  return Math.abs(lx - cx) < 7 + pad && Math.abs(lz) < 10 + pad;
}

// Khoảng trống ~4 đơn vị quanh mỗi cổng thành cho lính gác
function nearGate(k, x, z, pad = 0) {
  return (k.gates ?? []).some((g) => Math.hypot(x - g.x, z - g.z) < 4.2 + pad);
}

// Đèn giấy treo bằng dây dưới diềm mái. Chỉ phần giấy hắt ánh nến.
function paperLantern(x, top, z, size) {
  const at = (geo, color, dy, glow = 0) =>
    part(geo.scale(size, size, size), color, { x, y: top + dy * size, z, glow });
  return [
    at(cyl(0.035, 0.035, 0.34, 5), 0x584231, -0.17),
    at(new THREE.SphereGeometry(0.31, 8, 5).scale(1, 1.32, 1), 0xd75c37, -0.69, 0.16),
    at(cyl(0.20, 0.20, 0.08), 0x77532c, -0.34),
    at(cyl(0.18, 0.16, 0.10), 0x77532c, -1.05),
    at(cyl(0.035, 0.06, 0.16, 5), 0xba883b, -1.18),
  ];
}

// Tōrō bằng đá có bệ, thân, buồng nến rỗng và mũ đá xòe.
function stoneLantern() {
  return merge([
    part(cyl(0.27, 0.36, 0.18), 0x908c7f, { y: 0.09 }),
    part(cyl(0.11, 0.16, 0.58), 0xa29e90, { y: 0.45 }),
    part(box(0.52, 0.09, 0.52), 0x928e80, { y: 0.78 }),
    ...[-0.19, 0.19].flatMap(x => [-0.19, 0.19].map(z =>
      part(box(0.08, 0.28, 0.08), 0xb4ae9e, { x, y: 0.96, z }))),
    part(hip(0.75, 0.23, 0.75), 0x898579, { y: 1.20 }),
    part(cyl(0.05, 0.14, 0.16), 0xa6a293, { y: 1.39 }),
  ]);
}

// Mái hông có sống ngang, sườn mái đổi độ dốc và bốn góc đao nhấc lên.
function imperialRoof(width, depth, height) {
  const w = width / 2, d = depth / 2;
  const ring = (a, b, y, lift) => [
    [-a, y + lift, -b], [0, y, -b], [a, y + lift, -b], [a, y, 0],
    [a, y + lift, b], [0, y, b], [-a, y + lift, b], [-a, y, 0],
  ];
  const vertices = [...ring(w, d, 0, 0.14 * height),
    ...ring(w * 0.82, d * 0.55, height * 0.32, 0.04 * height),
    ...ring(w * 0.63, 0.10, height, 0)];
  const indices = [];
  for (const start of [0, 8]) for (let i = 0; i < 8; i++) {
    const a = start + i, b = start + (i + 1) % 8;
    indices.push(a, a + 8, b, b, a + 8, b + 8);
  }
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3));
  roof.setIndex(indices);
  return roof;
}

function greatHall() {
  const stone = 0xe3ded1, vermilion = 0xa62f24;
  const parts = [];
  for (let tier = 0; tier < 3; tier++) {
    const w = 40 - tier * 2, d = 15 - tier * 1.4, y = (tier + 1) * 0.75;
    parts.push(part(box(w, 0.75, d), stone, { y: y - 0.375 }));
    // Chừa ba lối lên ở lan can mặt tiền.
    for (const side of [-1, 1]) {
      for (const [x, len] of [[5.7, 6], [14.1, 4.2]]) {
        parts.push(part(box(len, 0.17, 0.18), stone, { x: side * x, y: y + 0.42, z: d / 2 - 0.2 }));
        for (const end of [-1, 0, 1]) parts.push(part(box(0.19, 0.58, 0.19), stone,
          { x: side * x + end * len / 2, y: y + 0.29, z: d / 2 - 0.2 }));
      }
    }
    for (const x of [-10.4, 0, 10.4]) for (let step = 0; step < 3; step++) {
      parts.push(part(box(2.6, 0.25 * (step + 1), 0.27), stone,
        { x, y: y - 0.75 + 0.125 * (step + 1), z: d / 2 + 0.60 - step * 0.25 }));
    }
  }
  parts.push(part(box(28.6, 4.4, 7.4), vermilion, { y: 4.45 }));
  for (let x = -15; x <= 15; x += 3) {
    for (const z of [-4.75, 4.75]) parts.push(part(cyl(0.22, 0.28, 4.6), 0xb23929, { x, y: 4.55, z }));
    if (Math.abs(x) < 14) parts.push(part(box(1.8, 3, 0.12), 0x603923, { x, y: 3.8, z: 3.75 }));
  }
  parts.push(
    part(box(32.8, 0.45, 10.2), 0x754733, { y: 6.8 }),
    part(imperialRoof(35.6, 11.8, 2.2), 0xffffff, { y: 6.95, tint: 1 }),
    part(box(27, 1.35, 6.8), vermilion, { y: 8.9 }),
    part(imperialRoof(31.6, 9.1, 3.7), 0xffffff, { y: 9.45, tint: 1 }),
    part(box(20.6, 0.26, 0.30), 0xf3c556, { y: 13.16 }),
  );
  return merge(parts);
}

// Tập hợp mẫu hình học cho kinh đô (tái sử dụng buildingModels + mẫu chuyên dụng)
export function capitalModels() {
  const base = buildingModels();
  const toro = stoneLantern();
  const palaceHall = greatHall();
  const gallery = merge([
    part(box(4, 0.17, 1.6), 0xcbc1ab, { y: 0.085 }),
    ...[-1.7, 0, 1.7].flatMap(x => [-0.58, 0.58].map(z =>
      part(box(0.13, 1.5, 0.13), 0xa4382a, { x, y: 0.9, z }))),
    part(box(4, 0.22, 1.4), 0x793e2a, { y: 1.63 }),
    part(gable(1.9, 0.63, 4), 0xffffff, { y: 1.74, ry: Math.PI / 2, tint: 1 }),
  ]);
  // Tường hoàng thành (đỏ cao) & tường kinh thành (đất phủ gạch)
  const citadelWall = merge([
    part(box(1, 3.4, 1.05), 0x9e2a22, { y: 1.7 }),
    part(box(1.02, 0.35, 1.2), 0xd8a838, { y: 3.45 }),
  ]);
  const cityWall = merge([
    part(box(1, 4.2, 2.2), 0x8d857a, { y: 2.1 }),
    part(box(0.32, 0.45, 2.3), 0x7a7368, { x: -0.25, y: 4.4 }),
    part(box(0.32, 0.45, 2.3), 0x7a7368, { x: 0.25, y: 4.4 }),
  ]);
  const cityTower = merge([
    part(box(3.2, 5.8, 3.2), 0x8d857a, { y: 2.9 }),
    part(box(2.6, 1.4, 2.6), 0xa83a28, { y: 6.4 }),
    part(box(1.0, 0.6, 2.65), 0x4a3020, { y: 6.4, glow: 1 }),
    part(hip(4.2, 1.2, 4.2), 0xffffff, { y: 7.6, tint: 1 }),
  ]);
  // Lầu cổng hai tầng
  const gatehouse = merge([
    ...[-1, 1].flatMap(side => [
      part(box(1.9, 0.35, 3.65), 0xcdc5b5, { x: side * 2.24, y: 0.175 }),
      part(box(1.74, 3.05, 3.2), 0xac4232, { x: side * 2.24, y: 1.85 }),
    ]),
    part(box(6.2, 0.55, 3.2), 0x9d382b, { y: 3.4 }),
    part(box(5.2, 1.4, 2.4), 0xa82e24, { y: 4.3 }),
    part(box(1.8, 0.7, 2.45), 0x4a3020, { y: 4.3, glow: 1 }),
    part(hip(6.8, 1.0, 3.8), 0xffffff, { y: 5.4, tint: 1 }),
    part(box(3.8, 1.1, 1.8), 0xa82e24, { y: 6.2 }),
    part(hip(5.2, 1.0, 2.9), 0xffffff, { y: 7.2, tint: 1 }),
    ...[-2.2, 2.2].flatMap(x => [-1.52, 1.52].flatMap(z => paperLantern(x, 4.94, z, 0.77))),
  ]);
  // Cờ vương quốc (tint theo k.color)
  const banner = merge([
    part(cyl(0.05, 0.06, 2.6, 6), 0x5c3e26, { y: 1.3 }),
    part(box(0.06, 1.1, 0.85), 0xffffff, { y: 2.0, z: 0.45, tint: 1 }),
  ]);
  // Nhà phố hai tầng (phường chợ) + biển hiệu treo
  const shophouse = merge([
    part(box(1.8, 0.95, 1.4), 0xe6d8bd, { y: 0.47 }),
    part(box(1.86, 0.14, 0.4), 0x8a4a2a, { y: 0.9, z: 0.75 }),
    part(box(1.65, 0.85, 1.25), 0xdfd0b2, { y: 1.37 }),
    part(hip(2.2, 0.62, 1.75), 0xffffff, { y: 2.08, tint: 1 }),
    part(box(0.42, 0.36, 0.04), 0x4a3020, { x: -0.45, y: 1.35, z: 0.64, glow: 1 }),
    part(box(0.42, 0.36, 0.04), 0x4a3020, { x: 0.45, y: 1.35, z: 0.64, glow: 1 }),
    part(box(0.22, 0.38, 0.04), 0x69422c, { x: 0.67, y: 0.66, z: 0.85 }),
    ...paperLantern(-0.64, 0.86, 0.83, 0.33),
  ]);
  // Dinh thự quý tộc (tường bao + nhà chính + nhà phụ quanh sân)
  const mansion = merge([
    ...[-1.95, 1.95].map(x => part(box(2.5, 0.9, 0.25), 0xd8d0c0, { x, y: 0.45, z: 3.1 })),
    toro.clone().translate(0.92, 0, 2.4),
    part(box(6.4, 0.9, 0.25), 0xd8d0c0, { y: 0.45, z: -3.1 }),
    part(box(0.25, 0.9, 6.2), 0xd8d0c0, { x: -3.1, y: 0.45 }),
    part(box(0.25, 0.9, 6.2), 0xd8d0c0, { x: 3.1, y: 0.45 }),
    part(box(4.0, 1.2, 2.0), 0xeee6d6, { y: 0.6, z: -1.3 }),
    part(hip(4.8, 0.85, 2.7), 0xffffff, { y: 1.55, z: -1.3, tint: 1 }),
    part(box(1.1, 0.85, 2.4), 0xe6dcc8, { x: -1.8, y: 0.42, z: 0.9 }),
    part(box(1.1, 0.85, 2.4), 0xe6dcc8, { x: 1.8, y: 0.42, z: 0.9 }),
    part(gable(1.4, 0.45, 2.6), 0xffffff, { x: -1.8, y: 0.85, z: 0.9, tint: 1 }),
    part(gable(1.4, 0.45, 2.6), 0xffffff, { x: 1.8, y: 0.85, z: 0.9, tint: 1 }),
    part(box(0.5, 0.4, 0.04), 0x4a3020, { y: 0.6, z: -0.28, glow: 1 }),
  ]);
  // Xưởng thợ + ống khói / giàn phơi vải nhuộm
  const workshop = merge([
    part(box(2.2, 0.95, 1.6), 0xdcccb0, { y: 0.47 }),
    part(gable(1.9, 0.55, 2.4), 0xffffff, { y: 0.95, ry: Math.PI / 2, tint: 1 }),
    part(box(0.45, 1.75, 0.45), 0x6e6862, { x: -0.7, y: 0.87, z: -0.5 }),
    part(box(0.14, 0.7, 0.14), 0x6a482c, { x: 1.4, y: 0.35, z: 0.5 }),
    part(box(0.14, 0.7, 0.14), 0x6a482c, { x: 2.2, y: 0.35, z: 0.5 }),
    part(box(1.0, 0.48, 0.05), 0xffffff, { x: 1.8, y: 0.52, z: 0.5, tint: 1 }),
  ]);
  // Nhà tranh xóm nghèo
  const thatchHut = merge([
    part(box(1.05, 0.52, 0.85), 0xc2b08e, { y: 0.26 }),
    part(hip(1.45, 0.55, 1.25), 0xffffff, { y: 0.78, tint: 1 }),
  ]);
  // Nhà góc phố có sàn gỗ nhô ra và một tầng áp mái để ở.
  const twoStorey = merge([
    part(box(1.4, 0.84, 1.1), 0xc8a885, { y: 0.42 }),
    part(box(1.56, 0.12, 1.24), 0x715039, { y: 0.88 }),
    part(box(1.48, 0.72, 1.16), 0xdec6a2, { y: 1.30 }),
    ...[-0.38, 0.38].map(x => part(box(0.33, 0.28, 0.04), 0x664a38, { x, y: 1.34, z: 0.58 })),
    part(gable(1.4, 0.49, 1.72), 0xffffff, { y: 1.66, ry: Math.PI / 2, tint: 1 }),
  ]);
  // Cây xanh đại lộ / vườn
  const tree = merge([
    part(cyl(0.12, 0.18, 1.1, 6), 0x6d4a2e, { y: 0.55 }),
    part(new THREE.IcosahedronGeometry(0.85, 1), 0xffffff, { y: 1.55, tint: 1 }),
  ]);
  // Phiến đặc dùng chung cho mặt nước, nền sân, bờ đá và tường đất sân nhà dân.
  const slab = part(box(1, 1, 1), 0xffffff, { y: 0.5, tint: 1 });
  const rockery = merge([[-0.55, 0.32, 0.16, 0.74], [0.18, 0.82, -0.14, 0.85], [0.68, 0.24, 0.23, 0.53]].map(
    ([x, y, z, r]) => part(new THREE.DodecahedronGeometry(r).scale(0.8, 1.35, 0.72), 0x938c7b, { x, y, z, ry: x })));
  // Cầu đá lưng cong có bậc ở hai đầu và trụ lan can dọc thành cầu.
  const bridge = merge([-2, -1, 0, 1, 2].flatMap(i => {
    const z = i * 0.9, y = 0.12 + (2 - Math.abs(i)) * 0.13;
    return [
      part(box(2.4, y + 0.12, 0.94), 0xd8d2c4, { y: (y + 0.12) / 2, z }),
      ...[-1.1, 1.1].flatMap(x => [
        part(box(0.14, 0.13, 0.94), 0xc4bfb2, { x, y: y + 0.47, z }),
        part(box(0.16, 0.58, 0.16), 0xe5dfd0, { x, y: y + 0.3, z }),
      ]),
    ];
  }));
  // Thửa ruộng vành đai (290-400)
  const farmPlot = merge([
    part(box(5.6, 0.08, 4.2), 0x6d5236, { y: 0.04 }),
    ...[-1.5, -0.5, 0.5, 1.5].map((z) => part(box(5.2, 0.18, 0.38), 0xffffff, { y: 0.15, z, tint: 1 })),
  ]);

  return {
    house: base.house,
    hall: base.hall,
    pagoda: merge([base.pagoda, toro.clone().translate(-1.35, 0, 1.42), toro.clone().translate(1.35, 0, 1.42)]),
    well: base.well,
    stall: base.stall,
    palaceHall,
    citadelWall,
    cityWall,
    cityTower,
    gatehouse,
    banner,
    shophouse,
    mansion,
    workshop,
    thatchHut,
    gallery,
    twoStorey,
    rockery,
    tree,
    slab,
    bridge,
    farmPlot,
  };
}

// Trục dọc x tăng về cổng Ngọ. Khi nhìn từ ngai về cổng, phía đông ở z âm.
// Mặt tiền mẫu nhà nhìn theo +z; góc π/2 đưa cửa chính quay về cổng Ngọ.
function layoutPalace(k, push) {
  const H = k.citadel?.half ?? 42, front = Math.PI / 2, gold = WARD_ROOFS.palace[0];
  const grade = Math.max(0, heightAt(k.x, k.z));
  const put = (type, role, lx, lz, yaw, sx = 1, sy = sx, sz = sx, color = gold, lift = 0) => {
    const [x, z] = toWorld(k, lx, lz);
    push(type, x, grade + lift, z, yaw - k.axis, sx, sy, sz, color, 'palace', role);
  };
  const slab = (role, x, z, dx, dz, h, color, lift = 0) =>
    put('slab', role, x, z, 0, dx, h, dz, color, lift);
  const wall = (x, z, yaw, len, h = 0.43) =>
    put('citadelWall', 'courtWall', x, z, yaw, len, h, 0.52);
  // Tôn nền ở chỗ sông tự nhiên cắt qua cung, để sân và mặt hồ cùng cao độ.
  // Mép ô trùng mép sân cấm quân; doanh trại tự bám địa hình trong phần đất đó.
  const xs = [-H, -35, -28, -21, -14, -7, 0, 7, 14, H - 19, H - 5, H];
  const zs = [-H, -35, -28, -21, -14, -10, -5, 0, 5, 10, 14, 21, 28, 35, H];
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) {
    const x = (xs[i - 1] + xs[i]) / 2, z = (zs[j - 1] + zs[j]) / 2;
    if (inGuardYard(k, x, z)) continue;
    let bottom = grade;
    for (const px of [xs[i - 1], x, xs[i]]) for (const pz of [zs[j - 1], z, zs[j]])
      bottom = Math.min(bottom, heightAt(...toWorld(k, px, pz)));
    if (bottom < grade - 0.15) {
      const depth = grade - bottom + 0.5;
      slab('foundation', x, z, xs[i] - xs[i - 1], zs[j] - zs[j - 1], depth, 0xb4aa97, -depth - 0.042);
    }
  }
  // Bốn góc hào vát chéo qua chân tháp, giữ trống mặt bằng chợ ngoài thành.
  for (const side of [-1, 1]) {
    const gateScale = side > 0 ? 1.55 : 1.05;
    const jamb = 3.08 * gateScale;
    for (let i = 0; i < 14; i++) {
      const step = 2 * H / 14, t = -H + (i + 0.5) * step;
      put('citadelWall', 'rampart', t, side * H, 0, step, 1, 1);
      const canalStep = 2 * (H - 5) / 14, u = -H + 5 + (i + 0.5) * canalStep;
      slab('moat', u, side * (H + 4.5), canalStep, 3.3, 0.15, 0x528795);
      slab('moat', side * (H + 4.5), u, 3.3, canalStep, 0.15, 0x528795);
      const lo = Math.max(Math.abs(t) - step / 2, jamb), hi = Math.abs(t) + step / 2;
      if (hi > lo) put('citadelWall', 'rampart', side * H, Math.sign(t) * (lo + hi) / 2, front, hi - lo, 1, 1);
    }
    for (const z of [-H, H]) {
      put('cityTower', 'cornerTower', side * H, z, front, 0.97);
      put('banner', 'standard', side * H, z, front, 1.1, 1.1, 1.1, k.color, 7.93);
      put('slab', 'moat', side * (H - 0.25), Math.sign(z) * (H - 0.25),
        side * Math.sign(z) * Math.PI / 4, 9.5 * Math.SQRT2 + 1.3, 0.15, 3.3, 0x528795);
    }
    put('gatehouse', side > 0 ? 'meridianGate' : 'northGate', side * H, 0, side * front,
      gateScale, side > 0 ? 1.18 : 0.78, side > 0 ? 1.14 : 0.80);
    put('bridge', 'moatBridge', side * (H + 4.5), 0, front, gateScale, 1, 1.34);
  }

  // Sông Kim Thủy uốn cánh cung giữa hai hồi lang, chừa nguyên sân tập x=23..37, z=−10..10.
  const riverX = z => Math.abs(z) <= 22 ? 19.85 + 3.2 * (z / 22) ** 2
    : 23.05 - 1.4 * Math.sin((Math.abs(z) - 22) * Math.PI / 24);
  for (let z = -46; z < 46; z += 2) {
    const a = riverX(z), b = riverX(z + 2), x = (a + b) / 2;
    const yaw = Math.atan2(-2, b - a), length = Math.hypot(b - a, 2) + 0.16;
    put('slab', 'stream', x, z + 1, yaw, length, 0.17, 1.65, 0x568e92);
    for (const bank of [-1, 1]) put('slab', 'streamBank', x + bank * 0.88, z + 1, yaw,
      length, 0.24, 0.18, 0xbfb6a2);
  }
  for (const z of [-14, -7, 0, 7, 14])
    put('bridge', 'goldenWaterBridge', riverX(z), z, front, z === 0 ? 1.1 : 0.83, 0.9, 0.72, 0xffffff, 0.16);

  for (let step = 0; step < 3; step++)
    slab('gateTerrace', 16, 0, 4.66 - step * 0.47, 11.8 - step * 0.5, 0.18, 0xd8d0be, step * 0.18);
  put('gatehouse', 'supremeGate', 16, 0, front, 1.62, 0.87, 1.0, gold, 0.54);
  for (const side of [-1, 1]) {
    const inward = side < 0 ? 0 : Math.PI;
    // Hành lang kẹp cổng và quây hai cạnh sân chầu, có hàng cột mở về phía sân.
    for (let i = 0; i < 4; i++) {
      put('gallery', 'gateGallery', 16, side * (7.35 + i * 4.3), front, 4.3 / 4, 1.15, 1.12);
    }
    wall(16, side * 31.8, front, 19.4, 0.57);
    for (let i = 0; i < 9; i++) put('gallery', 'courtGallery', 13.8 - i * 4.1, side * 22, inward, 4.1 / 4, 1.2, 1.3);
    for (const [x, len] of [[27.35, 6.7], [36.65, 6.7], [19.5, 5]]) wall(x, side * 22, 0, len);
    put('gatehouse', 'sideCourtGate', 32, side * 22, inward, 0.42, 0.37, 0.42);
  }

  // Lát sân chầu theo từng hàng ngang, chừa đường ngự đạo sáng màu ở giữa.
  for (let row = 0; row < 7; row++) for (let col = -5; col <= 5; col++) {
    slab('ceremonialCourt', 3.42 + row * 1.56, col * 3.72, 1.54, 3.70, 0.12,
      col === 0 ? 0xd5ccba : (row + col) % 2 === 0 ? 0xb9ad9b : 0xb5aa98);
  }
  put('palaceHall', 'greatHall', -5.85, 0, front);
  put('hall', 'middleHall', -15.65, 0, front, 4.3, 2.2, 2.14);
  put('hall', 'rearHall', -19.25, 0, front, 6.2, 2.4, 2.18);
  put('gatehouse', 'innerGate', -22.3, 0, front, 1.02, 0.65, 0.59);

  for (const side of [-1, 1]) {
    const east = side < 0, inward = east ? 0 : Math.PI;
    wall(-22.3, side * 22.4, front, 38.6);
    // Viện ở hai cánh giữ cùng nhịp gian. Nhà chính trông ra sân riêng, nhà phụ quay vào sân.
    for (const [cx, eastRole, westRole] of [[32, 'princePalace', 'offices'],
      [7.2, 'ancestralTemple', 'altarHall'], [-8.9, 'princeLibrary', 'storehouses']]) {
      const role = east ? eastRole : westRole;
      const z = side * 32;
      put('hall', role, cx, side * 37.2, inward, 4.8, 2.3, 2.8);
      for (const end of [-1, 1]) {
        const kitchen = role === 'storehouses';
        put('hall', kitchen ? 'kitchens' : role, cx + end * 5.6, z, -end * front, 3.0, 1.5, 1.7);
        if (kitchen) {
          // Bếp gạch và ống thoát khói sát hồi nhà, củi xếp dưới mái sau.
          slab('hearth', cx + end * 6.7, z, 1.0, 1.4, 0.63, 0x8d694f);
          slab('flue', cx + end * 6.5, z + 1.65, 0.44, 0.52, 2.8, 0x84634e);
          slab('firewood', cx + end * 6.7, z - 1.8, 0.64, 1.6, 0.42, 0x805937);
        }
        wall(cx + end * 7.7, z, front, 17.0);
      }
      // Cây trồng trong sân và trước bậc điện.
      for (const end of [-1, 1]) put('tree', 'courtTree', cx + end * 4.0, side * 26, 0, 1.1, 1.3, 1.1, 0x527347);
    }
    // Dãy nhà có mái thấp dọc tường: đông là tả vu, tây là bếp và chuồng ngựa.
    for (let i = 0; i < 4; i++) {
      put('gallery', east ? 'templeAnnex' : 'stables', -19.4, side * (25 + i * 4), front, 1, 0.94, 1.12);
      const stallZ = side * (25 + i * 4);
      slab(east ? 'offeringTable' : 'manger', -18.35, stallZ, 0.45, 2.5, 0.46, 0x877050);
      if (!east) {
        // Các ô chuồng mở về sân, có vách gỗ thấp và máng ăn trước hàng cột.
        slab('stallPartition', -19.6, stallZ + 1.65, 2.0, 0.14, 0.96, 0x76573b);
        slab('fodder', -18.35, stallZ, 0.28, 2.20, 0.10, 0xc0a16a, 0.46);
      }
    }
    for (const x of [26.5, 34.2])
      put('hall', east ? 'princeAnnex' : 'guardOffice', x, side * 15.8, inward, 2.8, 1.65, 1.85);
    // Vườn đọc sách của thái tử và sân làm việc của quan lại.
    if (east) {
      slab('princeGarden', 32, -31, 4.8, 3.2, 0.15, 0x7b8559);
      put('rockery', 'princeGarden', 31.1, -31, 0.5, 0.76, 0.88, 0.76, 0xffffff, 0.15);
      put('tree', 'princeGarden', 33.2, -31.2, 0, 0.98, 1.15, 0.98, 0x657c49, 0.15);
    }
    // Ban thờ tổ phía đông và đàn xã tắc đắp đất ngũ sắc phía tây.
    const altarZ = side * 31;
    slab('ritualDais', 7.2, altarZ, 5.2, 5.2, 0.38, 0xc6bda8);
    if (east) {
      slab('offeringTable', 7.2, altarZ, 3.0, 1.0, 0.82, 0x86523a, 0.38);
      for (const dx of [-0.88, 0, 0.88]) slab('ritualBronze', 7.2 + dx, altarZ, 0.42, 0.46, 0.45, 0x736447, 1.2);
    } else {
      const soils = [0x9c4e37, 0xe1d7b7, 0x535047, 0x71805a];
      for (const [i, soil] of soils.entries()) slab('altarSoil', 7.2 + (i % 2 - 0.5) * 2,
        altarZ + (Math.floor(i / 2) - 0.5) * 2, 1.98, 1.98, 0.30, soil, 0.38);
      slab('altarSoil', 7.2, altarZ, 1.35, 1.35, 0.12, 0xb39246, 0.68);
    }
    // Hai sân hẹp cạnh điện giữa và điện sau.
    put('hall', 'audienceWing', -17.2, side * 17, inward, 3.3, 1.85, 2.0);
    put('tree', 'courtTree', -17.7, side * 10.6, 0, 1.1, 1.45, 1.1, 0x526f44);
  }

  // Chín viện hậu cung: mỗi viện có cổng, một chính phòng và hai nhà ngang cùng trông vào sân.
  for (const z of [-14, 0, 14]) {
    const width = z === 0 ? 12.4 : 12;
    for (let row = 0; row < 3; row++) {
      const x = -23.65 - row * 4.68;
      for (const side of [-1, 1]) {
        wall(x, z + side * (width / 4 + 0.48), front, width / 2 - 0.96, 0.26);
        wall(x - 2.34, z + side * width / 2, 0, 4.68, 0.26);
        put('house', 'residenceWing', x - 1.95, z + side * (width / 2 - 1.05),
          side < 0 ? 0 : Math.PI, 1.88, 1.38, 1.25, WARD_ROOFS.palace[1]);
      }
      put('gatehouse', 'residenceGate', x, z, front, 0.34, 0.24, 0.32);
      put('hall', 'residenceHall', x - 3.39, z, front, z === 0 ? 2.9 : 2.45, 1.32, 1.04);
    }
    for (const side of [-1, 1])
      wall(-37.69, z + side * (width / 4 + 0.5), front, width / 2 - 1, 0.26);
  }

  // Ngự uyển ôm lấy hậu cung, có lối đi sau các viện dẫn thẳng tới cổng bắc.
  for (const side of [-1, 1]) {
    const z = side * 30;
    slab('gardenBed', -32, z, 16.8, 18.5, 0.18, 0x76805b);
    slab('gardenPond', -32.7, z, 8.6, 11.8, 0.16, 0x558184, 0.18);
    slab('gardenIsland', -32.7, z, 3.2, 3.9, 0.38, 0x9b9a78, 0.34);
    put('gallery', 'islandPavilion', -32.7, z, side < 0 ? 0 : Math.PI, 0.80, 1.22, 1.28, gold, 0.72);
    put('bridge', 'gardenBridge', -32.7, z - side * 3.9, 0, 0.60, 1, 0.99, 0xffffff, 0.31);
    for (const [x, dz, scale] of [[-25.5, 6.0, 1.5], [-38, -1.3, 1.25], [-28.3, -7.5, 1.1]])
      put('rockery', 'gardenRocks', x, z + side * dz, side * 0.4, scale);
    for (const [x, tz] of [[-24.7, 24], [-25.2, 32.6], [-26.6, 38.8], [-31.6, 38.4],
      [-35.0, 37.5], [-38.8, 34.4], [-37.5, 24.3], [-31.2, 22.4], [-39.7, 18], [-39.4, 8]])
      put('tree', 'gardenTree', x, side * tz, 0, 1.25, 1.7, 1.25, 0x4d744b);
  }
}

// Khoảng lùi tới mép đường tính trên đoạn hữu hạn, kể cả hai đầu ngõ.
function nearSegment(x, z, { a, b }, gap) {
  if (x < Math.min(a[0], b[0]) - gap || x > Math.max(a[0], b[0]) + gap ||
      z < Math.min(a[1], b[1]) - gap || z > Math.max(a[1], b[1]) + gap) return false;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < gap;
}

// Chọn ngõ trước, sau đó mới xếp lều hai bên các khúc ngoặt để người đi xuyên suốt xóm.
function slumClusters(k, rearGate, roads, dry, rnd) {
  const clusters = [];
  const tryLane = (x, z, heading) => {
    if (clusters.some(c => Math.hypot(x - c.x, z - c.z) < 13)) return;
    const segments = [];
    let a = [x, z];
    for (let i = 0; i < 3; i++) {
      const angle = heading + (rnd() - 0.5) * 0.85, len = 4 + rnd() * 2.6;
      const b = [a[0] + len * Math.cos(angle), a[1] + len * Math.sin(angle)];
      const clear = [0, 0.5, 1].every(t => {
        const px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t;
        const r = Math.hypot(px - k.x, pz - k.z);
        return r > k.wallR + 4 && r < k.outerR - 2 && dry(px, pz) && isClearOfTrade(k, px, pz, 2);
      });
      if (!clear) break;
      segments.push({ a, b, len, ward: 'slums' });
      a = b;
    }
    if (segments.length >= 2) clusters.push({ x, z, segments });
  };
  for (const { a, b } of roads) {
    const dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (const side of [-1, 1]) {
      const turn = dir + side * Math.PI / 2;
      const x = a[0] + 2.4 * Math.cos(turn), z = a[1] + 2.4 * Math.sin(turn);
      const rear = rearGate && Math.hypot(x - rearGate.x, z - rearGate.z) < 55;
      if (rear || masksAt(x + 10 * Math.cos(turn), z + 10 * Math.sin(turn)).river > 0.03)
        tryLane(x, z, turn);
    }
  }
  if (rearGate) for (let i = 0; i < 64; i++) {
    const angle = rearGate.a + (rnd() - 0.5) * 1.35, r = k.wallR + 10 + rnd() * 67;
    tryLane(k.x + r * Math.cos(angle), k.z + r * Math.sin(angle), angle + (rnd() - 0.5) * 2.6);
  }
  return clusters;
}

// Dựng danh sách instance (thuần dữ liệu) cho MỘT kinh đô để dễ kiểm thử và đóng gói vào ô 96×96
export function layoutCapital(k, ctx = {}) {
  const rnd = mulberry((k.region ?? 1) * 9187 + 1337);
  const instances = [];
  const chimneys = ctx.settlements?.chimneys;
  const streets = ctx.settlements?.streets;
  const siteIdx = ctx.settlements?.sites
    ? ctx.settlements.sites.findIndex((s) => Math.hypot(s.wx - k.x, s.wz - k.z) < 20)
    : -1;

  const dry = (x, z) => {
    const h = heightAt(x, z);
    return h >= 0.4 && (masksAt(x, z).river ?? 0) <= 0.15;
  };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  const push = (type, x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx, color = 0xffffff, ward = null, role) => {
    instances.push({ type, x, y, z, yaw, sx, sy, sz, color, ward, role });
  };
  const H = k.citadel?.half ?? 42;
  layoutPalace(k, push);

  // ---- 2. Tường kinh thành (k.wallR = 160, ~64 đoạn) & cổng thành
  const W = k.wallR ?? 160;
  const wallSegs = 64;
  const gates = k.gates ?? [];
  for (let i = 0; i < wallSegs; i++) {
    const a0 = (i / wallSegs) * TAU;
    const a1 = ((i + 1) / wallSegs) * TAU;
    const am = (a0 + a1) / 2;
    const x0 = k.x + Math.cos(a0) * W, z0 = k.z + Math.sin(a0) * W;
    const x1 = k.x + Math.cos(a1) * W, z1 = k.z + Math.sin(a1) * W;
    const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2;
    const isWater = (masksAt(xm, zm).river ?? 0) > 0.15 || heightAt(xm, zm) < 0.4;
    if (gates.some((g) => Math.abs(wrap(g.a - am)) < 0.055)) continue;
    if (isWater) {
      push('bridge', xm, Math.max(heightAt(xm, zm), 0.35), zm, yaw, len / 4.2, 1.2, 1.4, 0xffffff);
    } else {
      push('cityWall', xm, heightAt(xm, zm), zm, yaw, len + 0.3, 1, 1, 0xffffff);
    }
    if (i % 2 === 0 && !isWater) {
      const rel = Math.abs(((wrap(a0 - k.axis) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2) - Math.PI / 4);
      const isCorner = rel < 0.12;
      const ts = isCorner ? 1.35 : 0.95;
      const h0 = heightAt(x0, z0);
      push('cityTower', x0, h0, z0, yaw, ts, ts, ts, 0x3b4d5a);
      push('banner', x0, h0 + 8.3 * ts, z0, yaw, ts, ts, ts, k.color ?? 0xd83028);
    }
  }
  for (const g of gates) {
    if (!dry(g.x, g.z)) continue;
    const gy = heightAt(g.x, g.z);
    const yaw = -g.a + Math.PI / 2;
    const nx = Math.cos(g.a), nz = Math.sin(g.a);
    const tx = -nz, tz = nx;
    push('gatehouse', g.x, gy, g.z, yaw, 1.15, 1.15, 1.15, 0x3b4d5a);
    for (const side of [-1, 1]) {
      const px = g.x + tx * 4.8 * side, pz = g.z + tz * 4.8 * side;
      if (dry(px, pz)) {
        const py = heightAt(px, pz);
        push('cityTower', px, py, pz, yaw, 1.0, 1.0, 1.0, 0x3b4d5a);
        push('banner', px, py + 8.3, pz, yaw, 1.0, 1.0, 1.0, k.color ?? 0xd83028);
      }
    }
    const bx = g.x + nx * 10, bz = g.z + nz * 10;
    if (dry(bx, bz)) {
      for (const side of [-1, 1]) {
        const wx = bx + tx * 6 * side, wz = bz + tz * 6 * side;
        if (dry(wx, wz)) push('cityWall', wx, heightAt(wx, wz), wz, yaw + Math.PI / 2, 7.5, 0.75, 0.7, 0xffffff);
      }
      const tollX = bx + tx * 8.5, tollZ = bz + tz * 8.5;
      if (dry(tollX, tollZ) && isClearOfTrade(k, tollX, tollZ, 2)) {
        push('house', tollX, heightAt(tollX, tollZ), tollZ, yaw, 1.1, 1.0, 1.1, 0x6e747a);
      }
    }
  }

  // ---- 3. Hàng cây bóng mát dọc hai đại lộ chữ thập (lx = 0 và lz = 0)
  for (let d = -W + 8; d <= W - 8; d += 6) {
    if (Math.abs(d) < H + 7) continue;
    if (Math.abs(Math.round(d / 6)) % 2 !== 0) continue;
    for (const side of [-1, 1]) {
      for (const [lx, lz] of [[d, side * 3.95], [side * 3.95, d]]) {
        const [x, z] = toWorld(k, lx, lz);
        if (dry(x, z) && isClearOfTrade(k, x, z, 1.2) && !nearGate(k, x, z, 1))
          push('tree', x, heightAt(x, z), z, rnd() * TAU, 0.9, 1.0, 0.9, 0x458b45);
      }
    }
    if (streets && d + 12 <= W - 8) {
      const [p0x, p0z] = toWorld(k, d, 0);
      const [p1x, p1z] = toWorld(k, d + 12, 0);
      streets.push({ site: siteIdx, a: [p0x, p0z], b: [p1x, p1z], len: 12, ward: wardAt(k, (p0x + p1x) / 2, (p0z + p1z) / 2) ?? 'commons' });
    }
  }

  // ---- 4. Lưới ô phố trong tường thành (lx = 14i, lz = 17.5j) — lấp đầy mọi ô phố
  const maxI = Math.ceil(W / STREET_X);
  const maxJ = Math.ceil(W / STREET_Z);
  let templeBuilt = false;

  const placeInBlock = (type, lx, lz, yawLocal, sx, sy, sz, color, ward, role, pad = 1.4) => {
    const [hx, hz] = toWorld(k, lx, lz);
    if (!dry(hx, hz) || !isClearOfTrade(k, hx, hz, pad) || nearGate(k, hx, hz, 2.5)) return false;
    if (inGuardYard(k, lx, lz, 0.5)) return false;
    push(type, hx, heightAt(hx, hz), hz, -k.axis + yawLocal, sx, sy, sz, color, ward, role);
    return true;
  };

  for (let i = -maxI; i < maxI; i++) {
    const x0 = i * STREET_X + (i === 0 ? AVENUE_HALF : STREET_HALF) + 0.55;
    const x1 = (i + 1) * STREET_X - (i + 1 === 0 ? AVENUE_HALF : STREET_HALF) - 0.55;
    if (x1 - x0 < 3) continue;
    for (let j = -maxJ; j < maxJ; j++) {
      const z0 = j * STREET_Z + (j === 0 ? AVENUE_HALF : STREET_HALF) + 0.55;
      const z1 = (j + 1) * STREET_Z - (j + 1 === 0 ? AVENUE_HALF : STREET_HALF) - 0.55;
      if (z1 - z0 < 3) continue;

      const cxL = (x0 + x1) / 2, czL = (z0 + z1) / 2;
      const r = Math.hypot(cxL, czL);
      if (r < H + 6 || r > W - 5) continue;
      if (inGuardYard(k, cxL, czL, 1)) continue;

      const [wx, wz] = toWorld(k, cxL, czL);
      const ward = wardAt(k, wx, wz);
      if (!ward || ward === 'palace') continue;

      if (streets && (i + j) % 2 === 0) {
        const [sa0, sa1] = toWorld(k, i * STREET_X, j * STREET_Z);
        const [sb0, sb1] = toWorld(k, (i + 1) * STREET_X, j * STREET_Z);
        streets.push({ site: siteIdx, a: [sa0, sa1], b: [sb0, sb1], len: STREET_X, ward });
      }

      if (ward === 'nobles') {
        // Mỗi ô một dinh thự lớn có tường bao, chái phụ, cổng/giếng, cây vườn, ao nhỏ
        const col = pick(WARD_ROOFS.nobles);
        placeInBlock('mansion', cxL, czL - 1.5, rnd() < 0.5 ? 0 : Math.PI, 1.38, 1.25, 1.38, col, 'nobles', 'estate', 6.25);
        placeInBlock('house', x0 + 1.5, z1 - 2.0, Math.PI / 2, 1.2, 1.1, 1.2, col, 'nobles');
        placeInBlock('house', x1 - 1.5, z1 - 2.0, -Math.PI / 2, 1.2, 1.1, 1.2, col, 'nobles');
        placeInBlock('house', x0 + 1.5, z0 + 2.0, Math.PI / 2, 1.15, 1.05, 1.15, col, 'nobles');
        placeInBlock('house', x1 - 1.5, z0 + 2.0, -Math.PI / 2, 1.15, 1.05, 1.15, col, 'nobles');
        placeInBlock('house', x0 + 1.5, czL, Math.PI / 2, 1.1, 1.0, 1.1, col, 'nobles');
        placeInBlock('house', x1 - 1.5, czL, -Math.PI / 2, 1.1, 1.0, 1.1, col, 'nobles');
        placeInBlock('hall', cxL, z1 - 1.4, 0, 1.1, 1.0, 1.1, col, 'nobles');
        placeInBlock('slab', cxL, z1 - 3.6, 0, 2.8, 0.12, 2.0, 0x3b86a8, 'nobles');
        for (const [tx, tz] of [
          [x0 + 1.1, z0 + 1.1], [x1 - 1.1, z0 + 1.1], [x0 + 1.1, z1 - 1.1], [x1 - 1.1, z1 - 1.1],
          [cxL - 2.5, z1 - 1.5], [cxL + 2.5, z1 - 1.5], [cxL - 2.5, z0 + 1.3], [cxL + 2.5, z0 + 1.3],
        ]) {
          placeInBlock('tree', tx, tz, 0, 0.9, 1.0, 0.9, 0x3b8444, 'nobles');
        }
      } else if (ward === 'temple' && !templeBuilt && r < W - 16) {
        // Quần thể chùa lớn: tháp chùa, chính điện, tam quan, ao sen, cây
        templeBuilt = true;
        placeInBlock('pagoda', cxL, czL - 2.0, 0, 1.7, 1.7, 1.7, WARD_ROOFS.temple[0], 'temple');
        placeInBlock('hall', cxL, czL + 2.5, 0, 1.9, 1.7, 1.9, WARD_ROOFS.temple[0], 'temple');
        placeInBlock('gatehouse', cxL, z1 - 1.2, 0, 0.75, 0.75, 0.75, 0x80583b, 'temple');
        placeInBlock('slab', x0 + 2.2, czL, 0, 3.2, 0.12, 3.6, 0x3b86a8, 'temple');
        placeInBlock('tree', x1 - 1.8, z0 + 2.0, 0, 1.0, 1.1, 1.0, 0x3b8444, 'temple');
        placeInBlock('tree', x1 - 1.8, z1 - 2.0, 0, 1.0, 1.1, 1.0, 0x3b8444, 'temple');
      } else if (ward === 'temple') {
        // Tăng xá và nhà dân quanh chùa lấp đầy ô
        const col = pick(WARD_ROOFS.temple);
        for (const lx of [x0 + 1.3, cxL - 1.8, cxL + 1.8, x1 - 1.3]) {
          for (const lz of [z0 + 1.4, czL - 1.6, czL + 1.6, z1 - 1.4]) {
            placeInBlock('house', lx, lz, lz < czL ? 0 : Math.PI, 1.05, 1.0, 1.05, col, 'temple');
          }
        }
        placeInBlock('hall', cxL, z0 + 2.0, 0, 1.2, 1.1, 1.2, col, 'temple');
        placeInBlock('tree', x0 + 1.2, z0 + 1.2, 0, 0.85, 0.9, 0.85, 0x3f8a42, 'temple');
        placeInBlock('tree', x1 - 1.2, z1 - 1.2, 0, 0.85, 0.9, 0.85, 0x3f8a42, 'temple');
      } else if (ward === 'market') {
        // Mặt tiền nhà phố 2 tầng liên tục cả 4 cạnh ô, bên trong là kho/hội quán/sạp hàng
        const col = pick(WARD_ROOFS.market);
        for (let lx = x0 + 0.9; lx <= x1 - 0.9; lx += 2.12) {
          placeInBlock('shophouse', lx, z0 + 0.95, Math.PI, 0.94, 1.0, 0.94, col, 'market');
          placeInBlock('shophouse', lx, z1 - 0.95, 0, 0.94, 1.0, 0.94, col, 'market');
        }
        for (let lz = z0 + 2.6; lz <= z1 - 2.5; lz += 2.12) {
          placeInBlock('shophouse', x0 + 0.95, lz, -Math.PI / 2, 0.94, 1.0, 0.94, col, 'market');
          placeInBlock('shophouse', x1 - 0.95, lz, Math.PI / 2, 0.94, 1.0, 0.94, col, 'market');
        }
        // Nhà trọ và tửu quán mở hiên đèn giấy về sân chung phía trong phường.
        placeInBlock('shophouse', cxL, czL - 1.8, 0, 1.45, 1.12, 1.16, col, 'market',
          (i + j) % 2 === 0 ? 'inn' : 'tavern', 2.0);
        placeInBlock('house', cxL - 2.2, czL + 1.8, 0, 1.1, 1.0, 1.1, col, 'market');
        placeInBlock('house', cxL + 2.2, czL + 1.8, 0, 1.1, 1.0, 1.1, col, 'market');
        placeInBlock('stall', cxL - 1.4, czL + 3.4, 0, 1.0, 1.0, 1.0, 0xc84830, 'market');
        placeInBlock('stall', cxL + 1.4, czL + 3.4, 0, 1.0, 1.0, 1.0, 0xd88830, 'market');
      } else if (ward === 'artisans') {
        // Xưởng thợ + lò rèn + giàn phơi vải nhuộm + nhà thợ lấp kín ô
        const col = pick(WARD_ROOFS.artisans);
        for (let lx = x0 + 1.1; lx <= x1 - 1.1; lx += 2.0) {
          for (const lz of [z0 + 1.5, z1 - 1.5]) {
            if (placeInBlock('workshop', lx, lz, lz < czL ? 0 : Math.PI, 0.92, 0.95, 0.92, col, 'artisans')) {
              if (chimneys && rnd() < 0.35) {
                const [cxW, czW] = toWorld(k, lx, lz);
                chimneys.push({ x: cxW, y: heightAt(cxW, czW) + 1.85, z: czW, p: rnd() * 10 });
              }
            }
          }
        }
        for (let lx = x0 + 1.1; lx <= x1 - 1.1; lx += 1.95) {
          placeInBlock('house', lx, czL - 1.1, 0, 0.95, 0.9, 0.95, col, 'artisans');
          placeInBlock('house', lx, czL + 1.1, Math.PI, 0.95, 0.9, 0.95, col, 'artisans');
        }
        placeInBlock('stall', cxL - 2.0, czL, 0, 0.95, 0.95, 0.95, 0x9a5c32, 'artisans');
        placeInBlock('stall', cxL + 2.0, czL, 0, 0.95, 0.95, 0.95, 0x8a4e2a, 'artisans');
      } else {
        // Tám thửa đất quanh giếng chung. Gian chính ở cuối sân, chái chữ L/U quay cửa vào sân.
        const rows = 4, dz = (z1 - z0) / rows, dx = (x1 - x0) / 2;
        for (let col = 0; col < 2; col++) for (let row = 0; row < rows; row++) {
          const x = x0 + (col + 0.5) * dx, z = z0 + (row + 0.5) * dz;
          const face = row === 0 ? -1 : row === rows - 1 ? 1 : rnd() < 0.5 ? -1 : 1;
          const scale = 0.8 + rnd() * 0.4, roof = pick(WARD_ROOFS.commons);
          const kind = rnd(), corner = row === 0 || row === rows - 1;
          const type = corner && rnd() < 0.15 ? 'twoStorey' : 'house';
          const houseZ = z - face * (dz / 2 - 0.79);
          if (!placeInBlock('slab', x, z, 0, dx - 0.74, 0.08, dz - 0.34, 0xab9476, 'commons', 'yard', dx * 0.56)) continue;
          placeInBlock(type, x, houseZ, face > 0 ? 0 : Math.PI, scale, scale, scale, roof, 'commons', 'mainHouse');
          const wingX = dx / 2 - 0.93;
          const firstSide = rnd() < 0.5 ? -1 : 1;
          for (const side of [-1, 1]) {
            if (kind > 0.66 || (kind > 0.31 && side === firstSide)) {
              placeInBlock('house', x + side * wingX, z + face * 0.42,
                -side * Math.PI / 2, scale, scale, scale, roof, 'commons', 'sideHouse');
            } else {
              placeInBlock('slab', x + side * (dx / 2 - 0.41), z + face * 0.25,
                0, 0.12, 0.32, dz - 0.95, 0xb6a084, 'commons', 'yardWall');
            }
          }
        }
        placeInBlock('well', cxL, czL, 0, 1.15, 1.15, 1.15, 0xffffff, 'commons');
      }
    }
  }

  // ---- 5. Ngoại thành (160–290): dải nhà liên tục hai bên đường + ngõ nhánh gần tường + xóm nghèo dày đặc
  const rearGate = gates.reduce((b, g) => (Math.abs(wrap(g.a - (k.axis + Math.PI))) < Math.abs(wrap(b.a - (k.axis + Math.PI))) ? g : b), gates[0]);
  const roads = [];
  for (const poly of k.suburbs ?? []) {
    for (let i = 1; i < poly.length; i++) {
      const a = poly[i - 1], b = poly[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!len) continue;
      const segment = { a, b, len, site: siteIdx, ward: 'suburbs' };
      roads.push(segment);
      streets?.push(segment);
    }
  }

  const clusters = slumClusters(k, rearGate, roads, dry, rnd);
  const lanes = clusters.flatMap(c => c.segments), huts = [];
  const nearHut = (x, z) => huts.some(h => Math.abs(x - h.x) < 1.65 && Math.abs(z - h.z) < 1.65);
  for (const cluster of clusters) {
    if (instances.length >= 13200) break;
    const before = huts.length;
    for (const { a, b, len } of cluster.segments) {
      const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      for (const side of [-1, 1]) for (let run = 0.7 + rnd(); run < len; run += 1.8 + rnd() * 0.7) {
        const off = side * (1.55 + rnd() * 1.1);
        const x = a[0] + dx * run - dz * off, z = a[1] + dz * run + dx * off;
        if (!dry(x, z) || !isClearOfTrade(k, x, z, 1.6) || nearGate(k, x, z, 4) ||
            masksAt(x, z).road > 0.2 || roads.some(r => nearSegment(x, z, r, 1.8)) ||
            lanes.some(l => nearSegment(x, z, l, 1.45)) || nearHut(x, z)) continue;
        const size = 0.84 + rnd() * 0.28;
        push('thatchHut', x, heightAt(x, z), z, rnd() * TAU, size, size, size, pick(WARD_ROOFS.slums), 'slums');
        huts.push({ x, z });
      }
    }
    if (streets && huts.length > before)
      for (const segment of cluster.segments) streets.push({ ...segment, site: siteIdx });
  }

  const clearOfLanes = (x, z) => !nearHut(x, z) && !lanes.some(l => nearSegment(x, z, l, 1.4));
  for (const [idx, segment] of roads.entries()) {
    if (instances.length >= 13400) break;
    const { a: [ax, az], b: [bx, bz], len: segLen } = segment;
    const dir = Math.atan2(bz - az, bx - ax);
    const nx = -Math.sin(dir), nz = Math.cos(dir);
    const steps = Math.max(1, Math.round(segLen / 1.6));
    for (let s = 0; s < steps && instances.length < 13400; s++) {
      const t = s / steps;
      const px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
      const d = Math.hypot(px - k.x, pz - k.z);
      if (d < W + 4 || d > (k.outerR ?? 290)) continue;
      const density = 1 - (d - W) / ((k.outerR ?? 290) - W);
      if (rnd() > 0.55 + density * 0.45) continue;
      const rows = d < W + 85 ? 3 : d < W + 115 ? 2 : 1;
      for (const side of [-1, 1]) {
        for (let row = 0; row < rows; row++) {
          const off = 2.3 + row * 2.4 + (rnd() - 0.5) * 0.4;
          const hx = px + nx * off * side;
          const hz = pz + nz * off * side;
          if (!dry(hx, hz) || !isClearOfTrade(k, hx, hz, 1.6) || nearGate(k, hx, hz, 3.2)) continue;
          if (clearOfLanes(hx, hz))
            push('house', hx, heightAt(hx, hz), hz, -dir + (side > 0 ? Math.PI : 0), 0.95, 0.9, 0.95, pick(WARD_ROOFS.commons), 'suburbs');
        }
      }
      // Ngõ nhánh rẽ ngang gần tường thành
      if (d < W + 95 && idx % 2 === 0 && s === 0) {
        for (const side of [-1, 1]) {
          for (let kLane = 1; kLane <= 10; kLane++) {
            const lx = px + nx * (8 + kLane * 2.2) * side;
            const lz = pz + nz * (8 + kLane * 2.2) * side;
            if (!dry(lx, lz) || !isClearOfTrade(k, lx, lz, 1.6) || nearGate(k, lx, lz, 3.2) || !clearOfLanes(lx, lz)) continue;
            push('house', lx, heightAt(lx, lz), lz, -dir, 0.92, 0.88, 0.92, pick(WARD_ROOFS.commons), 'suburbs');
          }
        }
      }
    }
  }

  // ---- 6. Vành ruộng ven đô (290–400): thửa ruộng, vườn rau, lò gạch
  const R0 = (k.outerR ?? 290) + 8, R1 = (k.fieldR ?? 400) - 8;
  for (let i = 0; i < 650 && instances.length < 13800; i++) {
    const a = (i / 650) * TAU + (rnd() - 0.5) * 0.02;
    const r = R0 + rnd() * (R1 - R0);
    const fx = k.x + Math.cos(a) * r, fz = k.z + Math.sin(a) * r;
    if (!dry(fx, fz) || !isClearOfTrade(k, fx, fz, 5)) continue;
    if ((masksAt(fx, fz).road ?? 0) > 0.15) continue;
    const fy = heightAt(fx, fz);
    if (Math.abs(heightAt(fx + 3, fz) - fy) > 0.9 || Math.abs(heightAt(fx, fz + 3) - fy) > 0.9) continue;
    const cropCol = rnd() < 0.6 ? 0x6ab040 : 0xc8a438;
    push('farmPlot', fx, fy, fz, a, 1.15, 1.0, 1.15, cropCol, 'fields');
    if (i % 10 === 0) {
      push('house', fx + 3.8, fy, fz, a, 0.85, 0.85, 0.85, pick(WARD_ROOFS.slums), 'fields');
      if (chimneys && i % 20 === 0) chimneys.push({ x: fx + 3.8, y: fy + 1.2, z: fz, p: rnd() * 10 });
    }
  }

  return instances;
}

// Dựng toàn bộ kinh đô với một InstancedMesh cho mỗi loại mô hình (tối đa 22 lượt vẽ) và chia ô 96×96
export function createCapitals(realm = { kingdoms: [] }, ctx = {}) {
  const group = new THREE.Group();
  const places = [];
  const models = capitalModels();
  const mat = instancedMaterial({ fadeStart: 820, fadeEnd: 940 });
  const matSway = instancedMaterial({ fadeStart: 820, fadeEnd: 940, sway: 1 });

  const byType = Object.fromEntries(Object.keys(models).map((t) => [t, new Map()]));
  const totalByType = Object.fromEntries(Object.keys(models).map((t) => [t, 0]));
  const dummy = new THREE.Object3D();

  for (const k of realm.kingdoms ?? []) {
    places.push({
      name: capitalName(k),
      wx: k.x,
      wz: k.z,
      wy: Math.max(heightAt(k.x, k.z), 0),
      view: [60, 90, 0.4],
    });
    const list = layoutCapital(k, ctx);
    for (const it of list) {
      const tiles = byType[it.type];
      if (!tiles) continue;
      const tx = Math.floor(it.x / TILE), tz = Math.floor(it.z / TILE);
      const key = `${tx},${tz}`;
      let bucket = tiles.get(key);
      if (!bucket) {
        bucket = { tx, tz, cx: (tx + 0.5) * TILE, cz: (tz + 0.5) * TILE, items: [] };
        tiles.set(key, bucket);
      }
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.yaw, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      bucket.items.push({ m: dummy.matrix.clone(), c: new THREE.Color(it.color) });
      totalByType[it.type]++;
    }
  }

  const meshes = {};
  for (const [type, total] of Object.entries(totalByType)) {
    if (!total) continue;
    const mesh = new THREE.InstancedMesh(models[type], type === 'tree' ? matSway : mat, total);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    meshes[type] = { mesh, tiles: [...byType[type].values()] };
  }

  let lastCamX = Infinity, lastCamZ = Infinity;

  function update(camera) {
    const cx = camera?.position?.x ?? 0;
    const cz = camera?.position?.z ?? 0;
    if (Math.hypot(cx - lastCamX, cz - lastCamZ) < 24) return;
    lastCamX = cx;
    lastCamZ = cz;
    const maxR = HIDE_DIST + TILE * 0.75;

    for (const { mesh, tiles } of Object.values(meshes)) {
      let n = 0;
      for (const b of tiles) {
        if (Math.hypot(b.cx - cx, b.cz - cz) > maxR) continue;
        for (const it of b.items) {
          mesh.setMatrixAt(n, it.m);
          mesh.setColorAt(n, it.c);
          n++;
        }
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  update({ position: new THREE.Vector3(0, 0, 0) });

  return { group, places, update };
}
