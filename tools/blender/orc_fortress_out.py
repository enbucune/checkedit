# Bề ngoài lâu đài vua orc (vòng 51). Vách núi và rãnh dẫn vào hầm thuộc địa hình thế giới.
import math, random
from lib import Asset, T, R, S, TAU
from orc_fx import flame

BASALT_DEEP = 0x3b3632
PAVE_A = 0xc7b497
PAVE_B = 0xb5a285
PAVE_C = 0xd2c1a6
WALL_STONE = 0x948673
WALL_LIGHT = 0xa99a85
WALL_DARK = 0x736658
WOOD = 0x5c3e26
DARK_WOOD = 0x3d2819
ROPE = 0x6c4c2f
RED = 0x8d1b14
DARK_RED = 0x5c110d
GOLD = 0xe0b034
IRON = 0x4a4b50
DARK_IRON = 0x2b2b2e
IVORY = 0xd8c6a6
BONE_DARK = 0x9c866a
SKIN = 0x5f7f34
ORC_BROWN = 0x4b3526
ORC_RED = 0x7a261e
SOCKET = 0x181210
EMBER = 0xff9d2e

HALL_Y0 = 9.7
HALL_YC = 27.0
HALL_X_IN = 10.0
HALL_T = 0.9
HALL_Z_BACK_IN = -18.0
HALL_Z_FRONT_IN = 1.2
MOUTH_Z = 8.6
DOOR_HW = 3.0
DOOR_TOP = 18.7


def _add_gold_emblem(A, cx, cy, cz, scale=1.0, rot_y=0.0, offset_z=0.07):
    M = T(cx, cy, cz) @ R(ry=rot_y) @ T(0, 0, offset_z) @ S(scale, scale, scale)
    A.torus(0.32, 0.065, GOLD, M, seg=12, rseg=4, smooth=False)
    A.ico(0.14, GOLD, M @ S(1.0, 1.0, 0.4), sub=0, smooth=False)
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
    """Đầu lâu bò rừng treo trên xà, xương ngà ấm có vết nâu, hốc mắt đen sâu."""
    wx = 0.80 if slim else 1.0
    M = T(x, y, z) @ R(rx=math.radians(24)) @ S(scale * wx, scale, scale * 1.40)
    M_F = M @ T(0, 0.50, 0.16) @ R(rx=math.radians(22))
    A.box(1.90, 1.12, 1.25, BONE_DARK, M @ T(0, 0.18, -0.38), bevel=0.10)
    A.box(2.25, 0.52, 0.85, IVORY, M @ T(0, 0.68, -0.40), bevel=0.07)
    A.box(1.98, 0.42, 1.38, IVORY, M_F, bevel=0.06)
    A.box(0.46, 0.44, 1.22, BONE_DARK, M_F @ T(0, 0.02, -0.02))
    A.box(0.32, 0.45, 0.90, 0x866f53, M_F @ T(0.28, 0.03, 0.12))
    for sx in (-1, 1):
        A.box(0.48, 0.34, 1.16, BONE_DARK, M_F @ T(sx * 0.90, -0.06, -0.04) @ R(rz=-sx * 0.28))
        Me = M @ T(sx * 0.82, 0.06, 0.60) @ R(ry=sx * math.radians(26))
        A.ico(0.40, SOCKET, Me @ S(0.95, 1.18, 0.62), sub=1, smooth=False)
        A.box(0.76, 0.20, 0.42, IVORY, Me @ T(0, 0.40, 0.05), bevel=0.04)
        A.box(0.70, 0.18, 0.38, BONE_DARK, Me @ T(0, -0.40, 0.05))
        A.box(0.34, 0.34, 1.18, BONE_DARK, M @ T(sx * 0.92, -0.28, -0.06) @ R(ry=sx * 0.18))
        A.box(0.36, 0.56, 1.32, BONE_DARK, M @ T(sx * 0.50, -0.34, 0.98) @ R(ry=-sx * 0.20, rx=0.18))
        A.box(0.20, 0.28, 0.20, SOCKET, M @ T(sx * 0.18, -0.72, 1.92))
    M_N = M @ T(0, -0.08, 1.12) @ R(rx=math.radians(30))
    A.box(0.90, 0.40, 1.52, IVORY, M_N, bevel=0.06)
    A.box(0.40, 0.26, 1.56, 0x866f53, M_N @ T(0, 0.16, 0.03))
    A.box(0.76, 0.34, 1.18, BONE_DARK, M @ T(0, -0.82, 1.34))
    for sx in (-1, 1):
        pts, rads = [], []
        for i in range(9):
            t = i / 8
            ang = t * math.radians(124)
            hx = sx * (0.98 + (2.35 * horn_len) * math.sin(ang * 0.84))
            hy = 0.56 + (3.00 * horn_len) * (1.0 - math.cos(ang)) * 0.78 + 0.48 * (t ** 2)
            hz = -0.04 + 0.48 * math.sin(t * math.pi * 0.75)
            pts.append((hx, hy, hz))
            rads.append(0.46 * (1.0 - 0.86 * (t ** 1.08)))
        A.tube(pts, rads, IVORY, M=M, rseg=7, smooth=True, caps=True)
        A.tube([pts[6], pts[8]], [rads[6] * 1.03, rads[8] * 1.05], 0x5a4a37, M=M, rseg=7, smooth=True, caps=True)
        pb = pts[2]
        A.cyl(rads[2] * 1.12, rads[2] * 1.12, 0.22, DARK_IRON,
              M @ T(pb[0], pb[1], pb[2]) @ R(rz=-sx * 1.38), seg=7, smooth=False)


