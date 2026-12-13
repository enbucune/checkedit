// Chi tiết cận cảnh cho hai vùng còn thưa khi bay thấp:
// 1. Đầm lầy / đất trũng ẩm ướt (rừng rậm, độ cao 0.45–3, gần mặt nước hoặc mặt nạ sông 0.05–0.4):
//    gốc cây mục, cây chết đứng trong nước, bụi sậy, nấm phát sáng nhẹ về đêm, ếch ngồi trên lá,
//    vũng nước đọng màu xanh rêu, cầu ván gỗ ọp ẹp, chòi tranh trên cọc.
// 2. Đồng tuyết (mặt nạ lạnh > 0.6, độ cao 2–20):
//    đụn tuyết, cây thông nhỏ phủ tuyết, đá phủ tuyết, vết chân thú trên tuyết, băng treo trên đá,
//    người tuyết hiếm hoi, xe trượt gỗ bỏ lại, lửa trại bỏ hoang.
// main.js: const wetlands = new Wetlands(settlements); scene.add(wetlands.group); trong updateScene gọi wetlands.update(camera).
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';
import { part, merge } from './models.js';
import { inField } from './settlements.js';
import { CellScatter, relief, RING8, TAU } from './scatter.js';

export const CELL = 20;
export const SEA_LEVEL = 0.4;
export const SWAMP_MIN_H = 0.45;
export const SWAMP_MAX_H = 3;
export const SWAMP_FOREST = 0.5;
export const SNOW_COLD = 0.6;
export const SNOW_MIN_H = 2;
export const SNOW_MAX_H = 20;

const UP = new THREE.Vector3(0, 1, 0);

// Đoạn trụ nối từ điểm a tới điểm b cho cành khô, cọc gỗ, tay người tuyết.
function limb(a, b, rBase, rTip, color, sides = 5, opts = {}) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const axis = end.clone().sub(start);
  const g = new THREE.CylinderGeometry(rTip, rBase, axis.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, axis.normalize()));
  const mid = start.lerp(end, 0.5);
  return part(g, color, { x: mid.x, y: mid.y, z: mid.z, ...opts });
}

