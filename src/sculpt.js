// Nắn địa hình cho các kỳ cảnh, chạy ngay sau khi nạp bản đồ độ cao, trước mọi thứ khác.
// Núi bàn, sườn đồi, lòng hồ, bờ biển, dòng sông, con đường và màu đất (rừng, đồng cỏ, không ruộng)
// đều là một phần của địa hình, nên cây cối, cỏ, đường sá, làng mạc dựng sau tự bám theo.
// Đặt cách xa thành phố và địa điểm khác (vị trí đã kiểm tra trên bản đồ hiện tại).

const TAU = Math.PI * 2;
const ss = (a, b, t) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;
export const hash = (a, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// nhiễu mềm để mép đồi, mép rừng không tròn trịa
function vn(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  let fx = x - xi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx);
  fz = fz * fz * (3 - 2 * fz);
  const h = (i, j) => hash(i * 0.731 + 17.17, j * 1.37 + 3.1);
  return lerp(lerp(h(xi, zi), h(xi + 1, zi), fx), lerp(h(xi, zi + 1), h(xi + 1, zi + 1), fx), fz);
}
const fbm = (x, z) => vn(x, z) * 0.6 + vn(x * 2.3 + 9, z * 2.3 + 4) * 0.3 + vn(x * 5.1, z * 5.1) * 0.1;

/** Bán kính núi bàn theo góc (thế giới), phải khớp mesa() trong wonderkit.js. */
export function mesaRadius(seed, r) {
  const ph = [hash(seed, 1) * 9, hash(seed, 2) * 9, hash(seed, 3) * 9];
  return (a) => r * (1 + 0.14 * Math.sin(a * 2 + ph[0]) + 0.08 * Math.sin(a * 5 + ph[1]) + 0.045 * Math.sin(a * 9 + ph[2]));
}

export const WONDERS = [
  { key: 'ruin', name: '緑林聖殿跡', x: 1100.8, z: -109.5, yaw: 5.89, R: 78 },
  { key: 'village', name: '辺境の村・風残', x: -2030.9, z: -557.9, yaw: 2.356, R: 46 },
  { key: 'harbor', name: '雲崖港', x: -155, z: -1914.4, yaw: 4.451, R: 66 },
  { key: 'temple', name: '金蓮寺', x: -529.9, z: -312, yaw: 5.89, R: 66 },
  { key: 'plateau', name: '天瀑高原', x: -1384.2, z: 523, yaw: null, R: 72 },
  { key: 'tree', name: '雲頂の古木', x: -600, z: 1444, yaw: null, R: 80 },
];

