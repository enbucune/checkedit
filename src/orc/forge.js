// Khu 8 — Khu mỏ – luyện – rèn – đường ray – cầu cạn – bánh xe nước (tây nam).
// Sườn mỏ x -180…-110, z -20…+80; lò luyện x -110…-60, z +40…+80; bánh xe nước x ≈ -30, z ≈ +60;
// ray chạy về đông tới cầu cạn đá vòm qua sông ở z ≈ +95.
import { part, merge } from '../models.js';
import { box, cyl, ball, hipRoof, C, TAU, yawOf, alongPath } from './common.js';

export function models() {
  // Lò luyện hình nón, ống khói cao, miệng lò sáng
  const furnace = merge([
    part(cyl(1.3, 2.6, 4.5, 8), 0x5d5650, { y: 2.25 }),
    part(cyl(0.55, 0.7, 4.5, 8), 0x4a4440, { y: 6.7 }),
    part(box(1.2, 1.2, 0.3), 0xff5a10, { y: 1, z: 2.1, glow: 1 }),
  ]);
  const smithy = merge([
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(cyl(0.12, 0.14, 2.8, 5), C.timber, { x: x * 2.2, y: 1.4, z: z * 1.5 }))),
    part(box(5.2, 0.25, 3.8), 0x6b4a32, { y: 2.9, rx: 0.12 }),
    part(box(1.6, 1, 1.2), 0x5d5650, { x: -1, y: 0.5 }),
    part(box(1, 0.3, 0.8), 0xff6a10, { x: -1, y: 1.05, glow: 1 }),
    part(box(0.7, 0.6, 0.4), 0x2e2e30, { x: 1, y: 0.3 }),
    part(box(1.4, 0.8, 0.8), C.timber, { x: 1.6, y: 0.4, z: -1.2 }),
  ]);
  const oreHeap = part(ball(1.3, 1, 0.55, 1), 0x2f2c2a);
  const mine = merge([
    part(ball(5, 1.2, 0.8, 1), C.rock, { y: 1.4, z: -2.5 }),
    part(box(3, 3, 1.5), 0x120a06, { y: 1.5, z: 1.4 }),
    ...[-1.6, 1.6].map((x) => part(box(0.4, 3.6, 0.4), C.timber, { x, y: 1.8, z: 2.2 })),
    part(box(4, 0.5, 0.5), C.timber, { y: 3.7, z: 2.2 }),
    part(box(0.6, 0.6, 0.2), C.fire, { x: -1.6, y: 2.6, z: 2.5, glow: 1 }),
  ]);
  const rail = merge([
    ...[-0.5, 0.5].map((x) => part(box(0.1, 0.12, 2.05), 0x3a3634, { x, y: 0.2 })),
    ...[-0.65, 0, 0.65].map((z) => part(box(1.5, 0.1, 0.25), C.timber, { y: 0.08, z })),
  ]);
  const cart = merge([
    part(box(1.2, 0.7, 1.6), C.timber, { y: 0.65 }),
    part(ball(0.6, 1, 0.5, 1.2), 0x2f2c2a, { y: 1.05 }),
    ...[-0.65, 0.65].flatMap((x) => [-0.5, 0.5].map((z) => part(cyl(0.25, 0.25, 0.12, 8).rotateZ(Math.PI / 2), 0x2e2e30, { x, y: 0.28, z }))),
  ]);
  // Bánh xe nước: trục theo X, quay quanh X
  const wheelParts = [part(cyl(0.5, 0.5, 1.8, 8).rotateZ(Math.PI / 2), C.darkTimber)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    wheelParts.push(part(box(1.4, 0.15, 1.3), C.timber, { y: Math.cos(a) * 3.6, z: Math.sin(a) * 3.6, rx: a }));
    wheelParts.push(part(box(0.25, 3.6, 0.2), C.darkTimber, { y: Math.cos(a) * 1.8, z: Math.sin(a) * 1.8, rx: a }));
  }
  const waterwheel = merge(wheelParts);
  const wheelFrame = merge([
    ...[-1.2, 1.2].map((x) => part(box(0.4, 4.6, 0.6), C.darkTimber, { x, y: 2.3 })),
    part(box(1, 0.6, 8), C.timber, { x: -2, y: 4.4, z: -3 }),
    part(box(4, 3, 4), 0x5d5650, { x: -4.2, y: 1.5 }),
    part(hipRoof(5, 1.4, 5), 0x6b4a32, { x: -4.2, y: 3.7 }),
  ]);
  // Cầu đá vòm cho đường ray (đoạn dài 6, trụ cắm xuống lòng sông)
  const archSpan = merge([
    part(box(3.4, 0.8, 6.05), 0x8a8278, { y: 0 }),
    part(box(3.4, 6, 1.4), 0x7b736a, { y: -3.4 }),
    part(box(3.6, 0.5, 0.4), 0x6b645c, { y: 0.6, x: 0, z: 2.9 }),
  ]);

  return { furnace, smithy, oreHeap, mine, rail, cart, waterwheel, wheelFrame, archSpan };
}

