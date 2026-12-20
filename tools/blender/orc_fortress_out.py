# Bề ngoài lâu đài vua orc (pháo đài chúa) — tạo mới ở vòng 41.
# Bám ảnh concept lau-dai-ngoai-mau.png + lau-dai-ngoai.webp và bố cục gốc src/orc/fortress.js.
# Hệ toạ độ asset local (mét, y lên, mặt tiền/cổng hướng +Z, gốc y = 0 chân nền; game đặt scale 0.92).
# Ranh giới ĐẠI SẢNH RỖNG (khớp tools/blender/orc_fortress_hall.py):
#   x ∈ (-8.0, 8.0), z ∈ (-12.0, 1.2), y ∈ (9.7, 22.0) — KHÔNG đặt bất kỳ khối nào bên trong!
#   Cửa chính mở thông ở z = 1.2..2.1, x ∈ [-2.5, 2.5], y ∈ [9.7, 16.7].
#   4 cửa sổ hẹp mỗi bên tường hông x = ±8.0..±8.9, lỗ 0.8×4.0 ở y 15..19, z = -10, -6.5, -3, 0.5.
# KHÔNG làm sọ bò rời ở z = 16.5 (đó là mẫu orcBullSkull riêng trong orcarena.py).
import math
from lib import Asset, T, R, S, TAU
from orc_fx import flame

# Bảng màu thống nhất với đấu trường orc và ảnh mẫu lau-dai-ngoai-mau.png
BASALT = 0x3b3532
BASALT_DARK = 0x2d2825
BASALT_DEEP = 0x34302c
STONE = 0x564f49
STONE_LIGHT = 0x6b625a
STONE_CAP = 0x82786e
WOOD = 0x5a3f2a
DARK_WOOD = 0x3b281c
ROOF_RED = 0x8f241c
ROOF_DARK = 0x641812
RED = 0xa3261e
DARK_RED = 0x6e1a14
GOLD = 0xd8a832
IRON = 0x4a4a4e
DARK_IRON = 0x2b2b2e
IVORY = 0xe8dcc0
BONE_DARK = 0xb8a888
HIDE = 0x7d6548
HIDE_DARK = 0x523e2a
SKIN = 0x5f7f34
SOCKET = 0x181210
EMBER = 0xff8a2a

# Mốc không gian vỏ đại sảnh (chừa rỗng hoàn toàn lòng sảnh)
HALL_Y0 = 9.7
HALL_YC = 22.0
HALL_X_IN = 8.0
HALL_WALL_T = 0.9
HALL_X_OUT = HALL_X_IN + HALL_WALL_T  # 8.9
HALL_Z_BACK_IN = -12.0
HALL_Z_BACK_OUT = HALL_Z_BACK_IN - HALL_WALL_T  # -12.9
HALL_Z_FRONT_IN = 1.2
HALL_Z_FRONT_OUT = HALL_Z_FRONT_IN + HALL_WALL_T  # 2.1
HALL_DOOR_HW = 2.5
HALL_DOOR_TOP = 16.7
WINDOW_ZS = (-10.0, -6.5, -3.0, 0.5)
WINDOW_HW = 0.4
WINDOW_Y0 = 15.0
WINDOW_Y1 = 19.0


def _add_gold_emblem(A, cx, cy, cz, scale=1.0, rot_y=0.0, offset_z=0.06):
    """Biểu tượng orc vàng nổi trên mặt cờ đỏ."""
    M = T(cx, cy, cz) @ R(ry=rot_y) @ T(0, 0, offset_z) @ S(scale, scale, scale)
    A.box(0.36, 0.44, 0.05, GOLD, M @ R(rz=math.pi / 4))
    A.box(0.14, 0.78, 0.05, GOLD, M)
    A.box(0.56, 0.12, 0.05, GOLD, M @ T(0, 0.08, 0))
    for sx in (-1, 1):
        A.box(0.10, 0.42, 0.05, GOLD, M @ T(sx * 0.28, 0.30, 0) @ R(rz=-sx * 0.48))
        A.box(0.09, 0.26, 0.05, GOLD, M @ T(sx * 0.22, -0.26, 0) @ R(rz=sx * 0.42))
    A.box(0.14, 0.14, 0.06, DARK_RED, M @ R(rz=math.pi / 4))


