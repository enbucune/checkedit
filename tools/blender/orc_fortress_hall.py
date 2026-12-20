# Đại sảnh bên trong lâu đài vua orc (pháo đài chúa) — tạo mới ở vòng 41.
# Hệ toạ độ asset local (mét, y lên, mặt tiền/cổng hướng +Z, gốc y = 0 ở chân nền; game nhân scale 0.92).
# Ranh giới lòng sảnh cố định: x ∈ [-8.0, 8.0], z ∈ [-12.0, 1.2], sàn y = 9.7, trần trong y = 22.0.
# Cửa chính mở thông ở z = 1.2, x ∈ [-2.5, 2.5], y ∈ [9.7, 16.7]. Thảm được phép thò ra ngưỡng cửa ≤ 0.5 m (z ≤ 1.7).
import math
from lib import Asset, T, R, S, TAU
from orc_fx import flame

# Bảng màu thống nhất với đấu trường orc và ảnh mẫu lau-dai-trong.webp
BASALT = 0x3b3532
BASALT_DARK = 0x2d2825
BASALT_LIGHT = 0x524a44
TRIM_LIGHT = 0x6b625a
WOOD = 0x5a3f2a
DARK_WOOD = 0x3b281c
ROPE = 0x5c3e26
IRON = 0x4a4a4e
DARK_IRON = 0x2b2b2e
IVORY = 0xe8dcc0
BONE_DARK = 0xc4b596
RED = 0xa3261e
DARK_RED = 0x6e1a14
GOLD = 0xd8a832
FUR = 0x6b4b32
SKIN = 0x5f7f34
SOCKET = 0x181210
EMBER = 0xffaa3b

# Mốc không gian lòng sảnh
Y0 = 9.7
YC = 22.0
X_HALF = 8.0
Z_BACK = -12.0
Z_FRONT = 1.2
DAIS_H = 3.5
Y_DAIS = Y0 + DAIS_H  # 13.2
DAIS_Z = -9.45


def _add_gold_emblem(A, cx, cy, cz, scale=1.0, rot_y=0.0, offset_z=0.032):
    """Biểu tượng orc vàng (khối thoi + sừng cong + mũi nhọn) gắn nổi trên mặt cờ đỏ."""
    M = T(cx, cy, cz) @ R(ry=rot_y) @ T(0, 0, offset_z) @ S(scale, scale, scale)
    # Thân biểu tượng chính
    A.box(0.36, 0.44, 0.04, GOLD, M @ R(rz=math.pi / 4))
    A.box(0.14, 0.78, 0.04, GOLD, M)
    A.box(0.56, 0.12, 0.04, GOLD, M @ T(0, 0.08, 0))
    # Hai nhánh sừng chữ V
    for sx in (-1, 1):
        A.box(0.10, 0.42, 0.04, GOLD, M @ T(sx * 0.28, 0.30, 0) @ R(rz=-sx * 0.48))
        A.box(0.09, 0.26, 0.04, GOLD, M @ T(sx * 0.22, -0.26, 0) @ R(rz=sx * 0.42))
    # Lõi tối nhỏ giữa biểu tượng
    A.box(0.14, 0.14, 0.05, DARK_RED, M @ R(rz=math.pi / 4))


