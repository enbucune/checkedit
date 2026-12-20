# Bề ngoài lâu đài vua orc (vòng 47 — sửa 7 chỗ lệch bám sát ref/lau-dai-nui.webp).
# Hình khối: cao nguyên / mesa bazan RỘNG (x ±40, z tới -46, đỉnh y ~42–48, chân cắm sâu y -30)
# cấu tạo từ hàng trăm CỘT LĂNG TRỤ đá bazan đứng xếp sát nhau + rêu xanh + địa y vàng trên gờ.
# Mặt cắt phía trước (+Z) KHÔNG còn giàn cột đá thẳng; cụm 5 sọ bò khổng lồ sừng dài trên xà gỗ buộc dây.
# Sân 2 tầng màu be RỘNG tới x ±30, dãy vòm ánh lửa dọc tường sân, 2 tháp gỗ cao, ~30 orc rải trên sân.
# Ranh giới ĐẠI SẢNH RỖNG giữ nguyên: x ∈ (-10.0, 10.0), z ∈ (-18.0, 1.2), y ∈ (9.7, 27.0).
# Giữ cửa chính 6×9 (x±3, y 9.7..18.7) và cầu thang đá 20 bậc xuống nam (vị trí/độ dốc giữ nguyên).
import math, random
from lib import Asset, T, R, S, TAU
from orc_fx import flame

# Bảng màu bám ref/lau-dai-nui.webp (vòng 48): đá xám ấm có vệt nâu/vàng + rêu xanh + sân be sáng
ROCK_A = 0x5c5349   # xám nâu ấm
ROCK_B = 0x6b6052   # vệt nâu vàng đá vách
ROCK_C = 0x4b443c
ROCK_DARK = 0x3b3530
BASALT = 0x4f4840
BASALT_DARK = 0x36312b
BASALT_DEEP = 0x3c3732
PAVE_A = 0xc7b497   # sân be sáng hơn đúng ảnh mẫu
PAVE_B = 0xb5a285
PAVE_C = 0xd2c1a6
WALL_STONE = 0x948673
WALL_LIGHT = 0xa99a85
WALL_DARK = 0x736658
MOSS = 0x5d7a3e
LICHEN = 0xa69b48
WOOD = 0x5c3e26
DARK_WOOD = 0x3d2819
ROPE = 0x6c4c2f
RED = 0x8d1b14   # đỏ đậm đúng ảnh mẫu
DARK_RED = 0x5c110d
GOLD = 0xe0b034
IRON = 0x4a4b50
DARK_IRON = 0x2b2b2e
IVORY = 0xd8c6a6   # xương ngà ấm (be/kem, KHÔNG trắng toát)
BONE_DARK = 0x9c866a  # vết nâu xương cũ
SKIN = 0x5f7f34
ORC_BROWN = 0x4b3526
ORC_RED = 0x7a261e
SOCKET = 0x181210
EMBER = 0xff9d2e

HALL_Y0 = 9.7
HALL_Z_FRONT_IN = 1.2
HALL_Z_FRONT_OUT = 2.1
HALL_T = 0.9
DOOR_HW = 3.0
DOOR_TOP = 18.7


def _add_gold_emblem(A, cx, cy, cz, scale=1.0, rot_y=0.0, offset_z=0.07):
    """Biểu tượng orc vàng TRÒN (vòng tròn + gai sừng + trục giữa — đúng ref/lau-dai-nui.webp)."""
    M = T(cx, cy, cz) @ R(ry=rot_y) @ T(0, 0, offset_z) @ S(scale, scale, scale)
    # Vòng tròn chính
    A.torus(0.32, 0.065, GOLD, M, seg=12, rseg=4, smooth=False)
    A.ico(0.14, GOLD, M @ S(1.0, 1.0, 0.4), sub=0, smooth=False)
    # Trục nhọn trên-dưới và 2 sừng hai bên
    A.box(0.12, 0.88, 0.05, GOLD, M)
    for sx in (-1, 1):
        A.box(0.10, 0.38, 0.05, GOLD, M @ T(sx * 0.28, 0.32, 0) @ R(rz=-sx * 0.46))
        A.box(0.08, 0.22, 0.05, GOLD, M @ T(sx * 0.34, -0.18, 0) @ R(rz=sx * 0.55))