def _add_banner(A, cx, top_y, cz, width=1.6, height=4.8, rot_y=0.0):
    """Cờ đỏ rách răng cưa có thanh treo ngang và biểu tượng orc vàng nổi."""
    M0 = T(cx, top_y, cz) @ R(ry=rot_y)
    A.cyl(0.06, 0.06, width + 0.35, DARK_WOOD, M0 @ R(rz=math.pi / 2), seg=5)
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


def _add_bull_skull(A, x, y, z, scale=1.0, horns=True):
    """Đầu lâu bò rừng góc cạnh gắn mặt tiền đại sảnh (không dùng cầu tròn)."""
    M = T(x, y, z) @ S(scale, scale, scale)
    # Hộp sọ sau và gờ trán phẳng
    A.box(2.2, 1.25, 1.2, BONE_DARK, M @ T(0, 0.25, -0.35), bevel=0.12)
    A.box(2.6, 0.72, 1.45, IVORY, M @ T(0, 0.55, 0.22) @ R(rx=math.radians(22)), bevel=0.08)
    # Sống mũi dài thuôn về +Z
    A.box(1.15, 0.55, 1.75, IVORY, M @ T(0, -0.25, 1.05) @ R(rx=math.radians(32)), bevel=0.08)
    A.box(0.88, 0.45, 0.85, BONE_DARK, M @ T(0, -0.78, 1.68))
    # Hốc mắt tối + lửa cam mờ bên trong
    for sx in (-1, 1):
        M_e = M @ T(sx * 1.02, 0.05, 0.58) @ R(ry=sx * math.radians(34))
        A.box(0.62, 0.68, 0.34, SOCKET, M_e)
        A.box(0.76, 0.18, 0.40, IVORY, M_e @ T(0, 0.38, 0.06))
        A.ico(0.11, EMBER, M_e @ T(0, 0.0, 0.20), sub=0, flag='e0.6', smooth=False)
        A.box(0.28, 0.36, 0.22, SOCKET, M @ T(sx * 0.26, -0.78, 2.02))
    # Sừng bò cong vươn rộng hai bên
    if horns:
        for sx in (-1, 1):
            pts = [
                (sx * 1.18, 0.58, 0.05),
                (sx * 2.25, 0.72, 0.22),
                (sx * 3.10, 1.25, 0.40),
                (sx * 3.45, 2.15, 0.52),
                (sx * 2.85, 2.95, 0.58),
            ]
            A.tube(pts, [0.36, 0.28, 0.20, 0.12, 0.04], IVORY, M=M, rseg=6, smooth=False, caps=True)
            A.cyl(0.32, 0.32, 0.20, DARK_IRON, M @ T(sx * 2.15, 0.70, 0.20) @ R(rz=-sx * 1.45), seg=6, smooth=False)


def _add_tusk(A, x0, y0, z0, height, base_r, yaw, bend=1.65):
    """Cặp ngà voi/ma-mút khổng lồ cong vươn lên + 2 đai sắt."""
    pts = []
    rads = []
    segs = 7
    cs, sn = math.cos(yaw), math.sin(yaw)
    for i in range(segs + 1):
        t = i / segs
        out = bend * (t ** 1.45)
        px = x0 + cs * out
        pz = z0 + sn * out
        py = y0 + height * math.sin(t * math.pi * 0.50)
        pts.append((px, py, pz))
        rads.append(base_r * (1.0 - 0.86 * t))
    A.tube(pts, rads, IVORY, rseg=6, smooth=False, caps=True)
    A.box(base_r * 2.5, 0.55, base_r * 2.5, BASALT_DARK, T(x0, y0 + 0.22, z0))
    for idx in (2, 4):
        p = pts[idx]
        r = rads[idx] * 1.08
        A.cyl(r, r, 0.24, DARK_IRON, T(p[0], p[1], p[2]), seg=6, smooth=False)


def _add_brazier(A, x, y, z, s=1.0):
    """Chậu lửa sắt + ngọn lửa flame()."""
    A.cyl(0.62 * s, 0.38 * s, 0.75 * s, DARK_IRON, T(x, y + 0.375 * s, z), seg=6, smooth=False)
    A.torus(0.60 * s, 0.06 * s, IRON, T(x, y + 0.74 * s, z) @ R(rx=math.pi / 2), seg=8, rseg=4, smooth=False)
    flame(A, x, y + 0.72 * s, z, s=0.95 * s)


