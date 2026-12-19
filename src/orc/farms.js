// Khu 9 & 10 — Cầu gỗ có mái qua sông (x ≈ +55, z ≈ +55), kho tròn, ruộng rào và đồng cỏ đông nam.
// Kho tròn x +80…+120, z +50…+80; ruộng x +80…+180, z +70…+150; đồng cỏ x +130…+180, z +40…+110.
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, hipRoof, tusk, C, TAU } from './common.js';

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
  // Cầu gỗ có mái (đoạn dài 4)
  const coveredSpan = merge([
    part(box(4.6, 0.45, 4.05), C.timber, { y: 0 }),
    ...[-2.1, 2.1].flatMap((x) => [
      part(box(0.25, 2.6, 0.25), C.darkTimber, { x, y: 1.5, z: 0 }),
      part(box(0.15, 0.9, 4.05), C.darkTimber, { x, y: 0.7 }),
    ]),
    part(hipRoof(5.6, 1.4, 4.4), 0x8a3424, { y: 3.4 }),
    part(box(4.6, 2.6, 0.5), C.darkTimber, { y: -1.6 }),
  ]);
  const granary = merge([
    part(cyl(2.3, 2.5, 2.6, 12), C.thatch, { y: 1.3 }),
    part(cone(2.9, 1.9, 12), 0xb98a48, { y: 3.55 }),
    part(cyl(2.52, 2.52, 0.25, 12), 0x6b4a32, { y: 1.6 }),
    part(box(0.9, 1.4, 0.1), 0x3a2414, { y: 0.7, z: 2.45 }),
  ]);
  const fence = merge([
    ...[-2, 0, 2].map((x) => part(box(0.16, 1.1, 0.16), C.timber, { x, y: 0.55 })),
    part(box(4.1, 0.1, 0.1), C.timber, { y: 0.8 }),
    part(box(4.1, 0.1, 0.1), C.timber, { y: 0.4 }),
  ]);
  const field = merge([
    part(box(7.6, 0.18, 5.6), 0xffffff, { y: 0.09, tint: 1 }),
    ...[-2, -1, 0, 1, 2].map((z) => part(box(7.4, 0.32, 0.4), 0xffffff, { y: 0.2, z: z * 1.05, tint: 1 })),
  ]);
  const mammoth = merge(mammothParts(false));
  const packMammoth = merge(mammothParts(true));

  return { coveredSpan, granary, fence, field, mammoth, packMammoth };
}

export function place(ctx) {
  const { rnd, zones } = ctx;

  // Cầu gỗ có mái qua nhánh sông đông ở z ≈ +55, nối chợ với bờ đông
  const brZ = 55;
  const rv = ctx.riverMid(brZ);
  const brX = rv.mid ?? ctx.riverX(brZ);
  const brHalf = Math.max(8, Math.ceil(((rv.half ?? 6) + 3) / 4) * 4);
  const brY = Math.max(ctx.H(brX - brHalf - 1, brZ), ctx.H(brX + brHalf + 1, brZ)) + 0.3;
  // Các đoạn cầu quay ngang theo trục X (yaw = π/2)
  for (let t = -brHalf + 2; t <= brHalf - 2; t += 4) {
    ctx.put('coveredSpan', brX + t, brZ, Math.PI / 2, 1, 0xffffff, brY);
  }
  for (const s of [-1, 1]) {
    for (const e of [-brHalf - 1, brHalf + 1]) {
      ctx.put('banner', brX + e, brZ + s * 3, Math.PI / 2, 1.15);
    }
  }
  zones.bridge = [[brX, brZ]];

  // 4–6 kho tròn mái nón bên kia sông (x +80…+120, z +50…+80)
  for (const [x, z] of [[86, 56], [96, 58], [106, 55], [90, 68], [102, 72]]) {
    const p = ctx.spot(x, z, 3.1, 7) ?? [x, z];
    ctx.reserve(p[0], p[1], 3.3, 'granary');
    ctx.put('granary', p[0], p[1], rnd() * TAU);
  }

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

  // Đàn voi ma mút gặm cỏ ở đồng cỏ đông nam (x +130…+180, z +40…+110)
  for (let k = 0; k < 9; k++) {
    const p = ctx.spot(134 + rnd() * 44, 48 + rnd() * 58, 2.4, 12, true);
    if (!p) continue;
    ctx.reserve(p[0], p[1], 2.4, 'mammoth');
    ctx.put('mammoth', p[0], p[1], rnd() * TAU, 0.95 + rnd() * 0.2);
  }
}
