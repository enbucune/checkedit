# Đại sảnh bên trong lâu đài vua orc (vòng 44) — phóng to theo ảnh mẫu lau-dai-trong.webp.
# Ranh giới lòng sảnh MỚI: x ∈ [-10.0, 10.0], z ∈ [-18.0, 1.2], sàn y = 9.7, trần trong y = 27.0.
# Cửa chính mở thông z = 1.2..2.1, x ∈ [-3.0, 3.0], y ∈ [9.7, 18.7]. Không đặt gì ngoài lòng sảnh.
import math
from lib import Asset, T, R, S, TAU
from orc_fx import flame

BASALT = 0x3b3532
BASALT_DARK = 0x2c2724
BASALT_MID = 0x4d4640
BASALT_LIGHT = 0x625a52
STONE_TRIM = 0x766c62
WOOD = 0x5a3f2a
DARK_WOOD = 0x3b281c
ROPE = 0x5c3e26
IRON = 0x4c4d52
DARK_IRON = 0x2b2b2e
IVORY = 0xd6c39e
IVORY_WARM = 0xc2a87e
BONE_DARK = 0x9c8462
BONE_STAIN = 0x7d684a
RED = 0x9c221a
DARK_RED = 0x661611
GOLD = 0xdba934
FUR_WHITE = 0xe4ddd0
FUR_SHADOW = 0xc4baaa
SKIN = 0x5f7f34
SOCKET = 0x181210
EMBER = 0xff9a30

Y0 = 9.7
YC = 27.0
DAIS_H = 6.5
Y_DAIS = Y0 + DAIS_H  # 16.2
PILLAR_ZS = (-16.5, -13.5, -9.5, -5.5, -1.5)


def _add_gold_emblem(A, cx, cy, cz, scale=1.0, rot_y=0.0, offset_z=0.036):
    """Biểu tượng orc vàng nổi trên mặt cờ đỏ."""
    M = T(cx, cy, cz) @ R(ry=rot_y) @ T(0, 0, offset_z) @ S(scale, scale, scale)
    A.box(0.36, 0.44, 0.04, GOLD, M @ R(rz=math.pi / 4))
    A.box(0.14, 0.80, 0.04, GOLD, M)
    A.box(0.58, 0.12, 0.04, GOLD, M @ T(0, 0.08, 0))
    for sx in (-1, 1):
        A.box(0.10, 0.44, 0.04, GOLD, M @ T(sx * 0.28, 0.30, 0) @ R(rz=-sx * 0.48))
        A.box(0.09, 0.26, 0.04, GOLD, M @ T(sx * 0.22, -0.26, 0) @ R(rz=sx * 0.42))
    A.box(0.14, 0.14, 0.05, DARK_RED, M @ R(rz=math.pi / 4))


def _add_banner(A, cx, top_y, cz, width, height, facing='z'):
    """Cờ đỏ rách răng cưa treo trên thanh ngang có biểu tượng orc vàng rõ."""
    rot_y = 0.0 if facing == 'z' else (math.pi / 2 if facing == 'x' else -math.pi / 2)
    M0 = T(cx, top_y, cz) @ R(ry=rot_y)
    A.cyl(0.06, 0.06, width + 0.38, DARK_WOOD, M0 @ R(rz=math.pi / 2), seg=5)
    for sx in (-1, 1):
        A.ico(0.085, IRON, M0 @ T(sx * (width * 0.5 + 0.19), 0, 0), sub=0, smooth=False)
    body_h = height * 0.76
    A.box(width, body_h, 0.06, RED, M0 @ T(0, -0.06 - body_h * 0.5, 0))
    for sx in (-1, 1):
        A.box(width * 0.09, body_h, 0.07, DARK_RED, M0 @ T(sx * width * 0.46, -0.06 - body_h * 0.5, 0))
    y_edge = -0.06 - body_h
    teeth_h = (0.24, 0.14, 0.28, 0.16, 0.22)
    tw = width / len(teeth_h)
    for i, f in enumerate(teeth_h):
        tx = (i - 2) * tw
        th = height * f
        A.box(tw * 0.90, th, 0.06, RED, M0 @ T(tx, y_edge - th * 0.5, 0))
        A.cyl(0.015, tw * 0.44, height * 0.06, DARK_RED,
              M0 @ T(tx, y_edge - th - height * 0.03, 0) @ R(rx=math.pi), seg=4, smooth=False)
    sc = min(width, body_h) * 0.80
    _add_gold_emblem(A, cx, top_y - 0.06 - body_h * 0.46, cz, scale=sc, rot_y=rot_y, offset_z=0.045)
    if facing in ('x', '-x'):
        _add_gold_emblem(A, cx, top_y - 0.06 - body_h * 0.46, cz, scale=sc, rot_y=rot_y + math.pi, offset_z=0.045)


