# Kim Liên Tự: chính điện, tam quan, lầu chuông. Kích thước khớp mô hình cũ trong wonders.js.
from lib import *

STONE = 0xc4bea8; STONE2 = 0xa8a290; STONE_D = 0x8e887a
RED = 0x9a2a22; RED_D = 0x5a1a16; LACQ = 0x8a1e18
GOLD = 0xd8a838; GOLD_D = 0xb08428; GOLD_L = 0xf0c860
TILE = 0xc89a34; TILE_D = 0xa87c26
BLUE = 0x2e4a6a; GREEN = 0x3a6a4a; WOOD_D = 0x2a1408
SLATE = 0x3a5a6a; SLATE_D = 0x2c4652

def column(A, x, z, y0, h, r=0.24, col=RED):
    # chân tảng hoa sen, thân sơn son, đầu cột và đấu củng
    A.lathe([(0.0, 0), (r * 1.9, 0), (r * 1.9, 0.12), (r * 1.6, 0.2), (r * 1.25, 0.32), (r * 1.1, 0.36), (0.0, 0.36)], STONE, T(x, y0, z), seg=14)
    A.cyl(r * 0.96, r, h - 0.7, col, T(x, y0 + 0.36 + (h - 0.7) / 2, z), seg=14)
    A.cyl(r * 1.15, r * 1.05, 0.14, GOLD, T(x, y0 + h - 0.27, z), seg=14)
    A.box(r * 3.0, 0.2, r * 3.0, GOLD_D, T(x, y0 + h - 0.1, z), bevel=0.03)

def bracket(A, x, z, y, out, col=RED, gold=GOLD):
    # đấu củng: ba tầng con sơn vươn ra đỡ mái
    for i in range(3):
        L = 0.5 + i * 0.35
        A.box(0.22, 0.16, L, col, T(x, y + i * 0.18, z + out * L / 2), bevel=0.03)
        A.box(0.3, 0.1, 0.3, gold, T(x, y + i * 0.18 + 0.12, z + out * (L - 0.1)), bevel=0.02)

def lattice(A, w, h, M, frame=RED_D, bar=GOLD, pitch=0.28, depth=0.08):
    A.box(w, 0.12, depth + 0.04, frame, M @ T(0, h / 2 - 0.06, 0))
    A.box(w, 0.12, depth + 0.04, frame, M @ T(0, -h / 2 + 0.06, 0))
    A.box(0.12, h, depth + 0.04, frame, M @ T(-w / 2 + 0.06, 0, 0))
    A.box(0.12, h, depth + 0.04, frame, M @ T(w / 2 - 0.06, 0, 0))
    nx = max(1, int((w - 0.2) / pitch)); ny = max(1, int((h - 0.2) / pitch))
    for i in range(1, nx):
        A.box(0.04, h - 0.2, depth, bar, M @ T(-w / 2 + w * i / nx, 0, 0))
    for j in range(1, ny):
        A.box(w - 0.2, 0.04, depth, bar, M @ T(0, -h / 2 + h * j / ny, 0))
    A.box(w - 0.2, h - 0.2, 0.02, 0x1a0c08, M @ T(0, 0, -depth / 2 - 0.02))

def balustrade(A, x0, z0, x1, z1, y, col=STONE, post=1.5, h=0.75):
    L = math.hypot(x1 - x0, z1 - z0)
    ang = math.atan2(x1 - x0, z1 - z0)
    M = T(x0, y, z0) @ R(ry=ang)
    n = max(1, round(L / post))
    for i in range(n + 1):
        d = L * i / n
        A.box(0.24, h + 0.1, 0.24, col, M @ T(0, (h + 0.1) / 2, d), bevel=0.03)
        A.sphere(0.13, col, M @ T(0, h + 0.2, d) @ S(1, 1.25, 1), seg=8, rings=6)
    A.box(0.16, 0.1, L, col, M @ T(0, h - 0.05, L / 2), bevel=0.02)
    A.box(0.2, 0.12, L, col, M @ T(0, 0.06, L / 2), bevel=0.02)
    nb = int(L / 0.32)
    for i in range(nb):
        d = (i + 0.5) * L / nb
        A.lathe([(0, 0.12), (0.06, 0.12), (0.08, 0.25), (0.045, 0.42), (0.07, 0.55), (0.05, h - 0.1), (0, h - 0.1)], col, M @ T(0, 0, d), seg=6)

