// Lối lên đền trên đồi rừng kiểu anime khi bay thấp:
// Trên các đỉnh đồi và sườn đồi có rừng (forest > 0.35, heightAt 4–40, dốc vừa phải), hiếm (~1 ô trong 6):
// (1) chuỗi cổng torii đỏ son nối tiếp nhau dọc theo hướng dốc lên đồi, cách đều nhau;
// (2) bậc thang đá phủ rêu chạy lên dốc đặt theo hướng gradient của heightAt, mỗi bậc là phiến đá hơi lệch;
// (3) hai hàng đèn đá hai bên bậc thang, phần đèn sáng (glow) về đêm;
// (4) tượng jizō nhỏ bằng đá đội mũ và yếm đỏ (tint) ngồi ven lối;
// (5) cây cổ thụ có dây thừng shimenawa thắt quanh thân và giấy zigzag trắng;
// (6) bảng gỗ ema treo nhiều thẻ gỗ nhỏ;
// (7) hồ nước rửa tay đá có gáo tre;
// (8) hòn đá rêu lớn có dây thừng.
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';
import { part, merge } from './models.js';
import { inField } from './settlements.js';
import { CellScatter, RING8, TAU } from './scatter.js';

export const CELL = 24;
export const SEA_LEVEL = 0.4;
export const MIN_FOREST = 0.35;
export const MIN_HEIGHT = 4;
export const MAX_HEIGHT = 40;
export const MAX_ROAD = 0.25;
export const MAX_RIVER = 0.25;
export const MIN_SLOPE = 0.035;
export const MAX_SLOPE = 0.65;
export const RARITY = 1 / 6;

export const CAPS = {
  torii: 240,
  stoneStep: 900,
  stoneLantern: 360,
  jizo: 180,
  sacredTree: 90,
  emaBoard: 80,
  waterBasin: 80,
  sacredRock: 110,
};

const UP = new THREE.Vector3(0, 1, 0);

// Đoạn trụ nối từ điểm a tới điểm b cho rễ cây, cành cổ thụ, ống và cán gáo tre.
function limb(a, b, rBase, rTip, color, sides = 6, opts = {}) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const axis = end.clone().sub(start);
  const g = new THREE.CylinderGeometry(rTip, rBase, axis.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, axis.normalize()));
  const mid = start.lerp(end, 0.5);
  return part(g, color, { x: mid.x, y: mid.y, z: mid.z, ...opts });
}

// Dải giấy trắng gấp khúc hình tia chớp (shide) treo trên dây thừng shimenawa.
function shidePaper(x, y, z, ry = 0, s = 1) {
  const segs = [
    new THREE.BoxGeometry(0.056 * s, 0.09 * s, 0.012 * s).rotateZ(0.38).translate(-0.01 * s, -0.042 * s, 0),
    new THREE.BoxGeometry(0.062 * s, 0.094 * s, 0.012 * s).rotateZ(-0.42).translate(0.022 * s, -0.1 * s, 0.004 * s),
    new THREE.BoxGeometry(0.056 * s, 0.096 * s, 0.012 * s).rotateZ(0.36).translate(-0.004 * s, -0.16 * s, 0.008 * s),
  ];
  return segs.map((g, i) => part(g, i % 2 ? 0xf1ede2 : 0xfcfaf4, { x, y, z, ry }));
}

// Cụm rêu xanh mềm kiểu anime bám chân đá và gốc cây.
function mossPatch(x, y, z, r, color = 0x558238, sy = 0.42) {
  return part(new THREE.IcosahedronGeometry(r, 0).scale(1.15, sy, 0.95), color, { x, y, z });
}

