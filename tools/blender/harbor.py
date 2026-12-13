# Cảng Vân Nhai: nhà phố hai tầng, đình, tháp, tường thành, cầu tàu, thuyền buồm, quầy chợ, mặt kho, hải đăng.
# Kích thước khớp mẫu trong models.js / wonders.js (trước khi nhân tỉ lệ khi đặt).
from lib import *

PL = [0xe6d8bd, 0xddd0b4, 0xece2cc]
WOOD = 0x5a3c26; WOOD_D = 0x3a2618; RED = 0xa8402f
STONE = [0xb8b2a0, 0xa8a290, 0xc4bea8]
ROOFT = 0xf2f2f2  # ngói trắng: màu thật lấy từ instance (cờ t)

def win(A, x, y, z, w, h, M, rot=0.0):
    Mw = M @ T(x, y, z) @ R(ry=rot)
    A.box(w, h, 0.02, 0x4a3020, Mw, flag='g1')
    A.box(w + 0.06, 0.04, 0.05, WOOD_D, Mw @ T(0, h / 2, 0.01))
    A.box(w + 0.06, 0.04, 0.05, WOOD_D, Mw @ T(0, -h / 2, 0.01))
    for k in range(3):
        A.box(0.015, h, 0.03, WOOD_D, Mw @ T(-w / 2 + w * (k + 0.5) / 3, 0, 0.02))

def house():
    A = Asset('bm_house')
    I = Matrix()
    rng = random.Random(3)
    # tầng dưới: cửa hàng mở, cột gỗ; tầng trên: vách trát, cửa sổ song
    A.box(1.16, 0.08, 0.86, 0x9a9286, T(0, 0.04, 0), bevel=0.01)
    A.box(1.1, 0.3, 0.8, rng.choice(PL), T(0, 0.23, 0))
    A.box(1.1, 0.26, 0.8, rng.choice(PL), T(0, 0.51, 0))
    for x in (-0.53, -0.18, 0.18, 0.53):
        A.box(0.05, 0.62, 0.05, WOOD, T(x, 0.31, 0.41))
        A.box(0.05, 0.62, 0.05, WOOD, T(x, 0.31, -0.41))
    A.box(1.14, 0.05, 0.84, WOOD, T(0, 0.38, 0))
    A.box(1.18, 0.04, 0.12, WOOD_D, T(0, 0.4, 0.45))
    # mái hiên tầng dưới
    A.box(1.2, 0.025, 0.2, ROOFT, T(0, 0.4, 0.5) @ R(rx=0.35), flag='t')
    A.box(0.3, 0.26, 0.02, WOOD_D, T(-0.36, 0.17, 0.405))
    A.box(0.26, 0.22, 0.02, 0x4a3020, T(0.0, 0.17, 0.405), flag='g1')
    A.box(0.26, 0.22, 0.02, 0x4a3020, T(0.36, 0.17, 0.405), flag='g1')
    win(A, -0.25, 0.52, 0.405, 0.24, 0.14, I)
    win(A, 0.25, 0.52, 0.405, 0.24, 0.14, I)
    win(A, 0.25, 0.52, -0.405, 0.24, 0.14, I, math.pi)
    win(A, 0.555, 0.52, 0, 0.22, 0.14, I, math.pi / 2)
    win(A, -0.555, 0.52, 0, 0.22, 0.14, I, -math.pi / 2)
    # biển hiệu, đèn lồng đỏ
    A.box(0.3, 0.07, 0.02, 0x1a1a40, T(-0.36, 0.33, 0.43))
    A.sphere(0.045, 0xd8241c, T(0.5, 0.33, 0.47) @ S(1, 1.2, 1), seg=8, rings=6, flag='g0.35')
    # mái hai mái cong nhẹ, đầu hồi gỗ
    r = Roof(0.72, 0.56, 0.6, 0.42, lift=0.08, flare=0.05, y0=0.64)
    roof(A, r, ROOFT, ridge_col=0xd0d0d0, tile=0.012, tile_w=0.1, nv=4, thick=0.035, ends=True, orn=0.14, flag='t')
    return A

