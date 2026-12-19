// Khu 3 — Đấu trường bầu dục (x ≈ 0, z ≈ -75) và 4 đại sảnh nhà dài xung quanh.
// Giữa phía bắc ảnh tham khảo: tường ngoài gỗ tối 2 tầng có cột, khán đài nhiều bậc đầy khán giả,
// sân cát vàng có đấu sĩ, vòng ~12 ngà khổng lồ cong vào trong, cờ đỏ giữa các ngà, cổng nam rộng.
// Quanh đấu trường là 4 đại sảnh nhà dài mái da cong vồng cao, khung ngà ôm cửa, sừng đỉnh mái,
// cửa rực lửa và khói trắng bốc từ lỗ mái.
import * as THREE from 'three';
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, tusk, C, TAU } from './common.js';

export function models() {
  const arenaParts = [];

  // 1. Sân cát vàng bầu dục + viền đá
  arenaParts.push(part(cyl(1, 1, 0.35, 32).scale(9.2, 1, 6.8), C.sand, { y: 0.16 }));
  arenaParts.push(part(cyl(1, 1, 0.25, 32).scale(9.5, 1, 7.1), 0x8d7656, { y: 0.08 }));

  // 2. Hai đấu sĩ giao chiến giữa sân cát
  for (const [gx, gz, col, ax] of [[-1.6, 0.3, 0x4e6c34, 0.45], [1.6, -0.3, 0x8c2a1e, -0.45]]) {
    arenaParts.push(
      part(box(0.45, 0.45, 0.32), 0x35251a, { x: gx, y: 0.55, z: gz }),
      part(box(0.55, 0.85, 0.4), col, { x: gx, y: 1.15, z: gz }),
      part(ball(0.26, 1, 1, 1), 0x547438, { x: gx, y: 1.82, z: gz }),
      part(box(0.12, 1.3, 0.12), 0xb8bcc2, { x: gx + ax * 0.9, y: 1.35, z: gz + 0.15, rz: ax }),
    );
  }

  // 3. Khán đài 4 bậc, tường ngoài 2 tầng có cột, khán giả nhiều màu, 12 ngà khổng lồ và cờ đỏ
  const crowdCols = [0x4f6d34, 0xa8281c, 0xc89a5c, 0x7c5234, 0xd8c8a8, 0x627c44];
  const N = 32;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const isGate = Math.abs(a - Math.PI) < 0.24; // cổng chính phía nam (+z)
    const sinA = Math.sin(a), cosA = -Math.cos(a);
    const ry = Math.atan2(sinA * 10, cosA * 8);

    if (isGate) continue;

    // 4 bậc khán đài đi dần lên cao
    for (const [rx, rz, h, w, col] of [
      [8.8, 6.8, 1.1, 2.0, 0x7a624a],
      [9.7, 7.6, 2.0, 2.2, 0x6b5440],
      [10.6, 8.4, 2.9, 2.4, 0x5a4532],
      [11.6, 9.3, 4.4, 2.6, C.darkTimber],
    ]) {
      arenaParts.push(part(box(w, h, 1.05), col, { x: sinA * rx, y: h / 2, z: cosA * rz, ry: -ry }));
    }

    // Khán giả ngồi dày trên các bậc khán đài
    for (const [rx, rz, sy, seed] of [
      [9.0, 7.0, 1.1, i * 3],
      [9.9, 7.8, 2.0, i * 5 + 1],
      [10.8, 8.6, 2.9, i * 7 + 2],
    ]) {
      if ((i + seed) % 3 === 0) continue;
      const cc = crowdCols[(i + seed) % crowdCols.length];
      arenaParts.push(
        part(box(0.45, 0.55, 0.38), cc, { x: sinA * rx, y: sy + 0.28, z: cosA * rz, ry: -ry }),
        part(ball(0.2, 1, 1, 1), 0x557038, { x: sinA * rx, y: sy + 0.72, z: cosA * rz }),
      );
    }

    // Cột gỗ chịu lực & xà ngang tầng 2 mặt ngoài
    if (i % 2 === 0) {
      arenaParts.push(
        part(box(0.55, 5.4, 0.7), 0x2a1c12, { x: sinA * 12.2, y: 2.7, z: cosA * 9.9, ry: -ry }),
        part(box(2.8, 0.4, 0.55), C.timber, { x: sinA * 12.1, y: 4.5, z: cosA * 9.8, ry: -ry }),
      );
    }

    // Cờ đỏ treo xen kẽ mặt ngoài tường đấu trường
    if (i % 3 === 0) {
      arenaParts.push(part(box(1.15, 3.0, 0.14), C.red, { x: sinA * 12.5, y: 2.7, z: cosA * 10.2, ry: -ry }));
    }

    // Vòng ~11–12 ngà khổng lồ cong vào trong quanh tường ngoài
    if (i % 3 === 1) {
      const inward = Math.atan2(-sinA, -cosA);
      arenaParts.push(...tusk(sinA * 13.0, 0, cosA * 10.8, 9.2, 0.62, inward, 1.45));
    }
  }

  // Cổng chính phía nam rộng có hai trụ gỗ lớn + chậu lửa + cặp ngà cổng
  for (const sx of [-1, 1]) {
    arenaParts.push(
      part(box(1.8, 5.6, 1.8), C.darkTimber, { x: sx * 3.8, y: 2.8, z: 9.6 }),
      part(cyl(0.5, 0.3, 0.7, 6), 0x3a3430, { x: sx * 3.8, y: 5.95, z: 9.6 }),
      part(cone(0.45, 1.1, 6), C.fire, { x: sx * 3.8, y: 6.75, z: 9.6, glow: 1 }),
    );
  }
  arenaParts.push(part(box(9.4, 0.9, 1.5), C.timber, { y: 5.3, z: 9.6 }));
  const arena = merge(arenaParts);

  // Đại sảnh nhà dài: mái da cong vồng cao, sống mái cong, sừng đỉnh mái, khung ngà ôm cửa, lỗ khói
  const longRoof = new THREE.CylinderGeometry(3.2, 3.2, 11.2, 12, 1, false, 0, Math.PI)
    .rotateZ(Math.PI / 2)
    .rotateX(Math.PI / 2)
    .rotateY(Math.PI / 2)
    .scale(1, 1.72, 1);
  const longhouse = merge([
    part(box(10.2, 0.6, 6.0), C.stone, { y: 0.3 }),
    part(box(9.4, 2.3, 5.0), C.hideDark, { y: 1.65 }),
    part(longRoof, 0xffffff, { y: 2.4, tint: 1 }),
    // Sống mái gỗ đậm và sườn kèo dọc mái
    part(box(0.55, 0.45, 11.4), C.darkTimber, { y: 7.95 }),
    ...[-3.8, -1.8, 1.8, 3.8].map((z) => part(box(6.4, 0.28, 0.28), C.darkTimber, { y: 5.2, z })),
    // Cặp sừng nhỏ trên đỉnh mái phía mặt tiền
    ...tusk(-0.6, 7.6, 4.6, 3.6, 0.28, -Math.PI / 2 + 0.35, 1.6),
    ...tusk(0.6, 7.6, 4.6, 3.6, 0.28, Math.PI / 2 - 0.35, 1.6),
    // Lỗ khói trên đỉnh mái
    part(box(1.3, 0.85, 1.3), C.darkTimber, { y: 8.15, z: -0.6 }),
    part(box(0.95, 0.25, 0.95), 0x201812, { y: 8.55, z: -0.6 }),
    // Cửa lớn rực lửa mặt tiền
    part(box(2.0, 2.1, 0.22), 0x2a1008, { y: 1.45, z: 2.55 }),
    part(box(1.5, 1.65, 0.16), 0xff6a20, { y: 1.35, z: 2.66, glow: 1 }),
    // Khung ngà cong lớn ôm hai bên cửa
    ...tusk(-2.2, 0, 3.6, 5.8, 0.38, Math.PI / 2, 1.65),
    ...tusk(2.2, 0, 3.6, 5.8, 0.38, -Math.PI / 2, 1.65),
    // Băng cờ đỏ và chậu lửa cửa
    ...[-3.4, 3.4].map((x) => part(box(0.95, 2.6, 0.12), C.red, { x, y: 2.4, z: 2.62 })),
    ...[-1.9, 1.9].flatMap((x) => [
      part(cyl(0.32, 0.22, 0.7, 5), 0x3a3430, { x, y: 0.65, z: 4.1 }),
      part(cone(0.3, 0.7, 5), C.fire, { x, y: 1.25, z: 4.1, glow: 1 }),
    ]),
  ]);

  return { arena, longhouse };
}

