# Bề ngoài lâu đài vua orc (vòng 44) — phóng to vỏ đại sảnh khớp orc_fortress_hall.py & nâng cấp theo lau-dai-ngoai.webp.
# Ranh giới ĐẠI SẢNH RỖNG: x ∈ (-10.0, 10.0), z ∈ (-18.0, 1.2), y ∈ (9.7, 27.0).
# Cửa chính mở thông z = 1.2..2.1, x ∈ [-3.0, 3.0], y ∈ [9.7, 18.7].
# 5 cửa sổ hẹp mỗi bên tường hông: 1.0×6.0, y ∈ [17.0, 23.0], z = -15.5, -11.5, -7.5, -3.5, 0.2.
# Giữ nền 46×36 (sân thượng y = 9.7), cổng nam z ≈ 16, cầu thang đá 20 bậc xuống nam (vị trí/độ dốc giữ nguyên).
# KHÔNG đặt sọ bò rời ở z = 16.5 (đã bỏ ở vòng 43).
import math
from lib import Asset, T, R, S, TAU
from orc_fx import flame

BASALT = 0x3b3532
BASALT_DARK = 0x2c2724
BASALT_DEEP = 0x34302c
STONE = 0x564f49
STONE_LIGHT = 0x6b625a
STONE_CAP = 0x847a70
WOOD = 0x5a3f2a
DARK_WOOD = 0x3b281c
ROOF_RED = 0x8f241c
ROOF_DARK = 0x641812
RED = 0xa3261e
DARK_RED = 0x6e1a14
GOLD = 0xdba934
IRON = 0x4c4d52
DARK_IRON = 0x2b2b2e
IVORY = 0xe8dcc0
BONE_DARK = 0xb8a888
HIDE_RED = 0x8c2e24
HIDE_DARK = 0x523e2a
SKIN = 0x5f7f34
SOCKET = 0x181210
EMBER = 0xff8a2a

# Mốc không gian vỏ đại sảnh mới (vòng 44)
HALL_Y0 = 9.7
HALL_YC = 27.0
HALL_X_IN = 10.0
HALL_T = 0.9
HALL_X_OUT = HALL_X_IN + HALL_T  # 10.9
HALL_Z_BACK_IN = -18.0
HALL_Z_BACK_OUT = HALL_Z_BACK_IN - HALL_T  # -18.9
HALL_Z_FRONT_IN = 1.2
HALL_Z_FRONT_OUT = HALL_Z_FRONT_IN + HALL_T  # 2.1
DOOR_HW = 3.0
DOOR_TOP = 18.7
WIN_ZS = (-15.5, -11.5, -7.5, -3.5, 0.2)
WIN_HW = 0.5
WIN_Y0 = 17.0
WIN_Y1 = 23.0


def _add_gold_emblem(A, cx, cy, cz, scale=1.0, rot_y=0.0, offset_z=0.06):
    """Biểu tượng orc vàng nổi trên mặt cờ đỏ."""
    M = T(cx, cy, cz) @ R(ry=rot_y) @ T(0, 0, offset_z) @ S(scale, scale, scale)
    A.box(0.36, 0.44, 0.05, GOLD, M @ R(rz=math.pi / 4))
    A.box(0.14, 0.80, 0.05, GOLD, M)
    A.box(0.58, 0.12, 0.05, GOLD, M @ T(0, 0.08, 0))
    for sx in (-1, 1):
        A.box(0.10, 0.44, 0.05, GOLD, M @ T(sx * 0.28, 0.30, 0) @ R(rz=-sx * 0.48))
        A.box(0.09, 0.26, 0.05, GOLD, M @ T(sx * 0.22, -0.26, 0) @ R(rz=sx * 0.42))
    A.box(0.14, 0.14, 0.06, DARK_RED, M @ R(rz=math.pi / 4))