export function sacredModels() {
  // Quy ước hệ tọa độ mẫu:
  // - Cổng torii và bậc thang đá (torii, stoneStep): trục lối đi leo dốc hướng dọc +Z, bề ngang trải theo trục X.
  // - Đồ vật đặt hai bên lối (stoneLantern, jizo, emaBoard, waterBasin, sacredTree, sacredRock): mặt chính nhìn về +Z.

  // 1. Cổng Torii đỏ son (Myōjin torii): hai trụ sơn son đế đen, xà nuki có nêm, bảng ngạch và xà kasagi cong đầu
  const toriiParts = [];
  for (const side of [-1, 1]) {
    const px = side * 0.64;
    const lean = -side * 0.024;
    toriiParts.push(
      // chân đế đá bám rêu ăn sâu xuống dưới gốc để đứng vững trên sườn dốc
      part(new THREE.CylinderGeometry(0.145, 0.175, 0.34, 7), 0x807c73, { x: px, y: -0.09 }),
      mossPatch(px + side * 0.1, 0.04, 0.08, 0.11, side > 0 ? 0x558238 : 0x679443),
      // ống chân cột sơn đen (nemaki)
      part(new THREE.CylinderGeometry(0.096, 0.112, 0.48, 8), 0x252122, { x: px, y: 0.18 }),
      // thân cột sơn đỏ son (hashira) hơi nghiêng vào trong
      part(new THREE.CylinderGeometry(0.082, 0.094, 1.62, 8).rotateZ(lean), 0xd83225, {
        x: px - side * 0.018, y: 1.16, tint: 1,
      }),
      // nêm gỗ trên xà ngang (kusabi)
      part(new THREE.BoxGeometry(0.09, 0.16, 0.13), 0x2a2220, { x: px, y: 1.54 }),
    );
  }
  toriiParts.push(
    // xà ngang dưới (nuki) xuyên qua hai cột
    part(new THREE.BoxGeometry(1.78, 0.11, 0.095), 0xc92a1e, { y: 1.54, tint: 1 }),
    // trụ đỡ giữa và bảng tên đền viền đen chữ vàng (gakuzuka)
    part(new THREE.BoxGeometry(0.11, 0.36, 0.085), 0xc92a1e, { y: 1.74, tint: 1 }),
    part(new THREE.BoxGeometry(0.24, 0.3, 0.11), 0x231d1c, { y: 1.75 }),
    part(new THREE.BoxGeometry(0.17, 0.23, 0.116), 0x3b261e, { y: 1.75 }),
    part(new THREE.BoxGeometry(0.045, 0.16, 0.122), 0xebb94c, { y: 1.75 }),
    // xà shimaki đỏ son và mái kasagi đen hơi vểnh hai đầu cánh
    part(new THREE.BoxGeometry(1.96, 0.105, 0.145), 0xd83225, { y: 1.94, tint: 1 }),
    part(new THREE.BoxGeometry(2.12, 0.085, 0.19), 0x272426, { y: 2.03 }),
    part(new THREE.BoxGeometry(0.34, 0.08, 0.195).rotateZ(0.13), 0x272426, { x: 1.08, y: 2.055 }),
    part(new THREE.BoxGeometry(0.34, 0.08, 0.195).rotateZ(-0.13), 0x272426, { x: -1.08, y: 2.055 }),
    // dây thừng nhỏ và hai dải giấy trắng treo dưới xà cổng
    part(new THREE.CylinderGeometry(0.018, 0.018, 1.12, 5).rotateZ(Math.PI / 2), 0xd7b365, { y: 1.46, z: 0.055 }),
    ...shidePaper(-0.34, 1.45, 0.06, 0.08, 0.72),
    ...shidePaper(0.34, 1.45, 0.06, -0.08, 0.72),
  );
  const torii = merge(toriiParts);

  // 2. Bậc thang đá phủ rêu: phiến đá đẽo hơi vát góc, có chân ăn xuống dốc và mảng rêu bám hai đầu
  const stoneStep = merge([
    part(new THREE.BoxGeometry(0.96, 0.24, 0.48), 0x868279, { y: -0.02, tint: 1 }),
    part(new THREE.BoxGeometry(0.88, 0.065, 0.42), 0xa5a095, { x: -0.015, y: 0.115, z: 0.01, ry: 0.025, tint: 1 }),
    part(new THREE.DodecahedronGeometry(0.15, 0).scale(0.95, 0.72, 1.35), 0x79756c, { x: -0.46, y: 0.03, z: 0.02, ry: 0.2 }),
    part(new THREE.DodecahedronGeometry(0.14, 0).scale(0.95, 0.68, 1.25), 0x7d7970, { x: 0.45, y: 0.025, z: -0.02, ry: -0.3 }),
    mossPatch(-0.44, 0.11, 0.14, 0.13, 0x527f35, 0.36),
    mossPatch(0.42, 0.105, -0.12, 0.12, 0x679642, 0.35),
    mossPatch(0.24, 0.115, 0.18, 0.085, 0x5c8b3c, 0.3),
  ]);

  // 3. Đèn đá hai bên bậc thang (tōrō), buồng đèn phát sáng ấm (glow: 1) về đêm
  const lanternParts = [
    part(new THREE.CylinderGeometry(0.26, 0.32, 0.28, 6), 0x7b786f, { y: -0.02, tint: 1 }),
    part(new THREE.CylinderGeometry(0.22, 0.27, 0.12, 6), 0x8a867c, { y: 0.17, tint: 1 }),
    part(new THREE.CylinderGeometry(0.12, 0.155, 0.62, 6), 0x979388, { y: 0.52, tint: 1 }),
    part(new THREE.CylinderGeometry(0.155, 0.155, 0.06, 6), 0x858178, { y: 0.52 }),
    part(new THREE.CylinderGeometry(0.27, 0.17, 0.12, 6), 0x8a867c, { y: 0.88, tint: 1 }),
    // lồng đèn và tim lửa phát sáng (glow: 1) về đêm
    part(new THREE.BoxGeometry(0.24, 0.25, 0.24), 0xffe4a0, { y: 1.06, glow: 1 }),
    part(new THREE.SphereGeometry(0.068, 6, 5), 0xffb642, { y: 1.05, glow: 1 }),
    // mái đá lục giác loe và chóp ngọc búp sen (hōju)
    part(new THREE.CylinderGeometry(0.08, 0.44, 0.23, 6), 0x737068, { y: 1.3, tint: 1 }),
    part(new THREE.SphereGeometry(0.072, 6, 5).scale(0.92, 1.28, 0.92), 0x8e8a80, { y: 1.46 }),
    mossPatch(0.18, 0.13, 0.14, 0.12, 0x548037, 0.38),
    mossPatch(-0.14, 1.26, 0.12, 0.095, 0x649240, 0.32),
  ];
  for (const sx of [-0.125, 0.125]) {
    for (const sz of [-0.125, 0.125]) {
      lanternParts.push(part(new THREE.BoxGeometry(0.04, 0.27, 0.04), 0x5c5952, { x: sx, y: 1.06, z: sz }));
    }
  }
  const stoneLantern = merge(lanternParts);

  // 4. Tượng Jizō nhỏ bằng đá đội mũ và yếm đỏ (tint: 1 trên mũ & yếm đỏ) ngồi ven lối
  const jizo = merge([
    // đài đá sen rêu thấp
    part(new THREE.CylinderGeometry(0.2, 0.25, 0.22, 8), 0x7e7b72, { y: -0.01 }),
    part(new THREE.CylinderGeometry(0.17, 0.21, 0.07, 8), 0x8f8b81, { y: 0.12 }),
    mossPatch(-0.16, 0.08, 0.11, 0.095, 0x558238, 0.36),
    mossPatch(0.15, 0.07, -0.09, 0.085, 0x679542, 0.35),
    // thân tượng đá tròn hiền hòa và hai tay chắp trước ngực
    part(new THREE.SphereGeometry(0.155, 8, 6).scale(1.02, 1.24, 0.92), 0x9e9a90, { y: 0.27 }),
    part(new THREE.SphereGeometry(0.052, 6, 5).scale(1.15, 0.85, 0.9), 0xaba79c, { y: 0.27, z: 0.13 }),
    // đầu đá tròn và đôi mắt nhắm mỉm cười hướng +Z
    part(new THREE.SphereGeometry(0.118, 8, 6), 0xaca89e, { y: 0.48 }),
    part(new THREE.BoxGeometry(0.036, 0.01, 0.015).rotateZ(-0.1), 0x524f49, { x: -0.04, y: 0.485, z: 0.112 }),
    part(new THREE.BoxGeometry(0.036, 0.01, 0.015).rotateZ(0.1), 0x524f49, { x: 0.04, y: 0.485, z: 0.112 }),
    // mũ len đỏ đội đầu (nhận tint riêng của instance)
    part(new THREE.SphereGeometry(0.126, 8, 5, 0, TAU, 0, Math.PI * 0.55), 0xdf392d, {
      y: 0.5, z: -0.012, rx: -0.22, tint: 1,
    }),
    part(new THREE.TorusGeometry(0.112, 0.022, 5, 12).rotateX(Math.PI / 2 - 0.22), 0xcc2f24, {
      y: 0.505, z: -0.01, tint: 1,
    }),
    part(new THREE.SphereGeometry(0.028, 5, 4), 0xeb473b, { y: 0.625, z: -0.04, tint: 1 }),
    // yếm vải đỏ quàng cổ rủ trước ngực (nhận tint riêng của instance)
    part(new THREE.TorusGeometry(0.105, 0.02, 5, 10).rotateX(Math.PI / 2 + 0.14), 0xd43328, {
      y: 0.385, z: 0.02, tint: 1,
    }),
    part(new THREE.BoxGeometry(0.21, 0.13, 0.055), 0xe23c30, { y: 0.34, z: 0.118, rx: -0.14, tint: 1 }),
    part(new THREE.ConeGeometry(0.115, 0.11, 4).scale(1.15, 1, 0.38).rotateX(Math.PI), 0xd63428, {
      y: 0.255, z: 0.132, ry: Math.PI / 4, tint: 1,
    }),
  ]);

  // 5. Cây cổ thụ thiêng (Shinboku) có dây thừng shimenawa thắt quanh thân và giấy zigzag trắng
  const treeParts = [
    part(new THREE.CylinderGeometry(0.3, 0.46, 1.92, 8), 0x593e2c, { y: 0.86, tint: 1 }),
    limb([0, 1.62, 0], [0.46, 2.38, 0.18], 0.2, 0.11, 0x543a29, 6, { tint: 1 }),
    limb([0, 1.68, 0], [-0.44, 2.34, -0.16], 0.19, 0.1, 0x543a29, 6, { tint: 1 }),
    limb([0, 1.72, 0], [0.06, 2.52, -0.32], 0.17, 0.09, 0x543a29, 5, { tint: 1 }),
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.25;
    treeParts.push(
      limb(
        [Math.cos(a) * 0.28, 0.34, Math.sin(a) * 0.28],
        [Math.cos(a) * 0.72, -0.18, Math.sin(a) * 0.72],
        0.13, 0.05, 0x4c3425, 5, { tint: 1 },
      ),
    );
    if (i % 2 === 0) {
      treeParts.push(mossPatch(Math.cos(a) * 0.46, 0.08, Math.sin(a) * 0.46, 0.18, 0x4f7e34, 0.45));
    }
  }
  // dây thừng bện shimenawa vòng quanh thân cùng nút thắt và 5 dải giấy trắng shide
  treeParts.push(
    part(new THREE.TorusGeometry(0.375, 0.058, 6, 14).rotateX(Math.PI / 2), 0xdab565, { y: 1.06 }),
    part(new THREE.TorusGeometry(0.382, 0.032, 5, 14).rotateX(Math.PI / 2 + 0.05), 0xc39a4b, { y: 1.1 }),
    part(new THREE.SphereGeometry(0.085, 6, 5).scale(1.3, 0.95, 0.9), 0xe2be6e, { y: 1.08, z: 0.39 }),
    limb([-0.04, 1.05, 0.4], [-0.1, 0.76, 0.43], 0.038, 0.018, 0xcba354, 5),
    limb([0.04, 1.05, 0.4], [0.1, 0.76, 0.43], 0.038, 0.018, 0xcba354, 5),
  );
  for (let i = 0; i < 5; i++) {
    const a = -1.1 + i * 0.55;
    treeParts.push(...shidePaper(Math.sin(a) * 0.425, 1.03, Math.cos(a) * 0.425, a, 1.05));
  }
  const crownSpecs = [
    [0, 2.55, 0, 0.96, 0x3b6c2b],
    [0.62, 2.28, 0.22, 0.64, 0x4d8234],
    [-0.58, 2.26, -0.2, 0.66, 0x336026],
    [0.14, 2.3, -0.58, 0.58, 0x457830],
    [-0.18, 2.32, 0.56, 0.56, 0x588e3c],
    [0.08, 3.06, 0.04, 0.62, 0x5f9640],
  ];
  for (const [cx, cy, cz, r, col] of crownSpecs) {
    treeParts.push(part(new THREE.IcosahedronGeometry(r, 1).scale(1.06, 0.8, 1.04), col, { x: cx, y: cy, z: cz }));
  }
  const sacredTree = merge(treeParts);

  // 6. Bảng gỗ Ema treo nhiều thẻ gỗ nhỏ (ema-kake): khung gỗ có mái che và 12 thẻ gỗ năm cạnh
  const emaShape = new THREE.Shape([
    new THREE.Vector2(-0.085, -0.062),
    new THREE.Vector2(0.085, -0.062),
    new THREE.Vector2(0.085, 0.034),
    new THREE.Vector2(0, 0.085),
    new THREE.Vector2(-0.085, 0.034),
  ]);
  const roofShape = new THREE.Shape([
    new THREE.Vector2(-0.28, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0, 0.17),
  ]);
  const emaRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 1.66, bevelEnabled: false });
  emaRoofGeo.translate(0, 0, -0.83);
  const emaParts = [
    // hai trụ gỗ đứng trên chân đá
    part(new THREE.BoxGeometry(0.18, 0.2, 0.2), 0x807c73, { x: -0.64, y: -0.04 }),
    part(new THREE.BoxGeometry(0.18, 0.2, 0.2), 0x807c73, { x: 0.64, y: -0.04 }),
    part(new THREE.BoxGeometry(0.1, 1.46, 0.1), 0x62422a, { x: -0.64, y: 0.76 }),
    part(new THREE.BoxGeometry(0.1, 1.46, 0.1), 0x62422a, { x: 0.64, y: 0.76 }),
    // mái che gỗ lợp sẫm và đòn nóc
    part(emaRoofGeo, 0x3b3635, { y: 1.44, ry: Math.PI / 2 }),
    part(new THREE.BoxGeometry(1.7, 0.055, 0.08), 0x8d5f3c, { y: 1.61 }),
    part(new THREE.BoxGeometry(1.36, 0.1, 0.05), 0x7b5233, { y: 1.36 }),
    // ba thanh xà ngang để treo thẻ gỗ
    part(new THREE.BoxGeometry(1.26, 0.045, 0.045), 0x785032, { y: 1.18 }),
    part(new THREE.BoxGeometry(1.26, 0.045, 0.045), 0x785032, { y: 0.88 }),
    part(new THREE.BoxGeometry(1.26, 0.045, 0.045), 0x785032, { y: 0.58 }),
  ];
  const plaqueWoods = [0xe8c892, 0xddb97e, 0xf0d5a4];
  const plaqueMotifs = [0xd43b2f, 0x3b789c, 0x55863a, 0xc97b2c];
  const rowYs = [1.05, 0.75, 0.45];
  const colXs = [-0.42, -0.14, 0.14, 0.42];
  for (let r = 0; r < rowYs.length; r++) {
    for (let c = 0; c < colXs.length; c++) {
      const idx = r * colXs.length + c;
      const px = colXs[c] + ((idx % 3) - 1) * 0.012;
      const py = rowYs[r];
      const tiltX = ((idx % 3) - 1) * 0.07;
      const tiltY = ((c + r) % 2 ? 1 : -1) * 0.08;
      const plaqueGeo = new THREE.ExtrudeGeometry(emaShape, { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01);
      emaParts.push(
        part(new THREE.CylinderGeometry(0.006, 0.006, 0.065, 4), 0xc9352a, { x: px, y: py + 0.1, z: 0.015 }),
        part(plaqueGeo, plaqueWoods[idx % plaqueWoods.length], {
          x: px, y: py, z: 0.022, rx: tiltX, ry: tiltY, tint: 1,
        }),
        part(new THREE.BoxGeometry(0.1, 0.038, 0.024), plaqueMotifs[idx % plaqueMotifs.length], {
          x: px, y: py - 0.014, z: 0.024, rx: tiltX, ry: tiltY,
        }),
      );
    }
  }
  const emaBoard = merge(emaParts);

  // 7. Hồ nước rửa tay đá có gáo tre (Chōzubachi / Temizuya)
  const waterBasin = merge([
    // nền sỏi thoát nước và đá rêu kê xung quanh
    part(new THREE.BoxGeometry(1.06, 0.18, 0.86), 0x6f6c64, { y: -0.04 }),
    mossPatch(-0.44, 0.07, 0.3, 0.14, 0x528036, 0.4),
    mossPatch(0.45, 0.06, -0.26, 0.12, 0x679642, 0.38),
    // bệ bể đá đẽo thô rỗng lòng chứa nước trong xanh phản chiếu
    part(new THREE.BoxGeometry(0.86, 0.48, 0.66), 0x8d897f, { y: 0.26, tint: 1 }),
    part(new THREE.BoxGeometry(0.7, 0.07, 0.5), 0x5d5b54, { y: 0.48 }),
    part(new THREE.BoxGeometry(0.66, 0.04, 0.46), 0x7bc7e4, { y: 0.495 }),
    part(new THREE.BoxGeometry(0.28, 0.044, 0.09).rotateY(0.35), 0xdff7ff, { x: -0.08, y: 0.5, z: 0.04 }),
    // trụ và vòi ống tre dẫn nước (kakei) kèm tia nước chảy xuống hồ
    part(new THREE.CylinderGeometry(0.038, 0.044, 0.86, 6), 0x6b923c, { y: 0.38, z: -0.34 }),
    limb([0, 0.72, -0.36], [0, 0.66, -0.04], 0.034, 0.03, 0x7ca346, 6),
    part(new THREE.CylinderGeometry(0.012, 0.018, 0.17, 5), 0xb7ecfb, { y: 0.57, z: -0.04 }),
    // hai thanh tre gác ngang miệng bể và chiếc gáo múc nước bằng tre (hishaku)
    part(new THREE.CylinderGeometry(0.018, 0.018, 0.88, 5).rotateZ(Math.PI / 2), 0x9ab254, { y: 0.525, z: 0.06 }),
    part(new THREE.CylinderGeometry(0.018, 0.018, 0.88, 5).rotateZ(Math.PI / 2), 0x9ab254, { y: 0.525, z: -0.08 }),
    part(new THREE.CylinderGeometry(0.05, 0.046, 0.095, 7), 0xdec47c, { x: -0.11, y: 0.58, z: 0.01 }),
    part(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 7), 0x87cde6, { x: -0.11, y: 0.62, z: 0.01 }),
    limb([-0.08, 0.58, 0.02], [0.34, 0.555, 0.16], 0.013, 0.011, 0xd2b66c, 5),
  ]);

  // 8. Hòn đá rêu lớn có dây thừng thiêng (Iwakura)
  const rockParts = [
    part(new THREE.DodecahedronGeometry(0.68, 0).scale(1.12, 0.98, 0.92), 0x7d7a71, { y: 0.42, tint: 1 }),
    part(new THREE.DodecahedronGeometry(0.4, 0).scale(1.15, 0.76, 0.95), 0x6f6c64, {
      x: 0.48, y: 0.18, z: 0.16, ry: 0.9, tint: 1,
    }),
    part(new THREE.DodecahedronGeometry(0.32, 0).scale(1, 0.72, 1.1), 0x89857b, {
      x: -0.46, y: 0.14, z: -0.12, ry: 2.1, tint: 1,
    }),
    // thảm rêu phủ dày trên đỉnh và sườn tảng đá
    mossPatch(-0.08, 0.95, 0.04, 0.36, 0x4f7f35, 0.34),
    mossPatch(0.24, 0.78, 0.22, 0.26, 0x649440, 0.36),
    mossPatch(-0.34, 0.38, 0.28, 0.22, 0x568639, 0.4),
    mossPatch(0.48, 0.36, 0.16, 0.2, 0x5d8d3d, 0.38),
    // vòng dây thừng shimenawa buộc ngang bụng tảng đá kèm nút thắt và giấy shide trắng
    part(new THREE.TorusGeometry(0.63, 0.052, 6, 14).rotateX(Math.PI / 2 + 0.09), 0xdab565, { y: 0.56 }),
    part(new THREE.SphereGeometry(0.08, 6, 5).scale(1.25, 0.9, 0.9), 0xe3bf70, { y: 0.51, z: 0.63 }),
  ];
  for (let i = 0; i < 4; i++) {
    const a = -0.84 + i * 0.56;
    rockParts.push(...shidePaper(Math.sin(a) * 0.67, 0.53 - Math.cos(a) * 0.05, Math.cos(a) * 0.67, a, 0.96));
  }
  const sacredRock = merge(rockParts);

  return {
    torii,
    stoneStep,
    stoneLantern,
    jizo,
    sacredTree,
    emaBoard,
    waterBasin,
    sacredRock,
  };
}

