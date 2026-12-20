"""Sinh dữ liệu thế giới từ bản đồ: độ cao (có xói mòn thủy lực), sông hồ, sinh thái, đường, vùng.

Chạy: python3 tools/generate.py
Đầu ra:
  public/data/height.bin  Uint16 W*H  (mét: h = v/65535*(HMAX-HMIN)+HMIN)
  public/data/biome.png   R=rừng G=sa mạc B=đất đỏ
  public/data/water.png   R=độ lạnh G=đường B=sông/hồ
  public/data/region.png  R=mã vùng*16 G=nền thành phố
  public/data/world.json
"""
import heapq
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

import mapdata as original
try:
    import mapdata_west as north
except ModuleNotFoundError as exc:
    if exc.name != "mapdata_west":
        raise
    import mapdata_west_stub as north

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "public", "data")
MIN_X, MIN_Y = -540, -1120
SRC_W, SRC_H = 2248, 2206
X0, Y0 = -500, -1085
OLD_W, OLD_H, OLD_PAD = 2784, 1536, 260
W, H = round(SRC_W * OLD_W / 1968), round(SRC_H * OLD_H / 1086)
HMIN, HMAX = -1500.0, 9000.0
REGION_STEP = 16


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def spline(pts, step=1.5):
    p = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = map(np.array, (p[i - 1], p[i], p[i + 1], p[i + 2]))
        n = max(2, int(np.linalg.norm(p2 - p1) / step))
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t**3))
    out.append(np.array(pts[-1], float))
    return out


def meander(pts, amp, seed):
    r2 = np.random.default_rng(seed)
    s = spline(pts)
    n = len(s)
    off = nd.gaussian_filter1d(r2.standard_normal(n), 2.5) * amp
    out = []
    for i, p in enumerate(s):
        t = s[min(i + 1, n - 1)] - s[max(i - 1, 0)]
        nrm = np.array([-t[1], t[0]]) / (np.linalg.norm(t) + 1e-6)
        k = min(1.0, i / 6, (n - 1 - i) / 6)
        out.append(p + nrm * off[i] * k)
    return out


def bends(pts, seed, big=7.0, small=1.6):
    # Uốn khúc hai tầng cho sông số hoá bằng ít điểm: khúc lớn (bước sóng ~60–90 px) + gợn nhỏ; chuẩn hoá biên độ theo độ lệch chuẩn
    r2 = np.random.default_rng(seed)
    s = spline(pts)
    n = len(s)
    def wave(sigma):
        w = nd.gaussian_filter1d(r2.standard_normal(n), sigma)
        return w / (w.std() + 1e-6)
    off = wave(14) * big + wave(3) * small
    out = []
    for i, p in enumerate(s):
        t = s[min(i + 1, n - 1)] - s[max(i - 1, 0)]
        nrm = np.array([-t[1], t[0]]) / (np.linalg.norm(t) + 1e-6)
        k = min(1.0, i / 12, (n - 1 - i) / 12)  # hai đầu (nguồn, cửa sông, hợp lưu) giữ đúng chỗ
        out.append(p + nrm * off[i] * k)
    return out


def u8(a):
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


def draw_roads(cities, chains, land, sx, sy, source_x, source_y):
    height, width = land.shape
    roads = Image.new("L", (width * 2, height * 2), 0)
    dd = ImageDraw.Draw(roads)
    pos = {c[0]: (c[1], c[2]) for c in cities}
    road_lines = []
    for ri, chain in enumerate(chains):
        for a, bb in zip(chain, chain[1:]):
            p, q = np.array(pos[a], float), np.array(pos[bb], float)
            mid = (p + q) / 2
            nrm = np.array([-(q - p)[1], (q - p)[0]]) * 0.08
            s = meander([tuple(p), tuple((p + mid) / 2 + nrm), tuple(mid - nrm * 0.3), tuple((mid + q) / 2 - nrm), tuple(q)], 2.0, 900 + ri)
            road_lines.append([[round(float(v[0]) + source_x, 2), round(float(v[1]) + source_y, 2)] for v in s])
            dd.line([(v[0] * sx * 2, v[1] * sy * 2) for v in s], fill=255, width=3, joint="curve")
    roads = np.asarray(roads.resize((width, height), Image.LANCZOS)).astype(np.float32) / 255
    roads = np.clip(roads * 1.5, 0, 1) * land

    return roads, road_lines


