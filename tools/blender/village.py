# Làng Phong Tàn: nhà tranh vách đất khung gỗ, bản lành và bản bị đốt.
from lib import *
from mathutils import noise

PLASTER = [0xd6c4a0, 0xcdb895, 0xc8b28c]
TIMBER = 0x4a3424
THATCH = [0xb0904e, 0xa08040, 0xbc9c5a]
CHAR = 0x241a12
STONE = [0x8a8478, 0x9a9488, 0x7e786c]

def thatch_roof(A, rng, rw, rh, d, y0, col, burnt=False, missing_side=None):
    """Mái tranh dày, mép xơ không đều, bờ nóc bó rơm."""
    half = rw / 2
    for side in (-1, 1):
        if missing_side == side:
            continue
        def fn(u, v, side=side):
            # u dọc theo mái (z), v từ mép (0) lên nóc (1)
            z = (u - 0.5) * d
            x = side * half * (1 - v)
            y = y0 + rh * v
            n1 = noise.noise(Vector((u * 9, v * 4, side * 3.0)))
            sag = -0.08 * math.sin(math.pi * u) * (1 - v)
            edge = (1 - v) ** 6 * 0.12 * n1
            layer = (v * 7) % 1.0
            step = 0.07 * (1 - layer) ** 2
            return (x + side * (edge + step * 0.6), y + sag + 0.03 * n1 + step, z * (1 + 0.04 * (1 - v)))
        A.surface(fn, 16, 42, col, thick=0.3, smooth=True)
        # tua rơm xơ ở mép mái
        for i in range(22):
            u = (i + 0.5) / 22
            z = (u - 0.5) * d
            L = rng.uniform(0.15, 0.32)
            x = side * (half + 0.02)
            A.box(0.05, L, 0.14, rng.choice(THATCH), T(x, y0 - L * 0.3, z) @ R(rz=side * 0.65 + rng.uniform(-0.2, 0.2)), bevel=0.0)
    # bó rơm trên nóc
    if missing_side is None:
        A.cyl(0.17, 0.17, d + 0.1, col, T(0, y0 + rh + 0.02, 0) @ R(rx=math.pi / 2), seg=8)
        for k in range(5):
            z = -d / 2 + (k + 0.5) * d / 5
            A.torus(0.19, 0.03, TIMBER, T(0, y0 + rh + 0.02, z), seg=10, rseg=4)