def _add_tusk(A, x0, y0, z0, height, base_r, bend=3.2):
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
    A.box(base_r * 2.5, 0.68, base_r * 2.5, BASALT_DEEP, T(x0, y0 + 0.30, z0))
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
    w_bot = w * 1.38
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
    M = T(x, y, z) @ R(ry=yaw)
    A.box(0.52, 0.62, 0.36, DARK_WOOD, M @ T(0, 0.31, 0))
    A.box(0.68, 0.82, 0.44, tunic, M @ T(0, 1.02, 0))
    A.ico(0.26, SKIN, M @ T(0, 1.66, 0.04), sub=0, smooth=False)
    if spear:
        A.cyl(0.035, 0.04, 2.45, DARK_WOOD, M @ T(0.42, 1.25, 0.12), seg=4)
        A.cyl(0.01, 0.08, 0.34, 0xb0b4ba, M @ T(0.42, 2.60, 0.12), seg=4)


def _build_hall_shell(A):
    # 1. VỎ KÍN QUANH LÒNG SẢNH RỖNG (để từ trong không thấy trời dù địa hình thế giới có lệch)
    # Chân tường chạm tấm đáy nằm dưới sàn lát của nội thất.
    base_y = HALL_Y0 - 0.16
    wall_height = HALL_YC - base_y
    wall_y = (HALL_YC + base_y) / 2
    for sx in (-1, 1):
        A.box(HALL_T, wall_height, 20.1, BASALT_DEEP, T(sx * (HALL_X_IN + HALL_T * 0.5), wall_y, -8.85))
    # Tường sau z = -18.9..-18.0, rộng 21.8, cao 9.7..27.0
    A.box(21.8, wall_height, HALL_T, BASALT_DEEP, T(0, wall_y, HALL_Z_BACK_IN - HALL_T * 0.5))
    # Trần kín y = 27.0..28.1
    A.box(22.0, 1.1, 20.2, BASALT_DEEP, T(0, 27.55, -8.85))

    # Khép mặt trước quanh ô cửa 6 × 9 sau khi bỏ vách núi cũ.
    front_z = HALL_Z_FRONT_IN + HALL_T * 0.5
    half_width = HALL_X_IN + HALL_T
    for side in (-1, 1):
        A.box(half_width - DOOR_HW, wall_height, HALL_T, BASALT_DEEP,
              T(side * (half_width + DOOR_HW) * 0.5, wall_y, front_z))
    A.box(2 * DOOR_HW, HALL_YC - DOOR_TOP, HALL_T, BASALT_DEEP,
          T(0, (DOOR_TOP + HALL_YC) * 0.5, front_z))
    A.box(21.8, 0.26, 20.1, BASALT_DEEP, T(0, base_y - 0.10, -8.85))


