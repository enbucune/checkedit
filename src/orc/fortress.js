// Khu 1 — Pháo đài chúa trên gò đá đông bắc (x ≈ +120, z ≈ -95).
// Chi tiết theo góc trên phải ảnh tham khảo: nền đá nhiều bậc bám mép gò, tường răng cưa,
// tháp canh mái gỗ đốt lửa góc và hông, đại sảnh nhiều tầng có sọ bò rừng khổng lồ mang cặp sừng cong,
// hai cặp ngà lớn trước sảnh, nhiều băng cờ đỏ dài, sảnh phụ, lều da nhọn, và bậc thang đá lớn
// chạy xuống tây nam nối đường chính có lính gác + chậu lửa hai bên.
import { part, merge } from '../models.js';
import { box, cyl, cone, ball, hipRoof, tusk, C } from './common.js';

// Dựng sọ bò rừng khổng lồ (phóng to ~2.4 lần làm điểm nhấn lớn nhất trên đỉnh đại sảnh) kèm cặp sừng cong vươn rộng
function bullSkull(y, z) {
  return [
    // Hộp sọ và mõm
    part(ball(5.8, 1.1, 0.92, 1.12), C.bone, { y, z }),
    part(box(5.4, 3.3, 6.2), C.bone, { y: y - 2.3, z: z + 4.4, rx: 0.25 }),
    part(box(3.8, 1.9, 2.6), 0xd8cbb0, { y: y - 3.4, z: z + 7.1, rx: 0.35 }),
    // Gờ mày và xương má
    ...[-1, 1].map((s) => part(box(3.0, 1.0, 3.6), 0xd8cbb0, { x: s * 4.5, y: y + 0.6, z: z + 1.6, rz: s * -0.2 })),
    ...[-1, 1].map((s) => part(box(1.2, 2.0, 1.8), 0xcfc0a0, { x: s * 4.2, y: y - 1.6, z: z + 3.0 })),
    // Hốc mắt sâu rực lửa cam đỏ
    ...[-1, 1].map((s) => part(box(2.0, 1.8, 0.7), 0x1e0904, { x: s * 2.5, y: y + 0.35, z: z + 5.7 })),
    ...[-1, 1].map((s) => part(box(1.05, 0.95, 0.4), C.fire, { x: s * 2.5, y: y + 0.35, z: z + 6.0, glow: 1 })),
    // Lỗ mũi
    ...[-1, 1].map((s) => part(box(0.7, 0.95, 0.5), 0x24140d, { x: s * 0.92, y: y - 3.3, z: z + 8.2 })),
    // Cặp sừng bò khổng lồ uốn cong vươn rộng hai bên
    ...tusk(-5.0, y + 1.2, z + 0.4, 21.0, 1.75, -Math.PI / 2, 2.3),
    ...tusk(5.0, y + 1.2, z + 0.4, 21.0, 1.75, Math.PI / 2, 2.3),
    // Cặp sừng phụ phía trên
    ...tusk(-2.8, y + 3.8, z - 0.5, 8.8, 0.72, -Math.PI / 2 + 0.4, 1.5),
    ...tusk(2.8, y + 3.8, z - 0.5, 8.8, 0.72, Math.PI / 2 - 0.4, 1.5),
  ];
}

// Tháp canh vuông đá xám có răng cưa, mái gỗ dốc, chậu lửa đỉnh và cờ đuôi nheo đỏ
function watchTower(x, y, z, h = 11, w = 4.4) {
  const top = y + h;
  return [
    // Bệ đá và thân tháp
    part(box(w + 0.8, 1.8, w + 0.8), C.rock, { x, y: y + 0.9, z }),
    part(box(w, h, w), C.stone, { x, y: y + h / 2, z }),
    // Đai đá và xà gỗ gia cố
    part(box(w + 0.35, 0.45, w + 0.35), C.darkTimber, { x, y: top - 2.6, z }),
    part(box(w + 0.65, 0.55, w + 0.65), 0x867d73, { x, y: top - 0.2, z }),
    // Cửa sổ hẹp rực lửa phía trước
    part(box(0.55, 1.4, 0.18), C.fire, { x, y: top - 4.0, z: z + w / 2 + 0.05, glow: 1 }),
    // Răng cưa quanh bệ đỉnh
    ...[-1, 1].flatMap((sx) =>
      [-1, 0, 1].map((kz) => part(box(0.65, 0.9, 0.65), C.stone, { x: x + sx * (w / 2 + 0.15), y: top + 0.5, z: z + kz * 1.4 })),
    ),
    // Bốn cột đỡ mái gỗ
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => part(box(0.32, 2.8, 0.32), C.darkTimber, { x: x + sx * (w * 0.42), y: top + 1.4, z: z + sz * (w * 0.42) })),
    ),
    part(hipRoof(w + 2.0, 2.2, w + 2.0), C.darkTimber, { x, y: top + 3.4, z }),
    part(hipRoof(w + 1.4, 1.1, w + 1.4), C.red, { x, y: top + 4.0, z }),
    // Chậu lửa trên đỉnh
    part(cyl(0.85, 0.55, 0.9, 6), 0x3a3430, { x, y: top + 5.0, z }),
    part(cone(0.75, 1.8, 6), C.fire, { x, y: top + 6.2, z, glow: 1 }),
    // Băng cờ đỏ dài treo mặt trước và cờ đuôi nheo trên cột
    part(box(1.3, 5.2, 0.14), C.red, { x, y: y + h * 0.55, z: z + w / 2 + 0.14 }),
    part(box(0.3, 4.6, 0.16), 0x7c1810, { x, y: y + h * 0.55, z: z + w / 2 + 0.18 }),
    part(cyl(0.08, 0.1, 4.4, 5), C.darkTimber, { x: x + w * 0.42, y: top + 4.8, z: z + w * 0.42 }),
    part(box(1.8, 0.9, 0.08), C.red, { x: x + w * 0.42 + 0.9, y: top + 6.4, z: z + w * 0.42 }),
  ];
}