def _add_banner(A, cx, top_y, cz, width=1.6, height=5.0, rot_y=0.0):
    """Cờ đỏ sẫm rìa rách có thanh treo và biểu tượng orc vàng nổi."""
    M0 = T(cx, top_y, cz) @ R(ry=rot_y)
    A.cyl(0.06, 0.06, width + 0.36, DARK_WOOD, M0 @ R(rz=math.pi / 2), seg=5)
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
    """Đầu lâu bò rừng giải phẫu thật (vòng 45, học dáng orc_bull_skull):
    trán phẳng rộng nghiêng, gờ chẩm, hốc mắt xòe ngang có viền xương + lửa mờ,
    gò má góc cạnh, xương mũi dài thuôn chẻ đôi, răng hàm trên và cặp sừng cong tròn nhiều đoạn."""
    M = T(x, y, z) @ S(scale, scale, scale)
    M_F = M @ T(0, 0.56, 0.14) @ R(rx=math.radians(26))
    # Hộp sọ sau & gờ chẩm ngang
    A.box(1.95, 1.05, 0.98, BONE_DARK, M @ T(0, 0.20, -0.40), bevel=0.10)
    A.box(2.35, 0.52, 0.72, IVORY, M @ T(0, 0.72, -0.42), bevel=0.08)
    # Tấm trán phẳng nghiêng trước + 2 vát thái dương
    A.box(2.05, 0.36, 1.38, IVORY, M_F, bevel=0.06)
    for sx in (-1, 1):
        A.box(0.55, 0.30, 1.20, BONE_DARK, M_F @ T(sx * 0.96, -0.06, -0.05) @ R(rz=-sx * 0.30))
        # Hốc mắt xòe ngang + viền xương dày + đốm lửa e0.6
        Me = M @ T(sx * 0.98, 0.08, 0.48) @ R(ry=sx * math.radians(38), rx=math.radians(8))
        A.box(0.56, 0.60, 0.28, SOCKET, Me)
        A.box(0.70, 0.16, 0.34, IVORY, Me @ T(0, 0.34, 0.06))
        A.box(0.68, 0.15, 0.32, BONE_DARK, Me @ T(0, -0.34, 0.05))
        A.box(0.16, 0.64, 0.32, IVORY, Me @ T(-sx * 0.32, 0, 0.05))
        A.ico(0.09, EMBER, Me @ T(0, 0.0, 0.17), sub=0, flag='e0.6', smooth=False)
        # Cung gò má vát nhô về sau
        A.box(0.28, 0.28, 1.12, BONE_DARK, M @ T(sx * 1.00, -0.26, -0.10) @ R(ry=sx * 0.18))
        # Vát sườn má nối mắt xuống hàm trên
        A.box(0.36, 0.56, 1.25, BONE_DARK, M @ T(sx * 0.56, -0.32, 1.02) @ R(ry=-sx * 0.22, rx=0.18))
        # Đầu xương mũi nhọn chẻ đôi & lỗ mũi
        A.cyl(0.02, 0.12, 0.48, IVORY, M @ T(sx * 0.12, -0.36, 1.72) @ R(rx=math.radians(122)), seg=4, smooth=False)
        A.box(0.18, 0.24, 0.16, SOCKET, M @ T(sx * 0.18, -0.68, 1.88))
    # Xương mũi dài thuôn & sống mũi
    M_N = M @ T(0, -0.06, 1.10) @ R(rx=math.radians(34))
    A.box(0.92, 0.34, 1.26, IVORY, M_N, bevel=0.06)
    A.box(0.46, 0.22, 1.32, BONE_DARK, M_N @ T(0, 0.14, 0.03))
    # Hàm trên & dãy răng nhỏ
    A.box(0.80, 0.30, 1.15, BONE_DARK, M @ T(0, -0.78, 1.25), bevel=0.05)
    for tx in (-0.24, 0.0, 0.24):
        A.box(0.14, 0.18, 0.14, IVORY, M @ T(tx, -0.92, 1.76))
    # Vòng sắt nhỏ xỏ mũi
    A.torus(0.22, 0.05, IRON, M @ T(0, -0.78, 1.98) @ R(rx=0.18), seg=8, rseg=4, smooth=False)
    # Cặp sừng cong tròn nhiều đoạn (bỏ dáng gãy khúc)
    if horns:
        for sx in (-1, 1):
            pts = []
            rads = []
            for i in range(9):
                t = i / 8
                ang = t * math.radians(118)
                hx = sx * (1.02 + 2.15 * math.sin(ang * 0.88) + 0.18 * t)
                hy = 0.56 + 2.38 * (1.0 - math.cos(ang)) * 0.72 + 0.35 * (t ** 2)
                hz = -0.10 + 0.58 * math.sin(t * math.pi * 0.75)
                pts.append((hx, hy, hz))
                rads.append(0.35 * (1.0 - 0.86 * (t ** 1.1)))
            A.tube(pts, rads, IVORY, M=M, rseg=7, smooth=True, caps=True)
            A.tube([pts[6], pts[8]], [rads[6] * 1.03, rads[8] * 1.05], 0x5d4f3d, M=M, rseg=7, smooth=True, caps=True)
            p_b = pts[2]
            A.cyl(rads[2] * 1.12, rads[2] * 1.12, 0.18, DARK_IRON, M @ T(p_b[0], p_b[1], p_b[2]) @ R(rz=-sx * 1.38), seg=7, smooth=False)