def _arch_stones(A, spring_y, inner, outer, z_back, z_front, count, colors):
    """Ghép đá hình nêm thành một nửa vòng elip, đùn theo chiều sâu hầm."""
    for i in range(count):
        a = math.pi * i / count
        b = math.pi * (i + 1) / count
        section = [(rx * math.cos(angle), spring_y + ry * math.sin(angle))
                   for (rx, ry), angle in ((inner, a), (outer, a), (outer, b), (inner, b))]
        back, front = [[A.bm.verts.new((x, y, z)) for x, y in section] for z in (z_back, z_front)]
        faces = [back[::-1], front]
        for j in range(4):
            k = (j + 1) % 4
            faces.append((back[j], back[k], front[k], front[j]))
        material = A.mi(colors[i % len(colors)])
        for face in faces:
            A.bm.faces.new(face).material_index = material


def _build_tunnel(A):
    depth = MOUTH_Z - HALL_Z_FRONT_IN
    mid_z = (MOUTH_Z + HALL_Z_FRONT_IN) * 0.5
    height = DOOR_TOP - HALL_Y0
    for side in (-1, 1):
        # Mạch tối lùi vào sau mặt đá. Bốn hàng đá so le kín hai bên hầm.
        A.box(0.76, height, depth, WALL_DARK, T(side * 3.42, HALL_Y0 + height / 2, mid_z))
        for row in range(4):
            joints = (0, 0.25, 0.5, 0.75, 1) if row % 2 == 0 else (0, 0.125, 0.375, 0.625, 0.875, 1)
            for k, (a, b) in enumerate(zip(joints, joints[1:])):
                A.box(0.24, height / 4, (b - a) * depth, (WALL_STONE, WALL_DARK, WALL_LIGHT)[(k + row) % 3],
                      T(side * 3.12, HALL_Y0 + (row + 0.5) * height / 4,
                        HALL_Z_FRONT_IN + (a + b) * depth / 2), bevel=0.035)
        for tz in (3.2, 6.4):
            A.cyl(0.08, 0.06, 1.25, DARK_IRON, T(side * 2.68, 13.0, tz), seg=4)
            A.box(0.36, 0.14, 0.14, DARK_IRON, T(side * 2.84, 12.5, tz))
            flame(A, side * 2.68, 13.68, tz, s=0.58)

    # Vòm dẹt tựa lên cả bề dày tường, cao độ đáy 18.7, đỉnh ngoài 19.6.
    _arch_stones(A, DOOR_TOP, (DOOR_HW, 0.55), (3.8, 0.9), HALL_Z_FRONT_IN, MOUTH_Z,
                 12, (WALL_STONE, WALL_DARK, WALL_STONE))
    A.box(6.0, 0.16, depth, PAVE_B, T(0, HALL_Y0 - 0.08, mid_z))
    for row in range(4):
        for col in range(3):
            A.box(1.98, 0.05, depth / 4 - 0.02, (PAVE_A, PAVE_C, PAVE_B)[(row + col) % 3],
                  T((col - 1) * 2, HALL_Y0 + 0.014, HALL_Z_FRONT_IN + (row + 0.5) * depth / 4),
                  bevel=0.015)


