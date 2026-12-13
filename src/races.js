// Các chủng tộc huyền ảo: Tiên tộc, Orc, Người Lùn, Người Cá, Tiên Nấm, Khổng Lồ, Xà Nhân.
import { fitVillagePaths } from './villagePaths.js';
import * as THREE from 'three';
import { heightAt, srcToWorld, mulberry } from './world.js';
import { part, merge, instancedMaterial } from './models.js';
import { createSiteKit, dry, ring } from './sitekit.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 7) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 7) => new THREE.ConeGeometry(r, h, s);
const ball = (r, sx = 1, sy = 1, sz = 1, d = 1) => new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz);
// thanh nối hai điểm (cành, ngà, xương)
const limb = (a, b, r0, r1, color, extra = {}, s = 6) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r1, r0, d.length(), s);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  return part(g, color, { x: m.x, y: m.y, z: m.z, ...extra });
};

// ---- người: mặt quay về +x. Áo nhận màu riêng của từng cá thể.
function humanoid({ h = 1, w = 1, skin = 0xe8b98c, pants = 0x3a3a44, hair = 0x4a3020, head = 1, extra = [] }) {
  const parts = [
    ...[-1, 1].flatMap((s) => [
      limb([0, 0.02, 0.045 * s * w], [0, 0.19 * h, 0.04 * s * w], 0.024 * w, 0.033 * w, pants),
      part(box(0.07, 0.03, 0.05 * w), 0x33241a, { x: 0.015, y: 0.015, z: 0.046 * s * w }),
      limb([0, 0.37 * h, 0.09 * s * w], [0.015, 0.22 * h, 0.12 * s * w], 0.025 * w, 0.018 * w, 0xffffff, { tint: 1 }),
      part(ball(0.022 * w, 1, 1, 1, 0), skin, { x: 0.018, y: 0.205 * h, z: 0.123 * s * w }),
      part(ball(0.01 * head, 1, 1, 1, 0), 0x181410, { x: 0.056 * head, y: 0.45 * h, z: 0.022 * s * head }),
    ]),
    part(cyl(0.058 * w, 0.082 * w, 0.2 * h), 0xffffff, { y: 0.29 * h, tint: 1 }),
    part(cyl(0.085 * w, 0.085 * w, 0.03 * h), 0x5a3a1c, { y: 0.22 * h }),
    part(ball(0.058 * head), skin, { y: 0.445 * h }),
    part(ball(0.062 * head, 1, 0.75, 1.02), hair, { x: -0.012, y: 0.47 * h }),
    ...extra,
  ];
  return merge(parts);
}