def lotus_finial(A, p, scale=1.0, col=GOLD_L):
    M = T(p.x, p.y, p.z) @ S(scale)
    A.lathe([(0, 0), (0.45, 0), (0.5, 0.15), (0.3, 0.3), (0, 0.32)], GOLD_D, M, seg=12)
    for ring, (n, r, h, tilt) in enumerate([(8, 0.42, 0.55, 0.65), (8, 0.3, 0.6, 0.35)]):
        for i in range(n):
            a = TAU * (i + ring * 0.5) / n
            A.sphere(0.16, col, M @ T(0, 0.35 + ring * 0.12, 0) @ R(ry=-a) @ T(r * 0.6, h * 0.35, 0) @ R(rz=-tilt) @ S(0.55, 1.2, 0.35), seg=8, rings=6)
    A.sphere(0.2, col, M @ T(0, 0.85, 0) @ S(1, 1.5, 1), seg=10, rings=8)
    A.cyl(0.02, 0.06, 0.6, col, M @ T(0, 1.3, 0), seg=6)

def red_lantern(A, M):
    A.cyl(0.015, 0.015, 0.5, 0x3a2a1c, M @ T(0, 0.25, 0), seg=4, smooth=False)
    A.box(0.22, 0.06, 0.22, GOLD_D, M @ T(0, 0, 0))
    A.sphere(0.28, 0xd8241c, M @ T(0, -0.32, 0) @ S(1, 1.15, 1), seg=12, rings=8, flag='g0.35')
    A.box(0.22, 0.06, 0.22, GOLD_D, M @ T(0, -0.66, 0))
    for i in range(5):
        A.cyl(0.01, 0.01, 0.35, 0xd8241c, M @ T(-0.08 + i * 0.04, -0.86, 0), seg=3, smooth=False)