export function sculptWonders({ heights, mask0, mask1, W, H, sizeX, sizeZ, originX = 0, originZ = 0 }) {
  const orig = heights.slice();
  const H0 = (x, z) => {
    const gx = Math.min(Math.max(((x - originX) / sizeX + 0.5) * W - 0.5, 0), W - 1.001);
    const gz = Math.min(Math.max(((z - originZ) / sizeZ + 0.5) * H - 0.5, 0), H - 1.001);
    const x0 = gx | 0, z0 = gz | 0, fx = gx - x0, fz = gz - z0, i = z0 * W + x0;
    return lerp(lerp(orig[i], orig[i + 1], fx), lerp(orig[i + W], orig[i + W + 1], fx), fz);
  };
  const avg = (x, z, r) => {
    let s = H0(x, z);
    for (let k = 0; k < 12; k++) s += H0(x + Math.cos((k / 12) * TAU) * r, z + Math.sin((k / 12) * TAU) * r);
    return s / 13;
  };
  for (const s of WONDERS) {
    // hướng mặt tiền: về phía đất dốc xuống (để sông chảy ra, nhìn ra thung lũng)
    if (s.yaw == null) {
      let lo = Infinity;
      // hướng có đèo thấp nhất: độ cao lớn nhất dọc tia phải nhỏ nhất (nước thoát ra được)
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * TAU;
        let h = -Infinity;
        for (let t = 18; t <= 90; t += 6) h = Math.max(h, H0(s.x + Math.sin(a) * t, s.z + Math.cos(a) * t) - t * 0.02);
        if (h < lo) [lo, s.yaw] = [h, a];
      }
    }
    const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw);
    s.W = (lx, lz) => [s.x + lx * cos + lz * sin, s.z - lx * sin + lz * cos];
    s.local = (x, z) => {
      const dx = x - s.x, dz = z - s.z;
      return [dx * cos - dz * sin, dx * sin + dz * cos];
    };
    s.h0 = (lx, lz) => H0(...s.W(lx, lz));
    PLAN[s.key](s, avg);
    apply(s);
  }

  // ---- ghi vào lưới độ cao và mặt nạ
  function apply(s) {
    const r = s.R;
    const i0 = Math.max(0, Math.floor(((s.x - originX - r) / sizeX + 0.5) * W - 1)), i1 = Math.min(W - 1, Math.ceil(((s.x - originX + r) / sizeX + 0.5) * W + 1));
    const j0 = Math.max(0, Math.floor(((s.z - originZ - r) / sizeZ + 0.5) * H - 1)), j1 = Math.min(H - 1, Math.ceil(((s.z - originZ + r) / sizeZ + 0.5) * H + 1));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const X = originX + ((i + 0.5) / W - 0.5) * sizeX, Z = originZ + ((j + 0.5) / H - 0.5) * sizeZ;
        const [lx, lz] = s.local(X, Z);
        const d = Math.hypot(lx, lz);
        if (d > r) continue;
        const idx = j * W + i, k = idx * 4;
        const h0 = orig[idx];
        const out = s.shape(lx, lz, h0, d, X, Z);
        if (out != null) heights[idx] = out;
        const m = s.masks(lx, lz, d, X, Z);
        const fade = 1 - ss(r * 0.82, r, d);
        const set = (arr, o, v) => {
          if (v == null) return;
          arr[k + o] = Math.round(lerp(arr[k + o], v * 255, fade));
        };
        set(mask0, 0, m.forest);
        set(mask0, 1, m.desert ?? 0);
        set(mask0, 3, m.flat);
        set(mask1, 1, m.road == null ? null : Math.max(m.road, mask1[k + 1] / 255));
        set(mask1, 2, m.river == null ? null : Math.max(m.river, mask1[k + 2] / 255));
        set(mask1, 0, m.cold);
        // kênh alpha mask1: 255 = bình thường, 0 = đất hoang (không có ruộng)
        set(mask1, 3, 1 - (m.wild ?? 1));
      }
    }
  }
}

// ---------------------------------------------------------------- công cụ dựng hình
function mesaField(s, m, X, Z, base) {
  const dx = X - m.x, dz = Z - m.z, dist = Math.hypot(dx, dz);
  const R = m.R(Math.atan2(dz, dx));
  const talus = base + (m.top - base) * 0.42;
  if (dist < R * 0.9) return m.top - 0.45;
  if (dist < R) return lerp(m.top - 0.45, talus, ss(R * 0.9, R, dist));
  return lerp(talus, base, ss(0, 10 + m.r * 0.4, dist - R));
}
function addMesas(s, list, base) {
  s.mesas = list.map(([lx, lz, r, ht, seed, extra = {}]) => {
    const [x, z] = s.W(lx, lz);
    return { lx, lz, r, ht, seed, x, z, top: base + ht, R: mesaRadius(seed, r), ...extra };
  });
}
// dòng suối chảy xuống dốc từ một điểm (toạ độ địa phương), hạ dần mực nước
function traceRiver(s, lx, lz, dir, steps, startY) {
  const pts = [];
  let y = startY;
  for (let k = 0; k < steps; k++) {
    const [x, z] = s.W(lx, lz);
    y = Math.min(y, s.h0(lx, lz) - 0.25);
    pts.push({ lx, lz, x, z, y });
    let best = null;
    for (const da of [-0.55, -0.25, 0, 0.25, 0.55]) {
      const a = dir + da + (hash(k, s.x) - 0.5) * 0.3;
      const h = s.h0(lx + Math.sin(a) * 6, lz + Math.cos(a) * 6) + Math.abs(da) * 0.4;
      if (!best || h < best.h) best = { h, a };
    }
    dir = lerp(dir, best.a, 0.7);
    lx += Math.sin(dir) * 5;
    lz += Math.cos(dir) * 5;
    y -= 0.12;
    if (y < -0.5) break;
  }
  // nước không chảy ngược lên dốc: chỗ phải đào sâu quá là hồ kín, không có suối thoát
  const cut = pts.findIndex((p) => s.h0(p.lx, p.lz) - p.y > 3.5);
  if (cut >= 0) pts.length = cut;
  return pts.length >= 5 ? pts : [];
}
// khoảng cách tới đường gấp khúc (toạ độ địa phương) + chỉ số đoạn gần nhất
function polyDist(pts, lx, lz) {
  let best = Infinity, at = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1];
    const vx = b.lx - a.lx, vz = b.lz - a.lz, L = vx * vx + vz * vz || 1;
    const t = Math.min(1, Math.max(0, ((lx - a.lx) * vx + (lz - a.lz) * vz) / L));
    const d = Math.hypot(lx - a.lx - vx * t, lz - a.lz - vz * t);
    if (d < best) [best, at] = [d, k + t];
  }
  return [best, at];
}
// con đường mòn uốn lượn đi ra từ một điểm
function trail(s, lx, lz, dir, len, seed) {
  const pts = [];
  for (let k = 0; k <= len / 6; k++) {
    pts.push({ lx, lz });
    if (k >= 2) dir += (vn(k * 0.4, seed) - 0.5) * 0.5; // vài đoạn đầu đi thẳng ra từ cổng
    lx += Math.sin(dir) * 6;
    lz += Math.cos(dir) * 6;
  }
  return pts;
}
const roadMask = (roads, lx, lz) => {
  let v = null;
  for (const r of roads) {
    const [d, at] = polyDist(r, lx, lz);
    const w = at < 2 ? 3.4 : 2.2; // rộng hơn ở đầu đường để ăn khớp với cổng
    if (d < w) v = Math.max(v ?? 0, 0.84 * (1 - ss(w * 0.35, w, d)));
  }
  return v;
};