def hall():
    A = Asset('bm_hall')
    I = Matrix()
    A.box(1.7, 0.14, 1.2, 0x9a9286, T(0, 0.07, 0), bevel=0.02)
    for i in range(2):
        A.box(0.5, 0.045, 0.12, 0x9a9286, T(0, 0.02 + i * 0.05, 0.66 - i * 0.07))
    A.box(1.36, 0.7, 0.86, RED, T(0, 0.49, 0))
    for x in (-0.66, -0.33, 0, 0.33, 0.66):
        A.cyl(0.035, 0.04, 0.72, 0x8a1e18, T(x, 0.5, 0.5), seg=8)
        A.lathe([(0, 0), (0.06, 0), (0.06, 0.04), (0, 0.04)], 0x9a9286, T(x, 0.14, 0.5), seg=8)
    A.box(1.45, 0.06, 0.12, 0xd8a838, T(0, 0.86, 0.5))
    A.box(0.3, 0.46, 0.02, 0x3a1a10, T(0, 0.37, 0.435))
    for x in (-0.48, 0.48, -0.18, 0.18):
        if abs(x) > 0.3:
            win(A, x, 0.46, 0.435, 0.22, 0.26, I)
    for s in (-1, 1):
        win(A, s * 0.685, 0.48, 0, 0.3, 0.24, I, s * math.pi / 2)
    r1 = Roof(0.98, 0.72, 0.5, 0.34, lift=0.12, flare=0.06, y0=0.9)
    roof(A, r1, ROOFT, ridge_col=0xd0d0d0, tile=0.012, tile_w=0.1, nv=4, thick=0.035, ends=False, orn=0.16, flag='t')
    A.box(0.9, 0.36, 0.55, 0xe6d8bd, T(0, 1.32, 0))
    for x in (-0.25, 0.25):
        win(A, x, 1.32, 0.276, 0.18, 0.14, I)
    r2 = Roof(0.7, 0.48, 0.34, 0.42, lift=0.12, flare=0.06, y0=1.5)
    roof(A, r2, ROOFT, ridge_col=0xd0d0d0, tile=0.012, tile_w=0.1, nv=4, thick=0.035, orn=0.16, flag='t')
    for x in (-0.4, 0.4):
        A.sphere(0.04, 0xd8241c, T(x, 0.78, 0.6) @ S(1, 1.2, 1), seg=8, rings=6, flag='g0.35')
    return A

def pagoda():
    A = Asset('bm_pagoda')
    I = Matrix()
    A.box(2.6, 0.5, 2.6, 0x9a9286, T(0, 0.25, 0), bevel=0.03)
    A.box(0.8, 0.25, 0.5, 0x9a9286, T(0, 0.12, 1.5))
    y = 0.5
    for i in range(5):
        w = 1.7 - i * 0.24
        A.box(w, 0.72, w, RED, T(0, y + 0.36, 0))
        for k in range(4):
            Mk = R(ry=k * math.pi / 2) @ T(0, y + 0.38, w / 2 + 0.005)
            A.box(w * 0.28, 0.32, 0.02, 0x4a3020, Mk, flag='g1')
            A.box(w * 0.34, 0.04, 0.04, 0xd8a838, Mk @ T(0, 0.18, 0.01))
        for sx in (-1, 1):
            for sz in (-1, 1):
                A.cyl(0.04, 0.045, 0.72, 0x8a1e18, T(sx * w / 2, y + 0.36, sz * w / 2), seg=6)
        r = Roof(w * 0.92, w * 0.92, 0.04, 0.34, lift=0.16, flare=0.08, y0=y + 0.72)
        roof(A, r, ROOFT, ridge_col=0xd0d0d0, tile=0.014, tile_w=0.12, nv=4, thick=0.04, ends=False, orn=0.2, flag='t')
        A.sphere(0.035, 0xd8241c, T(w * 0.9, y + 0.7, w * 0.9) @ S(1, 1.3, 1), seg=6, rings=4, flag='g0.35')
        y += 1.08
    A.lathe([(0, 0), (0.12, 0), (0.14, 0.12), (0.06, 0.2), (0.1, 0.3), (0.05, 0.45), (0.02, 1.0), (0, 1.05)], 0xe8b84a, T(0, y - 0.05, 0), seg=10)
    for k in range(4):
        A.torus(0.08 - k * 0.012, 0.015, 0xe8b84a, T(0, y + 0.45 + k * 0.12, 0) @ R(rx=math.pi / 2), seg=10, rseg=4)
    return A