export function place(ctx) {
  const { cx, cz, smokes, zones, rnd, extras } = ctx;

  // 3–4 lò luyện hình nón ở x -110…-60, z +40…+80, bốc khói đen dày
  for (const [x, z] of [[-102, 52], [-86, 62], [-70, 56], [-94, 72]]) {
    const p = ctx.spot(x, z, 3.2, 8) ?? [x, z];
    ctx.reserve(p[0], p[1], 3.5, 'forge');
    const y = ctx.foot(p[0], p[1], 2.4) - 0.1;
    ctx.put('furnace', p[0], p[1], ctx.face(p[0], p[1], 0, 0), 1, 0xffffff, y);
    smokes.push({ x: cx + p[0], z: cz + p[1], y: y + 9, c: 0x2c2a2a });
  }

  // Lán rèn và đống quặng cạnh lò
  for (const [x, z] of [[-82, 46], [-66, 48], [-74, 70], [-58, 64]]) {
    const p = ctx.spot(x, z, 3.2, 8) ?? [x, z];
    ctx.reserve(p[0], p[1], 3.4, 'forge');
    ctx.put('smithy', p[0], p[1], ctx.face(p[0], p[1], 0, 0));
    ctx.put('oreHeap', p[0] + 3.2, p[1] - 1.5, rnd() * TAU);
  }

  // 3 cửa hầm mỏ trên sườn đá tây nam (x -180…-110, z -20…+80), mặt quay về đông
  const mines = [[-132, 8], [-128, 38], [-124, 68]];
  for (const [mx, mz] of mines) {
    ctx.reserve(mx, mz, 4.5, 'mine');
    ctx.put('mine', mx, mz, Math.PI / 2, 1, 0xffffff, ctx.H(mx + 3, mz) - 0.2);
  }

  // Bánh xe nước ở x ≈ -30, z ≈ +60
  const ww = [-30, 60];
  ctx.reserve(ww[0], ww[1], 4.5, 'waterwheel');
  const wheelY = ctx.H(ww[0], ww[1]) + 2.6;
  ctx.put('wheelFrame', ww[0], ww[1], 0, 1, 0xffffff, ctx.H(ww[0], ww[1]) - 0.2);
  extras.wheel = { x: cx + ww[0], z: cz + ww[1], y: wheelY };

  // Đường ray từ cửa mỏ → lò luyện → cầu cạn đá vòm chạy về đông tới sông (z ≈ +95)
  const rz = 95;
  const rv = ctx.riverMid(rz);
  const riverX = rv.mid ?? ctx.riverX(rz);
  const rh = Math.max(8, (rv.half ?? 6) + 3);
  const railPath = [
    [mines[1][0] + 4, mines[1][1]],
    [-100, 66],
    [-65, rz],
    [riverX - rh - 4, rz],
    [riverX - rh, rz],
    [riverX + rh, rz],
    [riverX + rh + 6, rz],
  ];
  const railPts = [];
  let bridgeY = null;
  for (let q = 1; q < railPath.length; q++) {
    const [ax, az] = railPath[q - 1], [bx2, bz2] = railPath[q];
    const len = Math.hypot(bx2 - ax, bz2 - az);
    const yaw = yawOf(bx2 - ax, bz2 - az);
    const bridge = q === 5;
    if (bridge) bridgeY = Math.max(ctx.H(ax, az), ctx.H(bx2, bz2)) + 0.5;
    const step = bridge ? 6 : 2;
    for (let t = step / 2; t < len; t += step) {
      const x = ax + ((bx2 - ax) * t) / len, z = az + ((bz2 - az) * t) / len;
      if (bridge) {
        ctx.put('archSpan', x, z, yaw, 1, 0xffffff, bridgeY - 0.4);
        ctx.put('rail', x - 2, z, yaw, 1, 0xffffff, bridgeY);
        ctx.put('rail', x, z, yaw, 1, 0xffffff, bridgeY);
        ctx.put('rail', x + 2, z, yaw, 1, 0xffffff, bridgeY);
      } else if (ctx.dry(x, z)) {
        ctx.put('rail', x, z, yaw, 1, 0xffffff, ctx.H(x, z) - 0.02);
      }
      railPts.push([cx + x, cz + z, bridge ? bridgeY : ctx.H(x, z), yaw]);
    }
  }
  zones.rail = railPath;
  extras.railPts = railPts;

  const railLine = railPts.map(([x, z]) => [x, z]);
  const railY = (x, z) => {
    let best = null, bd = 1e9;
    for (const p of railPts) {
      const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
      if (d < bd) (bd = d), (best = p);
    }
    return best ? best[2] : ctx.worldH(x, z);
  };

  return [
    {
      type: 'waterwheel',
      count: 1,
      color: 0xffffff,
      update(time, dummy, mesh) {
        dummy.position.set(extras.wheel.x, extras.wheel.y, extras.wheel.z);
        dummy.rotation.set(time * 0.8, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(0, dummy.matrix);
        mesh.instanceMatrix.needsUpdate = true;
      },
    },
    {
      type: 'cart',
      count: 5,
      color: 0xffffff,
      update(time, dummy, mesh) {
        for (let i = 0; i < 5; i++) {
          const [x, z, yaw] = alongPath(railLine, time * 0.008 + i * 0.2);
          dummy.position.set(x, railY(x, z) + 0.1, z);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      },
    },
  ];
}
