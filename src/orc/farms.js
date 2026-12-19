// Khu 9 & 10 — Cầu gỗ có mái qua sông (x ≈ +55, z ≈ +55), kho tròn, ruộng rào và đồng cỏ đông nam.
// Cầu gỗ vòm dài có mái dốc, lan can, đèn lồng & cờ đỏ; 6 kho tròn mái nón tranh cạnh bờ đông;
// ruộng dải có rào gỗ xen vàng lúa mì / xanh rau kèm người làm ruộng; đồng cỏ có tê giác lông
// và voi ma mút gặm cỏ (động nhẹ), người chăn và chòi nhỏ.
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, hipRoof, tusk, C, TAU } from './common.js';

// Người nông dân / người chăn (~1.7 đơn vị cao)
function farmer(x, y, z, col = 0x7c5a34) {
  return [
    part(box(0.4, 0.42, 0.3), 0x35251a, { x, y: y + 0.21, z }),
    part(box(0.48, 0.72, 0.36), col, { x, y: y + 0.78, z }),
    part(ball(0.23, 1, 1, 1), 0x567238, { x, y: y + 1.38, z }),
    part(cyl(0.45, 0.55, 0.22, 7), C.thatch, { x, y: y + 1.62, z }), // nón rơm
  ];
}

function mammothParts(pack) {
  return [
    part(ball(1.6, 1.05, 1, 1.5), 0x5a3a24, { y: 2.6 }),
    part(ball(1.1, 1, 1, 1), 0x4e3220, { y: 3.2, z: 2.3 }),
    part(cyl(0.22, 0.32, 2, 6), 0x4e3220, { y: 1.9, z: 3.2, rx: 0.3 }),
    ...tusk(-0.55, 2.4, 2.9, 2.4, 0.16, 0, 2.2),
    ...tusk(0.55, 2.4, 2.9, 2.4, 0.16, 0, 2.2),
    ...[-0.8, 0.8].flatMap((x) => [-1.2, 1.2].map((z) => part(cyl(0.38, 0.34, 1.6, 6), 0x4e3220, { x, y: 0.8, z }))),
    ...(pack
      ? [
          part(box(2.4, 1.2, 2.2), 0x8a5a30, { y: 4.1 }),
          part(box(2.6, 0.2, 2.6), C.red, { y: 3.55 }),
          part(ball(0.6, 1, 1, 1), 0xc89a50, { x: 1.3, y: 3.4, z: 0.4 }),
          part(ball(0.6, 1, 1, 1), 0xc89a50, { x: -1.3, y: 3.4, z: -0.4 }),
        ]
      : []),
  ];
}

export function models() {
  // 1. Cầu gỗ có mái (đoạn dài 4): sàn ván dày, lan can gỗ, kèo mái, mái dốc đỏ nâu, đèn lồng & trụ xuống sông
  const coveredSpan = merge([
    part(box(4.8, 0.5, 4.08), C.timber, { y: 0 }),
    ...[-2.2, 2.2].flatMap((x) => [
      part(box(0.28, 2.9, 0.28), C.darkTimber, { x, y: 1.65, z: 0 }),
      part(box(0.18, 0.95, 4.08), C.darkTimber, { x, y: 0.72 }),
      part(box(0.2, 0.2, 4.08), C.timber, { x, y: 1.2 }),
    ]),
    part(hipRoof(6.0, 1.65, 4.5), 0x7c3022, { y: 3.65 }),
    part(box(0.45, 0.3, 4.55), C.darkTimber, { y: 4.45 }),
    part(box(4.8, 3.8, 0.6), C.darkTimber, { y: -2.1 }),
    part(ball(0.2, 1, 1.25, 1), 0xff7a22, { x: 2.3, y: 2.6, glow: 1 }),
  ]);

  // 2. Kho tròn lớn: đế cọc gỗ, thân tròn đan/thạch vàng, đai gỗ, mái nón tranh, cửa gỗ và bao thóc
  const granary = merge([
    part(cyl(2.6, 2.65, 0.45, 12), C.darkTimber, { y: 0.22 }),
    part(cyl(2.4, 2.6, 2.8, 12), C.thatch, { y: 1.7 }),
    part(cone(3.15, 2.2, 12), 0xb98a48, { y: 4.1 }),
    part(cyl(2.62, 2.62, 0.26, 12), 0x6b4a32, { y: 1.4 }),
    part(cyl(2.52, 2.52, 0.24, 12), 0x6b4a32, { y: 2.5 }),
    part(box(1.0, 1.55, 0.14), 0x3a2414, { y: 1.15, z: 2.52 }),
    part(ball(0.4, 1.0, 0.7, 1.0), 0xc8a468, { x: 1.4, y: 0.55, z: 2.5 }),
  ]);

  // 3. Hàng rào gỗ thanh ngang
  const fence = merge([
    ...[-2, 0, 2].map((x) => part(box(0.18, 1.2, 0.18), C.timber, { x, y: 0.6 })),
    part(box(4.15, 0.12, 0.1), C.timber, { y: 0.88 }),
    part(box(4.15, 0.12, 0.1), C.timber, { y: 0.46 }),
  ]);

  // 4. Thửa ruộng dải có luống cây thấp + người làm ruộng
  const field = merge([
    part(box(7.8, 0.18, 5.8), 0x6c5234, { y: 0.09 }),
    ...[-2, -1, 0, 1, 2].map((z) => part(box(7.5, 0.42, 0.48), 0xffffff, { y: 0.26, z: z * 1.05, tint: 1 })),
    ...farmer(-2.2, 0.18, 0.4, 0x8a623c),
  ]);

  // 5. Voi ma mút và tê giác lông
  const mammoth = merge(mammothParts(false));
  const packMammoth = merge(mammothParts(true));
  const rhino = merge([
    part(ball(1.1, 0.9, 0.85, 1.45), 0x6d6156, { y: 1.3 }),
    part(ball(0.7, 0.8, 0.75, 1.1), 0x5c5248, { y: 1.5, z: 1.6 }),
    ...tusk(0, 1.35, 2.2, 1.25, 0.16, 0, 0.6, 0xd8cdb8), // sừng mũi lớn
    ...[-0.55, 0.55].flatMap((x) => [-0.8, 0.8].map((z) => part(cyl(0.24, 0.22, 0.95, 6), 0x524840, { x, y: 0.48, z }))),
  ]);

  return { coveredSpan, granary, fence, field, mammoth, packMammoth, rhino };
}