def _add_banner(A, cx, top_y, cz, width, height, facing='z'):
    """Cờ đỏ rách răng cưa có thanh treo gỗ, viền tối và biểu tượng orc vàng."""
    rot_y = 0.0 if facing == 'z' else (math.pi / 2 if facing == 'x' else -math.pi / 2)
    M0 = T(cx, top_y, cz) @ R(ry=rot_y)
    # Thanh treo ngang + núm sắt
    A.cyl(0.05, 0.05, width + 0.32, DARK_WOOD, M0 @ R(rz=math.pi / 2), seg=6)
    for sx in (-1, 1):
        A.ico(0.075, IRON, M0 @ T(sx * (width * 0.5 + 0.16), 0, 0), sub=0, smooth=False)
    # Thân cờ liền
    body_h = height * 0.76
    A.box(width, body_h, 0.05, RED, M0 @ T(0, -0.06 - body_h * 0.5, 0))
    # Viền sẫm hai cạnh
    for sx in (-1, 1):
        A.box(width * 0.08, body_h, 0.06, DARK_RED, M0 @ T(sx * (width * 0.46), -0.06 - body_h * 0.5, 0))
    # 5 răng cưa rách phía dưới
    teeth_h = [0.24, 0.16, 0.28, 0.18, 0.22]
    tw = width / len(teeth_h)
    y_edge = -0.06 - body_h
    for i, th_frac in enumerate(teeth_h):
        tx = (i - 2) * tw
        th = height * th_frac
        A.box(tw * 0.92, th, 0.05, RED, M0 @ T(tx, y_edge - th * 0.5, 0))
        A.cyl(0.01, tw * 0.45, height * 0.06, DARK_RED,
              M0 @ T(tx, y_edge - th - height * 0.03, 0) @ R(rx=math.pi), seg=4, smooth=False)
    # Biểu tượng vàng chính giữa cờ
    _add_gold_emblem(A, cx, top_y - 0.06 - body_h * 0.46, cz,
                     scale=min(width, body_h) * 0.82, rot_y=rot_y)
    # Bản mặt sau của biểu tượng để nhìn rõ từ hai phía với cờ treo hông
    if facing in ('x', '-x'):
        _add_gold_emblem(A, cx, top_y - 0.06 - body_h * 0.46, cz,
                         scale=min(width, body_h) * 0.82, rot_y=rot_y + math.pi)


def _add_skull(A, x, y, z, scale=1.0, horns=False, rot_y=0.0):
    """Đầu lâu thú / bò có sừng low-poly hướng +Z (hoặc xoay rot_y)."""
    M = T(x, y, z) @ R(ry=rot_y) @ S(scale, scale, scale)
    A.ico(0.42, IVORY, M @ S(1.05, 0.90, 0.85), sub=1 if scale > 1.2 else 0, smooth=False)
    A.box(0.46, 0.34, 0.58, BONE_DARK, M @ T(0, -0.32, 0.28))
    for sx in (-1, 1):
        A.box(0.16, 0.16, 0.12, SOCKET, M @ T(sx * 0.18, 0.02, 0.32))
    A.box(0.10, 0.12, 0.10, SOCKET, M @ T(0, -0.22, 0.52))
    if horns:
        for sx in (-1, 1):
            pts = [
                (sx * 0.38, 0.14, -0.02),
                (sx * 0.92, 0.22, 0.06),
                (sx * 1.28, 0.58, 0.16),
                (sx * 1.12, 0.98, 0.24),
            ]
            A.tube(pts, [0.15, 0.11, 0.07, 0.02], IVORY, M=M, rseg=5, smooth=False, caps=True)


def _add_brazier(A, x, y, z, s=1.0, ped_h=0.95):
    """Lò lửa trên bệ đá + chậu sắt + ngọn lửa động flame()."""
    if ped_h > 0:
        A.box(0.96 * s, 0.20 * s, 0.96 * s, BASALT_DARK, T(x, y + 0.10 * s, z))
        A.box(0.76 * s, ped_h * s, 0.76 * s, BASALT_LIGHT, T(x, y + (0.20 + ped_h * 0.5) * s, z))
        A.box(0.92 * s, 0.16 * s, 0.92 * s, TRIM_LIGHT, T(x, y + (0.28 + ped_h) * s, z))
        top_y = y + (0.36 + ped_h) * s
    else:
        top_y = y
    # Chậu lửa sắt + 4 gai mép chậu
    A.cyl(0.56 * s, 0.32 * s, 0.42 * s, DARK_IRON, T(x, top_y + 0.21 * s, z), seg=8, smooth=False)
    A.torus(0.54 * s, 0.06 * s, IRON, T(x, top_y + 0.40 * s, z) @ R(rx=math.pi / 2), seg=8, rseg=4, smooth=False)
    flame(A, x, top_y + 0.36 * s, z, s=0.68 * s)