def original_terrain():
    """Giữ lưới, seed và miền xói mòn gốc trước khi ghép hai tấm bản đồ."""
    # Khung ảnh gốc 1448x1086; thế giới nới thêm PAD px mỗi bên trái phải để có đất mới (đảo Đông Hoa, quần đảo tây).
    # Dữ liệu trong mapdata.py và world.json giữ toạ độ theo ảnh gốc, chỉ khi vẽ lưới mới cộng PAD.
    SW0, SH0 = 1448, 1086
    PAD = OLD_PAD
    SW, SH = SW0 + 2 * PAD, SH0
    W, H = OLD_W, OLD_H
    SX, SY = W / SW, H / SH

    def _shift_pts(pts):
        return [(x + PAD, y) for x, y in pts]

    REGIONS = [dict(r, poly=_shift_pts(r["poly"])) for r in original.REGIONS]
    CITIES = [(n, x + PAD, y, k, g) for n, x, y, k, g in original.CITIES]
    RANGES = [(_shift_pts(p), w, h, k) for p, w, h, k in original.RANGES]
    RIVERS = [(_shift_pts(p), w) for p, w in original.RIVERS]
    LAKES = [(x + PAD, y, rx, ry) for x, y, rx, ry in original.LAKES]
    DECOR_RECTS = [(a + PAD, b, c + PAD, d) for a, b, c, d in original.DECOR_RECTS]
    CLOUDS = [(x + PAD, y, rx, ry) for x, y, rx, ry in original.CLOUDS]
    LABEL_RECTS = [(a + PAD, b, c + PAD, d) for a, b, c, d in original.LABEL_RECTS]
    FORCE_LAND = [_shift_pts(p) for p in original.FORCE_LAND]
    EXTRA_LAND = [_shift_pts(p) for p in original.EXTRA_LAND]

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


    def value_noise(freq, seed):
        r = np.random.default_rng(seed)
        gw, gh = int(freq) + 3, int(freq * H / W) + 3
        g = r.random((gh, gw)).astype(np.float32)
        cy = yy * (freq / W)
        cx = xx * (freq / W)
        return nd.map_coordinates(g, [cy, cx], order=3, mode="reflect").astype(np.float32)


    def fbm(freq, octaves, seed, gain=0.5):
        s = np.zeros((H, W), np.float32)
        a, t = 1.0, 0.0
        for i in range(octaves):
            s += a * value_noise(freq * 2**i, seed + i * 31)
            t += a
            a *= gain
        return s / t


    def ridged(freq, octaves, seed):
        s = np.zeros((H, W), np.float32)
        a, t = 1.0, 0.0
        prev = 1.0
        for i in range(octaves):
            n = 1.0 - np.abs(value_noise(freq * 2**i, seed + i * 17) * 2 - 1)
            n = n * n
            s += a * n * prev
            prev = np.clip(n * 1.6, 0, 1)
            t += a
            a *= 0.55
        return s / t


    # ---------------------------------------------------------------- ảnh gốc
    img = Image.open(os.path.join(ROOT, "public", "map.webp")).convert("RGB")
    rgb0 = np.asarray(img).astype(np.float32)
    # hai dải biển hai bên ảnh gốc (màu biển lấy ở mép ảnh)
    sea_rgb = np.median(rgb0[300:800, SW0 - 60 : SW0 - 30].reshape(-1, 3), 0)
    rgb = np.empty((SH, SW, 3), np.float32)
    rgb[:] = sea_rgb
    rgb[:, PAD : PAD + SW0] = rgb0
    outside = np.ones((SH, SW), bool)
    outside[:, PAD : PAD + SW0] = False
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]

    water = (b > r + 18) & (b > g - 8)
    water = nd.median_filter(water.astype(np.uint8), 3).astype(bool)

    deco = Image.new("L", (SW, SH), 0)
    d = ImageDraw.Draw(deco)
    for rc in DECOR_RECTS:
        d.rectangle(rc, fill=255)
    for cx, cy, rx, ry in CLOUDS:
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    d.rectangle((PAD, 0, PAD + SW0, 16), fill=255)
    d.rectangle((PAD, SH - 20, PAD + SW0, SH), fill=255)
    d.rectangle((PAD, 0, PAD + 20, SH), fill=255)
    d.rectangle((PAD + SW0 - 20, 0, PAD + SW0, SH), fill=255)
    deco = np.asarray(deco) > 0
    land = ~water & ~deco

    # Chữ & ký hiệu: lỗ nước nhỏ giữa đất liền thuộc đất, đảo vụn 1-2 px bỏ đi
    lab, n = nd.label(land)
    sizes = nd.sum_labels(np.ones_like(lab), lab, np.arange(n + 1))
    land = (sizes > 14)[lab] & land
    lab, n = nd.label(~land)
    sizes = nd.sum_labels(np.ones_like(lab), lab, np.arange(n + 1))
    land |= (sizes < 40)[lab] & ~land
    # Sông vẽ trên bản đồ được dựng lại từ RIVERS, nên khép các khe hẹp trong đất liền
    core = Image.new("L", (SW, SH), 0)
    dc = ImageDraw.Draw(core)
    for reg in REGIONS:
        if reg["id"] != 6:
            dc.polygon(reg["poly"], fill=255)
    core = nd.binary_erosion(np.asarray(core) > 0, iterations=22)
    # chỉ khép ở nơi xung quanh chủ yếu là đất, giữ nguyên vịnh và quần đảo
    land |= core & (nd.uniform_filter(water.astype(np.float32), 17) < 0.3)
    fl = Image.new("L", (SW, SH), 0)
    df = ImageDraw.Draw(fl)
    for poly in FORCE_LAND:
        df.polygon(poly, fill=255)
    land |= np.asarray(fl) > 0
    # đất mở rộng: bờ khúc khuỷu nhờ cộng nhiễu vào khoảng cách tới mép đa giác, có thêm đảo nhỏ rải quanh
    ex = Image.new("L", (SW, SH), 0)
    de = ImageDraw.Draw(ex)
    for poly in EXTRA_LAND:
        de.polygon(poly, fill=255)
    ex = np.asarray(ex) > 0
    sd = nd.distance_transform_edt(ex) - nd.distance_transform_edt(~ex)
    _gy, _gx = np.mgrid[0:SH, 0:SW].astype(np.float32)


    def _noise(scale, seed):
        g = np.random.default_rng(seed).random((int(SH / scale) + 4, int(SW / scale) + 4)).astype(np.float32)
        return nd.map_coordinates(g, [_gy / scale, _gx / scale], order=3)


    coast_n = (_noise(40, 501) - 0.5) * 34 + (_noise(14, 502) - 0.5) * 14 + (_noise(5, 503) - 0.5) * 5
    extra = (sd + coast_n > 0) | ((sd > -45) & (sd < -6) & (_noise(9, 504) > 0.83))
    land |= extra & outside


    def upscale(a, order=1):
        return nd.zoom(a.astype(np.float32), (H / SH, W / SW), order=order)


    # Bờ biển tự nhiên hơn nhờ làm méo miền tọa độ
    warp_x = (fbm(60, 4, 11) - 0.5) * 14
    warp_y = (fbm(60, 4, 12) - 0.5) * 14
    landf = upscale(land)
    landf = nd.map_coordinates(landf, [np.clip(yy + warp_y, 0, H - 1), np.clip(xx + warp_x, 0, W - 1)], order=1)
    land_hi = landf > 0.5
    coast_in = nd.distance_transform_edt(land_hi).astype(np.float32)
    coast_out = nd.distance_transform_edt(~land_hi).astype(np.float32)
    print("land fraction", land_hi.mean())


    # ---------------------------------------------------------------- vùng
    def raster_regions():
        m = Image.new("L", (W, H), 0)
        dd = ImageDraw.Draw(m)
        for reg in REGIONS:
            dd.polygon([(x * SX, y * SY) for x, y in reg["poly"]], fill=reg["id"])
        a = np.asarray(m)
        a = nd.map_coordinates(a, [np.clip(yy + warp_y * 0.8, 0, H - 1), np.clip(xx + warp_x * 0.8, 0, W - 1)], order=0)
        # đảo nằm ngoài đa giác lấy theo vùng gần nhất
        idx = nd.distance_transform_edt(a == 0, return_distances=False, return_indices=True)
        return a[idx[0], idx[1]]


    region = raster_regions()


    def region_weight(i, sigma=14):
        return nd.gaussian_filter((region == i).astype(np.float32), sigma)


    w_sand = region_weight(3, 9)
    w_red = region_weight(4, 10)
    w_red *= 1 - upscale(outside)  # đảo ngoài khung gốc không mang đất đỏ của Hòa Dương
    w_north = region_weight(1, 28)


    # ---------------------------------------------------------------- núi
    def seg_dist(pts):
        """khoảng cách (px bản đồ) tới đường gấp khúc và tham số dọc đường 0..1"""
        px = (xx + warp_x * 1.8) / SX
        py = (yy + warp_y * 1.8) / SY
        best = np.full((H, W), 1e9, np.float32)
        along = np.zeros((H, W), np.float32)
        lens = [np.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1)]
        tot, acc = sum(lens), 0.0
        for i in range(len(pts) - 1):
            ax, ay = pts[i]
            bx, by = pts[i + 1]
            vx, vy = bx - ax, by - ay
            t = np.clip(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy + 1e-6), 0, 1)
            dist = np.hypot(px - ax - t * vx, py - ay - t * vy).astype(np.float32)
            m = dist < best
            best = np.where(m, dist, best)
            along = np.where(m, (acc + t * lens[i]) / tot, along)
            acc += lens[i]
        return best, along


    ridge_a = ridged(55, 6, 101)
    ridge_b = ridged(130, 4, 202)
    peaks = fbm(48, 3, 303)
    mount = np.zeros((H, W), np.float32)
    rocky = np.zeros((H, W), np.float32)
    snowy = np.zeros((H, W), np.float32)
    for pts, width, height, kind in RANGES:
        dist, along = seg_dist(pts)
        env = np.exp(-((dist / (width * 0.72)) ** 2))
        ends = 0.55 + 0.45 * np.sin(np.pi * np.clip(along * 0.86 + 0.07, 0, 1))
        shape = 0.10 + 0.66 * ridge_a + 0.24 * ridge_b
        var = 0.45 + 1.1 * peaks
        top = {"snow": 7600, "rock": 6400, "desert": 4600, "red": 4000, "hill": 3200}[kind]
        m = env * ends * shape * var * height * top * 1.28
        mount = np.maximum(mount, m)
        core_w = np.exp(-((dist / width) ** 2))
        rocky = np.maximum(rocky, core_w * (0.4 if kind == "hill" else 1.0))
        if kind == "snow":
            snowy = np.maximum(snowy, core_w)

    # ---------------------------------------------------------------- nền đất
    base = 40 + 520 * smooth(0, 90, coast_in) * (0.35 + fbm(14, 4, 5))
    hills = (ridged(40, 5, 55) - 0.25) * 520 * smooth(0.35, 0.75, fbm(10, 3, 56)) + (fbm(90, 4, 57) - 0.5) * 260
    # đồng bằng Trung Hòa bằng phẳng
    flat = region_weight(5, 18)
    hills *= 1 - 0.75 * flat
    base = base * (1 - 0.55 * flat) + 130 * 0.55 * flat
    # cao nguyên đỏ dạng bậc (mesa)
    mesa_n = fbm(34, 5, 77)
    mesa = smooth(0.52, 0.56, mesa_n) * 620 + smooth(0.62, 0.65, mesa_n) * 520
    hills += mesa * w_red * smooth(2, 20, coast_in)
    # cồn cát Kim Sa: sống cồn bất đối xứng theo hướng gió
    phase = (xx * 0.55 + yy * 0.83) / 17.0 + (fbm(20, 3, 88) - 0.5) * 9 + (fbm(75, 2, 87) - 0.5) * 2.4
    saw = np.mod(phase, 1.0)
    dune = np.where(saw < 0.75, saw / 0.75, (1 - saw) / 0.25) ** 1.6
    dune_mask = w_sand * smooth(0.36, 0.6, fbm(17, 3, 89)) * (1 - smooth(0.05, 0.5, rocky))
    hills = hills * (1 - 0.7 * dune_mask) + dune * dune_mask * 620

    h = base + np.maximum(hills, -60) + mount
    # đảo: núi đá nhô khỏi biển
    island = smooth(60, 8, coast_in) * smooth(0.45, 0.7, fbm(70, 4, 90)) * (1 - w_sand)
    h += island * ridged(80, 4, 91) * 900 * smooth(0, 10, coast_in)
    h *= smooth(-0.5, 7, coast_in) * 0.96 + 0.04
    h = np.where(land_hi, np.maximum(h, 12), 0)

    # ---------------------------------------------------------------- xói mòn (stream power trên lưới nửa độ phân giải)
    EW, EH = W // 2, H // 2
    e_land = land_hi[::2, ::2]
    z = h[::2, ::2].astype(np.float64)
    NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


    def flow(z, e_land):
        """priority-flood: trả về thứ tự từ cửa sông lên và ô hạ lưu của mỗi ô"""
        zf = z.ravel().tolist()
        lf = e_land.ravel().tolist()
        N = EW * EH
        recv = [-1] * N
        seen = bytearray(N)
        pq = []
        for i in range(N):
            if not lf[i]:
                seen[i] = 1
        for i in np.flatnonzero(nd.binary_dilation(~e_land) & e_land).tolist():
            seen[i] = 1
            heapq.heappush(pq, (zf[i], i))
        order = []
        offs = [(dy * EW + dx, dx) for dy, dx in NB]
        while pq:
            v, i = heapq.heappop(pq)
            order.append(i)
            x = i % EW
            for o, dx in offs:
                j = i + o
                if j < 0 or j >= N or seen[j] or not (0 <= x + dx < EW):
                    continue
                seen[j] = 1
                recv[j] = i
                heapq.heappush(pq, (max(zf[j], v + 0.01), j))
        return np.array(order), np.array(recv)


    for it in range(3):
        order, recv = flow(z, e_land)
        acc = np.ones(EW * EH)
        al, rl = acc.tolist(), recv.tolist()
        for i in order[::-1].tolist():
            j = rl[i]
            if j >= 0:
                al[j] += al[i]
        acc = np.array(al)
        A = acc.reshape(EH, EW)
        cut = np.clip(np.power(A, 0.42) * 22, 0, 520).astype(np.float32)
        cut = nd.gaussian_filter(np.where(e_land, cut, 0), 0.9)
        strength = smooth(150, 1800, z)
        z = np.where(e_land, np.maximum(z - cut * strength * 0.62, 10), z)
        # trượt lở nhẹ làm mềm sườn quá dốc
        z = np.where(e_land, z * 0.8 + nd.gaussian_filter(z, 1.0) * 0.2, z)
        print("erosion", it + 1)

    delta = z - h[::2, ::2]
    delta = nd.zoom(delta.astype(np.float32), 2, order=1)
    h = np.where(land_hi, np.maximum(h + delta, 10), 0).astype(np.float32)


    # ---------------------------------------------------------------- sông & hồ
    river = Image.new("L", (W * 2, H * 2), 0)
    dr = ImageDraw.Draw(river)
    for ri, (pts, wmax) in enumerate(RIVERS):
        s = meander(pts, 3.4, 400 + ri)
        n = len(s)
        for i in range(n - 1):
            wd = (0.45 + 0.55 * i / n) * wmax * SX * 2 * 0.95
            a = (s[i][0] * SX * 2, s[i][1] * SY * 2)
            c = (s[i + 1][0] * SX * 2, s[i + 1][1] * SY * 2)
            dr.line([a, c], fill=255, width=max(2, int(round(wd))))
            dr.ellipse((c[0] - wd / 2, c[1] - wd / 2, c[0] + wd / 2, c[1] + wd / 2), fill=255)
    for lx, ly, rx, ry in LAKES:
        ang = np.linspace(0, 2 * np.pi, 48, endpoint=False)
        k = 1 + nd.gaussian_filter1d(np.random.default_rng(int(lx)).standard_normal(48), 1.5, mode="wrap") * 0.5
        dr.polygon([((lx + np.cos(a) * rx * q) * SX * 2, (ly + np.sin(a) * ry * q) * SY * 2) for a, q in zip(ang, k)], fill=255)
    river = np.asarray(river.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255

    # khắc thung lũng: hạ nền quanh sông xuống mực nước trơn
    rmask = river > 0.35
    dist_r, idx = nd.distance_transform_edt(~rmask, return_indices=True)
    dist_r = dist_r.astype(np.float32)
    level = nd.minimum_filter(h, 9)
    level = nd.gaussian_filter(level, 5) * 0.8
    level_near = np.maximum(level[idx[0], idx[1]], 6)
    valley_w = 6 + 16 * smooth(300, 3000, nd.gaussian_filter(h, 8))
    k = smooth(0, 1, dist_r / valley_w)
    h = np.where(land_hi, np.where(h > level_near, level_near + (h - level_near) * k**1.4, h), h)
    bed = np.maximum(level_near - 60, 4)
    h = np.where(rmask & land_hi, bed, h)
    # làm mượt hai bờ để không bị răng cưa
    soft = nd.gaussian_filter(h, 1.6)
    bank = smooth(9, 2, dist_r) * land_hi
    h = h * (1 - bank) + np.maximum(soft, 6) * bank
    h = np.where(rmask & land_hi, np.minimum(h, nd.gaussian_filter(h, 3)), h)

    # ---------------------------------------------------------------- thành phố: san phẳng nền
    flatmask = np.zeros((H, W), np.float32)
    for name, cx, cy, kind, reg in CITIES:
        inner, outer = (7.5, 12.5) if kind == "capital" else (6.5, 10.5)
        flatmask = np.maximum(flatmask, smooth(outer * SX, inner * SX, np.hypot(xx - cx * SX, yy - cy * SY)).astype(np.float32))
        rad = (17 if kind == "capital" else 13) * SX
        dist = np.hypot(xx - cx * SX, yy - cy * SY)
        near = (dist < rad) & land_hi & ~rmask
        if not near.any():
            continue
        target = max(float(np.percentile(h[near], 30)), 25.0)
        w = smooth(rad * 1.7, rad * 0.75, dist) * (land_hi & ~rmask)
        h = h * (1 - w) + target * w

    # ---------------------------------------------------------------- đáy biển
    shelf = -25 - 190 * smooth(0, 22, coast_out) - 1000 * smooth(18, 130, coast_out) - 200 * fbm(22, 4, 600)
    # sát mép bản đồ hạ dần xuống đại dương sâu để không lộ đường viền vuông
    edge = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy))
    shelf = -1450 + (shelf + 1450) * smooth(2, 70, edge)
    h = np.where(land_hi, h, shelf).astype(np.float32)
    h = np.clip(h, HMIN, HMAX)

    # ---------------------------------------------------------------- đường bộ
    roads, road_lines = draw_roads(CITIES, original.ROADS, land_hi, SX, SY, -PAD, 0)

    # ---------------------------------------------------------------- sinh thái
    green = ((g > r * 0.98) & (g > b * 1.08) & (g < 128)).astype(np.float32)
    _wild = _noise(30, 808) * 0.65 + _noise(9, 809) * 0.35
    green = np.where(outside, nd.gaussian_filter(smooth(0.46, 0.56, _wild), 1.2), green)
    green[~land] = 0
    # bỏ các ô chữ: nội suy rừng từ xung quanh thay vì lấy hình dạng chữ
    valid = np.ones((SH, SW), np.float32)
    for x0, y0, x1, y1 in LABEL_RECTS:
        valid[y0:y1, x0:x1] = 0
    for _, cx, cy, _, _ in CITIES:
        if PAD <= cx < PAD + SW0:
            valid[cy - 12 : cy + 12, cx - 10 : cx + 95] = 0
    fill = nd.gaussian_filter(green * valid, 14) / (nd.gaussian_filter(valid, 14) + 1e-4)
    green = np.where(valid > 0, green, fill)
    green = nd.gaussian_filter(green, 2.2)
    forest = upscale(green)
    forest = nd.map_coordinates(forest, [np.clip(yy + warp_y, 0, H - 1), np.clip(xx + warp_x, 0, W - 1)], order=1)
    forest = smooth(0.16, 0.62, forest + (fbm(150, 3, 700) - 0.5) * 0.45)
    forest *= (1 - 0.92 * w_sand) * land_hi * (1 - smooth(3600, 4800, h))
    forest *= 1 - smooth(0.2, 0.5, river)

    cold = np.clip(w_north * 1.15 + 0.55 * nd.gaussian_filter(snowy, 12), 0, 1) * (1 - w_sand)
    desert = np.clip(w_sand * smooth(1, 14, coast_in), 0, 1)

    biome = np.dstack([u8(forest), u8(desert), u8(w_red)])
    hydro = np.dstack([u8(cold), u8(roads), u8(river * land_hi)])
    borders = np.dstack([region * REGION_STEP, u8(flatmask), np.zeros_like(region)])
    return h, biome, hydro, borders, road_lines