function peopleModels() {
  const elf = humanoid({
    h: 1.2, w: 0.82, skin: 0xf2d2b0, pants: 0xdfe8d8, hair: 0xf0d878,
    extra: [
      ...[-1, 1].map((s) => limb([0, 0.535, 0.052 * s], [-0.025, 0.6, 0.12 * s], 0.017, 0.002, 0xf2d2b0, {}, 4)), // tai nhọn
      part(box(0.03, 0.2, 0.09), 0xf0d878, { x: -0.055, y: 0.45 }), // tóc dài
      part(new THREE.TorusGeometry(0.2, 0.008, 4, 14, Math.PI * 1.1).rotateZ(-Math.PI * 0.55), 0x8a5a2a, { x: 0.0, y: 0.31, z: 0.15 }), // cung
      part(cyl(0.022, 0.018, 0.16, 5), 0x6a4a28, { x: -0.07, y: 0.37, z: -0.04, rx: 0.4 }), // ống tên
      part(new THREE.TorusGeometry(0.058, 0.008, 4, 12).rotateX(Math.PI / 2), 0xe8c860, { y: 0.575 }),
      part(cone(0.1, 0.2, 7), 0xffffff, { y: 0.17, tint: 1 }), // vạt áo
    ],
  });
  const orc = humanoid({
    h: 1.12, w: 1.55, skin: 0x6d8f3a, pants: 0x4a3624, hair: 0x1c1810, head: 1.2,
    extra: [
      ...[-1, 1].flatMap((s) => [
        limb([0.06, 0.465, 0.028 * s], [0.085, 0.52, 0.036 * s], 0.011, 0.001, 0xf2ead0, {}, 4), // nanh
        limb([0, 0.52, 0.065 * s], [-0.02, 0.55, 0.11 * s], 0.018, 0.004, 0x6d8f3a, {}, 4), // tai
        part(ball(0.058, 1, 0.8, 1), 0x5a5e66, { y: 0.43, z: 0.13 * s }), // giáp vai
        part(cone(0.018, 0.07, 4), 0xd8dce2, { y: 0.49, z: 0.14 * s }),
      ]),
      part(box(0.03, 0.05, 0.14), 0x1c1810, { y: 0.575 }), // bờm
      limb([0.03, 0.06, 0.2], [0.03, 0.62, 0.2], 0.012, 0.012, 0x5a3c24), // rìu
      part(box(0.14, 0.11, 0.025), 0x9aa0a8, { x: 0.08, y: 0.58, z: 0.2 }),
    ],
  });
  const dwarf = humanoid({
    h: 0.68, w: 1.45, skin: 0xe8a880, pants: 0x4a3a30, hair: 0xb85a22, head: 1.22,
    extra: [
      part(cone(0.07, 0.15, 7).rotateX(Math.PI), 0xb85a22, { x: 0.06, y: 0.21 }), // râu
      part(ball(0.045, 0.7, 0.55, 1.2), 0xb85a22, { x: 0.065, y: 0.285 }),
      part(ball(0.082, 1, 0.65, 1), 0x8a9098, { y: 0.34 }), // mũ sắt
      ...[-1, 1].map((s) => limb([0, 0.345, 0.07 * s], [0.01, 0.42, 0.12 * s], 0.018, 0.002, 0xe8dcc0, {}, 5)), // sừng
      limb([0.04, 0.06, 0.19], [0.04, 0.4, 0.19], 0.012, 0.012, 0x5a3c24), // búa
      part(box(0.1, 0.08, 0.08), 0x6a6e76, { x: 0.04, y: 0.42, z: 0.19 }),
    ],
  });
  const lizard = humanoid({
    h: 1.05, w: 0.95, skin: 0x4a9a78, pants: 0xb08650, hair: 0x2c6a52, head: 1.1,
    extra: [
      part(cone(0.04, 0.1, 6).rotateZ(-Math.PI / 2), 0x4a9a78, { x: 0.09, y: 0.455 }), // mõm
      limb([-0.05, 0.2, 0], [-0.3, 0.03, 0], 0.045, 0.006, 0x4a9a78), // đuôi
      ...[0.52, 0.46, 0.4].map((y) => part(cone(0.018, 0.06, 4).rotateZ(Math.PI / 2), 0xe08a30, { x: -0.075, y })), // gai lưng
      limb([0.02, 0.02, 0.17], [0.02, 0.82, 0.17], 0.009, 0.009, 0x7a5a3a), // giáo
      part(cone(0.028, 0.11, 4), 0xe0b030, { x: 0.02, y: 0.87, z: 0.17 }),
    ],
  });
  const mermaid = merge([
    limb([0, 0.16, 0], [-0.12, 0.04, 0], 0.062, 0.04, 0x2ab8a8),
    limb([-0.12, 0.04, 0], [-0.3, 0.07, 0], 0.04, 0.016, 0x2ab8a8),
    ...[-1, 1].map((s) => limb([-0.29, 0.07, 0], [-0.42, 0.12, 0.09 * s], 0.025, 0.004, 0x60e0d0, {}, 4)), // vây đuôi
    part(cyl(0.042, 0.052, 0.17), 0xf2c8a8, { y: 0.24 }),
    part(cyl(0.05, 0.052, 0.05), 0xffffff, { y: 0.27, tint: 1 }),
    ...[-1, 1].map((s) => limb([0, 0.31, 0.05 * s], [0.07, 0.2, 0.09 * s], 0.017, 0.012, 0xf2c8a8)),
    part(ball(0.055), 0xf2c8a8, { y: 0.385 }),
    part(ball(0.066, 1, 0.85, 1.05), 0xffffff, { x: -0.016, y: 0.41, tint: 1 }),
    part(box(0.035, 0.2, 0.1), 0xffffff, { x: -0.06, y: 0.32, tint: 1 }),
    ...[-1, 1].map((s) => part(ball(0.009, 1, 1, 1, 0), 0x181410, { x: 0.052, y: 0.39, z: 0.02 * s })),
  ]);
  const fairy = merge([
    part(cone(0.05, 0.14, 7), 0xffffff, { y: 0.07, tint: 1 }),
    part(ball(0.038), 0xf6d8bc, { y: 0.17 }),
    part(ball(0.042, 1, 0.8, 1), 0xffd860, { x: -0.008, y: 0.19 }),
    ...[-1, 1].flatMap((s) => [
      part(ball(0.09, 0.45, 1, 0.08, 0), 0xbfeaff, { x: -0.05, y: 0.18, z: 0.07 * s, glow: 0.3 }),
      part(ball(0.06, 0.45, 1, 0.08, 0), 0xe8c8ff, { x: -0.05, y: 0.06, z: 0.05 * s, glow: 0.3 }),
    ]),
  ]);
  const giant = humanoid({
    h: 1.1, w: 1.5, skin: 0xb8a898, pants: 0x5a4a3a, hair: 0xe8e4dc, head: 1.05,
    extra: [
      part(cone(0.075, 0.17, 7).rotateX(Math.PI), 0xe8e4dc, { x: 0.05, y: 0.38 }),
      limb([0.05, 0.02, 0.2], [0.05, 0.5, 0.18], 0.018, 0.045, 0x6a4a30), // chùy
      part(ball(0.07, 1, 0.5, 1.4), 0x8a7a60, { y: 0.43 }), // khăn lông
    ],
  });
  // sói cưỡi của orc
  const warg = merge([
    part(ball(0.5, 0.62, 0.3, 0.3), 0x55504a, { y: 0.29 }),
    part(ball(0.16, 1, 1.05, 1), 0x4a4540, { x: 0.2, y: 0.33 }),
    part(ball(0.1, 1.15, 0.9, 0.9), 0x55504a, { x: 0.36, y: 0.4 }),
    part(cone(0.05, 0.13, 6).rotateZ(-Math.PI / 2), 0x3a3630, { x: 0.48, y: 0.38 }),
    ...[-1, 1].flatMap((s) => [
      part(cone(0.035, 0.1, 4), 0x3a3630, { x: 0.33, y: 0.51, z: 0.055 * s }),
      part(ball(0.014, 1, 1, 1, 0), 0xff7a20, { x: 0.44, y: 0.43, z: 0.045 * s, glow: 0.4 }),
      limb([0.2, 0.27, 0.09 * s], [0.22, 0.01, 0.1 * s], 0.045, 0.025, 0x4a4540),
      limb([-0.2, 0.27, 0.09 * s], [-0.23, 0.01, 0.1 * s], 0.05, 0.025, 0x4a4540),
    ]),
    limb([-0.28, 0.33, 0], [-0.48, 0.42, 0], 0.05, 0.008, 0x3a3630),
  ]);
  return { elf, orc, dwarf, lizard, mermaid, fairy, giant, warg };
}

