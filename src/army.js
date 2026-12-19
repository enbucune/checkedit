// Quân đội và cấp bậc theo quy hoạch vương quốc (docs/vuong-quoc.md mục 4).
// Đọc vị trí tính sẵn từ realm (planKingdoms), không tự chọn tọa độ.
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';
import { part, merge, instancedMaterial } from './models.js';
import { ja } from './ja.js';

export const TILE_SIZE = 96;
export const TILE_CULL_DIST = 900;
export const ANIM_DIST = 600;
export const MAX_SOLDIERS = 1500;

const TAU = Math.PI * 2;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const ball = (r, sx = 1, sy = 1, sz = 1, d = 1) => new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz);
const hipRoof = (w, h, d) => cyl(0.28, 0.72, h, 4).rotateY(Math.PI / 4).scale(w, 1, d);

// Kiểm tra điểm có nằm trên nước hoặc biển hay không (chỉ chiến thuyền được đặt trên nước)
export function isWater(x, z) {
  return heightAt(x, z) < 0.4 || masksAt(x, z).river > 0.15;
}

// Chuyển đổi hướng (dx, dz) sang góc quay Y cho mô hình mặt quay về +Z
const yawOf = (dx, dz) => Math.atan2(dx, dz);

// Tra màu và tên hai vương quốc ở hai bên biên ải
export function resolvePassKingdoms(pass, kingdoms) {
  const [rA, rB] = pass.regions ?? [0, 0];
  const kA = kingdoms.find((k) => k.region === rA) ?? null;
  const kB = kingdoms.find((k) => k.region === rB) ?? null;
  return {
    kA,
    kB,
    colorA: kA?.color ?? 0xc0392b,
    colorB: kB?.color ?? 0x2e6da4,
    nameA: ja(kA?.name ?? '境'),
    nameB: ja(kB?.name ?? '外'),
  };
}