def painted_north():
    """Khôi phục màu nền dưới ký hiệu và khói trước khi phân loại đất, đá và tuyết."""
    image = Image.open(os.path.join(ROOT, "public", "map-north.webp")).convert("RGB")
    if image.size != (2000, 1125):
        raise ValueError(f"Sai kích thước ảnh BẮC: {image.size}")
    rgb = np.asarray(image).astype(np.float32)
    smoke = Image.new("L", image.size)
    pen = ImageDraw.Draw(smoke)
    for x, y, rx, ry in [(1935, 1080, 65, 45), (1655, 310, 45, 35), *north.CLOUDS]:
        pen.ellipse((x-rx, y-ry, x+rx, y+ry), fill=1)
    cloud = np.asarray(smoke).astype(bool)
    # Khói xám ít bão hòa. Giữ các pixel biển xanh và đá còn thấy xuyên qua.
    cloud &= (rgb.max(2) - rgb.min(2) < 36) & (rgb.mean(2) > 46)
    nearest = nd.distance_transform_edt(cloud, return_distances=False, return_indices=True)
    rgb[cloud] = nd.gaussian_filter(rgb[tuple(nearest)], (2, 2, 0))[cloud]
    for x, y, x1, y1 in [(1755, 170, 1815, 230), *north.DECOR_RECTS]:
        # Lấy cùng một mảng nước gần đó, giữ nét sóng trong atlas.
        rect = rgb[y:y1+1, x:x1+1]
        rect[:] = rgb[y:y+rect.shape[0], x-rect.shape[1]:x].copy()
    return rgb


