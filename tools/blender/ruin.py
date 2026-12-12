# Phế tích Thánh Điện Lục Lâm: đá xếp từng khối, cửa cuốn vòm, tháp kiểu Angkor, rễ đa siết tháp.
from lib import *

ST = [0xb8b29c, 0xc4bea8, 0xaaa48e, 0xbcb6a0, 0xa09a86]
ST_D = 0x7a7466
CORE = 0x5e5a50
ROOT = 0x6a5a46
VINE = 0x4e7a32
GOLD = 0xd8a838

def stones(rng):
    return rng.choice(ST)

def block_face(A, rng, L, H, M, course=0.5, bw=(0.6, 1.15), depth=0.5, missing=0.0, top_missing=0.0, jitter=0.03):
    """Mặt tường xếp đá dọc trục x cục bộ, từ y=0..H, mặt ngoài ở z=0 (khối lồi ra +z một chút)."""
    rows = max(1, round(H / course))
    ch = H / rows
    for r in range(rows):
        x = -L / 2 + (0.0 if r % 2 == 0 else -bw[0] * 0.5)
        while x < L / 2 - 0.05:
            w = rng.uniform(*bw)
            x0, x1 = max(x, -L / 2), min(x + w, L / 2)
            x = x + w
            if x1 - x0 < 0.15:
                continue
            miss = missing + (top_missing if r >= rows - 1 else 0)
            if rng.random() < miss:
                continue
            j = Vector((rng.uniform(-jitter, jitter), rng.uniform(-jitter, jitter) * 0.5, rng.uniform(-jitter, jitter * 1.5)))
            rot = R(rx=rng.uniform(-0.02, 0.02), ry=rng.uniform(-0.03, 0.03), rz=rng.uniform(-0.02, 0.02))
            A.box(x1 - x0 - 0.035, ch - 0.035, depth, stones(rng), M @ T((x0 + x1) / 2 + j.x, r * ch + ch / 2 + j.y, -depth / 2 + 0.06 + j.z) @ rot, bevel=0.045)

def block_box(A, rng, w, h, d, M, sides=(1, 1, 1, 1), **kw):
    """Khối hộp có lõi tối và bốn mặt xếp đá. sides: trước, phải, sau, trái."""
    A.box(w - 0.3, h - 0.02, d - 0.3, CORE, M @ T(0, h / 2, 0))
    faces = [(w, M @ T(0, 0, d / 2)), (d, M @ T(w / 2, 0, 0) @ R(ry=math.pi / 2)), (w, M @ T(0, 0, -d / 2) @ R(ry=math.pi)), (d, M @ T(-w / 2, 0, 0) @ R(ry=-math.pi / 2))]
    for on, (L, F) in zip(sides, faces):
        if on:
            block_face(A, rng, L, h, F, **kw)
        else:
            pass

def slab_top(A, rng, w, d, y, M, size=1.1, missing=0.08):
    nx, nz = max(1, round(w / size)), max(1, round(d / size))
    for i in range(nx):
        for k in range(nz):
            if rng.random() < missing:
                continue
            x = -w / 2 + (i + 0.5) * w / nx
            z = -d / 2 + (k + 0.5) * d / nz
            A.box(w / nx - 0.05, 0.16, d / nz - 0.05, stones(rng), M @ T(x, y + 0.06 + rng.uniform(-0.03, 0.03), z) @ R(rx=rng.uniform(-0.03, 0.03), rz=rng.uniform(-0.03, 0.03)), bevel=0.04)

def cornice(A, rng, w, d, y, M, h=0.32, out=0.18):
    A.box(w + out * 2, h, d + out * 2, ST_D, M @ T(0, y + h / 2, 0), bevel=0.06)
    A.box(w + out, h * 0.5, d + out, stones(rng), M @ T(0, y - h * 0.2, 0), bevel=0.04)