// ---- Bộ hình học quân sự chi tiết (mặt trước quay về +Z)
export function armyModels() {
  // Hàng rào gỗ đại doanh (dài 4 đơn vị dọc trục X)
  const palisade = merge([
    part(box(4.0, 0.35, 0.5), 0x6f685c, { y: 0.17 }),
    ...[-1.6, -0.8, 0, 0.8, 1.6].flatMap((x) => [
      part(cyl(0.14, 0.16, 2.2, 6), 0x5c3d24, { x, y: 1.2 }),
      part(cone(0.15, 0.45, 6), 0x744f30, { x, y: 2.52 }),
    ]),
    part(box(4.0, 0.16, 0.22), 0x48301c, { y: 0.85 }),
    part(box(4.0, 0.16, 0.22), 0x48301c, { y: 1.75 }),
  ]);

  // Tháp canh gỗ đá 4 góc & cổng trại
  const watchtower = merge([
    part(box(2.2, 0.5, 2.2), 0x7d7569, { y: 0.25 }),
    ...[-0.8, 0.8].flatMap((x) => [-0.8, 0.8].map((z) => part(cyl(0.12, 0.14, 3.2, 6), 0x583a22, { x, y: 1.85, z }))),
    part(box(2.4, 0.22, 2.4), 0x6b472a, { y: 3.1 }),
    ...[-1.05, 1.05].map((z) => part(box(2.3, 0.55, 0.16), 0x5c3d24, { y: 3.45, z })),
    ...[-1.05, 1.05].map((x) => part(box(0.16, 0.55, 2.1), 0x5c3d24, { x, y: 3.45 })),
    ...[-0.85, 0.85].flatMap((x) => [-0.85, 0.85].map((z) => part(cyl(0.08, 0.08, 1.2, 5), 0x4a301c, { x, y: 4.1, z }))),
    part(hipRoof(2.8, 0.85, 2.8), 0xffffff, { y: 4.85, tint: 1 }),
    part(box(0.24, 0.34, 0.24), 0xff8c2a, { y: 2.75, z: 1.15, glow: 1 }),
  ]);

  // Đoạn tường đá biên ải chắn đường
  const passWall = merge([
    part(box(4.2, 2.6, 1.3), 0x8d8578, { y: 1.3 }),
    part(box(4.2, 0.25, 1.5), 0x766f64, { y: 0.12 }),
    ...[-1.5, -0.5, 0.5, 1.5].map((x) => part(box(0.55, 0.55, 0.35), 0x9c9486, { x, y: 2.85, z: 0.45 })),
    ...[-1.5, -0.5, 0.5, 1.5].map((x) => part(box(0.55, 0.55, 0.35), 0x9c9486, { x, y: 2.85, z: -0.45 })),
  ]);

  // Cổng quan ải hai tầng bắc ngang đường (lối đi rộng 4.2)
  const passGate = merge([
    ...[-2.8, 2.8].map((x) => part(box(1.6, 3.2, 1.8), 0x857d70, { x, y: 1.6 })),
    part(box(7.2, 0.9, 1.9), 0x7a7266, { y: 3.4 }),
    part(box(4.8, 1.2, 1.6), 0x6c3224, { y: 4.45 }),
    part(hipRoof(6.2, 1.15, 2.6), 0xffffff, { y: 5.45, tint: 1 }),
    part(box(1.4, 0.35, 0.15), 0xe0b030, { y: 3.45, z: 0.98, glow: 0.3 }),
    ...[-2.2, 2.2].flatMap((x) => [
      part(box(0.24, 0.36, 0.24), 0xff8024, { x, y: 2.6, z: 1.05, glow: 1 }),
      part(box(0.24, 0.36, 0.24), 0xff8024, { x, y: 2.6, z: -1.05, glow: 1 }),
    ]),
  ]);

  // Lều tướng lớn (trướng soái)
  const generalTent = merge([
    part(cyl(3.3, 3.6, 0.3, 8), 0x8a8274, { y: 0.15 }),
    part(cyl(2.6, 3.0, 1.8, 8), 0xdfd4bc, { y: 1.2 }),
    part(cone(3.4, 1.8, 8), 0xffffff, { y: 3.0, tint: 1 }),
    part(cyl(0.08, 0.1, 1.1, 6), 0x5a3a20, { y: 4.2 }),
    part(ball(0.22), 0xe8bc38, { y: 4.8 }),
    part(box(1.3, 1.4, 0.15), 0x3b2618, { y: 0.9, z: 2.85 }),
    ...[-0.9, 0.9].map((x) => part(box(0.32, 1.5, 0.18), 0xc0392b, { x, y: 1.05, z: 2.82 })),
  ]);

  // Lều sĩ quan
  const officerTent = merge([
    part(cyl(1.15, 1.35, 1.05, 6), 0xded2b8, { y: 0.52 }),
    part(cone(1.55, 1.1, 6), 0xffffff, { y: 1.6, tint: 1 }),
    part(cyl(0.04, 0.05, 0.55, 5), 0x4a321e, { y: 2.35 }),
    part(box(0.45, 0.28, 0.04), 0xe0b030, { x: 0.24, y: 2.5 }),
    part(box(0.65, 0.85, 0.1), 0x3a281a, { y: 0.44, z: 1.22 }),
  ]);

  // Nhà lính dài (doanh trại)
  const longBarrack = merge([
    part(box(6.4, 0.3, 2.8), 0x888074, { y: 0.15 }),
    part(box(6.0, 1.3, 2.4), 0x8c6d4d, { y: 0.95 }),
    part(hipRoof(6.8, 0.9, 3.1), 0xffffff, { y: 2.05, tint: 1 }),
    ...[-2.1, -0.7, 0.7, 2.1].map((x) => part(box(0.42, 0.55, 0.06), 0x4a3020, { x, y: 0.95, z: 1.22, glow: 1 })),
    part(box(0.8, 1.05, 0.08), 0x3b2618, { y: 0.68, z: 1.22 }),
  ]);

  // Kho lương thực
  const granary = merge([
    part(box(3.4, 0.4, 2.6), 0x7d7569, { y: 0.2 }),
    ...[-1.3, 0, 1.3].flatMap((x) => [-0.9, 0.9].map((z) => part(box(0.24, 0.4, 0.24), 0x5c3d24, { x, y: 0.5, z }))),
    part(box(3.2, 1.4, 2.3), 0x9b7a52, { y: 1.4 }),
    part(hipRoof(3.8, 0.85, 2.8), 0x6b4528, { y: 2.52 }),
    part(box(0.9, 1.0, 0.1), 0x4a301c, { y: 1.2, z: 1.18 }),
  ]);

  // Chuồng ngựa mái nghiêng mở mặt trước
  const stable = merge([
    part(box(5.4, 0.16, 2.6), 0x8a7254, { y: 0.08 }),
    part(box(5.2, 1.4, 0.18), 0x6e4b2c, { y: 0.8, z: -1.15 }),
    ...[-2.5, -0.85, 0.85, 2.5].map((x) => part(box(0.16, 1.5, 0.16), 0x583a22, { x, y: 0.85, z: 1.15 })),
    part(box(5.6, 0.22, 2.9), 0x7b5636, { y: 1.75, rx: 0.18 }),
    part(box(5.0, 0.35, 0.35), 0xc8a452, { y: 0.32, z: -0.75 }),
  ]);

  // Ngựa chiến
  const horse = merge([
    part(box(0.46, 0.48, 1.05), 0x6a3c20, { y: 0.82 }),
    part(box(0.28, 0.48, 0.32), 0x5e341b, { y: 1.15, z: 0.48, rx: 0.35 }),
    part(box(0.24, 0.24, 0.42), 0x6a3c20, { y: 1.32, z: 0.72, rx: 0.25 }),
    ...[-0.16, 0.16].flatMap((x) => [-0.38, 0.38].map((z) => part(cyl(0.055, 0.04, 0.62, 5), 0x522d16, { x, y: 0.31, z }))),
    part(box(0.08, 0.45, 0.12), 0x261810, { y: 0.72, z: -0.58, rx: -0.35 }),
    part(box(0.5, 0.14, 0.46), 0xffffff, { y: 1.08, tint: 1 }),
  ]);

  // Bia tập bắn cung
  const target = merge([
    ...[-0.3, 0.3].map((x) => part(box(0.08, 0.9, 0.08), 0x5a3c24, { x, y: 0.45 })),
    part(cyl(0.52, 0.52, 0.12, 14), 0xeadcb8, { y: 1.05, rx: Math.PI / 2 }),
    part(cyl(0.32, 0.32, 0.14, 12), 0xc0392b, { y: 1.05, rx: Math.PI / 2 }),
    part(cyl(0.12, 0.12, 0.16, 8), 0xe0b030, { y: 1.05, rx: Math.PI / 2 }),
  ]);

  // Giá vũ khí (giáo & khiên)
  const rack = merge([
    part(box(1.5, 0.09, 0.1), 0x5a3c24, { y: 0.78 }),
    ...[-0.68, 0.68].map((x) => part(box(0.09, 0.78, 0.09), 0x5a3c24, { x, y: 0.39 })),
    ...[-0.45, -0.15, 0.15, 0.45].flatMap((x) => [
      part(cyl(0.025, 0.025, 1.35, 5), 0x7a5a3a, { x, y: 0.7, z: 0.08 }),
      part(cone(0.05, 0.2, 4), 0xd0d5dc, { x, y: 1.45, z: 0.08 }),
    ]),
  ]);

  // Cờ hiệu đơn vị / cờ soái (nhuộm màu vương quốc)
  const banner = merge([
    part(cyl(0.045, 0.06, 3.4, 6), 0x4a3525, { y: 1.7 }),
    part(box(0.9, 0.06, 0.06), 0x4a3525, { x: 0.45, y: 3.15 }),
    part(box(0.82, 1.7, 0.04), 0xffffff, { x: 0.46, y: 2.28, tint: 1 }),
    part(box(0.3, 0.3, 0.06), 0xe8bc38, { x: 0.46, y: 2.45 }),
    part(cone(0.08, 0.26, 4), 0xe0b030, { y: 3.52 }),
  ]);

  // Tháp lửa hiệu bằng đá có chậu than
  const beaconTower = merge([
    part(cyl(0.85, 1.25, 2.5, 8), 0x948c80, { y: 1.25 }),
    part(cyl(1.05, 0.9, 0.35, 8), 0x827a6f, { y: 2.6 }),
    ...Array.from({ length: 8 }, (_, i) =>
      part(box(0.28, 0.3, 0.2), 0x827a6f, { x: Math.cos((i / 8) * TAU) * 0.92, y: 2.9, z: Math.sin((i / 8) * TAU) * 0.92 }),
    ),
    part(cyl(0.55, 0.36, 0.35, 8), 0x3b3530, { y: 2.85 }),
  ]);

  // Ngọn lửa phong hỏa (chỉ hiện ban đêm)
  const beaconFire = merge([
    part(cone(0.45, 1.05, 7), 0xff6218, { y: 0.5, glow: 0.45 }),
    part(cone(0.28, 0.8, 6), 0xffb830, { x: 0.06, y: 0.65, glow: 0.45 }),
    part(cone(0.22, 0.65, 5), 0xffea70, { x: -0.05, y: 0.55, glow: 0.45 }),
  ]);

  // Cầu tàu thủy trại
  const jetty = merge([
    part(box(2.6, 0.24, 3.6), 0x7c5838, { y: 0.55 }),
    ...[-1.05, 1.05].flatMap((x) => [-1.4, 0, 1.4].map((z) => part(cyl(0.11, 0.13, 1.3, 6), 0x4e3520, { x, y: 0.1, z }))),
    ...[-1.05, 1.05].map((x) => part(cyl(0.12, 0.12, 0.45, 6), 0x3b2616, { x, y: 0.88, z: 1.5 })),
  ]);

  // Nhà thuyền thủy trại
  const boathouse = merge([
    part(box(4.6, 0.4, 5.2), 0x787066, { y: 0.2 }),
    part(box(4.2, 1.7, 4.8), 0x7a593a, { y: 1.25 }),
    part(hipRoof(5.2, 1.05, 5.6), 0xffffff, { y: 2.6, tint: 1 }),
    part(box(2.4, 1.3, 0.15), 0x261a12, { y: 0.9, z: 2.42 }),
    part(box(0.24, 0.34, 0.24), 0xff9030, { x: 1.5, y: 1.8, z: 2.5, glow: 1 }),
  ]);

  // Chiến thuyền (mũi tàu quay về +Z)
  const warship = merge([
    part(box(1.5, 0.72, 4.4), 0x5c3b24, { y: 0.38 }),
    part(cone(0.75, 1.3, 4).rotateX(Math.PI / 2).scale(1.1, 0.6, 1), 0x4a2e1c, { y: 0.42, z: 2.75 }),
    part(box(1.35, 0.62, 1.15), 0x6e472b, { y: 0.98, z: -1.6 }),
    part(hipRoof(1.6, 0.35, 1.45), 0x7c3422, { y: 1.46, z: -1.6 }),
    ...[-0.9, 0.35, 1.55].flatMap((z, i) => [
      part(cyl(0.05, 0.06, 2.7 - i * 0.25, 5), 0x3b2618, { y: 1.95 - i * 0.12, z }),
      part(box(1.35, 1.45 - i * 0.15, 0.07), 0xffffff, { y: 2.02 - i * 0.14, z: z + 0.06, tint: 1 }),
    ]),
    ...[-1.1, -0.35, 0.4, 1.15].flatMap((z) => [-0.78, 0.78].map((x) => part(cyl(0.22, 0.22, 0.07, 8), 0xd4aa42, { x, y: 0.62, z, ry: Math.PI / 2 }))),
  ]);

  // ---- Binh lính & cấp bậc (mặt quay về +Z)
  const legs = (c) => [-0.07, 0.07].map((x) => part(cyl(0.042, 0.034, 0.26, 5), c, { x, y: 0.13 }));

  // Lính thường (áo màu vương quốc, mũ sắt, giáo + khiên)
  const soldier = merge([
    ...legs(0x30343c),
    part(cyl(0.11, 0.13, 0.34, 7), 0xffffff, { y: 0.43, tint: 1 }),
    part(box(0.22, 0.2, 0.18), 0x6f7580, { y: 0.46 }),
    part(ball(0.08), 0xe8b98c, { y: 0.68 }),
    part(cone(0.12, 0.14, 8), 0x8e959e, { y: 0.78 }),
    part(cyl(0.02, 0.02, 1.1, 5), 0x5a3c24, { x: 0.16, y: 0.62, z: 0.06 }),
    part(cone(0.045, 0.18, 4), 0xdce0e6, { x: 0.16, y: 1.24, z: 0.06 }),
    part(cyl(0.13, 0.13, 0.04, 8), 0xffffff, { x: -0.17, y: 0.44, z: 0.04, ry: Math.PI / 2, tint: 1 }),
  ]);

  // Cấm quân (giáp vàng hoàng gia, áo choàng đỏ, kích dài)
  const imperialGuard = merge([
    ...legs(0x3a2a1c),
    part(cyl(0.12, 0.14, 0.36, 7), 0xe8bc38, { y: 0.44 }),
    part(box(0.25, 0.22, 0.2), 0xf0cc52, { y: 0.47 }),
    part(box(0.2, 0.36, 0.05), 0xb81d18, { y: 0.42, z: -0.13 }),
    part(ball(0.085), 0xe8b98c, { y: 0.7 }),
    part(cone(0.13, 0.15, 8), 0xe8bc38, { y: 0.8 }),
    part(cone(0.04, 0.16, 6), 0xd82820, { y: 0.92 }),
    part(cyl(0.022, 0.022, 1.25, 5), 0x6a4424, { x: 0.17, y: 0.7, z: 0.07 }),
    part(cone(0.055, 0.22, 4), 0xf5d660, { x: 0.17, y: 1.4, z: 0.07 }),
    part(cyl(0.14, 0.14, 0.045, 8), 0xe8bc38, { x: -0.18, y: 0.45, z: 0.05, ry: Math.PI / 2 }),
  ]);

  // Sĩ quan (mũ có chỏm lông cao, áo giáp sẫm + kiếm)
  const officer = merge([
    ...legs(0x282b33),
    part(cyl(0.12, 0.14, 0.35, 7), 0xffffff, { y: 0.43, tint: 1 }),
    part(box(0.24, 0.22, 0.19), 0x4b505a, { y: 0.47 }),
    part(box(0.2, 0.34, 0.05), 0xa82820, { y: 0.42, z: -0.12 }),
    part(ball(0.085), 0xe8b98c, { y: 0.69 }),
    part(cone(0.13, 0.15, 8), 0xc8a038, { y: 0.79 }),
    part(box(0.05, 0.22, 0.22), 0xd82820, { y: 0.93, z: -0.02 }),
    part(box(0.03, 0.58, 0.05), 0xdce0e6, { x: 0.17, y: 0.65, z: 0.15, rx: -0.45 }),
  ]);

  // Cung thủ (ống tên sau lưng, cung cong phía trước)
  const archer = merge([
    ...legs(0x3a3228),
    part(cyl(0.1, 0.12, 0.34, 7), 0xffffff, { y: 0.42, tint: 1 }),
    part(box(0.18, 0.22, 0.14), 0x6e4e32, { y: 0.44 }),
    part(cyl(0.04, 0.04, 0.28, 6), 0x5a3a20, { x: -0.06, y: 0.52, z: -0.11, rx: 0.25 }),
    part(ball(0.08), 0xe8b98c, { y: 0.67 }),
    part(cone(0.11, 0.11, 7), 0x5c4a38, { y: 0.75 }),
    part(new THREE.TorusGeometry(0.24, 0.022, 5, 10, Math.PI), 0x7c4f28, { x: 0.12, y: 0.48, z: 0.16, ry: Math.PI / 2 }),
  ]);

  // Tướng quân cưỡi ngựa (áo choàng đỏ lớn)
  const general = merge([
    part(box(0.46, 0.48, 1.05), 0x261a14, { y: 0.82 }),
    part(box(0.28, 0.48, 0.32), 0x261a14, { y: 1.15, z: 0.48, rx: 0.35 }),
    part(box(0.24, 0.24, 0.42), 0x261a14, { y: 1.32, z: 0.72, rx: 0.25 }),
    ...[-0.16, 0.16].flatMap((x) => [-0.38, 0.38].map((z) => part(cyl(0.055, 0.04, 0.62, 5), 0x1c120d, { x, y: 0.31, z }))),
    part(box(0.52, 0.22, 0.52), 0xffffff, { y: 1.06, tint: 1 }),
    part(cyl(0.12, 0.14, 0.34, 7), 0xd8a832, { y: 1.34 }),
    part(box(0.32, 0.52, 0.08), 0xc41c18, { y: 1.24, z: -0.22, rx: 0.22 }),
    part(ball(0.09), 0xe8b98c, { y: 1.6 }),
    part(cone(0.13, 0.15, 8), 0xe8bc38, { y: 1.7 }),
    part(box(0.06, 0.26, 0.24), 0xd82820, { y: 1.84, z: -0.02 }),
    part(cyl(0.025, 0.025, 1.15, 5), 0x4a3018, { x: 0.22, y: 1.55, z: 0.18, rx: -0.25 }),
    part(box(0.04, 0.34, 0.1), 0xe8eef5, { x: 0.22, y: 2.15, z: 0.06, rx: -0.25 }),
  ]);

  return {
    palisade,
    watchtower,
    passWall,
    passGate,
    generalTent,
    officerTent,
    longBarrack,
    granary,
    stable,
    horse,
    target,
    rack,
    banner,
    beaconTower,
    beaconFire,
    jetty,
    boathouse,
    warship,
    soldier,
    imperialGuard,
    officer,
    archer,
    general,
  };
}