export function place(ctx) {
  // Đấu trường trung tâm cụm vòng tròn (0, -40), cổng nam nối thẳng vào đại lộ chính
  const ax = 0, az = -40;
  ctx.reserve(ax, az, 28, 'arena');
  ctx.put('arena', ax, az, 0, 2.05, 0xffffff, ctx.foot(ax, az, 18) - 0.15);
  for (const s of [-1, 1]) ctx.put('banner', ax + s * 7.8, az + 25.5, 0, 1.35);

  // 5 khu đại sảnh nhà dài xếp hình bông hoa quanh đấu trường + 1 sảnh chợ lớn phía tây nam cụm
  // Đại sảnh phóng to (~1.9x ≈ 40% đường kính vòng), bên trong lấp kín bằng 10 lều/sạp phụ + cờ đỏ dọc vòng
  const hideRoofs = [0x8e4a2c, 0x9a6a44, 0x7c3a24, 0xa8743f, 0x823622, 0xb06e3a];
  const compounds = [
    [-10, -115, 23, 1.9],  // bắc
    [-75, -90, 23, 1.9],   // tây bắc-giữa
    [70, -95, 23, 1.85],   // đông bắc
    [-75, -25, 23, 1.85],  // tây
    [70, -30, 23, 1.85],   // đông
    [-40, 15, 19, 1.6],    // sảnh chợ lớn
  ];
  compounds.forEach(([x, z, rr, sc], idx) => {
    ctx.reserve(x, z, 11.5, 'longhouse');
    const y = ctx.foot(x, z, 6.5) - 0.1;
    ctx.put('longhouse', x, z, ctx.face(x, z, ax, az), sc, hideRoofs[idx % hideRoofs.length], y);
    ctx.smokes.push({ x: ctx.cx + x, z: ctx.cz + z, y: y + 8.5 * sc, c: 0xd8dce0 });
    // Vòng 10 nhà phụ / lều nhỏ kín quanh sân trong vòng tròn
    const nHut = rr >= 22 ? 10 : 8;
    for (let k = 0; k < nHut; k++) {
      const a = (k / nHut) * TAU + idx * 0.35;
      const distR = k % 2 === 0 ? rr - 6.2 : rr - 9.4;
      const tx = x + Math.cos(a) * distR, tz = z + Math.sin(a) * distR;
      if (ctx.dry(tx, tz) && ctx.roadGap(tx, tz) >= 1.95 && ctx.free(tx, tz, 1.55)) {
        ctx.reserve(tx, tz, 1.55, 'longhouseYard');
        const isStall = k % 3 === 0;
        ctx.put(isStall ? 'stall' : 'tent', tx, tz, ctx.face(tx, tz, x, z), 1.05, hideRoofs[(idx + k) % hideRoofs.length]);
      }
      if (k % 2 === 0) {
        const bx = x + Math.cos(a + 0.25) * (rr - 2.6), bz = z + Math.sin(a + 0.25) * (rr - 2.6);
        if (ctx.dry(bx, bz) && ctx.free(bx, bz, 0.35)) ctx.put('banner', bx, bz, a, 0.95);
      }
    }
  });
}