def north_terrain():
    rgb = painted_north()
    r, g, b = rgb.transpose(2, 0, 1)
    ny, nx = r.shape
    size = (nx, ny)
    y, x = np.ogrid[:ny, :nx]
    water = (b > r + 18) & (b > g - 8)
    land = nd.median_filter((~water).astype('B'), 3) > 0
    # Tuyết xanh và bóng sườn ở giữa những mặt đá trắng vẫn là đất.
    bright = smooth(125, 190, rgb.min(2)) * (1 - smooth(38, 85, rgb.max(2) - rgb.min(2)))
    snow_field = nd.gaussian_filter(bright, 11)
    land |= (snow_field > 0.11) & (r > 42)
    land = nd.binary_closing(land, iterations=2)
    holes, _ = nd.label(~land)
    land |= np.bincount(holes.ravel())[holes] < 55
    ice = Image.new("L", size)
    pen = ImageDraw.Draw(ice)
    pen.ellipse((700, 875, 850, 935), fill=1)
    ice = np.asarray(ice) > 0
    force = Image.new("L", size)
    pen = ImageDraw.Draw(force)
    for points in north.FORCE_LAND:
        pen.polygon(points, fill=1)
    land |= ice | (np.asarray(force) > 0)
    for x0, y0, x1, y1 in [(1755, 170, 1815, 230), *north.DECOR_RECTS]:
        land[y0:y1+1, x0:x1+1] = False

    lum = r * 0.299 + g * 0.587 + b * 0.114
    local = nd.gaussian_filter(lum, 8)
    contrast = nd.gaussian_filter(abs(lum - local), 4)
    ridge = smooth(5, 23, contrast)
    snow = smooth(0.014, 0.22, snow_field)
    neutral = 1 - smooth(12, 50, rgb.max(2) - rgb.min(2))
    ash = nd.gaussian_filter(neutral * (1-smooth(80, 142, lum)), 7)
    orange = smooth(8, 55, r-g) * smooth(10, 64, r-b)
    red = nd.gaussian_filter(orange, 5)
    desert = smooth(0.04, 0.65, red)
    relief = (0.48 + 0.52 * ridge) * (0.85 + 0.30 * np.tanh((lum-local)/32))
    height = 120 + 480 * smooth(2, 85, nd.distance_transform_edt(land))
    height += relief * (5100*snow + 3200*ash + 3000*red*ridge + 900*ridge)
    cold = np.maximum(snow, ice)
    forest = nd.gaussian_filter(((g > r*1.04) & (g > b*1.12) & (g < 130)).astype('f'), 3)
    forest *= (1-snow) * (1-desert)
    for pts, width, amplitude, kind in north.RANGES:
        line = Image.new("L", size)
        ImageDraw.Draw(line).line(pts, fill=1)
        dist = nd.distance_transform_edt(np.asarray(line) == 0)
        band = np.exp(-(dist/width)**2)
        height += band * amplitude * relief * {"snow": 7200, "rock": 5200, "desert": 3800, "red": 3800, "hill": 2400}[kind]
        if kind == "snow":
            cold = np.maximum(cold, band)
    for cx, cy, radius, peak in [(1840, 985, 63, 5400), (1720, 290, 21, 2700)]:
        dist = np.hypot(x-cx, y-cy) / radius
        cone = np.exp(-((dist-0.24)/0.54)**2) * (1 - 0.72*np.exp(-(dist/0.14)**2))
        land |= dist < 0.64
        height = height*(1-smooth(1.15, 0.55, dist)) + peak*cone
    shore = nd.distance_transform_edt(land)
    height *= 0.07 + 0.93*smooth(0, 5, shore)
    depth = -32 - 1418*smooth(0, 92, nd.distance_transform_edt(~land))

    # Sông và hồ nội địa có lòng riêng phía trên mực nước biển.
    # Vẽ sông như sông cũ: uốn khúc (meander), vẽ ở độ phân giải gấp SS lần với đầu tròn rồi thu về bằng LANCZOS
    # → mép mềm, không răng cưa khi phóng lên lưới thế giới (nét 1 px cứng trước đây nhìn từ cao bị khúc hình thoi).
    SS = 4
    river_hi = Image.new("L", (size[0]*SS, size[1]*SS))
    pen = ImageDraw.Draw(river_hi)
    for ri, (points, width) in enumerate(north.RIVERS):
        curve = bends(points, 900 + ri)
        n = len(curve)
        for i in range(n - 1):
            wd = (0.45 + 0.55*i/n) * width * SS * 1.35  # 1.35 ≈ SX·0,95 của sông cũ (lưới / px ảnh)
            a = (curve[i][0]*SS, curve[i][1]*SS)
            c = (curve[i+1][0]*SS, curve[i+1][1]*SS)
            pen.line([a, c], fill=255, width=max(2, int(round(wd))))
            pen.ellipse((c[0]-wd/2, c[1]-wd/2, c[0]+wd/2, c[1]+wd/2), fill=255)
    river_soft = np.asarray(river_hi.resize(size, Image.LANCZOS)).astype(np.float32) / 255
    # Hồ nội địa có nước ngọt; không bắc cầu qua vịnh biển bằng đường số hóa.
    lakes = Image.new("L", size)
    pen = ImageDraw.Draw(lakes)
    for cx, cy, rx, ry in north.LAKES:
        pen.ellipse((cx-rx, cy-ry, cx+rx, cy+ry), fill=1)
    lake = np.asarray(lakes) > 0
    land |= lake
    river = (river_soft > 0.35) | lake
    frozen = ice | ((np.asarray(force) > 0) & (x >= 700) & (x <= 850) & (y >= 875) & (y <= 935))
    cold = np.maximum(cold, frozen)
    height = np.where(frozen, 860 + nd.gaussian_filter(lum, 6), height)
    river &= land & ~frozen
    bed = nd.gaussian_filter(nd.minimum_filter(height, 9), 3) * 0.7
    height += (np.minimum(height, bed) - height) * nd.gaussian_filter(river.astype('f'), 1)
    flat = np.zeros_like(lum)
    for _, cx, cy, kind, _ in north.CITIES:
        radius = 16 if kind == "capital" else 12
        box = np.s_[max(0,cy-radius):cy+radius+1, max(0,cx-radius):cx+radius+1]
        dist = np.hypot(x[:, box[1]]-cx, y[box[0], :]-cy)
        weight = smooth(radius, radius*0.45, dist) * land[box] * ~river[box]
        core = weight > 0.5
        if core.any():
            height[box] += weight * (np.median(height[box][core]) - height[box])
            flat[box] = np.maximum(flat[box], weight)

    regions = Image.new("L", size)
    pen = ImageDraw.Draw(regions)
    for reg in north.REGIONS:
        pen.polygon(reg["poly"], fill=reg["id"])
    region = np.asarray(regions)
    nearest = nd.distance_transform_edt(region == 0, return_distances=False, return_indices=True)
    ids = region[tuple(nearest)]
    roads, paths = draw_roads(north.CITIES, north.ROADS, land, 1, 1, X0, Y0)
    z = np.where(land, np.maximum(height, 12), depth).astype('f')
    biome = np.dstack([u8(forest*land), u8(desert*land), u8(red*land)])
    river_mask = np.maximum(np.clip(river_soft, 0, 1) * land * ~frozen, river)  # mép mềm cho shader nước
    hydro = np.dstack([u8(cold*land), u8(roads), u8(river_mask)])
    borders = np.dstack([ids*REGION_STEP, u8(flat), np.zeros_like(ids)])
    return z, biome, hydro, borders, paths