def _add_bull_skull(A, x, y, z, scale=1.0, horns=True, rot_y=0.0, tilt_x=18.0):
    """Đầu lâu bò rừng giải phẫu thật (vòng 50): trán vát, gò má bạnh, hốc mắt sâu nghiêng,
    mõm dài thuôn nhọn có vệt nâu xương cũ, sừng cong rộng đầu sậm + đai sắt."""
    M = T(x, y, z) @ R(ry=rot_y, rx=math.radians(tilt_x)) @ S(scale, scale, scale)
    M_F = M @ T(0, 0.42, 0.14) @ R(rx=math.radians(22))
    # Hộp sọ sau & gờ chẩm
    A.box(1.55, 0.88, 0.86, BONE_DARK, M @ T(0, 0.16, -0.32), bevel=0.08)
    A.box(1.92, 0.36, 0.56, IVORY_WARM, M @ T(0, 0.62, -0.34), bevel=0.06)
    # Tấm trán vát có vệt nứt/nâu giữa trán
    A.box(1.62, 0.30, 1.15, IVORY, M_F, bevel=0.05)
    A.box(0.32, 0.33, 1.02, BONE_STAIN, M_F @ T(0, 0.02, 0.02))
    for sx in (-1, 1):
        # Gờ lông mày chéo xuống hốc mắt sâu
        A.box(0.46, 0.24, 0.98, BONE_DARK, M_F @ T(sx * 0.72, -0.06, -0.02) @ R(rz=-sx * 0.34))
        Me = M @ T(sx * 0.72, 0.06, 0.36) @ R(ry=sx * math.radians(32), rx=math.radians(10))
        A.ico(0.32, SOCKET, Me @ S(0.88, 1.12, 0.58), sub=1, smooth=False)
        A.box(0.58, 0.13, 0.28, IVORY_WARM, Me @ T(0, 0.30, 0.04))
        A.box(0.54, 0.12, 0.24, BONE_DARK, Me @ T(0, -0.29, 0.03))
        # Gò má hẹp chạy xuống xương hàm trên
        A.box(0.24, 0.26, 0.94, BONE_DARK, M @ T(sx * 0.74, -0.24, -0.04) @ R(ry=sx * 0.22))
        A.box(0.28, 0.42, 1.18, BONE_DARK, M @ T(sx * 0.40, -0.32, 0.88) @ R(ry=-sx * 0.24, rx=0.22))
        # Hốc mũi sâu tối
        A.box(0.16, 0.28, 0.18, SOCKET, M @ T(sx * 0.14, -0.66, 1.62))
    # Sống mũi dài thuôn nhọn có vệt nâu xương
    M_N = M @ T(0, -0.10, 0.96) @ R(rx=math.radians(34))
    A.box(0.68, 0.28, 1.28, IVORY, M_N, bevel=0.05)
    A.box(0.28, 0.22, 1.24, BONE_STAIN, M_N @ T(0, 0.10, 0.02))
    A.box(0.52, 0.24, 0.96, BONE_DARK, M @ T(0, -0.74, 1.16))
    for tx in (-0.18, 0.0, 0.18):
        A.box(0.10, 0.16, 0.10, IVORY_WARM, M @ T(tx, -0.88, 1.54))
    if horns:
        for sx in (-1, 1):
            pts, rads = [], []
            for i in range(9):
                t = i / 8
                ang = t * math.radians(122)
                hx = sx * (0.86 + 2.25 * math.sin(ang * 0.86) + 0.12 * t)
                hy = 0.46 + 1.85 * (1.0 - math.cos(ang)) * 0.72 + 0.30 * (t ** 2)
                hz = -0.06 + 0.42 * math.sin(t * math.pi * 0.75)
                pts.append((hx, hy, hz))
                rads.append(0.32 * (1.0 - 0.88 * (t ** 1.08)))
            A.tube(pts, rads, IVORY_WARM, M=M, rseg=7, smooth=True, caps=True)
            A.tube([pts[6], pts[8]], [rads[6] * 1.03, rads[8] * 1.05], 0x4f4130, M=M, rseg=7, smooth=True, caps=True)
            p_b = pts[2]
            A.cyl(rads[2] * 1.14, rads[2] * 1.14, 0.16, DARK_IRON,
                  M @ T(p_b[0], p_b[1], p_b[2]) @ R(rz=-sx * 1.38), seg=7, smooth=False)


def _add_brazier(A, x, y, z, s=1.0, ped_h=2.0):
    """Lò lửa trên bệ đá cao (~2 m dọc lối giữa) + lửa to hơn dùng flame()."""
    if ped_h > 0:
        A.box(1.18 * s, 0.28 * s, 1.18 * s, BASALT_DARK, T(x, y + 0.14 * s, z))
        A.box(0.88 * s, ped_h * s, 0.88 * s, BASALT_MID, T(x, y + (0.28 + ped_h * 0.5) * s, z))
        A.box(1.08 * s, 0.22 * s, 1.08 * s, STONE_TRIM, T(x, y + (0.39 + ped_h) * s, z))
        top_y = y + (0.50 + ped_h) * s
    else:
        top_y = y
    A.cyl(0.68 * s, 0.40 * s, 0.52 * s, DARK_IRON, T(x, top_y + 0.26 * s, z), seg=8, smooth=False)
    A.torus(0.66 * s, 0.07 * s, IRON, T(x, top_y + 0.50 * s, z) @ R(rx=math.pi / 2), seg=8, rseg=4, smooth=False)
    flame(A, x, top_y + 0.45 * s, z, s=0.95 * s)