export function place(ctx) {
  const { rnd, zones, roadGraph } = ctx;

  // Cầu gỗ có mái dáng vòm khớp chính xác hai nút bridgeWest / bridgeEast của đồ thị đường
  const { x: brX, z: brZ, half: brHalf } = roadGraph.bridge;
  const brY = Math.max(ctx.H(brX - brHalf, brZ), ctx.H(brX + brHalf, brZ)) + 2.2;
  for (let t = -brHalf + 2; t <= brHalf - 2; t += 4) {
    const arch = Math.cos((t / brHalf) * Math.PI * 0.45) * 2.2;
    ctx.put('coveredSpan', brX + t, brZ, Math.PI / 2, 1, 0xffffff, brY + arch);
  }
  for (const s of [-1, 1]) {
    for (const e of [-brHalf - 1, brHalf + 1]) {
      ctx.put('banner', brX + e, brZ + s * 3.1, Math.PI / 2, 1.3);
    }
  }
  zones.bridge = [[brX, brZ]];
  zones.bridgeEnds = [[brX - brHalf, brZ], [brX + brHalf, brZ]];

  // Cầu nhỏ phía bắc (z = 12) nối sảnh yến với suối nóng và lối lên vòng đá
  const { x: smX, z: smZ, half: smHalf } = roadGraph.smallBridge;
  const smY = Math.max(ctx.H(smX - smHalf, smZ), ctx.H(smX + smHalf, smZ)) + 1.0;
  for (let t = -smHalf + 2; t <= smHalf - 2; t += 4) {
    ctx.put('coveredSpan', smX + t, smZ, Math.PI / 2, 0.72, 0x9c724c, smY);
  }
  zones.smallBridge = [[smX, smZ]];

  // 6 kho tròn mái nón bên kia sông (x +80…+120, z +50…+80)
  for (const [x, z] of [[86, 56], [96, 58], [106, 55], [90, 68], [102, 72], [112, 65]]) {
    const p = ctx.spot(x, z, 3.1, 7) ?? [x, z];
    ctx.reserve(p[0], p[1], 3.3, 'granary');
    ctx.put('granary', p[0], p[1], rnd() * TAU);
  }
  // Chòi nhỏ của người coi kho / chăn nuôi
  ctx.put('tent', 120, 60, -Math.PI / 2, 1.05, 0x9a6a44);

  // Ruộng dải có rào gỗ (x +80…+180, z +70…+150) xen vàng lúa mì / xanh rau
  const crops = [0x9cab3c, 0xc7ad46, 0x6f9a36, 0xd2b65a];
  for (let gx = 84; gx <= 172; gx += 12) {
    for (let gz = 84; gz <= 140; gz += 12) {
      if (gx > 128 && gz < 108) continue; // nhường chỗ đồng cỏ phía đông
      if (!ctx.ok(gx, gz, 4.4)) continue;
      ctx.reserve(gx, gz, 4.4, 'field');
      ctx.put('field', gx, gz, 0, 1, crops[Math.floor(rnd() * crops.length)]);
      ctx.put('fence', gx, gz - 3.4, 0, 1);
      ctx.put('fence', gx + 4.2, gz, Math.PI / 2, [1.4, 1, 1]);
    }
  }

  // Đàn voi ma mút và tê giác lông gặm cỏ ở đồng cỏ đông nam (x +130…+180, z +40…+110)
  for (let k = 0; k < 8; k++) {
    const p = ctx.spot(134 + rnd() * 44, 48 + rnd() * 58, 2.4, 12, true);
    if (!p) continue;
    ctx.reserve(p[0], p[1], 2.4, 'mammoth');
    ctx.put('mammoth', p[0], p[1], rnd() * TAU, 0.9 + rnd() * 0.22);
  }
  for (let k = 0; k < 6; k++) {
    const p = ctx.spot(132 + rnd() * 44, 46 + rnd() * 56, 2.0, 12, true);
    if (!p) continue;
    ctx.reserve(p[0], p[1], 2.0, 'rhino');
    ctx.put('rhino', p[0], p[1], rnd() * TAU, 0.95 + rnd() * 0.2);
  }
}