def _add_tusk(A, x0, y0, z0, height, base_r, yaw, bend=2.2):
    """Ngà khổng lồ UỐN CONG RÕ (vòng 45, cung ~65° hướng vào cửa theo trục X) + bệ đá + 3 đai sắt."""
    pts = []
    rads = []
    segs = 9
    # side_in = hướng cong về giữa cửa (+1 nếu đặt bên trái x0 < 0, -1 nếu bên phải x0 > 0)
    side_in = 1.0 if x0 < 0 else -1.0
    arc = math.radians(66.0)
    for i in range(segs + 1):
        t = i / segs
        theta = t * arc
        # Cung tròn uốn rõ vào trong về phía cửa, hơi nhô ra trước +Z
        px = x0 + side_in * bend * (1.0 - math.cos(theta)) / (1.0 - math.cos(arc))
        py = y0 + height * (math.sin(theta) / math.sin(arc))
        pz = z0 + 0.55 * math.sin(t * math.pi * 0.75)
        pts.append((px, py, pz))
        rads.append(base_r * (1.0 - 0.88 * (t ** 1.15)))
    A.tube(pts, rads, IVORY, rseg=7, smooth=True, caps=True)
    A.box(base_r * 2.5, 0.68, base_r * 2.5, BASALT_DARK, T(x0, y0 + 0.30, z0))
    A.box(base_r * 2.7, 0.22, base_r * 2.7, STONE_CAP, T(x0, y0 + 0.66, z0))
    for idx in (2, 4, 6):
        p = pts[idx]
        d = [pts[idx + 1][c] - pts[idx - 1][c] for c in range(3)]
        rz_b = math.atan2(-d[0], d[1])
        r = rads[idx] * 1.10
        A.cyl(r, r, 0.28, DARK_IRON, T(p[0], p[1], p[2]) @ R(rz=rz_b), seg=7, smooth=False)


def _add_brazier(A, x, y, z, s=1.0):
    """Chậu lửa sắt + ngọn lửa flame()."""
    A.cyl(0.68 * s, 0.42 * s, 0.80 * s, DARK_IRON, T(x, y + 0.40 * s, z), seg=6, smooth=False)
    A.torus(0.65 * s, 0.06 * s, IRON, T(x, y + 0.78 * s, z) @ R(rx=math.pi / 2), seg=8, rseg=4, smooth=False)
    flame(A, x, y + 0.76 * s, z, s=1.05 * s)


def _add_wood_tower(A, x, y, z, h=11.0, w=4.4):
    """Tháp canh khung GỖ trên chân đá (4 góc theo ảnh lau-dai-ngoai.webp): cột chéo, sàn lửa lớn, mái gỗ nhỏ, cờ đỏ."""
    # Chân đá vững chãi chạm nền
    A.box(w + 0.8, 3.0, w + 0.8, STONE, T(x, y + 1.5, z))
    A.box(w + 1.0, 0.42, w + 1.0, STONE_CAP, T(x, y + 3.05, z))
    deck_y = y + h
    # 4 cột gỗ chéo nghiêng từ bệ đá lên sàn trên
    for sx in (-1, 1):
        for sz in (-1, 1):
            A.tube([(x + sx * w * 0.44, y + 3.0, z + sz * w * 0.44),
                    (x + sx * w * 0.34, deck_y, z + sz * w * 0.34)],
                   [0.26, 0.22], DARK_WOOD, rseg=5, smooth=False)
            # Thanh giằng chữ X hai mặt
            A.tube([(x + sx * w * 0.42, y + 3.5, z - sz * w * 0.40),
                    (x + sx * w * 0.35, deck_y - 0.8, z + sz * w * 0.34)],
                   0.12, WOOD, rseg=4, smooth=False)
    # Sàn trên + lan can gỗ + 4 cột đỡ mái gỗ nhỏ
    A.box(w + 0.4, 0.42, w + 0.4, WOOD, T(x, deck_y, z))
    for sx in (-1, 1):
        A.box(w + 0.4, 0.85, 0.20, DARK_WOOD, T(x, deck_y + 0.62, z + sx * w * 0.48))
        A.box(0.20, 0.85, w + 0.4, DARK_WOOD, T(x + sx * w * 0.48, deck_y + 0.62, z))
    # Lò lửa lớn trên sàn mở
    _add_brazier(A, x, deck_y + 0.22, z, s=1.22)
    # Cờ đỏ dọc treo mặt trước khung gỗ
    _add_banner(A, x, deck_y - 0.35, z + w * 0.44, width=1.65, height=5.4)
    # Cột cờ nhỏ góc tháp
    A.cyl(0.08, 0.10, 4.2, DARK_WOOD, T(x + w * 0.36, deck_y + 2.2, z + w * 0.36), seg=4)
    A.box(1.85, 0.88, 0.08, RED, T(x + w * 0.36 + 0.92, deck_y + 3.8, z + w * 0.36))


def _add_stone_tower(A, x, y, z, h=13.5, w=4.6):
    """Tháp đá cạnh đại sảnh (thêm chi tiết đá góc, đai sắt, răng cưa, lò lửa lớn đỉnh)."""
    top = y + h
    A.box(w + 0.8, 2.0, w + 0.8, BASALT_DEEP, T(x, y + 1.0, z))
    A.box(w, h, w, STONE, T(x, y + h * 0.5, z))
    for by in (y + 4.5, y + 9.0, top - 0.25):
        A.box(w + 0.45, 0.48, w + 0.45, STONE_CAP, T(x, by, z))
    for sx in (-1, 1):
        for sz in (-1, 1):
            A.box(0.55, h, 0.55, DARK_WOOD, T(x + sx * w * 0.48, y + h * 0.5, z + sz * w * 0.48))
        for k in (-1, 0, 1):
            A.box(0.72, 1.0, 0.72, STONE_LIGHT, T(x + sx * (w * 0.5 + 0.10), top + 0.55, z + k * 1.5))
    A.box(0.60, 1.6, 0.18, EMBER, T(x, top - 3.6, z + w * 0.5 + 0.05), flag='e0.6')
    _add_brazier(A, x, top + 0.10, z, s=1.25)
    _add_banner(A, x, y + h * 0.82, z + w * 0.5 + 0.22, width=1.6, height=5.4)