export function wetlandModels() {
  // 1. Gốc cây mục: thân rỗng loe rễ, mảng rêu ẩm bám quanh
  const stumpParts = [
    part(new THREE.CylinderGeometry(0.28, 0.45, 0.52, 7), 0x563f2e, { y: 0.22, tint: 1 }),
    part(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 7), 0x2a1d15, { y: 0.46 }),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + 0.3;
    stumpParts.push(
      limb([Math.cos(a) * 0.24, 0.22, Math.sin(a) * 0.24], [Math.cos(a) * 0.56, -0.04, Math.sin(a) * 0.56], 0.09, 0.035, 0x4b3627, 5, { tint: 1 }),
      part(new THREE.ConeGeometry(0.055, 0.18 + (i % 2) * 0.08, 4), 0x684d38, { x: Math.cos(a) * 0.24, y: 0.54, z: Math.sin(a) * 0.24, tint: 1 }),
    );
  }
  stumpParts.push(
    part(new THREE.IcosahedronGeometry(0.18, 0).scale(1.2, 0.45, 0.9), 0x4e7c38, { x: 0.22, y: 0.26, z: 0.14 }),
    part(new THREE.IcosahedronGeometry(0.15, 0).scale(1, 0.4, 1.1), 0x659342, { x: -0.2, y: 0.16, z: -0.18 }),
  );
  const stump = merge(stumpParts);

  // 2. Cây chết đứng trong nước: thân khô vặn vẹo, rêu gốc và mặt nước sẫm dưới chân
  const snag = merge([
    part(new THREE.CircleGeometry(0.56, 9).rotateX(-Math.PI / 2), 0x385e46, { y: 0.025 }),
    limb([0, -0.08, 0], [0.08, 1.45, -0.04], 0.2, 0.11, 0x5b5044, 6, { tint: 1 }),
    limb([0.08, 1.4, -0.04], [-0.06, 2.45, 0.06], 0.11, 0.035, 0x6a5e50, 5, { tint: 1 }),
    limb([0.05, 1.15, -0.02], [0.62, 1.68, 0.24], 0.065, 0.018, 0x62564a, 5, { tint: 1 }),
    limb([0.02, 1.62, 0.01], [-0.54, 2.08, -0.22], 0.055, 0.015, 0x62564a, 5, { tint: 1 }),
    limb([-0.03, 1.98, 0.04], [0.34, 2.32, -0.28], 0.04, 0.012, 0x6e6256, 4, { tint: 1 }),
    part(new THREE.IcosahedronGeometry(0.22, 0).scale(1.2, 0.55, 1.1), 0x487038, { x: 0.04, y: 0.12, z: 0.03 }),
  ]);

  // 3. Bụi sậy: lá mảnh cao đung đưa cùng bông sậy nâu sẫm
  const reedBlade = (a, d, h, lean, c) => {
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      x - 0.028 * Math.sin(a), -0.04, z + 0.028 * Math.cos(a),
      x + 0.028 * Math.sin(a), -0.04, z - 0.028 * Math.cos(a),
      x + Math.cos(a) * lean, h, z + Math.sin(a) * lean,
    ], 3));
    return part(g, c);
  };
  const reedParts = [];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.35, d = 0.06 + (i % 4) * 0.055;
    const h = 0.72 + (i % 4) * 0.16;
    reedParts.push(reedBlade(a, d, h, 0.14 + (i % 3) * 0.05, [0x587e38, 0x6e9242, 0x829c4c][i % 3]));
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.65 + 0.4, x = Math.cos(a) * 0.11, z = Math.sin(a) * 0.11, h = 0.92 + (i % 2) * 0.16;
    reedParts.push(
      part(new THREE.CylinderGeometry(0.01, 0.014, h, 4), 0x6d8c40, { x, y: h * 0.5 - 0.04, z }),
      part(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6), 0x5a3822, { x, y: h - 0.12, z }),
      part(new THREE.ConeGeometry(0.012, 0.09, 4), 0x8c7a4e, { x, y: h + 0.02, z }),
    );
  }
  const reeds = merge(reedParts);
  reeds.userData.sway = true;

  // 4. Nấm phát sáng nhẹ về đêm: cụm nấm nhỏ trên bệ rêu, mũ nấm bật glow: 1
  const shroomCluster = [part(new THREE.IcosahedronGeometry(0.2, 0).scale(1.3, 0.35, 1.2), 0x3d5e34, { y: 0.03 })];
  const shroomSpecs = [
    [0, 0, 0.34, 0.14, 0.06],
    [0.13, 0.08, 0.25, 0.105, -0.14],
    [-0.12, 0.07, 0.28, 0.115, 0.16],
    [0.05, -0.13, 0.2, 0.085, 0.1],
    [-0.09, -0.1, 0.17, 0.075, -0.12],
  ];
  for (const [x, z, h, r, tilt] of shroomSpecs) {
    shroomCluster.push(
      part(new THREE.CylinderGeometry(r * 0.18, r * 0.26, h, 5), 0xdce8d4, { x, y: h * 0.5, z, rx: tilt * 0.4 }),
      part(new THREE.ConeGeometry(r, r * 0.75, 7), 0xbef6b8, { x, y: h + r * 0.24, z: z + tilt * 0.05, rx: tilt, glow: 1, tint: 1 }),
      part(new THREE.SphereGeometry(r * 0.45, 6, 4), 0xe8ffd8, { x, y: h + r * 0.08, z, glow: 1 }),
    );
  }
  const glowShroom = merge(shroomCluster);

  // 5. Ếch ngồi trên lá: lá súng khuyết rộng + chú ếch xanh mắt lồi kiểu anime
  const frogPad = merge([
    part(new THREE.CircleGeometry(0.42, 10, 0.32, TAU - 0.32).rotateX(-Math.PI / 2), 0x44803a, { y: 0.025, tint: 1 }),
    part(new THREE.CircleGeometry(0.22, 8, 0.4, TAU - 0.4).rotateX(-Math.PI / 2), 0x569446, { x: 0.38, y: 0.02, z: 0.22, ry: 2.1 }),
    // thân ếch, bụng sáng, hai đùi sau gấp và hai mắt tròn lồi
    part(new THREE.SphereGeometry(0.105, 7, 5).scale(0.95, 0.78, 1.22), 0x58b638, { y: 0.1, rx: -0.2 }),
    part(new THREE.SphereGeometry(0.078, 6, 4).scale(0.9, 0.6, 1.05), 0xd8ec96, { y: 0.075, z: 0.025 }),
    part(new THREE.SphereGeometry(0.055, 6, 4).scale(0.65, 0.7, 1.35), 0x4aa030, { x: -0.095, y: 0.065, z: -0.02, ry: -0.25 }),
    part(new THREE.SphereGeometry(0.055, 6, 4).scale(0.65, 0.7, 1.35), 0x4aa030, { x: 0.095, y: 0.065, z: -0.02, ry: 0.25 }),
    part(new THREE.CylinderGeometry(0.014, 0.018, 0.08, 4), 0x58b638, { x: -0.055, y: 0.055, z: 0.09, rx: 0.25 }),
    part(new THREE.CylinderGeometry(0.014, 0.018, 0.08, 4), 0x58b638, { x: 0.055, y: 0.055, z: 0.09, rx: 0.25 }),
    part(new THREE.SphereGeometry(0.032, 6, 4), 0xf6f8e8, { x: -0.048, y: 0.165, z: 0.085 }),
    part(new THREE.SphereGeometry(0.032, 6, 4), 0xf6f8e8, { x: 0.048, y: 0.165, z: 0.085 }),
    part(new THREE.SphereGeometry(0.017, 5, 4), 0x1e261e, { x: -0.05, y: 0.17, z: 0.105 }),
    part(new THREE.SphereGeometry(0.017, 5, 4), 0x1e261e, { x: 0.05, y: 0.17, z: 0.105 }),
  ]);

  // 6. Vũng nước đọng màu xanh rêu: mặt nước tù xanh rêu, bờ bùn và váng bèo tấm
  const mossPool = merge([
    part(new THREE.CircleGeometry(0.82, 10).rotateX(-Math.PI / 2), 0x3f6d42, { y: 0.025, tint: 1 }),
    part(new THREE.CircleGeometry(0.54, 9).rotateX(-Math.PI / 2), 0x4e7f4a, { x: 0.42, y: 0.027, z: 0.18, tint: 1 }),
    part(new THREE.CircleGeometry(0.18, 6).rotateX(-Math.PI / 2), 0x7ca64c, { x: -0.22, y: 0.031, z: 0.16 }),
    part(new THREE.CircleGeometry(0.13, 6).rotateX(-Math.PI / 2), 0x86b052, { x: 0.36, y: 0.031, z: -0.08 }),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i * TAU) / 7 + 0.2, r = i % 2 ? 0.84 : 0.76;
      return part(
        new THREE.DodecahedronGeometry(0.15, 0).scale(1.2, 0.45, 0.95),
        i % 2 ? 0x4e6e38 : 0x544a3a,
        { x: Math.cos(a) * r + 0.12, y: 0.04, z: Math.sin(a) * r + 0.05, ry: i },
      );
    }),
  ]);

  // 7. Cầu ván gỗ ọp ẹp: cọc gỗ lún bùn, ván ngang xô lệch và tay vịn xiêu
  const bridgeParts = [
    part(new THREE.BoxGeometry(0.07, 0.06, 2.35), 0x5a422d, { x: -0.28, y: 0.24 }),
    part(new THREE.BoxGeometry(0.07, 0.06, 2.35), 0x5a422d, { x: 0.28, y: 0.24 }),
  ];
  for (const z of [-0.95, 0, 0.95]) {
    bridgeParts.push(
      part(new THREE.CylinderGeometry(0.05, 0.06, 0.56, 5), 0x4a3524, { x: -0.3, y: 0.02, z }),
      part(new THREE.CylinderGeometry(0.05, 0.06, 0.56, 5), 0x4a3524, { x: 0.3, y: 0.02, z }),
    );
  }
  for (let i = 0; i < 8; i++) {
    const z = -1.02 + i * 0.29;
    const tilt = ((i % 3) - 1) * 0.07;
    const w = i === 5 ? 0.62 : 0.84; // một tấm ván gãy hụt đầu
    bridgeParts.push(
      part(
        new THREE.BoxGeometry(w, 0.042, 0.21).rotateZ(tilt * 0.4),
        [0x7b5c3e, 0x6d5036, 0x876748][i % 3],
        { x: i === 5 ? -0.09 : (i % 2 - 0.5) * 0.04, y: 0.29, z, ry: tilt, tint: 1 },
      ),
    );
  }
  bridgeParts.push(
    limb([0.38, -0.1, -0.85], [0.43, 0.78, -0.82], 0.04, 0.035, 0x523b28),
    limb([0.38, -0.1, 0.85], [0.35, 0.72, 0.88], 0.04, 0.035, 0x523b28),
    limb([0.43, 0.72, -0.82], [0.35, 0.67, 0.88], 0.024, 0.024, 0x7c6242),
  );
  const plankBridge = merge(bridgeParts);

  // 8. Chòi tranh trên cọc: sàn cao trên bốn cọc gỗ, vách nứa, mái lá và thang leo
  const hutParts = [
    part(new THREE.BoxGeometry(1.42, 0.08, 1.36), 0x705238, { y: 0.92 }),
    part(new THREE.BoxGeometry(1.06, 0.7, 0.96), 0xa88b5e, { y: 1.31, z: -0.08 }),
    part(new THREE.BoxGeometry(0.24, 0.44, 0.04), 0x463120, { y: 1.19, z: 0.41 }),
    part(new THREE.ConeGeometry(1.02, 0.68, 4), 0xc49c50, { y: 1.98, z: -0.06, ry: Math.PI / 4, tint: 1 }),
  ];
  for (const [sx, sz] of [[-0.58, -0.55], [0.58, -0.55], [-0.58, 0.55], [0.58, 0.55]]) {
    hutParts.push(part(new THREE.CylinderGeometry(0.06, 0.075, 1.36, 5), 0x523b27, { x: sx, y: 0.28, z: sz }));
  }
  hutParts.push(
    limb([-0.58, 0.18, -0.55], [0.58, 0.78, -0.55], 0.032, 0.032, 0x5d432c),
    limb([-0.2, -0.08, 0.96], [-0.2, 0.94, 0.64], 0.03, 0.03, 0x6a4e34),
    limb([0.2, -0.08, 0.96], [0.2, 0.94, 0.64], 0.03, 0.03, 0x6a4e34),
    ...[0.2, 0.45, 0.7].map((t) => part(new THREE.BoxGeometry(0.42, 0.03, 0.04), 0x7c5c3e, { y: -0.08 + t * 1.02, z: 0.96 - t * 0.32 })),
  );
  const stiltHut = merge(hutParts);

  // 9. Đụn tuyết: vòm tuyết thoai thoải theo chiều gió
  const snowDrift = merge([
    part(new THREE.SphereGeometry(0.95, 10, 5, 0, TAU, 0, Math.PI / 2).scale(1.65, 0.32, 0.95), 0xf2f7fc, { y: -0.05, tint: 1 }),
    part(new THREE.SphereGeometry(0.68, 8, 4, 0, TAU, 0, Math.PI / 2).scale(1.35, 0.28, 0.9), 0xdde9f5, { x: 0.95, y: -0.05, z: 0.24, tint: 1 }),
  ]);

  // 10. Cây thông nhỏ phủ tuyết: ba tầng tán kim thấp đội mũ tuyết dày
  const snowPine = merge([
    part(new THREE.CylinderGeometry(0.04, 0.07, 0.42, 5), 0x594030, { y: 0.16 }),
    part(new THREE.ConeGeometry(0.48, 0.52, 7), 0x2f5543, { y: 0.52 }),
    part(new THREE.ConeGeometry(0.45, 0.34, 7), 0xebf3fb, { y: 0.62, ry: 0.25 }),
    part(new THREE.ConeGeometry(0.36, 0.46, 7), 0x36614d, { y: 0.84 }),
    part(new THREE.ConeGeometry(0.34, 0.3, 7), 0xf2f7fd, { y: 0.93, ry: 0.5 }),
    part(new THREE.ConeGeometry(0.22, 0.38, 6), 0x3d6a55, { y: 1.12 }),
    part(new THREE.ConeGeometry(0.21, 0.26, 6), 0xf6fafe, { y: 1.19 }),
  ]);

  // 11. Đá phủ tuyết: cụm đá xám lạnh đội lớp tuyết trắng dày trên đỉnh
  const snowRock = merge([
    part(new THREE.DodecahedronGeometry(0.46, 0).scale(1.1, 0.72, 0.9), 0x6b7480, { y: 0.2, tint: 1 }),
    part(new THREE.SphereGeometry(0.43, 8, 5, 0, TAU, 0, Math.PI / 2).scale(1.08, 0.42, 0.88), 0xf2f7fc, { y: 0.31 }),
    part(new THREE.DodecahedronGeometry(0.28, 0).scale(1, 0.65, 0.95), 0x5c6470, { x: 0.42, y: 0.12, z: 0.18, tint: 1 }),
    part(new THREE.SphereGeometry(0.25, 7, 4, 0, TAU, 0, Math.PI / 2).scale(0.98, 0.38, 0.92), 0xe8f1fa, { x: 0.42, y: 0.19, z: 0.18 }),
  ]);

  // 12. Vết chân thú trên tuyết (dải mờ): chuỗi 8 dấu chân so le lún nhẹ màu lam xám mờ
  const trackParts = [];
  for (let i = 0; i < 8; i++) {
    const z = -1.15 + i * 0.33;
    const x = Math.sin(i * 0.55) * 0.14 + (i % 2 ? 0.085 : -0.085);
    trackParts.push(
      part(new THREE.CircleGeometry(0.09, 7).rotateX(-Math.PI / 2), 0xdbe6f2, { x, y: 0.022, z }),
      part(new THREE.CircleGeometry(0.062, 6).rotateX(-Math.PI / 2), 0xb4c6dc, { x, y: 0.026, z }),
      part(new THREE.CircleGeometry(0.022, 5).rotateX(-Math.PI / 2), 0xaec1d8, { x: x - 0.035, y: 0.027, z: z + 0.075 }),
      part(new THREE.CircleGeometry(0.024, 5).rotateX(-Math.PI / 2), 0xaec1d8, { x, y: 0.027, z: z + 0.09 }),
      part(new THREE.CircleGeometry(0.022, 5).rotateX(-Math.PI / 2), 0xaec1d8, { x: x + 0.035, y: 0.027, z: z + 0.075 }),
    );
  }
  const tracks = merge(trackParts);

  // 13. Băng treo trên đá: gờ đá nhô nghiêng phủ tuyết với hàng nhũ băng xanh trong rủ xuống
  const iceParts = [
    part(new THREE.DodecahedronGeometry(0.52, 0).scale(1.1, 1.05, 0.85), 0x626b78, { x: -0.18, y: 0.42, tint: 1 }),
    part(new THREE.DodecahedronGeometry(0.44, 0).scale(1.35, 0.55, 0.9), 0x6f7886, { x: 0.22, y: 0.78, z: 0.04, tint: 1 }),
    part(new THREE.SphereGeometry(0.46, 8, 4, 0, TAU, 0, Math.PI / 2).scale(1.3, 0.34, 0.86), 0xf0f6fc, { x: 0.16, y: 0.93, z: 0.04 }),
  ];
  const icicleSpecs = [
    [0.08, 0.62, -0.18, 0.042, 0.36],
    [0.24, 0.64, -0.02, 0.05, 0.46],
    [0.38, 0.63, 0.12, 0.038, 0.32],
    [0.48, 0.65, -0.08, 0.045, 0.4],
    [0.16, 0.61, 0.2, 0.036, 0.28],
    [0.34, 0.62, -0.22, 0.034, 0.26],
  ];
  for (const [x, y, z, r, h] of icicleSpecs) {
    iceParts.push(part(new THREE.ConeGeometry(r, h, 5), 0xb2e6ff, { x, y: y - h * 0.5, z, rx: Math.PI }));
  }
  const iceRock = merge(iceParts);

  // 14. Người tuyết hiếm hoi: hai khối cầu tuyết, khăn choàng đỏ, mũi cà rốt, xô gỗ đội lệch
  const snowman = merge([
    part(new THREE.SphereGeometry(0.38, 9, 7).scale(1.05, 0.95, 1.05), 0xf2f7fc, { y: 0.32 }),
    part(new THREE.SphereGeometry(0.25, 8, 6), 0xf6fafe, { y: 0.84 }),
    part(new THREE.CylinderGeometry(0.22, 0.24, 0.09, 8), 0xd43e36, { y: 0.64, tint: 1 }),
    part(new THREE.BoxGeometry(0.08, 0.26, 0.04), 0xd43e36, { x: 0.14, y: 0.52, z: 0.19, rx: -0.2, tint: 1 }),
    part(new THREE.ConeGeometry(0.038, 0.18, 5), 0xf07a26, { y: 0.84, z: 0.28, rx: Math.PI / 2 }),
    part(new THREE.SphereGeometry(0.026, 5, 4), 0x262a30, { x: -0.085, y: 0.9, z: 0.22 }),
    part(new THREE.SphereGeometry(0.026, 5, 4), 0x262a30, { x: 0.085, y: 0.9, z: 0.22 }),
    part(new THREE.SphereGeometry(0.025, 5, 4), 0x262a30, { y: 0.46, z: 0.35 }),
    part(new THREE.SphereGeometry(0.025, 5, 4), 0x262a30, { y: 0.32, z: 0.38 }),
    part(new THREE.CylinderGeometry(0.15, 0.19, 0.22, 7).rotateZ(-0.14), 0x6e523a, { x: 0.03, y: 1.12 }),
    limb([-0.32, 0.52, 0], [-0.62, 0.72, 0.08], 0.024, 0.014, 0x5a402c),
    limb([0.32, 0.52, 0], [0.6, 0.68, -0.06], 0.024, 0.014, 0x5a402c),
  ]);

  // 15. Xe trượt gỗ bỏ lại: hai thanh trượt cong đầu, mặt nan gỗ và mảng tuyết vùi một góc
  const sledParts = [
    part(new THREE.BoxGeometry(0.055, 0.045, 1.25), 0x5a402a, { x: -0.28, y: 0.03, z: -0.05 }),
    part(new THREE.BoxGeometry(0.055, 0.045, 1.25), 0x5a402a, { x: 0.28, y: 0.03, z: -0.05 }),
    part(new THREE.BoxGeometry(0.055, 0.04, 0.26), 0x5a402a, { x: -0.28, y: 0.1, z: 0.64, rx: -0.62 }),
    part(new THREE.BoxGeometry(0.055, 0.04, 0.26), 0x5a402a, { x: 0.28, y: 0.1, z: 0.64, rx: -0.62 }),
    part(new THREE.BoxGeometry(0.62, 0.04, 0.045), 0x684b32, { y: 0.16, z: 0.72 }),
  ];
  for (const z of [-0.46, 0.38]) {
    sledParts.push(
      part(new THREE.BoxGeometry(0.05, 0.15, 0.05), 0x5a402a, { x: -0.28, y: 0.11, z }),
      part(new THREE.BoxGeometry(0.05, 0.15, 0.05), 0x5a402a, { x: 0.28, y: 0.11, z }),
    );
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.21 + i * 0.14;
    sledParts.push(part(new THREE.BoxGeometry(0.105, 0.032, 1.08), 0x846242, { x, y: 0.19, z: -0.04, tint: 1 }));
  }
  sledParts.push(
    part(new THREE.SphereGeometry(0.36, 7, 4, 0, TAU, 0, Math.PI / 2).scale(1.1, 0.45, 1.2), 0xf0f6fc, { x: -0.18, y: -0.02, z: -0.34 }),
  );
  const sled = merge(sledParts);

  // 16. Lửa trại bỏ hoang: vòng đá phủ tuyết, nền tro lạnh, củi cháy dở đen sẫm và gọng treo gãy
  const campParts = [
    part(new THREE.CylinderGeometry(0.38, 0.44, 0.05, 8), 0x45484d, { y: 0.02 }),
    limb([-0.26, 0.04, -0.16], [0.24, 0.12, 0.18], 0.052, 0.042, 0x262220),
    limb([0.22, 0.04, -0.2], [-0.2, 0.11, 0.22], 0.048, 0.038, 0x322c28),
    limb([-0.04, 0.04, 0.26], [0.06, 0.09, -0.22], 0.042, 0.035, 0x2b2624),
    limb([-0.42, -0.04, -0.12], [-0.04, 0.58, -0.02], 0.026, 0.018, 0x5a4430),
    limb([0.38, -0.04, -0.16], [-0.02, 0.56, -0.02], 0.026, 0.018, 0x5a4430),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8, x = Math.cos(a) * 0.46, z = Math.sin(a) * 0.46;
    campParts.push(part(new THREE.DodecahedronGeometry(0.11, 0).scale(1.1, 0.7, 1), 0x626870, { x, y: 0.05, z, ry: i }));
    if (i % 2 === 0) {
      campParts.push(part(new THREE.SphereGeometry(0.09, 6, 4, 0, TAU, 0, Math.PI / 2).scale(1.1, 0.5, 1), 0xeef5fc, { x, y: 0.09, z }));
    }
  }
  const deadCamp = merge(campParts);

  return {
    stump, snag, reeds, glowShroom, frogPad, mossPool, plankBridge, stiltHut,
    snowDrift, snowPine, snowRock, tracks, iceRock, snowman, sled, deadCamp,
  };
}

