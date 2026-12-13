// Chi tiết cận cảnh ven đường khi bay thấp:
// - Giữa đường (masksAt(x, z).road > 0.6): vết bánh xe sẫm chạy theo hướng đường, vũng nước đọng xanh nhạt phản chiếu, sỏi.
// - Mép đường (road 0.15–0.55, heightAt >= 0.5): cột chỉ đường gỗ 2 bảng mũi tên (tối đa 1 mỗi ô, ở chỗ đường rẽ),
//   ghế đá nghỉ chân, đèn đá sáng về đêm gần thị trấn (trong 45 đơn vị), miếu nhỏ ven đường có nến sáng (hiếm),
//   đoạn hàng rào gỗ ngắn song song hướng đường, cột mốc số, lá rừng rơi (forest > 0.4), bụi hoa dại, xe chở rơm bỏ lại (hiếm).
// main.js: const roadside = new Roadside(settlements, roadModels); scene.add(roadside.group); trong vòng lặp roadside.update(camera).
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';
import { part, merge } from './models.js';
import { inField } from './settlements.js';
import { CellScatter, relief, RING8, TAU } from './scatter.js';

export const CELL = 16;
export const SEA_LEVEL = 0.4;
export const VERGE_MIN_H = 0.5;
export const ROAD_CENTER_MIN = 0.6;
export const VERGE_ROAD_MIN = 0.15;
export const VERGE_ROAD_MAX = 0.55;
export const TOWN_LANTERN_DIST = 45;

export const CAPS = {
  ruts: 700,
  puddle: 320,
  pebbles: 900,
  signpost: 90,
  bench: 140,
  stoneLantern: 220,
  roadShrine: 48,
  fence: 260,
  milestone: 160,
  fallenLeaves: 800,
  wildflowers: 1100,
  haycart: 44,
};

const UP = new THREE.Vector3(0, 1, 0);

// Đoạn trụ/thanh nối từ điểm a tới điểm b.
function limb(a, b, rBase, rTip, color, sides = 5, opts = {}) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const axis = end.clone().sub(start);
  const g = new THREE.CylinderGeometry(rTip, rBase, axis.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, axis.normalize()));
  const mid = start.lerp(end, 0.5);
  return part(g, color, { x: mid.x, y: mid.y, z: mid.z, ...opts });
}

// Tấm bảng gỗ có đầu nhọn hình mũi tên hướng dọc +X trước khi xoay quanh cột.
function arrowBoard(len, h, thick, color, y, ry) {
  const bodyLen = len * 0.72, tipLen = len * 0.28;
  const shape = new THREE.Shape([
    new THREE.Vector2(0.04, -h * 0.5),
    new THREE.Vector2(0.04 + bodyLen, -h * 0.5),
    new THREE.Vector2(0.04 + bodyLen, -h * 0.66),
    new THREE.Vector2(0.04 + bodyLen + tipLen, 0),
    new THREE.Vector2(0.04 + bodyLen, h * 0.66),
    new THREE.Vector2(0.04 + bodyLen, h * 0.5),
    new THREE.Vector2(0.04, h * 0.5),
  ]);
  const board = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  board.translate(0, 0, -thick * 0.5);
  return [
    part(board, color, { y, ry, tint: 1 }),
    // vạch chữ sơn sáng trên cả hai mặt bảng chỉ đường
    part(new THREE.BoxGeometry(bodyLen * 0.58, h * 0.22, thick + 0.012), 0xf3e7cc, {
      x: Math.cos(-ry) * (0.04 + bodyLen * 0.46),
      y: y + 0.01,
      z: Math.sin(-ry) * (0.04 + bodyLen * 0.46),
      ry,
    }),
    part(new THREE.BoxGeometry(bodyLen * 0.34, h * 0.14, thick + 0.014), 0x422d1d, {
      x: Math.cos(-ry) * (0.04 + bodyLen * 0.42),
      y: y - 0.025,
      z: Math.sin(-ry) * (0.04 + bodyLen * 0.42),
      ry,
    }),
  ];
}

// Mái chóp cụt 4 cạnh hơi loe kiểu Á Đông low-poly.
function pagodaRoof(w, h, d, color, y, opts = {}) {
  const g = new THREE.CylinderGeometry(0.24, 0.72, h, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w, 1, d);
  return part(g, color, { y, ...opts });
}