def wall():
    # một đoạn tường thành 1 đơn vị: đá xây, gờ, lỗ châu mai (màu đá nhuộm theo instance)
    rng = random.Random(9)
    A = Asset('bm_wall')
    for r in range(6):
        y = -0.3 + r * 0.22
        x = -0.5 + (0.0 if r % 2 == 0 else -0.17)
        while x < 0.5:
            w = rng.uniform(0.28, 0.4)
            x0, x1 = max(x, -0.5), min(x + w, 0.5)
            x += w
            if x1 - x0 < 0.06:
                continue
            for zs in (1, -1):
                A.box(x1 - x0 - 0.015, 0.205, 0.08, rng.choice([0xffffff, 0xf0f0ec, 0xe4e2dc]), T((x0 + x1) / 2, y + 0.11, zs * 0.24), flag='t')
    A.box(1.0, 1.3, 0.42, 0xd8d8d4, T(0, 0.35, 0), flag='t')
    A.box(1.0, 0.08, 0.62, 0xe8e8e4, T(0, 1.02, 0), bevel=0.01, flag='t')
    for x in (-0.25, 0.25):
        A.box(0.24, 0.24, 0.56, 0xf4f4f0, T(x, 1.18, 0), bevel=0.015, flag='t')
        A.box(0.24, 0.04, 0.58, 0xe0e0dc, T(x, 1.31, 0), flag='t')
    return A

def tower():
    rng = random.Random(10)
    A = Asset('bm_tower')
    A.box(1.4, 0.2, 1.4, STONE[1], T(0, -0.2, 0), bevel=0.02)
    for r in range(8):
        y = -0.3 + r * 0.25
        for k in range(4):
            Mk = R(ry=k * math.pi / 2)
            x = -0.65 + (0.0 if (r + k) % 2 == 0 else -0.18)
            while x < 0.65:
                w = rng.uniform(0.3, 0.45)
                x0, x1 = max(x, -0.65), min(x + w, 0.65)
                x += w
                if x1 - x0 < 0.06:
                    continue
                A.box(x1 - x0 - 0.015, 0.235, 0.08, rng.choice([0xffffff, 0xf0f0ec, 0xe4e2dc]), Mk @ T((x0 + x1) / 2, y + 0.125, 0.62), flag='t')
    A.box(1.2, 2.0, 1.2, 0xc8c8c4, T(0, 0.7, 0), flag='t')
    A.box(1.45, 0.1, 1.45, 0x9a9286, T(0, 1.73, 0), bevel=0.02)
    A.box(1.0, 0.55, 1.0, RED, T(0, 1.97, 0))
    for k in range(4):
        Mk = R(ry=k * math.pi / 2)
        A.box(0.36, 0.26, 0.02, 0x4a3020, Mk @ T(0, 1.97, 0.505), flag='g1')
        for x in (-0.48, 0.48):
            A.cyl(0.035, 0.04, 0.55, 0x8a1e18, Mk @ T(x, 1.97, 0.48), seg=6)
    for k in range(4):
        A.box(0.08, 0.3, 0.02, 0x161008, R(ry=k * math.pi / 2) @ T(0, 0.9, 0.665))
    r = Roof(0.95, 0.95, 0.06, 0.55, lift=0.2, flare=0.08, y0=2.24)
    roof(A, r, 0x3d5a66, ridge_col=0x2c4652, tile=0.016, tile_w=0.1, nv=5, thick=0.05, ends=False, orn=0.25)
    A.lathe([(0, 0), (0.08, 0), (0.06, 0.15), (0.02, 0.4), (0, 0.42)], 0xd8a838, T(0, 2.78, 0), seg=8)
    return A

