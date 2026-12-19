// Khu 4 — Chợ lều có trật tự theo đồ thị mạng đường (src/orcCapital.js buildRoadGraph):
// - Quảng trường chợ trung tâm (bán kính 12) để trống ở giữa, sạp hàng xếp quanh mép quay mặt vào trong.
// - Sạp lớn mái đỏ/kem xếp đều hai bên đường chính (rộng 6) và đường nhánh (rộng 4), mặt quay ra đường.
// - Lều nhỏ mái da xếp thành dãy dọc mép ngõ chợ (rộng 2) và lấp gọn trong các ô phố.
// - Bất biến nghiêm ngặt: KHÔNG đè lên đường (roadGap >= r + 0.35), KHÔNG chồng lên nhau (free).
// - Người đi chợ và đoàn voi chở hàng chạy đúng theo tuyến đường đồ thị, đi bên phải.
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, C, TAU, yawOf, alongPath } from './common.js';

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
    part(ball(0.32, 1.4, 0.6, 1), 0xb0783c, { x: -0.6, y: 0.9, z: 0.5 }),
    part(ball(0.28, 1.2, 0.6, 1), 0x6f8a3a, { x: 0.55, y: 0.88, z: 0.5 }),
    part(cyl(0.26, 0.22, 0.55, 7), 0x8a5836, { x: 0, y: 0.98, z: 0.45 }),
    part(cyl(0.24, 0.2, 0.55, 6), 0x5c3c22, { x: 1.45, y: 0.28, z: 0.8 }),
    part(box(0.55, 0.5, 0.55), 0x7c5634, { x: -1.45, y: 0.25, z: 0.75 }),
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
  const { roadGraph, rnd, cx, cz, smokes, roadGap } = ctx;
  const { nodes, edges, main, routes, plaza } = roadGraph;
  const awningsMain = [0xa8281c, 0x9c281e, 0xb83824, 0x8e2418];
  const awningsLane = [0xc8a066, 0xb85a2a, 0xd8c090, 0x8e4a2c, 0xa8281c];
  const tentHides = [0x9a6a44, 0x7c5a3a, 0xa87c4c, 0x8e4a2c, 0xb88c58];

  const tryPlace = (type, x, z, yaw, s, color, r) => {
    if (!ctx.dry(x, z)) return false;
    if (roadGap(x, z) < r + 0.35) return false;
    if (!ctx.free(x, z, r)) return false;
    ctx.reserve(x, z, r, 'market');
    ctx.put(type, x, z, yaw, s, color);
    return true;
  };

  // 1. Sạp hàng xếp đều quanh mép quảng trường trung tâm (r = 12 + 2.2), quay mặt vào trong
  const plazaRingR = plaza.radius + 2.4;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const x = plaza.center[0] + Math.cos(a) * plazaRingR;
    const z = plaza.center[1] + Math.sin(a) * plazaRingR;
    tryPlace('stall', x, z, ctx.face(x, z, ...plaza.center), 1.15, awningsMain[i % awningsMain.length], 1.75);
  }

  // 2. Xếp dãy sạp/nhà lớn dọc hai bên đường chính (main) và đường nhánh (branch), mặt quay thẳng ra đường
  for (const e of edges) {
    if (e.kind === 'bridge' || e.kind === 'lane') continue;
    const a = nodes[e.a], b = nodes[e.b];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 6) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    const nx = -uz, nz = ux;
    const isMain = e.kind === 'main';
    const r = isMain ? 1.8 : 1.65;
    const step = isMain ? 5.2 : 4.8;
    const off = e.width * 0.5 + r + 0.7;
    for (let t = 3.2; t <= len - 3.2; t += step) {
      const px = a[0] + ux * t, pz = a[1] + uz * t;
      for (const s of [-1, 1]) {
        const x = px + nx * off * s, z = pz + nz * off * s;
        tryPlace(
          'stall',
          x,
          z,
          ctx.face(x, z, px, pz),
          isMain ? 1.2 + rnd() * 0.15 : 1.05 + rnd() * 0.18,
          isMain ? awningsMain[Math.floor(rnd() * awningsMain.length)] : awningsLane[Math.floor(rnd() * awningsLane.length)],
          r,
        );
      }
    }
  }

  // 3. Xếp dãy lều nhỏ dọc mép các ngõ chợ (lane), mặt quay thẳng ra ngõ
  for (const e of edges) {
    if (e.kind !== 'lane') continue;
    const a = nodes[e.a], b = nodes[e.b];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 5) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    const nx = -uz, nz = ux;
    const r = 1.5;
    const off = e.width * 0.5 + r + 0.55;
    for (let t = 2.6; t <= len - 2.6; t += 4.2) {
      const px = a[0] + ux * t, pz = a[1] + uz * t;
      for (const s of [-1, 1]) {
        const x = px + nx * off * s, z = pz + nz * off * s;
        const isStall = rnd() < 0.35;
        tryPlace(
          isStall ? 'stall' : 'tent',
          x,
          z,
          ctx.face(x, z, px, pz),
          0.95 + rnd() * 0.25,
          isStall ? awningsLane[Math.floor(rnd() * awningsLane.length)] : tentHides[Math.floor(rnd() * tentHides.length)],
          r,
        );
      }
    }
  }

  // 4. Lấp gọn phần lõi khối chợ phía tây đại lộ (giữ trong đường vòng, hơi cong hữu cơ thay vì lưới cứng)
  for (let gx = -124; gx <= 16; gx += 4.8) {
    for (let gz = -4; gz <= 74; gz += 4.8) {
      // Uốn nhẹ dãy ngõ như anh-tren-cao.webp và cắt gọn góc tây nam để không tràn ra ngoài đường vòng
      const x = gx + Math.sin(gz * 0.085) * 3.0 + (rnd() - 0.5) * 0.9;
      const z = gz + Math.cos(gx * 0.075) * 2.2 + (rnd() - 0.5) * 0.9;
      if (x < -128 || x > 18 || z < -6 || z > 76) continue;
      if (x + z * 0.8 < -118) continue; // cắt góc tây nam sát đường nối đại doanh
      if (Math.hypot(x - plaza.center[0], z - plaza.center[1]) < plaza.radius + 3.2) continue;
      const r = 1.5;
      const isStall = rnd() < 0.38;
      let best = 1e9, tx = 0, tz = 0;
      for (const e of edges) {
        if (e.kind === 'bridge') continue;
        const a = nodes[e.a], b = nodes[e.b];
        const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1;
        const tt = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / L2));
        const qx = a[0] + vx * tt, qz = a[1] + vz * tt, dd = Math.hypot(x - qx, z - qz);
        if (dd < best) (best = dd), (tx = qx), (tz = qz);
      }
      tryPlace(
        isStall ? 'stall' : 'tent',
        x,
        z,
        ctx.face(x, z, tx, tz),
        0.92 + rnd() * 0.38,
        isStall ? awningsLane[Math.floor(rnd() * awningsLane.length)] : tentHides[Math.floor(rnd() * tentHides.length)],
        r,
      );
    }
  }
  ctx.zones.market = [[0, 12]];

  // 5. Cờ đỏ + đèn lồng dọc hai bên đường chính (không đứng lên mặt đường)
  for (let q = 1; q < main.length; q++) {
    const [ax, az] = main[q - 1], [bx2, bz2] = main[q];
    const len = Math.hypot(bx2 - ax, bz2 - az);
    const ux = (bx2 - ax) / (len || 1), uz = (bz2 - az) / (len || 1);
    for (let t = 8; t < len - 4; t += 15) {
      for (const s of [-1, 1]) {
        const x = ax + ux * t - uz * 3.4 * s, z = az + uz * t + ux * 3.4 * s;
        if (ctx.dry(x, z) && roadGap(x, z) >= 0.25 && ctx.free(x, z, 0.35)) {
          ctx.put('banner', x, z, yawOf(ux, uz), 1);
        }
      }
    }
  }

  // Khói bếp nhẹ bốc lên từ 4 cụm trong ô phố chợ
  for (const [kx, kz] of [[-52, -16], [-28, 18], [18, -18], [26, 20]]) {
    smokes.push({ x: cx + kx, z: cz + kz, y: ctx.H(kx, kz) + 3.8, c: 0xd0d4d8 });
  }

  // 6. 3 đoàn voi ma mút chở hàng đi tới lui dọc ĐƯỜNG CHÍNH (đi sát lề phải)
  const caravanPath = main.map(([x, z]) => [cx + x, cz + z]);
  const caravanLine = [...caravanPath, ...caravanPath.slice(0, -1).reverse()];
  ctx.extras.caravanPath = caravanPath;
  const convoys = [
    { start: 0.04, count: 5, gap: 0.028, speed: 0.0040 },
    { start: 0.40, count: 5, gap: 0.028, speed: 0.0036 },
    { start: 0.74, count: 4, gap: 0.028, speed: 0.0042 },
  ];
  const totalMammoths = convoys.reduce((a, c) => a + c.count, 0);

  // 7. 160 người đi chợ đi ĐÚNG theo các tuyến đồ thị đường (lệch về làn phải của hướng đi)
  const walkerRoutes = routes.map((r) => {
    const fwd = r.map(([x, z]) => [cx + x, cz + z]);
    return [...fwd, ...fwd.slice(0, -1).reverse()];
  });
  const walkers = Array.from({ length: 160 }, (_, i) => ({
    pi: i % walkerRoutes.length,
    off: rnd(),
    spd: 0.006 + rnd() * 0.008,
    lane: 0.7 + rnd() * 0.9, // đi bên phải theo chiều di chuyển
    phase: rnd() * TAU,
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
            // Đi lệch nhẹ về bên phải lòng đường chính
            const rx = Math.cos(my) * 1.1, rz = -Math.sin(my) * 1.1;
            const px = mx + rx, pz = mz + rz;
            dummy.position.set(px, ctx.worldH(px, pz) - 0.05, pz);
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
          const [wx, wz, wy] = alongPath(walkerRoutes[w.pi], w.off + time * w.spd);
          const px = wx + Math.cos(wy) * w.lane, pz = wz - Math.sin(wy) * w.lane;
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