def _add_banner(A, cx, top_y, cz, width=1.6, height=5.0, rot_y=0.0):
    M0 = T(cx, top_y, cz) @ R(ry=rot_y)
    A.cyl(0.06, 0.06, width + 0.38, DARK_WOOD, M0 @ R(rz=math.pi / 2), seg=5)
    body_h = height * 0.76
    A.box(width, body_h, 0.09, RED, M0 @ T(0, -0.08 - body_h * 0.5, 0))
    for sx in (-1, 1):
        A.box(width * 0.09, body_h, 0.11, DARK_RED, M0 @ T(sx * width * 0.46, -0.08 - body_h * 0.5, 0))
    y_edge = -0.08 - body_h
    teeth = (0.24, 0.14, 0.28, 0.16, 0.22)
    tw = width / len(teeth)
    for i, f in enumerate(teeth):
        tx = (i - 2) * tw
        th = height * f
        A.box(tw * 0.90, th, 0.09, RED, M0 @ T(tx, y_edge - th * 0.5, 0))
        A.cyl(0.015, tw * 0.44, height * 0.06, DARK_RED,
              M0 @ T(tx, y_edge - th - height * 0.03, 0) @ R(rx=math.pi), seg=4, smooth=False)
    _add_gold_emblem(A, cx, top_y - 0.08 - body_h * 0.46, cz,
                     scale=min(width, body_h) * 0.80, rot_y=rot_y, offset_z=0.075)


def _add_bull_skull(A, x, y, z, scale=1.0, horn_len=1.0, slim=False):
    """Đầu lâu bò rừng giải phẫu rõ (vòng 48 v3): màu xương ngà ấm, MẶT NHÌN RA TRƯỚC,
    hốc mắt đen sâu, mõm dài thuôn thanh thoát, cặp sừng dày cong lên-vào."""
    wx = 0.78 if slim else 1.0
    # Xoay nhẹ 16° để mặt sọ nhìn rõ thẳng ra trước & hơi hướng xuống sân
    M = T(x, y, z) @ R(rx=math.radians(16)) @ S(scale * wx, scale, scale)
    M_F = M @ T(0, 0.48, 0.16) @ R(rx=math.radians(24))
    # Hộp sọ sau & gờ chẩm
    A.box(1.75, 0.96, 0.92, BONE_DARK, M @ T(0, 0.18, -0.34), bevel=0.09)
    A.box(2.15, 0.46, 0.68, IVORY, M @ T(0, 0.66, -0.36), bevel=0.07)
    # Mặt trán rộng phẳng có vết nâu ố giữa
    A.box(1.88, 0.34, 1.24, IVORY, M_F, bevel=0.05)
    A.box(0.42, 0.36, 1.15, BONE_DARK, M_F @ T(0, 0.02, -0.04))
    for sx in (-1, 1):
        A.box(0.46, 0.28, 1.05, BONE_DARK, M_F @ T(sx * 0.86, -0.06, -0.04) @ R(rz=-sx * 0.28))
        # Hốc mắt đen SÂU, RÕ nhìn từ chính diện + gờ mày dày
        Me = M @ T(sx * 0.76, 0.06, 0.62) @ R(ry=sx * math.radians(24))
        A.ico(0.36, SOCKET, Me @ S(0.95, 1.15, 0.55), sub=1, smooth=False)
        A.box(0.68, 0.16, 0.34, IVORY, Me @ T(0, 0.36, 0.04), bevel=0.03)
        A.box(0.62, 0.14, 0.30, BONE_DARK, Me @ T(0, -0.36, 0.04))
        # Xương má vát sắc
        A.box(0.28, 0.28, 1.02, BONE_DARK, M @ T(sx * 0.88, -0.26, -0.05) @ R(ry=sx * 0.18))
        A.box(0.30, 0.50, 1.18, BONE_DARK, M @ T(sx * 0.48, -0.32, 0.98) @ R(ry=-sx * 0.20, rx=0.18))
        A.box(0.18, 0.26, 0.16, SOCKET, M @ T(sx * 0.16, -0.68, 1.88))
    # Mõm dài thuôn thanh thoát + sống mũi
    M_N = M @ T(0, -0.08, 1.08) @ R(rx=math.radians(32))
    A.box(0.82, 0.34, 1.38, IVORY, M_N, bevel=0.06)
    A.box(0.36, 0.22, 1.44, BONE_DARK, M_N @ T(0, 0.14, 0.03))
    A.box(0.68, 0.28, 1.08, BONE_DARK, M @ T(0, -0.78, 1.32))
    # Sừng to cong lên-vào mượt mà, ngọn sẫm
    for sx in (-1, 1):
        pts, rads = [], []
        for i in range(9):
            t = i / 8
            ang = t * math.radians(122)
            hx = sx * (0.94 + (2.35 * horn_len) * math.sin(ang * 0.84))
            hy = 0.54 + (2.95 * horn_len) * (1.0 - math.cos(ang)) * 0.78 + 0.45 * (t ** 2)
            hz = -0.06 + 0.55 * math.sin(t * math.pi * 0.75)
            pts.append((hx, hy, hz))
            rads.append(0.38 * (1.0 - 0.86 * (t ** 1.08)))
        A.tube(pts, rads, IVORY, M=M, rseg=7, smooth=True, caps=True)
        A.tube([pts[6], pts[8]], [rads[6] * 1.03, rads[8] * 1.05], 0x5a4a37, M=M, rseg=7, smooth=True, caps=True)
        pb = pts[2]
        A.cyl(rads[2] * 1.12, rads[2] * 1.12, 0.18, DARK_IRON,
              M @ T(pb[0], pb[1], pb[2]) @ R(rz=-sx * 1.38), seg=7, smooth=False)


