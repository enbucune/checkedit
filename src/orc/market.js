// Khu 4 — Chợ lều dày đặc (x -110…+60, z -40…+40), đường chính, người đi chợ và đoàn voi chở hàng.
// Biển lều/sạp chiếm diện tích lớn giữa ảnh: 420+ lều da chóp nón, sạp mái che vải đỏ/kem/nâu
// kèm hàng hóa (bao, thùng, chum), ngõ đất ngoằn ngoèo, cờ đỏ & đèn lồng dọc đường chính,
// khói bếp, đám đông đi lại (động) và 3 đoàn voi ma mút chở hàng (động).
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, C, yawOf, alongPath } from './common.js';

export function models() {
  // Lều da chóp nón có vạt cửa, cột đỉnh, cờ nhỏ và bao/thùng bên cửa
  const tent = merge([
    part(cone(1.85, 3.0, 7), 0xffffff, { y: 1.5, tint: 1 }),
    part(cyl(1.45, 1.9, 0.55, 7), C.hideDark, { y: 0.28 }),
    part(cyl(0.06, 0.06, 1.2, 4), C.darkTimber, { y: 3.3 }),
    part(box(0.55, 0.28, 0.05), C.red, { x: 0.3, y: 3.65 }),
    part(box(0.75, 1.0, 0.14), 0x24140a, { y: 0.5, z: 1.35 }),
    part(box(0.5, 0.45, 0.5), C.timber, { x: 1.15, y: 0.22, z: 1.2 }),
    part(ball(0.32, 0.9, 0.7, 0.9), 0xc8a468, { x: -1.1, y: 0.22, z: 1.1 }),
  ]);

  // Sạp chợ có 4 cột gỗ, mái che nghiêng, quầy hàng, thùng/chum/bao và đèn lồng
  const stall = merge([
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(cyl(0.07, 0.07, 2.0, 4), C.timber, { x: x * 1.25, y: 1.0, z: z * 0.8 }))),
    part(box(2.5, 0.65, 0.9), C.timber, { y: 0.4, z: 0.5 }),
    part(box(2.9, 0.14, 2.2), 0xffffff, { y: 2.1, rx: 0.22, tint: 1 }),
    // Hàng hóa chất đống trên quầy và dưới đất
    part(ball(0.32, 1.4, 0.6, 1), 0xb0783c, { x: -0.6, y: 0.9, z: 0.5 }),
    part(ball(0.28, 1.2, 0.6, 1), 0x6f8a3a, { x: 0.55, y: 0.88, z: 0.5 }),
    part(cyl(0.26, 0.22, 0.55, 7), 0x8a5836, { x: 0, y: 0.98, z: 0.45 }),
    part(cyl(0.24, 0.2, 0.55, 6), 0x5c3c22, { x: 1.45, y: 0.28, z: 0.8 }),
    part(box(0.55, 0.5, 0.55), 0x7c5634, { x: -1.45, y: 0.25, z: 0.75 }),
    // Đèn lồng đỏ treo góc mái
    part(ball(0.18, 1, 1.2, 1), 0xff7a2a, { x: 1.15, y: 1.72, z: 1.25, glow: 1 }),
  ]);

  // Cờ đỏ + đèn lồng dọc đường chính
  const banner = merge([
    part(cyl(0.07, 0.09, 6.2, 5), C.darkTimber, { y: 3.1 }),
    part(box(1.15, 3.1, 0.08), C.red, { x: 0.62, y: 4.35 }),
    part(box(0.14, 0.55, 0.55), C.bone, { y: 6.35 }),
    part(ball(0.22, 1, 1.25, 1), 0xff7a24, { x: -0.25, y: 3.2, glow: 1 }),
  ]);

  // Người đi chợ nhỏ (~1.7 đơn vị cao)
  const walker = merge([
    part(box(0.4, 0.42, 0.3), 0x35251a, { y: 0.21 }),
    part(box(0.48, 0.75, 0.36), 0xffffff, { y: 0.8, tint: 1 }),
    part(ball(0.24, 1, 1, 1), 0x587238, { y: 1.42 }),
  ]);

  return { tent, stall, banner, walker };
}