def _add_square_pillar(A, px, pz, side):
    """Cột đá khối VUÔNG lớn (~2.2 m), xếp tảng có mạch, đai gỗ/sắt, xoắn ốc khắc lớn, cờ đỏ vàng."""
    # Bệ chân cột bậc cấp chạm y = 9.7
    A.box(2.55, 0.55, 2.55, BASALT_DARK, T(px, Y0 + 0.275, pz))
    A.box(2.35, 0.85, 2.35, BASALT_MID, T(px, Y0 + 0.975, pz))
    A.box(2.48, 0.22, 2.48, STONE_TRIM, T(px, Y0 + 1.50, pz))

    # Thân cột vuông 2.15×2.15 m ghép từng tảng đá có mạch sáng/tối (y = 11.1..24.4)
    block_h = 2.2
    for bi in range(6):
        by = Y0 + 1.6 + bi * block_h + block_h * 0.5
        col = BASALT if bi % 2 == 0 else BASALT_MID
        A.box(2.12, block_h - 0.06, 2.12, col, T(px, by, pz), bevel=0.05)
        A.box(2.18, 0.09, 2.18, BASALT_DARK, T(px, by - block_h * 0.48, pz))

    # Đai gỗ + đai sắt gia cố
    for by in (14.4, 18.8, 22.8):
        A.box(2.28, 0.34, 2.28, DARK_WOOD, T(px, by, pz))
        A.box(2.34, 0.16, 2.34, DARK_IRON, T(px, by, pz))

    # Hoa văn xoắn ốc khắc LỚN mặt hướng vào sảnh
    in_x = px - side * 1.12
    ry_in = -math.pi / 2 if side > 0 else math.pi / 2
    spiral = [(math.cos(i / 14 * TAU * 1.75) * (0.12 + i / 14 * 0.62),
               math.sin(i / 14 * TAU * 1.75) * (0.12 + i / 14 * 0.62), 0.0)
              for i in range(15)]
    A.box(1.52, 1.52, 0.14, BASALT_DARK, T(px - side * 1.04, Y0 + 3.25, pz) @ R(ry=ry_in))
    A.tube(spiral, 0.075, STONE_TRIM, M=T(in_x, Y0 + 3.25, pz) @ R(ry=ry_in), rseg=4, smooth=False, caps=True)

    # Đầu cột bậc cấp đỡ kèo trần (y = 24.4..25.4)
    A.box(2.42, 0.42, 2.42, BASALT_LIGHT, T(px, 24.62, pz))
    A.box(2.68, 0.48, 2.68, STONE_TRIM, T(px, 25.08, pz))

    # Cờ đỏ biểu tượng orc vàng treo thanh ngang hướng vào giữa
    _add_banner(A, px - side * 1.24, 21.8, pz, width=1.65, height=4.9, facing='-x' if side > 0 else 'x')


def _add_giant_tusk(A, x0, y0, z0, side, height=6.4, base_r=0.58, inward=2.05):
    """Ngà khổng lồ màu ngà ấm, thuôn nhọn rõ dần, cong mạnh vào trong ôm lấy ngai + bệ đá + 3 đai sắt."""
    pts = []
    rads = []
    segs = 11
    arc = math.radians(78.0)
    for i in range(segs + 1):
        t = i / segs
        theta = t * arc
        px = x0 - side * inward * ((1.0 - math.cos(theta)) / (1.0 - math.cos(arc))) ** 1.12 + side * 0.24 * math.sin(t * math.pi)
        py = y0 + height * (math.sin(theta) / math.sin(arc))
        pz = z0 + 0.45 * math.sin(t * math.pi * 0.85)
        pts.append((px, py, pz))
        rads.append(base_r * (1.0 - 0.94 * (t ** 1.02)))
    A.box(base_r * 2.5, 0.68, base_r * 2.5, BASALT_DARK, T(x0, y0 + 0.32, z0))
    A.tube(pts, rads, IVORY_WARM, rseg=8, smooth=True, caps=True)
    # Đầu ngà sậm màu hơn để tạo độ tự nhiên
    A.tube(pts[8:], [r * 1.02 for r in rads[8:]], BONE_STAIN, rseg=8, smooth=True, caps=True)
    for idx in (2, 5, 8):
        p = pts[idx]
        d = [pts[idx + 1][c] - pts[idx - 1][c] for c in range(3)]
        rz_b = math.atan2(-d[0], d[1])
        r = rads[idx] * 1.12
        A.cyl(r, r, 0.22, DARK_IRON, T(p[0], p[1], p[2]) @ R(rz=rz_b), seg=8, smooth=False)