def _add_pillar(A, px, pz, side):
    """Cột đá lớn chịu lực có đai sắt, hoa văn xoắn ốc khắc, đầu cột và cờ đỏ biểu tượng vàng."""
    # Bệ chân cột nhiều bậc chạm sàn y = 9.7
    A.box(1.75, 0.45, 1.75, BASALT_DARK, T(px, Y0 + 0.225, pz))
    A.box(1.50, 0.75, 1.50, BASALT_LIGHT, T(px, Y0 + 0.825, pz))
    A.box(1.60, 0.18, 1.60, TRIM_LIGHT, T(px, Y0 + 1.28, pz))

    # Thân cột đá bát giác vươn tới vì kèo (y = 11.07..19.65)
    col_h = 8.60
    A.cyl(0.56, 0.68, col_h, BASALT, T(px, Y0 + 1.37 + col_h * 0.5, pz), seg=8, smooth=False)

    # 3 đai sắt có đinh tán
    for by, br in ((Y0 + 3.0, 0.68), (Y0 + 6.2, 0.64), (Y0 + 8.9, 0.60)):
        A.cyl(br, br, 0.28, DARK_IRON, T(px, by, pz), seg=8, smooth=False)
        for k in range(4):
            ang = k * math.pi / 2 + math.pi / 4
            A.box(0.11, 0.11, 0.11, IRON, T(px + math.cos(ang) * br, by, pz + math.sin(ang) * br))

    # Hoa văn xoắn ốc khắc nổi ở mặt hướng vào lòng sảnh
    in_x = px - side * 0.66
    ry_in = -math.pi / 2 if side > 0 else math.pi / 2
    spiral_pts = []
    for i in range(13):
        t = i / 12
        ang = t * TAU * 1.65
        rr = 0.08 + t * 0.34
        spiral_pts.append((math.cos(ang) * rr, math.sin(ang) * rr, 0.0))
    A.tube(spiral_pts, 0.045, TRIM_LIGHT, M=T(in_x, Y0 + 2.18, pz) @ R(ry=ry_in), rseg=4, smooth=False, caps=True)
    A.box(0.92, 0.92, 0.10, BASALT_DARK, T(px - side * 0.60, Y0 + 2.18, pz) @ R(ry=ry_in))

    # Đầu cột bậc cấp đỡ kèo trần (y = 19.65..20.5)
    A.box(1.52, 0.36, 1.52, BASALT_LIGHT, T(px, 19.85, pz))
    A.box(1.78, 0.42, 1.78, TRIM_LIGHT, T(px, 20.24, pz))

    # Cờ đỏ biểu tượng orc vàng treo hướng vào giữa sảnh
    _add_banner(A, px - side * 0.88, 17.85, pz, width=1.42, height=4.1, facing='-x' if side > 0 else 'x')


def _add_weapon_rack(A, x, z, rot_y):
    """Giá vũ khí gỗ kèm giáo & rìu đặt chạm sàn y = 9.7."""
    M = T(x, Y0, z) @ R(ry=rot_y)
    for sx in (-0.65, 0.65):
        A.box(0.14, 1.65, 0.12, DARK_WOOD, M @ T(sx, 0.825, 0))
        A.box(0.18, 0.14, 0.56, DARK_WOOD, M @ T(sx, 0.07, 0))
    for hy in (0.45, 1.25):
        A.box(1.42, 0.10, 0.10, WOOD, M @ T(0, hy, 0.06))
    # 3 giáo + 1 rìu dựng chéo
    for k, wx in enumerate((-0.42, -0.14, 0.14, 0.42)):
        A.cyl(0.032, 0.036, 2.35, WOOD, M @ T(wx, 1.18, 0.14) @ R(rx=-0.08), seg=5)
        if k == 3:
            A.box(0.32, 0.42, 0.06, IRON, M @ T(wx, 2.15, 0.06) @ R(rx=-0.08))
        else:
            A.cyl(0.008, 0.065, 0.34, 0xb2b8c0, M @ T(wx, 2.48, 0.04) @ R(rx=-0.08), seg=4)


def _add_long_table(A, x, z):
    """Bàn gỗ dài dọc hông sảnh + 2 ghế dài + tấm bản đồ đặt chạm sàn y = 9.7."""
    A.box(1.25, 0.12, 2.90, WOOD, T(x, Y0 + 0.88, z))
    for sx in (-0.48, 0.48):
        for sz in (-1.15, 1.15):
            A.box(0.14, 0.86, 0.14, DARK_WOOD, T(x + sx, Y0 + 0.43, z + sz))
    # Tấm bản đồ da trên bàn
    A.box(0.76, 0.03, 1.12, IVORY, T(x, Y0 + 0.96, z + 0.15) @ R(ry=0.12))
    # Ghế dài sát bàn về phía tường/lối đi
    A.box(0.42, 0.09, 2.40, DARK_WOOD, T(x + (0.86 if x < 0 else -0.86), Y0 + 0.48, z))
    for sz in (-0.95, 0.95):
        A.box(0.12, 0.46, 0.12, DARK_WOOD, T(x + (0.86 if x < 0 else -0.86), Y0 + 0.23, z + sz))