// ---------------------------------------------------------------- từng nơi
const PLAN = {
  ruin(s, avg) {
    const base = Math.max(2.6, avg(s.x, s.z, 8));
    s.base = base;
    addMesas(s, [[-12, -22, 8, 21, 500], [3, -27, 9, 27, 501], [16, -19, 7, 18, 502]], base);
    s.pond = { lx: 0, lz: 9.5, r: 6, level: base - 0.25 };
    [s.pond.x, s.pond.z] = s.W(0, 9.5);
    s.roads = [trail(s, 0, 17, 0, 70, 3)];
    s.clearings = [{ lx: 0, lz: 2, r: 17 }];
    s.shape = (lx, lz, h0, d, X, Z) => {
      const n = (fbm(X * 0.06, Z * 0.06) - 0.5) * 3;
      let h = lerp(h0, base + n * ss(14, 30, d), 1 - ss(30, 56, d));
      // vòng cung vách đá rừng rậm ôm phía sau
      const ridge = base + (15 + n * 2) * ss(-10, -30, lz) * (1 - ss(30, 50, Math.abs(lx))) + (9 + n) * ss(22, 38, Math.abs(lx)) * ss(14, -6, lz);
      h = Math.max(h, lerp(h0, ridge, 1 - ss(55, 72, d)));
      for (const m of s.mesas) h = Math.max(h, mesaField(s, m, X, Z, base));
      // sân đền phẳng, lòng hồ sen
      const core = 1 - ss(0, 6, Math.max(Math.abs(lx) - 15, lz - 16, -lz - 11, 0));
      h = lerp(h, base, core);
      const pd = Math.hypot(lx - s.pond.lx, lz - s.pond.lz);
      h = lerp(h, base - 1.3, 1 - ss(4.6, 7.4, pd));
      return h;
    };
    s.masks = (lx, lz, d) => {
      const pd = Math.hypot(lx, lz - 9.5);
      const core = Math.max(Math.abs(lx) - 15, lz - 17, -lz - 12);
      return {
        wild: 1,
        desert: 0,
        forest: ss(2, 9, core) * ss(7, 9, pd),
        flat: 1 - ss(0, 3, core),
        road: roadMask(s.roads, lx, lz),
      };
    };
  },

  village(s, avg) {
    let top = -Infinity;
    for (let k = 0; k < 12; k++) top = Math.max(top, s.h0(Math.cos((k / 12) * TAU) * 9, Math.sin((k / 12) * TAU) * 9));
    const base = Math.max(top, avg(s.x, s.z, 6)) + 0.5;
    s.base = base;
    s.roads = [trail(s, 0, 12, 0, 80, 7), trail(s, -12, -3, -1.7, 60, 9)];
    s.clearings = [{ lx: 0, lz: 0, r: 13 }];
    s.shape = (lx, lz, h0, d, X, Z) => {
      // gò đất thấp: làng nằm trên đỉnh, sườn thoai thoải hoà vào đồng
      const n = (fbm(X * 0.08, Z * 0.08) - 0.5) * 1.2;
      const knoll = base - Math.max(0, d - 12) * 0.16 + n * ss(12, 20, d);
      return lerp(h0, knoll, 1 - ss(13, 34, d));
    };
    s.masks = (lx, lz, d) => ({
      wild: 1 - ss(24, 34, d),
      desert: 0,
      forest: ss(24, 32, d) * 0.3,
      flat: 1 - ss(11, 14, d),
      road: roadMask(s.roads, lx, lz),
    });
  },

  harbor(s) {
    // các bậc thềm khoét vào sườn đồi ven biển
    const L = [
      { z0: -1, z1: 4, half: 16, top: 1.6 },
      { z0: -7, z1: -1, half: 13, top: 5 },
      { z0: -13, z1: -7, half: 11, top: 8.4 },
      { z0: -23, z1: -13, half: 8.5, top: 12.2 },
    ];
    s.levels = L;
    s.base = 1.6;
    s.roads = [trail(s, 0, -24, Math.PI, 60, 11)];
    s.clearings = [{ lx: 0, lz: -9, r: 18 }];
    const profile = [[16, -7], [8, -4.5], [5, -1.5], [4, 1.6], [-1, 5.6], [-7, 9.2], [-13, 12.8], [-23, 15.5], [-34, 18], [-50, 21]];
    const hill = (lz) => {
      if (lz >= profile[0][0]) return profile[0][1];
      for (let k = 0; k < profile.length - 1; k++) {
        const [za, ha] = profile[k], [zb, hb] = profile[k + 1];
        if (lz <= za && lz >= zb) return lerp(ha, hb, ss(0, 1, (za - lz) / (za - zb)));
      }
      return profile[profile.length - 1][1];
    };
    const inCity = (lx, lz) => L.find((l) => lz >= l.z0 - 0.01 && lz <= l.z1 + 0.01 && Math.abs(lx) <= l.half + 0.6);
    s.shape = (lx, lz, h0, d, X, Z) => {
      const n = (fbm(X * 0.07, Z * 0.07) - 0.5) * 3;
      let t = hill(lz) + n * ss(4, -6, lz) + Math.abs(lx) * 0.06 * ss(4, -4, lz);
      // hai mũi đất ôm vịnh, nơi đê chắn sóng bám vào
      const cape = ss(16, 24, Math.abs(lx)) * ss(15, 4, lz);
      if (cape > 0.01) t = Math.max(t, lerp(t, 6.5 + n, cape));
      const lv = inCity(lx, lz);
      if (lv) t = lv.top - 0.05;
      const w = 1 - ss(42, 62, d);
      // ngoài khơi: chỉ đào sâu thêm, không đắp đáy biển lên
      if (t < 0) return Math.min(h0, lerp(h0, t, w));
      return lerp(h0, t, w);
    };
    s.masks = (lx, lz, d) => {
      const city = !!inCity(lx, lz);
      return {
        wild: 1,
        desert: 0,
        cold: 0,
        forest: city ? 0 : 0.5 * ss(-20, -30, lz) + 0.4 * ss(18, 24, Math.abs(lx)) * ss(10, 0, lz),
        flat: city ? 1 : 0,
        road: roadMask(s.roads, lx, lz),
      };
    };
  },

  temple(s, avg) {
    // chùa trên đỉnh một ngọn đồi, sườn có thông và hoa đào, lối bậc đá đi xuống
    const ground = avg(s.x, s.z, 24);
    const base = ground + 5.5;
    s.base = base;
    s.path = { from: 17, to: 44 };
    s.roads = [trail(s, 0, 44, 0, 70, 13)];
    s.clearings = [{ lx: 0, lz: 0, r: 21 }];
    for (let v = 20; v <= 46; v += 3) s.clearings.push({ lx: 0, lz: v, r: 3.2 });
    s.shape = (lx, lz, h0, d, X, Z) => {
      const n = (fbm(X * 0.05, Z * 0.05) - 0.5) * 2.4;
      // đồi hơi thuôn về phía trước để lối lên thoai thoải
      const dd = Math.hypot(lx, lz > 0 ? lz * 0.8 : lz * 1.05);
      const hill = lerp(base, h0 + n * 0.4, ss(19, 52, dd)) + n * ss(20, 30, dd) * (1 - ss(40, 52, dd));
      return lerp(h0, hill, 1 - ss(48, 64, d));
    };
    s.masks = (lx, lz, d) => {
      const onPath = Math.abs(lx) < 3.5 && lz > 14;
      return {
        wild: 1,
        desert: 0,
        forest: onPath ? 0 : ss(22, 30, d) * 0.6 * (1 - ss(54, 64, d)),
        flat: 1 - ss(19, 22, Math.max(Math.abs(lx) * 1.25, Math.abs(lz))),
        road: roadMask(s.roads, lx, lz),
      };
    };
  },

  plateau(s, avg) {
    const lake = { lx: 0, lz: 4, r: 10 };
    [lake.x, lake.z] = s.W(lake.lx, lake.lz);
    lake.level = avg(lake.x, lake.z, 6) + 0.3;
    s.lake = lake;
    s.base = lake.level + 0.7;
    addMesas(
      s,
      [[-16, -13, 8, 18, 900, { arch: true }], [4, -19, 8.5, 23, 901, { main: true }], [20, -8, 7, 16, 902], [4, -9.8, 4.5, 10, 903], [-22, 6, 6, 12, 904]],
      s.base,
    );
    s.river = traceRiver(s, 0, lake.lz + lake.r + 2, 0, 16, lake.level - 0.3);
    s.clearings = [{ lx: 0, lz: 4, r: 14 }];
    shapeValley(s, lake);
  },

  tree(s, avg) {
    const lake = { lx: 9, lz: 24, r: 7 };
    [lake.x, lake.z] = s.W(lake.lx, lake.lz);
    lake.level = avg(lake.x, lake.z, 6) + 0.3;
    s.lake = lake;
    s.base = Math.max(lake.level + 0.8, avg(s.x, s.z, 10) - 1);
    addMesas(s, [[-4, -8, 11, 21, 950, { main: true }], [18, -14, 7, 13, 951], [-24, 4, 6.5, 11, 952]], s.base);
    s.river = traceRiver(s, lake.lx, lake.lz + lake.r + 2, 0.2, 18, lake.level - 0.3);
    s.clearings = [{ lx: 0, lz: 10, r: 12 }];
    shapeValley(s, lake, { meadow: 46 });
  },
};