// Bố trí toàn bộ công trình và lực lượng quân đội từ dữ liệu realm (hàm thuần phục vụ kiểm thử)
export function layoutArmy(realm, _ctx = {}) {
  const kingdoms = realm?.kingdoms ?? [];
  const passes = realm?.passes ?? [];
  const beacons = realm?.beacons ?? [];
  const rnd = mulberry(4049);

  const statics = []; // { type, x, y, z, yaw, scale, color, kind, kingdom }
  const guards = []; // lính đứng gác cố định (cổng Ngọ, cổng thành, tháp lửa, thủy trại, biên ải)
  const drills = []; // đội hình tập (cấm quân + thao trường đại doanh)
  const patrols = []; // tốp lính tuần trên tường & đại lộ (có đuốc ban đêm)
  const ships = []; // chiến thuyền thủy trại
  const beaconFires = []; // chậu lửa trên tháp lửa hiệu
  const places = []; // danh sách cho phím N (đại doanh + biên ải)

  const pushStatic = (type, x, z, yaw = 0, scale = 1, color = 0xffffff, extra = {}) => {
    if (isWater(x, z)) return false;
    statics.push({ type, x, y: heightAt(x, z), z, yaw, scale, color, ...extra });
    return true;
  };

  const pushGuard = (rank, x, z, yaw = 0, color = 0xffffff, scale = 1.25, yOffset = 0, extra = {}) => {
    if (isWater(x, z)) return false;
    guards.push({ rank, x, y: heightAt(x, z) + yOffset, z, yaw, color, scale, ...extra });
    return true;
  };

  for (const k of kingdoms) {
    const kColor = k.color ?? 0xc0392b;
    const kName = ja(k.name ?? '');

    // ---- 1. Cấm quân trong hoàng thành (sân tập tại (0, half - 12) hướng k.citadel.yaw)
    if (k.citadel) {
      const { x: cx, z: cz, half = 42, yaw = 0 } = k.citadel;
      const fx = Math.cos(yaw);
      const fz = Math.sin(yaw);
      const rx = -fz;
      const rz = fx;
      const yardDist = half - 12;
      const yx = cx + fx * yardDist;
      const yz = cz + fz * yardDist;

      // Doanh trại cấm quân kẹp hai bên sân tập
      pushStatic('longBarrack', yx + rx * 7.5, yz + rz * 7.5, yawOf(-rx, -rz), 1.0, 0xe0a828, { kind: 'imperial' });
      pushStatic('longBarrack', yx - rx * 7.5, yz - rz * 7.5, yawOf(rx, rz), 1.0, 0xe0a828, { kind: 'imperial' });
      pushStatic('rack', yx + rx * 5.2 - fx * 3, yz + rz * 5.2 - fz * 3, yawOf(-rx, -rz), 1.0, 0xffffff, { kind: 'imperial' });
      pushStatic('banner', yx + rx * 4.5 + fx * 3.5, yz + rz * 4.5 + fz * 3.5, yawOf(fx, fz), 1.1, kColor, { kind: 'imperial' });
      pushStatic('banner', yx - rx * 4.5 + fx * 3.5, yz - rz * 4.5 + fz * 3.5, yawOf(fx, fz), 1.1, kColor, { kind: 'imperial' });

      // Đội hình cấm quân tập luyện trên sân (3×4 = 12 cấm quân + 1 sĩ quan)
      drills.push({
        x: yx,
        z: yz,
        yaw,
        rows: 3,
        cols: 4,
        spacingX: 1.4,
        spacingZ: 1.35,
        rank: 'imperialGuard',
        color: kColor,
        withOfficer: true,
        amp: 1.2,
      });

      // Hai hàng cấm quân giáp vàng đứng kẹp hai bên cổng Ngọ
      const gateDist = half - 1.5;
      for (let i = 0; i < 5; i++) {
        const d = gateDist - i * 1.35;
        for (const side of [-1, 1]) {
          const gx = cx + fx * d + rx * side * 2.5;
          const gz = cz + fz * d + rz * side * 2.5;
          pushGuard('imperialGuard', gx, gz, yawOf(-rx * side, -rz * side), kColor, 1.3, 0, { kind: 'meridian' });
        }
      }
    }

    // ---- 2. Lính gác cổng và ủng thành ở mọi k.gates[i]
    for (const g of k.gates ?? []) {
      const ux = Math.cos(g.a);
      const uz = Math.sin(g.a);
      const tx = -uz;
      const tz = ux;
      const outYaw = yawOf(ux, uz);

      // 2 lính đứng ngay cổng
      pushGuard('soldier', g.x + tx * 1.9, g.z + tz * 1.9, outYaw, kColor, 1.25, 0, { kind: 'gate' });
      pushGuard('soldier', g.x - tx * 1.9, g.z - tz * 1.9, outYaw, kColor, 1.25, 0, { kind: 'gate' });

      // Tiểu đội 4 người trong ủng thành tại wallR + 5 dọc góc cổng
      const bx = k.x + ux * ((k.wallR ?? 160) + 5);
      const bz = k.z + uz * ((k.wallR ?? 160) + 5);
      pushStatic('banner', bx + tx * 3.0, bz + tz * 3.0, outYaw, 1.0, kColor, { kind: 'barbican' });
      pushStatic('banner', bx - tx * 3.0, bz - tz * 3.0, outYaw, 1.0, kColor, { kind: 'barbican' });
      for (const sx of [-1.0, 1.0]) {
        for (const sz of [-0.9, 0.9]) {
          pushGuard('soldier', bx + tx * sx + ux * sz, bz + tz * sx + uz * sz, outYaw, kColor, 1.25, 0, { kind: 'barbican' });
        }
      }
    }

    // ---- 3. Lính tuần trên tường thành và dọc đại lộ
    const wallR = k.wallR ?? 160;
    for (let s = 0; s < 2; s++) {
      patrols.push({
        mode: 'wall',
        cx: k.x,
        cz: k.z,
        radius: wallR,
        count: 3,
        phase: s * Math.PI + rnd() * 0.4,
        speed: 0.018,
        yOffset: 1.6,
        color: kColor,
      });
    }
    for (let i = 0; i < (k.avenues ?? []).length; i++) {
      const av = k.avenues[i];
      patrols.push({
        mode: 'avenue',
        a: av.a,
        b: av.b,
        count: 3,
        phase: i * 0.5 + rnd() * 0.25,
        speed: 0.025,
        yOffset: 0,
        color: kColor,
      });
    }

    // ---- 4. Đại doanh tại k.camp (60×60, đầy đủ lều tướng, sĩ quan, doanh trại, thao trường, bãi bắn, kho, chuồng ngựa)
    if (k.camp) {
      const { x: cmx, z: cmz, yaw = 0 } = k.camp;
      const fx = Math.cos(yaw);
      const fz = Math.sin(yaw);
      const rx = -fz;
      const rz = fx;
      const campPt = (lx, lz) => [cmx + rx * lx + fx * lz, cmz + rz * lx + fz * lz];
      const faceFwd = yawOf(fx, fz);
      const faceRight = yawOf(rx, rz);
      const faceLeft = yawOf(-rx, -rz);

      // Tường rào gỗ vuông 60×60 (nửa cạnh = 30), mở cổng phía trước (+lz = 30)
      const H = 30;
      for (let t = -28; t <= 28; t += 4) {
        const [bx, bz] = campPt(t, -H);
        pushStatic('palisade', bx, bz, faceFwd, 1, 0xffffff, { kind: 'camp' });
        if (Math.abs(t) > 3.5) {
          const [fxp, fzp] = campPt(t, H);
          pushStatic('palisade', fxp, fzp, faceFwd, 1, 0xffffff, { kind: 'camp' });
        }
        const [lxp, lzp] = campPt(-H, t);
        pushStatic('palisade', lxp, lzp, faceRight, 1, 0xffffff, { kind: 'camp' });
        const [rxp, rzp] = campPt(H, t);
        pushStatic('palisade', rxp, rzp, faceRight, 1, 0xffffff, { kind: 'camp' });
      }

      // 4 tháp canh góc + 2 tháp canh cổng
      for (const sx of [-H, H]) {
        for (const sz of [-H, H]) {
          const [tx, tz] = campPt(sx, sz);
          pushStatic('watchtower', tx, tz, faceFwd, 1.15, kColor, { kind: 'camp' });
          pushStatic('banner', tx, tz, faceFwd, 1.1, kColor, { kind: 'camp' });
        }
      }
      for (const sx of [-4.2, 4.2]) {
        const [tx, tz] = campPt(sx, H);
        pushStatic('watchtower', tx, tz, faceFwd, 1.0, kColor, { kind: 'camp' });
        pushGuard('soldier', ...campPt(sx * 0.65, H + 1.2), faceFwd, kColor, 1.25, 0, { kind: 'camp' });
      }

      // Lều tướng lớn + cờ soái + tướng quân cưỡi ngựa áo choàng đỏ
      const [gtx, gtz] = campPt(0, -18);
      pushStatic('generalTent', gtx, gtz, faceFwd, 1.15, kColor, { kind: 'camp' });
      for (const sx of [-4.2, 4.2]) {
        pushStatic('banner', ...campPt(sx, -15), faceFwd, 1.45, kColor, { kind: 'camp' });
        pushStatic('rack', ...campPt(sx * 1.3, -14), faceFwd, 1.05, 0xffffff, { kind: 'camp' });
      }
      pushGuard('general', ...campPt(0, -12.5), faceFwd, kColor, 1.35, 0, { kind: 'camp' });

      // Lều sĩ quan và các sĩ quan mũ lông
      for (const [lx, lz, fy] of [
        [-12, -17, faceRight],
        [12, -17, faceLeft],
        [-12, -10, faceRight],
        [12, -10, faceLeft],
      ]) {
        pushStatic('officerTent', ...campPt(lx, lz), fy, 1.05, kColor, { kind: 'camp' });
      }
      pushGuard('officer', ...campPt(-9.5, -14), faceRight, kColor, 1.28, 0, { kind: 'camp' });
      pushGuard('officer', ...campPt(9.5, -14), faceLeft, kColor, 1.28, 0, { kind: 'camp' });

      // Dãy nhà lính dài hai bên
      for (const lz of [-3, 5, 13]) {
        pushStatic('longBarrack', ...campPt(-21, lz), faceRight, 1.0, kColor, { kind: 'camp' });
        pushStatic('longBarrack', ...campPt(21, lz), faceLeft, 1.0, kColor, { kind: 'camp' });
      }

      // Thao trường ở trung tâm: đội hình 4×6 tập theo khối
      drills.push({
        x: cmx + fx * 3,
        z: cmz + fz * 3,
        yaw,
        rows: 4,
        cols: 6,
        spacingX: 1.5,
        spacingZ: 1.4,
        rank: 'soldier',
        color: kColor,
        withOfficer: true,
        amp: 2.2,
      });

      // Bãi tập bắn cung với bia và cung thủ
      for (let i = 0; i < 4; i++) {
        const lx = -16 + i * 2.2;
        pushStatic('target', ...campPt(lx, 24), yawOf(-fx, -fz), 1.1, 0xffffff, { kind: 'camp' });
        pushGuard('archer', ...campPt(lx, 18.5), faceFwd, kColor, 1.25, 0, { kind: 'camp' });
      }

      // Kho lương & chuồng ngựa có ngựa
      pushStatic('granary', ...campPt(18, -21), faceLeft, 1.05, 0xffffff, { kind: 'camp' });
      pushStatic('granary', ...campPt(12, -23), faceFwd, 1.0, 0xffffff, { kind: 'camp' });
      pushStatic('stable', ...campPt(14, 21), yawOf(-fx, -fz), 1.05, 0xffffff, { kind: 'camp' });
      pushStatic('stable', ...campPt(21, 21), yawOf(-fx, -fz), 1.05, 0xffffff, { kind: 'camp' });
      for (let i = 0; i < 4; i++) {
        pushStatic('horse', ...campPt(12.5 + i * 2.8, 17.8), faceFwd, 1.1, kColor, { kind: 'camp' });
      }

      places.push({
        name: `${kName}大営`,
        wx: cmx,
        wz: cmz,
        wy: heightAt(cmx, cmz),
        view: [30, 45, 0.35],
      });
    }

    // ---- 5. Thủy trại tại k.harbor (cầu tàu, nhà thuyền, tháp canh, 4–6 chiến thuyền ngoài khơi)
    if (k.harbor) {
      const { x: hx, z: hz, yaw = 0 } = k.harbor;
      const fx = Math.cos(yaw);
      const fz = Math.sin(yaw);
      const rx = -fz;
      const rz = fx;
      const seaYaw = yawOf(fx, fz);

      pushStatic('boathouse', hx - rx * 5 - fx * 3, hz - rz * 5 - fz * 3, seaYaw, 1.1, kColor, { kind: 'harbor' });
      pushStatic('watchtower', hx + rx * 6 - fx * 4, hz + rz * 6 - fz * 4, seaYaw, 1.05, kColor, { kind: 'harbor' });
      pushStatic('banner', hx + rx * 2.5 - fx * 1.5, hz + rz * 2.5 - fz * 1.5, seaYaw, 1.1, kColor, { kind: 'harbor' });
      pushStatic('rack', hx - rx * 2 - fx * 4, hz - rz * 2 - fz * 4, seaYaw, 1.0, 0xffffff, { kind: 'harbor' });

      // Cầu tàu (chỉ đặt các đoạn còn trên bờ/cạn để không vi phạm quy tắc vật trên nước)
      for (let d = -1; d <= 5; d += 3.2) {
        pushStatic('jetty', hx + fx * d, hz + fz * d, seaYaw, 1.0, 0xffffff, { kind: 'harbor' });
      }
      for (const sx of [-3.5, -1.2, 1.2, 3.5]) {
        pushGuard('soldier', hx + rx * sx - fx * 2.5, hz + rz * sx - fz * 2.5, seaYaw, kColor, 1.25, 0, { kind: 'harbor' });
      }

      // 4–6 chiến thuyền neo ngoài khơi nơi heightAt < -1
      const foundShips = [];
      for (let d = 14; d <= 68 && foundShips.length < 6; d += 4) {
        for (const spread of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
          if (foundShips.length >= 6) break;
          const a = yaw + spread;
          const sx = hx + Math.cos(a) * d;
          const sz = hz + Math.sin(a) * d;
          if (heightAt(sx, sz) >= -1) continue;
          if (foundShips.some((o) => Math.hypot(o.x - sx, o.z - sz) < 7)) continue;
          foundShips.push({ x: sx, z: sz, yaw: seaYaw + (rnd() - 0.5) * 0.4, color: kColor, phase: rnd() * TAU });
        }
      }
      ships.push(...foundShips);
    }
  }

  // ---- 6. Biên ải (passes): tường chắn ngang đường, cổng, 2 tháp, trại 2 bên, cờ 2 nước nhìn nhau
  for (const p of passes) {
    const { colorA, colorB, nameA, nameB } = resolvePassKingdoms(p, kingdoms);
    const fx = Math.cos(p.yaw);
    const fz = Math.sin(p.yaw);
    const rx = -fz;
    const rz = fx;
    const passPt = (lx, lz) => [p.x + rx * lx + fx * lz, p.z + rz * lx + fz * lz];
    const yawAB = yawOf(fx, fz);
    const yawBA = yawOf(-fx, -fz);

    // Cổng và tường chắn ngang đường
    pushStatic('passGate', p.x, p.z, yawAB, 1.0, colorA, { kind: 'pass' });
    for (const lx of [-5.8, -9.8, -13.8, 5.8, 9.8, 13.8]) {
      pushStatic('passWall', ...passPt(lx, 0), yawAB, 1.0, 0xffffff, { kind: 'pass' });
    }
    // 2 tháp canh kẹp cổng
    pushStatic('watchtower', ...passPt(-4.6, 0), yawAB, 1.15, colorA, { kind: 'pass' });
    pushStatic('watchtower', ...passPt(4.6, 0), yawAB, 1.15, colorB, { kind: 'pass' });

    // Cờ của CẢ HAI vương quốc đối diện nhìn nhau
    for (const lx of [-3.2, 3.2]) {
      pushStatic('banner', ...passPt(lx, -4.0), yawAB, 1.2, colorA, { kind: 'pass', side: 'A' });
      pushStatic('banner', ...passPt(lx, 4.0), yawBA, 1.2, colorB, { kind: 'pass', side: 'B' });
    }

    // Trại nhỏ mỗi bên biên ải (phía A: -lz, phía B: +lz)
    for (const [lz, col, dir, side] of [
      [-10.5, colorA, yawAB, 'A'],
      [10.5, colorB, yawBA, 'B'],
    ]) {
      pushStatic('officerTent', ...passPt(-6.5, lz), dir, 1.0, col, { kind: 'pass', side });
      pushStatic('longBarrack', ...passPt(6.5, lz), dir, 0.9, col, { kind: 'pass', side });
      pushStatic('rack', ...passPt(-3.5, lz + (side === 'A' ? 2.5 : -2.5)), dir, 1.0, 0xffffff, { kind: 'pass', side });
      for (const lx of [-2.4, -0.8, 0.8, 2.4]) {
        pushGuard('soldier', ...passPt(lx, lz + (side === 'A' ? 2.8 : -2.8)), dir, col, 1.22, 0, { kind: 'pass', side });
      }
      pushGuard('soldier', ...passPt(side === 'A' ? -2.2 : 2.2, side === 'A' ? -2.2 : 2.2), dir, col, 1.25, 0, { kind: 'pass', side });
    }

    places.push({
      name: `${nameA}・${nameB}関`,
      wx: p.x,
      wz: p.z,
      wy: heightAt(p.x, p.z),
      view: [18, 28, 0.35],
    });
  }

  // ---- 7. Tháp lửa hiệu (beacons): tháp đá + chậu lửa (chỉ cháy ban đêm) + 2 lính canh
  for (const b of beacons) {
    if (isWater(b.x, b.z)) continue;
    const regK = kingdoms.find((k) => k.region === b.region);
    const bColor = regK?.color ?? 0x8a9098;
    const gy = heightAt(b.x, b.z);
    pushStatic('beaconTower', b.x, b.z, rnd() * TAU, 1.1, 0xffffff, { kind: 'beacon' });
    beaconFires.push({ x: b.x, y: gy + 3.0, z: b.z, phase: rnd() * TAU });
    pushGuard('soldier', b.x + 1.8, b.z + 0.8, yawOf(1, 0.4), bColor, 1.2, 0, { kind: 'beacon' });
    pushGuard('soldier', b.x - 1.8, b.z - 0.8, yawOf(-1, -0.4), bColor, 1.2, 0, { kind: 'beacon' });
  }

  return { statics, guards, drills, patrols, ships, beaconFires, places };
}