// Lính gác Orc (~1.8–2.1 đơn vị cao) cầm giáo đứng dọc bậc thang
function guard(x, y, z) {
  return [
    part(box(0.55, 0.9, 0.4), 0x455a30, { x, y: y + 0.85, z }), // thân giáp
    part(box(0.45, 0.5, 0.35), 0x302620, { x, y: y + 0.25, z }), // chân
    part(ball(0.28, 1, 1, 1), 0x4e6834, { x, y: y + 1.55, z }), // đầu Orc
    part(box(0.75, 0.28, 0.45), 0x5c2018, { x, y: y + 1.25, z }), // giáp vai đỏ tối
    part(cyl(0.04, 0.05, 2.7, 4), C.darkTimber, { x: x + 0.38, y: y + 1.35, z: z + 0.12 }), // cán giáo
    part(cone(0.1, 0.4, 4), 0xb0b0b4, { x: x + 0.38, y: y + 2.8, z: z + 0.12 }), // mũi giáo
  ];
}

// Nhà phụ/kho mái da nhọn bên hông đại sảnh
function sideHall(x, y, z, w, h, d, ry = 0) {
  return [
    part(box(w, h, d), C.darkTimber, { x, y: y + h / 2, z, ry }),
    part(hipRoof(w + 1.6, 2.8, d + 1.6), C.hideDark, { x, y: y + h + 1.2, z, ry }),
    part(box(1.1, 1.4, 0.18), 0xff6a20, { x, y: y + 1.1, z: z + d / 2 + 0.05, ry, glow: 1 }),
    part(box(0.9, 2.4, 0.12), C.red, { x: x - w * 0.3, y: y + h * 0.55, z: z + d / 2 + 0.12, ry }),
  ];
}

