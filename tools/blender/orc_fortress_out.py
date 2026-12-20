# Bề ngoài lâu đài vua orc (vòng 55). Vách núi và rãnh dẫn vào hầm thuộc địa hình thế giới.
import math, random
from lib import Asset, T, R, S, TAU
from orc_fx import flame

BASALT_DEEP = 0x3b3632
PAVE_A = 0xb1987b
PAVE_B = 0xa48c70
PAVE_C = 0xc1aa8b
WALL_STONE = 0x806f59
WALL_LIGHT = 0x99846b
WALL_DARK = 0x625440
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
    for sign in (-1, 1):
        A.tube([(0, sign * .27, 0), (.16, sign * .44, 0), (0, sign * .7, 0),
                (-.16, sign * .44, 0)], .032, GOLD, M=M, rseg=4, closed=True)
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
    teeth = (0.07, 0.15, 0.26, 0.14, 0.055)
    tw = width / len(teeth)
    for i, f in enumerate(teeth):
        tx = (i - 2) * tw
        th = height * f
        A.box(tw * 0.90, th, 0.09, RED, M0 @ T(tx, y_edge - th * 0.5, 0))
        A.cyl(0.015, tw * 0.44, height * 0.06, DARK_RED,
              M0 @ T(tx, y_edge - th - height * 0.03, 0) @ R(rx=math.pi), seg=4, smooth=False)
    _add_gold_emblem(A, cx, top_y - 0.08 - body_h * 0.46, cz,
                     scale=min(width, body_h) * 0.69, rot_y=rot_y, offset_z=0.075)


def _add_bull_skull(A, x, y, z, scale, slim):
    M = T(x, y, z) @ R(rx=-.14) @ S(scale * (.82 if slim else 1), scale, scale)
    A.ico(1, BONE_DARK, M @ S(1, .94, .68), sub=2)
    A.ico(1, IVORY, M @ T(0, .2, .25) @ S(.87, .83, .65), sub=2)
    A.tube([(0, .42, .57), (0, -.52, .66), (0, -1.28, .75), (0, -1.85, .7)],
           [.56, .53, .38, .28], IVORY, M=M, rseg=9)
    for side in (-1, 1):
        A.tube([(side*.15, .49, .78), (side*.58, .28, .79), (side*.97, .2, .56)],
               [.06, .15, .08], IVORY, M=M, rseg=6)
        eye = M @ T(side * .68, -.18, .62) @ R(ry=side * .38, rz=side * .44)
        A.ico(1, SOCKET, eye @ S(.38, .31, .19), sub=2)
        A.torus(.35, .082, IVORY, eye @ S(1.16, 1, 1), seg=12, rseg=5)
        A.ico(1, SOCKET, M @ T(side * .15, -1.43, 1.01) @ S(.11, .29, .09), sub=2)
        A.tube([(side * .95, -.25, .23), (side * .59, -.84, .38), (side * .28, -1.81, .69)],
               [.19, .12, .08], IVORY, M=M, rseg=6)
        horn, radii = [], []
        for i in range(13):
            t = i / 12
            horn.append((side * (.71 + 1.99 * (1.55 * t - .55 * t*t)),
                         .45 + .42 * t + 1.54 * t*t, .45 * math.sin(t * math.pi)))
            radii.append(.42 * (1 - t) + .018)
        A.tube(horn, radii, IVORY, M=M, rseg=9)
        for i in (1, 2, 3):
            A.tube(horn[i:i+2], [radii[i] + .04, radii[i+1]], BONE_DARK, M=M, rseg=9)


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
        rads.append(base_r * (1.0 - 0.985 * (t ** 1.15)))
    A.tube(pts, rads, IVORY, rseg=7, smooth=True, caps=True)
    A.box(base_r * 2.5, 0.68, base_r * 2.5, BASALT_DEEP, T(x0, y0 + 0.30, z0))
    for idx in (1,):
        p = pts[idx]
        d = [pts[idx + 1][c] - pts[idx - 1][c] for c in range(3)]
        rz_b = math.atan2(-d[0], d[1])
        r = rads[idx] * 1.10
        A.cyl(r, r, 0.26, DARK_IRON, T(p[0], p[1], p[2]) @ R(rz=rz_b), seg=7, smooth=False)