def _add_side_hall(A, x, y, z, w, h, d, ry=0.0):
    """Nhà phụ mái gỗ da bên ngoài sảnh."""
    M = T(x, y, z) @ R(ry=ry)
    A.box(w, h, d, DARK_WOOD, M @ T(0, h * 0.5, 0))
    A.box(w + 0.28, 0.34, d + 0.28, STONE_LIGHT, M @ T(0, 0.17, 0))
    A.cyl(0.26, max(w, d) * 0.68, 2.8, HIDE_DARK, M @ T(0, h + 1.35, 0) @ R(ry=math.pi / 4), seg=4, smooth=False)
    A.box(1.15, 1.45, 0.18, EMBER, M @ T(0, 1.15, d * 0.5 + 0.05), flag='e0.6')


def _add_guard(A, x, y, z):
    """Lính gác orc đứng dọc cầu thang."""
    A.box(0.55, 0.90, 0.42, 0x455a30, T(x, y + 0.95, z))
    A.box(0.45, 0.52, 0.35, DARK_WOOD, T(x, y + 0.26, z))
    A.ico(0.26, SKIN, T(x, y + 1.62, z), sub=0, smooth=False)
    A.box(0.78, 0.28, 0.46, DARK_RED, T(x, y + 1.30, z))
    A.cyl(0.04, 0.05, 2.65, DARK_WOOD, T(x + 0.38, y + 1.35, z + 0.12), seg=4)
    A.cyl(0.01, 0.10, 0.40, 0xb0b4ba, T(x + 0.38, y + 2.82, z + 0.12), seg=4)