def prang(A, rng, r, y0, H, M, tiers=6, broken_at=None, finial=True):
    """Tháp búp sen: các tầng vuông thu nhỏ dần, góc có đầu nhọn nhỏ."""
    y = y0
    th = H / (tiers + 1.2)
    for i in range(tiers):
        if broken_at is not None and i >= broken_at:
            break
        k = 1 - i / (tiers + 0.6)
        s = r * 2 * k
        A.box(s, th * 0.78, s, stones(rng), M @ T(0, y + th * 0.39, 0), bevel=0.06)
        A.box(s * 1.08, th * 0.2, s * 1.08, ST_D, M @ T(0, y + th * 0.85, 0), bevel=0.04)
        # bốn mặt có khám thờ nhỏ
        for a in range(4):
            Mf = M @ R(ry=a * math.pi / 2) @ T(0, y + th * 0.4, s / 2)
            A.box(s * 0.34, th * 0.55, 0.12, ST_D, Mf, bevel=0.03)
            A.box(s * 0.22, th * 0.4, 0.14, 0x3a3830, Mf @ T(0, -th * 0.05, 0.01))
        for sx in (-1, 1):
            for sz in (-1, 1):
                q = 0.1 * k + 0.05
                A.lathe([(0, 0), (q, 0), (q * 1.15, q * 0.8), (q * 0.7, q * 1.7), (0, q * 2.3)], stones(rng), M @ T(sx * s * 0.47, y + th * 0.95, sz * s * 0.47), seg=8)
        y += th
    if broken_at is None and finial:
        A.lathe([(0, 0), (r * 0.35, 0), (r * 0.42, th * 0.5), (r * 0.3, th * 1.1), (r * 0.12, th * 1.7), (0, th * 2.0)], stones(rng), M @ T(0, y, 0), seg=10)
    return y

def rubble(A, rng, n, cx, cz, spread, y, M):
    for i in range(n):
        a = rng.uniform(0, TAU); d = rng.uniform(0, spread)
        sz = rng.uniform(0.3, 0.75)
        A.box(sz * rng.uniform(1, 1.6), sz * 0.7, sz, stones(rng), M @ T(cx + math.cos(a) * d, y + sz * 0.3, cz + math.sin(a) * d) @ R(rx=rng.uniform(-0.5, 0.5), ry=rng.uniform(0, 3), rz=rng.uniform(-0.6, 0.6)), bevel=0.05)