export function place(ctx) {
  const { roads, routes, rnd, cx, cz, smokes } = ctx;
  const main = roads.main;
  const awnings = [0xa8281c, 0xc8a066, 0x8e4a2c, 0xb85a2a, 0xd8c090, 0x9c3224];
  const tentHides = [0x9a6a44, 0x7c5a3a, 0xa87c4c, 0x8e4a2c, 0xb88c58];

  // Các ngõ đất ngoằn ngoèo phụ xuyên chợ để tạo nhịp phố
  const lanes = [
    ...routes,
    [[-95, -20], [-55, -12], [-20, -18], [18, -8], [48, -14]],
    [[-90, 18], [-48, 22], [-12, 14], [25, 22], [50, 18]],
  ];

  // Rải 780 lều/sạp dày đặc lấp kín khoảng trống giữa đại doanh – đấu trường – chợ – sảnh yến – chân gò pháo đài
  for (let k = 0, n = 0; k < 26000 && n < 780; k++) {
    const x = -120 + rnd() * 204;
    const z = -98 + rnd() * 150;
    const r = 1.65;
    if (!ctx.ok(x, z, r)) continue;
    ctx.reserve(x, z, r, 'market');
    n++;

    let best = 1e9, tx = 0, tz = 0;
    for (const p of lanes) {
      for (let q = 1; q < p.length; q++) {
        const [ax, az] = p[q - 1], [bx2, bz2] = p[q];
        const vx = bx2 - ax, vz = bz2 - az, L2 = vx * vx + vz * vz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
        const qx = ax + vx * t, qz = az + vz * t, dd = Math.hypot(x - qx, z - qz);
        if (dd < best) (best = dd), (tx = qx), (tz = qz);
      }
    }
    // Xen kẽ đa dạng giữa sạp mái ngang và lều da chóp nón lớn nhỏ
    const near = best < 8.5 || rnd() < 0.42;
    ctx.put(
      near ? 'stall' : 'tent',
      x,
      z,
      ctx.face(x, z, tx, tz),
      1.05 + rnd() * 0.55,
      near ? awnings[Math.floor(rnd() * awnings.length)] : tentHides[Math.floor(rnd() * tentHides.length)],
    );
  }
  ctx.zones.market = [[-25, 0]];

  // Cờ đỏ + đèn lồng dọc hai bên đường chính từ cầu gỗ xuyên chợ lên đấu trường
  for (let q = 1; q < main.length; q++) {
    const [ax, az] = main[q - 1], [bx2, bz2] = main[q];
    const len = Math.hypot(bx2 - ax, bz2 - az);
    for (let t = 8; t < len; t += 14) {
      const ux = (bx2 - ax) / len, uz = (bz2 - az) / len;
      for (const s of [-1, 1]) {
        const x = ax + ux * t - uz * 3.1 * s, z = az + uz * t + ux * 3.1 * s;
        if (ctx.dry(x, z) && ctx.free(x, z, 0.35)) ctx.put('banner', x, z, yawOf(ux, uz), 1);
      }
    }
  }

  // Khói bếp nhẹ bốc lên ở 4 điểm trong chợ
  for (const [kx, kz] of [[-62, -16], [-28, 12], [12, -18], [32, 14]]) {
    smokes.push({ x: cx + kx, z: cz + kz, y: ctx.H(kx, kz) + 3.8, c: 0xd0d4d8 });
  }

  // 3 đoàn voi ma mút chở hàng (tổng 14 con) đi tới lui trên đường chính
  const caravanPath = main.map(([x, z]) => [cx + x, cz + z]);
  const caravanLine = [...caravanPath, ...caravanPath.slice(0, -1).reverse()];
  ctx.extras.caravanPath = caravanPath;
  const convoys = [
    { start: 0.02, count: 5, gap: 0.028, speed: 0.0042 },
    { start: 0.38, count: 5, gap: 0.028, speed: 0.0038 },
    { start: 0.72, count: 4, gap: 0.028, speed: 0.0045 },
  ];
  const totalMammoths = convoys.reduce((a, c) => a + c.count, 0);

  // 160 người đi chợ nhỏ di chuyển dọc đường chính và 2 ngõ ngang
  const walkerPaths = [
    caravanLine,
    [[-95, -20], [-55, -12], [-20, -18], [18, -8], [48, -14], [18, -8], [-20, -18], [-55, -12]].map(([x, z]) => [cx + x, cz + z]),
    [[-90, 18], [-48, 22], [-12, 14], [25, 22], [50, 18], [25, 22], [-12, 14], [-48, 22]].map(([x, z]) => [cx + x, cz + z]),
  ];
  const walkers = Array.from({ length: 160 }, (_, i) => ({
    pi: i % walkerPaths.length,
    off: rnd(),
    spd: 0.006 + rnd() * 0.009,
    side: (rnd() - 0.5) * 3.6,
    phase: rnd() * 6.28,
  }));

  return [
    {
      type: 'packMammoth',
      count: totalMammoths,
      color: 0xffffff,
      update(time, dummy, mesh) {
        let idx = 0;
        for (const cv of convoys) {
          for (let i = 0; i < cv.count; i++) {
            const [mx, mz, my] = alongPath(caravanLine, cv.start + time * cv.speed + i * cv.gap);
            dummy.position.set(mx, ctx.worldH(mx, mz) - 0.05, mz);
            dummy.rotation.set(0, my, 0);
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            mesh.setMatrixAt(idx++, dummy.matrix);
          }
        }
        mesh.instanceMatrix.needsUpdate = true;
      },
    },
    {
      type: 'walker',
      count: walkers.length,
      color: 0x8a5838,
      update(time, dummy, mesh) {
        walkers.forEach((w, i) => {
          const [wx, wz, wy] = alongPath(walkerPaths[w.pi], w.off + time * w.spd);
          const nx = Math.cos(wy) * w.side, nz = -Math.sin(wy) * w.side;
          const px = wx + nx, pz = wz + nz;
          const bob = Math.abs(Math.sin(time * 5.2 + w.phase)) * 0.08;
          dummy.position.set(px, ctx.worldH(px, pz) + bob, pz);
          dummy.rotation.set(0, wy, 0);
          dummy.scale.setScalar(0.95 + (i % 3) * 0.08);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
    },
  ];
}