def gold_hall():
    A = Asset('goldHall')
    W, D = 14, 10
    # nền đá: bệ chân, thân có ô hộc chạm, gờ mặt
    A.box(17.6, 0.35, 13.6, STONE_D, T(0, 0.175, 0), bevel=0.05)
    A.box(17.0, 1.6, 13.0, STONE2, T(0, 1.15, 0), bevel=0.04)
    A.box(17.5, 0.28, 13.5, STONE, T(0, 2.1, 0), bevel=0.06)
    for side, (L, along, off) in enumerate([(17, 'x', 6.5), (17, 'x', -6.5), (13, 'z', 8.5), (13, 'z', -8.5)]):
        n = int(L / 2.1)
        for i in range(n):
            c = -L / 2 + (i + 0.5) * L / n
            if along == 'x':
                if off > 0 and abs(c) < 3.4:
                    continue
                A.box(1.6, 0.9, 0.08, STONE_D, T(c, 1.15, off + math.copysign(0.03, off)), bevel=0.02)
                A.box(1.3, 0.62, 0.1, STONE, T(c, 1.15, off + math.copysign(0.05, off)), bevel=0.04)
            else:
                A.box(0.08, 0.9, 1.6, STONE_D, T(off + math.copysign(0.03, off), 1.15, c), bevel=0.02)
                A.box(0.1, 0.62, 1.3, STONE, T(off + math.copysign(0.05, off), 1.15, c), bevel=0.04)
    # sân thềm lát gạch
    A.box(16.6, 0.04, 12.6, 0xb8b09c, T(0, 2.26, 0))
    # lan can đá quanh thềm, chừa lối bậc
    yb = 2.25
    balustrade(A, -8.2, 6.2, -3.1, 6.2, yb)
    balustrade(A, 3.1, 6.2, 8.2, 6.2, yb)
    balustrade(A, -8.2, -6.2, 8.2, -6.2, yb)
    balustrade(A, -8.2, -6.2, -8.2, 6.2, yb)
    balustrade(A, 8.2, -6.2, 8.2, 6.2, yb)
    # bậc: hai vế thang, giữa là ngự đạo chạm rồng mây
    n = 7
    for i in range(n):
        y = 2.25 - (i + 1) * 2.25 / n
        z = 6.5 + i * 0.5 + 0.25
        for s in (-1, 1):
            A.box(2.1, 2.25 / n, 0.5, STONE, T(s * 1.75, y + 2.25 / n / 2, z), bevel=0.02)
    L = math.hypot(3.5, 2.25)
    ang = math.atan2(2.25, 3.5)
    M = T(0, 1.125, 6.5 + 1.75) @ R(rx=ang)
    A.box(1.4, 0.25, L, STONE2, M, bevel=0.04)
    for i in range(9):
        t = (i + 0.5) / 9
        A.tube([(-0.5 + 1.0 * k / 8, 0.14 + 0.05 * math.sin(k * 1.4 + i), -L / 2 + t * L + 0.12 * math.sin(k * 0.9 + i * 2)) for k in range(9)], 0.06, STONE, M, rseg=5)
    for s in (-1, 1):
        # thành bậc có đầu cuộn sóng
        x = s * 3.0
        A.tube([(x, 2.6, 6.4), (x, 0.55, 6.5 + 3.4)], 0.2, STONE, rseg=8)
        A.box(0.42, 0.42, 0.9, STONE2, T(x, 0.21, 6.5 + 3.75), bevel=0.06)
        curl = [(x, 0.65 + 0.3 * math.sin(a) * (1 - a / 7), 6.5 + 3.55 + 0.32 * math.cos(a) * (1 - a / 7) - 0.3) for a in [j * 0.5 for j in range(13)]]
        A.tube(curl, [0.2 - 0.01 * j for j in range(13)], STONE, rseg=8)
    y0 = 2.3
    # cột: hàng hiên trước, hai bên, hàng sau
    H = 6.3
    cols = [(x, 5.0) for x in (-6.3, -4.2, -2.1, 2.1, 4.2, 6.3)] + [(s * 7.0, z) for z in (-4.6, -1.5, 1.5, 4.6) for s in (-1, 1)] + [(x, -5.0) for x in (-4.2, -2.1, 0, 2.1, 4.2)]
    for x, z in cols:
        column(A, x, z, y0, H)
    # tường gian giữa lùi vào trong hiên
    wz = 4.25
    A.box(W - 1.5, 6.0, D - 1.5, RED_D, T(0, y0 + 3.0, 0))
    A.box(W - 1.3, 0.35, D - 1.3, STONE, T(0, y0 + 0.17, 0))
    # cửa chính mở hai cánh (cửa vào chính điện)
    A.box(3.6, 5.0, 0.1, WOOD_D, T(0, y0 + 2.5, wz + 0.01))
    A.box(4.2, 0.35, 0.3, GOLD_D, T(0, y0 + 5.15, wz + 0.1), bevel=0.04)
    for s in (-1, 1):
        A.box(0.3, 5.3, 0.3, GOLD_D, T(s * 1.95, y0 + 2.65, wz + 0.1), bevel=0.04)
        leaf = T(s * 1.8, y0 + 2.5, wz + 0.05) @ R(ry=s * -1.25) @ T(-s * 0.9, 0, 0)
        A.box(1.8, 4.9, 0.12, LACQ, leaf, bevel=0.02)
        for r in range(5):
            for c in range(3):
                A.sphere(0.05, GOLD_L, leaf @ T(-0.55 + c * 0.55, -1.9 + r * 0.95, 0.08), seg=6, rings=4)
        A.torus(0.14, 0.025, GOLD, leaf @ T(-s * 0.55, 0, 0.1), seg=12, rseg=4)
    # các gian bên: cửa bức bàn ô song mắt cáo, dưới là ván sơn
    for s in (-1, 1):
        for c in (3.15, 5.1):
            x = s * c
            lattice(A, 1.75, 3.2, T(x, y0 + 3.4, wz + 0.05))
            A.box(1.75, 1.3, 0.12, LACQ, T(x, y0 + 1.0, wz + 0.04), bevel=0.02)
            A.box(1.3, 0.85, 0.14, GOLD_D, T(x, y0 + 1.0, wz + 0.05), bevel=0.02)
    for s in (-1, 1):
        for z in (-2.8, 0, 2.8):
            lattice(A, 2.0, 2.4, T(s * 6.26, y0 + 3.6, z) @ R(ry=s * math.pi / 2))
    # xà và diềm hoạ tiết dưới mái
    for z in (5.0, -5.0):
        A.box(14.6, 0.45, 0.4, RED, T(0, y0 + H + 0.05, z), bevel=0.04)
    for x in (-7.0, 7.0):
        A.box(0.4, 0.45, 10.4, RED, T(x, y0 + H + 0.05, 0), bevel=0.04)
    band = y0 + H + 0.45
    A.box(14.6, 0.5, 10.6, GOLD, T(0, band, 0), bevel=0.04)
    for i in range(24):
        x = -6.9 + i * 0.6
        A.box(0.45, 0.32, 0.06, (BLUE, GREEN)[i % 2], T(x + 0.3, band, 5.32))
        A.box(0.45, 0.32, 0.06, (BLUE, GREEN)[i % 2], T(x + 0.3, band, -5.32))
    for x in (-7.0, -4.2, -2.1, 0, 2.1, 4.2, 7.0):
        for z, o in ((5.0, 1), (-5.0, -1)):
            bracket(A, x, z, band + 0.3, o)
    # mái dưới
    r1 = Roof(11.6, 8.8, 6.6, 2.6, lift=1.3, flare=0.08, y0=band + 0.72)
    roof(A, r1, TILE, ridge_col=TILE_D, ends=False)
    # gác trên: tường đỏ, cửa sổ hoa chanh, cột góc
    yu = r1.y0 + 2.0
    A.box(8.6, 2.0, 6.0, RED_D, T(0, yu + 1.0, 0))
    for s in (-1, 1):
        for x in (-2.6, 0, 2.6):
            lattice(A, 1.6, 1.0, T(x, yu + 1.1, s * 3.02) @ R(ry=0 if s > 0 else math.pi), pitch=0.2)
        for z in (-2.95, 2.95):
            A.cyl(0.17, 0.18, 2.1, RED, T(s * 4.25, yu + 1.05, z), seg=10)
    A.box(9.2, 0.35, 6.6, GOLD, T(0, yu + 2.15, 0), bevel=0.04)
    for x in (-4.25, -1.4, 1.4, 4.25):
        for z, o in ((2.95, 1), (-2.95, -1)):
            bracket(A, x, z, yu + 2.3, o)
    # mái trên có nóc, đầu kìm cuộn và búp sen vàng giữa nóc
    r2 = Roof(7.6, 5.6, 4.2, 2.7, lift=1.1, flare=0.1, y0=yu + 2.75)
    roof(A, r2, TILE, ridge_col=TILE_D, finial=lambda A, p: lotus_finial(A, p + Vector((0, 0.15, 0)), 1.3))
    # đèn lồng treo ở hiên
    for x in (-5.25, -3.15, 3.15, 5.25):
        red_lantern(A, T(x, y0 + 5.6, 5.0))
    return A