def _add_orc_figure(A, x, y, z, rot_y=0.0, seated=False, spear=False):
    """Nhân vật orc đơn giản (lính gác hoặc orc đứng/ngồi bàn)."""
    M = T(x, y, z) @ R(ry=rot_y)
    ARMOR = 0x4e3522
    FUR_DARK = 0x3b2a1c
    if seated:
        A.box(0.46, 0.32, 0.38, ARMOR, M @ T(0, 0.36, 0))
        by = 0.86
    else:
        for sx in (-0.16, 0.16):
            A.cyl(0.11, 0.095, 0.78, ARMOR, M @ T(sx, 0.39, 0), seg=5)
        by = 1.22
    A.cyl(0.38, 0.26, 0.76, ARMOR, M @ T(0, by, 0) @ S(1.1, 1.0, 0.72), seg=7)
    for sx in (-1, 1):
        A.sphere(0.18, FUR_DARK, M @ T(sx * 0.42, by + 0.28, 0) @ S(1.0, 0.78, 0.9), seg=5, rings=4)
        A.cyl(0.09, 0.08, 0.54, SKIN, M @ T(sx * 0.44, by + 0.02, 0.08) @ R(rx=-0.3), seg=5)
    A.ico(0.22, SKIN, M @ T(0, by + 0.62, 0.05), sub=1, smooth=False)
    A.cyl(0.11, 0.23, 0.18, DARK_IRON, M @ T(0, by + 0.74, 0.04), seg=6)
    if spear:
        A.cyl(0.032, 0.038, 2.75, WOOD, M @ T(0.52, 1.38, 0.18), seg=5)
        A.cyl(0.008, 0.075, 0.40, 0xb8bec6, M @ T(0.52, 2.86, 0.18), seg=4)


def _add_weapon_rack(A, x, z, rot_y):
    """Giá vũ khí gỗ kèm giáo và rìu."""
    M = T(x, Y0, z) @ R(ry=rot_y)
    for sx in (-0.70, 0.70):
        A.box(0.15, 1.75, 0.13, DARK_WOOD, M @ T(sx, 0.875, 0))
        A.box(0.20, 0.14, 0.60, DARK_WOOD, M @ T(sx, 0.07, 0))
    for hy in (0.48, 1.32):
        A.box(1.52, 0.10, 0.10, WOOD, M @ T(0, hy, 0.06))
    for k, wx in enumerate((-0.45, -0.15, 0.15, 0.45)):
        A.cyl(0.032, 0.036, 2.45, WOOD, M @ T(wx, 1.22, 0.14) @ R(rx=-0.08), seg=5)
        if k == 3:
            A.box(0.32, 0.44, 0.06, IRON, M @ T(wx, 2.24, 0.06) @ R(rx=-0.08))
        else:
            A.cyl(0.008, 0.065, 0.36, 0xb2b8c0, M @ T(wx, 2.58, 0.04) @ R(rx=-0.08), seg=4)


def _add_long_table(A, x, z):
    """Bàn gỗ dài + ghế + bản đồ da."""
    A.box(1.35, 0.14, 3.2, WOOD, T(x, Y0 + 0.90, z))
    for sx in (-0.52, 0.52):
        for sz in (-1.28, 1.28):
            A.box(0.15, 0.88, 0.15, DARK_WOOD, T(x + sx, Y0 + 0.44, z + sz))
    A.box(0.82, 0.03, 1.25, IVORY, T(x, Y0 + 0.99, z + 0.15) @ R(ry=0.14))
    gx = x + (0.95 if x < 0 else -0.95)
    A.box(0.45, 0.10, 2.6, DARK_WOOD, T(gx, Y0 + 0.48, z))
    for sz in (-1.05, 1.05):
        A.box(0.13, 0.46, 0.13, DARK_WOOD, T(gx, Y0 + 0.23, z + sz))


def _add_lantern(A, x, y_top, z, drop=2.8):
    """Đèn lồng sắt treo dây xích từ vì kèo trần."""
    y_lan = y_top - drop
    A.cyl(0.03, 0.03, drop, DARK_IRON, T(x, y_top - drop * 0.5, z), seg=4)
    A.box(0.54, 0.12, 0.54, DARK_IRON, T(x, y_lan + 0.32, z))
    A.box(0.48, 0.09, 0.48, DARK_IRON, T(x, y_lan - 0.32, z))
    for sx in (-0.21, 0.21):
        for sz in (-0.21, 0.21):
            A.box(0.06, 0.64, 0.06, IRON, T(x + sx, y_lan, z + sz))
    A.ico(0.20, EMBER, T(x, y_lan, z), sub=0, flag='e0.6', smooth=False)