def dock():
    rng = random.Random(12)
    A = Asset('bm_dock')
    for i in range(14):
        x = -1.5 + (i + 0.5) * 3 / 14
        A.box(3 / 14 - 0.018, 0.06, 0.55 + rng.uniform(-0.02, 0.03), rng.choice([0x8a6840, 0x7e5e38, 0x947248]), T(x, 0.25 + rng.uniform(-0.008, 0.008), rng.uniform(-0.01, 0.01)) @ R(rx=rng.uniform(-0.02, 0.02)), bevel=0.008)
    for z in (-0.22, 0.22):
        A.box(3.0, 0.08, 0.07, 0x5a4028, T(0, 0.19, z))
    for x in (-1.35, -0.45, 0.45, 1.35):
        for z in (-0.25, 0.25):
            A.cyl(0.055, 0.065, 1.1, 0x5a4028, T(x, -0.25, z), seg=7)
            A.torus(0.065, 0.012, 0x3a3a30, T(x, -0.32, z) @ R(rx=math.pi / 2), seg=10, rseg=4)
    for x in (-1.35, 1.35):
        A.cyl(0.07, 0.07, 0.25, 0x4a3420, T(x, 0.38, 0.25), seg=7)
        A.torus(0.08, 0.02, 0xc8b898, T(x, 0.36, 0.25) @ R(rx=math.pi / 2), seg=10, rseg=4)
    A.cyl(0.11, 0.11, 0.24, 0x6a5038, T(0.6, 0.4, -0.12), seg=10)
    A.box(0.22, 0.18, 0.2, 0x8a6a44, T(0.9, 0.37, 0.1), bevel=0.01)
    return A

def boat():
    # thuyền buồm gỗ: thân cong, mũi vểnh hướng +x, mui, cột buồm, buồm cánh dơi có nẹp tre
    A = Asset('bm_boat')
    L, Wd = 1.85, 0.6
    def hull(u, v):
        # u dọc thân (0 đuôi .. 1 mũi), v quanh mạn (0 mép trái .. 1 mép phải)
        x = -L / 2 + u * L
        half = Wd / 2 * (math.sin(math.pi * min(1.0, u * 1.08 + 0.05)) ** 0.7) * (1 - 0.3 * max(0, u - 0.7) / 0.3)
        a = math.pi * v
        y = -0.12 * math.sin(a) + 0.32 + 0.14 * (2 * u - 1) ** 4
        z = -math.cos(a) * half
        yb = 0.32 + 0.14 * (2 * u - 1) ** 4 - (0.3 * math.sin(a)) * (0.5 + 0.5 * math.sin(math.pi * u))
        return (x, yb, z)
    A.surface(hull, 18, 8, 0x8a5a34, thick=0.03)
    for v in (0.0, 1.0):
        A.tube([hull(u / 12, v) for u in range(13)], 0.025, 0x4e321f, rseg=5)
    A.surface(lambda u, v: (-L / 2 + 0.06 + u * (L - 0.18), 0.27, (v - 0.5) * Wd * 0.85 * math.sin(math.pi * min(1, u * 1.05 + 0.05)) ** 0.7), 10, 2, 0xc29a68)
    # mui thuyền
    A.surface(lambda u, v: (-0.62 + u * 0.5, 0.3 + 0.24 * math.sin(math.pi * v), (v - 0.5) * 0.46), 4, 8, 0x7a5a30, thick=0.02)
    for k in range(5):
        A.torus(0.24, 0.012, 0x4a3420, T(-0.6 + k * 0.12, 0.3, 0) @ R(ry=math.pi / 2), arc=math.pi, seg=8, rseg=3)
    # cột và buồm
    A.cyl(0.022, 0.03, 1.55, 0x4a3525, T(0.1, 1.0, 0), seg=6)
    def sail(u, v):
        x = 0.1 - 0.45 + u * 0.82 - 0.12 * v
        y = 0.5 + v * 1.0
        bil = 0.12 * math.sin(math.pi * u) * (1 - (2 * v - 1) ** 2)
        return (x + bil * 0.2, y, bil)
    A.surface(sail, 8, 6, 0xffffff, flag='t', smooth=True)
    for k in range(6):
        A.tube([sail(u / 6, k / 5) for u in range(7)], 0.01, 0x6a5038, rseg=3)
    A.cyl(0.015, 0.02, 0.9, 0x4a3525, T(0.7, 0.75, 0) @ R(rz=-0.25), seg=5)
    A.box(0.1, 0.06, 0.04, 0x4a3525, T(-0.95, 0.3, 0) @ R(rz=0.6))
    return A