def _add_brazier(A, x, y, z, s=1.0):
    A.cyl(0.68 * s, 0.42 * s, 0.80 * s, DARK_IRON, T(x, y + 0.40 * s, z), seg=6, smooth=False)
    A.torus(0.65 * s, 0.06 * s, IRON, T(x, y + 0.78 * s, z) @ R(rx=math.pi / 2), seg=8, rseg=4, smooth=False)
    flame(A, x, y + 0.76 * s, z, s=1.42 * s)


def _add_wood_watchtower(A, x, y, z, h=16.6, w=4.6):
    w_bot = w * 1.38
    w_top = w * 0.92
    A.box(w_bot + 0.8, 2.2, w_bot + 0.8, WALL_STONE, T(x, y + 1.1, z))
    A.box(w_bot + 1.0, 0.36, w_bot + 1.0, WALL_LIGHT, T(x, y + 2.30, z))
    deck_y = y + h
    for sx in (-1, 1):
        for sz in (-1, 1):
            A.box(.8, 1.6, .8, WALL_DARK, T(x + sx * w_bot * .44, y + 3, z + sz * w_bot * .44))
            A.cyl(.17, .23, 2.1, WOOD, T(x + sx * w_top * .55, deck_y + .6, z + sz * w_top * .55), seg=6)
        A.box(w_top + 2, .25, .34, WALL_LIGHT, T(x, deck_y + 1.22, z + sx * (w_top * .5 + .46)))
        A.box(.34, .25, w_top + 2, WALL_LIGHT, T(x + sx * (w_top * .5 + .46), deck_y + 1.22, z))
    for sx in (-1, 1):
        for sz in (-1, 1):
            A.tube([(x + sx * w_bot * 0.44, y + 2.3, z + sz * w_bot * 0.44),
                    (x + sx * w_top * 0.44, deck_y, z + sz * w_top * 0.44)],
                   [0.45, 0.32], DARK_WOOD, rseg=5, smooth=False)
            A.tube([(x + sx * w_bot * 0.42, y + 3.0, z - sz * w_bot * 0.40),
                    (x + sx * w_top * 0.42, deck_y - 0.9, z + sz * w_top * 0.42)],
                   0.21, WOOD, rseg=4, smooth=False)
            A.tube([(x - sx * w_bot * 0.40, y + 3.0, z + sz * w_bot * 0.42),
                    (x + sx * w_top * 0.42, deck_y - 0.9, z + sz * w_top * 0.42)],
                   0.21, WOOD, rseg=4, smooth=False)
    for frac in (0.42, 0.72):
        wy = y + h * frac
        ww = w_bot + (w_top - w_bot) * frac
        for sx in (-1, 1):
            A.box(ww * 0.92, 0.26, 0.26, WOOD, T(x, wy, z + sx * ww * 0.44))
            A.box(0.26, 0.26, ww * 0.92, WOOD, T(x + sx * ww * 0.44, wy, z))
    for sx in (-1, 1):
        for sz in (-1, 1):
            post_x, post_z = x + sx*w_top*.55, z + sz*w_top*.55
            A.cyl(.04, .28, 1.1, IVORY, T(post_x, deck_y+2, post_z), seg=6)
            for dy in (-1.6, -.48, .4):
                A.cyl(.49, .49, .23, ROPE, T(x+sx*w_top*.45, deck_y+dy, z+sz*w_top*.45), seg=8)
        A.box(w_top+2.6, .4, .44, WOOD, T(x, deck_y-.45, z+sx*w_top*.44))
        A.box(.44, .4, w_top+2.6, WOOD, T(x+sx*w_top*.44, deck_y-.45, z))
    A.box(w_top + 1.2, 0.52, w_top + 1.2, WOOD, T(x, deck_y, z))
    for sx in (-1, 1):
        A.box(w_top + 1.2, 0.96, 0.24, DARK_WOOD, T(x, deck_y + 0.70, z + sx * (w_top * 0.5 + 0.46)))
        A.box(0.24, 0.96, w_top + 1.2, DARK_WOOD, T(x + sx * (w_top * 0.5 + 0.46), deck_y + 0.70, z))
    _add_brazier(A, x, deck_y + 0.26, z, s=2.8)
    _add_banner(A, x, deck_y - 0.35, z + w_top * 0.64, width=3.1, height=10.5)
    _add_banner(A, x + (w_top * 0.64 if x > 0 else -w_top * 0.64), deck_y - 0.35, z, width=3.1, height=10.5,
                rot_y=math.pi / 2 if x > 0 else -math.pi / 2)