def hut(ruined):
    rng = random.Random(51 if ruined else 52)
    A = Asset('hutRuin' if ruined else 'hut')
    W, D = 2.4, 1.8
    H = 1.1 if ruined else 1.5
    beam = CHAR if ruined else TIMBER
    # chân đá kè
    for side in range(4):
        L = W if side % 2 == 0 else D
        for i in range(int(L / 0.32)):
            t = -L / 2 + (i + 0.5) * L / int(L / 0.32)
            sz = rng.uniform(0.22, 0.3)
            p = (t, 0.08, D / 2 + 0.02) if side == 0 else (W / 2 + 0.02, 0.08, t) if side == 1 else (t, 0.08, -D / 2 - 0.02) if side == 2 else (-W / 2 - 0.02, 0.08, t)
            A.ico(sz * 0.6, rng.choice(STONE), T(*p) @ R(ry=rng.uniform(0, 3)) @ S(1.3, 0.7, 1), sub=1)
    # vách đất trát: từng ô giữa khung gỗ, màu loang
    panels = []
    for side, (L, M) in enumerate([(W, T(0, 0, D / 2)), (D, T(W / 2, 0, 0) @ R(ry=math.pi / 2)), (W, T(0, 0, -D / 2) @ R(ry=math.pi)), (D, T(-W / 2, 0, 0) @ R(ry=-math.pi / 2))]):
        n = 3 if L > 2 else 2
        for i in range(n):
            x0 = -L / 2 + i * L / n
            for j, (ya, yb) in enumerate(((0.15, H * 0.55), (H * 0.55, H))):
                if side == 0 and i == 0 and True:
                    continue  # chỗ cửa
                if side == 0 and i == 2 and j == 1:
                    continue  # chỗ cửa sổ
                if ruined and rng.random() < 0.3:
                    continue  # vách vỡ
                col = rng.choice(PLASTER) if not ruined else rng.choice([0x6a5a48, 0x5a4a3a, 0x8a7a62])
                A.box(L / n - 0.1, yb - ya - 0.06, 0.12, col, M @ T(x0 + L / n / 2, (ya + yb) / 2, -0.06), bevel=0.03)
        # khung: cột, xà ngang, thanh chéo
        for i in range(n + 1):
            A.box(0.13, H + 0.05, 0.13, beam, M @ T(-L / 2 + i * L / n, H / 2, 0), bevel=0.02)
        A.box(L + 0.16, 0.12, 0.15, beam, M @ T(0, H * 0.55, 0.01), bevel=0.02)
        A.box(L + 0.2, 0.14, 0.16, beam, M @ T(0, H, 0.01), bevel=0.02)
        A.box(L + 0.2, 0.12, 0.15, beam, M @ T(0, 0.14, 0.01), bevel=0.02)
        if side in (1, 3):
            A.box(0.08, math.hypot(L / n, H * 0.45), 0.08, beam, M @ T(-L / 4, H * 0.32, 0.03) @ R(rz=math.atan2(L / n, H * 0.45)))
    A.box(W - 0.2, H, D - 0.2, 0x2a2018, T(0, H / 2, 0))
    # cửa ván có bản lề sắt, cửa sổ chấn song
    dx = -W / 2 + W / 6
    if not ruined:
        for k in range(4):
            A.box(0.17, 1.08, 0.05, rng.choice([0x6a4e34, 0x5e4430, 0x725638]), T(dx - 0.27 + k * 0.18, 0.69, D / 2 + 0.02))
        for yy in (0.4, 0.95):
            A.box(0.66, 0.05, 0.03, 0x3a3a3a, T(dx, yy, D / 2 + 0.06))
    else:
        A.box(0.7, 1.05, 0.05, 0x1a120c, T(dx, 0.67, D / 2 + 0.01))
        for k in range(2):
            A.box(0.17, 0.9, 0.05, 0x3a2a1c, T(dx + 0.25 + k * 0.1, 0.35, D / 2 + 0.5) @ R(rx=-1.35, ry=0.3 * k))
    wx = W / 2 - W / 6
    A.box(0.62, 0.42, 0.06, 0x161008, T(wx, H * 0.78, D / 2))
    for k in range(4):
        A.cyl(0.025, 0.025, 0.42, beam, T(wx - 0.22 + k * 0.145, H * 0.78, D / 2 + 0.04), seg=5, smooth=False)
    if not ruined:
        A.box(0.34, 0.46, 0.04, 0x5e4430, T(wx + 0.5, H * 0.78, D / 2 + 0.2) @ R(ry=-1.2))
    # mái
    rw, rh = W + 0.7, 1.35
    if not ruined:
        thatch_roof(A, rng, rw, rh, D + 0.8, H, rng.choice(THATCH))
        # đầu hồi: tam giác ván gỗ dưới mái, có lỗ thông khói
        for zs in (1, -1):
            def gfn(u, v, zs=zs):
                x = (u - 0.5) * (W + 0.1) * (1 - v)
                return (x, H + 0.08 + v * (rh - 0.15), zs * (D / 2 + 0.02))
            A.surface(gfn, 6, 4, 0x6a4e34, thick=0.05, smooth=False)
            for k in range(5):
                A.box(0.04, rh * (1 - abs(k - 2) / 3), 0.03, 0x3a2a1c, T(-0.8 + k * 0.4, H + 0.08 + rh * (1 - abs(k - 2) / 3) / 2, zs * (D / 2 + 0.06)))
            A.box(0.3, 0.2, 0.06, 0x161008, T(0, H + rh * 0.55, zs * (D / 2 + 0.05)))
        # khói bếp: lỗ thông và ống đất
        A.box(0.3, 0.55, 0.3, 0x6a5a4a, T(0.6, H + rh * 0.72, -0.4), bevel=0.04)
        # củi, chum nước
        for k in range(6):
            A.cyl(0.07, 0.07, 0.9, 0x6a4e34, T(-W / 2 - 0.2, 0.1 + (k % 3) * 0.13, -0.3 + (k // 3) * 0.14 + (k % 3) * 0.06) @ R(rx=math.pi / 2), seg=6)
        A.lathe([(0, 0), (0.18, 0), (0.26, 0.18), (0.24, 0.42), (0.16, 0.5), (0.0, 0.5)], 0x8a5a3a, T(W / 2 + 0.3, 0, 0.5), seg=12)
    else:
        # mái sụp một nửa, rui cháy trơ ra
        thatch_roof(A, rng, rw, rh * 0.8, D + 0.5, H - 0.1, 0x4a3e2c, burnt=True, missing_side=1)
        for k in range(5):
            z = -D / 2 - 0.2 + k * (D + 0.4) / 4
            A.tube([(0, H - 0.1 + rh * 0.8, z), (rw / 2 * 0.9, H - 0.4 - rng.uniform(0, 0.3), z + rng.uniform(-0.1, 0.1))], 0.05, CHAR, rseg=5)
        A.tube([(-W / 2, H, -D / 2), (W / 2 + 0.4, 0.2, D / 2 + 0.3)], 0.07, CHAR, rseg=6)
        A.tube([(-W / 2 - 0.2, 0.1, D / 2), (0.4, H + 0.5, 0)], 0.06, CHAR, rseg=6)
        # tro, mảnh vỡ
        for k in range(10):
            A.box(rng.uniform(0.1, 0.4), 0.05, rng.uniform(0.05, 0.1), CHAR, T(rng.uniform(-1.4, 1.6), 0.04, rng.uniform(0.9, 1.6)) @ R(ry=rng.uniform(0, 3)))
    return A

def burn(me, amount=0.6):
    from mathutils import noise as nz
    ca = me.color_attributes['Col']
    vs = me.vertices
    for poly in me.polygons:
        for li in poly.loop_indices:
            p = vs[me.loops[li].vertex_index].co
            n = nz.noise(p * 1.7)
            k = max(0.0, min(1.0, 0.5 + n * 1.5 + (amount - 0.5)))
            c = ca.data[li].color
            f = 1 - 0.75 * k
            ca.data[li].color = (c[0] * f, c[1] * f, c[2] * f, 1)

BUILDERS = {'hut': lambda: hut(False), 'hutRuin': lambda: hut(True)}
FINISH = {'hut': dict(weather=dict(amount=-0.15, scale=1.2, grime=1.2, grime_h=0.6, moss=0x6a7a3a, moss2=0x5a6a32))}