const TORII_TINTS = [0xffffff, 0xffece6, 0xf7dfd8];
const STONE_TINTS = [0xffffff, 0xefeae0, 0xdfd9cc, 0xf5f2e9];
const JIZO_BIB_TINTS = [0xffffff, 0xffdad1, 0xffc3b5, 0xf7b8c4];
const WOOD_TINTS = [0xffffff, 0xefe3d0, 0xe0ccb4];

// Gradient độ cao địa hình (∂h/∂x, ∂h/∂z) đẳng hướng trên 8 hướng để định tuyến bậc thang và cổng torii leo dốc.
export function heightGradient(x, z, land = { heightAt }) {
  let gx1 = 0, gz1 = 0, gx2 = 0, gz2 = 0;
  const r1 = 1.5, r2 = 3.0;
  for (const [dx, dz] of RING8) {
    const h1 = land.heightAt(x + dx * r1, z + dz * r1);
    const h2 = land.heightAt(x + dx * r2, z + dz * r2);
    gx1 += dx * h1;
    gz1 += dz * h1;
    gx2 += dx * h2;
    gz2 += dz * h2;
  }
  return [
    (gx1 / (4 * r1)) * 0.6 + (gx2 / (4 * r2)) * 0.4,
    (gz1 / (4 * r1)) * 0.6 + (gz2 / (4 * r2)) * 0.4,
  ];
}