def stall():
    A = Asset('bm_stall')
    A.box(0.72, 0.32, 0.46, 0x8a6840, T(0, 0.16, 0), bevel=0.01)
    A.box(0.76, 0.03, 0.5, 0x6a4a30, T(0, 0.335, 0))
    for x in (-0.34, 0.34):
        for z in (-0.21, 0.21):
            A.cyl(0.018, 0.02, 0.8, 0x5a4028, T(x, 0.4, z), seg=5)
    # mái vải sọc vươn ra trước
    A.surface(lambda u, v: (-0.45 + u * 0.9, 0.8 - 0.12 * v - 0.03 * math.sin(math.pi * u), -0.3 + v * 0.75), 8, 3, 0xffffff, flag='t', thick=0.01)
    for k in range(7):
        A.box(0.06, 0.07, 0.01, 0xffffff, T(-0.39 + k * 0.13, 0.64, 0.45), flag='t')
    rng = random.Random(4)
    for i in range(9):
        c = rng.choice([0xe0802a, 0x6a9a34, 0xd8c040, 0xb83a2a, 0x8a5a9a])
        A.sphere(0.04, c, T(-0.28 + (i % 5) * 0.12, 0.38, -0.08 + (i // 5) * 0.12), seg=6, rings=4)
    A.box(0.18, 0.1, 0.14, 0xa08050, T(0.2, 0.39, 0.1))
    A.lathe([(0, 0), (0.06, 0), (0.08, 0.08), (0.05, 0.14), (0, 0.14)], 0x8a5a3a, T(-0.45, 0, 0.3), seg=8)
    return A

def arcade_face():
    # mặt tường chắn đất của bậc thềm: cửa kho vòm cuốn đá, cánh gỗ, cửa sổ nhỏ, gờ đá; y=0 là mặt thềm dưới
    rng = random.Random(14)
    A = Asset('arcadeFace')
    for i in range(-2, 3):
        x = i * 2
        A.box(0.9, 1.15, 0.06, 0x2a1a10, T(x, 0.58, 0.0))
        for s in (-1, 1):
            A.box(0.42, 1.12, 0.05, 0x5a3c26, T(x + s * 0.22, 0.56, 0.04) @ R(ry=s * 0.0))
            for yy in (0.25, 0.85):
                A.box(0.4, 0.04, 0.02, 0x2a2a28, T(x + s * 0.22, yy, 0.07))
        A.surface(lambda u, v, x=x: (x + math.cos(math.pi * u) * 0.45 * v, 1.15 + math.sin(math.pi * u) * 0.45 * v, 0.02), 10, 2, 0x4a3020)
        n = 9
        for k in range(n):
            a = math.pi * (k + 0.5) / n
            A.box(0.17, 0.2, 0.14, rng.choice(STONE), T(x + math.cos(a) * 0.55, 1.15 + math.sin(a) * 0.55, 0.07) @ R(rz=a - math.pi / 2), bevel=0.015)
        for s in (-1, 1):
            for r in range(5):
                A.box(0.16 if r % 2 else 0.2, 0.22, 0.14, rng.choice(STONE), T(x + s * 0.55, 0.12 + r * 0.23, 0.07), bevel=0.015)
        win(A, x + 1, 2.2, 0.04, 0.34, 0.26, Matrix())
        A.box(0.46, 0.05, 0.12, rng.choice(STONE), T(x + 1, 2.04, 0.08))
        A.sphere(0.06, 0xd8241c, T(x + 1, 1.5, 0.2) @ S(1, 1.2, 1), seg=8, rings=6, flag='g0.35')
    A.box(10.4, 0.18, 0.25, 0xd8d0bc, T(0, 1.85, 0.1), bevel=0.02)
    A.box(10.4, 0.1, 0.2, 0xc8c0ac, T(0, 2.62, 0.08), bevel=0.02)
    return A

def light_top():
    A = Asset('lightTop')
    rng = random.Random(15)
    for r in range(9):
        y = r * 0.5
        rr = 1.25 - r * 0.028
        n = 14
        for k in range(n):
            a = (k + 0.5 * (r % 2)) / n * TAU
            A.box(rr * TAU / n * 0.96, 0.47, 0.25, rng.choice([0xe8e2d4, 0xdcd6c6, 0xf0eadc]), T(math.cos(a) * (rr - 0.1), y + 0.25, math.sin(a) * (rr - 0.1)) @ R(ry=-a + math.pi / 2), bevel=0.02)
    A.cyl(1.0, 1.2, 4.5, 0xc8c2b4, T(0, 2.25, 0), seg=14)
    A.box(0.5, 0.9, 0.05, 0x2a1a10, T(0, 0.45, 1.2))
    for y in (1.6, 3.1):
        A.box(0.22, 0.4, 0.05, 0x4a3020, T(0, y, 1.14), flag='g1')
    A.lathe([(0, 0), (1.45, 0), (1.45, 0.18), (1.2, 0.3), (0, 0.3)], 0x8a8478, T(0, 4.45, 0), seg=16)
    for k in range(16):
        a = k / 16 * TAU
        A.cyl(0.03, 0.03, 0.5, 0x3a3a3a, T(math.cos(a) * 1.35, 5.0, math.sin(a) * 1.35), seg=4, smooth=False)
    A.torus(1.35, 0.03, 0x3a3a3a, T(0, 5.25, 0) @ R(rx=math.pi / 2), seg=24, rseg=4)
    A.cyl(0.8, 0.8, 1.2, 0xfff0b0, T(0, 5.1, 0), seg=12, flag='g1.6')
    for k in range(6):
        a = k / 6 * TAU
        A.box(0.08, 1.2, 0.08, 0x3a3a3a, T(math.cos(a) * 0.8, 5.1, math.sin(a) * 0.8))
    r = Roof(1.3, 1.3, 0.06, 1.1, lift=0.35, flare=0.1, y0=5.7)
    roof(A, r, 0x3a4a5a, ridge_col=0x2c3a48, tile=0.03, tile_w=0.16, nv=6, thick=0.08, ends=False, orn=0.4, finial=lambda A, p: A.lathe([(0, 0), (0.15, 0), (0.18, 0.2), (0.08, 0.4), (0.03, 0.9), (0, 0.95)], 0xd8a838, T(p.x, p.y - 0.2, p.z), seg=10))
    return A

BUILDERS = {'bm_house': house, 'bm_hall': hall, 'bm_pagoda': pagoda, 'bm_wall': wall, 'bm_tower': tower, 'bm_dock': dock,
            'bm_boat': boat, 'bm_stall': stall, 'arcadeFace': arcade_face, 'lightTop': light_top}
FINISH = {'bm_wall': dict(weather=dict(amount=0.0, scale=3.0, grime=1.0, grime_h=0.5)), 'bm_tower': dict(weather=dict(amount=0.0, scale=2.0, grime=1.0, grime_h=0.8))}