def _add_tusk(A, x0, y0, z0, height, base_r, bend=3.2):
    """Ngà khổng lồ cong cung 66° hướng vào cửa trên sân thượng."""
    pts, rads = [], []
    segs = 9
    side_in = 1.0 if x0 < 0 else -1.0
    arc = math.radians(66.0)
    for i in range(segs + 1):
        t = i / segs
        theta = t * arc
        px = x0 + side_in * bend * (1.0 - math.cos(theta)) / (1.0 - math.cos(arc))
        py = y0 + height * (math.sin(theta) / math.sin(arc))
        pz = z0 + 0.65 * math.sin(t * math.pi * 0.75)
        pts.append((px, py, pz))
        rads.append(base_r * (1.0 - 0.88 * (t ** 1.15)))
    A.tube(pts, rads, IVORY, rseg=7, smooth=True, caps=True)
    A.box(base_r * 2.5, 0.68, base_r * 2.5, BASALT_DARK, T(x0, y0 + 0.30, z0))
    for idx in (2, 4, 6):
        p = pts[idx]
        d = [pts[idx + 1][c] - pts[idx - 1][c] for c in range(3)]
        rz_b = math.atan2(-d[0], d[1])
        r = rads[idx] * 1.10
        A.cyl(r, r, 0.26, DARK_IRON, T(p[0], p[1], p[2]) @ R(rz=rz_b), seg=7, smooth=False)


def _add_brazier(A, x, y, z, s=1.0):
    A.cyl(0.68 * s, 0.42 * s, 0.80 * s, DARK_IRON, T(x, y + 0.40 * s, z), seg=6, smooth=False)
    A.torus(0.65 * s, 0.06 * s, IRON, T(x, y + 0.78 * s, z) @ R(rx=math.pi / 2), seg=8, rseg=4, smooth=False)
    flame(A, x, y + 0.76 * s, z, s=1.08 * s)


def _add_wood_watchtower(A, x, y, z, h=16.6, w=4.6):
    """Tháp canh khung gỗ cao vượt tường, CHÂN CHOÃI chữ A rộng, sàn lửa lớn, 2 cờ đỏ (vòng 48 v4)."""
    w_bot = w * 1.38  # chân choãi rộng kiểu chữ A đúng ảnh ref/lau-dai-nui.webp
    w_top = w * 0.92
    A.box(w_bot + 0.8, 2.2, w_bot + 0.8, WALL_STONE, T(x, y + 1.1, z))
    A.box(w_bot + 1.0, 0.36, w_bot + 1.0, WALL_LIGHT, T(x, y + 2.30, z))
    deck_y = y + h
    for sx in (-1, 1):
        for sz in (-1, 1):
            A.tube([(x + sx * w_bot * 0.44, y + 2.3, z + sz * w_bot * 0.44),
                    (x + sx * w_top * 0.44, deck_y, z + sz * w_top * 0.44)],
                   [0.29, 0.23], DARK_WOOD, rseg=5, smooth=False)
            A.tube([(x + sx * w_bot * 0.42, y + 3.0, z - sz * w_bot * 0.40),
                    (x + sx * w_top * 0.42, deck_y - 0.9, z + sz * w_top * 0.42)],
                   0.13, WOOD, rseg=4, smooth=False)
            A.tube([(x - sx * w_bot * 0.40, y + 3.0, z + sz * w_bot * 0.42),
                    (x + sx * w_top * 0.42, deck_y - 0.9, z + sz * w_top * 0.42)],
                   0.13, WOOD, rseg=4, smooth=False)
    for frac in (0.42, 0.72):
        wy = y + h * frac
        ww = w_bot + (w_top - w_bot) * frac
        for sx in (-1, 1):
            A.box(ww * 0.92, 0.26, 0.26, WOOD, T(x, wy, z + sx * ww * 0.44))
            A.box(0.26, 0.26, ww * 0.92, WOOD, T(x + sx * ww * 0.44, wy, z))
    A.box(w_top + 1.2, 0.52, w_top + 1.2, WOOD, T(x, deck_y, z))
    for sx in (-1, 1):
        A.box(w_top + 1.2, 0.96, 0.24, DARK_WOOD, T(x, deck_y + 0.70, z + sx * (w_top * 0.5 + 0.46)))
        A.box(0.24, 0.96, w_top + 1.2, DARK_WOOD, T(x + sx * (w_top * 0.5 + 0.46), deck_y + 0.70, z))
    _add_brazier(A, x, deck_y + 0.26, z, s=1.62)
    _add_banner(A, x, deck_y - 0.35, z + w_top * 0.55, width=1.85, height=6.6)
    _add_banner(A, x + (w_top * 0.55 if x > 0 else -w_top * 0.55), deck_y - 0.35, z, width=1.75, height=6.2,
                rot_y=math.pi / 2 if x > 0 else -math.pi / 2)