def grid_corner(px, py):
    return round((px-MIN_X)*W/SRC_W), round((py-MIN_Y)*H/SRC_H)


BRIDGE = [(400,-45), (480,0), (520,40), (560,45), (520,110)]


def snow_bridge(height, biome, water, regions):
    # Khoanh một cửa sổ theo pixel ảnh cũ. Hai nhánh ngắn nối vào mặt tuyết ở
    # hai đầu: đỉnh ảnh BẮC (1000,1050) và vai tây của sống núi Bắc Vân.
    left, top = grid_corner(350, -100)
    right, bottom = grid_corner(620, 177)
    box = np.s_[top:bottom, left:right]
    ys, xs = np.ogrid[top:bottom, left:right]
    px, py = MIN_X+(xs+0.5)*SRC_W/W, MIN_Y+(ys+0.5)*SRC_H/H
    def poly_distance(points):
        dist = np.full((bottom-top, right-left), np.inf)
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            dx, dy = bx-ax, by-ay
            t = np.clip(((px-ax)*dx + (py-ay)*dy)/(dx*dx+dy*dy), 0, 1)
            dist = np.minimum(dist, np.hypot(px-ax-t*dx, py-ay-t*dy))
        return dist
    dist = poly_distance(BRIDGE)
    shoulders = np.minimum(poly_distance([(480,0), (500,-35)]),
                           poly_distance([(520,110), (478,124), (450,120)]))
    profile = np.maximum(smooth(34, 0, dist), smooth(16, 0, shoulders))
    # Sống núi nửa rộng 34 px, bảo đảm đất liền trong 30 px quanh trục.
    phase = np.sin(px*0.22 + np.sin(py/8))*0.55 + np.sin(py*0.35+px*0.12)*0.45
    ridge = 0.9*(3900 + 660*phase)*profile
    corridor = smooth(34, 30, dist)
    z = height[box]
    extent = np.maximum(corridor, smooth(16, 12, shoulders))
    base = z*(1-extent) + np.maximum(z, 40)*extent
    height[box] = base + np.maximum(ridge-base, 0)*extent
    mask = u8(np.maximum(profile, 0.7*extent))
    water[box][...,0] = np.maximum(water[box][...,0], mask)
    water[box][...,2] = np.minimum(water[box][...,2], 255-u8(extent))
    biome[box] = np.minimum(biome[box], (255-mask)[...,None])
    ids = regions[box][...,0]
    unassigned = (ids == 0) & (extent > 0)
    np.copyto(ids, np.where(py < 0, 10, 1).astype("B") * REGION_STEP, where=unassigned)