export function models() {
  const parts = [];

  // 1. Nền đá nhiều bậc kèm chân đế cắm sâu xuống gò đá đông bắc (không bao giờ lơ lửng mép vách)
  parts.push(part(box(46, 14, 36), 0x3f3b37, { y: -5.5 }));
  parts.push(part(box(44, 5.5, 34), C.rock, { y: 0.75 }));
  parts.push(part(box(38, 3.5, 28), 0x5c5650, { y: 4.5, z: -1 }));
  parts.push(part(box(28, 3.8, 20), C.stone, { y: 7.8, z: -3 }));

  // 2. Tường thành đá có răng cưa bám mép nền tầng dưới
  for (let x = -20; x <= 20; x += 2.6) {
    if (Math.abs(x) < 4.8) continue; // chừa cổng nam xuống cầu thang đá
    parts.push(part(box(2.55, 4.2, 1.4), C.stone, { x, y: 5.2, z: 16.2 }));
    parts.push(part(box(1.0, 1.1, 1.5), 0x8a8278, { x, y: 7.8, z: 16.2 }));
    if (Math.abs(x) % 5 < 2.2) {
      parts.push(part(box(1.35, 3.8, 0.14), C.red, { x, y: 4.2, z: 17.0 }));
    }
    // Tường sau phía bắc
    parts.push(part(box(2.55, 4.6, 1.4), C.rock, { x, y: 5.4, z: -16.2 }));
    parts.push(part(box(1.0, 1.1, 1.5), C.stone, { x, y: 8.1, z: -16.2 }));
  }
  for (let z = -15; z <= 15; z += 2.6) {
    for (const sx of [-1, 1]) {
      parts.push(part(box(1.4, 4.4, 2.55), C.stone, { x: sx * 21.2, y: 5.3, z }));
      parts.push(part(box(1.5, 1.1, 1.0), 0x8a8278, { x: sx * 21.2, y: 7.9, z }));
    }
  }
  // Cổng chính phía nam: khung đá dày + cặp ngà vòm cổng
  for (const sx of [-1, 1]) {
    parts.push(part(box(2.4, 7.2, 2.8), C.stone, { x: sx * 5.2, y: 6.4, z: 16.0 }));
    parts.push(part(box(1.4, 4.2, 0.14), C.red, { x: sx * 5.2, y: 6.2, z: 17.5 }));
  }
  parts.push(part(box(12.8, 1.6, 2.6), C.darkTimber, { y: 9.6, z: 16.0 }));

  // 3. Bốn tháp canh góc + hai tháp cao cạnh đại sảnh
  parts.push(
    ...watchTower(-20.5, 3.2, 15.5, 10.5, 4.2),
    ...watchTower(20.5, 3.2, 15.5, 10.5, 4.2),
    ...watchTower(-20.5, 3.2, -15.5, 12.0, 4.4),
    ...watchTower(20.5, 3.2, -15.5, 12.0, 4.4),
    ...watchTower(-12.5, 9.2, -5.0, 12.5, 4.5),
    ...watchTower(12.5, 9.2, -5.0, 12.5, 4.5),
  );

  // 4. Đại sảnh chính nhiều tầng (cao nhất thành)
  parts.push(
    // Tầng 1 gỗ tối + hàng cột
    part(box(18, 6.2, 12), C.darkTimber, { y: 12.8, z: -4 }),
    ...[-8.2, -4.4, 4.4, 8.2].map((x) => part(cyl(0.42, 0.48, 6.6, 6), 0x261a12, { x, y: 12.8, z: 2.2 })),
    // Cửa lớn rực lửa
    part(box(5.2, 5.0, 0.4), 0x2a1008, { y: 12.1, z: 2.15 }),
    part(box(4.2, 4.2, 0.25), 0xff5a14, { y: 11.9, z: 2.28, glow: 1 }),
    part(box(6.6, 0.8, 1.2), C.timber, { y: 15.1, z: 2.4 }),
    // Mái tầng 1
    part(hipRoof(21.5, 3.8, 14.5), C.red, { y: 17.6, z: -4 }),
    // Tầng 2 thu nhỏ
    part(box(12.5, 5.2, 9), C.darkTimber, { y: 20.5, z: -4.2 }),
    ...[-3.2, 0, 3.2].map((x) => part(box(1.1, 2.2, 0.22), 0xff7a1a, { x, y: 20.8, z: 0.42, glow: 1 })),
    // Mái tầng 2 dốc cao
    part(hipRoof(15.5, 4.8, 11.5), 0x6e1f16, { y: 25.0, z: -4.2 }),
    // Sừng nhỏ hai bên mái tầng 2
    ...tusk(-6.8, 23.6, -3.5, 5.5, 0.42, -Math.PI / 2, 1.8),
    ...tusk(6.8, 23.6, -3.5, 5.5, 0.42, Math.PI / 2, 1.8),
    // Băng cờ đỏ lớn treo hai bên cửa đại sảnh
    ...[-5.8, 5.8].map((x) => part(box(1.8, 6.2, 0.16), C.red, { x, y: 13.0, z: 2.45 })),
    ...[-4.2, 4.2].map((x) => part(box(1.4, 4.2, 0.16), C.red, { x, y: 20.0, z: 0.55 })),
  );

  // Sọ bò rừng khổng lồ đặt nổi bật trên đỉnh mặt tiền đại sảnh
  parts.push(...bullSkull(24.0, 2.2));

  // 5. Hai cặp ngà cong khổng lồ trước sảnh + ngà nhỏ dọc lan can
  parts.push(
    ...tusk(-6.6, 9.2, 5.2, 15.5, 1.05, Math.PI / 2, 1.65),
    ...tusk(6.6, 9.2, 5.2, 15.5, 1.05, -Math.PI / 2, 1.65),
    ...tusk(-8.8, 6.2, 11.2, 12.0, 0.85, Math.PI / 2, 1.6),
    ...tusk(8.8, 6.2, 11.2, 12.0, 0.85, -Math.PI / 2, 1.6),
    // Ngà nhỏ dọc lan can sân thượng
    ...[-11, -7, 7, 11].flatMap((x) => tusk(x, 9.4, 7.6, 3.2, 0.28, x < 0 ? 0.4 : -0.4, 1.2)),
  );

  // 6. Chậu lửa trên sân thượng và trước sảnh
  for (const [bx, by, bz] of [
    [-4.4, 9.5, 6.5], [4.4, 9.5, 6.5],
    [-6.2, 5.8, 12.8], [6.2, 5.8, 12.8],
  ]) {
    parts.push(
      part(cyl(0.65, 0.4, 1.3, 6), 0x3a3430, { x: bx, y: by + 0.65, z: bz }),
      part(cone(0.6, 1.4, 6), C.fire, { x: bx, y: by + 1.9, z: bz, glow: 1 }),
    );
  }

  // 7. Sảnh phụ, kho, nhà lính quanh đại sảnh
  parts.push(
    ...sideHall(-15.5, 6.2, 3.5, 7.2, 3.8, 5.6, Math.PI / 6),
    ...sideHall(15.5, 6.2, 3.5, 7.2, 3.8, 5.6, -Math.PI / 6),
    ...sideHall(-14.0, 6.2, -11.0, 6.4, 3.4, 4.8, 0),
    ...sideHall(14.0, 6.2, -11.0, 6.4, 3.4, 4.8, 0),
  );
  // Lều da nhọn canh trên vách
  for (const [tx, ty, tz] of [[-18, 6.2, 10], [18, 6.2, 10]]) {
    parts.push(
      part(cone(2.1, 4.2, 6), C.hide, { x: tx, y: ty + 2.1, z: tz }),
      part(cyl(0.08, 0.08, 1.5, 4), C.darkTimber, { x: tx, y: ty + 4.4, z: tz }),
    );
  }

  // 8. Cầu thang đá lớn chạy từ cổng nam xuống chạm mặt đất chân gò (kèm bệ đá đặc đỡ bên dưới)
  for (let k = 0; k < 20; k++) {
    const sy = 3.0 - k * 1.35;
    const sz = 17.5 + k * 1.95;
    const supportH = Math.max(2, sy + 28); // bệ đá cắm sâu xuống nền chân gò để không lơ lửng
    parts.push(part(box(10.0, supportH, 2.15), 0x4b4642, { y: sy - supportH / 2 + 0.5, z: sz }));
    parts.push(part(box(9.6, 1.4, 2.15), k % 2 ? 0x8a8278 : 0x7c746c, { y: sy, z: sz }));
    // Lan can đá hai bên bậc thang
    for (const sx of [-1, 1]) {
      parts.push(part(box(0.85, 2.1, 2.1), C.stone, { x: sx * 4.9, y: sy + 0.85, z: sz }));
    }
    // Chậu lửa và lính gác xen kẽ dọc bậc thang
    if (k === 2 || k === 8 || k === 14 || k === 18) {
      for (const sx of [-1, 1]) {
        parts.push(
          part(cyl(0.42, 0.3, 0.85, 6), 0x3a3430, { x: sx * 4.9, y: sy + 2.2, z: sz }),
          part(cone(0.38, 0.95, 6), C.fire, { x: sx * 4.9, y: sy + 3.0, z: sz, glow: 1 }),
        );
      }
    }
    if (k === 4 || k === 10 || k === 16) {
      parts.push(...guard(-3.6, sy + 0.7, sz), ...guard(3.6, sy + 0.7, sz));
    }
  }

  // Vòng 42: mẫu code dự phòng cho đại sảnh bên trong (orcarena.glb thay bằng mẫu Blender fortressHall khi tải xong)
  const fortressHall = merge([part(box(0.1, 0.1, 0.1), C.darkTimber, { y: 9.7 })]);
  return { fortress: merge(parts), fortressHall };
}