def _add_orc(A, x, y, z, tunic=ORC_BROWN, yaw=0.0, spear=False):
    """Hình orc nhỏ đơn giản cao ~2 m đứng trên sân/cầu thang (vòng 47)."""
    M = T(x, y, z) @ R(ry=yaw)
    A.box(0.52, 0.62, 0.36, DARK_WOOD, M @ T(0, 0.31, 0))
    A.box(0.68, 0.82, 0.44, tunic, M @ T(0, 1.02, 0))
    A.ico(0.26, SKIN, M @ T(0, 1.66, 0.04), sub=0, smooth=False)
    if spear:
        A.cyl(0.035, 0.04, 2.45, DARK_WOOD, M @ T(0.42, 1.25, 0.12), seg=4)
        A.cyl(0.01, 0.08, 0.34, 0xb0b4ba, M @ T(0.42, 2.60, 0.12), seg=4)


def _basalt_col(A, x, y_bot, y_top, z, r, col, seg=6, yaw=0.0):
    """Cột lăng trụ đá bazan đứng (kiểu basalt columns trong ref/lau-dai-nui.webp)."""
    h = max(0.5, y_top - y_bot)
    A.cyl(r * 0.94, r * 1.04, h, col, T(x, y_bot + h * 0.5, z) @ R(ry=yaw), seg=seg, smooth=False)