def assemble(old, new):
    z = np.full((H,W), -1450, np.float32)
    biome, hydro, borders = [np.zeros((H,W,3), np.uint8) for _ in range(3)]
    layers = (z, biome, hydro, borders)
    x, y = grid_corner(X0, Y0)
    x1, y1 = grid_corner(X0+2000, Y0+1125)
    for channel, (dest, src) in enumerate(zip(layers, new[:4])):
        method = Image.Resampling.NEAREST if channel == 3 else Image.Resampling.BILINEAR
        dest[y:y1,x:x1] = np.asarray(Image.fromarray(src).resize((x1-x,y1-y), method))
    # Cạnh phải và cạnh dưới trùng với khung cũ; bảo toàn mẫu gốc ở đúng ô.
    x, y = grid_corner(-OLD_PAD, 0)
    old_box = np.s_[y:y+OLD_H, x:x+OLD_W]
    keep_old = (old[0] > 0) | (z[old_box] <= 0)
    for dest, src in zip(layers, old[:4]):
        np.copyto(dest[old_box], src, where=keep_old if src.ndim == 2 else keep_old[...,None])
    seam_join(*layers)
    snow_bridge(*layers)
    return layers


def seam_join(z, biome, hydro, borders):
    # Mép dưới ảnh BẮC là mép trên ảnh gốc cắt ngang dãy núi tuyết → thành đường thẳng.
    # (1) Trong khoảng núi tuyết ngang 北雲 (px 260–760): kéo đất + núi tuyết liền xuống tới bờ 北雲 để hai dãy GIÁP NHAU.
    # (2) Các cột còn lại: vuốt mép cắt thành bờ biển khúc khuỷu thay vì đường thẳng.
    _, yb = grid_corner(X0, Y0 + 1125)
    xa, _ = grid_corner(X0, Y0)
    xb, _ = grid_corner(X0 + 2000, Y0)
    rng_ = np.random.default_rng(36)
    n1 = nd.gaussian_filter1d(rng_.standard_normal(W), 9)
    n1 /= np.abs(n1).max() + 1e-6
    n2 = nd.gaussian_filter1d(rng_.standard_normal(W), 3)
    n2 /= np.abs(n2).max() + 1e-6
    # khép eo biển giữa hai bờ trong cửa sổ núi tuyết bằng phép đóng hình thái học (không theo từng cột → không sọc)
    ra, _ = grid_corner(260, 0)
    rb, _ = grid_corner(760, 0)
    top, bot = yb - 70, min(H, yb + 150)
    win = np.s_[top:bot, ra:rb]
    land = z[win] > 0
    yy_, xx_ = np.mgrid[-22:23, -22:23]
    disk = yy_ ** 2 + xx_ ** 2 <= 22 ** 2
    closed = nd.binary_closing(np.pad(land, 23, mode="edge"), structure=disk)[23:-23, 23:-23]
    fill = closed & ~land
    # bờ mép lấp khúc khuỷu theo nhiễu, không thẳng
    noise2 = nd.gaussian_filter(rng_.standard_normal(fill.shape), 5)
    edge = nd.distance_transform_edt(~fill)
    fill |= (edge < 4) & (noise2 > 0.25) & (nd.distance_transform_edt(~land) < 6)
    fill &= ~land
    if fill.any():
        # độ cao: lan toả từ hai bờ (khuếch tán) + sống núi tuyết ở giữa eo
        zz = np.where(land, z[win], 0).astype(np.float32)
        known = land.astype(np.float32)
        acc, wsum = zz.copy(), known.copy()
        for _ in range(40):
            acc = nd.uniform_filter(acc, 5)
            wsum = nd.uniform_filter(wsum, 5)
        interp = acc / np.maximum(wsum, 1e-4)
        dcore = nd.distance_transform_edt(fill)
        crest = 2400 * smooth(0, 14, dcore) * (0.8 + 0.2 * noise2)
        zw = z[win]
        zw[fill] = np.maximum(interp[fill], 300) + crest[fill]
        hw = hydro[win]
        hw[..., 0][fill] = np.maximum(hw[..., 0][fill], u8(0.6 + 0.4 * smooth(0, 10, dcore[fill])))
        hw[..., 2][fill] = 0
        bw = biome[win]
        bw[fill] = (bw[fill] * 0.3).astype(np.uint8)
        gw = borders[win]
        rows = np.nonzero(fill)[0]
        gw[fill] = np.where((rows + top < yb)[:, None], np.uint8(10 * REGION_STEP), np.uint8(1 * REGION_STEP)) * np.array([1, 0, 0], np.uint8)
    joined = np.zeros(W, bool)
    joined[ra:rb] = True
    # vuốt mép cắt thẳng ở các cột không nối
    for c in range(max(0, xa), min(W, xb)):
        if joined[c] or z[yb - 1, c] <= 0:
            continue
        depth = int(10 + 16 * (0.5 + 0.5 * n1[c]) + 5 * n2[c])
        rows = np.arange(yb - depth, yb)
        f = smooth(0, depth, (yb - 1 - rows).astype(np.float32))
        z[rows, c] = z[rows, c] * f - 90 * (1 - f)
        hydro[rows, c, 2] = 0


