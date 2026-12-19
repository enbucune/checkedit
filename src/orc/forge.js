// Khu 8 — Khu mỏ – luyện – rèn – đường ray – cầu cạn – bánh xe nước (tây nam).
// Góc dưới trái ảnh tham khảo: sườn đá nhiều bậc có cửa hầm mỏ + cần cẩu gỗ treo thùng đá,
// lò luyện hình nón cụt miệng rực lửa bốc khói đen dày, lán rèn có đe + giá vũ khí + thợ rèn Orc,
// 2 bể nước xanh lục tròn lớn bằng đá, bánh xe nước lớn và cầu cạn đá vòm chở đường ray xe quặng.
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, hipRoof, C, TAU, yawOf, alongPath } from './common.js';

// Thợ rèn / thợ mỏ Orc (~1.9 đơn vị cao)
function worker(x, y, z, skin = 0x4e6c34, apron = 0x4a3020) {
  return [
    part(box(0.5, 0.5, 0.35), 0x2a2018, { x, y: y + 0.25, z }),
    part(box(0.62, 0.85, 0.44), apron, { x, y: y + 0.9, z }),
    part(ball(0.28, 1, 1, 1), skin, { x, y: y + 1.6, z }),
    part(cyl(0.05, 0.05, 1.1, 4), C.darkTimber, { x: x + 0.4, y: y + 1.15, z: z + 0.2, rx: 0.5 }),
    part(box(0.32, 0.2, 0.22), 0x3a3d42, { x: x + 0.4, y: y + 1.5, z: z + 0.55 }),
  ];
}