def _add_watchtower(A, x, y, z, h=11.0, w=4.4):
    """Tháp canh đá/gỗ có đai sắt, răng cưa, mái gỗ đỏ dốc, lò lửa đỉnh và cờ."""
    top = y + h
    # Bệ đá & thân tháp có gờ phân tầng
    A.box(w + 0.9, 1.8, w + 0.9, BASALT_DEEP, T(x, y + 0.9, z))
    A.box(w, h, w, STONE, T(x, y + h * 0.5, z))
    A.box(w + 0.38, 0.45, w + 0.38, DARK_WOOD, T(x, top - 2.6, z))
    A.box(w + 0.68, 0.55, w + 0.68, STONE_CAP, T(x, top - 0.22, z))
    # 4 cột gỗ đai sắt ở 4 góc tháp
    for sx in (-1, 1):
        for sz in (-1, 1):
            cx, cz = x + sx * (w * 0.48), z + sz * (w * 0.48)
            A.cyl(0.24, 0.28, h, DARK_WOOD, T(cx, y + h * 0.5, cz), seg=5)
            for by in (y + 2.4, y + h * 0.55, top - 1.4):
                A.cyl(0.30, 0.30, 0.22, IRON, T(cx, by, cz), seg=5)
    # Khe cửa sáng lửa mặt trước & sau
    for sz in (-1, 1):
        A.box(0.55, 1.45, 0.18, EMBER, T(x, top - 4.0, z + sz * (w * 0.5 + 0.04)), flag='e0.6')
    # Răng cưa quanh bệ đỉnh
    for sx in (-1, 1):
        for k in (-1, 0, 1):
            A.box(0.68, 0.95, 0.68, STONE_LIGHT, T(x + sx * (w * 0.5 + 0.12), top + 0.5, z + k * 1.42))
    for sz in (-1, 1):
        A.box(0.68, 0.95, 0.68, STONE_LIGHT, T(x, top + 0.5, z + sz * (w * 0.5 + 0.12)))
    # 4 cột gỗ đỡ mái gỗ dốc
    for sx in (-1, 1):
        for sz in (-1, 1):
            A.box(0.32, 2.8, 0.32, DARK_WOOD, T(x + sx * w * 0.42, top + 1.4, z + sz * w * 0.42))
    # Mái gỗ tối + lớp mái đỏ chóp nhọn
    A.cyl(0.32, (w + 1.9) * 0.72, 2.2, DARK_WOOD, T(x, top + 3.4, z) @ R(ry=math.pi / 4), seg=4, smooth=False)
    A.cyl(0.24, (w + 1.2) * 0.70, 1.2, ROOF_RED, T(x, top + 4.15, z) @ R(ry=math.pi / 4), seg=4, smooth=False)
    # Lò lửa đỉnh tháp
    _add_brazier(A, x, top + 4.65, z, s=1.05)
    # Cờ dọc mặt trước & cờ đuôi nheo trên cột góc
    _add_banner(A, x, y + h * 0.80, z + w * 0.5 + 0.22, width=1.45, height=4.8)
    A.cyl(0.08, 0.10, 4.4, DARK_WOOD, T(x + w * 0.42, top + 4.8, z + w * 0.42), seg=5)
    A.box(1.85, 0.92, 0.08, RED, T(x + w * 0.42 + 0.92, top + 6.45, z + w * 0.42))


def _add_side_hall(A, x, y, z, w, h, d, ry=0.0):
    """Nhà phụ/kho mái gỗ da nhọn bên hông đại sảnh."""
    M = T(x, y, z) @ R(ry=ry)
    A.box(w, h, d, DARK_WOOD, M @ T(0, h * 0.5, 0))
    A.box(w + 0.28, 0.32, d + 0.28, STONE_LIGHT, M @ T(0, 0.16, 0))
    A.cyl(0.28, max(w, d) * 0.68, 2.8, HIDE_DARK, M @ T(0, h + 1.35, 0) @ R(ry=math.pi / 4), seg=4, smooth=False)
    A.box(1.15, 1.45, 0.18, EMBER, M @ T(0, 1.15, d * 0.5 + 0.05), flag='e0.6')
    _add_banner(A, x, y + h * 0.85, z + d * 0.5 + 0.20, width=0.95, height=2.2, rot_y=ry)


