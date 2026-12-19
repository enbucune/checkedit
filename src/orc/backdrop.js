// Khu 11 — Phông nền: cao nguyên cỏ bắc có đàn voi ma mút + cột lửa/khói,
// 4 thác nước đổ từ vách bắc và hai bên gò pháo đài, và núi lửa đông bắc xa
// (>=28 cạnh, sườn gồ ghề bằng nhiễu đỉnh, chân cắm sâu nối liền mặt đất, dung nham uốn lượn).
// Đã bỏ các núi nón xám giả ở chân trời vì địa hình thật đã có núi tuyết.
import * as THREE from 'three';
import { orcCliffZ } from '../atlas.js';
import { part, merge } from '../models.js';
import { box, cyl, ball, TAU } from './common.js';

// Tạo nón núi lửa 28 cạnh có nhiễu đỉnh để sườn gồ ghề tự nhiên, chân loe rộng cắm liền mặt đất
function craggyVolcanoGeo() {
  const geo = new THREE.CylinderGeometry(20, 145, 148, 28, 12, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const ang = Math.atan2(z, x);
    const hNorm = (y + 74) / 148; // 0 = chân, 1 = đỉnh
    // Chân núi loe cong mềm kiểu núi lửa thật
    const flare = 1 + Math.pow(1 - hNorm, 2.2) * 0.28;
    // Nhiễu sườn đa tần số tạo khe rãnh gồ ghề tự nhiên
    const ridge =
      Math.sin(ang * 5 + hNorm * 3.1) * 0.09 +
      Math.sin(ang * 9 - hNorm * 4.5 + 1.2) * 0.06 +
      Math.cos(ang * 13 + hNorm * 6.0) * 0.035;
    const k = flare + ridge * (0.35 + 0.65 * (1 - hNorm));
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
    // Miệng núi hơi lượn sóng tự nhiên
    if (hNorm > 0.92) {
      pos.setY(i, y + Math.sin(ang * 4 + 0.5) * 4.5 + Math.cos(ang * 7) * 2.2);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function models() {
  // Thác nước nhiều lớp dải trắng xanh phát sáng nhẹ + bọt tung chân thác
  const waterfall = merge([
    part(box(3.4, 1.0, 0.55), 0xcdeef4, { y: 0.5, glow: 0.14 }),
    part(box(2.0, 1.0, 0.65), 0xf0fbff, { y: 0.5, z: 0.12, glow: 0.18 }),
    part(box(0.8, 1.0, 0.72), 0xffffff, { x: -0.7, y: 0.5, z: 0.18, glow: 0.2 }),
  ]);

  const foam = merge([
    part(ball(2.2, 1.6, 0.65, 1.2), 0xf2fbff, { y: 0.25 }),
    part(ball(1.5, 1.3, 0.55, 1.1), 0xffffff, { x: 1.4, y: 0.2, z: 0.7 }),
    part(ball(1.4, 1.2, 0.5, 1.0), 0xe6f6fc, { x: -1.3, y: 0.2, z: 0.6 }),
    part(ball(0.9, 1.1, 0.6, 1.0), 0x56504a, { x: 2.2, y: 0.25, z: 0.2 }),
    part(ball(0.8, 1.0, 0.55, 0.9), 0x4c4640, { x: -2.1, y: 0.2, z: 0.3 }),
  ]);

  const puff = part(ball(1, 1, 1, 1, 1), 0xffffff, { tint: 1 });

  // Núi lửa đá đen nâu gồ ghề 28 cạnh, không kèm núi nón giả
  const volcanoParts = [
    part(craggyVolcanoGeo(), 0x332a26, { y: 58 }),
    // Miệng núi lửa rực dung nham đỏ cam
    part(cyl(19.5, 15.5, 5.0, 18), 0xff4a10, { y: 129.0, glow: 1 }),
    part(cyl(11.5, 9.5, 5.6, 14), 0xffa828, { y: 130.0, glow: 1 }),
  ];

  // 3 dòng dung nham đỏ cam uốn lượn bám sát sườn nam
  const streams = [
    { baseAng: -0.20, wave: 0.14, len: 88, wid: 3.6 },
    { baseAng: 0.16, wave: -0.15, len: 98, wid: 4.2 },
    { baseAng: 0.50, wave: 0.11, len: 76, wid: 3.0 },
  ];
  for (const st of streams) {
    for (let s = 0; s < 12; s++) {
      const k = (s + 0.5) / 12;
      const ang = st.baseAng + Math.sin(k * Math.PI * 2.4) * st.wave;
      const r = 20 + k * st.len;
      const y = 128 - k * 102;
      const x = Math.sin(ang) * r;
      const z = Math.cos(ang) * r;
      const col = s < 4 ? 0xff9a24 : s < 8 ? 0xff4e12 : 0xc82a0a;
      volcanoParts.push(part(ball(st.wid * (0.95 - k * 0.2), 0.8, 0.5, 2.2, 0), col, {
        x,
        y,
        z,
        ry: ang,
        rx: 0.78,
        glow: 1,
      }));
    }
  }
  const volcano = merge(volcanoParts);

  return { waterfall, foam, puff, volcano };
}

export function place(ctx) {
  const { cx, cz, rnd, zones, smokes } = ctx;

  // 1. Bốn thác nước trắng đổ từ vách đá bắc (z ≈ -150): thác chính ở x=75 giữa cụm ĐB và pháo đài,
  //    thác giữa ở x=-15, thác tây x=-95 và thác sườn pháo đài x=188
  for (const x of [-95, -15, 75, 188]) {
    const toe = orcCliffZ(x);
    const top = ctx.H(x, toe - 12), bot = ctx.H(x, toe + 2);
    ctx.put('waterfall', x, toe - 3.5, 0, [1.25, Math.max(6, top - bot), 1], 0xffffff, bot);
    ctx.put('foam', x, toe + 1.2, 0, 1.15, 0xffffff, bot - 0.3);
    (zones.waterfall ||= []).push([x, toe]);
  }

  // 2. Đàn voi ma mút đông đúc gặm cỏ trên cao nguyên phía bắc vách đá (z < orcCliffZ)
  for (let k = 0; k < 20; k++) {
    const x = -195 + rnd() * 320;
    const z = orcCliffZ(x) - 22 - rnd() * 45;
    ctx.put('mammoth', x, z, rnd() * TAU, 0.88 + rnd() * 0.24);
  }

  // 3. Chòi lửa canh trên cao nguyên (tái dùng brazier để giữ ngân sách <= 30 loại mesh) kèm khói
  for (const bx of [-145, -20, 60]) {
    const bz = orcCliffZ(bx) - 18;
    const by = ctx.H(bx, bz);
    ctx.put('brazier', bx, bz, 0, 1.6, 0xffffff, by - 0.1);
    smokes.push({ x: cx + bx, z: cz + bz, y: by + 5.2, c: 0xb8bec4 });
  }

  // 4. Núi lửa khổng lồ xa phía đông bắc (cách tâm ≈ 642 đơn vị), cắm sâu xuống nền đất
  const vx = 390, vz = -510;
  const vy = ctx.H(vx, vz) - 18;
  ctx.put('volcano', vx, vz, 0, 1, 0xffffff, vy);
  zones.volcano = [[vx, vz]];
  smokes.push(
    { x: cx + vx, z: cz + vz, y: vy + 132, c: 0x3b3838, volcano: true },
    { x: cx + vx + 12, z: cz + vz - 8, y: vy + 140, c: 0x4b4746, volcano: true },
  );
}