def gate_hall():
    A = Asset('gateHall')
    # nền, bậc hai mặt
    A.box(9.6, 0.25, 3.6, STONE_D, T(0, 0.125, 0), bevel=0.04)
    A.box(9.0, 0.22, 3.0, STONE, T(0, 0.36, 0), bevel=0.04)
    for z in (1.85, -1.85):
        A.box(3.0, 0.2, 0.5, STONE, T(0, 0.1, z + (0.0)), bevel=0.03)
    y0 = 0.47
    # gian giữa cao, hai gian bên thấp có tường và cửa sổ tròn
    for x in (-1.3, 1.3):
        for z in (0.85, -0.85):
            column(A, x, z, y0, 4.6, r=0.22)
    for s in (-1, 1):
        for x in (2.6, 4.2):
            for z in (0.85, -0.85):
                column(A, s * x, z, y0, 3.3, r=0.2)
        cx = s * 3.4
        A.box(1.6, 3.0, 1.5, 0xe8dcc4, T(cx, y0 + 1.5, 0))
        A.box(1.7, 0.3, 1.6, STONE2, T(cx, y0 + 0.15, 0))
        for z, rot in ((0.76, 0), (-0.76, math.pi)):
            M = T(cx, y0 + 1.8, z) @ R(ry=rot)
            A.torus(0.5, 0.07, RED, M, seg=20, rseg=6)
            for i in range(5):
                A.box(0.04, 0.95, 0.05, GOLD_D, M @ T(-0.4 + i * 0.2, 0, -0.02))
                A.box(0.95, 0.04, 0.05, GOLD_D, M @ T(0, -0.4 + i * 0.2, -0.02))
            A.box(1.0, 1.0, 0.02, 0x1a0c08, M @ T(0, 0, -0.06))
        # mái gian bên
        r = Roof(1.7, 1.55, 0.9, 1.05, lift=0.55, flare=0.1, y0=y0 + 3.45)
        A.box(2.0, 0.3, 2.0, GOLD, T(cx, y0 + 3.35, 0), bevel=0.03)
        roof(A, r, SLATE, T(cx, 0, 0), ridge_col=SLATE_D, tile_w=0.3)
    # xà, biển hiệu
    A.box(3.2, 0.42, 2.1, RED, T(0, y0 + 4.75, 0), bevel=0.04)
    A.box(3.3, 0.3, 2.2, GOLD, T(0, y0 + 5.1, 0), bevel=0.04)
    for x in (-1.3, 0, 1.3):
        for z, o in ((0.85, 1), (-0.85, -1)):
            bracket(A, x, z, y0 + 5.25, o)
    A.box(2.2, 0.8, 0.12, 0x1a1a40, T(0, y0 + 4.05, 1.0), bevel=0.03)
    A.box(2.0, 0.65, 0.13, GOLD_D, T(0, y0 + 4.05, 1.0))
    A.box(1.85, 0.52, 0.14, 0x1a1a40, T(0, y0 + 4.05, 1.0))
    # bốn chữ Hán thếp vàng: mỗi chữ vài nét ngang, sổ, phẩy
    rng = random.Random(7)
    for i in range(4):
        cx = -0.66 + i * 0.44
        for k in range(5):
            w = rng.uniform(0.08, 0.26); h = 0.035
            ang = rng.choice([0, 0, math.pi / 2, 0.7, -0.7])
            A.box(w, h, 0.03, GOLD_L, T(cx + rng.uniform(-0.08, 0.08), y0 + 4.05 + rng.uniform(-0.15, 0.15), 1.08) @ R(rz=ang))
    r = Roof(3.3, 2.5, 1.7, 1.6, lift=0.9, flare=0.1, y0=y0 + 5.85)
    roof(A, r, SLATE, ridge_col=SLATE_D, tile_w=0.3, finial=lambda A, p: lotus_finial(A, p, 0.7))
    for x in (-1.3, 1.3):
        red_lantern(A, T(x, y0 + 3.9, 1.3))
    return A