// thung lũng có hồ giữa các núi bàn, sườn sau dâng thành khối núi, suối chảy ra phía trước
function shapeValley(s, lake, { meadow = 34 } = {}) {
  const base = s.base;
  const lr = (X, Z) => lake.r * (0.92 + fbm(X * 0.15, Z * 0.15) * 0.25);
  s.shape = (lx, lz, h0, d, X, Z) => {
    const n = (fbm(X * 0.05, Z * 0.05) - 0.5) * 3;
    const ld = Math.hypot(lx - lake.lx, lz - lake.lz);
    // đồng cỏ thoai thoải quanh hồ
    let h = lerp(h0, base + Math.max(0, ld - lake.r - 4) * 0.07 + n * 0.5 * ss(lake.r + 4, lake.r + 14, ld), 1 - ss(meadow * 0.8, meadow * 1.5, d));
    // khối núi phía sau nối các núi bàn
    const ridge = base + (8 + n * 2) * ss(-4, -26, lz) * (1 - ss(28, 46, Math.abs(lx)));
    h = Math.max(h, lerp(h0, ridge, 1 - ss(s.R * 0.7, s.R * 0.95, d)));
    for (const m of s.mesas) h = Math.max(h, mesaField(s, m, X, Z, base));
    // lòng hồ: mặt hồ cắt sườn bờ thành đường bờ tự nhiên
    const r = lr(X, Z);
    h = lerp(h, lake.level - 1.6, 1 - ss(r - 2, r + 2.5, ld));
    // lòng suối
    if (s.river.length > 1) {
      const [rd, at] = polyDist(s.river, lx, lz);
      const p = s.river[Math.min(s.river.length - 1, Math.round(at))];
      const bed = p.y - 0.35;
      // thung lũng chữ V hai bên suối theo đất gốc, không cắt rãnh sâu hoắm
      h = lerp(h, Math.min(h, h0 + (rd - 3) * 0.35), (1 - ss(5, 22, rd)) * ss(lake.r + 3, lake.r + 10, ld));
      h = lerp(h, Math.min(h, bed), 1 - ss(1.6, 5.5, rd));
    }
    return h;
  };
  s.masks = (lx, lz, d, X, Z) => {
    const ld = Math.hypot(lx - lake.lx, lz - lake.lz);
    const onMesa = s.mesas.some((m) => Math.hypot(X - m.x, Z - m.z) < m.R(Math.atan2(Z - m.z, X - m.x)) * 0.95);
    let river = null;
    if (s.river.length > 1) {
      const [rd] = polyDist(s.river, lx, lz);
      if (rd < 3.2) river = 0.75 * (1 - ss(0.8, 3.2, rd));
    }
    return {
      wild: 1,
      desert: 0,
      cold: 0,
      forest: onMesa ? 0 : ss(meadow * 0.75, meadow * 1.2, ld) * 0.85,
      flat: onMesa || ld < lake.r + 1 ? 1 : 0,
      river,
    };
  };
}
