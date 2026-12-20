// Khu 3 — Vòng 25: KHUNG ĐẤU TRƯỜNG tham số chuẩn theo kế hoạch docs/ke-hoach-dau-truong.md
// Tọa độ nội bộ arena: tâm sân (0, 0), +Z hướng về Lô vua (bắc), -Z hướng về cổng vào từ đại lộ (nam, góc 180°).
// Mặt đất ngoài ở y = 0; mặt sân cát thấp hơn mặt đất ngoài 1,0 m (y = -1.0).
// - A Sân: bầu dục 46 × 36 m, cát 0xb48a58, 3 vệt vòng sẫm 0x9c7448 (bán kính 0.3 / 0.55 / 0.8).
// - B Tường sân: bầu dục 47 × 37 m, chân đá 1,2 m (0x3b3631) + ván gỗ 2,8 m (0x5a3f2a), cọc gỗ Ø0,45 cách 1,8 m nhọn cao 4,6 m.
//   Chừa 7 khe cổng (rộng 4 m) ở góc ±35°, ±75°, ±120°, 180° và khe 7 m ở 0° (+Z, cổng sắt lớn dưới lô vua sau này).
// - C Khán đài: 12 bậc từ tường sân ra bầu dục ngoài 86 × 70 m; mỗi bậc cao 1,3 m sâu 1,6 m (đỉnh 15,6 m trên mặt sân).
//   Bậc đá đen 0x34302c + mặt ngồi gỗ 0x6b4a30 + lan can gỗ cao 1,0 m; chừa cung 40° ở +Z và 20° ở 180°.
//   10 cầu thang rộng 1,6 m chạy chéo lên theo bậc.
// - D Mặt sau khán đài: tường đá đen dốc ra ngoài kín khít (không hở mặt cắt), cột gỗ lớn mỗi 6 m, cửa vòm tối 2,5 × 3,5 m, lan can đỉnh.
import * as THREE from 'three';
import { part, merge } from '../models.js';
import { box, cyl, cone, tusk, C, TAU, ORC_COMPACT } from './common.js';

export const ARENA_TIERS = 12;
export const ARENA_TIER_RISE = 1.3;
export const ARENA_TIER_DEPTH = 1.6;
export const ARENA_PIT = { rx: 23, rz: 18 };           // 46 × 36 m
export const ARENA_WALL = { rx: 23.5, rz: 18.5 };      // 47 × 37 m
export const ARENA_FENCE_H = 4.2;                      // tường sân chân đá + cọc nhọn = 2,0 × đấu sĩ (vòng 35)
export const ARENA_OUTER = { rx: 43, rz: 35 };         // 86 × 70 m
export const ARENA_PIT_Y = -1.0;                       // mặt sân thấp hơn đất ngoài 1,0 m
export const ARENA_WALL_H = ARENA_TIERS * ARENA_TIER_RISE; // 15,6 m trên mặt sân
export const ARENA_GATE_ANGLES = [35, -35, 75, -75, 120, -120, 180]; // độ, đo từ +Z
export const ARENA_WATCHTOWER_ANGLES = [60, -60, 150, -150]; // 4 tháp canh rìa ngoài

// Lối cầu thang mỗi 30° quanh vòng khán đài (chừa cung lô vua ±20° và cổng vào 180° ±10°)
export const ARENA_STAIR_DEGS = [-150, -120, -90, -60, -30, 30, 60, 90, 120, 150];
// Vòng 36: hầm chính nam (180°) xuyên dưới khán đài từ cổng ngoài vào tới sân — lối vào THẬT
// hw: nửa bề rộng lòng hầm; zIn/zOut: mép sân / cổng ngoài; ceil: đáy bậc 5 (bậc 1–4 trong cung hầm bị khoét bỏ)
export const ARENA_TUNNEL = { hw: 2.0, zIn: -18.5, zOut: -36.0, cutDeg: 5, cutTiers: 4, ceil: -1.0 + 4 * 1.3, floorOut: -0.5 };
// cao độ sàn hầm (toạ độ nội bộ) tại lz: dốc đều từ mặt đường ngoài cổng xuống mặt sân
export function tunnelFloorY(lz) {
  const T = ARENA_TUNNEL;
  if (lz <= T.zOut) return T.floorOut - Math.min(0.35, (T.zOut - lz) * 0.012);
  const f = Math.min(1, (lz - T.zOut) / (T.zIn - T.zOut));
  return T.floorOut + (ARENA_PIT_Y + 0.03 - T.floorOut) * f;
}
// Vòng 37: 2 cửa ra khán đài (vomitorium) ở 180° ± 17,5°: khoét bậc 6–7, sàn = mặt bậc 5; cầu thang trong nối từ cửa bên hầm
export const ARENA_VOM = { deg: 17.5, half: 3.0, cut: [5, 6], floorTier: 4 };
const inVomCut = (deg, t) => ARENA_VOM.cut.includes(t) && (angDiff(deg, 180 - ARENA_VOM.deg) < ARENA_VOM.half || angDiff(deg, 180 + ARENA_VOM.deg) < ARENA_VOM.half);
const inTunnelCut = (deg, t) => (t < ARENA_TUNNEL.cutTiers && angDiff(deg, 180) < ARENA_TUNNEL.cutDeg) || inVomCut(deg, t);
// bán kính bậc t (mép trong) theo trục x/z
const tierR = (t) => {
  const rxIn = ARENA_WALL.rx + 0.4, rzIn = ARENA_WALL.rz + 0.4;
  return [rxIn + t * (ARENA_OUTER.rx - rxIn) / ARENA_TIERS, rzIn + t * (ARENA_OUTER.rz - rzIn) / ARENA_TIERS];
};
const tierTop = (t) => ARENA_PIT_Y + (t + 1) * ARENA_TIER_RISE;
// cửa bên trong hầm (z) và các mốc cầu thang (bên +x; bên kia lấy đối xứng)
export function tunnelStair() {
  const T = ARENA_TUNNEL;
  const zCeil = -tierR(T.cutTiers)[1];
  const zd = (zCeil + T.zOut) / 2 + 1.5;
  const yTop = tierTop(ARENA_VOM.floorTier);
  const yBot = tunnelFloorY(zd);
  const steps = Math.ceil((yTop - yBot) / 0.3);
  const run = steps * 0.34;
  const x0 = T.hw + 0.7;            // chân cầu thang ngay sau cửa
  const x1 = x0 + run;               // đầu cầu thang
  const a = (180 - ARENA_VOM.deg) * Math.PI / 180;
  const [rx7, rz7] = tierR(ARENA_VOM.cut[1] + 1);
  const [rxM, rzM] = tierR(ARENA_VOM.floorTier + 0.5);
  const back = { x: Math.sin(a) * rx7, z: Math.cos(a) * rz7 };   // lưng hốc cửa ra
  const mouth = { x: Math.sin(a) * rxM, z: Math.cos(a) * rzM };  // mép hốc nhìn ra sân (giữa mặt bậc 5)
  return { zd, yTop, yBot, steps, run, x0, x1, back, mouth, a };
}
export const ARENA_CAGE_DEGS = [100, -100];
export const ARENA_GUARD_DEGS = [-150, -120, -90, -60, -30, 30, 60, 90, 120, 150];
const DEG = Math.PI / 180;
const normDeg = (deg) => ((deg % 360) + 540) % 360 - 180; // [-180, 180]
const angDiff = (a, b) => Math.abs(normDeg(a - b));

// Dựng dải tứ giác (ribbon) khép kín hoặc mở theo tọa độ tham số bầu dục — tuyệt đối không sai góc xoay
function ellipseQuad(x0i, z0i, y0i, x0o, z0o, y0o, x1i, z1i, y1i, x1o, z1o, y1o, color) {
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    x0i, y0i, z0i,
    x1i, y1i, z1i,
    x1o, y1o, z1o,
    x0i, y0i, z0i,
    x1o, y1o, z1o,
    x0o, y0o, z0o,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return part(geo, color);
}

// Dựng mặt cong đứng nối (rxi, rzi) tại hai góc a0 → a1 từ yBot lên yTop (two-sided via outward/inward facing)
function ellipseWallSeg(rx, rz, a0, a1, yBot, yTop, color, outward = false) {
  const x0 = Math.sin(a0) * rx, z0 = Math.cos(a0) * rz;
  const x1 = Math.sin(a1) * rx, z1 = Math.cos(a1) * rz;
  if (outward) return ellipseQuad(x0, z0, yBot, x0, z0, yTop, x1, z1, yBot, x1, z1, yTop, color);
  return ellipseQuad(x1, z1, yBot, x1, z1, yTop, x0, z0, yBot, x0, z0, yTop, color);
}

// Chiều dài cung gần đúng để tính số cọc gỗ cách nhau ~1,8 m và cột mặt sau ~6 m
function ellipsePoints(rx, rz, stepLen) {
  const dense = 720;
  const pts = [];
  let acc = 0;
  let px = Math.sin(0) * rx, pz = Math.cos(0) * rz;
  pts.push({ a: 0, x: px, z: pz, s: 0 });
  for (let i = 1; i <= dense; i++) {
    const a = (i / dense) * TAU;
    const x = Math.sin(a) * rx, z = Math.cos(a) * rz;
    const d = Math.hypot(x - px, z - pz);
    acc += d;
    if (acc >= stepLen) {
      pts.push({ a, x, z, s: acc });
      acc = 0;
    }
    px = x; pz = z;
  }
  return pts;
}

// Kiểm tra điểm trên tường sân có nằm trong khe 7 cổng (rộng 4 m) hay khe 7 m ở +Z (0°) không
function inWallGap(angDeg, rx, rz) {
  // Góc 0° (+Z): khe 7 m cho cổng sắt lớn dưới lô vua
  const perimAt0 = Math.abs(Math.sin(angDeg * DEG)) * rx;
  if (Math.abs(normDeg(angDeg)) < 25 && perimAt0 < 3.5 && Math.cos(angDeg * DEG) > 0) return true;
  // 7 khe cổng rộng 4 m (±2 m mỗi bên theo cung bầu dục)
  for (const g of ARENA_GATE_ANGLES) {
    const dDeg = angDiff(angDeg, g);
    if (dDeg > 20) continue;
    const arcM = Math.hypot(
      (Math.sin(angDeg * DEG) - Math.sin(g * DEG)) * rx,
      (Math.cos(angDeg * DEG) - Math.cos(g * DEG)) * rz,
    );
    if (arcM < 2.0) return true;
  }
  return false;
}

// Kiểm tra điểm trên khán đài có nằm trong cung bỏ trống ở lô vua (+Z, 40°).
// Vòng 35 (mục 5): lối vào nam 180° là HẦM dưới khán đài nên khán đài chạy liền mạch phía trên, KHÔNG khoét hở!
function inStandGap(angDeg) {
  if (angDiff(angDeg, 0) < 20) return true;   // cung 40° ở +Z (lô vua)
  return false;
}