export const CAPS = {
  stump: 500, snag: 320, reeds: 1800, glowShroom: 700, frogPad: 450, mossPool: 280, plankBridge: 70, stiltHut: 40,
  snowDrift: 900, snowPine: 1100, snowRock: 800, tracks: 500, iceRock: 360, snowman: 24, sled: 55, deadCamp: 50,
};

const SHROOM_TINTS = [0xffffff, 0xd8fff0, 0xfff2b8, 0xc8f4ff];
const WOOD_TINTS = [0xffffff, 0xeae0d0, 0xd8cab6];
const ROCK_TINTS = [0xffffff, 0xe8edf4, 0xd6dee8, 0xf2efe8];
const SCARF_TINTS = [0xffffff, 0x70b8ff, 0xffb85c, 0x8ce098];

// Khoảng cách tới mặt nước (biển hoặc hồ có heightAt < SEA_LEVEL) trong bán kính maxR; Infinity nếu không gặp.
export function waterDistance(x, z, maxR = 14, land = { heightAt }) {
  for (let r = 2; r <= maxR; r += 2) {
    for (const [dx, dz] of RING8) {
      if (land.heightAt(x + dx * r, z + dz * r) < SEA_LEVEL) return r;
    }
  }
  return Infinity;
}

// Hướng ưu tiên quay về phía nước gần nhất (hồ/biển hoặc phía mặt nạ sông tăng).
function waterHeading(x, z, land) {
  let ax = 0, az = 0;
  for (const [dx, dz] of RING8) {
    const sea = land.heightAt(x + dx * 6, z + dz * 6) < SEA_LEVEL ? 1 : 0;
    const riv = land.masksAt(x + dx * 4, z + dz * 4).river ?? 0;
    const w = sea + riv * 1.5;
    ax += dx * w;
    az += dz * w;
  }
  return Math.hypot(ax, az) > 0.05 ? Math.atan2(ax, az) : null;
}