export function models() {
  // 1. Lò luyện hình nón cụt bằng đá/gạch, đai sắt, miệng lò đỏ rực, ống khói cao, đống than
  const furnace = merge([
    part(cyl(2.8, 3.1, 1.0, 8), C.rock, { y: 0.5 }),
    part(cyl(1.4, 2.7, 4.8, 9), 0x5d5650, { y: 3.1 }),
    part(cyl(2.15, 2.25, 0.28, 9), 0x2e2e32, { y: 2.8 }), // đai sắt
    part(cyl(1.65, 1.75, 0.25, 9), 0x2e2e32, { y: 4.5 }), // đai sắt trên
    part(cyl(0.62, 0.78, 5.2, 8), 0x4a4440, { y: 7.8 }), // ống khói cao
    part(cyl(0.82, 0.65, 0.5, 8), 0x383330, { y: 10.5 }),
    // Miệng lò đỏ rực và dòng xỉ nóng
    part(box(1.5, 1.4, 0.35), 0xff520e, { y: 1.4, z: 2.25, glow: 1 }),
    part(box(0.8, 0.85, 0.25), 0xffaa28, { y: 1.35, z: 2.4, glow: 1 }),
    part(box(1.8, 0.3, 1.0), 0xff520e, { y: 0.25, z: 2.85, glow: 1 }),
    // Đống than và thùng gỗ bên cạnh
    part(ball(0.85, 1.2, 0.55, 1), 0x262422, { x: -2.4, y: 0.45, z: 1.4 }),
    part(cyl(0.32, 0.28, 0.7, 6), C.timber, { x: 2.3, y: 0.35, z: 1.6 }),
  ]);

  // 2. Lán rèn mái tôn nâu đỏ rộng kiểu xưởng công nghiệp, lửa đỏ bên trong, đe, giá vũ khí, thợ rèn Orc
  const smithy = merge([
    part(box(8.8, 0.35, 6.2), C.rock, { y: 0.18 }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(cyl(0.16, 0.18, 3.6, 5), C.timber, { x: x * 3.8, y: 1.8, z: z * 2.5 }))),
    part(box(9.2, 0.32, 6.6), 0x823c26, { y: 3.7, rx: 0.12 }),
    part(box(8.8, 0.22, 0.4), 0x3a322e, { y: 3.88, z: 3.0 }),
    // Lò rèn rực lửa
    part(box(2.3, 1.25, 1.6), 0x5d5650, { x: -1.8, y: 0.78 }),
    part(box(1.7, 0.42, 1.1), 0xff6210, { x: -1.8, y: 1.42, glow: 1 }),
    // Đe sắt
    part(box(0.95, 0.7, 0.5), 0x2e2e32, { x: 1.1, y: 0.62, z: 0.4 }),
    part(box(1.2, 0.28, 0.35), 0x484b52, { x: 1.1, y: 1.0, z: 0.4 }),
    // Giá vũ khí (kiếm, rìu)
    part(box(2.2, 1.0, 0.85), C.timber, { x: 2.3, y: 0.65, z: -1.65 }),
    part(box(0.14, 1.8, 0.08), 0xb8bcc2, { x: 1.7, y: 1.65, z: -1.65 }),
    part(box(0.14, 2.0, 0.08), 0xb8bcc2, { x: 2.3, y: 1.75, z: -1.65 }),
    part(box(0.42, 0.34, 0.08), 0x9aa0a6, { x: 2.9, y: 2.05, z: -1.65 }),
    part(cyl(0.05, 0.05, 1.6, 4), C.darkTimber, { x: 2.9, y: 1.35, z: -1.65 }),
    // Thợ rèn Orc đứng cạnh đe
    ...worker(0.2, 0.28, 1.4, 0x4a6830, 0x523422),
    ...worker(-3.0, 0.28, 1.6, 0x547438, 0x3e2a1a),
  ]);

  const oreHeap = merge([
    part(ball(1.4, 1.1, 0.62, 1), 0x2f2c2a, { y: 0.3 }),
    part(ball(0.95, 1.0, 0.5, 0.9), 0x3f3b38, { x: 0.9, y: 0.25, z: 0.6 }),
    part(cyl(0.32, 0.28, 0.75, 6), C.timber, { x: -1.3, y: 0.38, z: 0.8 }),
  ]);

  // 3. Cửa hầm mỏ khung gỗ cắm SÁT VÀO mặt vách đá bậc thang: vách ốp đá xám liền khối,
  //    giàn gỗ, cần cẩu treo thùng đá, đèn lồng sáng, đống đá vụn và thợ mỏ trên bậc
  const mine = merge([
    // Khối đá ốp ôm sát vách bậc phía sau (ăn sâu vào sườn -z để không hở chân)
    part(box(14.0, 7.6, 5.5), 0x625e59, { y: 3.4, z: -2.4 }),
    part(box(12.2, 4.4, 4.2), 0x524e4a, { y: 7.4, z: -3.4 }),
    // Hai bên gờ đá thô và đống đá vụn dưới chân vách
    part(ball(2.2, 1.3, 0.85, 1.1), 0x5c5854, { x: -4.8, y: 0.4, z: 2.2 }),
    part(ball(1.9, 1.2, 0.7, 1.0), 0x4c4844, { x: 4.8, y: 0.35, z: 2.5 }),
    part(ball(1.2, 1.1, 0.6, 1.0), 0x383430, { x: -2.8, y: 0.3, z: 3.8 }),
    // Hốc hầm tối sâu cắm vào mặt vách + khung gỗ dày chống hầm
    part(box(3.8, 3.8, 3.0), 0x0e0704, { y: 1.9, z: -0.2 }),
    ...[-1.95, 1.95].map((x) => part(box(0.58, 4.4, 0.58), C.timber, { x, y: 2.2, z: 1.3 })),
    part(box(5.0, 0.68, 0.72), C.timber, { y: 4.4, z: 1.3 }),
    // Giàn gỗ bảo trì phía trên cửa hầm
    part(box(7.6, 0.32, 2.2), C.timber, { y: 5.5, z: 1.1 }),
    ...[-3.4, 3.4].map((x) => part(box(0.32, 5.5, 0.32), C.darkTimber, { x, y: 2.75, z: 1.8 })),
    // Đèn lồng sáng hai bên cửa hầm
    part(box(0.6, 0.72, 0.28), C.fire, { x: -1.95, y: 2.9, z: 1.65, glow: 1 }),
    part(box(0.6, 0.72, 0.28), C.fire, { x: 1.95, y: 2.9, z: 1.65, glow: 1 }),
    // Cần cẩu gỗ có ròng rọc treo thùng đá
    part(box(0.45, 7.2, 0.45), C.darkTimber, { x: 4.2, y: 3.6, z: 2.8 }),
    part(box(0.34, 0.38, 4.8), C.timber, { x: 4.2, y: 6.8, z: 4.5, rx: 0.25 }),
    part(cyl(0.05, 0.05, 3.0, 4), 0x26221e, { x: 4.2, y: 4.6, z: 6.2 }),
    part(box(1.25, 0.85, 1.25), C.timber, { x: 4.2, y: 2.7, z: 6.2 }),
    part(ball(0.48, 1, 0.52, 1), 0x2f2c2a, { x: 4.2, y: 3.2, z: 6.2 }),
    // Thợ mỏ bên cửa hầm và trên giàn gỗ bậc đá
    ...worker(-3.2, 0, 3.2, 0x526e36, 0x3f2c1c),
    ...worker(-1.8, 5.65, 1.2, 0x4a6830, 0x4e3220),
  ]);

  // 4. Bể nước xanh lục tròn lớn bằng đá
  const waterTank = merge([
    part(cyl(3.8, 4.0, 2.6, 14), C.stone, { y: 1.3 }),
    part(cyl(3.3, 3.3, 2.65, 14), 0x3e9e98, { y: 1.35, glow: 0.1 }),
    part(cyl(4.05, 4.05, 0.25, 14), 0x2e2e32, { y: 1.0 }),
    part(cyl(4.05, 4.05, 0.25, 14), 0x2e2e32, { y: 2.0 }),
  ]);

  const rail = merge([
    ...[-0.5, 0.5].map((x) => part(box(0.1, 0.12, 2.05), 0x3a3634, { x, y: 0.2 })),
    ...[-0.65, 0, 0.65].map((z) => part(box(1.5, 0.1, 0.25), C.timber, { y: 0.08, z })),
  ]);

  const cart = merge([
    part(box(1.25, 0.72, 1.65), C.timber, { y: 0.66 }),
    part(ball(0.62, 1, 0.52, 1.2), 0x262422, { y: 1.08 }),
    ...[-0.68, 0.68].flatMap((x) => [-0.52, 0.52].map((z) => part(cyl(0.26, 0.26, 0.12, 8).rotateZ(Math.PI / 2), 0x2e2e30, { x, y: 0.28, z }))),
  ]);

  // Bánh xe nước lớn quay quanh trục X
  const wheelParts = [part(cyl(0.55, 0.55, 2.0, 8).rotateZ(Math.PI / 2), C.darkTimber)];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    wheelParts.push(part(box(1.5, 0.18, 1.35), C.timber, { y: Math.cos(a) * 4.0, z: Math.sin(a) * 4.0, rx: a }));
    wheelParts.push(part(box(0.28, 4.0, 0.22), C.darkTimber, { y: Math.cos(a) * 2.0, z: Math.sin(a) * 2.0, rx: a }));
  }
  const waterwheel = merge(wheelParts);
  const wheelFrame = merge([
    ...[-1.3, 1.3].map((x) => part(box(0.45, 5.2, 0.65), C.darkTimber, { x, y: 2.6 })),
    part(box(1.1, 0.65, 8.8), C.timber, { x: -2.2, y: 4.8, z: -3.2 }),
    part(box(4.4, 3.2, 4.4), 0x5d5650, { x: -4.4, y: 1.6 }),
    part(hipRoof(5.4, 1.6, 5.4), 0x6b4a32, { x: -4.4, y: 4.0 }),
    part(box(1.1, 1.3, 0.18), 0xff6a20, { x: -4.4, y: 1.2, z: 2.25, glow: 1 }),
  ]);

  // Cầu cạn đá vòm cho đường ray (đoạn dài 6, trụ cắm xuống lòng sông)
  const archSpan = merge([
    part(box(3.6, 0.85, 6.08), 0x8a8278, { y: 0 }),
    part(box(3.6, 6.5, 1.45), 0x7b736a, { y: -3.55 }),
    part(box(3.8, 0.55, 0.45), 0x6b645c, { y: 0.62, z: 2.9 }),
    part(box(3.8, 0.55, 0.45), 0x6b645c, { y: 0.62, z: -2.9 }),
  ]);

  // Cần cẩu gỗ khu rèn (mẫu dự phòng; thay bằng GLB orcCrane khi tải xong)
  const orcCrane = merge([
    part(box(5.0, 0.9, 4.4), 0x3b3631, { y: 0.45 }),
    part(cyl(0.18, 0.24, 9.6, 5), C.darkTimber, { x: -1.1, y: 4.8, rz: -0.15 }),
    part(cyl(0.18, 0.24, 9.6, 5), C.darkTimber, { x: 1.1, y: 4.8, rz: 0.15 }),
    part(box(0.35, 11.5, 0.35), C.timber, { y: 7.4, z: 2.6, rx: 0.56 }),
    part(cyl(0.85, 0.65, 1.1, 7), 0x4a4a4a, { y: 6.4, z: 6.5 }),
  ]);

  return { furnace, smithy, oreHeap, mine, waterTank, rail, cart, waterwheel, wheelFrame, archSpan, orcCrane };
}