def ruin_temple():
    rng = random.Random(11)
    A = Asset('ruinTemple')
    I = Matrix()
    # ba tầng nền
    for (w, d, z, y, miss) in ((17, 11, -0.5, 0, 0.04), (14, 9, -0.8, 1, 0.05), (11, 7, -1.0, 2, 0.06)):
        M = T(0, y, z)
        block_box(A, rng, w, 1.0, d, M, missing=miss, course=0.5)
        slab_top(A, rng, w - 0.2, d - 0.2, 0.9, M, missing=0.1)
    # bậc lên cửa: mỗi bậc là phiến đá, có phiến lệch, vỡ
    for i in range(6):
        y = 2.75 - i * 0.5
        z = 2.9 + i * 0.7
        for k in range(3):
            if rng.random() < 0.07:
                continue
            A.box(1.5, 0.48, 0.72, stones(rng), T(-1.55 + k * 1.55, y, z) @ R(ry=rng.uniform(-0.04, 0.04), rz=rng.uniform(-0.03, 0.03)), bevel=0.05)
    for s in (-1, 1):
        # thành bậc có tượng rắn thần (naga) bò xuống
        pts = [(s * 2.65, 3.25 - t * 3.0, 2.6 + t * 4.2) for t in [i / 8 for i in range(9)]]
        A.tube(pts, 0.28, ST_D, rseg=8)
        head = T(s * 2.65, 0.45, 7.0)
        A.sphere(0.4, stones(rng), head @ S(1, 0.8, 1.3), seg=10, rings=8)
        for f in range(5):
            a = -0.9 + f * 0.45
            A.box(0.22, 0.9 - abs(a) * 0.3, 0.12, stones(rng), head @ T(0, 0.45, -0.2) @ R(rz=a) @ T(0, 0.35, 0), bevel=0.04)
    # điện chính: tường đá, cửa cuốn vòm
    y3 = 3.0
    zc = -1.5
    Mm = T(0, y3, zc)
    A.box(8.2, 7.0, 4.6, CORE, Mm @ T(0, 3.5, 0))
    for side, (L, F) in enumerate([(8.5, Mm @ T(0, 0, 2.5)), (5.0, Mm @ T(4.25, 0, 0) @ R(ry=math.pi / 2)), (8.5, Mm @ T(0, 0, -2.5) @ R(ry=math.pi)), (5.0, Mm @ T(-4.25, 0, 0) @ R(ry=-math.pi / 2))]):
        if side == 0:
            # mặt trước: hai mảng tường hai bên cửa
            for sx in (-1, 1):
                block_face(A, rng, 2.6, 7.0, F @ T(sx * 2.95, 0, 0), missing=0.03)
            block_face(A, rng, 3.3, 1.4, F @ T(0, 5.6, 0), missing=0.04)
        else:
            block_face(A, rng, L, 7.0, F, missing=0.05, top_missing=0.25)
    cornice(A, rng, 8.5, 5.0, 7.0, Mm)
    # trụ ốp cửa và vòm cuốn đá hình nêm
    zf = zc + 2.5 + 0.35
    for sx in (-1, 1):
        A.box(0.9, 5.0, 0.9, stones(rng), T(sx * 2.3, y3 + 2.5, zf), bevel=0.06)
        A.box(1.15, 0.35, 1.1, ST_D, T(sx * 2.3, y3 + 0.17, zf), bevel=0.05)
        A.box(1.15, 0.3, 1.1, ST_D, T(sx * 2.3, y3 + 4.95, zf), bevel=0.05)
        # ô phù điêu hoa sen, hoa thị chạm nổi hai bên cửa
        Mr = T(sx * 3.4, y3 + 2.2, zc + 2.55)
        A.box(1.0, 2.6, 0.1, ST_D, Mr, bevel=0.03)
        A.box(0.84, 2.44, 0.12, stones(rng), Mr @ T(0, 0, 0.01), bevel=0.02)
        for j, yy in enumerate((-0.8, 0.0, 0.8)):
            A.torus(0.28, 0.05, ST_D, Mr @ T(0, yy, 0.08), seg=14, rseg=4)
            for p in range(8):
                a = p / 8 * TAU
                A.sphere(0.09, stones(rng), Mr @ T(math.cos(a) * 0.16, yy + math.sin(a) * 0.16, 0.1) @ S(1, 1, 0.5), seg=6, rings=4)
            A.sphere(0.08, ST_D, Mr @ T(0, yy, 0.12) @ S(1, 1, 0.6), seg=6, rings=4)
        for yy in (-0.4, 0.4):
            A.box(0.18, 0.18, 0.08, ST_D, Mr @ T(0, yy, 0.1) @ R(rz=math.pi / 4))
    n = 11
    for i in range(n):
        a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
        am = (a0 + a1) / 2
        rr = 2.3
        M = T(math.cos(am) * rr, y3 + 5.0 + math.sin(am) * rr, zf) @ R(rz=am - math.pi / 2)
        drop = 0.25 if i == 6 else 0.0
        A.box(rr * (a1 - a0) * 1.05, 0.95, 0.85, stones(rng), M @ T(0, -drop, 0), bevel=0.05)
    A.box(3.7, 5.0, 0.2, 0x1e2a26, T(0, y3 + 2.5, zc + 2.45))
    A.surface(lambda u, v: (math.cos(math.pi * u) * 1.85 * v, y3 + 5.0 + math.sin(math.pi * u) * 1.85 * v, zc + 2.47), 12, 2, 0x1e2a26)
    # tháp giữa kiểu búp sen trên mái điện
    prang(A, rng, 2.9, y3 + 7.3, 9.6, T(0, 0, zc - 0.3), tiers=6)
    A.sphere(0.35, GOLD, T(0, y3 + 7.3 + 9.6 + 0.9, zc - 0.3), seg=10, rings=8)
    # hai tháp bên: tháp trái đã sập nửa trên
    for sx in (-1, 1):
        Mt = T(sx * 5.6, y3, 0.2)
        block_box(A, rng, 2.2, 6.0, 2.2, Mt, missing=0.04, top_missing=0.2 if sx < 0 else 0.0)
        cornice(A, rng, 2.2, 2.2, 6.0, Mt, h=0.3, out=0.15)
        A.box(0.5, 1.2, 0.12, 0x1e2a26, T(sx * 5.6, y3 + 4.2, 1.32))
        prang(A, rng, 1.3, y3 + 6.3, 7.0, T(sx * 5.6, 0, 0.2), tiers=5, broken_at=2 if sx < 0 else None)
    rubble(A, rng, 22, -6.6, 2.0, 2.6, 1.0, I)
    rubble(A, rng, 10, -5.6, 0.2, 1.0, y3 + 6.3 + 2.4, I)
    rubble(A, rng, 14, 6.8, -3.0, 3.0, 0.0, I)
    # rễ đa siết tháp phải và tràn xuống các tầng nền
    for k in range(7):
        a = k / 7 * math.pi * 1.3 - 0.4
        pts = []
        for i in range(14):
            t = i / 13
            yy = y3 + 7.5 - t * 8.4
            rr = 1.25 + 0.1 * math.sin(t * 9 + k) + max(0.0, t - 0.55) * 4.5
            x = 5.6 + math.cos(a + t * 0.6) * rr
            z = 0.2 + math.sin(a + t * 0.6) * rr
            if yy < 3.0:
                yy = max(yy, 3.0 - (rr - 1.2) * 0.35)
            pts.append((x, max(yy, 0.12), z))
        A.tube(pts, [0.22 - 0.012 * i for i in range(14)], ROOT, rseg=6)
    # dây leo rủ từ gờ mái
    for i in range(18):
        x = rng.uniform(-4.0, 4.0)
        L = rng.uniform(1.0, 4.2)
        zz = zc + 2.75 + 0.15
        pts = [(x + 0.08 * math.sin(t * 5 + i), y3 + 7.2 - t * L, zz + 0.05 * t) for t in [j / 6 for j in range(7)]]
        A.tube(pts, [0.05 - 0.005 * j for j in range(7)], VINE, rseg=4)
        for j in range(1, 7):
            for q in range(2):
                p = pts[j]
                A.ico(0.1, (VINE, 0x5e8a3a)[q], T(p[0], p[1] - q * 0.15, p[2] + 0.04) @ R(rz=rng.uniform(-1, 1), ry=rng.uniform(-0.6, 0.6)) @ S(1.4, 0.45, 0.25) @ T(0.08 * (1 if q else -1), 0, 0), sub=0)
    return A