def pavilion():
    # lầu chuông hai tầng mái
    A = Asset('pavilion')
    A.box(4.8, 0.3, 4.8, STONE_D, T(0, 0.15, 0), bevel=0.04)
    A.box(4.4, 0.32, 4.4, STONE, T(0, 0.46, 0), bevel=0.04)
    for i in range(3):
        A.box(1.6, 0.2, 0.35, STONE, T(0, 0.1 + i * 0.2, 2.6 - i * 0.3), bevel=0.02)
    y0 = 0.62
    for x, z in ((-1.6, -1.6), (1.6, -1.6), (1.6, 1.6), (-1.6, 1.6)):
        column(A, x, z, y0, 5.6, r=0.18)
    # lan can gỗ thấp ba mặt
    for (x0, z0, x1, z1) in ((-1.6, -1.6, 1.6, -1.6), (-1.6, -1.6, -1.6, 1.6), (1.6, -1.6, 1.6, 1.6)):
        L = math.hypot(x1 - x0, z1 - z0); ang = math.atan2(x1 - x0, z1 - z0)
        M = T(x0, y0, z0) @ R(ry=ang)
        A.box(0.1, 0.1, L, RED, M @ T(0, 0.8, L / 2))
        A.box(0.08, 0.08, L, RED, M @ T(0, 0.2, L / 2))
        for k in range(1, 9):
            A.box(0.05, 0.6, 0.05, RED, M @ T(0, 0.5, L * k / 9))
    # chuông đồng treo xà
    A.box(3.4, 0.22, 0.22, RED, T(0, y0 + 5.0, 0), bevel=0.03)
    A.cyl(0.03, 0.03, 0.4, 0x2a2a2a, T(0, y0 + 4.7, 0), seg=4, smooth=False)
    A.lathe([(0.0, 0.0), (0.62, 0.0), (0.6, 0.12), (0.5, 0.5), (0.46, 1.0), (0.4, 1.25), (0.2, 1.38), (0.0, 1.4)], 0x6a5a3a, T(0, y0 + 3.1, 0), seg=18)
    for k in range(4):
        A.torus(0.5 - k * 0.025, 0.025, 0x8a7a48, T(0, y0 + 3.3 + k * 0.28, 0) @ R(rx=math.pi / 2), seg=18, rseg=4)
    A.box(0.25, 0.25, 0.25, GOLD_D, T(0, y0 + 4.6, 0))
    A.box(4.0, 0.3, 4.0, GOLD, T(0, y0 + 5.45, 0), bevel=0.03)
    for x, z in ((-1.6, -1.6), (1.6, -1.6), (1.6, 1.6), (-1.6, 1.6)):
        bracket(A, x, z, y0 + 5.6, 1 if z > 0 else -1)
    r1 = Roof(2.9, 2.9, 0.25, 1.4, lift=0.75, flare=0.12, y0=y0 + 6.05)
    roof(A, r1, SLATE, ridge_col=SLATE_D, tile_w=0.3, ends=False)
    A.box(2.6, 1.0, 2.6, RED_D, T(0, y0 + 7.75, 0))
    for s in (-1, 1):
        lattice(A, 1.6, 0.6, T(0, y0 + 7.8, s * 1.31) @ R(ry=0 if s > 0 else math.pi), pitch=0.18)
    r2 = Roof(2.5, 2.5, 0.15, 1.6, lift=0.7, flare=0.12, y0=y0 + 8.25)
    roof(A, r2, SLATE, ridge_col=SLATE_D, tile_w=0.3, ends=False, finial=lambda A, p: (A.lathe([(0, 0), (0.25, 0), (0.3, 0.2), (0.18, 0.45), (0.28, 0.7), (0.12, 1.0), (0.03, 1.3), (0, 1.32)], GOLD, T(p.x, p.y - 0.25, p.z), seg=12)))
    return A