// Gom danh sách vật tĩnh vào các ô lưới 96×96 để ẩn nhanh theo khoảng cách camera
function buildTiledStatics(statics, geos, mat, group) {
  const tiles = new Map();
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (const it of statics) {
    const tx = Math.floor(it.x / TILE_SIZE);
    const tz = Math.floor(it.z / TILE_SIZE);
    const key = `${tx},${tz}`;
    let tile = tiles.get(key);
    if (!tile) {
      tile = {
        tx,
        tz,
        cx: (tx + 0.5) * TILE_SIZE,
        cz: (tz + 0.5) * TILE_SIZE,
        g: new THREE.Group(),
        byType: {},
      };
      tiles.set(key, tile);
      group.add(tile.g);
    }
    (tile.byType[it.type] ||= []).push(it);
  }

  for (const tile of tiles.values()) {
    for (const [type, list] of Object.entries(tile.byType)) {
      const geo = geos[type];
      if (!geo) continue;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => {
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(0, it.yaw, 0);
        dummy.scale.setScalar(it.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, color.set(it.color));
      });
      mesh.computeBoundingSphere();
      tile.g.add(mesh);
    }
    delete tile.byType;
  }
  return [...tiles.values()];
}

// Tạo lớp hạt phát sáng cho đuốc lính tuần ban đêm (không dùng Light thật)
function createTorchSprites(maxTorches) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(Math.max(1, maxTorches) * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setDrawRange(0, 0);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uNight: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(240.0 / max(1.0, -mv.z), 4.0, 22.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uNight;
      uniform float uTime;
      void main() {
        if (uNight <= 0.5) discard;
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float flicker = 0.85 + 0.15 * sin(uTime * 14.0);
        float core = exp(-r2 * 3.8) * flicker;
        gl_FragColor = vec4(vec3(1.0, 0.58, 0.16) * core * 1.4, core);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'PatrolTorches';
  points.frustumCulled = false;
  points.visible = false;
  return { points, positions, mat };
}

// Dựng toàn bộ hệ thống quân đội trong thế giới Three.js
export function createArmy(realm, ctx = {}) {
  const geos = armyModels();
  const mat = instancedMaterial({ build: true });
  const group = new THREE.Group();
  group.name = 'Army';

  const layout = layoutArmy(realm, ctx);
  const tiles = buildTiledStatics(layout.statics, geos, mat, group);

  const makeDynamic = (geo, maxCount, name) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, maxCount));
    m.name = name;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.count = 0;
    group.add(m);
    return m;
  };

  // Phân bổ bộ đệm động cho các cấp bậc lính (tổng <= MAX_SOLDIERS = 1500)
  const rankMeshes = {
    soldier: makeDynamic(geos.soldier, MAX_SOLDIERS, 'ArmySoldiers'),
    imperialGuard: makeDynamic(geos.imperialGuard, 320, 'ArmyImperialGuard'),
    officer: makeDynamic(geos.officer, 96, 'ArmyOfficers'),
    archer: makeDynamic(geos.archer, 96, 'ArmyArchers'),
    general: makeDynamic(geos.general, 24, 'ArmyGenerals'),
  };
  const shipMesh = makeDynamic(geos.warship, Math.max(1, layout.ships.length), 'ArmyWarships');
  const fireMesh = makeDynamic(geos.beaconFire, Math.max(1, layout.beaconFires.length), 'ArmyBeaconFires');

  const maxPatrolSoldiers = layout.patrols.reduce((s, p) => s + p.count, 0);
  const torches = createTorchSprites(maxPatrolSoldiers);
  group.add(torches.points);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let totalSoldiers = 0;

  const putRank = (rank, x, y, z, yaw, s, col) => {
    if (totalSoldiers >= MAX_SOLDIERS) return false;
    const mesh = rankMeshes[rank] ?? rankMeshes.soldier;
    if (mesh.count >= mesh.instanceMatrix.count) return false;
    const i = mesh.count++;
    totalSoldiers++;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(col));
    return true;
  };

  function update(camera, time = 0, night = 0, _hour = 12) {
    const cam = camera?.position ?? { x: 0, y: 50, z: 0 };
    const inRange = (x, z, r) => Math.hypot(x - cam.x, z - cam.z) <= r;

    // Ẩn các ô 96×96 nằm xa hơn 900 đơn vị
    for (const tile of tiles) {
      tile.g.visible = inRange(tile.cx, tile.cz, TILE_CULL_DIST);
    }

    totalSoldiers = 0;
    for (const m of Object.values(rankMeshes)) m.count = 0;
    shipMesh.count = 0;
    fireMesh.count = 0;

    // Lính gác cố định (hiển thị trong phạm vi 900)
    for (const g of layout.guards) {
      if (!inRange(g.x, g.z, TILE_CULL_DIST)) continue;
      putRank(g.rank, g.x, g.y, g.z, g.yaw, g.scale, g.color);
    }

    // Đội hình tập luyện (chỉ hoạt ảnh khi camera trong 600 đơn vị)
    for (const d of layout.drills) {
      if (!inRange(d.x, d.z, TILE_CULL_DIST)) continue;
      const animate = inRange(d.x, d.z, ANIM_DIST);
      const fx = Math.cos(d.yaw);
      const fz = Math.sin(d.yaw);
      const rx = -fz;
      const rz = fx;
      const phase = animate ? (time * 0.14) % 2 : 0;
      const forward = phase < 1;
      const march = animate ? (forward ? phase : 2 - phase) * d.amp - d.amp * 0.5 : 0;
      const step = animate ? Math.abs(Math.sin(time * 6.5)) * 0.05 : 0;
      const facing = yawOf(forward ? fx : -fx, forward ? fz : -fz);

      if (d.withOfficer) {
        const ox = d.x + fx * (d.rows * d.spacingZ * 0.5 + 1.6);
        const oz = d.z + fz * (d.rows * d.spacingZ * 0.5 + 1.6);
        if (!isWater(ox, oz)) putRank('officer', ox, heightAt(ox, oz), oz, yawOf(-fx, -fz), 1.28, d.color);
      }
      for (let r = 0; r < d.rows; r++) {
        for (let c = 0; c < d.cols; c++) {
          const lx = (c - (d.cols - 1) / 2) * d.spacingX;
          const lz = (r - (d.rows - 1) / 2) * d.spacingZ + march;
          const sx = d.x + rx * lx + fx * lz;
          const sz = d.z + rz * lx + fz * lz;
          if (!isWater(sx, sz)) putRank(d.rank, sx, heightAt(sx, sz) + step, sz, facing, 1.22, d.color);
        }
      }
    }

    // Lính tuần trên tường và dọc đại lộ (+ đuốc ban đêm khi night > 0.5)
    let torchCount = 0;
    const isNight = night > 0.5;
    for (const p of layout.patrols) {
      const center = p.mode === 'wall' ? { x: p.cx, z: p.cz } : { x: (p.a[0] + p.b[0]) * 0.5, z: (p.a[1] + p.b[1]) * 0.5 };
      if (!inRange(center.x, center.z, TILE_CULL_DIST)) continue;
      const animate = inRange(center.x, center.z, ANIM_DIST);
      const tAnim = animate ? time : 0;

      for (let i = 0; i < p.count; i++) {
        let px, pz, pyaw;
        if (p.mode === 'wall') {
          const a = p.phase + tAnim * p.speed - i * 0.012;
          px = p.cx + Math.cos(a) * p.radius;
          pz = p.cz + Math.sin(a) * p.radius;
          pyaw = yawOf(-Math.sin(a), Math.cos(a));
        } else {
          const uRaw = (p.phase + tAnim * p.speed) % 2;
          const fwd = uRaw < 1;
          const u = Math.max(0.05, Math.min(0.95, (fwd ? uRaw : 2 - uRaw) + (fwd ? -i : i) * 0.012));
          const dx = p.b[0] - p.a[0];
          const dz = p.b[1] - p.a[1];
          const len = Math.max(1e-6, Math.hypot(dx, dz));
          const nx = -dz / len;
          const nz = dx / len;
          px = p.a[0] + dx * u + nx * 2.2;
          pz = p.a[1] + dz * u + nz * 2.2;
          pyaw = yawOf(fwd ? dx : -dx, fwd ? dz : -dz);
        }
        if (isWater(px, pz)) continue;
        const step = animate ? Math.abs(Math.sin(time * 6 + i)) * 0.04 : 0;
        const py = heightAt(px, pz) + p.yOffset + step;
        if (putRank('soldier', px, py, pz, pyaw, 1.22, p.color) && isNight && i === 0 && torchCount * 3 < torches.positions.length) {
          torches.positions[torchCount * 3] = px;
          torches.positions[torchCount * 3 + 1] = py + 0.85;
          torches.positions[torchCount * 3 + 2] = pz;
          torchCount++;
        }
      }
    }
    torches.points.visible = isNight && torchCount > 0;
    torches.mat.uniforms.uNight.value = night;
    torches.mat.uniforms.uTime.value = time;
    torches.points.geometry.setDrawRange(0, torchCount);
    if (torchCount > 0) torches.points.geometry.attributes.position.needsUpdate = true;

    // Chiến thuyền thủy trại nhấp nhô trên mặt nước (chỉ hoạt ảnh trong 600)
    for (const s of layout.ships) {
      if (!inRange(s.x, s.z, TILE_CULL_DIST)) continue;
      const animate = inRange(s.x, s.z, ANIM_DIST);
      const bob = animate ? Math.sin(time * 1.4 + s.phase) * 0.08 : 0;
      const sway = animate ? Math.sin(time * 0.9 + s.phase) * 0.04 : 0;
      const i = shipMesh.count++;
      dummy.position.set(s.x, 0.02 + bob, s.z);
      dummy.rotation.set(sway, s.yaw, sway * 0.5);
      dummy.scale.setScalar(1.3);
      dummy.updateMatrix();
      shipMesh.setMatrixAt(i, dummy.matrix);
      shipMesh.setColorAt(i, color.set(s.color));
    }

    // Lửa tháp hiệu chỉ cháy và nhấp nháy ban đêm (night > 0.5)
    if (isNight) {
      for (const f of layout.beaconFires) {
        if (!inRange(f.x, f.z, TILE_CULL_DIST)) continue;
        const animate = inRange(f.x, f.z, ANIM_DIST);
        const flicker = animate ? 0.88 + 0.24 * Math.sin(time * 11.0 + f.phase) : 1.0;
        const i = fireMesh.count++;
        dummy.position.set(f.x, f.y, f.z);
        dummy.rotation.set(0, animate ? time * 1.5 + f.phase : 0, 0);
        dummy.scale.set(flicker, 0.9 + (flicker - 0.88) * 1.5, flicker);
        dummy.updateMatrix();
        fireMesh.setMatrixAt(i, dummy.matrix);
        fireMesh.setColorAt(i, color.set(0xff7a20));
      }
    }

    for (const m of [...Object.values(rankMeshes), shipMesh, fireMesh]) {
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }

  // Khởi tạo trạng thái ban đầu ở ban ngày
  update({ position: new THREE.Vector3(0, 50, 0) }, 0, 0, 12);

  return {
    group,
    places: layout.places,
    update,
    stats: {
      tiles: tiles.length,
      statics: layout.statics.length,
      guards: layout.guards.length,
      ships: layout.ships.length,
      beacons: layout.beaconFires.length,
      places: layout.places.length,
    },
  };
}