def _add_shield(A, x, y, z, rot_y, rot_x=-0.18):
    """Khiên tròn gỗ bọc sắt đặt tựa cột/tường."""
    M = T(x, y, z) @ R(ry=rot_y) @ R(rx=rot_x)
    A.cyl(0.56, 0.56, 0.09, WOOD, M @ R(rx=math.pi / 2), seg=10)
    A.torus(0.54, 0.06, IRON, M @ T(0, 0, 0.02), seg=10, rseg=4, smooth=False)
    A.cyl(0.03, 0.14, 0.16, IRON, M @ T(0, 0, 0.08) @ R(rx=math.pi / 2), seg=6, smooth=False)


def _add_guard(A, x, z, rot_y=0.0):
    """Lính gác orc đơn giản (theo mẫu orc_guard trong orcarena.py), đứng chạm sàn y = 9.7."""
    M = T(x, Y0, z) @ R(ry=rot_y)
    ARMOR = 0x4e3522
    FUR_DARK = 0x3b2a1c
    HAIR = 0x1a1614
    for sx in (-0.16, 0.16):
        A.cyl(0.11, 0.095, 0.78, ARMOR, M @ T(sx, 0.39, 0.0), seg=6)
    A.cyl(0.28, 0.38, 0.40, FUR_DARK, M @ T(0, 0.70, 0.0) @ S(1.06, 1.0, 0.78), seg=7)
    A.cyl(0.40, 0.27, 0.80, ARMOR, M @ T(0, 1.22, 0.0) @ S(1.12, 1.0, 0.72), seg=8)
    for sx in (-1, 1):
        A.sphere(0.19, FUR_DARK, M @ T(sx * 0.44, 1.50, 0.0) @ S(1.0, 0.78, 0.9), seg=6, rings=5)
        A.cyl(0.095, 0.085, 0.56, SKIN, M @ T(sx * 0.45, 1.24, 0.08) @ R(rx=-0.25), seg=6)
    A.sphere(0.24, SKIN, M @ T(0, 1.84, 0.05), seg=8, rings=6)
    A.cyl(0.12, 0.25, 0.20, DARK_IRON, M @ T(0, 1.98, 0.04), seg=8)
    A.cyl(0.045, 0.07, 0.34, HAIR, M @ T(0, 1.82, -0.20) @ R(rx=0.6), seg=5)
    for sx in (-1, 1):
        A.cyl(0.012, 0.028, 0.10, IVORY, M @ T(sx * 0.09, 1.72, 0.25) @ R(rx=-0.35), seg=4)
    # Giáo dài cầm tay
    A.cyl(0.032, 0.038, 2.55, WOOD, M @ T(0.52, 1.28, 0.18), seg=6)
    A.cyl(0.008, 0.075, 0.38, 0xb8bec6, M @ T(0.52, 2.66, 0.18), seg=4)


def _add_lantern(A, x, y_top, z, drop=2.2):
    """Đèn lồng sắt treo dây xích từ vì kèo trần."""
    y_lan = y_top - drop
    A.cyl(0.025, 0.025, drop, DARK_IRON, T(x, y_top - drop * 0.5, z), seg=4)
    A.box(0.46, 0.10, 0.46, DARK_IRON, T(x, y_lan + 0.28, z))
    A.box(0.42, 0.08, 0.42, DARK_IRON, T(x, y_lan - 0.28, z))
    for sx in (-0.18, 0.18):
        for sz in (-0.18, 0.18):
            A.box(0.05, 0.56, 0.05, IRON, T(x + sx, y_lan, z + sz))
    A.ico(0.16, EMBER, T(x, y_lan, z), sub=0, flag='e0.6', smooth=False)