export function roadsideModels() {
  // Quy ước hệ tọa độ mẫu:
  // - Vật chạy dọc đường (ruts, fence, haycart): chiều dài nằm dọc trục Z.
  // - Vật quay mặt ra đường (signpost, bench, stoneLantern, roadShrine, milestone): mặt trước hướng +Z.

  // 1. Vệt bánh xe: hai rãnh đất sẫm song song dọc trục Z cùng gờ đất hai bên
  const rutParts = [];
  for (const side of [-1, 1]) {
    const x = side * 0.33;
    for (let k = 0; k < 4; k++) {
      const z = -0.84 + k * 0.56;
      const jit = ((k + (side > 0 ? 1 : 0)) % 2 - 0.5) * 0.025;
      rutParts.push(
        part(new THREE.BoxGeometry(0.13, 0.018, 0.58), k % 2 ? 0x3e2f21 : 0x493828, {
          x: x + jit, y: 0.012, z, ry: jit * 0.8, tint: 1,
        }),
        part(new THREE.BoxGeometry(0.055, 0.024, 0.52), 0x69533d, {
          x: x + side * 0.095 + jit, y: 0.015, z, tint: 1,
        }),
      );
    }
  }
  const ruts = merge(rutParts);

  // 2. Vũng nước đọng nhỏ: đĩa phẳng xanh nhạt phản chiếu bầu trời + viền đất ẩm và vệt lấp lánh
  const puddle = merge([
    part(new THREE.CircleGeometry(0.56, 10).rotateX(-Math.PI / 2), 0x5c4b3a, { y: 0.01 }),
    part(new THREE.CircleGeometry(0.36, 9).rotateX(-Math.PI / 2), 0x5c4b3a, { x: 0.28, y: 0.01, z: 0.14 }),
    part(new THREE.CircleGeometry(0.49, 10).rotateX(-Math.PI / 2), 0x8ecce8, { y: 0.017, tint: 1 }),
    part(new THREE.CircleGeometry(0.31, 9).rotateX(-Math.PI / 2), 0x9ed8f2, { x: 0.27, y: 0.018, z: 0.13, tint: 1 }),
    // vệt sáng phản chiếu chéo kiểu anime
    part(new THREE.CircleGeometry(0.17, 8).scale(1.65, 0.52, 1).rotateX(-Math.PI / 2), 0xdff6ff, {
      x: -0.1, y: 0.022, z: -0.06, ry: 0.55,
    }),
    part(new THREE.CircleGeometry(0.085, 7).scale(1.5, 0.48, 1).rotateX(-Math.PI / 2), 0xf5fdff, {
      x: 0.22, y: 0.023, z: 0.11, ry: 0.55,
    }),
  ]);

  // 3. Sỏi giữa đường: cụm sỏi dẹt to nhỏ tự nhiên
  const pebbleSpecs = [
    [0, 0, 0.095, 0x8f887d, 0.2],
    [0.21, 0.09, 0.075, 0xa39b8f, 1.1],
    [-0.18, 0.14, 0.082, 0x7b756b, 2.3],
    [0.08, -0.2, 0.065, 0x999184, 3.4],
    [-0.22, -0.12, 0.058, 0x878075, 4.2],
    [0.28, -0.08, 0.05, 0xaba396, 5.1],
  ];
  const pebbles = merge(
    pebbleSpecs.map(([x, z, r, c, ry]) =>
      part(new THREE.DodecahedronGeometry(r, 0).scale(1.15, 0.48, 0.92), c, { x, y: r * 0.24, z, ry, tint: 1 }),
    ),
  );

  // 4. Cột chỉ đường gỗ có 2 tấm bảng mũi tên (swap rSignpost)
  const signpost = merge([
    part(new THREE.DodecahedronGeometry(0.2, 0).scale(1.2, 0.55, 1.1), 0x858076, { y: 0.06 }),
    part(new THREE.IcosahedronGeometry(0.13, 0).scale(1.1, 0.42, 1), 0x567d39, { x: 0.14, y: 0.05, z: 0.1 }),
    part(new THREE.CylinderGeometry(0.058, 0.082, 1.56, 6), 0x5c3f28, { y: 0.76 }),
    part(new THREE.ConeGeometry(0.088, 0.16, 6), 0x452e1c, { y: 1.62 }),
    part(new THREE.CylinderGeometry(0.072, 0.072, 0.05, 6), 0x3b2a1e, { y: 1.3 }),
    part(new THREE.CylinderGeometry(0.074, 0.074, 0.05, 6), 0x3b2a1e, { y: 1.05 }),
    ...arrowBoard(0.68, 0.17, 0.036, 0xa27649, 1.3, 0.18),
    ...arrowBoard(0.62, 0.16, 0.036, 0x8f653c, 1.05, -1.18),
  ]);

  // 5. Ghế đá nghỉ chân (swap rBench): chân đá chạm khắc bám rêu, mặt phiến đá dày và tựa thấp
  const bench = merge([
    part(new THREE.BoxGeometry(0.24, 0.09, 0.48), 0x7c7970, { x: -0.44, y: 0.045 }),
    part(new THREE.BoxGeometry(0.24, 0.09, 0.48), 0x7c7970, { x: 0.44, y: 0.045 }),
    part(new THREE.BoxGeometry(0.18, 0.3, 0.36), 0x8c887e, { x: -0.44, y: 0.24, tint: 1 }),
    part(new THREE.BoxGeometry(0.18, 0.3, 0.36), 0x8c887e, { x: 0.44, y: 0.24, tint: 1 }),
    part(new THREE.BoxGeometry(1.3, 0.095, 0.46), 0xa8a396, { y: 0.43, tint: 1 }),
    part(new THREE.BoxGeometry(1.22, 0.03, 0.38), 0xb8b3a6, { y: 0.485, tint: 1 }),
    // gờ tựa thấp phía sau (-Z) và tay gác hai đầu
    part(new THREE.BoxGeometry(1.14, 0.12, 0.075), 0x949085, { y: 0.56, z: -0.18, tint: 1 }),
    part(new THREE.BoxGeometry(0.09, 0.11, 0.42), 0x949085, { x: -0.58, y: 0.53 }),
    part(new THREE.BoxGeometry(0.09, 0.11, 0.42), 0x949085, { x: 0.58, y: 0.53 }),
    part(new THREE.IcosahedronGeometry(0.13, 0).scale(1.15, 0.4, 0.9), 0x557e38, { x: -0.48, y: 0.06, z: 0.2 }),
    part(new THREE.IcosahedronGeometry(0.11, 0).scale(1, 0.38, 1.1), 0x628c40, { x: 0.47, y: 0.05, z: -0.18 }),
  ]);

  // 6. Đèn đá gần thị trấn có lồng sáng về đêm (swap rStoneLantern)
  const lanternParts = [
    part(new THREE.CylinderGeometry(0.24, 0.34, 0.16, 6), 0x848178, { y: 0.08, tint: 1 }),
    part(new THREE.CylinderGeometry(0.13, 0.17, 0.68, 6), 0x969288, { y: 0.5, tint: 1 }),
    part(new THREE.CylinderGeometry(0.28, 0.18, 0.12, 6), 0x8b877d, { y: 0.9, tint: 1 }),
    // buồng sáng phát glow ấm về đêm
    part(new THREE.BoxGeometry(0.26, 0.27, 0.26), 0xffe29c, { y: 1.09, glow: 1 }),
    part(new THREE.SphereGeometry(0.065, 6, 5), 0xffb84d, { y: 1.07, glow: 1 }),
    part(new THREE.CylinderGeometry(0.08, 0.46, 0.24, 6), 0x76746c, { y: 1.34, tint: 1 }),
    part(new THREE.SphereGeometry(0.075, 6, 5).scale(0.9, 1.25, 0.9), 0x8e8a80, { y: 1.5 }),
    part(new THREE.IcosahedronGeometry(0.12, 0).scale(1.1, 0.38, 1), 0x537b36, { x: 0.2, y: 0.05, z: 0.15 }),
  ];
  for (const sx of [-0.135, 0.135]) {
    for (const sz of [-0.135, 0.135]) {
      lanternParts.push(part(new THREE.BoxGeometry(0.042, 0.29, 0.042), 0x5c5a53, { x: sx, y: 1.09, z: sz }));
    }
  }
  const stoneLantern = merge(lanternParts);

  // 7. Miếu nhỏ ven đường có nến glow (hiếm, swap rRoadShrine)
  const roadShrine = merge([
    // bệ đá bậc cấp phủ rêu
    part(new THREE.BoxGeometry(1.04, 0.2, 0.86), 0x89857b, { y: 0.1 }),
    part(new THREE.BoxGeometry(0.62, 0.1, 0.22), 0x979287, { y: 0.05, z: 0.49 }),
    part(new THREE.IcosahedronGeometry(0.16, 0).scale(1.2, 0.38, 0.9), 0x547c38, { x: -0.44, y: 0.1, z: 0.34 }),
    // khung gỗ và hậu cung
    part(new THREE.BoxGeometry(0.76, 0.64, 0.56), 0xc5ae8c, { y: 0.52, z: -0.05 }),
    part(new THREE.BoxGeometry(0.52, 0.48, 0.16), 0x332217, { y: 0.48, z: 0.17 }),
    part(new THREE.BoxGeometry(0.07, 0.66, 0.07), 0x6b3b26, { x: -0.34, y: 0.53, z: 0.24 }),
    part(new THREE.BoxGeometry(0.07, 0.66, 0.07), 0x6b3b26, { x: 0.34, y: 0.53, z: 0.24 }),
    // tượng đá nhỏ đeo yếm đỏ + cây nến có ngọn lửa glow
    part(new THREE.CylinderGeometry(0.065, 0.08, 0.2, 6), 0x9f9b90, { x: -0.06, y: 0.34, z: 0.16 }),
    part(new THREE.SphereGeometry(0.062, 6, 5), 0xa9a59a, { x: -0.06, y: 0.48, z: 0.16 }),
    part(new THREE.BoxGeometry(0.11, 0.07, 0.09), 0xc93b2f, { x: -0.06, y: 0.41, z: 0.18 }),
    part(new THREE.CylinderGeometry(0.024, 0.028, 0.13, 6), 0xf6eedc, { x: 0.13, y: 0.29, z: 0.22 }),
    part(new THREE.ConeGeometry(0.036, 0.1, 6), 0xffbc42, { x: 0.13, y: 0.4, z: 0.22, glow: 1 }),
    part(new THREE.SphereGeometry(0.028, 5, 4), 0xfff0a8, { x: 0.13, y: 0.38, z: 0.22, glow: 1 }),
    // mái ngói cong và đòn nóc
    pagodaRoof(1.24, 0.36, 1.02, 0x944835, 1.0, { tint: 1 }),
    part(new THREE.BoxGeometry(0.56, 0.07, 0.09), 0x4d3222, { y: 1.19, z: -0.04 }),
  ]);

  // 8. Đoạn hàng rào gỗ ngắn song song hướng đường (dài theo trục Z, swap rFence)
  const fenceParts = [
    part(new THREE.BoxGeometry(0.045, 0.065, 2.08), 0x86613e, { x: 0.03, y: 0.47, tint: 1 }),
    part(new THREE.BoxGeometry(0.045, 0.065, 2.08), 0x7c5837, { x: 0.03, y: 0.24, tint: 1 }),
  ];
  const postSpecs = [
    [-0.88, 0.65, 0.02],
    [0, 0.62, -0.025],
    [0.88, 0.67, 0.015],
  ];
  for (const [z, h, lean] of postSpecs) {
    fenceParts.push(
      part(new THREE.CylinderGeometry(0.046, 0.058, h, 6), 0x5c3f28, { y: h * 0.5 - 0.02, z, rx: lean }),
      part(new THREE.ConeGeometry(0.052, 0.07, 6), 0x704e32, { y: h + 0.01, z }),
      // nút dây buộc thanh ngang
      part(new THREE.BoxGeometry(0.095, 0.075, 0.075), 0xb8935c, { x: 0.015, y: 0.47, z }),
      part(new THREE.BoxGeometry(0.095, 0.075, 0.075), 0xb8935c, { x: 0.015, y: 0.24, z }),
    );
  }
  const fence = merge(fenceParts);

  // 9. Cột mốc số: trụ đá đầu vòm sơn đỏ, bảng khắc vạch số rõ ở mặt +Z
  const milestone = merge([
    part(new THREE.BoxGeometry(0.42, 0.12, 0.34), 0x837f76, { y: 0.06 }),
    part(new THREE.BoxGeometry(0.3, 0.64, 0.21), 0xcbc4b5, { y: 0.44, tint: 1 }),
    part(new THREE.CylinderGeometry(0.15, 0.15, 0.21, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0xc83f31, {
      y: 0.76,
    }),
    part(new THREE.BoxGeometry(0.31, 0.07, 0.22), 0xc83f31, { y: 0.73 }),
    // mặt bảng trắng ngà + chữ số khắc sẫm phía +Z
    part(new THREE.BoxGeometry(0.21, 0.34, 0.02), 0xf6f0e2, { y: 0.48, z: 0.11 }),
    part(new THREE.BoxGeometry(0.032, 0.19, 0.025), 0x35322d, { x: -0.042, y: 0.48, z: 0.116 }),
    part(new THREE.BoxGeometry(0.032, 0.19, 0.025), 0x35322d, { x: 0.042, y: 0.48, z: 0.116 }),
    part(new THREE.BoxGeometry(0.12, 0.03, 0.025), 0x35322d, { y: 0.56, z: 0.116 }),
  ]);

  // 10. Lá rừng rơi (forest > 0.4): thảm lá thu/rừng đa sắc rải sát đất
  const leafPalette = [0xd4682c, 0xe3a438, 0xb04327, 0x917e36, 0xc98232];
  const leafParts = [];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.399, r = 0.08 + Math.sqrt(i / 13) * 0.52;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const L = 0.11 + (i % 3) * 0.03, W = L * 0.58;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      -L, 0, 0, 0, 0.012, -W, L, 0.006, 0,
      -L, 0, 0, L, 0.006, 0, 0, 0.012, W,
    ], 3));
    leafParts.push(part(g, leafPalette[i % leafPalette.length], {
      x, y: 0.014 + (i % 4) * 0.004, z, ry: a * 1.7, rx: ((i % 3) - 1) * 0.08, tint: 1,
    }));
  }
  const fallenLeaves = merge(leafParts);

  // 11. Bụi hoa dại ven đường: cụm lá cỏ xanh mướt và chùm hoa sao nhiều màu đung đưa theo gió
  const flowerParts = [
    part(new THREE.IcosahedronGeometry(0.24, 0).scale(1.25, 0.48, 1.2), 0x4b8032, { y: 0.08 }),
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9 + 0.2, d = 0.08 + (i % 3) * 0.065, h = 0.26 + (i % 3) * 0.07;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const blade = new THREE.BufferGeometry();
    blade.setAttribute('position', new THREE.Float32BufferAttribute([
      -0.026, -0.02, 0, 0.026, -0.02, 0, 0, h, 0.07,
    ], 3));
    flowerParts.push(part(blade, i % 2 ? 0x5c943c : 0x497b2f, { x, z, ry: a }));
  }
  const bloomColors = [0xffd449, 0xfff2f6, 0xcab8ff, 0xff9eb8, 0xfff7d6];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.25, d = i === 0 ? 0.02 : 0.11 + (i % 3) * 0.075;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, y = 0.24 + (i % 3) * 0.055;
    const petalColor = bloomColors[i % bloomColors.length];
    for (let p = 0; p < 5; p++) {
      const pa = a + (p * TAU) / 5;
      flowerParts.push(
        part(new THREE.OctahedronGeometry(0.042, 0).scale(1.3, 0.42, 0.78), petalColor, {
          x: x + Math.cos(pa) * 0.042, y, z: z + Math.sin(pa) * 0.042, ry: -pa, tint: 1,
        }),
      );
    }
    flowerParts.push(part(new THREE.SphereGeometry(0.026, 5, 4), 0xf49b24, { x, y: y + 0.014, z }));
  }
  const wildflowers = merge(flowerParts);
  wildflowers.userData.sway = true;

  // 12. Xe chở rơm bỏ lại (hiếm, dọc trục Z, swap rHaycart): xe gỗ hai bánh chúi càng, đầy ụ rơm vàng
  const tilt = 0.13; // càng xe phía +Z hạ chạm đất
  const cartParts = [
    // trục bánh và sàn xe gỗ
    part(new THREE.BoxGeometry(1.06, 0.07, 0.08), 0x3e2b1d, { y: 0.31, z: -0.14 }),
    part(new THREE.BoxGeometry(0.84, 0.08, 1.24), 0x7b5838, { y: 0.36, z: -0.06, rx: tilt }),
    // đống rơm chất cao trên thùng xe và vương dưới bánh
    part(new THREE.IcosahedronGeometry(0.46, 0).scale(0.95, 0.68, 1.25), 0xd8b052, {
      y: 0.62, z: -0.1, rx: tilt, tint: 1,
    }),
    part(new THREE.IcosahedronGeometry(0.34, 0).scale(0.88, 0.6, 0.95), 0xe6c368, {
      x: 0.05, y: 0.82, z: -0.16, tint: 1,
    }),
    part(new THREE.ConeGeometry(0.22, 0.24, 6).scale(1.2, 0.55, 1), 0xcba145, {
      x: 0.52, y: 0.09, z: -0.35, tint: 1,
    }),
  ];
  for (const side of [-1, 1]) {
    const wx = side * 0.5;
    cartParts.push(
      // thành sọt gỗ và hai càng kéo chúi xuống đất
      part(new THREE.BoxGeometry(0.05, 0.24, 1.22), 0x8f6842, { x: side * 0.4, y: 0.49, z: -0.06, rx: tilt }),
      limb([side * 0.28, 0.29, 0.52], [side * 0.24, 0.06, 1.38], 0.036, 0.028, 0x65462c),
      // vành bánh xe gỗ và nan hoa
      part(new THREE.TorusGeometry(0.3, 0.04, 5, 12).rotateY(Math.PI / 2), 0x4b3422, { x: wx, y: 0.32, z: -0.14 }),
      part(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 6).rotateZ(Math.PI / 2), 0x3b281a, { x: wx, y: 0.32, z: -0.14 }),
    );
    for (let s = 0; s < 4; s++) {
      const g = new THREE.BoxGeometry(0.032, 0.56, 0.036);
      g.rotateX((s * Math.PI) / 4);
      cartParts.push(part(g, 0x6e4d31, { x: wx, y: 0.32, z: -0.14 }));
    }
  }
  const haycart = merge(cartParts);

  return {
    ruts, puddle, pebbles,
    signpost, bench, stoneLantern, roadShrine, fence, milestone, fallenLeaves, wildflowers, haycart,
  };
}