def fortress_hall():
    """Dựng đại sảnh phóng to (vòng 44): x ∈ [-10, 10], z ∈ [-18, 1.2], y ∈ [9.7, 27.0]."""
    A = Asset('fortressHall')

    # 1. SÀN ĐÁ LÁT Ô LỚN XÁM ẤM + 2 DẢI HOA VĂN MEANDER RÕ NÉT (bỏ thảm đỏ theo lau-dai-trong.webp)
    A.box(19.96, 0.16, 19.16, BASALT_DARK, T(0, Y0 - 0.08, -8.4))
    tile_cols = (0x6e6255, 0x807263, 0x61564a)
    for ix in range(10):
        for iz in range(9):
            tx = -9.0 + ix * 2.0
            tz = -16.9 + iz * 2.1
            if tz < -17.9 or tz > 1.1:
                continue
            A.box(1.90, 0.04, 1.98, tile_cols[(ix + iz) % len(tile_cols)], T(tx, Y0 + 0.015, tz))

    # 2 dải hoa văn chữ chi / meander chạy dọc lối giữa (x = ±3.15, từ cửa z = 0.8 tới chân cầu thang z = -9.6)
    for sx in (-1, 1):
        bx = sx * 3.15
        A.box(0.96, 0.046, 10.6, BASALT_DARK, T(bx, Y0 + 0.02, -4.3))
        for rx_b in (-0.42, 0.42):
            A.box(0.10, 0.062, 10.6, 0x9b8970, T(bx + rx_b, Y0 + 0.028, -4.3))
        for k in range(13):
            kz = -9.1 + k * 0.78
            side_k = 1 if k % 2 == 0 else -1
            # Họa tiết meander nối tiếp chữ U vuông xen kẽ
            A.box(0.56, 0.062, 0.12, 0xa89477, T(bx, Y0 + 0.029, kz))
            A.box(0.12, 0.062, 0.40, 0xa89477, T(bx + side_k * 0.22, Y0 + 0.029, kz + 0.20))
            A.box(0.32, 0.062, 0.12, 0xa89477, T(bx + side_k * 0.12, Y0 + 0.029, kz + 0.36))

    # 1b. LÓT ĐÁ HANG NÚI THÔ SAU NGAI, TƯỜNG HÔNG & TRẦN HANG (vòng 53, nằm gọn trong lòng sảnh)
    ROCK_IN_A = 0x8a7f70   # xám nâu ấm sáng để nổi rõ trong sảnh
    ROCK_IN_B = 0x9a8d7a
    ROCK_IN_C = 0x4f463c   # khe tối tạo chiều sâu khối đá rõ rệt
    ROCK_IN_D = 0xa8956f   # vệt đá nâu vàng bắt sáng
    ROCK_GLOW = 0xb5793e   # ánh lửa cam nâu ấm hắt dọc cạnh đá (không tạo mảng phẳng giả)
    # Vách đá núi gồ ghề nhiều tầng cao từ bục ngai tới sát trần (lùi sau cờ đỏ: mặt trước ≤ z -16.88)
    for (rx_r, ry_r, rz_r, wx_r, wy_r, wz_r, rtz, col_r, fl_r) in [
        (-8.2, 21.0, -17.48, 3.0, 10.6, 0.90, 0.06, ROCK_IN_C, 'f0.50'),
        (-5.6, 20.6, -17.38, 2.8, 11.4, 0.95, -0.08, ROCK_IN_A, 'f0.88'),
        (-3.2, 21.8, -17.45, 2.6, 9.6, 0.85, 0.05, ROCK_IN_B, 'f0.92'),
        (-1.1, 22.8, -17.50, 2.4, 8.2, 0.82, -0.04, ROCK_IN_D, 'f0.92'),
        (1.2, 22.6, -17.48, 2.5, 8.6, 0.84, 0.05, ROCK_IN_A, 'f0.88'),
        (3.4, 21.5, -17.44, 2.6, 10.0, 0.88, -0.06, ROCK_IN_B, 'f0.92'),
        (5.8, 20.4, -17.36, 2.9, 11.8, 0.96, 0.07, ROCK_IN_A, 'f0.88'),
        (8.3, 21.2, -17.46, 2.9, 10.4, 0.90, -0.05, ROCK_IN_C, 'f0.50'),
        # Gờ đá nhô hai bên cánh & khe đá chéo tạo gân núi lởm chởm
        (-6.8, 19.2, -17.15, 2.3, 7.0, 0.72, 0.12, ROCK_IN_B, 'f0.96'),
        (-5.2, 23.6, -17.20, 2.0, 5.2, 0.65, -0.10, ROCK_IN_D, 'f0.96'),
        (5.3, 23.4, -17.20, 2.0, 5.4, 0.65, 0.10, ROCK_IN_D, 'f0.96'),
        (6.9, 19.0, -17.15, 2.3, 6.8, 0.72, -0.12, ROCK_IN_B, 'f0.96'),
        # Mảng đá tầng giữa chia nhiều phiến hẹp gồ ghề ngay sau ngai và 2 cánh ngà (tránh phẳng sáng như tấm vữa)
        (-3.0, 19.0, -17.12, 1.05, 5.2, 0.58, 0.09, ROCK_IN_C, 'f0.60'),
        (-1.9, 18.5, -17.06, 0.92, 4.4, 0.62, -0.07, ROCK_IN_A, 'f0.82'),
        (-1.1, 19.8, -17.16, 0.85, 5.6, 0.55, 0.05, ROCK_IN_B, 'f0.84'),
        (1.1, 19.6, -17.15, 0.88, 5.4, 0.56, -0.06, ROCK_IN_B, 'f0.84'),
        (2.0, 18.7, -17.06, 0.95, 4.6, 0.62, 0.08, ROCK_IN_A, 'f0.82'),
        (3.1, 19.1, -17.12, 1.05, 5.0, 0.58, -0.10, ROCK_IN_C, 'f0.60'),
        (0.0, 25.2, -17.38, 12.2, 3.4, 0.92, 0.0, ROCK_IN_C, 'f0.55'),
    ]:
        A.box(wx_r, wy_r, wz_r, col_r, T(rx_r, ry_r, rz_r) @ R(rz=rtz), bevel=0.32, flag=fl_r)
    # Vệt ánh lửa cam nâu mảnh & chéo bám sát cạnh gờ đá gần 4 đuốc (e0.4)
    for (gx, gy, gz, gw, gh, grz) in [
        (-5.85, 18.4, -16.86, 0.34, 2.6, 0.12),
        (5.85, 18.4, -16.86, 0.34, 2.6, -0.12),
        (-2.55, 18.5, -16.92, 0.30, 2.4, 0.14),
        (2.55, 18.5, -16.92, 0.30, 2.4, -0.14),
        (-4.75, 21.8, -16.90, 0.26, 2.2, -0.10),
        (4.75, 21.8, -16.90, 0.26, 2.2, 0.10),
    ]:
        A.box(gw, gh, 0.14, ROCK_GLOW, T(gx, gy, gz) @ R(rz=grz), bevel=0.05, flag='e0.36')
    # 4 đuốc sắt gắn chân vách đá hai bên sau ngai (vòng 53)
    for tx_c in (-5.85, -2.55, 2.55, 5.85):
        A.cyl(0.08, 0.06, 1.35, DARK_IRON, T(tx_c, Y_DAIS + 0.85, -16.65), seg=4)
        A.box(0.26, 0.14, 0.34, DARK_IRON, T(tx_c, Y_DAIS + 0.65, -16.82))
        flame(A, tx_c, Y_DAIS + 1.56, -16.65, s=0.68)
    # Vách đá thô áp sát 2 tường hông (|x| = 9.45..9.98, bỏ cửa sổ vì giờ nằm sâu trong núi)
    for sx in (-1, 1):
        for kz, ry_r, sz_r, col_r in [
            (-15.5, 19.2, 2.2, ROCK_IN_A),
            (-11.8, 20.6, 2.4, ROCK_IN_B),
            (-7.8, 19.8, 2.5, ROCK_IN_A),
            (-3.8, 20.4, 2.4, ROCK_IN_C),
            (-0.4, 19.5, 1.5, ROCK_IN_B),
        ]:
            A.ico(1.0, col_r, T(sx * 9.52, ry_r, kz) @ S(0.42, 4.4, sz_r), sub=1, smooth=False)
        # Thêm đuốc tường thay cho cửa sổ (vòng 46)
        for tz in (-15.0, -11.5, -7.5, -3.5, -0.2):
            A.cyl(0.06, 0.05, 0.85, DARK_IRON, T(sx * 9.15, 18.2, tz), seg=4)
            A.box(0.42, 0.14, 0.14, DARK_IRON, T(sx * 9.45, 17.95, tz))
            flame(A, sx * 9.15, 18.68, tz, s=0.42)
    # Trần hang đá thô gồ ghề trên hệ vì kèo gỗ (strictly ≤ y 26.95)
    for cx_r, cz_r, sx_r, sz_r, col_r in [
        (-5.5, -13.5, 3.6, 3.4, ROCK_IN_C),
        (5.5, -13.5, 3.6, 3.4, ROCK_IN_A),
        (0.0, -11.5, 4.2, 3.6, ROCK_IN_B),
        (-5.8, -6.5, 3.5, 3.6, ROCK_IN_A),
        (5.8, -6.5, 3.5, 3.6, ROCK_IN_C),
        (0.0, -4.5, 4.0, 3.5, ROCK_IN_A),
    ]:
        A.ico(1.0, col_r, T(cx_r, 26.25, cz_r) @ S(sx_r, 0.62, sz_r), sub=1, smooth=False)

    # 2. HAI HÀNG CỘT ĐÁ VUÔNG LỚN (5 cột mỗi bên, tránh cửa sổ hông z = -15.5, -11.5, -7.5, -3.5, 0.2)
    for sx in (-1, 1):
        for pz in PILLAR_ZS:
            _add_square_pillar(A, sx * 6.35, pz, sx)

    # Lò lửa bệ đá cao (~2 m) dọc lối giữa giữa các cột — lửa lớn rực rỡ như ảnh mẫu
    for sx in (-1, 1):
        for bz in (-7.5, -3.5):
            _add_brazier(A, sx * 4.55, Y0, bz, s=1.12, ped_h=1.85)

    # 3. CUỐI SẢNH: BỤC NGAI CAO 6.5 M + 20 BẬC THANG + 2 CẶP NGÀ KHỔNG LỒ + NGAI + XÀ SỌ BÒ + 3 CỜ
    A.box(19.90, DAIS_H, 3.35, BASALT, T(0, Y0 + DAIS_H * 0.5, -16.28))
    A.box(19.90, 0.28, 3.45, STONE_TRIM, T(0, Y_DAIS - 0.14, -16.25))

    # 20 bậc thang đá hẹp hơn (rộng 5.0 m, z = -9.6 → -14.6)
    n_steps = 20
    step_rise = DAIS_H / n_steps
    step_run = 5.0 / n_steps
    for i in range(n_steps):
        sh = (i + 1) * step_rise
        sz = -9.6 - (i + 0.5) * step_run
        A.box(5.0, sh, step_run + 0.04, BASALT_LIGHT if i % 2 else BASALT_MID, T(0, Y0 + sh * 0.5, sz))
        A.box(5.1, 0.06, 0.12, STONE_TRIM, T(0, Y0 + sh - 0.02, sz + step_run * 0.44))
    # Thành bệ đá bậc thang hai bên + lò lửa nhiều tầng
    for sx in (-1, 1):
        for i in range(n_steps):
            sh = (i + 1) * step_rise + 0.42
            sz = -9.6 - (i + 0.5) * step_run
            A.box(0.85, sh, step_run + 0.06, BASALT_DARK, T(sx * 2.92, Y0 + sh * 0.5, sz))
        for step_k in (3, 10, 17):
            sy = Y0 + (step_k + 1) * step_rise + 0.42
            sz = -9.6 - (step_k + 0.5) * step_run
            _add_brazier(A, sx * 2.92, sy, sz, s=0.52, ped_h=0.35)
        # Lò lửa lớn hai bên bục ngai
        _add_brazier(A, sx * 4.85, Y_DAIS, -15.05, s=0.82, ped_h=0.75)

    # Ngai đá xương lưng cao có biểu tượng orc & da lông trắng phủ ghế
    ty = Y_DAIS
    tz_t = -16.65
    A.box(2.9, 0.55, 2.2, BASALT_DARK, T(0, ty + 0.275, tz_t))
    A.box(2.3, 0.85, 1.65, BASALT_LIGHT, T(0, ty + 0.96, tz_t))
    # Da lông trắng phủ ghế & rủ xuống bậc
    A.box(1.85, 0.16, 1.42, FUR_WHITE, T(0, ty + 1.42, tz_t + 0.16))
    A.box(1.55, 0.92, 0.16, FUR_WHITE, T(0, ty + 0.98, tz_t + 0.84))
    A.box(1.62, 0.14, 0.18, FUR_SHADOW, T(0, ty + 0.52, tz_t + 0.86))
    # Tay vịn đầu thú
    for sx in (-1, 1):
        A.box(0.42, 0.88, 1.62, BASALT_LIGHT, T(sx * 1.15, ty + 1.42, tz_t + 0.10))
        A.box(0.48, 0.40, 0.52, STONE_TRIM, T(sx * 1.15, ty + 1.88, tz_t + 0.68))
    # Lưng ngai cao nhọn (tương phản rõ với da lông trắng & cờ đỏ phía trên) + biểu tượng orc vàng
    A.box(2.15, 3.65, 0.50, BASALT_MID, T(0, ty + 3.02, tz_t - 0.62))
    A.box(1.38, 1.35, 0.44, STONE_TRIM, T(0, ty + 4.95, tz_t - 0.62))
    A.cyl(0.05, 0.52, 0.95, STONE_TRIM, T(0, ty + 5.95, tz_t - 0.62), seg=4, smooth=False)
    A.box(1.42, 1.85, 0.14, FUR_WHITE, T(0, ty + 2.65, tz_t - 0.34))
    _add_gold_emblem(A, 0, ty + 4.05, tz_t - 0.28, scale=0.82, offset_z=0.04)

    # 1 cặp ngà CHÍNH lớn cong mạnh ôm lấy cờ đỏ & ngai + 1 cặp ngà PHỤ thấp hơn hai bên (vòng 50)
    for sx in (-1, 1):
        _add_giant_tusk(A, sx * 3.55, Y_DAIS, -15.85, sx, height=5.9, base_r=0.56, inward=1.78)
        _add_giant_tusk(A, sx * 5.05, Y_DAIS, -15.65, sx, height=4.1, base_r=0.38, inward=1.35)

    # Xà gỗ ngang CAO trên ngai (y = 23.6) + sọ bò giải phẫu có sừng rộng + 2 sọ nhỏ + 1 cờ đỏ lớn giữa + 2 cờ hẹp NỔI RÕ trước vách đá
    beam_y, beam_z = 23.6, -16.45
    A.cyl(0.42, 0.42, 19.4, DARK_WOOD, T(0, beam_y, beam_z) @ R(rz=math.pi / 2), seg=6)
    A.cyl(0.28, 0.28, 19.0, WOOD, T(0, beam_y + 1.85, beam_z - 0.15) @ R(rz=math.pi / 2), seg=6)
    for sx in (-1, 1):
        A.box(0.58, 0.85, 0.72, ROPE, T(sx * 5.8, beam_y, beam_z))
        # Thanh chống chéo từ xà trên xuống cột sau tạo khung chữ X giống ảnh
        A.tube([(sx * 8.8, 25.8, beam_z + 0.1), (sx * 5.8, beam_y, beam_z + 0.1), (sx * 3.0, 21.8, beam_z + 0.1)],
               0.26, DARK_WOOD, rseg=5, smooth=False, caps=True)
    _add_bull_skull(A, 0, beam_y - 0.12, beam_z + 0.56, scale=1.18, horns=True, tilt_x=2.0)
    for sx in (-1, 1):
        _add_bull_skull(A, sx * 3.65, beam_y - 0.52, beam_z + 0.44, scale=0.66, horns=False, tilt_x=2.0)
    _add_banner(A, 0.0, beam_y - 0.35, -16.68, width=3.10, height=4.15, facing='z')
    for sx in (-1, 1):
        _add_banner(A, sx * 3.65, beam_y - 0.42, -16.68, width=1.35, height=3.4, facing='z')

    # 4. HAI VÒM XƯƠNG CONG LỚN (nằm trong tầm mắt ở hai góc trên như lau-dai-trong.webp)
    for sx in (-1, 1):
        rib_pts = [
            (sx * 5.65, 19.2, -5.45),
            (sx * 4.95, 21.8, -5.45),
            (sx * 3.40, 23.8, -5.45),
            (sx * 1.60, 24.9, -5.45),
            (0.0, 25.3, -5.45),
        ]
        A.tube(rib_pts, [0.54, 0.45, 0.37, 0.30, 0.24], IVORY_WARM, rseg=6, smooth=False, caps=True)
        A.cyl(0.50, 0.50, 0.24, ROPE, T(rib_pts[1][0], rib_pts[1][1], rib_pts[1][2]), seg=6)
        _add_bull_skull(A, sx * 4.95, 21.8, -4.95, scale=0.62, horns=False, rot_y=sx * 0.28, tilt_x=16.0)

    # 5. TRẦN: LÓT VÁN GỖ SẪM CHỐNG LỘ MẶT ĐỎ MÁI (vòng 45, trong lòng y ≤ 27) + VÌ KÈO CHỮ A + ĐÈN LỒNG
    ridge_y = 26.50
    for sx in (-1, 1):
        # 2 mảng ván trần dốc dưới mái để nhìn từ trong sảnh lên là gỗ sẫm ấm, không phải đỏ chói
        A.box(9.8, 0.20, 18.8, DARK_WOOD, T(sx * 4.78, 25.30, -8.4) @ R(rz=-sx * 0.25))
        for rz_p in (-15.0, -11.5, -7.5, -3.5, -0.2):
            A.box(9.9, 0.24, 0.24, WOOD, T(sx * 4.78, 25.20, rz_p) @ R(rz=-sx * 0.25))
    A.cyl(0.28, 0.28, 18.2, DARK_WOOD, T(0, ridge_y, -8.4) @ R(rx=math.pi / 2), seg=6)
    for pz in PILLAR_ZS:
        A.box(13.4, 0.42, 0.46, WOOD, T(0, 24.2, pz))
        for sx in (-1, 1):
            A.tube([(sx * 9.8, 22.8, pz), (sx * 6.35, 24.8, pz), (0, ridge_y, pz)],
                   0.30, DARK_WOOD, rseg=5, smooth=False, caps=True)
            A.box(0.58, 0.58, 0.58, ROPE, T(sx * 6.35, 24.65, pz))
        A.box(0.60, 0.60, 0.60, ROPE, T(0, ridge_y - 0.12, pz))

    for lx in (-2.8, 2.8):
        for lz in (-9.5, -5.5, -1.5):
            _add_lantern(A, lx, 23.95, lz, drop=3.1)

    # 6. BAN CÔNG GỖ HAI BÊN + HÀNG ĐUỐC NHỎ DỌC LAN CAN + GIÁ VŨ KHÍ + BÀN GỖ + ORC
    for sx in (-1, 1):
        bx_in = sx * 7.65
        bx_mid = sx * 8.80
        A.box(2.30, 0.28, 18.6, WOOD, T(bx_mid, 15.8, -8.4))
        A.box(0.28, 0.36, 18.6, DARK_WOOD, T(bx_in, 15.65, -8.4))
        A.box(0.18, 0.16, 18.6, DARK_WOOD, T(bx_in + sx * 0.06, 16.95, -8.4))
        for rz in (-16.5, -13.5, -11.5, -9.5, -7.5, -5.5, -3.5, -1.5, 0.4):
            A.box(0.16, 1.15, 0.16, DARK_WOOD, T(bx_in + sx * 0.06, 16.38, rz))
        for sz in (-13.5, -9.5, -5.5, -1.5):
            A.tube([(sx * 9.88, 14.0, sz), (bx_in + sx * 0.06, 15.65, sz)], 0.18, DARK_WOOD, rseg=4, smooth=False)
        # Hàng đuốc nhỏ (flame scale nhỏ) dọc lan can ban công
        for tz in (-13.5, -10.5, -7.5, -4.5, -1.5):
            A.cyl(0.05, 0.04, 0.42, DARK_IRON, T(bx_in + sx * 0.06, 17.24, tz), seg=4)
            flame(A, bx_in + sx * 0.06, 17.45, tz, s=0.34)

        # Giá vũ khí & bàn gỗ dài + orc ngồi/đứng quanh bàn
        for wz in (-11.2, -3.8, -0.4):
            _add_weapon_rack(A, sx * 9.15, wz, -math.pi / 2 if sx > 0 else math.pi / 2)
        _add_long_table(A, sx * 8.35, -7.2)
        _add_orc_figure(A, sx * 7.45, Y0, -7.8, rot_y=sx * math.pi / 2, seated=True)
        _add_orc_figure(A, sx * 8.35, Y0, -5.2, rot_y=math.pi if sx > 0 else 0.0, seated=False)

    # 7. 2 LÍNH GÁC ORC CẠNH CỬA VÀO (chừa thông hoàn toàn khe cửa x ∈ [-3, 3])
    for sx in (-1, 1):
        _add_orc_figure(A, sx * 3.95, Y0, 0.25, rot_y=0.0, seated=False, spear=True)

    return A