def _build_columnar_mountain_and_facade(A):
    """Cao nguyên / mesa đá bazan CỘT LĂNG TRỤ rộng x ±40, z tới -46, đỉnh y ~42–48, chân y -30.
    KHÔNG có giàn cột đá phẳng trên mặt vách; KHÔNG đỉnh nào lọt vào lòng sảnh rỗng."""
    rng = random.Random(47)
    cols = (ROCK_A, ROCK_B, ROCK_C, ROCK_DARK)
    fz = HALL_Z_FRONT_IN + HALL_T * 0.5  # 1.65

    # 1. Khối lõi núi THẤP, RỘNG (vòng 48 v5: ẩn kín bên trong cột bazan, không lộ mặt hộp phẳng)
    A.box(70.0, 52.0, 20.0, BASALT_DEEP, T(0, -4.0, -31.5))     # y = -30..22
    for sx in (-1, 1):
        A.box(22.0, 48.0, 16.0, BASALT_DEEP, T(sx * 23.0, -6.0, -9.5))  # y_top = 18.0 (ẩn dưới cột bazan)
    # Khối đá phẳng phủ trên trần sảnh (y = 27.15..32.8)
    A.box(22.0, 5.65, 20.0, ROCK_C, T(0, 29.975, -8.4))

    # Bao kín sát mặt sau & 2 hông lòng sảnh
    A.box(22.0, 17.3, 0.9, BASALT_DEEP, T(0, 18.35, -18.45))
    for sx in (-1, 1):
        A.box(0.9, 17.3, 20.1, BASALT_DEEP, T(sx * 10.45, 18.35, -8.85))
    A.box(22.2, 1.15, 20.4, BASALT_DARK, T(0, 27.625, -8.4))

    # 2. VÁCH ĐỨNG MẶT CẮT Ở z = 1.2..2.1 (khe cửa 6×9 mở thông x±3, y 9.7..18.7)
    for sx in (-1, 1):
        A.box(12.5, 23.0, HALL_T, ROCK_C, T(sx * 9.25, 21.2, fz))
    A.box(DOOR_HW * 2.0, 14.0, HALL_T, ROCK_C, T(0, 18.7 + 7.0, fz))
    # Cột bazan rộng thoải sang 2 bên (tới x ±46, thấp dần tự nhiên như núi thật trong ảnh)
    for sx in (-1, 1):
        for i, (cx, cz, r, yt) in enumerate([
            (12.0, 2.2, 2.4, 33.0), (15.4, 2.0, 2.8, 31.8), (19.0, 2.2, 3.2, 29.2),
            (23.0, 1.6, 3.6, 25.8), (27.2, 0.6, 4.0, 22.0), (31.8, -0.6, 4.2, 18.0),
            (36.6, -1.8, 4.5, 14.0), (41.6, -2.5, 4.8, 9.5),
            (24.0, -5.5, 4.0, 28.5), (29.2, -6.8, 4.4, 24.5), (34.8, -8.0, 4.6, 20.0),
            (40.2, -9.2, 4.8, 14.5), (44.8, -10.0, 4.8, 9.0),
            (28.5, -13.0, 4.6, 29.0), (34.5, -14.0, 4.8, 25.0),
        ]):
            _basalt_col(A, sx * cx, -30.0, yt + rng.uniform(-1.2, 1.2), cz, r, cols[i % 4], seg=6, yaw=rng.uniform(0, 1))
            if i % 2 == 0:
                A.cyl(r * 0.90, r * 0.92, 0.72, MOSS if i % 4 == 0 else LICHEN,
                      T(sx * cx, yt + 0.22, cz), seg=6, smooth=False)

    # 3. NÚI MESA RỘNG THẤP PHÍA SAU (đỉnh phẳng lởm chởm y ~31–38, lan rộng x ±46)
    for ix in range(-8, 9):
        px = ix * 5.6 + rng.uniform(-0.8, 0.8)
        for iz in (-41, -34, -27, -20, -13):
            if iz > -19 and abs(px) < 13.0:
                continue
            r = rng.uniform(3.4, 4.6)
            dist = math.hypot(px / 46.0, (iz + 26.0) / 24.0)
            y_top = 37.5 - dist * 16.5 + rng.uniform(-1.8, 2.0)
            y_top = max(14.0, min(38.5, y_top))
            _basalt_col(A, px, -30.0, y_top, iz, r, cols[(ix + iz) % 4], seg=6, yaw=rng.uniform(0, 1))
            if rng.random() < 0.65:
                A.cyl(r * 0.9, r * 0.92, 0.72, MOSS if rng.random() < 0.65 else LICHEN,
                      T(px, y_top + 0.22, iz), seg=6, smooth=False)

    # Vài gờ đá phẳng lởm chởm trên đỉnh mesa (y = 33..38, STRICTLY trên trần y = 27.6)
    for (mx, mz, mr, mh, col) in [
        (-13.5, -24.0, 6.8, 37.2, ROCK_A),
        (0.0, -26.0, 8.2, 38.6, ROCK_B),
        (14.0, -23.5, 6.8, 36.8, ROCK_A),
        (-6.5, -10.5, 6.2, 35.4, ROCK_C),
        (6.8, -10.0, 6.0, 35.0, ROCK_B),
        (0.0, -6.0, 6.8, 34.4, ROCK_A),
    ]:
        _basalt_col(A, mx, 30.0, mh, mz, mr, col, seg=6, yaw=mx * 0.08)
        A.cyl(mr * 0.85, mr * 0.88, 0.75, MOSS if mx <= 0 else LICHEN, T(mx, mh + 0.25, mz), seg=6, smooth=False)

    # 4. CỘT ĐÁ BAZAN DƯỚI SÂN (y = 6.2 → -30.0) ôm sát mép sân sâu z = 21.4
    for ix in range(-8, 9):
        cx = ix * 4.4
        if abs(cx) < 6.0:
            continue
        _basalt_col(A, cx, -30.0, 3.6 + rng.uniform(-1.2, 1.0), 21.4 + rng.uniform(-0.8, 1.0),
                    rng.uniform(2.6, 3.4), cols[ix % 4], seg=6, yaw=rng.uniform(0, 1))
        if abs(ix) % 2 == 0:
            A.cyl(2.5, 2.6, 0.65, MOSS if ix % 4 == 0 else LICHEN, T(cx, 3.8, 21.4), seg=6, smooth=False)
    for sx in (-1, 1):
        for kz in (12.0, 6.5, 1.0, -4.5, -10.0):
            _basalt_col(A, sx * (31.5 + rng.uniform(-1.0, 1.5)), -30.0, 4.8 + rng.uniform(-1.8, 1.4),
                        kz, rng.uniform(3.2, 4.2), cols[int(abs(kz)) % 4], seg=6, yaw=rng.uniform(0, 1))

    # 5. MẶT TIỀN TẠC: CỬA VÒM + ÁNH LỬA + CỤM 5 SỌ BÒ KHỔNG LỒ CHỒNG LẤN + 3 CỜ ĐỎ DÀI
    for sx in (-1, 1):
        A.box(1.5, DOOR_TOP - HALL_Y0 + 1.2, 1.4, WALL_LIGHT,
              T(sx * (DOOR_HW + 0.75), (HALL_Y0 + DOOR_TOP) * 0.5 + 0.6, HALL_Z_FRONT_OUT + 0.42))
        A.cyl(0.09, 0.06, 1.45, DARK_IRON, T(sx * 4.2, 12.8, HALL_Z_FRONT_OUT + 1.15), seg=5)
        flame(A, sx * 4.2, 13.55, HALL_Z_FRONT_OUT + 1.15, s=0.78)
        A.box(0.36, 3.6, 0.25, EMBER, T(sx * 2.75, 11.6, HALL_Z_FRONT_OUT - 0.12), flag='e0.6')
    A.box(8.0, 0.90, 1.55, WOOD, T(0, DOOR_TOP + 0.45, HALL_Z_FRONT_OUT + 0.42))
    arch_pts = [(math.cos(math.pi * i / 8) * 3.25, DOOR_TOP - 1.55 + math.sin(math.pi * i / 8) * 1.72, HALL_Z_FRONT_OUT + 0.52)
                for i in range(9)]
    A.tube(arch_pts, 0.52, WALL_LIGHT, rseg=5, smooth=False, caps=True)

    # Xà gỗ thô buộc dây đỡ cụm 5 sọ bò khổng lồ
    A.cyl(0.50, 0.50, 31.0, DARK_WOOD, T(0, 29.5, 2.95) @ R(rz=math.pi / 2), seg=6)
    A.cyl(0.38, 0.38, 26.0, WOOD, T(0, 25.4, 2.65) @ R(rz=math.pi / 2), seg=6)
    for rx_r in (-11.0, -5.5, 0.0, 5.5, 11.0):
        A.box(0.56, 1.25, 1.25, ROPE, T(rx_r, 29.5, 2.95))

    # 5 sọ bò KHỔNG LỒ chúc mặt xuống tự nhiên, chồng lấn sát nhau trên đỉnh vách ngay trên cửa!
    _add_bull_skull(A, 0.0, 31.4, 3.15, scale=2.75, horn_len=1.22, slim=False)
    _add_bull_skull(A, -5.2, 30.4, 2.95, scale=1.95, horn_len=1.18, slim=True)
    _add_bull_skull(A, 5.2, 30.4, 2.95, scale=1.95, horn_len=1.18, slim=True)
    _add_bull_skull(A, -10.5, 30.8, 3.10, scale=2.55, horn_len=1.20, slim=False)
    _add_bull_skull(A, 10.5, 30.8, 3.10, scale=2.55, horn_len=1.20, slim=False)

    # 3 cờ đỏ lớn & dài: 1 cờ lớn ngay dưới sọ giữa + 2 cờ hai bên treo LỘ RÕ ngoài sọ ngoài!
    _add_banner(A, 0.0, 28.0, 3.35, width=5.0, height=10.6)
    for sx in (-1, 1):
        _add_banner(A, sx * 16.5, 29.0, 4.65, width=3.2, height=9.8)