def _add_orc(A, x, y, z, tunic=ORC_BROWN, yaw=0.0, spear=False):
    M = T(x, y, z) @ R(ry=yaw)
    for side in (-1, 1):
        A.box(.22, .72, .32, DARK_WOOD, M @ T(side * .18, .36, 0) @ R(rz=side * .14))
        A.ico(.245, IRON, M @ T(side * .36, 1.33, 0), sub=0)
        A.cyl(.16, .115, .63, tunic, M @ T(side * .39, 1.01, .06) @ R(rx=-.28), seg=5)
    A.box(.72, .13, .48, DARK_IRON, M @ T(0, .81, 0))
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
    # Trần kín y = 27.0..27.55
    A.box(22.0, .55, 20.2, BASALT_DEEP, T(0, 27.275, -8.85))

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
        A.box(0.76, height, depth, SOCKET, T(side * 3.42, HALL_Y0 + height / 2, mid_z))
        for row in range(4):
            joints = (0, 0.25, 0.5, 0.75, 1) if row % 2 == 0 else (0, 0.125, 0.375, 0.625, 0.875, 1)
            for k, (a, b) in enumerate(zip(joints, joints[1:])):
                A.box(0.24, height / 4, (b - a) * depth, (BASALT_DEEP, SOCKET, DARK_WOOD)[(k + row) % 3],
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
            A.box(1.96, 1.20, 0.60, (WALL_DARK, BASALT_DEEP)[row % 2],
                  T(side * 3.98, HALL_Y0 + 0.6 + 1.2 * row, MOUTH_Z + 0.16), bevel=0.065)
        # Đuốc gắn vào mặt trước hai trụ.
        A.tube([(side * 4.0, 13.9, 9.0), (side * 4.0, 14.45, 9.24)], 0.12, DARK_IRON)
        _add_brazier(A, side * 4.0, 14.4, 9.24, s=1.55)
    _arch_stones(A, spring_y, (3.0, 3.0), (4.96, 6.0), MOUTH_Z - 0.14, MOUTH_Z + 0.48,
                 13, (WALL_DARK, BASALT_DEEP, WALL_DARK))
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

    # Ốp gỗ trên vòm che mép mái hầm, mặt dưới cao hơn đỉnh thông thuỷ.
    for i in range(-8, 9):
        A.box(.97, 10, 1, WOOD if i % 3 else DARK_WOOD, T(i, 24.6, 8.35))
    for side in (-1, 1):
        for i in range(4):
            A.cyl(.54, .68, 16 + i, DARK_WOOD if i % 2 else WOOD,
                  T(side * (5.5 + i), 18 + i / 2, 8.55), seg=8)
        for x in (6.2, 10.7, 14.1):
            A.cyl(.21, .29, 14, WOOD, T(side*x, 16.5, 9.32), seg=7)
            for y in (10, 17, 21.9):
                A.cyl(.34, .34, .44, DARK_IRON, T(side*x, y, 9.32), seg=8)
        _add_banner(A, side*12.3, 24.3, 10.1, 1.8, 9.2)
        _add_bull_skull(A, side * 12.3, 27.1, 11, 2.9, False)
        _add_bull_skull(A, side * 5.9, 26.7, 10.8, 2.3, True)
        _add_banner(A, side * 19.5, 28.5, 10.2, 3.8, 13)
    _add_banner(A, 0, 28.6, 10.48, 5.4, 9.6)


def _paving(A, x, y, z, w, d, rng, colors=(PAVE_A, PAVE_B, PAVE_C)):
    nx, nz = round(w / 2.7), round(d / 2)
    for i in range(nx):
        for j in range(nz):
            A.box(w / nx - .035, .15, d / nz - .035, rng.choice(colors),
                  T(x + w * ((i + .5) / nx - .5), y - .075, z + d * ((j + .5) / nz - .5)))


def _parapet(A, x, y, z, length, turn=False):
    M = T(x, y, z) @ R(ry=math.pi / 2 if turn else 0)
    A.box(length, 1, .8, WALL_STONE, M @ T(0, .5, 0))
    A.box(length, .18, 1, PAVE_A, M @ T(0, 1, 0))
    n = round(length / 2.4)
    for i in range(n):
        post = M @ T(length * ((i + .5) / n - .5), 1.4, 0)
        A.box(.62, .72, .78, WALL_DARK, post)
        A.box(.77, .17, .9, WALL_LIGHT, post @ T(0, .4, 0))


def _courses(A, x, top, z, width, rows, turn=0):
    M = T(x, top, z) @ R(ry=turn)
    n = round(width / 2)
    rng = random.Random(round(x * 10 + z))
    for row in range(rows):
        cuts = [0] + [(i + .5 * (row % 2) + rng.uniform(-.13, .13)) / n for i in range(1 - row % 2, n)] + [1]
        for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
            col = (WALL_STONE, WALL_DARK, WALL_STONE, WALL_LIGHT, WALL_STONE)[rng.randrange(5)]
            A.box(width * (b - a) - .04, .83, .32, col,
                  M @ T(width * ((a + b) / 2 - .5), -.87 * (row + .5), 0))


def fortress_outer():
    A = Asset('fortress')
    rng = random.Random(500)
    _build_hall_shell(A)
    # Sân lát chìm nối hai vai vách, phủ kín phần khoét của sảnh.
    A.box(30, .6, 28, WALL_DARK, T(0, 27.4, -8.5))
    _paving(A, 0, 27.85, -8.5, 30, 28, rng, (BASALT_DEEP, WALL_DARK, WALL_DARK))
    A.box(18, 8.75, 2.6, DARK_WOOD, T(0, 24.025, 6.8))
    _parapet(A, 0, 27.85, -20, 28)
    A.cyl(.12, .18, 9, WOOD, T(3, 32, -13), seg=7)
    A.cyl(.015, .28, 1, GOLD, T(3, 37, -13), seg=6)
    _add_banner(A, 3, 36, -12.78, 2.35, 6.1)
    for side in (-1, 1):
        _parapet(A, side * 13.6, 27.85, -8, 24, True)
        A.box(5.5, 19, 3.4, DARK_WOOD, T(side * 11.7, 19, 6.85))
        for j in range(5):
            A.cyl(.56, .62, 19, WOOD if j % 2 else DARK_WOOD,
                  T(side * (9.4 + j * 1.06), 19, 8.6), seg=7)
    _build_tunnel(A)
    _build_portal(A)
    _build_trophy_rack(A)

    # Le hai cánh sân dưới qua hai bên thang nam, giữ trống đường lên giữa sân.
    A.box(56, 6.7, 6, WALL_DARK, T(0, 6.2, 9))
    _paving(A, 0, 9.7, 10.3, 56, 3.4, rng)
    for side in (-1, 1):
        A.box(20, 6.7, 6, WALL_DARK, T(side * 18, 6.2, 15))
        _paving(A, side * 18, 9.7, 15, 20, 6, rng)
    for side in (-1, 1):
        A.box(35, 6, 24, WALL_DARK, T(side * 23, .55, 19))
        _paving(A, side * 23, 3.7, 19, 35, 24, rng)
        _courses(A, side * 23, 3.52, 31.08, 35, 7)
        _courses(A, side * 40.55, 3.52, 19, 24, 7, side * math.pi / 2)
        for px in (6.5, 18, 30, 39.8):
            for row in range(7):
                A.box(1.7, .95, 1.45, WALL_STONE if row % 2 else WALL_DARK,
                      T(side * px, 2.86 - row, 31.25))
            A.box(1.95, .55, 1.6, WALL_LIGHT, T(side * px, 3.53, 31))
        A.box(35.3, .34, 1.3, WALL_DARK, T(side * 23, 3.14, 31))
        A.box(35.3, .22, 1.4, WALL_LIGHT, T(side * 23, 3.42, 31))
        _parapet(A, side * 23, 3.7, 30.6, 35)
        _parapet(A, side * 40, 3.7, 19, 24, True)
        _parapet(A, side * 5.95, 3.7, 24.5, 13, True)
        for y, col in ((9.04, WALL_DARK), (9.42, WALL_LIGHT)):
            A.box(20.35, .36, 1.05, col, T(side*18, y, 18))
        _parapet(A, side * 18, 9.7, 17.6, 20)
        _parapet(A, side * 27.6, 9.7, 12, 11, True)
        _add_tusk(A, side * 14, 9.7, 12, 11, 1.8, 4.6)
        x = side * 23
        A.box(6, 3, 5, WALL_STONE, T(x, 11.2, 11))
        A.box(6.7, .4, 5.7, WALL_LIGHT, T(x, 12.8, 11))
        for dx in (-2.6, 2.6):
            for dz in (-2, 2):
                A.box(.7, 4.2, .7, WALL_DARK, T(x + dx, 11.8, 11 + dz))
                A.box(.9, .32, .9, PAVE_A, T(x + dx, 13.95, 11 + dz))
        for dx in (-1.5, 0, 1.5):
            A.box(.85, 1.95, .12, BASALT_DEEP, T(x + dx, 11.35, 13.55))
        _add_brazier(A, x, 13, 11, 3)
        _add_wood_watchtower(A, side * 35, 3.7, 18, h=17, w=5.4)
        for j in range(4):
            x = side * (10.5 + 5 * j)
            for y, width, col in ((3.95, 1.75, WALL_DARK), (8.88, 1.74, WALL_LIGHT)):
                A.box(width, .48, 1.18, col, T(x + side*2.5, y, 18.1))
            A.box(3.6, 3.25, .32, SOCKET, T(x, 5.32, 18))
            A.cyl(1.8, 1.8, .29, SOCKET, T(x, 6.9, 18) @ R(rx=math.pi / 2), seg=16)
            A.tube([(x + 1.9 * math.cos(i * math.pi / 10), 6.9 + 1.9 * math.sin(i * math.pi / 10), 18.2)
                    for i in range(11)], .27, WALL_STONE, rseg=5)
            A.box(1.3, 5.5, .8, WALL_STONE, T(x + side * 2.5, 6.45, 18.1))
            _add_brazier(A, x + side * 1.45, 5.6, 18.5, .85)

    # Bậc chính từ sân cao xuống chiếu nghỉ đầu thang nam.
    for k in range(14):
        top = 9.7 - (k + 1) * 6 / 14
        z = 12 + (k + .5) * 5.5 / 14
        A.box(14, top, .41, PAVE_A if k % 2 else PAVE_C, T(0, top / 2, z))
        for side in (-1, 1):
            A.box(.85, top + 1, .41, WALL_LIGHT, T(side * 7.4, (top + 1) / 2, z))

    A.box(9, 14, 6, WALL_STONE, T(-11, -3.35, 33))
    _paving(A, -11, 3.7, 33, 9, 6, rng)
    _parapet(A, -11, 3.7, 35.6, 9)
    _courses(A, -11, 3.55, 36.05, 9, 16)
    for side in (-1, 1):
        _courses(A, -11 + side * 4.55, 3.55, 33, 6, 16, side * math.pi / 2)
        _parapet(A, -11 + side * 4, 3.7, 33, 6, True)
    _add_banner(A, -11, 3.3, 36.4, 3.7, 7.8)
    occupied = []
    for attempt in range(600):
        i = len(occupied)
        if i >= 72:
            break
        side = rng.choice((-1, 1))
        if i < 24:
            x, y, z = side * rng.uniform(9, 26), 9.7, rng.uniform(14.4, 16.8)
        elif i < 34:
            x, y, z = side * rng.uniform(1.5, 10), 9.7, rng.uniform(9.7, 11.6)
        else:
            x, y, z = side * rng.uniform(8, 30), 3.7, rng.uniform(19.4, 29)
        if any((x - ox)**2 + (z - oz)**2 < 1.35 for ox, oz in occupied):
            continue
        occupied.append((x, z))
        _add_orc(A, x, y, z, ORC_RED if i % 4 == 0 else ORC_BROWN, rng.uniform(0, TAU), i % 5 == 0)

    # 7. CẦU THANG ĐÁ 20 BẬC CHẠY XUỐNG NAM (giữ nguyên vị trí & độ dốc z 17.5→54.55)
    for k in range(20):
        sy = 3.0 - k * 1.35
        sz = 17.5 + k * 1.95
        support_h = max(2.0, sy + 28.0)
        A.box(10.0, support_h, 1.93, BASALT_DEEP, T(0, sy - support_h * 0.5 + 0.1, sz))
        A.box(9.6, 1.4, 1.97, WALL_STONE if k % 2 else WALL_DARK, T(0, sy, sz))
        A.box(9.7, .19, 2, PAVE_B, T(0, sy+.61, sz))
        for sx in (-1, 1):
            A.box(0.88, 2.15, 2.1, WALL_STONE, T(sx * 4.9, sy + 0.85, sz))
        if k in (2, 8, 14, 18):
            for sx in (-1, 1):
                _add_brazier(A, sx * 4.9, sy + 1.92, sz, s=0.68)
        if k in (4, 10, 16):
            _add_orc(A, -3.6, sy + 0.70, sz, tunic=ORC_RED, yaw=0.0, spear=True)
            _add_orc(A, 3.6, sy + 0.70, sz, tunic=ORC_RED, yaw=0.0, spear=True)

    return A