def _add_guard(A, x, y, z):
    """Lính gác orc đứng dọc cầu thang đá lớn."""
    A.box(0.55, 0.90, 0.42, 0x455a30, T(x, y + 0.95, z))
    A.box(0.45, 0.52, 0.35, DARK_WOOD, T(x, y + 0.26, z))
    A.ico(0.26, SKIN, T(x, y + 1.62, z), sub=0, smooth=False)
    A.box(0.78, 0.28, 0.46, DARK_RED, T(x, y + 1.30, z))
    A.cyl(0.04, 0.05, 2.65, DARK_WOOD, T(x + 0.38, y + 1.35, z + 0.12), seg=4)
    A.cyl(0.01, 0.10, 0.40, 0xb0b4ba, T(x + 0.38, y + 2.82, z + 0.12), seg=4)


def _build_hollow_hall_shell(A):
    """Dựng vỏ RỖNG đại sảnh khớp chính xác lòng sảnh orc_fortress_hall.py:
    x ∈ [-8, 8], z ∈ [-12, 1.2], y ∈ [9.7, 22.0] HOÀN TOÀN TRỐNG."""
    h = HALL_YC - HALL_Y0  # 12.3 m
    ym = HALL_Y0 + h * 0.5  # 15.85 m

    # 1. TƯỜNG HÔNG TRÁI & PHẢI (dày 0.9, nằm ở |x| = 8.0..8.9) có 4 cửa sổ hẹp cao 4 m (y 15..19)
    for sx in (-1, 1):
        wx = sx * (HALL_X_IN + HALL_WALL_T * 0.5)
        # Dải tường đặc bên dưới cửa sổ (y = 9.7..15.0)
        A.box(HALL_WALL_T, WINDOW_Y0 - HALL_Y0, HALL_Z_FRONT_OUT - HALL_Z_BACK_OUT,
              BASALT, T(wx, (HALL_Y0 + WINDOW_Y0) * 0.5, (HALL_Z_BACK_OUT + HALL_Z_FRONT_OUT) * 0.5))
        # Dải tường đặc bên trên cửa sổ (y = 19.0..22.0)
        A.box(HALL_WALL_T, HALL_YC - WINDOW_Y1, HALL_Z_FRONT_OUT - HALL_Z_BACK_OUT,
              BASALT, T(wx, (WINDOW_Y1 + HALL_YC) * 0.5, (HALL_Z_BACK_OUT + HALL_Z_FRONT_OUT) * 0.5))
        # Các trụ tường xen giữa 4 cửa sổ (y = 15.0..19.0)
        z_spans = [
            (HALL_Z_BACK_OUT, WINDOW_ZS[0] - WINDOW_HW),
            (WINDOW_ZS[0] + WINDOW_HW, WINDOW_ZS[1] - WINDOW_HW),
            (WINDOW_ZS[1] + WINDOW_HW, WINDOW_ZS[2] - WINDOW_HW),
            (WINDOW_ZS[2] + WINDOW_HW, WINDOW_ZS[3] - WINDOW_HW),
            (WINDOW_ZS[3] + WINDOW_HW, HALL_Z_FRONT_OUT),
        ]
        for z0, z1 in z_spans:
            A.box(HALL_WALL_T, WINDOW_Y1 - WINDOW_Y0, z1 - z0,
                  STONE, T(wx, (WINDOW_Y0 + WINDOW_Y1) * 0.5, (z0 + z1) * 0.5))
        # Viền đá sáng & trụ gỗ ốp ngoài tường hông
        A.box(0.32, 0.45, HALL_Z_FRONT_OUT - HALL_Z_BACK_OUT + 0.2, STONE_CAP,
              T(sx * (HALL_X_OUT + 0.14), HALL_YC - 0.22, (HALL_Z_BACK_OUT + HALL_Z_FRONT_OUT) * 0.5))
        for pz in (-11.2, -8.2, -4.8, -1.2, 1.8):
            A.box(0.45, h, 0.65, DARK_WOOD, T(sx * (HALL_X_OUT + 0.20), ym, pz))

    # 2. TƯỜNG SAU ĐẠI SẢNH (z = -12.9..-12.0, đặc kín)
    A.box(HALL_X_OUT * 2.0, h, HALL_WALL_T, BASALT,
          T(0, ym, HALL_Z_BACK_IN - HALL_WALL_T * 0.5))
    for px in (-6.5, -2.2, 2.2, 6.5):
        A.box(0.75, h, 0.35, STONE_LIGHT, T(px, ym, HALL_Z_BACK_OUT - 0.15))

    # 3. TƯỜNG TRƯỚC ĐẠI SẢNH (z = 1.2..2.1), MỞ THÔNG CỬA CHÍNH x ∈ [-2.5, 2.5], y ∈ [9.7, 16.7]
    fz = HALL_Z_FRONT_IN + HALL_WALL_T * 0.5  # 1.65
    # Hai mảng tường kẹp hai bên cửa (x = ±2.5..±8.9)
    side_w = HALL_X_OUT - HALL_DOOR_HW  # 6.4
    for sx in (-1, 1):
        A.box(side_w, h, HALL_WALL_T, BASALT, T(sx * (HALL_DOOR_HW + side_w * 0.5), ym, fz))
        # Trụ đá mặt tiền kẹp cửa chính
        A.box(1.1, HALL_DOOR_TOP - HALL_Y0 + 0.8, 1.15, STONE_LIGHT,
              T(sx * (HALL_DOOR_HW + 0.55), (HALL_Y0 + HALL_DOOR_TOP) * 0.5 + 0.4, HALL_Z_FRONT_OUT + 0.35))
        # Đuốc lửa kẹp cửa đại sảnh
        _add_brazier(A, sx * 3.85, HALL_Y0, HALL_Z_FRONT_OUT + 1.15, s=0.72)
    # Tường trên cửa chính (y = 16.7..22.0)
    lintel_h = HALL_YC - HALL_DOOR_TOP  # 5.3
    A.box(HALL_DOOR_HW * 2.0, lintel_h, HALL_WALL_T, BASALT,
          T(0, HALL_DOOR_TOP + lintel_h * 0.5, fz))
    # Dầm gỗ nặng + vòm đá khung cửa mở thông
    A.box(6.4, 0.72, 1.25, WOOD, T(0, HALL_DOOR_TOP + 0.36, HALL_Z_FRONT_OUT + 0.35))
    arch_pts = [(math.cos(math.pi * i / 8) * 2.62, HALL_DOOR_TOP - 1.3 + math.sin(math.pi * i / 8) * 1.4, HALL_Z_FRONT_OUT + 0.42)
                for i in range(9)]
    A.tube(arch_pts, 0.34, STONE_CAP, rseg=5, smooth=False, caps=True)

    # 4. MÁI ĐỎ 2 TẦNG (đặt hoàn toàn TRÊN y = 22.0 hoặc NGOÀI |x| ≥ 8.9 để giữ rỗng lòng sảnh!)
    z_mid = (HALL_Z_BACK_OUT + HALL_Z_FRONT_OUT) * 0.5  # -5.4
    hall_len = HALL_Z_FRONT_OUT - HALL_Z_BACK_OUT + 0.6  # 15.6
    # Mái thấp hai bên hông (eave ngoài x = ±11.2, y = 20.6 -> bám tường x = ±8.9, y = 22.4)
    for sx in (-1, 1):
        A.box(3.1, 0.42, hall_len, ROOF_RED, T(sx * 10.0, 21.35, z_mid) @ R(rz=-sx * 0.48))
        for kz in (-11.0, -7.2, -3.4, 0.4):
            A.box(3.25, 0.48, 0.28, DARK_WOOD, T(sx * 10.0, 21.48, kz) @ R(rz=-sx * 0.48))
    # Tầng mái trên dốc cao phủ nóc đại sảnh (ridge y = 27.6, đáy mái y = 22.2)
    for sx in (-1, 1):
        A.box(10.8, 0.55, hall_len + 0.6, ROOF_RED, T(sx * 4.7, 24.95, z_mid) @ R(rz=-sx * 0.52))
        for kz in (-11.4, -7.6, -3.8, 0.0, 1.8):
            A.box(11.0, 0.62, 0.34, ROOF_DARK, T(sx * 4.7, 25.12, kz) @ R(rz=-sx * 0.52))
    # Xà nóc & đầu hồi đá mặt tiền đại sảnh (y = 22.0..29.6)
    A.box(1.1, 0.85, hall_len + 1.0, DARK_WOOD, T(0, 27.65, z_mid))
    A.box(18.2, 0.72, 1.15, STONE_CAP, T(0, HALL_YC + 0.28, fz + 0.25))
    # Hồi tam giác giật cấp mặt tiền cao tới y ≈ 29.6
    for gw, gy, gh in ((14.6, 23.6, 2.4), (9.8, 25.8, 2.2), (5.2, 27.8, 2.0)):
        A.box(gw, gh, 0.95, BASALT, T(0, gy, fz + 0.25))
        A.box(gw + 0.4, 0.32, 1.12, STONE_CAP, T(0, gy + gh * 0.5, fz + 0.28))

    # 5. ĐIỂM NHẤN MẶT TIỀN: SỌ BÒ KHỔNG LỒ (y = 24, z = 2.2) + 2 SỌ PHỤ + 3 CỜ ĐỎ DỌC
    _add_bull_skull(A, 0.0, 24.2, 2.55, scale=1.55, horns=True)
    for sx in (-1, 1):
        _add_bull_skull(A, sx * 5.2, 23.2, 2.62, scale=0.80, horns=True)
    _add_banner(A, 0.0, 21.8, HALL_Z_FRONT_OUT + 0.58, width=2.4, height=4.4)
    for sx in (-1, 1):
        _add_banner(A, sx * 5.6, 21.2, HALL_Z_FRONT_OUT + 0.55, width=1.9, height=6.4)