def ruin_arch(broken=False):
    rng = random.Random(23 if broken else 21)
    A = Asset('ruinArchBroken' if broken else 'ruinArch')
    hs = (6.0, 2.6) if broken else (6.0, 6.0)
    for sx, h in zip((-1, 1), hs):
        A.box(1.15, 0.35, 1.15, ST_D, T(sx * 2.1, 0.17, 0), bevel=0.05)
        rows = int(h / 0.5)
        for r in range(rows):
            if broken and sx > 0 and r == rows - 1:
                A.box(0.85, 0.42, 0.85, stones(rng), T(sx * 2.1 + 0.1, r * 0.5 + 0.25, 0.05) @ R(rz=0.25, ry=0.3), bevel=0.05)
                continue
            A.box(0.9 + rng.uniform(-0.04, 0.04), 0.46, 0.9, stones(rng), T(sx * 2.1 + rng.uniform(-0.03, 0.03), r * 0.5 + 0.27, rng.uniform(-0.02, 0.02)) @ R(ry=rng.uniform(-0.05, 0.05)), bevel=0.05)
        if h > 5:
            A.box(1.2, 0.3, 1.2, ST_D, T(sx * 2.1, h + 0.1, 0), bevel=0.05)
    n = 11
    upto = 5 if broken else n
    for i in range(upto):
        idx = n - 1 - i if broken else i  # vòm gãy: chỉ còn nửa bên trái
        a0, a1 = math.pi * idx / n, math.pi * (idx + 1) / n
        am = (a0 + a1) / 2
        M = T(math.cos(am) * 2.1, 6.2 + math.sin(am) * 2.1, 0) @ R(rz=am - math.pi / 2)
        A.box(2.1 * (a1 - a0) * 1.05, 0.9, 0.85, stones(rng), M, bevel=0.05)
    if not broken:
        A.box(1.0, 0.7, 0.95, stones(rng), T(0, 8.65, 0), bevel=0.06)
    else:
        rubble(A, rng, 9, 2.6, 0.6, 1.4, 0.0, Matrix())
    for i in range(5 if not broken else 3):
        x = rng.uniform(-1.8, 1.8) if not broken else rng.uniform(-1.9, -0.9)
        L = rng.uniform(1.0, 3.2)
        y0 = 8.0 if not broken else 7.0
        pts = [(x + 0.06 * math.sin(t * 6 + i), y0 - t * L + abs(x) * -0.3, 0.42) for t in [j / 5 for j in range(6)]]
        A.tube(pts, [0.045 - 0.005 * j for j in range(6)], VINE, rseg=4)
    return A

