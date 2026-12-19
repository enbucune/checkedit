// Khu 4 — Chợ lều giữa thành (x -110…+60, z -40…+40), đường chính và đoàn voi ma mút chở hàng.
// Vòng 5 sẽ bổ sung ngõ ngoằn ngoèo, người mua bán, hàng hoá, thùng, bao.
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, C, TAU, yawOf, alongPath } from './common.js';

export function models() {
  const tent = merge([
    part(cone(1.7, 2.8, 6), 0xffffff, { y: 1.4, tint: 1 }),
    part(cyl(0.05, 0.05, 1, 4), C.darkTimber, { y: 3.1 }),
    part(box(0.7, 0.9, 0.1), 0x2a1a10, { y: 0.45, z: 1.2 }),
  ]);
  const stall = merge([
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(cyl(0.06, 0.06, 1.8, 4), C.timber, { x: x * 1.1, y: 0.9, z: z * 0.7 }))),
    part(box(2.2, 0.6, 0.8), C.timber, { y: 0.4, z: 0.5 }),
    part(box(2.6, 0.12, 1.9), 0xffffff, { y: 1.9, rx: 0.25, tint: 1 }),
    part(ball(0.3, 1.4, 0.6, 1), 0xb0783c, { x: -0.5, y: 0.85, z: 0.5 }),
    part(ball(0.28, 1.2, 0.6, 1), 0x6f8a3a, { x: 0.5, y: 0.85, z: 0.5 }),
  ]);
  const banner = merge([
    part(cyl(0.07, 0.09, 6, 5), C.darkTimber, { y: 3 }),
    part(box(1.1, 3, 0.08), C.red, { x: 0.6, y: 4.3 }),
    part(box(0.12, 0.6, 0.6), C.bone, { y: 6.2 }),
  ]);
  return { tent, stall, banner };
}

export function place(ctx) {
  const { roads, routes, rnd, cx, cz } = ctx;
  const main = roads.main;
  const awnings = [0xa8281c, 0xc8a066, 0x8e4a2c, 0xb85a2a, 0xd8c090];
  const tentHides = [0x9a6a44, 0x7c5a3a, 0xa87c4c, 0x8e4a2c];

  // Rải lều da và sạp hàng dày đặc trong vùng chợ (x -110…+60, z -40…+40)
  for (let k = 0, n = 0; k < 6000 && n < 240; k++) {
    const x = -108 + rnd() * 165;
    const z = -38 + rnd() * 76;
    const r = 1.4;
    if (!ctx.ok(x, z, r)) continue;
    ctx.reserve(x, z, r, 'market');
    n++;
    let best = 1e9, tx = 0, tz = 0;
    for (const p of routes) {
      for (let q = 1; q < p.length; q++) {
        const [ax, az] = p[q - 1], [bx2, bz2] = p[q];
        const vx = bx2 - ax, vz = bz2 - az, L2 = vx * vx + vz * vz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
        const qx = ax + vx * t, qz = az + vz * t, dd = Math.hypot(x - qx, z - qz);
        if (dd < best) (best = dd), (tx = qx), (tz = qz);
      }
    }
    const near = best < 4.5;
    ctx.put(
      near ? 'stall' : 'tent',
      x,
      z,
      ctx.face(x, z, tx, tz),
      0.9 + rnd() * 0.35,
      near ? awnings[Math.floor(rnd() * awnings.length)] : tentHides[Math.floor(rnd() * tentHides.length)],
    );
  }
  ctx.zones.market = [[-25, 0]];

  // Cờ đỏ dọc hai bên đường chính từ cầu gỗ xuyên chợ lên cổng nam đấu trường
  for (let q = 1; q < main.length; q++) {
    const [ax, az] = main[q - 1], [bx2, bz2] = main[q];
    const len = Math.hypot(bx2 - ax, bz2 - az);
    for (let t = 8; t < len; t += 14) {
      const ux = (bx2 - ax) / len, uz = (bz2 - az) / len;
      for (const s of [-1, 1]) {
        const x = ax + ux * t - uz * 3.0 * s, z = az + uz * t + ux * 3.0 * s;
        if (ctx.dry(x, z) && ctx.free(x, z, 0.35)) ctx.put('banner', x, z, yawOf(ux, uz), 1);
      }
    }
  }

  // Đoàn voi ma mút chở hàng đi tới lui trên đường chính
  const caravanPath = main.map(([x, z]) => [cx + x, cz + z]);
  const caravanLine = [...caravanPath, ...caravanPath.slice(0, -1).reverse()];
  ctx.extras.caravanPath = caravanPath;

  return {
    type: 'packMammoth',
    count: 5,
    color: 0xffffff,
    update(time, dummy, mesh) {
      for (let i = 0; i < 5; i++) {
        const [mx, mz, my] = alongPath(caravanLine, time * 0.004 + i * 0.035);
        dummy.position.set(mx, ctx.worldH(mx, mz) - 0.05, mz);
        dummy.rotation.set(0, my, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