// ---- công trình, mặt trước quay về +z
function buildingSet() {
  const rnd = mulberry(31);
  const clump = (r, x, y, z, color) => part(ball(r, 1, 0.62, 1), color, { x, y, z });

  // cổ thụ thế giới: thân xoắn, rễ nổi, cành, tán nhiều tầng, quả sáng
  const world_tree = [];
  world_tree.push(limb([0, 0, 0], [0.15, 4.2, 0], 1.15, 0.7, 0x7a6248, {}, 10));
  world_tree.push(limb([0.15, 4.2, 0], [-0.1, 7.4, 0.1], 0.7, 0.35, 0x846c50, {}, 9));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.2832;
    world_tree.push(limb([Math.cos(a) * 0.7, 1.1, Math.sin(a) * 0.7], [Math.cos(a) * 2.5, -0.1, Math.sin(a) * 2.5], 0.34, 0.08, 0x6e5840));
  }
  const crown = [0x2f8a54, 0x48a862, 0x6cc470, 0x9ad884];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.39996, r = 2.2 + (i % 3) * 0.9, y = 4.6 + (i % 4) * 0.9;
    const tip = [Math.cos(a) * r, y + 0.6, Math.sin(a) * r];
    world_tree.push(limb([0.05, y - 1.2, 0], tip, 0.2, 0.07, 0x7a6248));
    world_tree.push(clump(1.25 + rnd() * 0.5, tip[0], tip[1] + 0.35, tip[2], crown[i % 4]));
    world_tree.push(part(ball(0.11, 1, 1.4, 1, 0), 0xfff0a0, { x: tip[0] * 0.9, y: tip[1] - 0.65, z: tip[2] * 0.9, glow: 0.45 }));
  }
  world_tree.push(clump(1.9, 0, 8.2, 0, 0x6cc470), clump(1.1, 0.4, 9.2, -0.3, 0x9ad884));

  // nhà trên cây: thân, sàn, nhà tròn mái lá, thang xoắn, đèn
  const treehouse = [
    limb([0, 0, 0], [0, 3.4, 0], 0.34, 0.22, 0x7a6248, {}, 9),
    part(cyl(1.05, 0.95, 0.14, 12), 0xb09068, { y: 2.0 }),
    part(cyl(0.62, 0.66, 0.75, 10), 0xe8e2c8, { y: 2.45 }),
    part(cone(0.98, 0.9, 10), 0x4a9a68, { y: 3.28 }),
    part(cone(0.55, 0.7, 10), 0x6cc470, { y: 3.8 }),
    part(box(0.26, 0.45, 0.05), 0x4a3020, { y: 2.3, z: 0.64, glow: 1 }),
    ...[-1, 1].map((s) => part(box(0.05, 0.22, 0.2), 0x4a3020, { x: 0.63 * s, y: 2.5, glow: 1 })),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832;
    treehouse.push(part(box(0.05, 0.28, 0.05), 0x8a6a48, { x: Math.cos(a) * 0.98, y: 2.2, z: Math.sin(a) * 0.98 }));
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 0.55;
    treehouse.push(part(box(0.34, 0.05, 0.16), 0x9a7a52, { x: Math.cos(a) * 0.52, y: 0.14 + i * 0.135, z: Math.sin(a) * 0.52, ry: -a }));
  }
  for (const [x, y, z] of [[0.9, 3.4, 0.2], [-0.7, 3.9, -0.5], [0.1, 4.5, 0.3]]) treehouse.push(clump(0.65, x, y, z, 0x48a862));

  // cổng vòm trắng kiểu tiên
  const elf_arch = [
    ...[-1, 1].flatMap((s) => [
      limb([1.1 * s, 0, 0], [1.0 * s, 1.5, 0], 0.13, 0.1, 0xf0eee0),
      limb([1.0 * s, 1.5, 0], [0.55 * s, 2.2, 0], 0.1, 0.08, 0xf0eee0),
      limb([0.55 * s, 2.2, 0], [0, 2.55, 0], 0.08, 0.06, 0xf0eee0),
      part(ball(0.2, 1, 0.7, 1), 0x6cc470, { x: 0.85 * s, y: 1.85 }),
    ]),
    part(new THREE.OctahedronGeometry(0.17, 0).scale(1, 1.6, 1), 0x9af0ff, { y: 2.55, glow: 0.45 }),
  ];
  const crystal_lamp = [
    limb([0, 0, 0], [0.1, 0.75, 0], 0.035, 0.02, 0xe8e4d0),
    part(new THREE.OctahedronGeometry(0.11, 0).scale(1, 1.5, 1), 0x9af0ff, { x: 0.1, y: 0.88, glow: 0.45 }),
  ];

  // ---- Orc
  const hide_hut = [
    part(cone(1.25, 1.35, 9), 0xffffff, { y: 0.68, tint: 1 }),
    part(cyl(0.38, 0.4, 0.14, 9), 0x4a3624, { y: 1.28 }),
    part(box(0.55, 0.7, 0.08), 0x1c140c, { y: 0.35, z: 0.95 }),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * 6.2832 + 0.4;
      return limb([Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2], [-Math.cos(a) * 0.25, 1.75, -Math.sin(a) * 0.25], 0.045, 0.025, 0x5a3c24);
    }),
    ...[-1, 1].map((s) => limb([0.34 * s, 0, 1.15], [0.2 * s, 0.95, 1.0], 0.07, 0.01, 0xe8dcc0)),
  ];
  const war_hall = [
    part(box(3.6, 1.2, 2.2), 0x5a3c24, { y: 0.6 }),
    part(cyl(0.05, 1.7, 1.3, 4).rotateY(Math.PI / 4).scale(1.75, 1, 1.15), 0x8a3a28, { y: 1.85 }),
    part(box(0.9, 0.95, 0.06), 0x1c140c, { y: 0.48, z: 1.11 }),
    ...[-1.7, -0.75, 0.75, 1.7].map((x) => limb([x, 0, 1.2], [x, 1.7, 1.2], 0.12, 0.09, 0x3a2618)),
    ...[-1, 1].flatMap((s) => [
      limb([0.5 * s, 1.1, 1.2], [1.05 * s, 1.55, 1.45], 0.14, 0.07, 0xeae0c4),
      limb([1.05 * s, 1.55, 1.45], [0.85 * s, 2.2, 1.55], 0.07, 0.005, 0xeae0c4),
      part(box(0.16, 0.2, 0.05), 0xff7a20, { x: 1.25 * s, y: 0.7, z: 1.12, glow: 1 }),
    ]),
    part(ball(0.34, 1, 0.95, 0.8), 0xeae0c4, { y: 1.42, z: 1.25 }),
    ...[-1, 1].map((s) => part(ball(0.08, 1, 1, 0.5, 0), 0x180c08, { x: 0.12 * s, y: 1.46, z: 1.52 })),
  ];
  const spike = [
    limb([0, 0, 0], [0, 1.25, 0], 0.15, 0.12, 0x6a4a30),
    part(cone(0.13, 0.35, 6), 0x7a5a3a, { y: 1.42 }),
    part(box(0.34, 0.09, 0.09), 0x4a3020, { y: 0.8 }),
  ];
  const totem = [
    limb([0, 0, 0], [0, 2.1, 0], 0.16, 0.13, 0x6a4428),
    ...[0.55, 1.15, 1.75].flatMap((y, i) => [
      part(box(0.42, 0.4, 0.36), [0xb0432c, 0xd89a30, 0x3a6a78][i], { y }),
      ...[-1, 1].map((s) => part(box(0.08, 0.06, 0.04), 0xf4ead0, { x: 0.1 * s, y: y + 0.07, z: 0.19, glow: 0.3 })),
      part(box(0.2, 0.05, 0.04), 0x180c08, { y: y - 0.09, z: 0.19 }),
    ]),
    ...[-1, 1].map((s) => limb([0.15 * s, 2.0, 0], [0.55 * s, 2.4, 0], 0.07, 0.01, 0xeae0c4)),
  ];
  const bonfire = [
    ...[0, 1, 2, 3, 4].map((i) => limb([Math.cos(i * 1.257) * 0.42, 0.02, Math.sin(i * 1.257) * 0.42], [0, 0.42, 0], 0.07, 0.05, 0x3a2618)),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => part(ball(0.12, 1, 0.7, 1, 0), 0x77726a, { x: Math.cos(i * 0.785) * 0.55, y: 0.06, z: Math.sin(i * 0.785) * 0.55 })),
    part(cone(0.27, 0.75, 7), 0xff7a1a, { y: 0.5, glow: 1 }),
    part(cone(0.14, 0.5, 6), 0xffd040, { y: 0.55, glow: 1 }),
  ];
  const drum = [
    part(cyl(0.34, 0.28, 0.5, 10), 0x8a4a2a, { y: 0.4 }),
    part(cyl(0.36, 0.36, 0.05, 10), 0xe8d8b0, { y: 0.67 }),
    ...[-0.2, 0.2].map((x) => part(box(0.07, 0.18, 0.07), 0x4a3020, { x, y: 0.09 })),
  ];

  // ---- Người Lùn
  const stone_gate = [
    part(box(5.6, 3.4, 1.8), 0x7c7a78, { y: 1.7, z: -0.6 }),
    part(cyl(0.05, 3.4, 1.5, 4).rotateY(Math.PI / 4).scale(1.2, 1, 0.55), 0x66645f, { y: 4.1, z: -0.6 }),
    part(box(1.7, 2.1, 0.2), 0x241a12, { y: 1.05, z: 0.34 }),
    part(box(0.06, 2.0, 0.06), 0xd8a030, { y: 1.05, z: 0.47 }),
    part(box(2.4, 0.35, 0.3), 0x9a9690, { y: 2.35, z: 0.4 }),
    part(new THREE.OctahedronGeometry(0.28, 0), 0x60d8ff, { y: 2.95, z: 0.45, glow: 0.4 }),
    ...[-1, 1].flatMap((s) => [
      // tượng người lùn gác cổng
      part(box(1.0, 0.5, 0.9), 0x8a8880, { x: 2.0 * s, y: 0.25, z: 0.65 }),
      part(cyl(0.26, 0.38, 1.0, 8), 0xa29e94, { x: 2.0 * s, y: 1.0, z: 0.65 }),
      part(ball(0.27), 0xa29e94, { x: 2.0 * s, y: 1.72, z: 0.65 }),
      part(cone(0.22, 0.55, 7).rotateX(Math.PI), 0x8a867c, { x: 2.0 * s, y: 1.38, z: 0.9 }),
      part(box(0.1, 1.7, 0.1), 0x6a6862, { x: 1.55 * s, y: 1.35, z: 0.9 }),
      part(box(0.42, 0.3, 0.12), 0x6a6862, { x: 1.55 * s, y: 2.15, z: 0.9 }),
      part(box(0.2, 0.34, 0.06), 0xffa030, { x: 1.2 * s, y: 1.4, z: 0.32, glow: 1 }),
    ]),
  ];
  const stone_house = [
    part(box(1.5, 0.75, 1.15), 0x8e8a84, { y: 0.37 }),
    part(ball(0.9, 1.05, 0.62, 0.85), 0x5f6b58, { y: 0.78 }),
    part(box(0.38, 0.5, 0.06), 0x5a3a20, { y: 0.25, z: 0.58 }),
    ...[-0.48, 0.48].map((x) => part(cyl(0.13, 0.13, 0.06, 8), 0x4a3020, { x, y: 0.45, z: 0.58, rx: Math.PI / 2, glow: 1 })),
    part(box(0.24, 0.65, 0.24), 0x6a6660, { x: 0.45, y: 1.25, z: -0.2 }),
  ];
  const forge = [
    part(box(1.3, 0.7, 0.9), 0x6a6660, { y: 0.35 }),
    part(box(0.55, 0.34, 0.06), 0xff6a10, { y: 0.33, z: 0.46, glow: 1 }),
    part(cyl(0.2, 0.32, 1.3, 6), 0x5a5650, { y: 1.3 }),
    part(box(0.34, 0.22, 0.2), 0x33363c, { x: 0.15, y: 0.12, z: 0.95 }),
    part(box(0.52, 0.1, 0.22), 0x4a4e56, { x: 0.15, y: 0.29, z: 0.95 }),
  ];
  const minecart = [
    part(box(0.7, 0.34, 0.46), 0x5a4030, { y: 0.34 }),
    ...[-0.22, 0.22].flatMap((x) => [-0.25, 0.25].map((z) => part(cyl(0.11, 0.11, 0.05, 8), 0x33363c, { x, y: 0.11, z, rx: Math.PI / 2 }))),
    ...[[-0.18, 0.05], [0.12, -0.08], [0.02, 0.1], [0.22, 0.08]].map(([x, z], i) => part(new THREE.OctahedronGeometry(0.13, 0), i % 2 ? 0xe8c040 : 0x70d0f0, { x, y: 0.56, z, glow: 0.2 })),
    ...[-0.2, 0.2].map((z) => part(box(2.6, 0.03, 0.04), 0x8a8e96, { y: 0.02, z })),
  ];

  // ---- Người Cá
  const shell_dome = [
    part(cyl(1.25, 1.7, 1.1, 9), 0x9a8c7c, { y: -0.15 }),
    part(ball(0.9, 1, 0.78, 1, 2), 0xffffff, { y: 0.55, tint: 1 }),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = (i / 8) * 6.2832;
      return limb([Math.cos(a) * 0.9, 0.5, Math.sin(a) * 0.9], [0, 1.38, 0], 0.045, 0.02, 0xfff2e8);
    }),
    part(ball(0.17), 0xfff8f0, { y: 1.48, glow: 0.35 }),
    part(ball(0.34, 0.9, 1.1, 0.4), 0x1c3c50, { y: 0.5, z: 0.76 }),
    ...[-0.55, 0.55].map((x) => part(ball(0.11), 0x9af0ff, { x, y: 0.62, z: 0.68, glow: 0.45 })),
  ];
  const coral = [];
  const tones = [0xff6a7a, 0xff9a48, 0xc86ae0, 0xffd058, 0x48d0b0];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996, r = 0.15 + (i % 3) * 0.28;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r, top = 0.35 + rnd() * 0.55;
    coral.push(limb([bx, -0.35, bz], [bx * 1.25, top * 0.55, bz * 1.25], 0.085, 0.05, tones[i % 5]));
    coral.push(limb([bx * 1.25, top * 0.55, bz * 1.25], [bx * 1.25 + 0.18, top, bz * 1.25], 0.045, 0.02, tones[i % 5]));
    coral.push(limb([bx * 1.25, top * 0.55, bz * 1.25], [bx * 1.25 - 0.14, top * 0.9, bz * 1.25 + 0.12], 0.04, 0.02, tones[i % 5]));
  }
  const sea_rock = [part(ball(0.62, 1.25, 0.62, 1, 1), 0x8a8478, { y: 0.02 })];

  // ---- Tiên Nấm
  const mushroom_house = [
    limb([0, 0, 0], [0, 1.15, 0], 0.55, 0.42, 0xf0e8d4, {}, 10),
    part(new THREE.SphereGeometry(1.25, 14, 7, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.85, 1), 0xffffff, { y: 1.05, tint: 1 }),
    part(cyl(1.25, 0.55, 0.14, 14), 0xd8c8b0, { y: 1.0 }),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = i * 2.39996, e = 0.35 + (i % 4) * 0.27;
      return part(ball(0.12 + (i % 3) * 0.03, 1, 0.5, 1, 0), 0xfff6e8, { x: Math.cos(a) * Math.cos(e) * 1.24, y: 1.06 + Math.sin(e) * 1.06, z: Math.sin(a) * Math.cos(e) * 1.24 });
    }),
    part(ball(0.24, 0.9, 1.35, 0.35), 0x5a3a20, { y: 0.28, z: 0.52 }),
    ...[-0.36, 0.36].map((x) => part(ball(0.11, 1, 1, 0.5), 0x6a4a20, { x, y: 0.66, z: 0.4, glow: 1 })),
  ];
  const glowshroom = [];
  for (const [x, z, h, r] of [[0, 0, 0.7, 0.26], [0.34, 0.14, 0.42, 0.17], [-0.24, 0.26, 0.3, 0.13]]) {
    glowshroom.push(limb([x, 0, z], [x, h, z], 0.06, 0.045, 0xe8e0f0));
    glowshroom.push(part(new THREE.SphereGeometry(r, 9, 5, 0, 6.2832, 0, Math.PI / 2), 0xffffff, { x, y: h - 0.02, z, tint: 1, glow: 0.35 }));
  }

  // ---- Khổng Lồ: vòng đá cổ
  const menhir = [part(cyl(0.34, 0.55, 2.6, 5), 0x85827c, { y: 1.3 }), part(box(0.3, 0.5, 0.06), 0x80e0ff, { y: 1.6, z: 0.42, glow: 0.35 })];
  const lintel = [part(box(1, 0.434, 0.778), 0x77746e, { y: 0.217 })];
  const giant_fire = bonfire;

  // ---- Xà Nhân
  const snake_pillar = [
    part(box(0.6, 0.3, 0.6), 0xb08650, { y: 0.15 }),
    part(cyl(0.18, 0.24, 2.0, 8), 0xd8b078, { y: 1.2 }),
    ...Array.from({ length: 22 }, (_, i) => part(ball(0.11, 1, 0.8, 1, 0), 0x3a8a68, { x: Math.cos(i * 0.65) * 0.25, y: 0.4 + i * 0.085, z: Math.sin(i * 0.65) * 0.25 })),
    part(ball(0.22, 1, 0.8, 1.3), 0x3a8a68, { y: 2.4, z: 0.14 }),
    ...[-1, 1].map((s) => part(ball(0.05, 1, 1, 1, 0), 0xffd020, { x: 0.12 * s, y: 2.47, z: 0.36, glow: 0.45 })),
  ];
  const sand_dome = [
    part(cyl(0.85, 0.95, 0.65, 10), 0xdcb878, { y: 0.32 }),
    part(new THREE.SphereGeometry(0.85, 12, 6, 0, 6.2832, 0, Math.PI / 2), 0xffffff, { y: 0.64, tint: 1 }),
    part(cone(0.1, 0.4, 6), 0xe0b030, { y: 1.65 }),
    part(box(0.35, 0.5, 0.08), 0x3a2410, { y: 0.25, z: 0.92, glow: 1 }),
  ];
  const palm_pool = [part(cyl(2.4, 2.4, 0.08, 20), 0x2a9ab0, { y: 0.02 }), ...Array.from({ length: 20 }, (_, i) => part(ball(0.22, 1, 0.55, 1, 0), 0xc8a870, { x: Math.cos(i * 0.314) * 2.5, y: 0.08, z: Math.sin(i * 0.314) * 2.5 }))];

  const out = { world_tree, treehouse, elf_arch, crystal_lamp, hide_hut, war_hall, spike, totem, bonfire, drum, stone_gate, stone_house, forge, minecart, shell_dome, coral, sea_rock, mushroom_house, glowshroom, menhir, lintel, giant_fire, snake_pillar, sand_dome, palm_pool };
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, merge(v)]));
}