export function planSacredCell(cx, cz, ctx = {}, land = { heightAt, masksAt }) {
  const clearings = Array.isArray(ctx) ? ctx : (ctx?.clearings ?? []);
  const rnd = mulberry(Math.imul(cx, 2654435761) ^ Math.imul(cz, 2246822519) ^ 0x5ac7ed);
  const items = [];

  // Lối lên đền là cảnh hiếm trên đồi rừng (~1 ô trong 6)
  if (rnd() >= RARITY) return items;

  // Quét thô 9 điểm để bỏ qua nhanh các ô hoàn toàn ngoài vùng đồi rừng 4–40
  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  let maybeHillForest = false;
  for (const oz of [-0.38, 0, 0.38]) {
    for (const ox of [-0.38, 0, 0.38]) {
      const px = mx + ox * CELL, pz = mz + oz * CELL;
      const h = land.heightAt(px, pz);
      if (h < MIN_HEIGHT - 2.5 || h > MAX_HEIGHT + 2.5) continue;
      if ((land.masksAt(px, pz).forest ?? 0) > 0.22) {
        maybeHillForest = true;
        break;
      }
    }
    if (maybeHillForest) break;
  }
  if (!maybeHillForest) return items;

  const isClearingBlocked = (x, z, r) =>
    clearings.some((c) => ((c.r ?? 0) > 0 && Math.hypot(c.x - x, c.z - z) < c.r + r) || inField(c, x, z, r));

  // Kiểm tra nghiêm ngặt mọi ràng buộc địa hình, rừng, nước, đường và clearings tại tâm lẫn vành bán kính r
  const checkSpot = (x, z, r, maxLocalRelief = Math.max(1.35, r * 1.65)) => {
    const h = land.heightAt(x, z);
    if (h < SEA_LEVEL || h < MIN_HEIGHT || h > MAX_HEIGHT) return null;
    const m = land.masksAt(x, z);
    if (
      (m.forest ?? 0) <= MIN_FOREST ||
      (m.road ?? 0) > MAX_ROAD ||
      (m.river ?? 0) > MAX_RIVER ||
      (m.desert ?? 0) > 0.5
    ) {
      return null;
    }
    if (isClearingBlocked(x, z, r)) return null;

    const rad = Math.max(r, 0.35);
    let lo = h, hi = h;
    for (const [dx, dz] of RING8) {
      const px = x + dx * rad, pz = z + dz * rad;
      const ph = land.heightAt(px, pz);
      if (ph < SEA_LEVEL) return null;
      const pm = land.masksAt(px, pz);
      if ((pm.road ?? 0) > MAX_ROAD || (pm.river ?? 0) > MAX_RIVER) return null;
      if (isClearingBlocked(px, pz, 0)) return null;
      lo = Math.min(lo, ph);
      hi = Math.max(hi, ph);
    }
    if (hi - lo > maxLocalRelief) return null;
    return h;
  };

  // Sinh lưới 4×4 điểm neo ứng viên bên trong lòng ô để giữ toàn bộ lối đền nằm gọn trong ô
  const margin = 5.8;
  const span = CELL - margin * 2;
  const candidates = [];
  for (let gzIdx = 0; gzIdx < 4; gzIdx++) {
    for (let gxIdx = 0; gxIdx < 4; gxIdx++) {
      const ax = cx * CELL + margin + ((gxIdx + 0.18 + rnd() * 0.64) / 4) * span;
      const az = cz * CELL + margin + ((gzIdx + 0.18 + rnd() * 0.64) / 4) * span;
      const h = checkSpot(ax, az, 0.9);
      if (h === null) continue;
      const [gx, gz] = heightGradient(ax, az, land);
      const slope = Math.hypot(gx, gz);
      if (slope < MIN_SLOPE || slope > MAX_SLOPE) continue;
      // Ưu tiên sườn dốc vừa phải hướng lên gần đỉnh đồi
      const score = -Math.abs(slope - 0.22) + h * 0.004 + rnd() * 0.09;
      candidates.push({ ax, az, gx, gz, slope, score });
    }
  }
  if (!candidates.length) return items;
  candidates.sort((a, b) => b.score - a.score);

  const desiredTorii = 3 + Math.floor(rnd() * 3); // 3..5 cổng torii trong chuỗi
  const toriiSpacing = 1.82 + rnd() * 0.22;
  const toriiScale = 0.94 + rnd() * 0.12;
  const toriiColor = TORII_TINTS[Math.floor(rnd() * TORII_TINTS.length)];

  for (const cand of candidates) {
    const ux = cand.gx / cand.slope, uz = cand.gz / cand.slope; // vector đơn vị leo lên dốc
    const rx = uz, rz = -ux; // vector đơn vị ngang phải vuông góc với lối bậc thang
    const uphillYaw = Math.atan2(ux, uz);
    const toWorld = (s, l) => [cand.ax + ux * s + rx * l, cand.az + uz * s + rz * l];

    // Thử chuỗi cổng torii từ desiredTorii xuống tối thiểu 3 cổng liên tiếp cách đều nhau
    let chosenPlan = null;
    for (let count = desiredTorii; count >= 3 && !chosenPlan; count--) {
      const sStart = -0.5 * (count - 1) * toriiSpacing;
      const sEnd = -sStart;

      const toriiNodes = [];
      let validChain = true;
      for (let k = 0; k < count; k++) {
        const s = sStart + k * toriiSpacing;
        const [tx, tz] = toWorld(s, 0);
        const th = checkSpot(tx, tz, 0.85, 1.75);
        if (th === null) {
          validChain = false;
          break;
        }
        const [lgx, lgz] = heightGradient(tx, tz, land);
        const lSlope = Math.hypot(lgx, lgz);
        if (lSlope < MIN_SLOPE || lSlope > MAX_SLOPE || lgx * ux + lgz * uz < lSlope * 0.72) {
          validChain = false;
          break;
        }
        if (k > 0 && th <= toriiNodes[k - 1].h + 0.02 * toriiSpacing) {
          validChain = false;
          break;
        }
        toriiNodes.push({ x: tx, z: tz, h: th, s });
      }
      if (!validChain) continue;

      // Dựng dãy bậc thang đá chạy suốt chiều dài chuỗi torii theo hướng gradient
      const stepSpacing = 0.46;
      const stepFrom = sStart - 0.55;
      const stepTo = sEnd + 0.65;
      const stepCount = Math.floor((stepTo - stepFrom) / stepSpacing) + 1;
      const stepNodes = [];
      let stepsOk = true;
      for (let i = 0; i < stepCount; i++) {
        const s = stepFrom + i * stepSpacing;
        const [bx, bz] = toWorld(s, 0);
        const bh = checkSpot(bx, bz, 0.54, 1.25);
        if (bh === null || (i > 0 && bh < stepNodes[i - 1].centerH - 0.005)) {
          stepsOk = false;
          break;
        }
        stepNodes.push({ s, centerH: bh });
      }
      if (!stepsOk || stepNodes.length < 6) continue;
      if (stepNodes[stepNodes.length - 1].centerH <= stepNodes[0].centerH + 0.08) continue;

      // Hai hàng đèn đá đối xứng hai bên bậc thang (tối thiểu 2 cặp đèn)
      const lanternSList = [];
      for (let k = 0; k < count - 1; k++) lanternSList.push(sStart + (k + 0.5) * toriiSpacing);
      lanternSList.push(sStart - 0.48, sEnd + 0.48);

      const lanternPairs = [];
      const lanternOffset = 1.02;
      for (const ls of lanternSList) {
        const [lx, lz] = toWorld(ls, -lanternOffset);
        const [rxPos, rzPos] = toWorld(ls, lanternOffset);
        const lh = checkSpot(lx, lz, 0.45, 1.2);
        const rh = checkSpot(rxPos, rzPos, 0.45, 1.2);
        if (lh !== null && rh !== null) {
          lanternPairs.push({
            left: { x: lx, z: lz, h: lh },
            right: { x: rxPos, z: rzPos, h: rh },
          });
        }
      }
      if (lanternPairs.length < 2) continue;

      chosenPlan = { count, sStart, sEnd, toriiNodes, stepNodes, lanternPairs };
    }

    if (!chosenPlan) continue;

    const { sStart, sEnd, toriiNodes, stepNodes, lanternPairs } = chosenPlan;
    const occupied = [];
    const freeSide = (x, z, r) => occupied.every((p) => Math.hypot(p.x - x, p.z - z) >= p.r + r);
    const reserve = (x, z, r) => occupied.push({ x, z, r });

    // (1) Xuất chuỗi cổng torii đỏ son nối tiếp nhau dọc hướng dốc
    for (const node of toriiNodes) {
      const [pLeftX, pLeftZ] = [node.x - rx * 0.64 * toriiScale, node.z - rz * 0.64 * toriiScale];
      const [pRightX, pRightZ] = [node.x + rx * 0.64 * toriiScale, node.z + rz * 0.64 * toriiScale];
      reserve(pLeftX, pLeftZ, 0.24);
      reserve(pRightX, pRightZ, 0.24);
      items.push({
        type: 'torii',
        x: node.x,
        y: node.h - 0.02,
        z: node.z,
        yaw: uphillYaw,
        s: toriiScale,
        color: toriiColor,
        tint: 0.94 + rnd() * 0.12,
      });
    }

    // (2) Xuất bậc thang đá phủ rêu chạy theo gradient, mỗi phiến đá hơi lệch tự nhiên
    for (const st of stepNodes) {
      const latJit = (rnd() - 0.5) * 0.09;
      const [sx, sz] = toWorld(st.s, latJit);
      const sh = checkSpot(sx, sz, 0.5, 1.25);
      const px = sh !== null ? sx : toWorld(st.s, 0)[0];
      const pz = sh !== null ? sz : toWorld(st.s, 0)[1];
      const py = sh !== null ? sh : st.centerH;
      items.push({
        type: 'stoneStep',
        x: px,
        y: py - 0.015,
        z: pz,
        yaw: uphillYaw + (rnd() - 0.5) * 0.13,
        rz: (rnd() - 0.5) * 0.045,
        s: 0.9 + rnd() * 0.2,
        color: STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)],
        tint: 0.9 + rnd() * 0.18,
      });
    }

    // (3) Xuất hai hàng đèn đá hai bên bậc thang quay mặt vào lối đi
    const leftInwardYaw = Math.atan2(rx, rz);
    const rightInwardYaw = Math.atan2(-rx, -rz);
    for (const pair of lanternPairs) {
      reserve(pair.left.x, pair.left.z, 0.36);
      reserve(pair.right.x, pair.right.z, 0.36);
      const pairScale = 0.9 + rnd() * 0.16;
      items.push(
        {
          type: 'stoneLantern',
          x: pair.left.x,
          y: pair.left.h - 0.02,
          z: pair.left.z,
          yaw: leftInwardYaw + (rnd() - 0.5) * 0.08,
          s: pairScale,
          color: STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)],
          tint: 0.9 + rnd() * 0.18,
        },
        {
          type: 'stoneLantern',
          x: pair.right.x,
          y: pair.right.h - 0.02,
          z: pair.right.z,
          yaw: rightInwardYaw + (rnd() - 0.5) * 0.08,
          s: pairScale,
          color: STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)],
          tint: 0.9 + rnd() * 0.18,
        },
      );
    }

    // Hàm thử đặt các chi tiết phụ hai bên lối đền từ danh sách vị trí cục bộ (s, l)
    const placeBeside = (type, offsets, footR, clearR, extraFn) => {
      for (const [sOff, lOff] of offsets) {
        if (Math.abs(lOff) < 0.85) continue;
        const [px, pz] = toWorld(sOff, lOff);
        if (!freeSide(px, pz, clearR)) continue;
        const ph = checkSpot(px, pz, footR, Math.max(1.35, footR * 1.7));
        if (ph === null) continue;
        reserve(px, pz, clearR);
        const inwardYaw = lOff < 0 ? leftInwardYaw : rightInwardYaw;
        items.push({
          type,
          x: px,
          y: ph - 0.02,
          z: pz,
          yaw: inwardYaw,
          s: 0.92 + rnd() * 0.16,
          tint: 0.92 + rnd() * 0.16,
          ...extraFn(inwardYaw),
        });
        return true;
      }
      return false;
    };

    const sideSign = rnd() < 0.5 ? 1 : -1;
    const sMid = 0.5 * (sStart + sEnd);

    // (7) Hồ nước rửa tay đá có gáo tre gần đầu lối lên đền
    placeBeside(
      'waterBasin',
      [
        [sStart - 0.75, sideSign * 1.98],
        [sStart - 0.75, -sideSign * 1.98],
        [sMid - 0.6, sideSign * 2.05],
        [sEnd + 0.75, sideSign * 2.02],
      ],
      0.52,
      0.52,
      (inwardYaw) => ({
        yaw: inwardYaw + (rnd() - 0.5) * 0.14,
        color: STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)],
      }),
    );

    // (6) Bảng gỗ ema treo nhiều thẻ gỗ nhỏ ở khoảng sân trên của lối đền
    placeBeside(
      'emaBoard',
      [
        [sEnd + 0.75, -sideSign * 2.18],
        [sEnd + 0.75, sideSign * 2.18],
        [sMid + 0.5, -sideSign * 2.22],
        [sStart - 0.75, -sideSign * 2.18],
      ],
      0.66,
      0.68,
      (inwardYaw) => ({
        yaw: inwardYaw + (rnd() - 0.5) * 0.16,
        color: WOOD_TINTS[Math.floor(rnd() * WOOD_TINTS.length)],
      }),
    );

    // (5) Cây cổ thụ có dây thừng shimenawa và giấy zigzag trắng đứng trấn giữ trên đồi
    placeBeside(
      'sacredTree',
      [
        [sEnd + 0.95, sideSign * 2.65],
        [sEnd + 0.95, -sideSign * 2.75],
        [sMid + 0.55, sideSign * 2.68],
        [sStart - 0.95, -sideSign * 2.65],
      ],
      0.75,
      0.74,
      (inwardYaw) => ({
        yaw: inwardYaw + (rnd() - 0.5) * 0.45,
        s: 0.94 + rnd() * 0.24,
        color: WOOD_TINTS[Math.floor(rnd() * WOOD_TINTS.length)],
      }),
    );

    // (8) Hòn đá rêu lớn có dây thừng thiêng bên sườn rừng
    placeBeside(
      'sacredRock',
      [
        [sStart - 0.35, -sideSign * 2.46],
        [sMid - 0.4, sideSign * 2.48],
        [sMid + 0.45, -sideSign * 2.48],
        [sEnd + 0.85, sideSign * 2.52],
      ],
      0.66,
      0.7,
      (inwardYaw) => ({
        yaw: inwardYaw + (rnd() - 0.5) * 0.5,
        s: 0.88 + rnd() * 0.28,
        color: STONE_TINTS[Math.floor(rnd() * STONE_TINTS.length)],
      }),
    );

    // (4) Tượng Jizō nhỏ bằng đá đội mũ và yếm đỏ (tint) ngồi ven lối cạnh chân cổng torii
    const jizoTargets = 2 + Math.floor(rnd() * 2);
    const jizoCandidates = [
      ...toriiNodes.flatMap((node, idx) => {
        const dir = idx % 2 === 0 ? sideSign : -sideSign;
        return [
          [node.s, dir * 1.28],
          [node.s + 0.38, dir * 1.42],
          [node.s, -dir * 1.28],
        ];
      }),
      [sStart - 1.15, -sideSign * 1.18],
      [sEnd + 1.12, sideSign * 1.18],
    ];
    let jizoCount = 0;
    for (const slot of jizoCandidates) {
      if (jizoCount >= jizoTargets) break;
      const ok = placeBeside(
        'jizo',
        [slot],
        0.28,
        0.3,
        (inwardYaw) => ({
          yaw: inwardYaw + (rnd() - 0.5) * 0.24,
          s: 0.86 + rnd() * 0.22,
          color: JIZO_BIB_TINTS[Math.floor(rnd() * JIZO_BIB_TINTS.length)],
          tint: 0.94 + rnd() * 0.12,
        }),
      );
      if (ok) jizoCount++;
    }

    break;
  }

  return items;
}

export class Sacred extends CellScatter {
  constructor(settlements = {}, blend = {}) {
    super({
      name: 'Sacred',
      geos: sacredModels(),
      blend,
      swap: {
        torii: 'sTorii',
        stoneStep: 'sStoneStep',
        stoneLantern: 'sStoneLantern',
        jizo: 'sJizo',
        sacredTree: 'sSacredTree',
        emaBoard: 'sEmaBoard',
        waterBasin: 'sWaterBasin',
        sacredRock: 'sSacredRock',
      },
      caps: CAPS,
      cell: CELL,
      range: 92,
      fade: 64,
    });
    this.ctx = {
      clearings: settlements?.clearings ?? [],
      sites: settlements?.sites ?? settlements?.towns ?? [],
    };
  }

  plan(cx, cz) {
    return planSacredCell(cx, cz, this.ctx);
  }
}