export function place(ctx) {
  // Pháo đài chúa trên gò đá đông bắc BÊN KIA SÔNG (x ≈ +155, z ≈ -112), cầu thang lớn hướng tây nam về cầu nhỏ
  const [sx, sz] = [155, -112];
  const fy = ctx.face(sx, sz, 70, -30);
  ctx.reserve(sx, sz, 28, 'fortress');
  const baseY = ctx.foot(sx, sz, 16) - 1.2;
  ctx.put('fortress', sx, sz, fy, 0.92, 0xffffff, baseY); // cao ~57.7 (bảng tỉ lệ 40–60)
  ctx.put('fortressHall', sx, sz, fy, 0.92, 0xffffff, baseY); // đại sảnh bên trong, cùng gốc với vỏ ngoài
  // Vòng 30: Gắn đầu lâu bò sừng khổng lồ (orcBullSkull scale 1.6) trên cổng pháo đài nhìn về đấu trường
  ctx.put('orcBullSkull', sx + Math.sin(fy) * 16.5, sz + Math.cos(fy) * 16.5, fy, 1.6, 0xffffff, baseY + 13.5);

  // Khói bốc nhẹ từ hai tháp lửa cạnh đại sảnh
  for (const [dx, dy, dz] of [[-12, 26, -6], [12, 26, -6]]) {
    ctx.smokes.push({ x: ctx.cx + sx + dx, z: ctx.cz + sz + dz, y: baseY + dy, c: 0x3b3632 });
  }
}