export const RACES = {
  elf: 'Tiên tộc',
  orc: 'Orc',
  dwarf: 'Người Lùn',
  mermaid: 'Người Cá',
  fairy: 'Tiên Nấm',
  giant: 'Khổng Lồ',
  lizard: 'Xà Nhân',
};

const VILLAGES = [
  { race: 'elf', name: 'Ngân Diệp Thành', at: [655, 205], r: 14 },
  { race: 'orc', name: 'Trại Huyết Nha', at: [190, 520], r: 12 },
  { race: 'dwarf', name: 'Thiết Sơn Sảnh', at: [610, 700], r: 10 },
  { race: 'mermaid', name: 'Thủy Cung San Hô', at: [1230, 610], r: 11, sea: true },
  { race: 'fairy', name: 'Làng Nấm Dạ Quang', at: [790, 345], r: 10 },
  { race: 'giant', name: 'Vòng Đá Cự Nhân', at: [345, 330], r: 11 },
  { race: 'lizard', name: 'Ốc đảo Xà Nhân', at: [1180, 300], r: 11 },
  { race: 'elf', name: 'Rừng Nguyệt Ảnh', at: [1000, 640], r: 14 },
  { race: 'orc', name: 'Trại Hắc Thạch', at: [160, 640], r: 12 },
  { race: 'dwarf', name: 'Lò Rèn Tuyết', at: [430, 275], r: 10 },
];