def main():
    old = original_terrain()
    new = north_terrain()
    h, biome, water, region = assemble(old, new)
    os.makedirs(OUT, exist_ok=True)
    raw = np.rint((np.clip(h, HMIN, HMAX)-HMIN)*(65535/(HMAX-HMIN))).astype('<u2')
    raw.tofile(os.path.join(OUT, "height.bin"))
    for name, layer in [("biome", biome), ("water", water), ("region", region)]:
        Image.fromarray(layer).save(os.path.join(OUT, name+".png"))
    units = original.KM_PER_PX / 2  # KM_PER_UNIT trong src/world.js
    cities = list(original.CITIES) + [(n,x+X0,y+Y0,k,i) for n,x,y,k,i in north.CITIES]
    meta = {
        "width": W, "height": H, "srcWidth": SRC_W, "srcHeight": SRC_H,
        "srcMinX": MIN_X, "srcMinY": MIN_Y, "westX0": X0, "westY0": Y0,
        "originX": (MIN_X+SRC_W/2-724)*units, "originZ": (MIN_Y+SRC_H/2-543)*units,
        "kmPerPx": original.KM_PER_PX, "hMin": HMIN, "hMax": HMAX,
        "regionStep": REGION_STEP, "modelScale": 100000000,
        "regions": [{k:r[k] for k in ("id","name","color")} for r in [*original.REGIONS, *north.REGIONS]],
        "cities": [dict(name=n, x=x, y=y, kind=k, region=i) for n,x,y,k,i in cities],
        "seas": [dict(name=n, x=x, y=y) for n,x,y in original.SEAS],
        "roads": old[4] + new[4],
    }
    with open(os.path.join(OUT, "world.json"), "w", encoding="utf8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    if len(sys.argv) > 1:
        shade = np.clip(0.75 + sum(np.gradient(h))/700, 0.35, 1.25)
        color = np.where((h>0)[...,None], [110,150,80], [45,95,130])
        snow = smooth(2900, 4800, h+water[...,0]*5)
        color = color*(1-snow[...,None]) + 245*snow[...,None]
        Image.fromarray(np.clip(color*shade[...,None], 0, 255).astype('B')).resize((SRC_W, SRC_H)).save(sys.argv[1])
    print(f"{W} × {H}, {len(cities)} thành phố, dữ liệu BẮC từ {north.__name__}")


if __name__ == "__main__":
    main()