const STONE_TINTS = [0xffffff, 0xeee9df, 0xdcd5c8, 0xf5f1e8];
const WOOD_TINTS = [0xffffff, 0xefe2cf, 0xdecbb4];
const FLOWER_TINTS = [0xffffff, 0xfff3e6, 0xf5eeff, 0xffedf4];
const LEAF_TINTS = [0xffffff, 0xffe8cc, 0xf5d6b8];

// Gradient mặt nạ road tại (x, z), kết hợp hai bán kính để bắt chuẩn cả lề đường hẹp lẫn đường rộng.
export function roadGradient(x, z, land = { masksAt }) {
  let gx = 0, gz = 0;
  for (const [dx, dz] of RING8) {
    const w1 = land.masksAt(x + dx * 1.1, z + dz * 1.1).road ?? 0;
    const w2 = land.masksAt(x + dx * 2.2, z + dz * 2.2).road ?? 0;
    const w = w1 + w2 * 0.7;
    gx += dx * w;
    gz += dz * w;
  }
  return [gx, gz];
}

// Tính hướng đường (roadYaw), hướng từ lề nhìn vào tim đường (inwardYaw) và độ rẽ/khúc cua (isTurn)
// từ tensor cấu trúc của gradient mặt nạ road (vẫn chính xác ngay cả ở tim đường nơi gradient bậc nhất triệt tiêu).
export function roadInfo(x, z, land = { masksAt }) {
  const [gx0, gz0] = roadGradient(x, z, land);
  let jxx = gx0 * gx0 * 2, jzz = gz0 * gz0 * 2, jxz = gx0 * gz0 * 2;
  for (const [dx, dz] of RING8) {
    const [gx, gz] = roadGradient(x + dx * 2.0, z + dz * 2.0, land);
    jxx += gx * gx;
    jzz += gz * gz;
    jxz += gx * gz;
  }
  const tr = jxx + jzz;
  const roadYaw = tr > 1e-6 ? 0.5 * Math.atan2(-2 * jxz, jxx - jzz) : 0;
  const inwardYaw = Math.hypot(gx0, gz0) > 1e-3 ? Math.atan2(gx0, gz0) : roadYaw + Math.PI / 2;

  // Dò độ đổi hướng của gradient trong vùng lân cận bán kính 4.8 để phát hiện khúc cua / ngã rẽ
  let txx = 0, tzz = 0, txz = 0;
  for (const [dx, dz] of RING8) {
    const [gx, gz] = roadGradient(x + dx * 4.8, z + dz * 4.8, land);
    txx += gx * gx;
    tzz += gz * gz;
    txz += gx * gz;
  }
  const tTr = txx + tzz;
  const tDet = Math.hypot(txx - tzz, 2 * txz);
  const lam1 = (tTr + tDet) * 0.5;
  const lam2 = Math.max(0, (tTr - tDet) * 0.5);
  const turnRatio = lam1 > 1e-5 ? lam2 / lam1 : 0;

  return { roadYaw, inwardYaw, turnRatio, isTurn: turnRatio > 0.045 };
}