// Dựng khối bậc/mặt tường theo cung a0 → a1 (không phải box xoay nên khớp tuyệt đối!)
export function models() {
  const arenaParts = [];

  // A. SÂN CÁT BẦU DỤC phủ kín tới tận chân tường sân (lấn dưới chân tường 0.5 m mọi phía — sửa lỗi hụt cát phía nam)
  const yPit = ARENA_PIT_Y;
  arenaParts.push(
    part(cyl(1, 1, 0.6, 64).scale(ARENA_WALL.rx + 1.1, 1, ARENA_WALL.rz + 1.1), 0x8f6b40, { y: yPit - 0.3 }),
    part(cyl(1, 1, 0.08, 64).scale(ARENA_WALL.rx + 0.55, 1, ARENA_WALL.rz + 0.55), 0xb48a58, { y: yPit - 0.02 }),
  );
  // 3 vệt vòng sẫm 0x9c7448 ở bán kính 0.3 / 0.55 / 0.8 sân
  for (const frac of [0.3, 0.55, 0.8]) {
    const segs = 48;
    const w = 0.75;
    const rxi = ARENA_PIT.rx * frac - w * 0.5;
    const rzi = ARENA_PIT.rz * frac - w * 0.5;
    const rxo = ARENA_PIT.rx * frac + w * 0.5;
    const rzo = ARENA_PIT.rz * frac + w * 0.5;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * TAU;
      const a1 = ((i + 1) / segs) * TAU;
      arenaParts.push(ellipseQuad(
        Math.sin(a0) * rxi, Math.cos(a0) * rzi, yPit + 0.03,
        Math.sin(a0) * rxo, Math.cos(a0) * rzo, yPit + 0.03,
        Math.sin(a1) * rxi, Math.cos(a1) * rzi, yPit + 0.03,
        Math.sin(a1) * rxo, Math.cos(a1) * rzo, yPit + 0.03,
        0x9c7448,
      ));
    }
  }

  // B. TƯỜNG SÂN bầu dục 47 × 37 m (vòng 35): chân đá bazan thô 2,0 m + ván gỗ 3,5 m + cọc nhọn dày sát nhau cao 4,2 m (= 2,0 × đấu sĩ)
  const wallSegs = 96;
  for (let i = 0; i < wallSegs; i++) {
    const a0 = (i / wallSegs) * TAU;
    const a1 = ((i + 1) / wallSegs) * TAU;
    const midDeg = normDeg(((i + 0.5) / wallSegs) * 360);
    if (inWallGap(midDeg, ARENA_WALL.rx, ARENA_WALL.rz)) continue;
    // Chân đá bazan thô 2,0 m (cao ~1 đấu sĩ)
    arenaParts.push(
      ellipseWallSeg(ARENA_WALL.rx, ARENA_WALL.rz, a0, a1, yPit, yPit + 2.0, (i % 2 === 0) ? 0x2c2824 : 0x342f2b, false),
      ellipseWallSeg(ARENA_WALL.rx + 0.58, ARENA_WALL.rz + 0.58, a0, a1, yPit, yPit + 2.0, 0x2c2824, true),
      ellipseQuad(
        Math.sin(a0) * ARENA_WALL.rx, Math.cos(a0) * ARENA_WALL.rz, yPit + 2.0,
        Math.sin(a0) * (ARENA_WALL.rx + 0.58), Math.cos(a0) * (ARENA_WALL.rz + 0.58), yPit + 2.0,
        Math.sin(a1) * ARENA_WALL.rx, Math.cos(a1) * ARENA_WALL.rz, yPit + 2.0,
        Math.sin(a1) * (ARENA_WALL.rx + 0.58), Math.cos(a1) * (ARENA_WALL.rz + 0.58), yPit + 2.0,
        0x3b3532,
      ),
      // Ván gỗ dày + xà ngang buộc dây cao tới 3,5 m trên mặt sân
      ellipseWallSeg(ARENA_WALL.rx + 0.22, ARENA_WALL.rz + 0.22, a0, a1, yPit + 2.0, yPit + 3.45, 0x523925, false),
      ellipseWallSeg(ARENA_WALL.rx + 0.48, ARENA_WALL.rz + 0.48, a0, a1, yPit + 2.0, yPit + 3.45, 0x45301f, true),
      ellipseQuad(
        Math.sin(a0) * (ARENA_WALL.rx + 0.22), Math.cos(a0) * (ARENA_WALL.rz + 0.22), yPit + 3.45,
        Math.sin(a0) * (ARENA_WALL.rx + 0.48), Math.cos(a0) * (ARENA_WALL.rz + 0.48), yPit + 3.45,
        Math.sin(a1) * (ARENA_WALL.rx + 0.22), Math.cos(a1) * (ARENA_WALL.rz + 0.22), yPit + 3.45,
        Math.sin(a1) * (ARENA_WALL.rx + 0.48), Math.cos(a1) * (ARENA_WALL.rz + 0.48), yPit + 3.45,
        0x5e422b,
      ),
      // Xà ngang buộc dây mặt trong rào cọc
      ellipseWallSeg(ARENA_WALL.rx - 0.08, ARENA_WALL.rz - 0.08, a0, a1, yPit + 2.85, yPit + 3.08, 0x3b281c, false),
    );
  }
  // Cọc gỗ nhọn Ø0,38 m đặt sát nhau (bước 0,52 m → khe hở < 0,15 m), đỉnh đúng ARENA_FENCE_H = 4,2 m trên mặt sân
  for (const pt of ellipsePoints(ARENA_WALL.rx + 0.08, ARENA_WALL.rz + 0.08, 0.52)) {
    const deg = normDeg((pt.a / TAU) * 360);
    if (inWallGap(deg, ARENA_WALL.rx, ARENA_WALL.rz)) continue;
    arenaParts.push(
      part(cyl(0.18, 0.20, 1.7, 6), 0x5a3f2a, { x: pt.x, y: yPit + 2.75, z: pt.z }),
      part(cone(0.19, 0.6, 6), 0x735237, { x: pt.x, y: yPit + ARENA_FENCE_H - 0.30, z: pt.z }),
    );
  }
  // Xích sắt võng treo dọc mặt trong tường sân giữa các cổng hầm (vòng 39: sửa hướng quét 180° -> 240° và dựng mắt xích 3D)
  const chainOrder = [-120, -75, -35, 0, 35, 75, 120, 180];
  const rxC = ARENA_WALL.rx - 0.22, rzC = ARENA_WALL.rz - 0.22;
  const chainPt = (ang, t) => new THREE.Vector3(
    Math.sin(ang) * rxC,
    yPit + 3.4 - Math.sin(t * Math.PI) * 0.95,
    Math.cos(ang) * rzC,
  );
  const xAxis = new THREE.Vector3(1, 0, 0);
  let totalLinks = 0;
  for (let ci = 0; ci < chainOrder.length; ci++) {
    const aStart = chainOrder[ci] * DEG;
    // Vòng 39: nhịp cuối 180° -> -120° + 360° = 240° (cộng 360, không trừ để tránh quét ngược cắt ngang sân)
    const aEnd = (chainOrder[(ci + 1) % chainOrder.length] + (ci === chainOrder.length - 1 ? 360 : 0)) * DEG;
    // Khoen sắt gắn tường ở hai đầu nhịp tại góc cổng
    for (const aPin of [aStart, aEnd]) {
      const px = Math.sin(aPin) * rxC, pz = Math.cos(aPin) * rzC;
      arenaParts.push(part(box(0.3, 0.3, 0.12), 0x2b2b2e, { x: px, y: yPit + 3.4, z: pz, ry: aPin }));
    }
    // Ước lượng chiều dài cung để chia bước ~0.25 m và giữ tổng mắt xích <= 900
    let arcLen = 0;
    const sampleN = 12;
    for (let s = 0; s < sampleN; s++) {
      const p0 = chainPt(aStart + (aEnd - aStart) * (s / sampleN), s / sampleN);
      const p1 = chainPt(aStart + (aEnd - aStart) * ((s + 1) / sampleN), (s + 1) / sampleN);
      arcLen += p0.distanceTo(p1);
    }
    const maxLinksLeft = Math.max(1, 900 - totalLinks);
    const linkCount = Math.min(maxLinksLeft, Math.max(4, Math.round(arcLen / 0.25)));
    for (let k = 0; k < linkCount; k++) {
      const t = (k + 0.5) / linkCount;
      const t0 = Math.max(0, t - 0.02), t1 = Math.min(1, t + 0.02);
      const p = chainPt(aStart + (aEnd - aStart) * t, t);
      const dir = chainPt(aStart + (aEnd - aStart) * t1, t1).sub(chainPt(aStart + (aEnd - aStart) * t0, t0)).normalize();
      const g = box(0.22, 0.12, 0.05);
      // Xen kẽ xoay 90° quanh trục dây để tạo mắt xích đan nhau
      if (k % 2 === 1) g.rotateX(Math.PI / 2);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(xAxis, dir));
      arenaParts.push(part(g, k % 2 === 0 ? 0x2b2b2e : 0x3a3a3e, { x: p.x, y: p.y, z: p.z }));
      totalLinks++;
    }
  }

  // C. KHÁN ĐÀI 12 BẬC từ tường sân (23.5 × 18.5) ra bầu dục ngoài 86 × 70 m (43 × 35)
  // Mỗi bậc cao 1,3 m, sâu ngang ~1,6 m (Z: ~1,375 m để vừa khớp bầu dục 86 × 70 m) → đỉnh 15,6 m trên mặt sân (y = 14,6).
  const N = 72;
  const rxIn = ARENA_WALL.rx + 0.4;
  const rzIn = ARENA_WALL.rz + 0.4;
  const drx = (ARENA_OUTER.rx - rxIn) / ARENA_TIERS; // ≈ 1.59 m (rất sát 1.6 m)
  const drz = (ARENA_OUTER.rz - rzIn) / ARENA_TIERS; // ≈ 1.34 m

  // 10 góc cầu thang rộng ~1,6 m chia đều quanh vòng ngoài 2 khe bỏ trống
  const stairDegs = ARENA_STAIR_DEGS;
  const isOnStair = (deg) => stairDegs.some((sd) => angDiff(deg, sd) < 2.2);

  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU;
    const a1 = ((i + 1) / N) * TAU;
    const midDeg = normDeg(((i + 0.5) / N) * 360);
    if (inStandGap(midDeg)) continue;

    for (let t = 0; t < ARENA_TIERS; t++) {
      if (inTunnelCut(midDeg, t)) continue;
      const r0x = rxIn + t * drx;
      const r0z = rzIn + t * drz;
      const r1x = r0x + drx;
      const r1z = r0z + drz;
      const yBot = yPit + t * ARENA_TIER_RISE;
      const yTop = yBot + ARENA_TIER_RISE;
      const stair = isOnStair(midDeg);
      const treadCol = stair ? 0x9c8264 : 0x6b4a30;
      const riserCol = (t % 2 === 0) ? 0x34302c : 0x3d3833;

      // Mặt đứng bậc đá đen 0x34302c (nhìn từ trong sân)
      arenaParts.push(ellipseWallSeg(r0x, r0z, a0, a1, yBot, yTop, riserCol, false));
      // Mặt ngồi gỗ 0x6b4a30 (hoặc bậc thang gỗ sáng hơn)
      arenaParts.push(ellipseQuad(
        Math.sin(a0) * r0x, Math.cos(a0) * r0z, yTop,
        Math.sin(a0) * r1x, Math.cos(a0) * r1z, yTop,
        Math.sin(a1) * r0x, Math.cos(a1) * r0z, yTop,
        Math.sin(a1) * r1x, Math.cos(a1) * r1z, yTop,
        treadCol,
      ));
      // Lan can gỗ cao 1,0 m ở mép trước mỗi bậc (bỏ qua vị trí cầu thang)
      if (!stair) {
        arenaParts.push(
          ellipseWallSeg(r0x + 0.14, r0z + 0.14, a0, a1, yTop + 0.72, yTop + 0.96, 0x5c422c, false),
          ellipseWallSeg(r0x + 0.14, r0z + 0.14, a0, a1, yTop + 0.72, yTop + 0.96, 0x4b3523, true),
        );
      }
      // Hai đầu đóng kín mặt cắt của cung bậc cạnh khe Lô vua (40°) và cổng vào (20°)
      const prevDeg = normDeg(((i - 0.5) / N) * 360), nextDeg = normDeg(((i + 1.5) / N) * 360);
      const prevGap = inStandGap(prevDeg) || inTunnelCut(prevDeg, t);
      const nextGap = inStandGap(nextDeg) || inTunnelCut(nextDeg, t);
      if (prevGap) {
        arenaParts.push(ellipseQuad(
          Math.sin(a0) * r0x, Math.cos(a0) * r0z, yPit,
          Math.sin(a0) * r1x, Math.cos(a0) * r1z, yPit,
          Math.sin(a0) * r0x, Math.cos(a0) * r0z, yTop,
          Math.sin(a0) * r1x, Math.cos(a0) * r1z, yTop,
          0x34302c,
        ));
      }
      if (nextGap) {
        arenaParts.push(ellipseQuad(
          Math.sin(a1) * r1x, Math.cos(a1) * r1z, yPit,
          Math.sin(a1) * r0x, Math.cos(a1) * r0z, yPit,
          Math.sin(a1) * r1x, Math.cos(a1) * r1z, yTop,
          Math.sin(a1) * r0x, Math.cos(a1) * r0z, yTop,
          0x34302c,
        ));
      }
    }

    // D. MẶT SAU KHÁN ĐÀI: tường đá đen dốc ra ngoài liền mạch (khép kín từ đỉnh tới nền ngoài) + lan can gỗ đỉnh
    const topY = yPit + ARENA_WALL_H;
    const rxTop = ARENA_OUTER.rx;
    const rzTop = ARENA_OUTER.rz;
    const rxBase = ARENA_OUTER.rx + 2.1; // dốc nhẹ ra ngoài cho vững chãi
    const rzBase = ARENA_OUTER.rz + 2.1;
    const s0 = Math.sin(a0), c0 = Math.cos(a0);
    const s1 = Math.sin(a1), c1 = Math.cos(a1);
    // Vòng 36: ở cung cổng nam, tường sau chỉ dựng từ trên đỉnh cổng (y = 7) lên — phía dưới là miệng hầm
    const gateCut = angDiff(midDeg, 180) < ARENA_TUNNEL.cutDeg;
    const yB = gateCut ? 7.0 : yPit - 0.2;
    const fB = (yB - (yPit - 0.2)) / (topY - (yPit - 0.2));
    const rxB = rxBase + (rxTop - rxBase) * fB, rzB = rzBase + (rzTop - rzBase) * fB;
    arenaParts.push(
      ellipseQuad(
        s0 * rxB, c0 * rzB, yB,
        s0 * rxTop, c0 * rzTop, topY,
        s1 * rxB, c1 * rzB, yB,
        s1 * rxTop, c1 * rzTop, topY,
        (i % 2 === 0) ? 0x35312d : 0x3d3833,
      ),
      // Gờ đỉnh tường ngoài & lan can gỗ bảo vệ trên cùng
      ellipseQuad(
        s0 * (rxTop - 0.6), c0 * (rzTop - 0.6), topY,
        s0 * rxTop, c0 * rzTop, topY,
        s1 * (rxTop - 0.6), c1 * (rzTop - 0.6), topY,
        s1 * rxTop, c1 * rzTop, topY,
        0x4c453e,
      ),
      ellipseWallSeg(rxTop, rzTop, a0, a1, topY + 0.72, topY + 1.0, 0x5c422c, true),
      ellipseWallSeg(rxTop, rzTop, a0, a1, topY + 0.72, topY + 1.0, 0x4b3523, false),
    );
  }

  // Xóa ô cửa đen dán phẳng cũ: mặt ngoài khán đài vòng 34 dùng InstancedMesh orcArcadeBay (2 tầng vòm + cột gỗ đai sắt + cọc nhọn)
  const backPts = ellipsePoints(ARENA_OUTER.rx + 1.15, ARENA_OUTER.rz + 1.15, 6.0);
  for (let i = 0; i < backPts.length; i++) {
    const pt = backPts[i];
    const deg = normDeg((pt.a / TAU) * 360);
    if (inStandGap(deg) || angDiff(deg, 180) < 9) continue;
    const tx = Math.sin(pt.a), tz = Math.cos(pt.a);
    const ry = Math.atan2(tx * ARENA_OUTER.rz, tz * ARENA_OUTER.rx);
    if (i % 3 === 0) {
      for (const bandY of [3.2, 6.8, 10.6]) {
        arenaParts.push(part(box(6.2, 0.35, 0.9), 0x2a2623, { x: pt.x, y: yPit + bandY, z: pt.z, ry }));
      }
    }
  }
  // 4 cầu thang gỗ ngoài trời leo từ đất lên đỉnh mặt sau khán đài (±45°, ±135°)
  for (const sDeg of [45, -45, 135, -135]) {
    const a = sDeg * DEG;
    const tx = Math.sin(a), tz = Math.cos(a);
    const ry = Math.atan2(tx * ARENA_OUTER.rz, tz * ARENA_OUTER.rx);
    for (let st = 0; st < 8; st++) {
      const f = st / 7;
      const sx = Math.sin(a) * (ARENA_OUTER.rx + 2.4 - f * 1.4);
      const sz = Math.cos(a) * (ARENA_OUTER.rz + 2.4 - f * 1.4);
      arenaParts.push(part(box(2.2, 0.55, 1.2), 0x5c422c, { x: sx, y: st * 1.85 + 0.4, z: sz, ry }));
    }
  }
  // Vòng 35 (mục 1 & 5): Cổng chính nam 180° dùng mẫu Blender orcMainGate (không còn ô đen phẳng hay tấm nâu trên đầu)

  // Vòng 36: HẦM CHÍNH NAM đi xuyên thật — sàn đá dốc, tường đá hai bên, trần + xà gỗ, đuốc, 2 cửa lên khán đài
  {
    const T = ARENA_TUNNEL;
    const hw = T.hw, wt = 0.6;
    const len = T.zIn - T.zOut; // 17,5 m
    const y0 = tunnelFloorY(T.zOut), y1 = tunnelFloorY(T.zIn);
    const slope = Math.atan2(y0 - y1, len);
    const zc = (T.zIn + T.zOut) / 2;
    // sàn lát đá + rãnh giữa (lấn ra ngoài cổng 2 m và vào chân tường sân 0,6 m)
    arenaParts.push(
      part(box(hw * 2 + wt * 2, 0.4, len + 2.6), 0x4b433f, { y: (y0 + y1) / 2 - 0.2, z: zc - 0.7, rx: slope }),
      part(box(0.5, 0.42, len + 2.6), 0x2d2825, { y: (y0 + y1) / 2 - 0.19, z: zc - 0.7, rx: slope }),
    );
    // tier band theo trục z (x = 0): r0z(t)
    const r0z = (t) => rzIn + t * drz;
    const zCeil = -r0z(T.cutTiers); // từ đây ra cổng là phần nằm DƯỚI bậc 5+
    for (const sx of [-1, 1]) {
      const xw = sx * (hw + wt / 2);
      // đoạn hở trời (bậc 1–4 bị khoét): tường bậc thang, mỗi bậc cao hơn mặt ngồi 0,9 m làm lan can
      for (let t = 0; t < T.cutTiers; t++) {
        const zA = t === 0 ? T.zIn : -r0z(t);
        const zB = -r0z(t + 1);
        const top = yPit + (t + 1) * ARENA_TIER_RISE + 0.9;
        const zm = (zA + zB) / 2, dz = zA - zB + 0.02;
        // Vòng 37: tường hào đá xám có bù sáng (glow âm = cờ f), mạch đá ngang, gờ đá sáng thay tấm gỗ nâu thô
        arenaParts.push(
          part(box(wt, top - yPit, dz), (t % 2) ? 0x5e5751 : 0x56504b, { x: xw, y: (top + yPit) / 2, z: zm, glow: -0.45 }),
          part(box(wt + 0.06, 0.1, dz), 0x403a36, { x: xw, y: yPit + 1.1, z: zm, glow: -0.45 }),
          part(box(wt + 0.3, 0.3, dz + 0.1), 0x6e665e, { x: xw, y: top + 0.15, z: zm, glow: -0.45 }),
          part(box(wt + 0.4, 0.12, dz + 0.16), 0x4b4540, { x: xw, y: top - 0.02, z: zm, glow: -0.45 }),
        );
        // trụ đá đầu mỗi bậc (che mép cắt bậc khán đài) + cọc nhọn nhỏ trên đỉnh
        arenaParts.push(
          part(box(wt + 0.5, top - yPit + 0.5, 0.5), 0x5a534c, { x: xw, y: (top + yPit + 0.5) / 2, z: zB + 0.25, glow: -0.45 }),
          part(cone(0.2, 0.7, 5), 0x7e4a2e, { x: xw, y: top + 0.85, z: zB + 0.25 }),
        );
      }
      // xà gỗ đai sắt bắc ngang hào ở bậc 3–4 (đủ cao cho orc đi dưới), thành khung cổng nhìn từ trên xuống
      if (sx === 1) {
        for (let t = 2; t < T.cutTiers; t++) {
          const zB = -r0z(t + 1);
          const top = yPit + (t + 1) * ARENA_TIER_RISE + 0.9;
          const span = (hw + wt) * 2 + 0.6;
          arenaParts.push(
            part(box(span, 0.45, 0.5), 0x6a3324, { y: top + 0.5, z: zB + 0.25 }),
            part(box(0.12, 0.5, 0.56), 0x4a4a4a, { x: -hw * 0.5, y: top + 0.5, z: zB + 0.25 }),
            part(box(0.12, 0.5, 0.56), 0x4a4a4a, { x: hw * 0.5, y: top + 0.5, z: zB + 0.25 }),
          );
        }
      }
      // đoạn có trần (dưới bậc 5+) tới cổng ngoài
      {
        // chừa ô cửa thật (rộng 1,8 m, cao 2,8 m) dẫn vào cầu thang trong
        const st = tunnelStair();
        const dA = st.zd - 0.9, dB = st.zd + 0.9, fd = tunnelFloorY(st.zd);
        arenaParts.push(
          part(box(wt, T.ceil - yPit, dA - T.zOut), 0x34302c, { x: xw, y: (T.ceil + yPit) / 2, z: (dA + T.zOut) / 2 }),
          part(box(wt, T.ceil - yPit, zCeil - dB), 0x34302c, { x: xw, y: (T.ceil + yPit) / 2, z: (zCeil + dB) / 2 }),
          part(box(wt, T.ceil - (fd + 2.8), 1.8), 0x34302c, { x: xw, y: (T.ceil + fd + 2.8) / 2, z: st.zd }),
        );
      }
      // đuốc tường mỗi 4 m
      for (let z = T.zOut + 2; z < T.zIn - 1; z += 4) {
        const fy = tunnelFloorY(z);
        arenaParts.push(
          part(box(0.16, 0.55, 0.16), C.darkTimber, { x: sx * (hw - 0.1), y: fy + 2.2, z }),
          part(box(0.24, 0.34, 0.24), 0xff8a2a, { x: sx * (hw - 0.1), y: fy + 2.62, z, glow: 0.9 }),
        );
      }
      // cửa lên khán đài (lòng tối + khung gỗ) giữa đoạn có trần
      const zd = (zCeil + T.zOut) / 2 + 1.5;
      const fd = tunnelFloorY(zd);
      arenaParts.push(
        part(box(0.3, 0.3, 2.4), C.darkTimber, { x: sx * (hw - 0.08), y: fd + 2.95, z: zd }),
        part(box(0.3, 2.9, 0.3), C.darkTimber, { x: sx * (hw - 0.08), y: fd + 1.45, z: zd - 1.05 }),
        part(box(0.3, 2.9, 0.3), C.darkTimber, { x: sx * (hw - 0.08), y: fd + 1.45, z: zd + 1.05 }),
      );
    }
    // Vòng 37: CẦU THANG TRONG hai bên — từ cửa hầm leo dọc trục x lên sàn hốc cửa ra khán đài (mặt bậc 5)
    {
      const st = tunnelStair();
      const rise = (st.yTop - st.yBot) / st.steps;
      for (const sx of [-1, 1]) {
        // bậc đá (khối đặc tới sàn để không hở dưới)
        for (let k = 0; k < st.steps; k++) {
          const top = st.yBot + (k + 1) * rise;
          arenaParts.push(part(box(0.36, top - st.yBot + 0.3, 1.9), (k % 2) ? 0x4b433f : 0x433c37, { x: sx * (st.x0 + (k + 0.5) * 0.34), y: (top + st.yBot - 0.3) / 2, z: st.zd }));
        }
        // chiếu nghỉ trên cùng nối sang lưng hốc cửa ra
        const lx0 = st.x1, lx1 = Math.max(st.x1 + 1.2, st.back.x + 1.0);
        const lz0 = st.zd - 1.0, lz1 = st.back.z + 0.2;
        arenaParts.push(part(box(lx1 - lx0 + 0.4, 0.4, lz1 - lz0), 0x4b433f, { x: sx * (lx0 + lx1) / 2, y: st.yTop - 0.2, z: (lz0 + lz1) / 2 }));
        // lối từ chiếu nghỉ vào hốc (sàn tới mép bậc 5)
        arenaParts.push(part(box(2.4, 0.4, Math.abs(st.mouth.z - st.back.z) + 0.6), 0x4b433f, { x: sx * st.back.x, y: st.yTop - 0.2, z: (st.mouth.z + st.back.z) / 2 - 0.3, ry: -sx * 0.0 }));
        // vách giếng thang hai bên + trần thấp + đuốc
        // vách + trần chạy theo dốc thang (cao 3 m trên mặt bậc) để không trồi qua mặt khán đài phía trên
        for (let k = 0; k < st.steps; k += 2) {
          const top = st.yBot + Math.min(st.steps, k + 2) * rise + 3.0;
          const xm = st.x0 + (k + 1) * 0.34;
          for (const dz of [-1.12, 1.12]) {
            arenaParts.push(part(box(0.7, top - st.yBot, 0.24), 0x2d2825, { x: sx * xm, y: (top + st.yBot) / 2, z: st.zd + dz }));
          }
          arenaParts.push(part(box(0.7, 0.3, 2.5), 0x241f1c, { x: sx * xm, y: top, z: st.zd }));
        }
        for (const dz of [-1.12]) {
          arenaParts.push(part(box(lx1 - st.x1 + 0.3, 3.2, 0.24), 0x2d2825, { x: sx * (st.x1 + lx1) / 2, y: st.yTop + 1.6, z: st.zd + dz }));
        }
        arenaParts.push(part(box(0.24, 3.2, lz1 - lz0), 0x2d2825, { x: sx * (lx1 + 0.1), y: st.yTop + 1.6, z: (lz0 + lz1) / 2 }));
        // trần chiếu nghỉ ngay dưới mặt bậc 7 (lưng hốc mở thông vào chiếu nghỉ)
        arenaParts.push(part(box(Math.max(lx1, st.back.x + 1.4) - st.x1 + 0.6, 0.3, lz1 - lz0 + 0.4), 0x241f1c, { x: sx * (st.x1 + Math.max(lx1, st.back.x + 1.4)) / 2, y: tierTop(ARENA_VOM.cut[1]) - 0.2, z: (lz0 + lz1) / 2 }));
        for (const f of [0.3, 0.8]) {
          const xx = st.x0 + f * st.run;
          arenaParts.push(
            part(box(0.16, 0.5, 0.16), C.darkTimber, { x: sx * xx, y: st.yBot + f * (st.yTop - st.yBot) + 2.0, z: st.zd + 1.0 }),
            part(box(0.22, 0.3, 0.22), 0xff8a2a, { x: sx * xx, y: st.yBot + f * (st.yTop - st.yBot) + 2.4, z: st.zd + 0.98, glow: 0.9 }),
          );
        }
        // hốc cửa ra khán đài: sàn bậc 5 kéo vào, lưng tối, xà gỗ đầu cửa, 2 đuốc
        const a0 = (180 - ARENA_VOM.deg - ARENA_VOM.half) * DEG, a1 = (180 - ARENA_VOM.deg + ARENA_VOM.half) * DEG;
        const [r5x, r5z] = tierR(ARENA_VOM.cut[0]);
        const [r7x, r7z] = tierR(ARENA_VOM.cut[1] + 1);
        const yF = st.yTop;
        const sgn = sx;
        const P = (a, rx, rz) => [sgn * Math.sin(a) * rx, Math.cos(a) * rz];
        const [ax0, az0] = P(a0, r5x, r5z), [ax1, az1] = P(a1, r5x, r5z);
        const [bx0, bz0] = P(a0, r7x, r7z), [bx1, bz1] = P(a1, r7x, r7z);
        arenaParts.push(
          ellipseQuad(ax0, az0, yF, bx0, bz0, yF, ax1, az1, yF, bx1, bz1, yF, 0x9c8264),
          part(box(Math.hypot(ax1 - ax0, az1 - az0) + 0.4, 0.4, 0.4), C.darkTimber, { x: (ax0 + ax1) / 2, y: tierTop(ARENA_VOM.cut[1]) - 0.2, z: (az0 + az1) / 2, ry: Math.atan2(-(az1 - az0), ax1 - ax0) }),
        );
        // Vòng 38: khung cửa ra nổi bật nhìn từ sân — 2 trụ đá có bát lửa trên đỉnh, đầu lâu giữa xà, đèn trong hốc
        const yLin = tierTop(ARENA_VOM.cut[1]);
        const ryM = Math.atan2(-(az1 - az0), ax1 - ax0);
        for (const [px, pz] of [[ax0, az0], [ax1, az1]]) {
          arenaParts.push(
            part(box(0.7, yLin + 0.9 - yF, 0.7), 0x4b433f, { x: px, y: (yLin + 0.9 + yF) / 2, z: pz, ry: ryM }),
            part(cyl(0.5, 0.32, 0.4, 8), 0x2b2b2e, { x: px, y: yLin + 1.1, z: pz }),
            part(box(0.5, 0.6, 0.06), 0xff8a2a, { x: px, y: yLin + 1.55, z: pz, glow: 0.9 }),
            part(box(0.5, 0.6, 0.06), 0xffd260, { x: px, y: yLin + 1.5, z: pz, ry: Math.PI / 2, glow: 0.9 }),
          );
        }
        arenaParts.push(
          part(box(0.9, 0.75, 0.5), 0xe0d4b8, { x: (ax0 + ax1) / 2, y: yLin + 0.3, z: (az0 + az1) / 2, ry: ryM }),
          part(box(0.24, 0.24, 0.1), 0x1e1410, { x: (ax0 + ax1) / 2 - 0.2 * Math.cos(ryM), y: yLin + 0.38, z: (az0 + az1) / 2 + 0.2 * Math.sin(ryM), ry: ryM }),
          part(box(0.24, 0.24, 0.1), 0x1e1410, { x: (ax0 + ax1) / 2 + 0.2 * Math.cos(ryM), y: yLin + 0.38, z: (az0 + az1) / 2 - 0.2 * Math.sin(ryM), ry: ryM }),
          part(box(0.3, 0.3, 0.3), 0xffc060, { x: bx0 * 0.88 + bx1 * 0.12, y: yLin - 0.6, z: bz0 * 0.88 + bz1 * 0.12, glow: 0.9 }), // đèn góc hốc, không chắn lối
        );
      }
    }

    // trần đá dưới bậc 5 + xà gỗ ngang mỗi 3 m
    arenaParts.push(part(box(hw * 2 + wt * 2, 0.3, zCeil - T.zOut), 0x2d2825, { y: T.ceil - 0.15, z: (zCeil + T.zOut) / 2 }));
    for (let z = T.zOut + 1; z < zCeil; z += 3) {
      arenaParts.push(part(box(hw * 2 + 0.1, 0.35, 0.45), C.darkTimber, { y: T.ceil - 0.47, z }));
    }
    // tường chắn phía trên trần hầm trong lòng cổng ngoài (che phần rỗng dưới khán đài)
    arenaParts.push(part(box(hw * 2 + 1.6, 7.2 - T.ceil + 0.3, 0.6), 0x3b3532, { y: (7.2 + T.ceil) / 2, z: T.zOut + 0.2 }));
  }

  const arena = merge(arenaParts);

  // Giữ mẫu đại sảnh lều vua (longhouse) cho 5 khu vòng tròn quanh đấu trường
  const lhParts = [
    part(cyl(6.8, 7.2, 0.7, 14), C.stone, { y: 0.35 }),
    part(cyl(5.8, 6.2, 2.5, 14), C.darkTimber, { y: 1.85 }),
    part(cyl(2.2, 8.2, 4.6, 14), 0xffffff, { y: 4.8, tint: 1 }),
    part(cyl(8.25, 8.45, 0.42, 14), C.darkTimber, { y: 2.7 }),
    part(cyl(0.55, 4.4, 3.8, 12), 0xffffff, { y: 8.2, tint: 1 }),
    part(cyl(0.14, 0.18, 3.6, 6), C.darkTimber, { y: 11.4 }),
    part(box(2.4, 1.15, 0.12), C.red, { x: 1.25, y: 12.2 }),
    part(cyl(0.75, 0.95, 0.7, 8), C.darkTimber, { y: 9.8, z: -0.9 }),
    part(box(2.8, 2.5, 0.45), 0x260f06, { y: 1.8, z: 6.0 }),
    part(box(2.1, 2.0, 0.3), 0xff6218, { y: 1.65, z: 6.18, glow: 1 }),
    ...tusk(-2.6, 0.2, 7.0, 8.4, 0.52, Math.PI / 2, 1.75),
    ...tusk(2.6, 0.2, 7.0, 8.4, 0.52, -Math.PI / 2, 1.75),
    ...tusk(-1.1, 9.2, 1.4, 4.6, 0.36, -Math.PI / 2 + 0.35, 1.6),
    ...tusk(1.1, 9.2, 1.4, 4.6, 0.36, Math.PI / 2 - 0.35, 1.6),
    ...[-3.8, 3.8].map((x) => part(box(1.1, 2.9, 0.14), C.red, { x, y: 2.5, z: 6.15 })),
    ...[-2.4, 2.4].flatMap((x) => [
      part(cyl(0.38, 0.26, 0.85, 6), 0x3a3430, { x, y: 0.75, z: 7.4 }),
      part(cone(0.34, 0.8, 6), C.fire, { x, y: 1.5, z: 7.4, glow: 1 }),
    ]),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const rx = Math.sin(a), rz = Math.cos(a);
    lhParts.push(part(cyl(0.22, 0.26, 2.8, 5), 0x2a1b12, { x: rx * 6.25, y: 1.9, z: rz * 6.25 }));
    lhParts.push(part(box(0.26, 6.9, 0.28), C.darkTimber, {
      x: rx * 5.1, y: 4.9, z: rz * 5.1, rx: -rz * 0.88, rz: rx * 0.88,
    }));
    if (i % 2 === 0 && i !== 0) {
      lhParts.push(...tusk(rx * 7.6, 2.4, rz * 7.6, 3.2, 0.22, a, 1.35));
    }
  }
  const longhouse = merge(lhParts);

  // Mẫu code tạm cho 5 món Blender vòng 26 (sẽ được thay tự động bằng public/models/orcarena.glb khi nạp xong)
  const orcTusk = merge([
    ...tusk(0, 0, 0, 6.1, 0.45, 0, 0.92, 0xe8dcc0),
    part(cyl(0.46, 0.5, 0.25, 8), 0x4a4a4a, { y: 1.4 }),
    part(cyl(0.36, 0.4, 0.25, 8), 0x4a4a4a, { y: 2.8, z: 0.45 }),
  ]);
  const orcTunnelGate = merge([
    part(box(0.62, 3.6, 0.85), C.darkTimber, { x: -2.31, y: 1.8 }),
    part(box(0.62, 3.6, 0.85), C.darkTimber, { x: 2.31, y: 1.8 }),
    part(box(5.6, 0.52, 0.88), C.darkTimber, { y: 3.85 }),
    part(box(4.0, 3.55, 3.0), 0x120e0c, { y: 1.78, z: -1.55 }),
    ...[-1.76, -1.32, -0.88, -0.44, 0, 0.44, 0.88, 1.32, 1.76].map((bx) =>
      part(cyl(0.06, 0.06, 3.5, 5), 0x2b2b2e, { x: bx, y: 1.75 }),
    ),
  ]);
  // Vòng 36: cổng hầm nam phía sân MỞ THÔNG (không lòng tối chắn, song sắt kéo hẳn lên dưới xà)
  const orcTunnelGateOpen = merge([
    part(box(0.62, 3.6, 0.85), C.darkTimber, { x: -2.31, y: 1.8 }),
    part(box(0.62, 3.6, 0.85), C.darkTimber, { x: 2.31, y: 1.8 }),
    part(box(5.6, 0.52, 0.88), C.darkTimber, { y: 3.85 }),
    ...[-1.76, -1.32, -0.88, -0.44, 0, 0.44, 0.88, 1.32, 1.76].map((bx) =>
      part(cone(0.07, 0.5, 4), 0x2b2b2e, { x: bx, y: 3.38, rx: Math.PI }),
    ),
  ]);
  // Vòng 37: song sắt cổng chính nam (động: hạ ban đêm) — rộng 5,6 m, cao 5,4 m, răng nhọn dưới đáy
  const orcPortcullis = merge([
    ...Array.from({ length: 11 }, (_, k) => part(cyl(0.085, 0.085, 5.2, 6), 0x2b2b2e, { x: -2.5 + k * 0.5, y: 2.85 })),
    ...Array.from({ length: 11 }, (_, k) => part(cone(0.1, 0.3, 4), 0x4a4a4a, { x: -2.5 + k * 0.5, y: 0.15, rx: Math.PI })),
    ...[1.2, 2.8, 4.4].map((y) => part(box(5.5, 0.16, 0.22), 0x4a4a4a, { y })),
    part(box(5.7, 0.3, 0.3), 0x2b2b2e, { y: 5.4 }),
  ]);
  const orcBrazier = merge([
    part(cyl(0.18, 0.42, 1.5, 6), C.timber, { y: 0.75 }),
    part(cyl(0.46, 0.26, 0.42, 8), 0x2b2b2e, { y: 1.56 }),
    part(box(0.46, 0.56, 0.06), 0xff8a2a, { y: 1.98, rz: 0.14, glow: 0.9 }),
    part(box(0.46, 0.56, 0.06), 0xff8a2a, { y: 1.98, ry: Math.PI / 3, rz: -0.14, glow: 0.9 }),
    part(box(0.46, 0.56, 0.06), 0xffd260, { y: 1.94, ry: (2 * Math.PI) / 3, glow: 0.9 }),
  ]);
  const orcBanner = merge([
    part(cyl(0.05, 0.05, 1.5, 5).rotateZ(Math.PI / 2), C.darkTimber, { y: 2.52 }),
    part(box(1.2, 2.2, 0.05), 0xa3261e, { y: 1.4 }),
    part(box(0.4, 0.45, 0.08), 0x1e1410, { y: 1.55, z: 0.03 }),
  ]);
  const orcWatchtower = merge([
    part(box(2.8, 8.2, 2.8), C.darkTimber, { y: 4.1 }),
    part(box(3.2, 0.35, 3.2), C.timber, { y: 8.1 }),
    part(cyl(0.08, 2.65, 1.85, 4).rotateY(Math.PI / 4), 0x6a3a22, { y: 11.15 }),
    part(box(0.95, 0.55, 0.06), 0xa3261e, { x: 0.48, y: 11.72 }),
  ]);

  const orcRoyalBox = merge([
    part(box(22.0, 10.0, 9.8), 0x34302c, { y: 5.0 }),
    part(box(22.4, 0.75, 10.8), C.timber, { y: 10.1 }),
    part(box(20.6, 0.65, 12.2), 0xa3261e, { y: 20.5 }),
    part(box(2.4, 3.4, 0.6), 0x2c2926, { y: 12.6 }),
  ]);
  const orcBullSkull = merge([
    part(box(5.8, 3.2, 2.2), 0xe0d4b8, { y: 2.0 }),
    ...tusk(-2.4, 3.2, 0.0, 5.2, 0.55, Math.PI / 2, -1.2, 0xe0d4b8),
    ...tusk(2.4, 3.2, 0.0, 5.2, 0.55, -Math.PI / 2, -1.2, 0xe0d4b8),
  ]);
  const orcKing = merge([
    part(box(0.95, 1.1, 0.65), 0x3b2c22, { y: 0.8 }),
    part(box(0.55, 0.55, 0.55), 0x5f7f34, { y: 1.55 }),
    part(box(0.52, 0.2, 0.52), 0xe0d4b8, { y: 1.85 }),
  ]);
  const orcIronGate = merge([
    part(box(7.4, 0.5, 0.55), 0x2b2b2e, { y: 6.9 }),
    ...[-3, -2, -1, 0, 1, 2, 3].map((x) => part(cyl(0.1, 0.1, 6.8, 5), 0x2b2b2e, { x, y: 3.4 })),
  ]);

  // Mẫu code dự phòng cho khán giả ngồi/đứng (thay bằng GLB khi tải xong)
  const orcSpectatorSit = merge([
    part(box(0.52, 0.42, 0.48), 0xffffff, { y: 0.21, z: 0.08, tint: 1 }),
    part(box(0.58, 0.62, 0.36), 0xffffff, { y: 0.72, z: -0.02, tint: 1 }),
    part(box(0.36, 0.36, 0.36), 0x6f8f3a, { y: 1.21 }),
  ]);
  const orcSpectatorStand = merge([
    part(box(0.50, 0.68, 0.28), 0xffffff, { y: 0.34, tint: 1 }),
    part(box(0.62, 0.78, 0.38), 0xffffff, { y: 1.05, tint: 1 }),
    part(box(0.38, 0.38, 0.38), 0x6f8f3a, { y: 1.66 }),
    part(box(0.16, 0.62, 0.16), 0x6f8f3a, { x: -0.38, y: 1.62, rz: 0.22 }),
    part(box(0.16, 0.62, 0.16), 0x6f8f3a, { x: 0.38, y: 1.62, rz: -0.22 }),
  ]);
  // Mái vải đỏ rách võng sâu (vòng 35: nhịp 9.0 m, võng 1.95 m = 21.7% nhịp, cọc cao hơn vải 1 m)
  const awningParts = [
    part(cyl(0.14, 0.17, 4.6, 6), C.darkTimber, { x: -4.5, y: 2.3, z: -1.7 }),
    part(cyl(0.14, 0.17, 4.6, 6), C.darkTimber, { x: 4.5, y: 2.3, z: -1.7 }),
    part(cyl(0.12, 0.15, 3.6, 6), C.darkTimber, { x: -4.5, y: 1.8, z: 1.8 }),
    part(cyl(0.12, 0.15, 3.6, 6), C.darkTimber, { x: 4.5, y: 1.8, z: 1.8 }),
  ];
  const awCols = 12;
  for (let i = 0; i < awCols; i++) {
    const u0 = i / awCols, u1 = (i + 1) / awCols;
    const x0 = (u0 - 0.5) * 10.2, x1 = (u1 - 0.5) * 10.2;
    const s0 = -1.95 * Math.sin(u0 * Math.PI), s1 = -1.95 * Math.sin(u1 * Math.PI);
    awningParts.push(ellipseQuad(x0, -2.0, 3.58 + s0, x0, 2.1, 2.58 + s0, x1, -2.0, 3.58 + s1, x1, 2.1, 2.58 + s1, 0x8a2a22));
    awningParts.push(ellipseQuad(x1, 2.1, 2.58 + s1, x1, -2.0, 3.58 + s1, x0, 2.1, 2.58 + s0, x0, -2.0, 3.58 + s0, 0x6e1a14));
  }
  for (let k = 0; k < 9; k++) {
    if (k === 3) continue;
    const u = (k + 0.5) / 9;
    const tx = (u - 0.5) * 9.8;
    const ty = 2.58 - 1.95 * Math.sin(u * Math.PI);
    const drop = 0.60 + (k % 3) * 0.24;
    awningParts.push(part(box(0.82, drop, 0.10), k % 2 === 0 ? 0x8a2a22 : 0xa84a3c, { x: tx, y: ty - drop * 0.5, z: 2.08 }));
  }
  const orcAwning = merge(awningParts);

  // Mẫu code dự phòng cho cổng chính nam 180° (orcMainGate, vòng 35)
  const orcMainGate = merge([
    part(box(10.8, 0.4, 2.4), 0x2a2623, { y: 0.2, z: 3.3 }),
    part(box(2.2, 9.2, 4.2), 0x3b3532, { x: -4.4, y: 4.6 }),
    part(box(2.2, 9.2, 4.2), 0x3b3532, { x: 4.4, y: 4.6 }),
    part(box(2.4, 15.6, 3.6), 0x3b3532, { x: -6.4, y: 7.8, z: -1.6 }),
    part(box(2.4, 15.6, 3.6), 0x3b3532, { x: 6.4, y: 7.8, z: -1.6 }),
    part(box(11.6, 0.9, 4.6), C.darkTimber, { y: 9.2 }),
    part(box(12.2, 0.3, 5.2), 0x8a2a22, { y: 11.1, z: 0.4 }),
    ...tusk(-4.6, 0.3, 2.3, 7.0, 0.56, Math.PI / 2, 0.85, 0xe8dcc0),
    ...tusk(4.6, 0.3, 2.3, 7.0, 0.56, -Math.PI / 2, 0.85, 0xe8dcc0),
  ]);

  // Mẫu code dự phòng cho vòm đá bazan mặt ngoài khán đài (orcArcadeBay, vòng 34)
  const orcArcadeBay = merge([
    part(box(5.4, 0.65, 2.35), 0x2d2825, { y: 0.32, z: 0.25 }),
    part(box(1.4, 14.5, 1.65), 0x3b3532, { x: -1.9, y: 8.35, z: -0.15 }),
    part(box(1.4, 14.5, 1.65), 0x3b3532, { x: 1.9, y: 8.35, z: -0.15 }),
    part(box(2.7, 14.3, 0.8), 0x14100e, { y: 8.2, z: -0.72 }),
    part(box(2.6, 3.1, 1.65), 0x3b3532, { y: 5.85, z: -0.15 }),
    part(box(2.6, 5.0, 1.65), 0x3b3532, { y: 13.1, z: -0.15 }),
    part(cyl(0.42, 0.48, 15.6, 6), C.darkTimber, { x: -2.45, y: 7.8, z: 0.62 }),
    part(cyl(0.42, 0.48, 15.6, 6), C.darkTimber, { x: 2.45, y: 7.8, z: 0.62 }),
    part(cyl(0.15, 0.17, 1.8, 5), C.timber, { x: -1.5, y: 16.5, z: 0.72 }),
    part(cyl(0.15, 0.17, 1.8, 5), C.timber, { x: 0.0, y: 16.5, z: 0.72 }),
    part(cyl(0.15, 0.17, 1.8, 5), C.timber, { x: 1.5, y: 16.5, z: 0.72 }),
  ]);

  // Vòng 29: Chuồng gỗ nhốt thú 8 × 5 m (rào cọc cao 2.2 m + cửa song) và mẫu code tạm cho thú/đấu sĩ/lính
  const cageParts = [
    part(box(8.0, 0.14, 5.0), 0x4b3522, { y: 0.07 }),
    part(box(8.0, 0.18, 0.18), C.darkTimber, { y: 2.0, z: -2.45 }),
    part(box(8.0, 0.18, 0.18), C.darkTimber, { y: 1.0, z: -2.45 }),
    part(box(8.0, 0.18, 0.18), C.darkTimber, { y: 2.0, z: 2.45 }),
    part(box(8.0, 0.18, 0.18), C.darkTimber, { y: 1.0, z: 2.45 }),
  ];
  for (let x = -3.8; x <= 3.81; x += 0.95) {
    cageParts.push(
      part(cyl(0.09, 0.10, 2.2, 5), C.timber, { x, y: 1.1, z: -2.45 }),
      part(cyl(0.07, 0.08, 2.2, 5), 0x2b2b2e, { x, y: 1.1, z: 2.45 }),
    );
  }
  for (let z = -2.0; z <= 2.01; z += 1.0) {
    cageParts.push(
      part(cyl(0.09, 0.10, 2.2, 5), C.timber, { x: -3.95, y: 1.1, z }),
      part(cyl(0.09, 0.10, 2.2, 5), C.timber, { x: 3.95, y: 1.1, z }),
    );
  }
  const orcCage = merge(cageParts);
  const orcWarg = merge([
    part(box(0.68, 0.62, 1.52), 0x6a6a66, { y: 0.9 }),
    part(box(0.44, 0.40, 0.56), 0x484844, { y: 1.02, z: 0.96 }),
    part(box(0.18, 0.72, 0.20), 0x484844, { x: -0.26, y: 0.36, z: 0.54 }),
    part(box(0.18, 0.72, 0.20), 0x484844, { x: 0.26, y: 0.36, z: 0.54 }),
    part(box(0.18, 0.72, 0.20), 0x484844, { x: -0.26, y: 0.36, z: -0.54 }),
    part(box(0.18, 0.72, 0.20), 0x484844, { x: 0.26, y: 0.36, z: -0.54 }),
  ]);
  const orcBoar = merge([
    part(box(0.76, 0.62, 1.24), 0x5a4030, { y: 0.68 }),
    part(box(0.46, 0.44, 0.46), 0x3e2a1e, { y: 0.66, z: 0.76 }),
    part(box(0.18, 0.46, 0.18), 0x3e2a1e, { x: -0.24, y: 0.23, z: 0.4 }),
    part(box(0.18, 0.46, 0.18), 0x3e2a1e, { x: 0.24, y: 0.23, z: 0.4 }),
  ]);
  const orcGladiator = merge([
    part(box(0.75, 0.85, 0.48), 0x5a3a24, { y: 1.18 }),
    part(box(0.48, 0.78, 0.28), 0x5a3a24, { y: 0.39 }),
    part(box(0.46, 0.48, 0.46), 0x5f7f34, { y: 1.84 }),
    part(cyl(0.55, 0.55, 0.1, 10).rotateZ(Math.PI / 2), C.timber, { x: -0.72, y: 1.26, z: 0.36 }),
  ]);
  const orcGladiatorArm = merge([
    part(box(0.22, 0.68, 0.22), 0x5f7f34, { y: -0.28, z: 0.1 }),
    part(cyl(0.04, 0.045, 1.4, 5), C.timber, { y: -0.45, z: 0.42, rx: 0.45 }),
    part(box(0.08, 0.44, 0.48), 0x4a4a4a, { y: -0.02, z: 0.72, rx: 0.45 }),
  ]);
  const orcGuard = merge([
    part(box(0.66, 0.84, 0.44), 0x4e3522, { y: 1.18 }),
    part(box(0.44, 0.78, 0.24), 0x4e3522, { y: 0.39 }),
    part(box(0.42, 0.44, 0.42), 0x5f7f34, { y: 1.84 }),
    part(cyl(0.032, 0.038, 2.6, 5), C.timber, { x: 0.52, y: 1.3, z: 0.18 }),
  ]);

  // Vòng 38: đồ trang trí lòng sân dựng trong Blender (orcPitDecor); bản code chỉ là khối giữ chỗ chìm dưới cát
  const orcPitDecor = merge([part(box(0.1, 0.1, 0.1), C.darkTimber, { y: -0.6 })]);
  return { orcPitDecor, arena, longhouse, orcTusk, orcTunnelGate, orcTunnelGateOpen, orcPortcullis, orcBrazier, orcBanner, orcWatchtower, orcRoyalBox, orcBullSkull, orcKing, orcIronGate, orcSpectatorSit, orcSpectatorStand, orcAwning, orcArcadeBay, orcMainGate, orcCage, orcWarg, orcBoar, orcGladiator, orcGladiatorArm, orcGuard };
}