def _build_portal(A):
    spring_y = 15.7
    for side in (-1, 1):
        for row in range(5):
            A.box(1.96, 1.20, 0.60, (WALL_LIGHT, WALL_STONE)[row % 2],
                  T(side * 3.98, HALL_Y0 + 0.6 + 1.2 * row, MOUTH_Z + 0.16), bevel=0.065)
        # Đuốc gắn vào mặt trước hai trụ.
        A.tube([(side * 4.0, 13.9, 9.0), (side * 4.0, 14.45, 9.24)], 0.12, DARK_IRON)
        _add_brazier(A, side * 4.0, 14.4, 9.24, s=0.56)
    _arch_stones(A, spring_y, (3.0, 3.0), (4.96, 6.0), MOUTH_Z - 0.14, MOUTH_Z + 0.48,
                 13, (WALL_LIGHT, WALL_STONE, PAVE_B))
    # Phù điêu sọ tạc trên viên khóa chính giữa.
    A.ico(1, PAVE_C, T(0, 20.42, 9.08) @ S(0.55, 0.7, 0.19), sub=2)
    A.box(0.63, 0.44, 0.19, PAVE_C, T(0, 19.88, 9.12), bevel=0.07)
    for side in (-1, 1):
        A.ico(1, SOCKET, T(side * 0.23, 20.40, 9.23) @ S(0.15, 0.18, 0.048), sub=1)
    A.ico(1, WALL_DARK, T(0, 20.11, 9.24) @ S(0.09, 0.12, 0.035), sub=1)


def _build_trophy_rack(A):
    beam_y, beam_z = 28.8, 9.5
    A.cyl(0.50, 0.56, 42.0, WOOD, T(0, beam_y, beam_z) @ R(rz=math.pi / 2), seg=8, smooth=False)
    for x in (-19.8, -10.7, 10.7, 19.8):
        side = 1 if x > 0 else -1
        A.tube([(x + side * 0.35, 9.42, 9.35), (x, 22.2, 9.15), (x, 30.0, 8.95)],
               [0.65, 0.52, 0.45], DARK_WOOD, rseg=7, smooth=False)
        A.tube([(x, 25.0, 9.10), (x - side * 3.2, beam_y, beam_z)],
               [0.30, 0.23], WOOD, rseg=6, smooth=False)
        # Ba vòng thừng ôm cả xà ngang lẫn đầu cột.
        for offset in (-0.30, 0.0, 0.30):
            loop = [(x + offset + 0.18 * math.sin(a), beam_y + 0.62 * math.cos(a),
                     9.30 + 0.87 * math.sin(a)) for a in (TAU * i / 16 for i in range(16))]
            A.tube(loop, 0.095, ROPE, rseg=5, closed=True)

    for x, scale, slim in ((-15.9, 1.43, False), (-8.0, 1.23, True), (0.0, 1.70, False),
                           (8.0, 1.23, True), (15.9, 1.43, False)):
        for dx in (-0.45, 0.45):
            A.tube([(x + dx, beam_y, 9.02), (x + dx, beam_y + 0.55, beam_z),
                    (x + dx, beam_y, 10.02), (x + dx, 27.9, 10.4)], 0.10, ROPE, rseg=5)
        _add_bull_skull(A, x, 27.95, 10.72, scale=scale, slim=slim)

    for x, width, height in ((-18.4, 3.0, 7.8), (0.0, 3.9, 4.65), (18.4, 3.0, 7.8)):
        for side in (-1, 1):
            bx = x + side * width * 0.43
            A.tube([(bx, beam_y + 0.22, 9.94), (bx, 27.0, 9.98)], 0.085, ROPE, rseg=5)
        _add_banner(A, x, 27.0, 9.98, width=width, height=height)