export function place(ctx) {
  const { cx, cz, smokes, zones, rnd, extras } = ctx;

  // 6 lò luyện hình nón đá (cao ~10.6, bảng tỉ lệ 9–12) đứng sát nhau miệng đỏ rực, khói đen dày
  for (const [x, z] of [[-136, 98], [-116, 108], [-98, 100], [-126, 124], [-86, 124], [-76, 92]]) {
    const p = ctx.spot(x, z, 3.8, 8) ?? [x, z];
    ctx.reserve(p[0], p[1], 4.2, 'forge');
    const y = ctx.foot(p[0], p[1], 2.8) - 0.1;
    ctx.put('furnace', p[0], p[1], ctx.face(p[0], p[1], 0, 100), 0.98, 0xffffff, y);
    smokes.push({ x: cx + p[0], z: cz + p[1], y: y + 10.6, c: 0x222020, thick: true });
  }

  // 14 lán rèn mái nâu đỏ nối liền sát nhau (cao ~5.8, bảng tỉ lệ 5–8) kèm đống quặng đen
  for (const [x, z] of [
    [-124, 88], [-104, 86], [-84, 114], [-108, 128], [-70, 106], [-134, 114],
    [-146, 106], [-96, 126], [-64, 122], [-46, 92], [-36, 114], [-20, 104],
    [-58, 86], [-32, 92],
  ]) {
    const p = ctx.spot(x, z, 3.2, 8) ?? [x, z];
    ctx.reserve(p[0], p[1], 3.4, 'forge');
    ctx.put('smithy', p[0], p[1], ctx.face(p[0], p[1], 0, 100), 1.35);
    ctx.put('oreHeap', p[0] + 4.2, p[1] - 1.8, rnd() * TAU, 1.3);
  }

  // 4 cửa hầm mỏ cắm sát vào mặt vách các bậc đá xám tây (x ≈ -150 / -170)
  const mines = [[-150, 15], [-150, 42], [-170, 28], [-170, 72]];
  for (const [mx, mz] of mines) {
    ctx.reserve(mx, mz, 4.8, 'mine');
    ctx.put('mine', mx, mz, Math.PI / 2, 1, 0xffffff, ctx.H(mx + 4, mz) - 0.45);
  }

  // 2 bể nước xanh lục tròn lớn giữa chợ và khu rèn (x ≈ -90, z ≈ +55)
  for (const [tx, tz] of [[-94, 54], [-84, 58]]) {
    ctx.reserve(tx, tz, 5.2, 'waterTank');
    ctx.put('waterTank', tx, tz, 0, 1.35, 0xffffff, ctx.foot(tx, tz, 4.2) - 0.15);
  }
  // Vòng 30: Cần cẩu gỗ ở khu rèn tây nam (nhìn rõ từ khán đài V1 như nền anh-dau-truong.webp)
  ctx.reserve(-128, 76, 4.5, 'crane');
  ctx.put('orcCrane', -128, 76, 0.72, 1.15, 0xffffff, ctx.foot(-128, 76, 3.0) - 0.1);

  // Bánh xe nước lớn quay ở x ≈ -55, z ≈ +105 bên kênh dẫn
  const ww = [-55, 105];
  ctx.reserve(ww[0], ww[1], 4.8, 'waterwheel');
  const wheelY = ctx.H(ww[0], ww[1]) + 2.8;
  ctx.put('wheelFrame', ww[0], ww[1], 0, 1, 0xffffff, ctx.H(ww[0], ww[1]) - 0.2);
  extras.wheel = { x: cx + ww[0], z: cz + ww[1], y: wheelY };

  // Đường ray: cửa hầm mỏ (x=-150, z=15) → bãi lò luyện → cầu cạn đá nhiều vòm (z=140) → BẾN QUẶNG bờ tây sông
  const rz = 140;
  const rv = ctx.riverMid(rz);
  const riverX = rv.mid ?? ctx.riverX(rz);
  const rh = Math.max(8, (rv.half ?? 6.5) + 2);
  const pierX = riverX - rh;
  const railPath = [
    [mines[0][0] + 4, mines[0][1]],
    [-136, 98],
    [-112, 118],
    [-76, 140],
    [pierX, rz],
  ];
  const railPts = [];
  let bridgeY = null;
  for (let q = 1; q < railPath.length; q++) {
    const [ax, az] = railPath[q - 1], [bx2, bz2] = railPath[q];
    const len = Math.hypot(bx2 - ax, bz2 - az);
    const yaw = yawOf(bx2 - ax, bz2 - az);
    const bridge = q === 4; // cầu cạn đá nhiều vòm kéo dài từ x=-76 tới bến quặng bên bờ sông
    if (bridge && bridgeY === null) bridgeY = Math.max(ctx.H(ax, az), ctx.H(bx2, bz2)) + 1.8;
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
  // Bến quặng tại đầu cuối đường ray sát bờ sông (đống quặng, bệ gỗ, cột đèn)
  ctx.reserve(pierX, rz, 5, 'orePier');
  ctx.put('oreHeap', pierX - 2.5, rz - 4.2, 0.3, 1.35, 0xffffff, ctx.H(pierX - 2.5, rz - 4.2));
  ctx.put('oreHeap', pierX - 2.5, rz + 4.2, -0.4, 1.2, 0xffffff, ctx.H(pierX - 2.5, rz + 4.2));
  ctx.put('banner', pierX + 0.5, rz - 3.6, 0, 1.2);
  zones.rail = railPath;
  zones.orePier = [[pierX, rz]];
  extras.railPts = railPts;

  const railFwd = railPts.map(([x, z]) => [x, z]);
  const railLine = [...railFwd, ...railFwd.slice(0, -1).reverse()]; // xe quặng chạy đi về giữa mỏ và bến quặng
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
        dummy.rotation.set(time * 0.85, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(0, dummy.matrix);
        mesh.instanceMatrix.needsUpdate = true;
      },
    },
    {
      type: 'cart',
      count: 7,
      color: 0xffffff,
      update(time, dummy, mesh) {
        for (let i = 0; i < 7; i++) {
          const [x, z, yaw] = alongPath(railLine, time * 0.0085 + i / 7);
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