def fortress_outer():
    """Lâu đài núi cắt 1/4 bám sát ref/lau-dai-nui.webp (vòng 47)."""
    A = Asset('fortress')
    rng = random.Random(470)

    # 1. NỀN ĐÁ 2 TẦNG RỘNG & SÂU (vòng 48 v2: sân chiếm phần lớn khung giống ref/lau-dai-nui.webp)
    A.box(64.0, 14.0, 22.0, BASALT_DEEP, T(0, -1.0, 10.5))
    A.box(62.0, 3.5, 19.5, WALL_DARK, T(0, 4.45, 11.45))   # tầng dưới: y_top = 6.20, z = 1.7..21.2
    A.box(50.0, 3.5, 8.2, WALL_STONE, T(0, 7.95, 6.1))    # rút mép sân thượng về z = 10.2 để LỘ RÕ cầu thang giữa!

    # Lát đá màu be sáng trên cả 2 tầng sân rộng sâu
    for ix in range(-9, 10):
        for iz in range(3):
            A.box(2.42, 0.12, 2.48, (PAVE_A, PAVE_B, PAVE_C)[(ix + iz) % 3], T(ix * 2.55, 9.72, 3.3 + iz * 2.65))
    for ix in range(-11, 12):
        for iz in range(4):
            A.box(2.50, 0.12, 2.55, (PAVE_B, PAVE_A, PAVE_C)[(ix + iz) % 3], T(ix * 2.62, 6.24, 11.4 + iz * 2.75))

    # Dãy vòm cửa tối có ánh lửa chạy dọc tường sân thượng hai bên (z = 10.2)
    for sx in (-1, 1):
        for ax in (7.8, 11.8, 15.8, 19.8, 23.4):
            A.box(2.5, 2.85, 0.42, SOCKET, T(sx * ax, 7.62, 10.18))
            A.box(1.6, 0.92, 0.28, EMBER, T(sx * ax, 6.95, 10.30), flag='e0.6')
            ap = [(sx * ax + math.cos(math.pi * i / 6) * 1.28, 8.28 + math.sin(math.pi * i / 6) * 0.95, 10.38) for i in range(7)]
            A.tube(ap, 0.26, WALL_LIGHT, rseg=4, smooth=False, caps=True)
        for rx in (6.4, 9.8, 13.2, 16.6, 20.0, 23.4):
            A.box(1.2, 0.95, 0.92, WALL_LIGHT, T(sx * rx, 10.18, 9.95))
        # 1 bệ lò lửa vuông nhỏ mỗi bên sân thượng
        A.box(3.0, 1.45, 3.0, WALL_STONE, T(sx * 14.2, 10.42, 6.2))
        A.box(3.35, 0.30, 3.35, WALL_LIGHT, T(sx * 14.2, 11.28, 6.2))
        _add_brazier(A, sx * 14.2, 11.42, 6.2, s=1.40)

    # Cầu thang đá RỘNG 12 m giữa sân lộ rõ hoàn toàn (từ z = 14.8 lên z = 10.2)
    for k in range(10):
        sy = 6.2 + (k + 1) * (3.5 / 10)
        sz = 14.6 - k * 0.44
        A.box(12.0, sy - 5.9, 0.65, PAVE_C if k % 2 else PAVE_A, T(0, 5.9 + (sy - 5.9) * 0.5, sz))
    for sx in (-1, 1):
        A.box(1.0, 3.85, 4.6, WALL_LIGHT, T(sx * 6.35, 8.15, 12.4))

    # 2. CAO NGUYÊN NÚI CỘT LĂNG TRỤ + MẶT VÁCH TẠC + 5 SỌ BÒ + 3 CỜ
    _build_columnar_mountain_and_facade(A)

    # 3. 2 NGÀ KHỔNG LỒ CONG TRÊN SÂN HAI BÊN CỬA
    _add_tusk(A, -8.2, 9.2, 4.8, 13.0, 0.84, 3.2)
    _add_tusk(A, 8.2, 9.2, 4.8, 13.0, 0.84, 3.2)

    # 4. TƯỜNG BAO RĂNG CƯA MỞ RỘNG TỚI x ±31, z = 20.8 + THÁP CỔNG ĐÁ VUÔNG GÓC TRƯỚC-TRÁI
    for x in range(-28, 29, 4):
        if abs(x) < 5.6:
            continue
        A.box(3.9, 3.8, 1.5, WALL_STONE, T(x, 5.1, 20.8))
        A.box(4.0, 0.34, 1.7, WALL_LIGHT, T(x, 7.05, 20.8))
        A.box(1.3, 1.15, 1.6, WALL_LIGHT, T(x, 7.75, 20.8))
        if abs(x) >= 10:
            A.box(1.9, 2.2, 0.36, SOCKET, T(x, 4.9, 21.58))
            A.box(1.2, 0.75, 0.25, EMBER, T(x, 4.3, 21.68), flag='e0.6')
    for z in range(2, 21, 4):
        for sx in (-1, 1):
            A.box(1.5, 3.8, 3.9, WALL_STONE, T(sx * 30.6, 5.1, z))
            A.box(1.7, 0.34, 4.0, WALL_LIGHT, T(sx * 30.6, 7.0, z))
            A.box(1.6, 1.15, 1.3, WALL_LIGHT, T(sx * 30.6, 7.7, z))
    A.box(5.8, 6.8, 4.4, WALL_STONE, T(-22.5, 6.2, 20.8))
    A.box(6.2, 0.50, 4.8, WALL_LIGHT, T(-22.5, 9.72, 20.8))
    A.box(2.8, 3.8, 0.48, SOCKET, T(-22.5, 5.0, 22.95))
    _add_banner(A, -22.5, 9.0, 23.18, width=2.0, height=5.2)

    # Cổng nam giữa tường (frieze sọ nhỏ + lửa 2 bên + cửa song sắt nâng)
    for sx in (-1, 1):
        A.box(2.8, 7.8, 3.2, WALL_LIGHT, T(sx * 5.2, 6.7, 16.0))
        A.box(3.1, 0.55, 3.4, PAVE_C, T(sx * 5.2, 10.75, 16.0))
        _add_brazier(A, sx * 3.7, 3.5, 17.5, s=0.72)
    A.box(13.0, 1.65, 2.8, DARK_WOOD, T(0, 9.8, 16.0))
    for sx_f in (-3.6, -2.4, -1.2, 0.0, 1.2, 2.4, 3.6):
        A.ico(0.28, IVORY, T(sx_f, 9.9, 17.52) @ S(1.0, 1.05, 0.72), sub=0, smooth=False)
    A.box(7.8, 5.6, 0.5, SOCKET, T(0, 5.7, 16.1))
    for px in (-2.8, -1.86, -0.93, 0.0, 0.93, 1.86, 2.8):
        A.box(0.14, 2.4, 0.14, DARK_IRON, T(px, 7.3, 17.05))
    for hy in (6.4, 7.3, 8.2):
        A.box(6.4, 0.14, 0.14, DARK_IRON, T(0, hy, 17.05))
    gate_arch = [(math.cos(math.pi * i / 8) * 3.9, 6.0 + math.sin(math.pi * i / 8) * 2.25, 17.25) for i in range(9)]
    A.tube(gate_arch, 0.44, WALL_LIGHT, rseg=5, smooth=False, caps=True)

    # 5. ĐÚNG 2 THÁP CANH KHUNG GỖ CAO VƯỢT TƯỜNG (chân choãi chữ A, sàn lửa lớn)
    _add_wood_watchtower(A, -24.5, 3.2, 10.6, h=16.6, w=4.6)
    _add_wood_watchtower(A, 24.5, 3.2, 10.6, h=16.6, w=4.6)

    # 6. RẢI ~42 HÌNH ORC ĐƠN GIẢN TRÊN SÂN TRÊN, SÂN DƯỚI VÀ CẦU THANG GIỮA
    for k in range(42):
        if k < 16:
            ox = rng.uniform(-10.0, 10.0)
            oz = rng.uniform(3.4, 11.4)
            oy = 9.78
        elif k < 34:
            ox = rng.uniform(-24.0, 24.0)
            if abs(ox) < 6.8:
                ox += 7.4 if ox >= 0 else -7.4
            oz = rng.uniform(13.6, 19.4)
            oy = 6.30
        else:
            st = (k - 34)
            ox = -4.2 + st * 1.20
            step_i = min(9, st + 1)
            oy = 6.2 + step_i * (3.5 / 10) + 0.04
            oz = 16.8 - (step_i - 1) * 0.44
        _add_orc(A, ox, oy, oz, tunic=ORC_RED if k % 4 == 0 else ORC_BROWN,
                 yaw=rng.uniform(0, TAU), spear=(k % 5 == 0))

    # 7. CẦU THANG ĐÁ 20 BẬC CHẠY XUỐNG NAM (giữ nguyên vị trí & độ dốc)
    for k in range(20):
        sy = 3.0 - k * 1.35
        sz = 17.5 + k * 1.95
        support_h = max(2.0, sy + 28.0)
        A.box(10.0, support_h, 2.15, BASALT_DEEP, T(0, sy - support_h * 0.5 + 0.5, sz))
        A.box(9.6, 1.4, 2.15, PAVE_A if k % 2 else PAVE_B, T(0, sy, sz))
        for sx in (-1, 1):
            A.box(0.88, 2.15, 2.1, WALL_STONE, T(sx * 4.9, sy + 0.85, sz))
        if k in (2, 8, 14, 18):
            for sx in (-1, 1):
                _add_brazier(A, sx * 4.9, sy + 1.92, sz, s=0.68)
        if k in (4, 10, 16):
            _add_orc(A, -3.6, sy + 0.70, sz, tunic=ORC_RED, yaw=0.0, spear=True)
            _add_orc(A, 3.6, sy + 0.70, sz, tunic=ORC_RED, yaw=0.0, spear=True)

    return A