def fortress_outer():
    """Lâu đài vua orc (vòng 51), lối vào bằng đá và giàn gỗ trước sườn núi."""
    A = Asset('fortress')
    rng = random.Random(500)

    # 1. MÓNG DƯỚI SÂN: tường chắn đá khối cắm sâu y = -12 (KHÔNG dùng cột lục giác)
    A.box(62.0, 18.2, 8.8, BASALT_DEEP, T(0, -2.9, 12.9))   # y = -12.0..6.20, z = 8.5..17.3
    # Gờ đá & trụ chắn trên mặt tường móng trước (tránh mảng phẳng trống)
    for bx in range(-26, 27, 8):
        if abs(bx) < 6:
            continue
        A.box(2.0, 18.2, 0.9, WALL_DARK, T(bx, -2.9, 17.45))
    for by in (-9.0, -4.0, 0.8):
        A.box(62.4, 0.65, 0.55, WALL_DARK, T(0, by, 17.38))
    A.box(50.0, 3.5, 4.0, WALL_STONE, T(0, 7.95, 10.5))     # sân thượng: y_top = 9.70, z = 8.5..12.5

    # Lát đá màu be sáng CHỈ TỪ z ≥ 8.5 trở ra trước
    for ix in range(-9, 10):
        A.box(2.45, 0.12, 3.6, (PAVE_A, PAVE_B, PAVE_C)[ix % 3], T(ix * 2.58, 9.72, 10.45))
    for ix in range(-11, 12):
        A.box(2.50, 0.12, 3.6, (PAVE_B, PAVE_A, PAVE_C)[ix % 3], T(ix * 2.62, 6.24, 14.3))

    # Dãy vòm cửa tối có ánh lửa dọc tường sân thượng (z = 12.5) + 2 bệ lò lửa vuông lớn
    for sx in (-1, 1):
        for ax in (8.2, 12.2, 16.2, 20.2):
            A.box(2.4, 2.75, 0.42, SOCKET, T(sx * ax, 7.62, 12.48))
            A.box(1.5, 0.90, 0.28, EMBER, T(sx * ax, 6.95, 12.60), flag='e0.6')
            ap = [(sx * ax + math.cos(math.pi * i / 6) * 1.24, 8.25 + math.sin(math.pi * i / 6) * 0.92, 12.68) for i in range(7)]
            A.tube(ap, 0.26, WALL_LIGHT, rseg=4, smooth=False, caps=True)
        for rx in (6.8, 10.2, 13.6, 17.0, 20.4, 23.6):
            A.box(1.2, 0.95, 0.92, WALL_LIGHT, T(sx * rx, 10.18, 12.25))
        # Bệ lò lửa vuông lớn trên sân thượng hai bên (z = 10.4 ≥ 8.5)
        A.box(3.2, 1.45, 3.2, WALL_STONE, T(sx * 14.2, 10.42, 10.45))
        A.box(3.55, 0.30, 3.55, WALL_LIGHT, T(sx * 14.2, 11.28, 10.45))
        _add_brazier(A, sx * 14.2, 11.42, 10.45, s=1.45)

    # Cầu thang đá rộng 11 m giữa sân (z = 14.8 → 12.5)
    for k in range(8):
        sy = 6.2 + (k + 1) * (3.5 / 8)
        sz = 14.6 - k * 0.28
        A.box(11.0, sy - 5.9, 0.45, PAVE_C if k % 2 else PAVE_A, T(0, 5.9 + (sy - 5.9) * 0.5, sz))
    for sx in (-1, 1):
        A.box(0.95, 3.85, 2.8, WALL_LIGHT, T(sx * 5.85, 8.15, 13.5))

    _build_hall_shell(A)
    _build_tunnel(A)
    _build_portal(A)
    _build_trophy_rack(A)

    # 3. 2 NGÀ KHỔNG LỒ ĐỨNG HAI BÊN MIỆNG HẦM Ở z ~ 10.0 (ngoài vùng dốc z < 8.5)
    _add_tusk(A, -8.2, 9.2, 10.0, 13.0, 0.84, 3.2)
    _add_tusk(A, 8.2, 9.2, 10.0, 13.0, 0.84, 3.2)

    # 4. TƯỜNG BAO RĂNG CƯA + THÁP CỔNG ĐÁ VUÔNG CỜ ĐỎ GÓC TRƯỚC-TRÁI (z = 16.2)
    for x in range(-28, 29, 4):
        if abs(x) < 5.6:
            continue
        A.box(3.9, 3.8, 1.5, WALL_STONE, T(x, 5.1, 16.2))
        A.box(4.0, 0.34, 1.7, WALL_LIGHT, T(x, 7.05, 16.2))
        A.box(1.3, 1.15, 1.6, WALL_LIGHT, T(x, 7.75, 16.2))
        if abs(x) >= 10:
            A.box(1.9, 2.2, 0.36, SOCKET, T(x, 4.9, 16.98))
            A.box(1.2, 0.75, 0.25, EMBER, T(x, 4.3, 17.08), flag='e0.6')
    for z in (9.5, 12.8, 16.0):
        for sx in (-1, 1):
            A.box(1.5, 3.8, 3.4, WALL_STONE, T(sx * 30.6, 5.1, z))
            A.box(1.7, 0.34, 3.6, WALL_LIGHT, T(sx * 30.6, 7.0, z))
            A.box(1.6, 1.15, 1.3, WALL_LIGHT, T(sx * 30.6, 7.7, z))
    # Tháp cổng đá vuông góc trước-trái có cờ đỏ
    A.box(5.8, 6.8, 4.4, WALL_STONE, T(-22.5, 6.2, 16.4))
    A.box(6.2, 0.50, 4.8, WALL_LIGHT, T(-22.5, 9.72, 16.4))
    A.box(2.8, 3.8, 0.48, SOCKET, T(-22.5, 5.0, 18.55))
    _add_banner(A, -22.5, 9.0, 18.78, width=2.0, height=5.2)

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

    # 5. ĐÚNG 2 THÁP CANH KHUNG GỖ CAO (chân choãi chữ A, z = 12.6 ≥ 8.5)
    _add_wood_watchtower(A, -24.5, 3.2, 12.6, h=16.6, w=4.6)
    _add_wood_watchtower(A, 24.5, 3.2, 12.6, h=16.6, w=4.6)

    # 6. RẢI ~34 ORC ĐƠN GIẢN TRÊN SÂN (CHỈ TẠI z ≥ 9.0)
    for k in range(34):
        if k < 14:
            ox = rng.uniform(-10.0, 10.0)
            oz = rng.uniform(9.2, 11.8)
            oy = 9.78
        else:
            ox = rng.uniform(-24.0, 24.0)
            if abs(ox) < 6.8:
                ox += 7.4 if ox >= 0 else -7.4
            oz = rng.uniform(13.2, 15.2)
            oy = 6.30
        _add_orc(A, ox, oy, oz, tunic=ORC_RED if k % 4 == 0 else ORC_BROWN,
                 yaw=rng.uniform(0, TAU), spear=(k % 5 == 0))

    # 7. CẦU THANG ĐÁ 20 BẬC CHẠY XUỐNG NAM (giữ nguyên vị trí & độ dốc z 17.5→54.55)
    for k in range(20):
        sy = 3.0 - k * 1.35
        sz = 17.5 + k * 1.95
        support_h = max(2.0, sy + 28.0)
        A.box(10.0, support_h, 1.93, BASALT_DEEP, T(0, sy - support_h * 0.5 + 0.1, sz))
        A.box(9.6, 1.4, 1.93, PAVE_A if k % 2 else PAVE_B, T(0, sy, sz))
        for sx in (-1, 1):
            A.box(0.88, 2.15, 2.1, WALL_STONE, T(sx * 4.9, sy + 0.85, sz))
        if k in (2, 8, 14, 18):
            for sx in (-1, 1):
                _add_brazier(A, sx * 4.9, sy + 1.92, sz, s=0.68)
        if k in (4, 10, 16):
            _add_orc(A, -3.6, sy + 0.70, sz, tunic=ORC_RED, yaw=0.0, spear=True)
            _add_orc(A, 3.6, sy + 0.70, sz, tunic=ORC_RED, yaw=0.0, spear=True)

    return A