def fortress_outer():
    """Dựng bề ngoài lâu đài vua orc (trả về Asset('fortress'), giữ rỗng hoàn toàn lòng đại sảnh)."""
    A = Asset('fortress')

    # 1. NỀN ĐÁ NHIỀU BẬC (46×36, tầng trên cùng đúng y = 9.7 để khớp sàn đại sảnh)
    A.box(46.0, 14.0, 36.0, BASALT_DEEP, T(0, -5.5, 0))
    A.box(44.0, 5.5, 34.0, BASALT, T(0, 0.75, 0))
    A.box(38.0, 3.5, 28.0, STONE, T(0, 4.5, -1.0))
    A.box(28.0, 3.8, 20.0, STONE_LIGHT, T(0, 7.8, -3.0))  # đỉnh đúng y = 9.7

    # 2. TƯỜNG THÀNH ĐÁ CÓ RĂNG CƯA & CỜ ĐỎ DỌC MẶT NGOÀI
    for x in range(-20, 21, 3):
        if abs(x) < 4.8:
            continue
        # Tường nam (chừa cổng giữa)
        A.box(2.95, 4.2, 1.45, STONE, T(x, 5.2, 16.2))
        A.box(1.15, 1.15, 1.55, STONE_CAP, T(x, 7.82, 16.2))
        if abs(x) % 6 == 0:
            _add_banner(A, x, 6.8, 17.05, width=1.35, height=3.8)
        # Tường bắc
        A.box(2.95, 4.6, 1.45, BASALT, T(x, 5.4, -16.2))
        A.box(1.15, 1.15, 1.55, STONE_LIGHT, T(x, 8.15, -16.2))
    for z in range(-15, 16, 3):
        for sx in (-1, 1):
            A.box(1.45, 4.4, 2.95, STONE, T(sx * 21.2, 5.3, z))
            A.box(1.55, 1.15, 1.15, STONE_CAP, T(sx * 21.2, 7.92, z))
            if abs(z) % 6 == 0:
                _add_banner(A, sx * 22.05, 6.8, z, width=1.3, height=3.6, rot_y=sx * math.pi / 2)

    # 3. CỔNG NAM (z ≈ 16): KHÔNG đặt sọ bò rời ở z = 16.5 (mẫu orcBullSkull riêng của game)
    for sx in (-1, 1):
        A.box(2.6, 7.4, 3.0, STONE_LIGHT, T(sx * 5.2, 6.5, 16.0))
        A.box(2.9, 0.5, 3.2, STONE_CAP, T(sx * 5.2, 10.35, 16.0))
        _add_banner(A, sx * 5.2, 8.6, 17.62, width=1.45, height=4.4)
        _add_brazier(A, sx * 3.8, 3.5, 17.4, s=0.65)
    # Dầm đá gỗ ngang trên cổng nam + vòm cổng hầm tối
    A.box(12.8, 1.6, 2.6, DARK_WOOD, T(0, 9.6, 16.0))
    A.box(7.8, 5.4, 0.6, SOCKET, T(0, 5.6, 16.1))
    gate_arch = [(math.cos(math.pi * i / 8) * 3.9, 5.8 + math.sin(math.pi * i / 8) * 2.2, 17.2) for i in range(9)]
    A.tube(gate_arch, 0.42, STONE_CAP, rseg=5, smooth=False, caps=True)

    # 4. BỐN THÁP CANH GÓC + HAI THÁP CAO CẠNH ĐẠI SẢNH
    _add_watchtower(A, -20.5, 3.2, 15.5, h=10.5, w=4.2)
    _add_watchtower(A, 20.5, 3.2, 15.5, h=10.5, w=4.2)
    _add_watchtower(A, -20.5, 3.2, -15.5, h=12.0, w=4.4)
    _add_watchtower(A, 20.5, 3.2, -15.5, h=12.0, w=4.4)
    _add_watchtower(A, -12.5, 9.2, -5.0, h=12.5, w=4.5)
    _add_watchtower(A, 12.5, 9.2, -5.0, h=12.5, w=4.5)

    # 5. VỎ ĐẠI SẢNH RỖNG (khớp hoàn toàn orc_fortress_hall.py)
    _build_hollow_hall_shell(A)

    # 6. HAI CẶP NGÀ LỚN TRƯỚC SẢNH + NGÀ NHỎ LAN CAN (ngà trong cao 11.2 để không đâm vào 2 sọ bò phụ)
    _add_tusk(A, -6.8, 9.2, 5.2, 11.2, 0.95, math.pi / 2, 1.85)
    _add_tusk(A, 6.8, 9.2, 5.2, 11.2, 0.95, -math.pi / 2, 1.85)
    _add_tusk(A, -8.8, 6.2, 11.2, 10.6, 0.80, math.pi / 2, 1.75)
    _add_tusk(A, 8.8, 6.2, 11.2, 10.6, 0.80, -math.pi / 2, 1.75)
    for tx in (-11.0, -7.0, 7.0, 11.0):
        _add_tusk(A, tx, 9.4, 7.6, 3.2, 0.28, 0.4 if tx < 0 else -0.4, 1.2)

    # 7. CHẬU LỬA TRÊN SÂN THƯỢNG & TRƯỚC SẢNH
    for bx, by, bz in ((-4.4, 9.7, 6.5), (4.4, 9.7, 6.5), (-6.2, 6.25, 12.8), (6.2, 6.25, 12.8)):
        _add_brazier(A, bx, by, bz, s=0.90)

    # 8. SẢNH PHỤ & LỀU DA NHỌN TRÊN SÂN THƯỢNG
    _add_side_hall(A, -15.5, 6.2, 3.5, 7.2, 3.8, 5.6, math.pi / 6)
    _add_side_hall(A, 15.5, 6.2, 3.5, 7.2, 3.8, 5.6, -math.pi / 6)
    _add_side_hall(A, -14.0, 6.2, -11.0, 6.4, 3.4, 4.8, 0.0)
    _add_side_hall(A, 14.0, 6.2, -11.0, 6.4, 3.4, 4.8, 0.0)
    for tx, ty, tz in ((-18.0, 6.2, 10.0), (18.0, 6.2, 10.0)):
        A.cyl(0.08, 2.2, 4.4, HIDE, T(tx, ty + 2.2, tz), seg=6, smooth=False)
        A.cyl(0.08, 0.10, 1.6, DARK_WOOD, T(tx, ty + 4.6, tz), seg=4)

    # 9. CẦU THANG ĐÁ 20 BẬC CHẠY XUỐNG NAM (z 17.5→54.55, y 3→-22.65) + bệ đá đỡ cắm sâu + chậu lửa + lính gác
    for k in range(20):
        sy = 3.0 - k * 1.35
        sz = 17.5 + k * 1.95
        support_h = max(2.0, sy + 28.0)
        A.box(10.0, support_h, 2.15, BASALT_DEEP, T(0, sy - support_h * 0.5 + 0.5, sz))
        A.box(9.6, 1.4, 2.15, STONE_CAP if k % 2 else STONE_LIGHT, T(0, sy, sz))
        for sx in (-1, 1):
            A.box(0.88, 2.15, 2.1, STONE, T(sx * 4.9, sy + 0.85, sz))
        if k in (2, 8, 14, 18):
            for sx in (-1, 1):
                _add_brazier(A, sx * 4.9, sy + 1.92, sz, s=0.68)
        if k in (4, 10, 16):
            _add_guard(A, -3.6, sy + 0.70, sz)
            _add_guard(A, 3.6, sy + 0.70, sz)

    return A