def fortress_hall():
    """Dựng đại sảnh bên trong lâu đài vua orc (x ∈ [-8, 8], z ∈ [-12, 1.2], y ∈ [9.7, 22])."""
    A = Asset('fortressHall')

    # 1. SÀN ĐÁ LÁT Ô LỚN + 2 DẢI HOA VĂN CHỮ CHI + THẢM ĐỎ
    A.box(15.96, 0.16, 13.16, BASALT_DARK, T(0, Y0 - 0.08, -5.4))
    tile_cols = (BASALT, BASALT_LIGHT, 0x453f3a)
    for ix in range(8):
        for iz in range(6):
            tx = -7.0 + ix * 2.0
            tz = -10.8 + iz * 2.1
            if tz < -11.9 or tz > 1.1:
                continue
            A.box(1.88, 0.04, 1.98, tile_cols[(ix + iz) % len(tile_cols)], T(tx, Y0 + 0.015, tz))

    # 2 dải hoa văn chữ chi chạy dọc hai bên lối giữa (x = ±2.45)
    for sx in (-1, 1):
        bx = sx * 2.45
        A.box(0.68, 0.045, 7.6, BASALT_DARK, T(bx, Y0 + 0.02, -2.65))
        for k in range(11):
            kz = -6.15 + k * 0.70
            A.box(0.38, 0.055, 0.12, TRIM_LIGHT, T(bx, Y0 + 0.025, kz) @ R(ry=math.pi / 4 if k % 2 else -math.pi / 4))

    # Thảm đỏ hoàng gia từ ngưỡng cửa (thò ra tối đa 0.45 m tới z = 1.65) đến chân bậc thang
    A.box(2.35, 0.05, 8.15, RED, T(0, Y0 + 0.028, -2.42))
    for sx in (-1, 1):
        A.box(0.18, 0.054, 8.15, DARK_RED, T(sx * 1.12, Y0 + 0.029, -2.42))
        A.box(0.06, 0.058, 8.15, GOLD, T(sx * 0.98, Y0 + 0.030, -2.42))

    # 2 hàng cột đá (4 cột mỗi bên, tránh cửa sổ hông z = -10, -6.5, -3, 0.5)
    pillar_zs = (-11.05, -8.1, -4.7, -1.3)
    for sx in (-1, 1):
        for pz in pillar_zs:
            _add_pillar(A, sx * 5.25, pz, sx)

    # Lò lửa trên bệ đá giữa các cột dọc lối đi
    for sx in (-1, 1):
        for bz in (-6.4, -3.0):
            _add_brazier(A, sx * 4.55, Y0, bz, s=0.72, ped_h=0.95)

    # 3. CUỐI SẢNH: BỤC NGAI CAO 3.5 M + 10 BẬC THANG + NGAI + 2 CẶP NGÀ + XÀ SỌ BÒ + 3 CỜ ĐỎ LỚN
    # Khối bục ngai chạm sàn y = 9.7 đến y = 13.2
    A.box(15.92, DAIS_H, 2.52, BASALT, T(0, Y0 + DAIS_H * 0.5, -10.72))
    A.box(15.92, 0.22, 2.52, TRIM_LIGHT, T(0, Y_DAIS - 0.11, -10.70))

    # 10 bậc thang đá rộng 5.2 m (từ z = -6.45 lên z = -9.45)
    n_steps = 10
    step_rise = DAIS_H / n_steps
    step_run = 3.0 / n_steps
    for i in range(n_steps):
        sh = (i + 1) * step_rise
        sz = -6.45 - (i + 0.5) * step_run
        A.box(5.2, sh, step_run + 0.04, BASALT_LIGHT if i % 2 else BASALT, T(0, Y0 + sh * 0.5, sz))
        A.box(5.3, 0.07, 0.14, TRIM_LIGHT, T(0, Y0 + sh - 0.02, sz + step_run * 0.42))
        # Dải thảm đỏ phủ cả mặt ngang và mặt đứng từng bậc (liền mạch)
        A.box(2.2, 0.04, step_run + 0.06, RED, T(0, Y0 + sh + 0.015, sz))
        A.box(2.2, step_rise + 0.02, 0.05, RED, T(0, Y0 + sh - step_rise * 0.5, sz + step_run * 0.5 + 0.02))
    # Hai thành đá hai bên cầu thang
    for sx in (-1, 1):
        for i in range(n_steps):
            sh = (i + 1) * step_rise + 0.35
            sz = -6.45 - (i + 0.5) * step_run
            A.box(0.55, sh, step_run + 0.06, BASALT_DARK, T(sx * 2.88, Y0 + sh * 0.5, sz))
    # Thảm đỏ trên mặt bục ngai tới chân ngai
    A.box(2.35, 0.05, 1.8, RED, T(0, Y_DAIS + 0.025, -10.35))

    # Lò lửa hai bên bục ngai và hai bên chân thang
    for sx in (-1, 1):
        _add_brazier(A, sx * 3.65, Y_DAIS, -9.85, s=0.68, ped_h=0.55)
        _add_brazier(A, sx * 3.35, Y0, -6.55, s=0.66, ped_h=0.72)

    # Ngai đá xương phủ da lông thú
    ty = Y_DAIS
    tz_throne = -10.95
    A.box(2.4, 0.45, 1.85, BASALT_DARK, T(0, ty + 0.225, tz_throne))
    A.box(1.9, 0.65, 1.4, BASALT_LIGHT, T(0, ty + 0.77, tz_throne))
    # Da lông phủ mặt ghế & rủ xuống trước
    A.box(1.45, 0.14, 1.15, FUR, T(0, ty + 1.12, tz_throne + 0.12))
    A.box(1.18, 0.62, 0.14, FUR, T(0, ty + 0.78, tz_throne + 0.68))
    # Tay vịn đá chạm đầu thú
    for sx in (-1, 1):
        A.box(0.36, 0.72, 1.35, BASALT_LIGHT, T(sx * 0.96, ty + 1.15, tz_throne + 0.08))
        A.box(0.42, 0.34, 0.44, TRIM_LIGHT, T(sx * 0.96, ty + 1.50, tz_throne + 0.56))
    # Lưng ngai cao nhọn + xương ngà trang trí + sọ nhỏ đỉnh ngai
    A.box(1.72, 3.10, 0.42, BASALT, T(0, ty + 2.45, tz_throne - 0.52))
    A.box(1.10, 1.15, 0.36, BASALT_LIGHT, T(0, ty + 4.10, tz_throne - 0.52))
    A.cyl(0.04, 0.45, 0.92, TRIM_LIGHT, T(0, ty + 4.95, tz_throne - 0.52), seg=4, smooth=False)
    A.box(1.22, 1.85, 0.14, FUR, T(0, ty + 2.25, tz_throne - 0.28))
    _add_skull(A, 0, ty + 3.72, tz_throne - 0.22, scale=0.65, horns=True)

    # 2 cặp ngà lớn cong kẹp hai bên ngai
    for sx in (-1, 1):
        for (ox, oz, scale_h, spread) in ((2.15, -10.85, 4.4, 0.55), (3.15, -10.65, 3.6, 0.85)):
            A.box(0.72, 0.45, 0.72, BASALT_DARK, T(sx * ox, Y_DAIS + 0.225, oz))
            pts = [
                (sx * ox, Y_DAIS + 0.20, oz),
                (sx * (ox + spread * 0.65), Y_DAIS + scale_h * 0.35, oz + 0.28),
                (sx * (ox + spread * 0.35), Y_DAIS + scale_h * 0.72, oz + 0.42),
                (sx * (ox - spread * 0.65), Y_DAIS + scale_h, oz + 0.38),
            ]
            A.tube(pts, [0.34, 0.26, 0.16, 0.04], IVORY, rseg=6, smooth=False, caps=True)
            for pi in (1, 2):
                p = pts[pi]
                A.cyl(0.28 if pi == 1 else 0.18, 0.28 if pi == 1 else 0.18, 0.16, DARK_IRON,
                      T(p[0], p[1], p[2]) @ R(rz=-sx * 0.18), seg=6, smooth=False)

    # Xà gỗ ngang phía trên ngai + sọ bò lớn có sừng + 2 sọ nhỏ + 3 cờ đỏ lớn
    beam_y, beam_z = 18.85, -11.42
    A.cyl(0.28, 0.28, 15.6, DARK_WOOD, T(0, beam_y, beam_z) @ R(rz=math.pi / 2), seg=6)
    for sx in (-1, 1):
        A.box(0.42, 0.62, 0.52, ROPE, T(sx * 4.8, beam_y, beam_z))
    _add_skull(A, 0, beam_y - 0.15, beam_z + 0.42, scale=1.85, horns=True)
    for sx in (-1, 1):
        _add_skull(A, sx * 2.55, beam_y - 0.55, beam_z + 0.34, scale=0.88, horns=False)
    # 3 cờ đỏ lớn rủ dưới xà gỗ sau ngai
    _add_banner(A, 0.0, beam_y - 0.22, -11.68, width=2.55, height=4.4, facing='z')
    for sx in (-1, 1):
        _add_banner(A, sx * 2.55, beam_y - 0.22, -11.68, width=1.35, height=3.2, facing='z')

    # 4. TRẦN: HỆ VÌ KÈO GỖ CHỮ A BUỘC DÂY + SỌ THÚ ĐẦU XÀ + ĐÈN LỒNG TREO
    ridge_y = 21.62
    A.cyl(0.24, 0.24, 13.0, DARK_WOOD, T(0, ridge_y, -5.4) @ R(rx=math.pi / 2), seg=6)
    for pz in pillar_zs:
        # Dầm ngang kèo (collar tie) ở y = 19.25
        A.box(10.8, 0.36, 0.38, WOOD, T(0, 19.25, pz))
        # Hai thanh kèo chéo chữ A từ đầu cột/tường lên xà nóc
        for sx in (-1, 1):
            A.tube([(sx * 7.85, 18.2, pz), (sx * 5.25, 19.95, pz), (0, ridge_y, pz)],
                   0.24, DARK_WOOD, rseg=5, smooth=False, caps=True)
            # Nút dây buộc khớp xà
            A.box(0.46, 0.46, 0.46, ROPE, T(sx * 5.25, 19.85, pz))
            # Sọ thú nhỏ gắn mặt trước thanh kèo
            _add_skull(A, sx * 2.55, 19.25, pz + 0.28, scale=0.48, horns=False)
        A.box(0.48, 0.48, 0.48, ROPE, T(0, ridge_y - 0.1, pz))

    # 4 đèn lồng sắt treo từ xà ngang trần
    for lx in (-2.4, 2.4):
        for lz in (-4.7, -1.3):
            _add_lantern(A, lx, 19.05, lz, drop=2.15)

    # 5. HAI BÊN: BAN CÔNG GỖ TẦNG LỬNG (y = 14.0) + GIÁ VŨ KHÍ + BÀN GỖ DÀI + KHIÊN TRÒN
    for sx in (-1, 1):
        bx_in = sx * 6.08
        bx_mid = sx * 7.02
        # Mặt sàn ban công sát tường ngoài x = ±8.0
        A.box(1.88, 0.24, 12.8, WOOD, T(bx_mid, 14.0, -5.4))
        A.box(0.24, 0.32, 12.8, DARK_WOOD, T(bx_in, 13.86, -5.4))
        # Lan can gỗ (tay vịn + trụ dọc)
        A.box(0.16, 0.14, 12.8, DARK_WOOD, T(bx_in + sx * 0.05, 15.05, -5.4))
        for rz in (-11.1, -8.1, -6.4, -4.7, -3.0, -1.3, 0.6):
            A.box(0.14, 1.05, 0.14, DARK_WOOD, T(bx_in + sx * 0.05, 14.55, rz))
        # Consol gỗ chéo đỡ ban công vào tường
        for sz in (-8.1, -4.7, -1.3):
            A.tube([(sx * 7.9, 12.45, sz), (bx_in + sx * 0.05, 13.88, sz)], 0.16, DARK_WOOD, rseg=4, smooth=False)

        # Giá vũ khí dọc tường dưới ban công
        for wz in (-3.35, -0.35):
            _add_weapon_rack(A, sx * 7.25, wz, -math.pi / 2 if sx > 0 else math.pi / 2)

        # Bàn gỗ dài + ghế dài + bản đồ
        _add_long_table(A, sx * 6.65, -5.95)

        # 2 khiên tròn tựa chân cột
        _add_shield(A, sx * 4.55, Y0 + 0.54, -1.95, rot_y=-sx * math.pi / 2 + 0.25)
        _add_shield(A, sx * 6.08, Y0 + 0.54, -4.35, rot_y=-sx * math.pi / 2 - 0.18)

    # 6. 2 LÍNH GÁC ORC ĐỨNG CẠNH CỬA TRONG (tránh khe cửa x ∈ [-2.5, 2.5])
    for sx in (-1, 1):
        _add_guard(A, sx * 3.15, 0.25, rot_y=0.0 if sx < 0 else 0.0)

    return A