def _build_hollow_hall_shell(A):
    """Vỏ RỖNG đại sảnh MỚI (vòng 44): x ∈ [-10, 10], z ∈ [-18, 1.2], y ∈ [9.7, 27.0] HOÀN TOÀN TRỐNG."""
    h = HALL_YC - HALL_Y0  # 17.3 m
    ym = HALL_Y0 + h * 0.5  # 18.35 m
    z_len = HALL_Z_FRONT_OUT - HALL_Z_BACK_OUT  # 21.0 m
    z_mid = (HALL_Z_BACK_OUT + HALL_Z_FRONT_OUT) * 0.5  # -8.4 m

    # 1. Tường hông trái/phải dày 0.9 m (|x| = 10.0..10.9) + 5 cửa sổ hẹp cao (1.0×6.0, y 17..23)
    for sx in (-1, 1):
        wx = sx * (HALL_X_IN + HALL_T * 0.5)
        A.box(HALL_T, WIN_Y0 - HALL_Y0, z_len, BASALT, T(wx, (HALL_Y0 + WIN_Y0) * 0.5, z_mid))
        A.box(HALL_T, HALL_YC - WIN_Y1, z_len, BASALT, T(wx, (WIN_Y1 + HALL_YC) * 0.5, z_mid))
        spans = [
            (HALL_Z_BACK_OUT, WIN_ZS[0] - WIN_HW),
            (WIN_ZS[0] + WIN_HW, WIN_ZS[1] - WIN_HW),
            (WIN_ZS[1] + WIN_HW, WIN_ZS[2] - WIN_HW),
            (WIN_ZS[2] + WIN_HW, WIN_ZS[3] - WIN_HW),
            (WIN_ZS[3] + WIN_HW, WIN_ZS[4] - WIN_HW),
            (WIN_ZS[4] + WIN_HW, HALL_Z_FRONT_OUT),
        ]
        for z0, z1 in spans:
            A.box(HALL_T, WIN_Y1 - WIN_Y0, z1 - z0, STONE, T(wx, (WIN_Y0 + WIN_Y1) * 0.5, (z0 + z1) * 0.5))
        # Gờ chân tường, gờ đỉnh & trụ áp tường góc + giữa mặt tường hông (vòng 45)
        A.box(0.42, 0.95, z_len + 0.3, BASALT_DARK, T(sx * (HALL_X_OUT + 0.18), HALL_Y0 + 0.475, z_mid))
        A.box(0.36, 0.55, z_len + 0.3, STONE_CAP, T(sx * (HALL_X_OUT + 0.16), HALL_YC - 0.25, z_mid))
        for pz in (-18.4, -13.5, -9.5, -5.5, -1.5, 1.8):
            A.box(0.62, h, 0.92, STONE_LIGHT, T(sx * (HALL_X_OUT + 0.28), ym, pz))
        # Mạch đá khối lớn so le nhô 0.05 m dọc tường hông
        for row in range(6):
            ry_b = HALL_Y0 + 1.55 + row * 1.25
            for col in range(5):
                bz_m = -16.8 + col * 3.9 + (1.6 if row % 2 else 0.0)
                if bz_m > 0.6:
                    continue
                A.box(0.08, 1.08, 2.55, STONE_LIGHT if (row + col) % 2 == 0 else STONE,
                      T(sx * (HALL_X_OUT + 0.04), ry_b, bz_m))
        # Khung đá (mép trong bằng mặt tường |x|=10.0) + ánh lửa e0.6 ở đáy mỗi lỗ cửa sổ (KHÔNG chặn lỗ)
        for wz in WIN_ZS:
            A.box(HALL_T + 0.16, 0.32, WIN_HW * 2.0 + 0.52, STONE_CAP, T(wx + sx * 0.09, WIN_Y0 - 0.14, wz))
            A.box(HALL_T + 0.16, 0.32, WIN_HW * 2.0 + 0.52, STONE_CAP, T(wx + sx * 0.09, WIN_Y1 + 0.14, wz))
            for ws in (-1, 1):
                A.box(HALL_T + 0.14, WIN_Y1 - WIN_Y0, 0.24, STONE_LIGHT, T(wx + sx * 0.08, (WIN_Y0 + WIN_Y1) * 0.5, wz + ws * (WIN_HW + 0.12)))
            A.box(0.22, 0.38, WIN_HW * 1.6, EMBER, T(wx, WIN_Y0 + 0.20, wz), flag='e0.6')

    # 2. Tường sau đại sảnh (z = -18.9..-18.0) + mạch đá so le (vòng 45)
    A.box(HALL_X_OUT * 2.0, h, HALL_T, BASALT, T(0, ym, HALL_Z_BACK_IN - HALL_T * 0.5))
    A.box(HALL_X_OUT * 2.0 + 0.4, 0.90, 0.42, BASALT_DARK, T(0, HALL_Y0 + 0.45, HALL_Z_BACK_OUT - 0.18))
    for px in (-10.35, -5.0, 0.0, 5.0, 10.35):
        A.box(0.98, h, 0.52, STONE_LIGHT, T(px, ym, HALL_Z_BACK_OUT - 0.24))
    for row in range(6):
        ry_b = HALL_Y0 + 1.6 + row * 2.4
        for col in range(4):
            bx_b = -7.5 + col * 5.0 + (1.2 if row % 2 else -1.2)
            if abs(bx_b) > 9.4:
                continue
            A.box(2.8, 1.4, 0.08, STONE_LIGHT if (row + col) % 2 == 0 else STONE,
                  T(bx_b, ry_b, HALL_Z_BACK_OUT - 0.04))

    # 3. Tường trước đại sảnh (z = 1.2..2.1), MỞ THÔNG CỬA CHÍNH 6×9 (x ∈ [-3, 3], y ∈ [9.7, 18.7])
    fz = HALL_Z_FRONT_IN + HALL_T * 0.5  # 1.65
    side_w = HALL_X_OUT - DOOR_HW  # 7.9
    for sx in (-1, 1):
        A.box(side_w, h, HALL_T, BASALT, T(sx * (DOOR_HW + side_w * 0.5), ym, fz))
        # Mạch đá khối lớn so le nhô 0.05 m trên mặt tiền đại sảnh (vòng 45)
        for row in range(8):
            ry_f = HALL_Y0 + 1.2 + row * 1.85
            if ry_f > HALL_YC - 1.2:
                continue
            for col in range(2):
                bx_f = sx * (4.6 + col * 3.1 + (0.8 if row % 2 else 0.0))
                if abs(bx_f) > 9.5:
                    continue
                A.box(2.45, 1.55, 0.08, STONE_LIGHT if (row + col) % 2 == 0 else STONE,
                      T(bx_f, ry_f, HALL_Z_FRONT_OUT + 0.04))
        # Trụ áp tường đá góc & giữa mặt tiền
        A.box(1.15, h, 0.65, STONE_LIGHT, T(sx * 10.35, ym, HALL_Z_FRONT_OUT + 0.28))
        # Trụ đá kẹp cửa chính + giá đuốc lửa hai bên cửa (vòng 45)
        A.box(1.35, DOOR_TOP - HALL_Y0 + 1.1, 1.35, STONE_LIGHT,
              T(sx * (DOOR_HW + 0.68), (HALL_Y0 + DOOR_TOP) * 0.5 + 0.55, HALL_Z_FRONT_OUT + 0.42))
        A.cyl(0.08, 0.06, 1.35, DARK_IRON, T(sx * 3.95, 12.8, HALL_Z_FRONT_OUT + 1.05), seg=5)
        A.box(0.18, 0.16, 0.58, DARK_IRON, T(sx * 3.95, 12.25, HALL_Z_FRONT_OUT + 0.78))
        flame(A, sx * 3.95, 13.52, HALL_Z_FRONT_OUT + 1.05, s=0.62)
        _add_brazier(A, sx * 4.65, HALL_Y0, HALL_Z_FRONT_OUT + 1.45, s=0.88)
    # Gờ chân mặt tiền
    A.box(HALL_X_OUT * 2.0 + 0.4, 0.90, 0.42, BASALT_DARK, T(0, HALL_Y0 + 0.45, HALL_Z_FRONT_OUT + 0.18))
    lintel_h = HALL_YC - DOOR_TOP  # 8.3
    A.box(DOOR_HW * 2.0, lintel_h, HALL_T, BASALT, T(0, DOOR_TOP + lintel_h * 0.5, fz))
    # Dầm gỗ + vòm đá nhiều viên + đá khoá chạm sọ trên đỉnh cửa chính (vòng 45)
    A.box(7.6, 0.85, 1.45, WOOD, T(0, DOOR_TOP + 0.42, HALL_Z_FRONT_OUT + 0.42))
    arch_pts = [(math.cos(math.pi * i / 8) * 3.15, DOOR_TOP - 1.5 + math.sin(math.pi * i / 8) * 1.65, HALL_Z_FRONT_OUT + 0.52)
                for i in range(9)]
    A.tube(arch_pts, 0.46, STONE_CAP, rseg=5, smooth=False, caps=True)
    for i in (1, 3, 5, 7):
        a = math.pi * (i / 8)
        A.box(0.62, 0.72, 0.58, STONE_LIGHT,
              T(math.cos(a) * 3.22, DOOR_TOP - 1.5 + math.sin(a) * 1.72, HALL_Z_FRONT_OUT + 0.56) @ R(rz=a - math.pi / 2))
    A.box(1.18, 1.32, 0.82, STONE_CAP, T(0, DOOR_TOP + 0.35, HALL_Z_FRONT_OUT + 0.65))
    A.ico(0.42, IVORY, T(0, DOOR_TOP + 0.42, HALL_Z_FRONT_OUT + 1.05) @ S(0.95, 1.05, 0.78), sub=0, smooth=False)
    A.box(0.36, 0.28, 0.26, BONE_DARK, T(0, DOOR_TOP + 0.14, HALL_Z_FRONT_OUT + 1.05))
    for sx in (-1, 1):
        A.box(0.14, 0.14, 0.12, SOCKET, T(sx * 0.16, DOOR_TOP + 0.44, HALL_Z_FRONT_OUT + 1.32))

    # 4. Mái đỏ 2 tầng đặt HOÀN TOÀN trên y = 27.0 hoặc ngoài |x| ≥ 10.9
    for sx in (-1, 1):
        A.box(3.4, 0.48, z_len + 0.6, ROOF_RED, T(sx * 12.1, 26.25, z_mid) @ R(rz=-sx * 0.46))
        for kz in (-16.8, -12.6, -8.4, -4.2, 0.0):
            A.box(3.55, 0.56, 0.34, DARK_WOOD, T(sx * 12.1, 26.40, kz) @ R(rz=-sx * 0.46))
        A.box(12.6, 0.62, z_len + 0.8, ROOF_RED, T(sx * 5.6, 29.85, z_mid) @ R(rz=-sx * 0.50))
        for kz in (-17.2, -13.0, -8.8, -4.6, -0.4, 1.8):
            A.box(12.8, 0.72, 0.38, ROOF_DARK, T(sx * 5.6, 30.05, kz) @ R(rz=-sx * 0.50))
    A.box(1.3, 0.95, z_len + 1.2, DARK_WOOD, T(0, 32.85, z_mid))
    A.box(22.2, 0.82, 1.25, STONE_CAP, T(0, HALL_YC + 0.35, fz + 0.30))
    # Đầu hồi mặt tiền cao
    for gw, gy, gh in ((18.2, 28.6, 2.6), (12.4, 30.9, 2.3), (6.4, 33.0, 2.0)):
        A.box(gw, gh, 1.05, BASALT, T(0, gy, fz + 0.30))
        A.box(gw + 0.45, 0.36, 1.22, STONE_CAP, T(0, gy + gh * 0.5, fz + 0.32))

    # 5. MẶT TIỀN ĐẠI SẢNH: CỤM 5 SỌ BÒ LỚN SỪNG DÀI + 3 CỜ ĐỎ DỌC DÀI
    _add_bull_skull(A, 0.0, 28.6, 2.75, scale=2.25, horns=True)
    for sx in (-1, 1):
        _add_bull_skull(A, sx * 5.4, 27.6, 2.75, scale=1.22, horns=True)
        _add_bull_skull(A, sx * 9.2, 26.2, 2.65, scale=0.88, horns=True)
    _add_banner(A, 0.0, 25.8, HALL_Z_FRONT_OUT + 0.68, width=3.0, height=5.8)
    for sx in (-1, 1):
        _add_banner(A, sx * 6.8, 25.2, HALL_Z_FRONT_OUT + 0.65, width=2.3, height=8.2)