export function planRoadCell(cx, cz, ctx = {}, land = { heightAt, masksAt }) {
  const { clearings = [], towns = [] } = ctx ?? {};
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x517cc1);
  const items = [];

  // Dò nhanh lưới 6×6 trên ô để bỏ qua sớm các ô hoàn toàn không có đường
  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  let hasRoad = false;
  for (let py = -0.45; py <= 0.46 && !hasRoad; py += 0.18) {
    for (let px = -0.45; px <= 0.46; px += 0.18) {
      if ((land.masksAt(mx + px * CELL, mz + py * CELL).road ?? 0) >= 0.05) {
        hasRoad = true;
        break;
      }
    }
  }
  if (!hasRoad) return items;

  const isBlocked = (x, z, r) =>
    clearings.some((c) => ((c.r ?? 0) > 0 && Math.hypot(c.x - x, c.z - z) < c.r + r) || inField(c, x, z, r));

  const nearTown = (x, z) =>
    towns.some((s) => {
      const tx = s.wx ?? s.x, tz = s.wz ?? s.z;
      return Math.hypot(tx - x, tz - z) <= TOWN_LANTERN_DIST;
    });

  const placed = [];
  const free = (x, z, r) => placed.every((p) => Math.hypot(p.x - x, p.z - z) >= p.r + r);

  const canPlace = (x, z, r, minH, maxSlope, maxPerimRoad = Infinity) => {
    const h = land.heightAt(x, z);
    if (h < minH || isBlocked(x, z, r) || !free(x, z, r)) return null;
    const rel = relief(x, z, Math.max(r, 0.35), land);
    if (rel.lo < SEA_LEVEL || rel.d > maxSlope) return null;
    if (r >= 0.35) {
      for (let k = 0; k < 8; k += 2) {
        const px = x + RING8[k][0] * r, pz = z + RING8[k][1] * r;
        if (isBlocked(px, pz, 0) || (land.masksAt(px, pz).road ?? 0) > maxPerimRoad) return null;
      }
    }
    return h;
  };

  const emit = (type, x, z, y, r, extra = {}) => {
    placed.push({ x, z, r });
    items.push({
      type,
      x,
      y,
      z,
      yaw: rnd() * TAU,
      s: 0.88 + rnd() * 0.26,
      tint: 0.9 + rnd() * 0.2,
      ...extra,
    });
  };

  // Lấy mẫu xác định trên lưới 9×9 để phân loại các điểm giữa đường và mép đường
  const N = 9, step = CELL / N;
  const centerSpots = [];
  const vergeSpots = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = cx * CELL + (i + rnd()) * step;
      const z = cz * CELL + (j + rnd()) * step;
      const h = land.heightAt(x, z);
      if (h < SEA_LEVEL) continue;
      const m = land.masksAt(x, z);
      const road = m.road ?? 0;
      if (road < VERGE_ROAD_MIN || (m.river ?? 0) > 0.38) continue;
      if (road > ROAD_CENTER_MIN) {
        centerSpots.push({ x, z, h, m, roll: rnd() });
      } else if (road <= VERGE_ROAD_MAX && h >= VERGE_MIN_H) {
        vergeSpots.push({ x, z, h, m, roll: rnd() });
      }
    }
  }

  // 1. Cột chỉ đường ở chỗ đường rẽ (tối đa 1 mỗi ô)
  let signpostCount = 0;
  if (vergeSpots.length > 0 && rnd() < 0.78) {
    let bestSpot = null, bestTurn = 0;
    for (const sp of vergeSpots) {
      const info = roadInfo(sp.x, sp.z, land);
      sp.info = info;
      if (info.isTurn && info.turnRatio > bestTurn) {
        bestTurn = info.turnRatio;
        bestSpot = sp;
      }
    }
    if (bestSpot && signpostCount < 1) {
      const y = canPlace(bestSpot.x, bestSpot.z, 0.48, VERGE_MIN_H, 0.75, 0.76);
      if (y !== null) {
        emit('signpost', bestSpot.x, bestSpot.z, y - 0.02, 0.42, {
          yaw: bestSpot.info.inwardYaw + (rnd() - 0.5) * 0.25,
          color: WOOD_TINTS[Math.floor(rnd() * WOOD_TINTS.length)],
          s: 0.92 + rnd() * 0.22,
        });
        signpostCount++;
        bestSpot.used = true;
      }
    }
  }

  // 2. Vật kiến trúc / đồ vật lớn ở mép đường (miếu hiếm, xe rơm hiếm, đèn đá gần thị trấn, ghế đá, hàng rào, cột mốc)
  const rareRoll = rnd();
  let rarePlaced = false;
  let lanterns = 0, benches = 0, fences = 0, milestones = 0;

  for (const sp of vergeSpots) {
    if (sp.used) continue;
    const info = sp.info ?? (sp.info = roadInfo(sp.x, sp.z, land));

    // Điểm nhấn hiếm (miếu nhỏ ven đường hoặc xe chở rơm bỏ lại): tối đa 1 mỗi ô, xác suất thấp
    if (!rarePlaced && rareRoll < 0.09) {
      const kind = rareRoll < 0.045 ? 'roadShrine' : 'haycart';
      const r = kind === 'haycart' ? 0.82 : 0.62;
      const y = canPlace(sp.x, sp.z, r, VERGE_MIN_H, 0.55, 0.78);
      if (y !== null) {
        emit(kind, sp.x, sp.z, y - 0.02, r + 0.35, {
          yaw: kind === 'roadShrine'
            ? info.inwardYaw + (rnd() - 0.5) * 0.16
            : info.roadYaw + (rnd() < 0.5 ? 0 : Math.PI) + (rnd() - 0.5) * 0.34,
          color: kind === 'roadShrine'
            ? STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)]
            : WOOD_TINTS[Math.floor(rnd() * WOOD_TINTS.length)],
          s: 0.92 + rnd() * 0.18,
        });
        rarePlaced = true;
        sp.used = true;
        continue;
      }
    }

    // Đèn đá chỉ đặt gần thị trấn (ctx.towns trong 45 đơn vị)
    if (lanterns < 2 && sp.roll < 0.24 && nearTown(sp.x, sp.z)) {
      const y = canPlace(sp.x, sp.z, 0.42, VERGE_MIN_H, 0.65, 0.74);
      if (y !== null) {
        emit('stoneLantern', sp.x, sp.z, y - 0.02, 0.9, {
          yaw: info.inwardYaw,
          color: STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)],
          s: 0.9 + rnd() * 0.2,
        });
        lanterns++;
        sp.used = true;
        continue;
      }
    }

    if (fences < 2 && sp.roll >= 0.24 && sp.roll < 0.34) {
      const y = canPlace(sp.x, sp.z, 0.72, VERGE_MIN_H, 0.65, 0.78);
      if (y !== null) {
        emit('fence', sp.x, sp.z, y - 0.02, 1.15, {
          yaw: info.roadYaw,
          color: WOOD_TINTS[Math.floor(rnd() * WOOD_TINTS.length)],
          s: 0.9 + rnd() * 0.22,
        });
        fences++;
        sp.used = true;
        continue;
      }
    }

    if (benches < 1 && sp.roll >= 0.34 && sp.roll < 0.40) {
      const y = canPlace(sp.x, sp.z, 0.58, VERGE_MIN_H, 0.5, 0.76);
      if (y !== null) {
        emit('bench', sp.x, sp.z, y - 0.02, 0.95, {
          yaw: info.inwardYaw,
          color: STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)],
          s: 0.9 + rnd() * 0.18,
        });
        benches++;
        sp.used = true;
        continue;
      }
    }

    if (milestones < 1 && sp.roll >= 0.40 && sp.roll < 0.47) {
      const y = canPlace(sp.x, sp.z, 0.34, VERGE_MIN_H, 0.7, 0.74);
      if (y !== null) {
        emit('milestone', sp.x, sp.z, y - 0.02, 0.75, {
          yaw: info.inwardYaw + (rnd() - 0.5) * 0.12,
          color: STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)],
          s: 0.88 + rnd() * 0.2,
        });
        milestones++;
        sp.used = true;
      }
    }
  }

  // 3. Thảm lá rừng rơi (forest > 0.4) và bụi hoa dại dọc mép đường
  for (const sp of vergeSpots) {
    if (sp.used) continue;
    const forest = sp.m.forest ?? 0, desert = sp.m.desert ?? 0, cold = sp.m.cold ?? 0;
    const subRoll = rnd();
    if (forest > 0.4 && subRoll < 0.38) {
      const y = canPlace(sp.x, sp.z, 0.45, VERGE_MIN_H, 0.95);
      if (y !== null) {
        emit('fallenLeaves', sp.x, sp.z, y - 0.005, 0.55, {
          color: LEAF_TINTS[Math.floor(rnd() * LEAF_TINTS.length)],
          s: 0.82 + rnd() * 0.45,
        });
      }
    } else if (desert < 0.45 && cold < 0.65 && subRoll >= 0.38 && subRoll < 0.72) {
      const y = canPlace(sp.x, sp.z, 0.34, VERGE_MIN_H, 0.95);
      if (y !== null) {
        emit('wildflowers', sp.x, sp.z, y - 0.02, 0.48, {
          color: FLOWER_TINTS[Math.floor(rnd() * FLOWER_TINTS.length)],
          s: 0.78 + rnd() * 0.48,
        });
      }
    }
  }

  // 4. Giữa đường (road > 0.6): vết bánh xe theo hướng đường, vũng nước đọng nhỏ phản chiếu, sỏi
  let puddles = 0;
  for (const sp of centerSpots) {
    const desert = sp.m.desert ?? 0, cold = sp.m.cold ?? 0;
    if (sp.roll < 0.30) {
      const y = canPlace(sp.x, sp.z, 0.55, SEA_LEVEL, 0.65);
      if (y !== null) {
        const info = roadInfo(sp.x, sp.z, land);
        emit('ruts', sp.x, sp.z, y + 0.004, 0.85, {
          yaw: info.roadYaw,
          s: 0.9 + rnd() * 0.25,
          sy: 1,
        });
      }
    } else if (puddles < 2 && sp.roll < 0.42 && desert < 0.45 && cold < 0.7) {
      const y = canPlace(sp.x, sp.z, 0.52, SEA_LEVEL, 0.32);
      if (y !== null) {
        emit('puddle', sp.x, sp.z, y + 0.006, 0.75, {
          s: 0.75 + rnd() * 0.45,
          sy: 1,
        });
        puddles++;
      }
    } else if (sp.roll >= 0.42 && sp.roll < 0.72) {
      const y = canPlace(sp.x, sp.z, 0.28, SEA_LEVEL, 0.85);
      if (y !== null) {
        emit('pebbles', sp.x, sp.z, y - 0.004, 0.42, {
          color: STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)],
          s: 0.75 + rnd() * 0.5,
        });
      }
    }
  }

  return items;
}

export class Roadside extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({
      name: 'Roadside',
      geos: roadsideModels(),
      blend,
      swap: {
        signpost: 'rSignpost',
        bench: 'rBench',
        stoneLantern: 'rStoneLantern',
        roadShrine: 'rRoadShrine',
        fence: 'rFence',
        haycart: 'rHaycart',
      },
      caps: CAPS,
      cell: CELL,
      range: 84,
      fade: 58,
      sway: 1.35,
    });
    this.ctx = {
      clearings: settlements.clearings ?? [],
      towns: settlements.sites ?? settlements.towns ?? [],
    };
  }

  plan(cx, cz) {
    return planRoadCell(cx, cz, this.ctx);
  }
}