def meta_mesh(elements, res=0.045, thresh=0.6):
    """elements: (kiểu, (x,y,z), cỡ, stiffness, (sx,sy,sz) hoặc (đầu, cuối) cho capsule). Trả mesh đã chuyển."""
    mb = bpy.data.metaballs.new('mb')
    mb.resolution = res
    mb.render_resolution = res
    mb.threshold = thresh
    for kind, p, r, st, extra in elements:
        if kind == 'capsule':
            a, b = Vector(extra[0]), Vector(extra[1])
            e = mb.elements.new(type='CAPSULE')
            mid = (a + b) / 2
            d = b - a
            e.co = mid
            e.size_x = d.length / 2
            e.rotation = Vector((1, 0, 0)).rotation_difference(d.normalized())
        else:
            e = mb.elements.new(type='ELLIPSOID' if extra else 'BALL')
            e.co = p
            if extra:
                e.size_x, e.size_y, e.size_z = extra
        e.radius = r
        e.stiffness = st
    ob = bpy.data.objects.new('mbo', mb)
    bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    bpy.data.objects.remove(ob)
    return me

def lion():
    A = Asset('lion')
    LS, LD, PED = 0xb8b2a4, 0x9a948a, 0xa8a290
    # bệ: chân, thân có ô chạm, mặt bệ
    A.box(1.6, 0.22, 2.1, 0x8e887a, T(0, 0.11, 0), bevel=0.04)
    A.box(1.3, 0.8, 1.8, PED, T(0, 0.62, 0), bevel=0.03)
    for s in (-1, 1):
        A.box(0.06, 0.5, 1.3, 0x8e887a, T(s * 0.66, 0.62, 0), bevel=0.02)
    A.box(1.0, 0.5, 0.06, 0x8e887a, T(0, 0.62, 0.91), bevel=0.02)
    A.torus(0.16, 0.03, PED, T(0, 0.62, 0.95), seg=12, rseg=4)
    A.box(1.5, 0.17, 2.0, 0x8e887a, T(0, 1.105, 0), bevel=0.04)
    y = 1.19
    E = []
    def ball(p, r, st=2.0, sc=None):
        E.append(('ball', p, r, st, sc))
    # thân ngồi chắc nịch
    ball((0, y + 0.55, -0.28), 0.8, 2.0, (0.78, 0.8, 1.0))
    ball((0, y + 0.88, 0.1), 0.78, 2.0, (0.82, 1.0, 0.8))
    for s in (-1, 1):
        ball((s * 0.3, y + 0.33, -0.4), 0.6, 2.0, (0.72, 0.8, 1.0))
        ball((s * 0.36, y + 0.1, 0.02), 0.34, 2.0, (0.8, 0.5, 1.2))
    E.append(('capsule', None, 0.3, 2.0, ((-0.22, y + 0.12, 0.52), (-0.21, y + 0.9, 0.3))))
    E.append(('capsule', None, 0.28, 2.0, ((0.25, y + 0.5, 0.58), (0.22, y + 0.9, 0.3))))
    ball((-0.22, y + 0.09, 0.62), 0.3, 2.0, (0.9, 0.55, 1.15))
    ball((0.26, y + 0.5, 0.64), 0.28, 2.0, (0.9, 0.55, 1.15))
    # bờm khối, đầu to, mõm vuông, má bạnh, mày rậm, mũi sư tử (tất cả hoà vào nhau)
    ball((0, y + 1.42, 0.08), 0.95, 2.0, (0.95, 0.95, 0.75))
    ball((0, y + 1.45, 0.42), 0.72, 2.0, (1.0, 0.9, 0.85))
    ball((0, y + 1.28, 0.74), 0.44, 2.0, (1.05, 0.6, 0.7))
    ball((0, y + 1.4, 0.86), 0.2, 2.0, (1.4, 0.8, 0.9))
    for s in (-1, 1):
        ball((s * 0.22, y + 1.3, 0.66), 0.32, 2.0)
        ball((s * 0.17, y + 1.64, 0.64), 0.24, 2.0, (1.25, 0.6, 0.75))
        ball((s * 0.17, y + 1.5, 0.7), 0.17, 2.0)
    me = meta_mesh(E, res=0.035, thresh=0.5)
    from mathutils.bvhtree import BVHTree
    bmh = bmesh.new(); bmh.from_mesh(me)
    tree = BVHTree.FromBMesh(bmh)
    A.add_mesh(me, LS)
    bpy.data.meshes.remove(me)
    def hit(o, d):
        loc, nrm, _, _ = tree.ray_cast(Vector(o), Vector(d).normalized())
        return loc, nrm
    # mắt: con ngươi đá sẫm nằm trong hốc dưới mày
    for s in (-1, 1):
        loc, n = hit((s * 0.17, y + 1.5, 2.0), (0, 0, -1))
        if loc:
            A.sphere(0.055, 0x55504a, T(*(loc - n * 0.02)) @ S(1, 0.8, 0.6), seg=8, rings=6)
    # miệng há: rãnh sẫm dưới mõm, lưỡi
    loc, n = hit((0, y + 1.1, 2.0), (0, 0, -1))
    if loc:
        A.sphere(0.2, 0x3a3430, T(*(loc - n * 0.06)) @ S(1.25, 0.32, 0.6), seg=12, rings=6)
        A.sphere(0.08, 0x7a6a60, T(*(loc - n * 0.02 + Vector((0, -0.03, 0)))) @ S(1.2, 0.4, 0.8), seg=8, rings=4)
    loc, n = hit((0, y + 1.44, 2.0), (0, 0, -1))
    if loc:
        A.sphere(0.1, 0x8a8478, T(*(loc + n * 0.01)) @ S(1.5, 0.75, 0.7), seg=10, rings=6)
    # lọn bờm xoăn bám đúng mặt khối bờm: bắn tia từ tâm đầu ra mọi hướng phía trên và sau
    c = Vector((0, y + 1.45, 0.2))
    k = 0
    for i in range(160):
        # phân bố đều trên cầu (xoắn Fibonacci)
        zf = 1 - 2 * (i + 0.5) / 160
        a = i * 2.39996
        d = Vector((math.cos(a) * math.sqrt(1 - zf * zf), zf, math.sin(a) * math.sqrt(1 - zf * zf)))
        if d.z > 0.35 or d.y < -0.45:
            continue  # chừa mặt và cằm
        loc, n = hit(c, d)
        if not loc:
            continue
        r = 0.1 + 0.02 * math.sin(i * 1.7)
        A.sphere(r, LD, T(*(loc + n * 0.02)) @ S(1, 1, 1), seg=8, rings=6)
        A.sphere(r * 0.42, 0x8a847a, T(*(loc + n * (r * 0.72))) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ S(1, 1, 0.45), seg=6, rings=4)
        k += 1
    bmh.free()
    # đuôi xoăn dựng sau lưng
    for i in range(7):
        t = i / 6
        A.sphere(0.15 - t * 0.04, LD, T(0.05 * math.sin(t * 6), y + 0.95 - t * 0.6, -0.72 - math.sin(t * 3) * 0.08), seg=8, rings=6)
    # quả cầu chạm dưới chân phải
    A.sphere(0.26, LD, T(0.28, y + 0.27, 0.66), seg=14, rings=10)
    for i in range(3):
        A.torus(0.262, 0.018, 0x8e887a, T(0.28, y + 0.27, 0.66) @ R(rx=i * 1.05, rz=i * 0.6), seg=16, rseg=4)
    return A