export function createRaces(settlements, details = {}) {
  const swaps = [];
  const detailMat = instancedMaterial({ roofLines: false });
  const people = peopleModels();
  const buildings = buildingSet();
  const group = new THREE.Group();
  const mat = instancedMaterial();
  const buildMat = instancedMaterial({ build: true });
  const BRICK = new Set(['stone_gate', 'stone_house', 'forge', 'sand_dome']);
  const kit = createSiteKit(settlements, buildings, group, (type) => (BRICK.has(type) ? buildMat : mat));
  const rnd = mulberry(5150);
  const { clearings, chimneys } = settlements;
  const places = [];
  const actors = []; // cư dân chuyển động

  // chỗ nước nông ven bờ cho người cá
  function seaSite(at) {
    const [ox, oz] = srcToWorld(...at);
    for (let i = 0; i < 6000; i++) {
      const d = Math.sqrt(i) * 3, a = i * 2.39996;
      const x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d;
      if (heightAt(x, z) < -0.5 && ring(x, z, 11).every(([px, pz]) => heightAt(px, pz) < -0.3)) return { x, z, top: 0, low: -1 };
    }
    return null;
  }

  const inhabit = (v, n, { rMin = 1.5, rMax = v.r - 2, colors, scale = 1.25, type = v.race, y = null, fly = 0, speed = 0.5 }) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.2832, d = rMin + Math.sqrt(rnd()) * (rMax - rMin);
      actors.push({
        type, v, x: v.x + Math.cos(a) * d, z: v.z + Math.sin(a) * d, y, fly,
        r: 0.5 + rnd() * 1.8, w: (rnd() < 0.5 ? -1 : 1) * (speed * (0.6 + rnd() * 0.8)),
        p: rnd() * 40, s: scale * (0.88 + rnd() * 0.24), c: colors[(rnd() * colors.length) | 0],
      });
    }
  };

  // mỗi tộc giữ lãnh thổ riêng: cách thị trấn và làng tộc khác để không chạm trán
  const apart = (x, z) =>
    settlements.sites.every((s) => Math.hypot(s.wx - x, s.wz - z) - s.radius > 150) &&
    places.every((p) => Math.hypot(p.wx - x, p.wz - z) > 320);

  for (const def of VILLAGES) {
    const site = def.sea ? seaSite(def.at) : kit.flatSite(def.at, def.r * 0.8, apart);
    if (!site) continue;
    const { x, z } = site;
    const v = { ...def, x, z };
    const h = kit.holder(x, z);
    const firstResident = actors.length;
    if (!def.sea) clearings.push({ x, z, r: def.r, noFarm: true });
    // đặt vật lên đúng mặt đất tại chỗ
    const on = (type, dx, dz, rot = 0, s = 1, color = 0xffffff, lift = 0) => h.add(type, x + dx, heightAt(x + dx, z + dz) - 0.08 + lift, z + dz, rot, s, color);
    const around = (type, n, radius, { s = 1, color = () => 0xffffff, face = true, start = 0, skip = null } = {}) => {
      for (let i = 0; i < n; i++) {
        const a = start + (i / n) * 6.2832;
        if (skip && skip(a)) continue;
        const dx = Math.cos(a) * radius, dz = Math.sin(a) * radius;
        if (def.sea || dry(x + dx, z + dz)) on(type, dx, dz, face ? Math.atan2(-dx, -dz) : rnd() * 6.3, s * (0.9 + rnd() * 0.2), color());
      }
    };
    const pick = (list) => () => list[(rnd() * list.length) | 0];
    const labelY = def.sea ? 0 : heightAt(x, z);

    if (def.race === 'elf') {
      on('world_tree', 0, 0, rnd() * 6, 1.15);
      around('treehouse', 7, 7.2, { s: 1.05 });
      around('treehouse', 5, 11.2, { s: 0.85, start: 0.5 });
      around('crystal_lamp', 18, 4.4);
      on('elf_arch', 0, def.r - 1, 0, 1.2);
      for (let i = 0; i < 60; i++) {
        const a = rnd() * 6.3, d = 3 + rnd() * (def.r - 3);
        on('glowshroom', Math.cos(a) * d, Math.sin(a) * d, rnd() * 6, 0.35 + rnd() * 0.3, pick([0x9af0ff, 0xc8a8ff, 0xa8ffc0])());
      }
      inhabit(v, 26, { colors: [0x3f9a6a, 0xeaf4e0, 0x6ab0c8, 0xb8d870] });
    } else if (def.race === 'orc') {
      on('war_hall', 0, -5.5, 0, 1.25);
      around('hide_hut', 9, 7.6, { color: pick([0x9a7048, 0x7a5838, 0xb08858]), skip: (a) => Math.abs(a - 4.712) < 0.7 });
      around('spike', 74, def.r, { face: false, skip: (a) => Math.abs(a - 1.571) < 0.2 });
      on('bonfire', 0, 0, 0, 1.7);
      around('drum', 4, 2.4);
      around('totem', 4, 4.2, { start: 0.785 });
      on('totem', -2.2, def.r + 0.6, 0, 1.4);
      on('totem', 2.2, def.r + 0.6, 0, 1.4);
      chimneys.push({ x, y: heightAt(x, z) + 1.4, z, p: rnd() * 9 });
      inhabit(v, 24, { colors: [0x6a3a28, 0x4a4a52, 0x8a2a20, 0x5a4a28] });
      inhabit(v, 6, { type: 'warg', rMin: 5, colors: [0xffffff], scale: 1.4, speed: 0.9 });
    } else if (def.race === 'dwarf') {
      on('stone_gate', 0, -6.5, 0, 1.2);
      around('stone_house', 7, 6.4, { skip: (a) => Math.abs(a - 4.712) < 0.8 });
      around('forge', 3, 3.2, { start: 0.3 });
      for (let i = 0; i < 4; i++) on('minecart', -3.5 + i * 2.4, 2.8 + (i % 2) * 1.4, 0.3 * i, 1);
      around('crystal_lamp', 8, 8.8);
      for (const [dx, dz] of ring(0, 0, 3.2, 3)) chimneys.push({ x: x + dx, y: heightAt(x + dx, z + dz) + 2.1, z: z + dz, p: rnd() * 9 });
      inhabit(v, 24, { colors: [0x8a3a28, 0x3a5a7a, 0x6a6a30, 0x5a4a6a], scale: 1.3, speed: 0.4 });
    } else if (def.race === 'mermaid') {
      h.add('shell_dome', x, 0.1, z, 0, 1.9, 0xf8c8d8);
      for (const [dx, dz] of ring(x, z, 6.5, 7)) h.add('shell_dome', dx, 0, dz, Math.atan2(x - dx, z - dz), 0.8 + rnd() * 0.4, pick([0xf8c8d8, 0xc8e8f0, 0xe8d0f8, 0xfff0d0])());
      for (let i = 0; i < 90; i++) {
        const a = rnd() * 6.3, d = 3 + rnd() * 10;
        h.add('coral', x + Math.cos(a) * d, 0.02, z + Math.sin(a) * d, rnd() * 6, 0.5 + rnd() * 0.7);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283 + 0.2, px = x + Math.cos(a) * 3.8, pz = z + Math.sin(a) * 3.8;
        h.add('sea_rock', px, 0, pz, rnd() * 6, 0.8);
        actors.push({ type: 'mermaid', v, x: px, z: pz, y: 0.3, r: 0, w: 0, p: rnd() * 40, s: 1.5, c: pick([0xe0507a, 0x50a0e0, 0xf0b030, 0x9a60d0, 0x30b080])(), sit: Math.atan2(-Math.sin(a), Math.cos(a)) });
      }
      for (let i = 0; i < 16; i++) actors.push({ type: 'mermaid', v, x, z, y: 0, r: 5 + rnd() * 6, w: (rnd() < 0.5 ? -1 : 1) * (0.14 + rnd() * 0.1), p: rnd() * 40, s: 1.4, c: pick([0xe0507a, 0x50a0e0, 0xf0b030, 0x9a60d0])(), swim: true });
    } else if (def.race === 'fairy') {
      on('mushroom_house', 0, 0, 0, 2.1, 0xd83a48);
      around('mushroom_house', 8, 5.4, { color: pick([0xd83a48, 0xe88a30, 0x8a4ac0, 0x3a90c8, 0xe86a98]) });
      for (let i = 0; i < 130; i++) {
        const a = rnd() * 6.3, d = 2 + rnd() * (def.r - 1.5);
        on('glowshroom', Math.cos(a) * d, Math.sin(a) * d, rnd() * 6, 0.35 + rnd() * rnd() * 1.4, pick([0x60e8ff, 0xff80d0, 0xb080ff, 0x80ffa0, 0xffd060])());
      }
      inhabit(v, 70, { colors: [0xff90c0, 0x90d0ff, 0xc0ff90, 0xffe080], fly: 2.4, scale: 1.1, speed: 0.7 });
    } else if (def.race === 'giant') {
      // Mỗi cặp trụ có thể khác độ cao, gác thanh ngang theo hai đỉnh thực tế.
      const tops = [];
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * 6.2832, dx = 7.2 * Math.cos(a), dz = 7.2 * Math.sin(a);
        if (!dry(x + dx, z + dz)) continue;
        const scale = 1.15 * (.9 + rnd() * .2);
        on('menhir', dx, dz, Math.atan2(-dx, -dz), scale);
        tops[i] = new THREE.Vector3(x + dx, heightAt(x + dx, z + dz) - .08 + scale * 2.6, z + dz);
      }
      for (let i = 0; i < 10; i += 2) {
        const a = tops[i], b = tops[i + 1];
        if (!a || !b) continue;
        const mid = a.clone().lerp(b, .5), d = b.clone().sub(a);
        h.add('lintel', mid.x, mid.y - .06, mid.z, Math.atan2(-d.z, d.x), d.length() + .86,
          0xffffff, 1.2, 1.2, Math.atan2(d.y, Math.hypot(d.x, d.z)));
      }
      on('giant_fire', 0, 0, 0, 2.6);
      chimneys.push({ x, y: heightAt(x, z) + 2.2, z, p: rnd() * 9 });
      inhabit(v, 5, { colors: [0x6a5a48, 0x4a5a68, 0x7a4a38], scale: 5, speed: 0.16, rMin: 3, rMax: 9 });
    } else if (def.race === 'lizard') {
      on('palm_pool', 0, 0, 0, 1.1, 0xffffff, 0.12);
      around('sand_dome', 8, 6.8, { color: pick([0xc86a30, 0x3a8a88, 0xd8a040, 0x8a3a30]) });
      around('snake_pillar', 6, 4.2, { s: 1.15, start: 0.4 });
      around('crystal_lamp', 6, 9.2);
      inhabit(v, 22, { colors: [0xc89040, 0x8a3a30, 0x2a6a70, 0xe0c080], rMin: 3.2 });
    }
    const village = h.build();
    fitVillagePaths(village, actors.slice(firstResident), 2731 + places.length);
    for (const mesh of village.children) {
      const near = details[mesh.name];
      if (!near) continue;
      swaps.push({ mesh, near, far: mesh.geometry, farMat: mesh.material });
    }
    places.push({ name: v.name, race: RACES[v.race], wx: x, wz: z, wy: Math.max(labelY, 0), view: [v.race === 'elf' ? 11 : 8, v.race === 'elf' ? 26 : 19, 0] });
  }

  const meshes = Object.fromEntries(Object.entries(people).map(([k, g]) => [k, kit.mover(g, mat, actors.filter((a) => a.type === k).length)]));

  function update(time, camera) {
    const cam = camera.position;
    kit.cull(cam);
    // Dùng chung ma trận, màu và vị trí. Hai ngưỡng tránh đổi mẫu liên tục ở ranh giới.
    for (const { mesh, near, far, farMat } of swaps) {
      const active = mesh.geometry === near;
      const dist = mesh.boundingSphere.center.distanceTo(cam) - mesh.boundingSphere.radius;
      const close = mesh.parent.visible && dist < (active ? 82 : 68);
      if (close === active) continue;
      mesh.geometry = close ? near : far;
      mesh.material = close ? detailMat : farMat;
      mesh.computeBoundingSphere();
    }
    kit.begin();
    for (const a of actors) {
      if (Math.abs(a.v.x - cam.x) > 170 || Math.abs(a.v.z - cam.z) > 170) continue;
      const mesh = meshes[a.type];
      if (a.sit !== undefined) {
        kit.put(mesh, a.x, a.y + Math.sin(time * 1.2 + a.p) * 0.015, a.z, a.sit + Math.sin(time * 0.4 + a.p) * 0.3, a.s, a.c);
        continue;
      }
      // đi một vòng nhỏ, thỉnh thoảng dừng lại
      const t = time + a.p;
      const moved = a.swim || a.fly ? t : t + Math.sin(t * 0.45) * 1.9;
      const ang = (moved * a.w) / Math.max(a.r, 1) + a.p;
      const px = a.x + Math.cos(ang) * a.r, pz = a.z + Math.sin(ang) * a.r;
      const dir = Math.sign(a.w) || 1;
      const yaw = Math.atan2(-Math.cos(ang) * dir, -Math.sin(ang) * dir);
      if (a.swim) {
        const leap = Math.sin(t * 0.9);
        kit.put(mesh, px, -0.2 + Math.max(0, leap) * 0.75, pz, yaw, a.s, a.c, Math.cos(t * 0.9) * (leap > 0 ? 0.9 : 0.2));
      } else if (a.fly) {
        const py = heightAt(px, pz) + 0.7 + (a.p % a.fly) + Math.sin(t * 2.3) * 0.18;
        kit.put(mesh, px, py, pz, yaw, a.s * (1 + Math.sin(time * 22 + a.p) * 0.05), a.c, 0, Math.sin(time * 3 + a.p) * 0.2);
      } else {
        const walking = 1 + Math.cos(t * 0.45) * 0.85;
        const hop = Math.abs(Math.sin(moved * (a.type === 'giant' ? 1.6 : 6))) * (a.type === 'giant' ? 0.14 : 0.035) * walking;
        kit.put(mesh, px, heightAt(px, pz) + hop - 0.02, pz, yaw, a.s, a.c);
      }
    }
    kit.end();
  }

  return { group, places, update, actors };
}