function classifyPoint(x, z, land) {
  const h = land.heightAt(x, z);
  if (h < SEA_LEVEL) return null;
  const m = land.masksAt(x, z);
  const road = m.road ?? 0, river = m.river ?? 0, forest = m.forest ?? 0, cold = m.cold ?? 0, desert = m.desert ?? 0;
  if (road > 0.18) return null;
  // Đồng tuyết: lạnh > 0.6 và độ cao 2–20
  if (cold > SNOW_COLD && h >= SNOW_MIN_H && h <= SNOW_MAX_H && river < 0.25 && desert < 0.5) {
    return { zone: 'snow', h, river, cold };
  }
  // Đầm lầy: rừng cao, độ cao thấp 0.45–3, gần mặt nước hoặc mặt nạ sông 0.05–0.4
  if (h >= SWAMP_MIN_H && h <= SWAMP_MAX_H && forest >= SWAMP_FOREST && cold <= SNOW_COLD && desert < 0.4 && river <= 0.4) {
    const wd = river >= 0.05 ? 0 : waterDistance(x, z, 14, land);
    if (river >= 0.05 || wd < Infinity) {
      return { zone: 'swamp', h, river, wd };
    }
  }
  return null;
}

export function planWetCell(cx, cz, ctx = {}, land = { heightAt, masksAt }) {
  const clearings = Array.isArray(ctx) ? ctx : (ctx?.clearings ?? []);
  const rnd = mulberry(Math.imul(cx, 2246822519) ^ Math.imul(cz, 3266489917) ^ 0x6a09e6);
  const items = [];

  // Dò nhanh 9 điểm trên ô để bỏ qua sớm các ô chắc chắn không thuộc đầm lầy hay đồng tuyết
  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  let maybeSwamp = false, maybeSnow = false;
  for (const oz of [-0.45, 0, 0.45]) {
    for (const ox of [-0.45, 0, 0.45]) {
      const px = mx + ox * CELL, pz = mz + oz * CELL;
      const h = land.heightAt(px, pz);
      const m = land.masksAt(px, pz);
      if ((m.cold ?? 0) > 0.45 && h >= 1 && h <= 23) maybeSnow = true;
      if ((m.forest ?? 0) > 0.3 && h >= 0.2 && h <= 4.5) maybeSwamp = true;
    }
  }
  if (!maybeSwamp && !maybeSnow) return items;

  const isBlocked = (x, z, r) => {
    if (clearings.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r || inField(c, x, z, r))) return true;
    if (r >= 0.7) {
      for (let k = 0; k < 8; k += 2) {
        const px = x + RING8[k][0] * r, pz = z + RING8[k][1] * r;
        if (land.heightAt(px, pz) < SEA_LEVEL || (land.masksAt(px, pz).road ?? 0) > 0.18) return true;
      }
    }
    return false;
  };

  const put = (type, x, z, r, maxSlope, baseH, extra = {}) => {
    if (isBlocked(x, z, r)) return false;
    const rel = relief(x, z, Math.max(r, 0.5), land);
    if (rel.d > maxSlope) return false;
    items.push({
      type,
      x,
      y: baseH - 0.02,
      z,
      yaw: rnd() * TAU,
      s: 0.8 + rnd() * 0.45,
      tint: 0.9 + rnd() * 0.2,
      ...extra,
    });
    return true;
  };

  let swampHits = 0, snowHits = 0;
  const step = CELL / 8;
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 8; i++) {
      const x = cx * CELL + (i + rnd()) * step;
      const z = cz * CELL + (j + rnd()) * step;
      const info = classifyPoint(x, z, land);
      if (!info) continue;
      const roll = rnd();

      if (info.zone === 'swamp') {
        swampHits++;
        const wet = info.h < 1.15 || info.river >= 0.16 || info.wd <= 6;
        if (roll < 0.22) {
          put('reeds', x, z, 0.35, 0.9, info.h, { s: 0.8 + rnd() * 0.55 });
        } else if (roll < 0.33) {
          put('stump', x, z, 0.55, 0.85, info.h, { color: WOOD_TINTS[Math.floor(rnd() * WOOD_TINTS.length)] });
        } else if (roll < 0.43) {
          put('glowShroom', x, z, 0.32, 0.95, info.h, {
            color: SHROOM_TINTS[Math.floor(rnd() * SHROOM_TINTS.length)],
            s: 0.75 + rnd() * 0.6,
          });
        } else if (roll < 0.51 && wet) {
          put('frogPad', x, z, 0.45, 0.45, info.h, { y: info.h - 0.01, s: 0.85 + rnd() * 0.4 });
        } else if (roll < 0.58) {
          put('snag', x, z, 0.6, 0.75, info.h, { s: 0.8 + rnd() * 0.55 });
        } else if (roll < 0.64) {
          put('mossPool', x, z, 0.9, 0.38, info.h, { y: info.h - 0.01, s: 0.8 + rnd() * 0.5 });
        }
      } else {
        snowHits++;
        if (roll < 0.18) {
          put('snowDrift', x, z, 1.1, 0.9, info.h, { s: 0.75 + rnd() * 0.75 });
        } else if (roll < 0.36) {
          put('snowPine', x, z, 0.55, 1.4, info.h, { s: 0.7 + rnd() * 0.65 });
        } else if (roll < 0.49) {
          put('snowRock', x, z, 0.6, 1.9, info.h, {
            color: ROCK_TINTS[Math.floor(rnd() * ROCK_TINTS.length)],
            s: 0.7 + rnd() * 0.75,
          });
        } else if (roll < 0.57) {
          put('tracks', x, z, 0.9, 0.75, info.h, { y: info.h - 0.01, s: 0.85 + rnd() * 0.35 });
        } else if (roll < 0.64) {
          put('iceRock', x, z, 0.65, 2.4, info.h, {
            color: ROCK_TINTS[Math.floor(rnd() * ROCK_TINTS.length)],
            s: 0.75 + rnd() * 0.65,
          });
        }
      }
    }
  }

  // Điểm nhấn đầm lầy: cầu ván gỗ ọp ẹp hoặc chòi tranh trên cọc
  if (swampHits > 0) {
    const focal = rnd();
    for (let t = 0; t < 5; t++) {
      const fx = mx + (rnd() - 0.5) * 14, fz = mz + (rnd() - 0.5) * 14;
      const info = classifyPoint(fx, fz, land);
      if (!info || info.zone !== 'swamp') continue;
      const yaw = waterHeading(fx, fz, land) ?? rnd() * TAU;
      if (focal < 0.28) {
        if (put('plankBridge', fx, fz, 1.25, 0.45, info.h, { yaw, s: 0.95 + rnd() * 0.25 })) break;
      } else if (focal < 0.44) {
        if (put('stiltHut', fx, fz, 1.15, 0.55, info.h, { yaw, s: 0.95 + rnd() * 0.2 })) break;
      } else break;
    }
  }

  // Điểm nhấn đồng tuyết: xe trượt gỗ bỏ lại, lửa trại bỏ hoang và người tuyết hiếm hoi
  if (snowHits > 0) {
    const focal = rnd();
    for (let t = 0; t < 5; t++) {
      const fx = mx + (rnd() - 0.5) * 14, fz = mz + (rnd() - 0.5) * 14;
      const info = classifyPoint(fx, fz, land);
      if (!info || info.zone !== 'snow') continue;
      if (focal < 0.06) {
        if (put('snowman', fx, fz, 0.7, 0.55, info.h, {
          color: SCARF_TINTS[Math.floor(rnd() * SCARF_TINTS.length)],
          s: 0.9 + rnd() * 0.25,
        })) break;
      } else if (focal < 0.2) {
        if (put('sled', fx, fz, 0.85, 0.65, info.h, { yaw: rnd() * TAU, s: 0.9 + rnd() * 0.25 })) break;
      } else if (focal < 0.34) {
        if (put('deadCamp', fx, fz, 0.75, 0.55, info.h, { s: 0.95 + rnd() * 0.2 })) break;
      } else break;
    }
  }

  return items;
}

export class Wetlands extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({
      name: 'Wetlands',
      geos: wetlandModels(),
      blend,
      swap: {
        stump: 'wStump',
        snag: 'wSnag',
        glowShroom: 'wGlowShroom',
        frogPad: 'wFrogPad',
        plankBridge: 'wBridge',
        stiltHut: 'wStiltHut',
        snowman: 'wSnowman',
        sled: 'wSled',
        deadCamp: 'wDeadCamp',
      },
      caps: CAPS,
      cell: CELL,
      range: 88,
      fade: 60,
      sway: 1.5,
    });
    this.ctx = { clearings: settlements.clearings ?? [], towns: settlements.sites ?? [] };
  }

  plan(cx, cz) {
    return planWetCell(cx, cz, this.ctx);
  }
}