def fortress_outer():
    """Dựng bề ngoài lâu đài vua orc (vòng 44), khớp lòng sảnh mới x±10, z -18..1.2, y 9.7..27."""
    A = Asset('fortress')

    # 1. NỀN ĐÁ NHIỀU BẬC (giữ chân 46×36, tầng trên cùng đúng y = 9.7, kéo ra sau z=-19 đỡ sảnh mới)
    A.box(46.0, 14.0, 36.0, BASALT_DEEP, T(0, -5.5, 0))
    A.box(44.0, 5.5, 36.0, BASALT, T(0, 0.75, -1.0))
    A.box(40.0, 3.5, 34.0, STONE, T(0, 4.5, -2.5))
    A.box(28.0, 3.8, 27.5, STONE_LIGHT, T(0, 7.8, -6.2))  # đỉnh đúng y = 9.7, z = -19.95..7.55

    # Sân thượng lát đá ô + vết nứt/rêu + thùng/giá vũ khí/chậu lửa (vòng 45)
    MOSS = 0x4f5a44
    for ix in range(-5, 6):
        for iz in range(2):
            tx, tz = ix * 2.45, 3.6 + iz * 2.55
            col_t = STONE_CAP if (ix + iz) % 2 == 0 else STONE
            A.box(2.28, 0.08, 2.38, col_t, T(tx, 9.72, tz))
    for (mx, mz, mw, md) in ((-8.6, 5.4, 1.2, 0.9), (9.2, 4.1, 1.4, 0.8), (-4.2, 6.2, 0.9, 0.7)):
        A.box(mw, 0.09, md, MOSS, T(mx, 9.73, mz) @ R(ry=0.3))
    # Giá vũ khí nhỏ hai bên sân thượng
    for sx in (-1, 1):
        wx, wz = sx * 9.8, 3.4
        for px_o in (-0.55, 0.55):
            A.box(0.14, 1.45, 0.14, DARK_WOOD, T(wx + px_o, 10.42, wz))
        A.box(1.25, 0.10, 0.12, WOOD, T(wx, 11.05, wz))
        for kx in (-0.35, 0.0, 0.35):
            A.cyl(0.03, 0.035, 2.25, WOOD, T(wx + kx, 10.82, wz + 0.10), seg=4)

    # 2. TƯỜNG THÀNH ĐÁ TO CÓ MẠCH, TRỤ ÁP TƯỜNG, MÉP GỜ, RĂNG CƯA
    for x in range(-20, 21, 3):
        if abs(x) < 4.8:
            continue
        A.box(2.95, 4.4, 1.55, STONE, T(x, 5.3, 16.2))
        A.box(3.05, 0.32, 1.75, STONE_CAP, T(x, 7.45, 16.2))
        A.box(1.18, 1.18, 1.62, STONE_CAP, T(x, 8.15, 16.2))
        if abs(x) % 6 == 0:
            A.box(0.85, 4.4, 0.55, BASALT_DARK, T(x, 5.3, 17.05))
            _add_banner(A, x, 6.8, 17.42, width=1.40, height=4.0)
        A.box(2.95, 4.8, 1.55, BASALT, T(x, 5.5, -19.2))
        A.box(1.18, 1.18, 1.62, STONE_LIGHT, T(x, 8.45, -19.2))
    for z in range(-18, 16, 3):
        for sx in (-1, 1):
            A.box(1.55, 4.6, 2.95, STONE, T(sx * 21.2, 5.4, z))
            A.box(1.75, 0.32, 3.05, STONE_CAP, T(sx * 21.2, 7.65, z))
            A.box(1.62, 1.18, 1.18, STONE_CAP, T(sx * 21.2, 8.32, z))
            if abs(z) % 6 == 0:
                A.box(0.55, 4.6, 0.85, BASALT_DARK, T(sx * 22.05, 5.4, z))
                _add_banner(A, sx * 22.42, 6.8, z, width=1.35, height=3.8, rot_y=sx * math.pi / 2)

    # 3. CỔNG NAM (z ≈ 16): frieze sọ nhỏ trên cổng + cửa song sắt nâng + lửa 2 bên (KHÔNG có sọ bò rời z=16.5)
    for sx in (-1, 1):
        A.box(2.8, 7.8, 3.2, STONE_LIGHT, T(sx * 5.2, 6.7, 16.0))
        A.box(3.1, 0.55, 3.4, STONE_CAP, T(sx * 5.2, 10.75, 16.0))
        _add_banner(A, sx * 5.2, 8.9, 17.75, width=1.50, height=4.6)
        _add_brazier(A, sx * 3.7, 3.5, 17.5, s=0.72)
    A.box(13.0, 1.65, 2.8, DARK_WOOD, T(0, 9.8, 16.0))
    # Frieze sọ nhỏ trên dầm cổng nam
    for sx_f in (-3.6, -2.4, -1.2, 0.0, 1.2, 2.4, 3.6):
        A.ico(0.28, IVORY, T(sx_f, 9.9, 17.52) @ S(1.0, 1.05, 0.72), sub=0, smooth=False)
        A.box(0.24, 0.20, 0.20, BONE_DARK, T(sx_f, 9.68, 17.52))
    # Cổng hầm tối + cửa song sắt nâng nửa chừng
    A.box(7.8, 5.6, 0.5, SOCKET, T(0, 5.7, 16.1))
    for px in (-2.8, -1.86, -0.93, 0.0, 0.93, 1.86, 2.8):
        A.box(0.14, 2.4, 0.14, DARK_IRON, T(px, 7.3, 17.05))
    for hy in (6.4, 7.3, 8.2):
        A.box(6.4, 0.14, 0.14, DARK_IRON, T(0, hy, 17.05))
    gate_arch = [(math.cos(math.pi * i / 8) * 3.9, 6.0 + math.sin(math.pi * i / 8) * 2.25, 17.25) for i in range(9)]
    A.tube(gate_arch, 0.44, STONE_CAP, rseg=5, smooth=False, caps=True)

    # 4. BỐN THÁP CANH GỖ TRÊN CHÂN ĐÁ + HAI THÁP ĐÁ CAO CẠNH SẢNH (dời ra ngoài x = ±14.2)
    _add_wood_tower(A, -20.5, 3.2, 15.5, h=11.0, w=4.4)
    _add_wood_tower(A, 20.5, 3.2, 15.5, h=11.0, w=4.4)
    _add_wood_tower(A, -20.5, 3.2, -18.2, h=12.5, w=4.4)
    _add_wood_tower(A, 20.5, 3.2, -18.2, h=12.5, w=4.4)
    _add_stone_tower(A, -14.2, 9.2, -7.5, h=14.2, w=4.6)
    _add_stone_tower(A, 14.2, 9.2, -7.5, h=14.2, w=4.6)

    # 5. VỎ ĐẠI SẢNH RỖNG PHÓNG TO
    _build_hollow_hall_shell(A)

    # 6. HAI NGÀ KHỔNG LỒ CONG RÕ HAI BÊN CỬA ĐẠI SẢNH (cao ~12.4 m, gốc Ø~1.6 m) + cặp ngà ngoài sân
    _add_tusk(A, -8.2, 9.2, 4.6, 12.4, 0.80, math.pi / 2, 2.95)
    _add_tusk(A, 8.2, 9.2, 4.6, 12.4, 0.80, -math.pi / 2, 2.95)
    _add_tusk(A, -11.0, 6.2, 11.4, 10.2, 0.68, math.pi / 2, 2.35)
    _add_tusk(A, 11.0, 6.2, 11.4, 10.2, 0.68, -math.pi / 2, 2.35)

    # 7. BẬC THANG ĐÁ RỘNG TỪ SÂN TRƯỚC LÊN NGƯỠNG CỬA ĐẠI SẢNH + LAN CAN ĐÁ + LÒ LỬA + THÙNG/HÒM
    for k in range(3):
        sy = 9.7 - k * 0.14
        sz = 2.8 + k * 1.15
        A.box(8.8, 0.35, 1.25, STONE_CAP if k % 2 else STONE_LIGHT, T(0, sy - 0.16, sz))
    for sx in (-1, 1):
        A.box(0.85, 1.25, 3.6, STONE_LIGHT, T(sx * 4.8, 10.05, 4.0))
        _add_brazier(A, sx * 5.2, 9.7, 7.2, s=0.92)
        _add_brazier(A, sx * 6.8, 6.25, 13.0, s=0.88)
        # Thùng/hòm gỗ trên sân thượng
        A.box(1.1, 0.95, 1.1, WOOD, T(sx * 10.2, 10.18, 6.2) @ R(ry=0.35))
        A.cyl(0.45, 0.42, 1.0, DARK_WOOD, T(sx * 11.4, 10.20, 5.8), seg=6)

    # 8. SẢNH PHỤ & LỀU DA ĐỎ (dời ra ngoài x ≥ 13.5 để không đè sảnh mới)
    _add_side_hall(A, -16.8, 6.2, 4.2, 6.8, 3.8, 5.2, math.pi / 6)
    _add_side_hall(A, 16.8, 6.2, 4.2, 6.8, 3.8, 5.2, -math.pi / 6)
    _add_side_hall(A, -16.2, 6.2, -13.2, 6.0, 3.4, 4.6, 0.0)
    _add_side_hall(A, 16.2, 6.2, -13.2, 6.0, 3.4, 4.6, 0.0)
    for tx, ty, tz in ((-18.0, 6.2, 10.4), (18.0, 6.2, 10.4)):
        A.cyl(0.08, 2.25, 4.5, HIDE_RED, T(tx, ty + 2.25, tz), seg=6, smooth=False)
        A.cyl(0.08, 0.10, 1.6, DARK_WOOD, T(tx, ty + 4.7, tz), seg=4)

    # 9. CẦU THANG ĐÁ 20 BẬC CHẠY XUỐNG NAM (giữ nguyên vị trí & độ dốc)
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