export function place(ctx) {
  // Đấu trường: yaw = π để trục nội bộ +Z (Lô vua) quay về phía BẮC thế giới (-Z, về phía vách đá)
  // và cổng vào 180° (-Z nội bộ) mở thẳng ra ĐẠI LỘ phía NAM thế giới (+Z).
  const ax = 0, az = -40;
  // Giữ trống bầu dục ngoài 86 × 70 + vành 6 m (bán kính ~49 m 1:1 → ~87 trong hệ chưa compact)
  ctx.reserve(ax, az, Math.round(49 / ORC_COMPACT), 'arena');
  // Địa hình trong sân đã hạ 1,0 m (atlas.js): đặt mặt sân cát (ay - 1,0) nhỉnh hơn đất tâm sân 0,05 để cát lộ ra, không bị chôn
  // đất lòng sân hạ thêm 0,27 (atlas pitTarget −1,05) nên +1,32 giữ đấu trường ở độ cao cũ; cát cao hơn đất ~0,29, hết lộ nền lát
  const ay = ctx.H(ax, az) + 1.32; // mặt đất ngoài y = ay, mặt sân cát ở ay - 1.0
  ctx.put('arena', ax, az, Math.PI, 1.0, 0xffffff, ay);

  // Hàm đổi tọa độ nội bộ đấu trường (1:1 m, +Z bắc) sang tọa độ đặt ctx.put (đã xoay π và chia ORC_COMPACT)
  const putLocal = (type, lx, lz, lyaw, s = 1, color = 0xffffff, y = ay + ARENA_PIT_Y) => {
    ctx.put(type, ax - lx / ORC_COMPACT, az - lz / ORC_COMPACT, lyaw + Math.PI, s, color, y);
  };

  // Vòng 26: Đặt 7 cổng hầm orcTunnelGate (±35°, ±75°, ±120°, 180°), mỗi cổng 2 orcTusk (±2.8 m) và 2 orcBrazier (±1.6 m)
  const rxW = ARENA_WALL.rx + 0.1;
  const rzW = ARENA_WALL.rz + 0.1;
  for (const deg of ARENA_GATE_ANGLES) {
    const a = deg * DEG;
    const gx = Math.sin(a) * rxW;
    const gz = Math.cos(a) * rzW;
    const inYaw = Math.atan2(-gx, -gz); // quay mặt vào tâm sân
    putLocal(deg === 180 ? 'orcTunnelGateOpen' : 'orcTunnelGate', gx, gz, inYaw, 1.0, 0xffffff, ay + ARENA_PIT_Y);

    // Vector tiếp tuyến dọc tường sân để lệch ±2.8 m (ngà) và ±1.6 m (đuốc)
    const tx0 = Math.cos(a) * rxW;
    const tz0 = -Math.sin(a) * rzW;
    const tl = Math.hypot(tx0, tz0) || 1;
    const tx = tx0 / tl, tz = tz0 / tl;
    const nx = -gx / Math.hypot(gx, gz), nz = -gz / Math.hypot(gx, gz);

    for (const s of [-1, 1]) {
      putLocal('orcTusk', gx + tx * s * 2.8, gz + tz * s * 2.8, inYaw, 1.0, 0xffffff, ay + ARENA_PIT_Y);
      putLocal('orcBrazier', gx + tx * s * 1.6 + nx * 0.9, gz + tz * s * 1.6 + nz * 0.9, inYaw, 1.0, 0xffffff, ay + ARENA_PIT_Y);
    }
  }

  // Cờ đỏ orcBanner trên tường sân mỗi 12° (trừ khe cổng)
  for (let deg = -168; deg <= 180; deg += 12) {
    if (inWallGap(deg, ARENA_WALL.rx, ARENA_WALL.rz)) continue;
    const a = deg * DEG;
    // Vòng 37: chừa khoảng quanh cửa hầm (ngà ±2,8 m + nửa bề rộng cờ) và cổng sắt dưới lô vua, để cờ không đè lên ngà/cổng
    const nearGate = [...ARENA_GATE_ANGLES, 0].some((g) => Math.hypot(
      (Math.sin(a) - Math.sin(g * DEG)) * ARENA_WALL.rx, (Math.cos(a) - Math.cos(g * DEG)) * ARENA_WALL.rz) < (g === 0 ? 5.8 : 4.4));
    if (nearGate) continue;
    const bx = Math.sin(a) * (ARENA_WALL.rx - 0.15);
    const bz = Math.cos(a) * (ARENA_WALL.rz - 0.15);
    putLocal('orcBanner', bx, bz, Math.atan2(-bx, -bz), 1.0, 0xffffff, ay + ARENA_PIT_Y + 0.9);
  }
  // Cờ đỏ trên lan can bậc 4, 8, 12 mỗi 20° (chừa cung Lô vua và cổng vào)
  const rxIn = ARENA_WALL.rx + 0.4;
  const rzIn = ARENA_WALL.rz + 0.4;
  const drx = (ARENA_OUTER.rx - rxIn) / ARENA_TIERS;
  const drz = (ARENA_OUTER.rz - rzIn) / ARENA_TIERS;
  // Vòng 38c: cờ treo ÁP mặt đứng của bậc (cao vừa 1 bậc), không còn buông dài đè lên hàng ghế bên dưới
  for (const tier of [4, 8, 11]) {
    const t = tier - 1;
    const rxT = rxIn + t * drx - 0.06;
    const rzT = rzIn + t * drz - 0.06;
    const ty = ay + ARENA_PIT_Y + t * ARENA_TIER_RISE + 0.03;
    for (let deg = -160; deg <= 160; deg += 20) {
      if (inStandGap(deg)) continue;
      // Vòng 37: không treo cờ lan can ngay trên đầu cửa hầm (cờ bậc thấp đè lên mái cổng hầm)
      if (tier <= 4 && ARENA_GATE_ANGLES.some((g) => angDiff(deg, g) < 12)) continue;
      const a = deg * DEG;
      const bx = Math.sin(a) * rxT;
      const bz = Math.cos(a) * rzT;
      putLocal('orcBanner', bx, bz, Math.atan2(-bx, -bz), 0.48, 0xffffff, ty);
    }
  }

  // 4 tháp canh orcWatchtower ở rìa ngoài (±60°, ±150°)
  for (const deg of ARENA_WATCHTOWER_ANGLES) {
    const a = deg * DEG;
    const wx = Math.sin(a) * (ARENA_OUTER.rx + 0.5);
    const wz = Math.cos(a) * (ARENA_OUTER.rz + 0.5);
    putLocal('orcWatchtower', wx, wz, Math.atan2(-wx, -wz), 1.0, 0xffffff, ay + ARENA_WALL_H + ARENA_PIT_Y - 8.2);
  }

  // Vòng 27: Đặt Lô vua (K) + Đầu lâu bò (trên đỉnh mái vải) + Vua orc + 2 lính canh + Cổng sắt lớn (L) + 4 đuốc + 2 cờ tại +Z
  putLocal('orcRoyalBox', 0, 26.2, Math.PI, 1.0, 0xffffff, ay + ARENA_PIT_Y);
  // Vòng 38b: sọ bò gắn ở đầu sống nóc PHÍA TRƯỚC mép mái (trước đây nằm dưới chóp nên mái đỏ xuyên qua mặt sọ)
  putLocal('orcBullSkull', 0, 18.0, Math.PI, 1.0, 0xffffff, ay + ARENA_PIT_Y + 20.0);
  // Vòng 38e: vua to 1,2 lần cho vừa ngai, mông đặt trên gối ghế (12,35), cẳng chân buông trước mép ghế
  putLocal('orcKing', 0, 25.4, Math.PI, 1.2, 0xffffff, ay + ARENA_PIT_Y + 11.83);
  putLocal('orcIronGate', 0, 21.0, Math.PI, 1.0, 0xffffff, ay + ARENA_PIT_Y);
  putLocal('orcPitDecor', 0, 0, 0, 1.0, 0xffffff, ay + ARENA_PIT_Y); // vòng 38: toạ độ mẫu = toạ độ nội bộ sân
  for (const sx of [-1, 1]) {
    putLocal('orcGuard', sx * 3.8, 25.0, Math.PI, 1.0, 0xffffff, ay + ARENA_PIT_Y + 10.45);
    putLocal('orcBrazier', sx * 4.6, 20.6, Math.PI, 1.0, 0xffffff, ay + ARENA_PIT_Y);
    putLocal('orcBrazier', sx * 8.6, 21.8, Math.PI, 1.0, 0xffffff, ay + ARENA_PIT_Y + 10.45);
    putLocal('orcBanner', sx * 6.8, 21.2, Math.PI, 1.2, 0xffffff, ay + ARENA_PIT_Y + 5.2);
  }

  // Vòng 35 (mục 1 & 5): Cổng chính nam 180° dùng mẫu Blender orcMainGate (chừa khe rộng ±8° cho cổng chính) + 2 lính canh orc ngoài cổng
  const arcadePts = ellipsePoints(ARENA_OUTER.rx + 1.45, ARENA_OUTER.rz + 1.45, 4.8);
  let bayIdx = 0;
  for (let i = 0; i < arcadePts.length; i++) {
    const pt = arcadePts[i];
    const deg = normDeg((pt.a / TAU) * 360);
    if (inStandGap(deg) || angDiff(deg, 180) < 8) continue;
    const tx = Math.sin(pt.a), tz = Math.cos(pt.a);
    const outYaw = Math.atan2(tx * ARENA_OUTER.rz, tz * ARENA_OUTER.rx);
    putLocal('orcArcadeBay', pt.x, pt.z, outYaw, 1.0, 0xffffff, ay + ARENA_PIT_Y);
    if (bayIdx % 3 === 0) {
      // Vòng 37: treo sát mảng đá đặc trên vòm tầng 2 (y 11,2–14,6 m trên chân ô), giữa ô, không che cửa vòm
      const fx = Math.sin(outYaw), fz = Math.cos(outYaw);
      putLocal('orcBanner', pt.x + fx * 1.0, pt.z + fz * 1.0, outYaw, 1.2, 0xffffff, ay + ARENA_PIT_Y + 11.5);
    }
    bayIdx++;
  }
  // Vòng 35b: ốp 1 ô vòm lên mặt cắt khán đài ở hai mép cung lô vua (±20°), che vệt mặt cắt sáng chỗ nối tháp lô vua
  for (const sgn of [-1, 1]) {
    const a = sgn * 20 * DEG;
    const f = 0.93;
    const px = Math.sin(a) * ARENA_OUTER.rx * f, pz = Math.cos(a) * ARENA_OUTER.rz * f;
    // pháp tuyến mặt cắt hướng VÀO cung trống (ngược chiều tăng |góc|)
    let nx = -sgn * Math.cos(a) * ARENA_OUTER.rx, nz = sgn * Math.sin(a) * ARENA_OUTER.rz;
    const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
    putLocal('orcArcadeBay', px + nx * 1.1, pz + nz * 1.1, Math.atan2(nx, nz), 1.0, 0xffffff, ay + ARENA_PIT_Y);
  }
  putLocal('orcMainGate', 0, -ARENA_OUTER.rz - 1.5, Math.PI, 1.0, 0xffffff, ay + ARENA_PIT_Y);
  for (const sx of [-1, 1]) {
    putLocal('orcGuard', sx * 5.2, -ARENA_OUTER.rz - 5.2, Math.PI, 1.0, 0xffffff, ay + ARENA_PIT_Y + 0.9);
  }

  // Vòng 28 (I): ~12 đoạn mái vải đỏ 0x9c2a20 trên đỉnh khán đài mỗi 25° (chừa cung Lô vua +Z 40°)
  for (let deg = -165; deg <= 165; deg += 25) {
    if (Math.abs(deg) < 25) continue;
    const a = deg * DEG;
    const mx = Math.sin(a) * (ARENA_OUTER.rx - 1.2);
    const mz = Math.cos(a) * (ARENA_OUTER.rz - 1.2);
    putLocal('orcAwning', mx, mz, Math.atan2(-mx, -mz), 1.0, 0xffffff, ay + ARENA_WALL_H + ARENA_PIT_Y - 0.1);
  }

  // Vòng 34: Khán giả orc kín ≥ 85% chỗ ngồi (1 người / 0.98 m, lấp 94%, chừa lối cầu thang mỗi 30°, cung Lô vua và cổng vào)
  const tunicCols = [0x5a3a24, 0x8a2a1e, 0x3a2a20, 0x6b5030];
  const sitList = [];
  const standList = [];
  const allSpec = [];
  let totalSeats = 0;
  for (let t = 0; t < ARENA_TIERS; t++) {
    const rxT = rxIn + (t + 0.52) * drx;
    const rzT = rzIn + (t + 0.52) * drz;
    const tierY = ay + ARENA_PIT_Y + (t + 1) * ARENA_TIER_RISE;
    // Chu vi gần đúng theo công thức Ramanujan
    const hR = ((rxT - rzT) ** 2) / ((rxT + rzT) ** 2);
    const perim = Math.PI * (rxT + rzT) * (1 + (3 * hR) / (10 + Math.sqrt(4 - 3 * hR)));
    const count = Math.floor(perim / 0.98);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TAU;
      const deg = normDeg((a / TAU) * 360);
      if (inStandGap(deg)) continue;
      if (ARENA_STAIR_DEGS.some((sd) => angDiff(deg, sd) < 3.0)) continue;
      if (t < ARENA_TUNNEL.cutTiers && angDiff(deg, 180) < ARENA_TUNNEL.cutDeg + 1.5) continue; // miệng hầm nam
      if (t === ARENA_VOM.floorTier && (angDiff(Math.abs(deg), 156) < 6.5)) continue; // lối đi bậc 5 từ hốc cửa ra tới cầu thang 150°
      if (t >= ARENA_VOM.floorTier && t <= ARENA_VOM.cut[1] && (angDiff(deg, 180 - ARENA_VOM.deg) < ARENA_VOM.half + 1.5 || angDiff(deg, 180 + ARENA_VOM.deg) < ARENA_VOM.half + 1.5)) continue; // hốc cửa ra
      // Vòng 38b: khối lòng hầm sau mỗi cửa hầm sâu 3 m, nóc cao ~4,2 m → bỏ ghế bậc 1–3 nằm trên nóc đó
      if (t <= 2 && ARENA_GATE_ANGLES.some((g) => g !== 180 && Math.hypot(Math.sin(a) * rxT - Math.sin(g * DEG) * ARENA_WALL.rx, Math.cos(a) * rzT - Math.cos(g * DEG) * ARENA_WALL.rz) < 3.6 + t * 1.6)) continue;
      // Vòng 37: cánh tường + trụ ốp góc lô vua (đặt ở z = 26,2, rộng tới |x| ≈ 18,4 m, từ z ≈ 23,5 ra sau) lấn sang ghế góc 20–25°
      if (Math.abs(Math.sin(a) * rxT) < 18.9 && Math.cos(a) * rzT > 23.2) continue;
      totalSeats++;
      if (ctx.rnd() > 0.94) continue; // kín ~94% số ghế hợp lệ (>= 85%)
      const lx = Math.sin(a) * rxT;
      const lz = Math.cos(a) * rzT;
      const standing = ctx.rnd() < 0.30; // 30% đứng giơ nắm đấm cổ vũ
      const item = {
        x: ctx.cx + ax - lx / ORC_COMPACT,
        z: ctx.cz + az - lz / ORC_COMPACT,
        y: tierY,
        tier: t,
        deg,
        rad: a,
        yaw: Math.atan2(-lx, -lz) + Math.PI,
        phase: ctx.rnd() * TAU,
        sc: 0.94 + ctx.rnd() * 0.12,
        color: tunicCols[Math.floor(ctx.rnd() * tunicCols.length)],
      };
      allSpec.push(item);
      if (standing) standList.push(item);
      else sitList.push(item);
    }
  }
  ctx.extras.arenaSpectators = allSpec;
  ctx.extras.arenaSeatStats = { filled: allSpec.length, total: totalSeats, ratio: totalSeats ? allSpec.length / totalSeats : 0 };

  const makeCrowdDyn = (type, list) => ({
    type,
    count: list.length,
    colors: list.map((it) => it.color),
    update(time, dummy, mesh) {
      // Sóng cổ vũ chạy vòng khán đài đồng bộ theo nhịp chém của đấu sĩ
      const waveAng = (time * 2.6) % TAU;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        const dw = Math.abs(Math.atan2(Math.sin(it.rad - waveAng), Math.cos(it.rad - waveAng)));
        const wave = Math.max(0, 1 - dw / 0.55) * 0.28;
        const bob = Math.abs(Math.sin(time * 4.2 + it.phase)) * 0.08 + wave;
        dummy.position.set(it.x, it.y + bob, it.z);
        dummy.rotation.set(0, it.yaw, 0);
        dummy.scale.setScalar(it.sc);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  });

  // Vòng 29 (F): 2 chuồng gỗ 8 × 5 m ở ±100° sát trong tường sân, mỗi chuồng 2 warg + 2 lợn lòi đi qua lại
  const cageMeta = [];
  const beastState = { warg: [], boar: [] };
  for (const deg of ARENA_CAGE_DEGS) {
    const a = deg * DEG;
    const cxL = Math.sin(a) * (ARENA_WALL.rx - 3.0);
    const czL = Math.cos(a) * (ARENA_WALL.rz - 3.0);
    const inYaw = Math.atan2(-cxL, -czL);
    putLocal('orcCage', cxL, czL, inYaw, 1.0, 0xffffff, ay + ARENA_PIT_Y);
    const cosY = Math.cos(inYaw), sinY = Math.sin(inYaw);
    const toWorld = (lx, lz) => [
      ctx.cx + ax - (cxL + lx * cosY + lz * sinY) / ORC_COMPACT,
      ctx.cz + az - (czL - lx * sinY + lz * cosY) / ORC_COMPACT,
    ];
    cageMeta.push({ deg, cxL, czL, inYaw, w: 8, d: 5 });
    for (const [type, lx0, lz0, ph] of [
      ['warg', -1.8, -0.7, 0.0],
      ['warg', 1.6, 0.8, 1.9],
      ['boar', -1.5, 0.9, 3.1],
      ['boar', 1.8, -0.8, 4.4],
    ]) {
      beastState[type].push({ lx0, lz0, ph, cxL, czL, inYaw, cosY, sinY, toWorld, y: ay + ARENA_PIT_Y });
    }
  }
  const beastPosAt = (b, time) => {
    const dx = Math.sin(time * 0.9 + b.ph) * 1.45; // giữ gọn bên trong chuồng 8×5 m
    const dz = Math.cos(time * 0.65 + b.ph) * 0.65;
    const lx = b.lx0 + dx, lz = b.lz0 + dz;
    const [wx, wz] = b.toWorld(lx, lz);
    const vx = Math.cos(time * 0.9 + b.ph) * 1.45 * 0.9;
    return { lx, lz, wx, wz, yaw: b.inYaw + Math.PI + (vx >= 0 ? Math.PI / 2 : -Math.PI / 2) };
  };
  const makeBeastDyn = (type, list) => ({
    type,
    count: list.length,
    update(time, dummy, mesh) {
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const p = beastPosAt(b, time);
        dummy.position.set(p.wx, b.y, p.wz);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  });

  // Vòng 34: 2 đấu sĩ ở tâm sân — chu kỳ 4 pha: áp sát → chém → đỡ → lùi, quay mặt theo nhau
  const gladPosAt = (idx, time) => {
    const cycle = (time * 0.85) % 4; // 0..1 áp sát, 1..2 chém, 2..3 đỡ, 3..4 lùi
    const orbit = time * 0.24 + idx * Math.PI;
    let r = 2.6;
    let swing = 0.2;
    if (cycle < 1) {
      r = 3.2 - cycle * 1.1; // áp sát
      swing = 0.15 + cycle * 0.5;
    } else if (cycle < 2) {
      r = 2.1 - (cycle - 1) * 0.25; // chém
      swing = Math.sin((cycle - 1) * Math.PI) * ((120 * Math.PI) / 180) * (idx === 0 ? 1 : 0.45);
    } else if (cycle < 3) {
      r = 2.0 + (cycle - 2) * 0.5; // đỡ phản công
      swing = Math.sin((cycle - 2) * Math.PI) * ((120 * Math.PI) / 180) * (idx === 1 ? 1 : 0.35);
    } else {
      r = 2.5 + (cycle - 3) * 0.7; // lùi lấy đà
      swing = 0.15;
    }
    const lx = Math.cos(orbit) * r;
    const lz = Math.sin(orbit) * r;
    const yaw = Math.atan2(-lx, -lz);
    return {
      lx, lz,
      wx: ctx.cx + ax - lx / ORC_COMPACT,
      wz: ctx.cz + az - lz / ORC_COMPACT,
      yaw: yaw + Math.PI,
      swing,
    };
  };
  const gladBodyDyn = {
    type: 'orcGladiator',
    count: 2,
    update(time, dummy, mesh) {
      for (let i = 0; i < 2; i++) {
        const p = gladPosAt(i, time);
        dummy.position.set(p.wx, ay + ARENA_PIT_Y, p.wz);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
  const gladArmDyn = {
    type: 'orcGladiatorArm',
    count: 2,
    update(time, dummy, mesh) {
      for (let i = 0; i < 2; i++) {
        const p = gladPosAt(i, time);
        const side = 0.56;
        const ox = Math.cos(p.yaw) * side / ORC_COMPACT;
        const oz = -Math.sin(p.yaw) * side / ORC_COMPACT;
        dummy.position.set(p.wx + ox, ay + ARENA_PIT_Y + 1.56, p.wz + oz);
        dummy.rotation.set(-p.swing, p.yaw, 0);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
  // 6 nguồn bụi cát SÁNG MÀU (0xead7b6) tản rộng quanh chân đấu sĩ — xóa vệt nâu sẫm giữa sân (V5)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    ctx.steams.push({ x: ctx.cx + ax + Math.cos(a) * 3.1, z: ctx.cz + az + Math.sin(a) * 3.1, y: ay + ARENA_PIT_Y + 0.25, c: 0xead7b6, dust: true });
  }

  // Vòng 29 (N): 10 lính canh orc cầm giáo 2.6 m mép sân cách tường 1.5 m, quay mặt vào tâm
  const guardPositions = [];
  for (const deg of ARENA_GUARD_DEGS) {
    const a = deg * DEG;
    const gx = Math.sin(a) * (ARENA_WALL.rx - 1.5);
    const gz = Math.cos(a) * (ARENA_WALL.rz - 1.5);
    putLocal('orcGuard', gx, gz, Math.atan2(-gx, -gz), 1.0, 0xffffff, ay + ARENA_PIT_Y);
    guardPositions.push({ deg, gx, gz });
  }
  ctx.extras.arenaLiving = {
    cages: cageMeta,
    guards: guardPositions,
    beastState,
    beastPosAt,
    gladPosAt,
  };

  // 5 khu đại sảnh lều vua xếp hình bông hoa + 1 sảnh chợ lớn (dời đại sảnh bắc lệch sang tây tránh trục Lô vua)
  const hideRoofs = [0x8e4a2c, 0x9a6a44, 0x7c3a24, 0xa8743f, 0x823622, 0xb06e3a];
  const compounds = [
    [-42, -138, 21, 1.12],
    [-75, -90, 21, 1.12],
    [70, -95, 21, 1.15],
    [-96, -25, 21, 1.10],
    [94, -30, 21, 1.12],
    [-46, 34, 18, 1.08],
  ];
  compounds.forEach(([x, z, rr, sc], idx) => {
    ctx.reserve(x, z, 11.5, 'longhouse');
    const y = ctx.foot(x, z, 6.5) - 0.1;
    ctx.put('longhouse', x, z, ctx.face(x, z, ax, az), sc, hideRoofs[idx % hideRoofs.length], y);
    ctx.smokes.push({ x: ctx.cx + x, z: ctx.cz + z, y: y + 8.5 * sc, c: 0xd8dce0 });
    const nHut = rr >= 22 ? 6 : 5;
    for (let k = 0; k < nHut; k++) {
      const a = (k / nHut) * TAU + idx * 0.35;
      const distR = k % 2 === 0 ? rr - 6.2 : rr - 9.4;
      const tx = x + Math.cos(a) * distR, tz = z + Math.sin(a) * distR;
      if (ctx.dry(tx, tz) && ctx.roadGap(tx, tz) >= 1.95 && ctx.free(tx, tz, 1.55)) {
        ctx.reserve(tx, tz, 1.55, 'longhouseYard');
        ctx.put('tent', tx, tz, ctx.face(tx, tz, x, z), 0.95, hideRoofs[(idx + k) % hideRoofs.length]);
      }
      if (k % 2 === 0) {
        const bx = x + Math.cos(a + 0.25) * (rr - 2.6), bz = z + Math.sin(a + 0.25) * (rr - 2.6);
        if (ctx.dry(bx, bz) && ctx.free(bx, bz, 0.35)) ctx.put('banner', bx, bz, a, 0.95);
      }
    }
  });

  // Vòng 36–37: dòng khán giả orc đi từ quảng trường qua cổng chính, vào hầm, rẽ cửa bên, leo cầu thang trong,
  // ra hốc cửa khán đài rồi đi dọc bậc 5 về chỗ ngồi. Ban đêm vắng dần, song sắt cổng ngoài hạ xuống.
  const TN = ARENA_TUNNEL;
  const ST = tunnelStair();
  const fy = (lz) => tunnelFloorY(lz);
  const routeFor = (sg) => {
    const [rxM, rzM] = tierR(ARENA_VOM.floorTier + 0.5);
    const aEnd = 151 * DEG; // đi dọc bậc 5 tới lối cầu thang khán đài 150° rồi tản vào chỗ ngồi
    const pts = [
      [sg * 0.9, -56, fy(-56)],
      [sg * 0.9, ST.zd, fy(ST.zd)],
      [sg * (ST.x0 - 0.2), ST.zd, ST.yBot],
      [sg * ST.x1, ST.zd, ST.yTop],
      [sg * ST.back.x, ST.back.z, ST.yTop],
      [sg * ST.mouth.x, ST.mouth.z, ST.yTop],
      [sg * Math.sin(aEnd) * rxM, Math.cos(aEnd) * rzM, ST.yTop],
    ];
    const seg = [];
    let L = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, z0, y0] = pts[i - 1], [x1, z1, y1] = pts[i];
      const len = Math.hypot(x1 - x0, z1 - z0, y1 - y0);
      seg.push({ x0, z0, y0, x1, z1, y1, s: L, len });
      L += len;
    }
    return { seg, L };
  };
  const routes = { '-1': routeFor(-1), '1': routeFor(1) };
  const walkAt = (r, d) => {
    let sg = r.seg[r.seg.length - 1];
    for (const q of r.seg) if (d <= q.s + q.len) { sg = q; break; }
    const f = Math.min(1, Math.max(0, (d - sg.s) / sg.len));
    return { lx: sg.x0 + (sg.x1 - sg.x0) * f, lz: sg.z0 + (sg.z1 - sg.z0) * f, ly: sg.y0 + (sg.y1 - sg.y0) * f, dx: sg.x1 - sg.x0, dz: sg.z1 - sg.z0 };
  };
  const walkers = [];
  for (let k = 0; k < 18; k++) {
    walkers.push({ lane: k % 2 ? 1 : -1, off: k / 18, speed: 0.85 + ctx.rnd() * 0.35, sc: 0.94 + ctx.rnd() * 0.12, color: tunicCols[k % tunicCols.length] });
  }
  const nightK = (night) => Math.min(1, Math.max(0, (night - 0.35) / 0.3));
  const walkDyn = {
    type: 'orcSpectatorStand',
    count: walkers.length,
    colors: walkers.map((wk) => wk.color),
    update(time, dummy, mesh, _cam, night = 0) {
      const k = nightK(night);
      for (let i = 0; i < walkers.length; i++) {
        const wk = walkers[i];
        const r = routes[wk.lane];
        const d = ((time * wk.speed / r.L + wk.off) % 1) * r.L;
        const p = walkAt(r, d);
        let s = wk.sc;
        if (i >= walkers.length * (1 - k)) s = 0.001;           // đêm: vắng dần
        if (d > r.L - 1.2) s *= Math.max(0.001, (r.L - d) / 1.2); // về tới chỗ ngồi
        dummy.position.set(ctx.cx + ax - p.lx / ORC_COMPACT, ay + p.ly, ctx.cz + az - p.lz / ORC_COMPACT);
        dummy.rotation.set(0, Math.atan2(-p.dx, -p.dz) + Math.sin(time * 6 + i) * 0.04, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
  // song sắt cổng ngoài: ban ngày kéo lên khuất trong vòm, ban đêm hạ chạm sàn
  const gateZ = -ARENA_OUTER.rz - 1.5 - 0.65;
  const portDyn = {
    type: 'orcPortcullis',
    count: 1,
    update(time, dummy, mesh, _cam, night = 0) {
      const k = nightK(night);
      dummy.position.set(ctx.cx + ax, ay + TN.floorOut + (1 - k) * 5.4, ctx.cz + az - gateZ / ORC_COMPACT);
      dummy.rotation.set(0, Math.PI, 0);
      dummy.scale.setScalar(k > 0.01 ? 1 : 0.001);
      dummy.updateMatrix();
      mesh.setMatrixAt(0, dummy.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    },
  };

  return [
    walkDyn,
    portDyn,
    makeCrowdDyn('orcSpectatorSit', sitList),
    makeCrowdDyn('orcSpectatorStand', standList),
    makeBeastDyn('orcWarg', beastState.warg),
    makeBeastDyn('orcBoar', beastState.boar),
    gladBodyDyn,
    gladArmDyn,
  ];
}