def ruin_column(broken=False):
    rng = random.Random(31 if broken else 33)
    A = Asset('ruinColumnBroken' if broken else 'ruinColumn')
    A.box(1.15, 0.4, 1.15, ST_D, T(0, 0.2, 0), bevel=0.06)
    A.lathe([(0.0, 0), (0.55, 0), (0.55, 0.12), (0.46, 0.22), (0.44, 0.3), (0.0, 0.3)], stones(rng), T(0, 0.4, 0), seg=14)
    drums = 3 if broken else 6
    y = 0.7
    for i in range(drums):
        h = 0.72
        r0 = 0.42 - i * 0.008
        if broken and i == drums - 1:
            # mặt gãy xiên
            A.surface(lambda u, v, y=y, r0=r0: (math.cos(u * TAU) * r0 * v, y + 0.35 + 0.45 * math.cos(u * TAU) * v + 0.08 * math.sin(u * 37) * v, math.sin(u * TAU) * r0 * v), 24, 2, stones(rng))
            A.cyl(r0, r0 + 0.005, 0.35, stones(rng), T(0, y + 0.175, 0), seg=14, caps=False)
            break
        A.cyl(r0 - 0.01, r0, h - 0.03, stones(rng), T(0, y + h / 2, 0) @ R(ry=rng.uniform(0, 3)), seg=14)
        # rãnh dọc thân cột
        for k in range(10):
            a = k / 10 * TAU
            A.box(0.04, h - 0.08, 0.04, ST_D, T(math.cos(a) * (r0 - 0.005), y + h / 2, math.sin(a) * (r0 - 0.005)))
        y += h
    if not broken:
        A.lathe([(0.0, 0), (0.44, 0), (0.55, 0.18), (0.6, 0.3), (0.0, 0.3)], stones(rng), T(0, y, 0), seg=14)
        A.box(1.05, 0.32, 1.05, ST_D, T(0, y + 0.46, 0), bevel=0.05)
    else:
        rubble(A, rng, 5, 0.9, 0.2, 0.5, 0.0, Matrix())
    return A

def ruin_fallen():
    rng = random.Random(41)
    A = Asset('ruinFallen')
    for i in range(4):
        A.cyl(0.4, 0.41, 0.7, stones(rng), T(-1.2 + i * 0.75 + rng.uniform(-0.03, 0.03), 0.38, rng.uniform(-0.05, 0.05)) @ R(rz=math.pi / 2 + rng.uniform(-0.06, 0.06), ry=rng.uniform(-0.1, 0.1)), seg=14)
    A.cyl(0.42, 0.4, 0.7, stones(rng), T(2.4, 0.4, 0.6) @ R(rz=1.2, ry=0.4), seg=14)
    A.box(1.05, 0.32, 1.05, ST_D, T(-2.0, 0.5, 0.3) @ R(rx=0.3, rz=1.0), bevel=0.05)
    return A

def ruin_finish(A):
    return A

WEATHER = dict(amount=0.62, scale=0.55, grime=1.0, grime_h=2.0)

BUILDERS = {
    'ruinTemple': ruin_temple,
    'ruinArch': lambda: ruin_arch(False),
    'ruinArchBroken': lambda: ruin_arch(True),
    'ruinColumn': lambda: ruin_column(False),
    'ruinColumnBroken': lambda: ruin_column(True),
    'ruinFallen': ruin_fallen,
}
FINISH = {k: dict(weather=WEATHER) for k in BUILDERS}
