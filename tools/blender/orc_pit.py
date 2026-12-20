# Đồ trang trí lòng sân đấu trường orc 石州 (vòng 38), dựng theo ảnh mẫu san-dau.png.
# Một mẫu duy nhất orcPitDecor đặt ở tâm sân (toạ độ mẫu = toạ độ nội bộ arena: +Z về lô vua, góc 0° = lô vua).
# Sân bầu dục bán kính 23 × 18 m, mặt cát ở y ≈ 0.02; vệt máu / vết kéo dán phẳng ở y 0.03–0.05.
# Vùng tâm r < 4.5 m để trống cho 2 đấu sĩ; mọi vật nổi né cửa hầm (±35°, ±75°, ±120°, 180°), chuồng thú (±100°),
# lính canh (±30°, ±60°, ±90°, ±120°, ±150° sát tường) và khe cổng sắt dưới lô vua (0°).
import math
import random
from lib import Asset, T, R, S

RX, RZ = 23.0, 18.0
SAND_DARK = 0xa07a48
BLOOD = 0x6e221b
BLOOD_EDGE = 0x8a3a2d
WOOD = 0x5a3f2a
DARK_WOOD = 0x3b281c
TIP = 0x8a6644
IRON = 0x4a4a4a
DARK_IRON = 0x2b2b2e
STEEL = 0x8a8f96
BONE = 0xe4d8bd
EYE = 0x1c1612
HAY = 0xb89852
HAY_DARK = 0x8e733b
ROCK = (0x524e4b, 0x5e5853, 0x6b655f)
PIT_DARK = 0x141210
RED = 0xa3261e


def at(fr, deg):
    """Điểm trên bầu dục ở tỉ lệ fr bán kính, góc deg (0° = lô vua) + hướng quay mặt vào tâm."""
    a = math.radians(deg)
    x, z = math.sin(a) * RX * fr, math.cos(a) * RZ * fr
    return x, z, math.atan2(-x, -z)


def frame(fr, deg, y=0.0):
    """Ma trận khung cục bộ: gốc trên cát, +Z hướng vào tâm sân, X dọc theo tường."""
    x, z, yaw = at(fr, deg)
    return T(x, y, z) @ R(ry=yaw)


def splat(A, M, r, rng, col=BLOOD, edge=BLOOD_EDGE):
    """Vệt máu dẹt: lõi sẫm + viền khô + vài giọt bắn."""
    A.cyl(r * 1.12, r * 1.12, 0.012, edge, M @ T(0, 0.032, 0) @ S(1.0, 1, 0.7), seg=9)
    A.cyl(r, r, 0.014, col, M @ T(0.05, 0.04, 0.02) @ S(1.0, 1, 0.62), seg=9)
    for _ in range(5):
        ang = rng.uniform(0, math.tau)
        d = r * rng.uniform(1.25, 2.1)
        s = r * rng.uniform(0.12, 0.25)
        A.cyl(s, s, 0.012, col, M @ T(math.cos(ang) * d, 0.038, math.sin(ang) * d * 0.7), seg=6)


def skull(A, M, s=1.0, horns=False):
    A.sphere(0.2 * s, BONE, M @ T(0, 0.17 * s, 0) @ S(1, 0.9, 1.1), seg=8, rings=6)
    A.box(0.2 * s, 0.1 * s, 0.18 * s, BONE, M @ T(0, 0.06 * s, 0.09 * s))
    for sx in (-1, 1):
        A.box(0.07 * s, 0.07 * s, 0.05 * s, EYE, M @ T(sx * 0.07 * s, 0.19 * s, 0.2 * s))
        if horns:
            A.tube([(sx * 0.16 * s, 0.22 * s, 0), (sx * 0.42 * s, 0.3 * s, 0.05 * s), (sx * 0.55 * s, 0.52 * s, 0.12 * s)],
                   [0.06 * s, 0.04 * s, 0.012 * s], BONE, M, rseg=5, smooth=False, caps=True)


def bull_skull(A, M, s=1.0):
    """Sọ bò nằm trên cát, sừng cong."""
    A.box(0.5 * s, 0.32 * s, 0.75 * s, BONE, M @ T(0, 0.16 * s, 0) @ R(rx=-0.25), bevel=0.04)
    A.box(0.3 * s, 0.22 * s, 0.4 * s, BONE, M @ T(0, 0.11 * s, 0.45 * s) @ R(rx=-0.35), bevel=0.03)
    for sx in (-1, 1):
        A.box(0.12 * s, 0.1 * s, 0.06 * s, EYE, M @ T(sx * 0.14 * s, 0.26 * s, 0.2 * s))
        A.tube([(sx * 0.22 * s, 0.26 * s, -0.15 * s), (sx * 0.6 * s, 0.32 * s, -0.1 * s), (sx * 0.85 * s, 0.55 * s, 0.15 * s)],
               [0.09 * s, 0.06 * s, 0.015 * s], BONE, M, rseg=6, smooth=False, caps=True)


def bone(A, M, length=0.8):
    A.cyl(0.04, 0.04, length, BONE, M @ T(0, 0.06, 0) @ R(rz=math.pi / 2), seg=5)
    for sx in (-1, 1):
        A.ico(0.08, BONE, M @ T(sx * length / 2, 0.07, 0), sub=0)


def ribcage(A, M):
    A.cyl(0.05, 0.05, 1.2, BONE, M @ T(0, 0.08, 0) @ R(rx=math.pi / 2), seg=5)
    for k in range(5):
        z = -0.45 + k * 0.22
        for sx in (-1, 1):
            A.tube([(0, 0.1, z), (sx * 0.28, 0.22, z), (sx * 0.38, 0.05, z + 0.05)], 0.03, BONE, M, rseg=4, smooth=False)


def shield(A, M, r=0.55):
    A.cyl(r, r, 0.08, 0x5e4733, M, seg=10)
    A.cyl(r + 0.04, r + 0.04, 0.05, 0x4d4f55, M @ T(0, -0.01, 0), seg=10)
    A.sphere(0.12, 0x858990, M @ T(0, 0.06, 0), seg=6, rings=4)
    A.box(r * 1.6, 0.02, 0.08, 0x858990, M @ T(0, 0.045, 0))


def hay(A, M, s=1.0):
    A.ico(1.0, HAY, M @ T(0, 0.25 * s, 0) @ S(1.1 * s, 0.42 * s, 0.85 * s), sub=1)
    A.ico(0.6, HAY_DARK, M @ T(0.8 * s, 0.15 * s, 0.3 * s) @ S(1.0 * s, 0.45 * s, 0.8 * s), sub=1)
    for k in range(5):
        a = k * 1.3
        A.box(0.7 * s, 0.03, 0.04, HAY, M @ T(math.cos(a) * 1.1 * s, 0.04, math.sin(a) * 0.9 * s) @ R(ry=a + 0.4))


def rocks(A, M, rng, n=3, big=0.9):
    for k in range(n):
        r = big * rng.uniform(0.45, 1.0)
        ox, oz = rng.uniform(-1.2, 1.2), rng.uniform(-0.8, 0.8)
        A.ico(r, ROCK[k % 3], M @ T(ox, r * 0.35, oz) @ R(ry=rng.uniform(0, 3), rx=rng.uniform(-0.3, 0.3)) @ S(1.2, 0.75, 1.0), sub=0)


def weapon_rack(A, M):
    for sx in (-1, 1):
        A.box(0.18, 1.9, 0.18, DARK_WOOD, M @ T(sx * 1.0, 0.95, 0))
        A.box(0.26, 0.12, 0.5, DARK_WOOD, M @ T(sx * 1.0, 0.06, 0))
    for y in (0.55, 1.6):
        A.box(2.3, 0.12, 0.14, WOOD, M @ T(0, y, 0.0))
    # giáo và rìu dựng nghiêng tựa vào thanh trên
    for k, x in enumerate((-0.7, -0.25, 0.2, 0.65)):
        L = 2.5 if k % 2 == 0 else 2.1
        rot = R(rx=-0.18)
        A.cyl(0.035, 0.035, L, WOOD, M @ T(x, L / 2 * 0.98, 0.22) @ rot, seg=5)
        if k % 2 == 0:
            A.cyl(0.0, 0.08, 0.38, STEEL, M @ T(x, L * 0.98 + 0.1, 0.22 - L * 0.18 * 0.5) @ rot, seg=4)
        else:
            A.box(0.36, 0.3, 0.04, STEEL, M @ T(x + 0.14, L * 0.9, 0.22 - L * 0.17 * 0.5) @ rot)


def chevaux(A, M, n=5, length=4.0):
    """Chướng ngại cọc chéo: 1 dầm dọc tường + n cặp cọc nhọn bắt chéo chữ X."""
    A.cyl(0.14, 0.14, length, DARK_WOOD, M @ T(0, 0.62, 0) @ R(rz=math.pi / 2), seg=6)
    for k in range(n):
        x = -length / 2 + 0.35 + k * (length - 0.7) / (n - 1)
        for sgn in (-1, 1):
            rot = R(rx=sgn * 0.78)
            A.cyl(0.07, 0.07, 1.9, WOOD, M @ T(x, 0.62, 0) @ rot, seg=5)
            # đầu vót nhọn ở hai đầu cọc
            for e in (-1, 1):
                A.cyl(0.0, 0.07, 0.32, TIP, M @ T(x, 0.62, 0) @ rot @ T(0, e * 1.1, 0) @ R(rx=0 if e > 0 else math.pi), seg=5)


def chain(A, p0, p1, sag=0.5, r=0.045):
    pts = []
    for i in range(9):
        t = i / 8
        x = p0[0] + (p1[0] - p0[0]) * t
        y = p0[1] + (p1[1] - p0[1]) * t - sag * 4 * t * (1 - t)
        z = p0[2] + (p1[2] - p0[2]) * t
        pts.append((x, y, z))
    A.tube(pts, r, DARK_IRON, rseg=4, smooth=False, caps=True)
    # mắt xích lộ ra để đọc được là xích
    for i in range(1, 8, 2):
        A.box(0.14, 0.05, 0.08, IRON, T(*pts[i]))


def totem(A, fr, deg):
    x, z, yaw = at(fr, deg)
    M = T(x, 0, z) @ R(ry=yaw)
    A.cyl(1.05, 1.15, 0.4, 0x4b433f, M @ T(0, 0.2, 0), seg=8)
    A.cyl(0.36, 0.42, 4.4, WOOD, M @ T(0, 2.4, 0), seg=7)
    for y in (1.0, 2.6, 3.9):
        A.cyl(0.43, 0.44, 0.2, IRON, M @ T(0, y, 0), seg=7)
    A.box(1.9, 0.22, 0.24, DARK_WOOD, M @ T(0, 3.4, 0))
    for sx in (-1, 1):
        skull(A, M @ T(sx * 0.82, 3.12, 0.05), 0.9)
    skull(A, M @ T(0, 4.6, 0.02), 1.6, horns=True)
    # 3 xích từ đai giữa xuống 3 cọc sắt ghim đất
    for k, a in enumerate((0.0, 2.1, 4.2)):
        gx, gz = math.sin(a + yaw) * 2.6, math.cos(a + yaw) * 2.6
        A.cyl(0.08, 0.1, 0.5, DARK_IRON, T(x + gx, 0.2, z + gz), seg=5)
        A.torus(0.14, 0.035, IRON, T(x + gx, 0.48, z + gz) @ R(rx=math.pi / 2), seg=8, rseg=4)
        chain(A, (x + math.sin(a + yaw) * 0.45, 2.6, z + math.cos(a + yaw) * 0.45), (x + gx, 0.48, z + gz), sag=0.35)


def grate(A, fr, deg):
    M = frame(fr, deg)
    A.box(3.0, 0.06, 2.2, PIT_DARK, M @ T(0, 0.02, 0))
    for sx in (-1, 1):
        A.box(0.26, 0.2, 2.7, DARK_IRON, M @ T(sx * 1.62, 0.08, 0))
        A.box(3.5, 0.2, 0.26, DARK_IRON, M @ T(0, 0.08, sx * 1.22))
    for k in range(7):
        A.box(0.08, 0.1, 2.2, IRON, M @ T(-1.2 + k * 0.4, 0.1, 0))
    for k in range(5):
        A.box(3.0, 0.08, 0.08, IRON, M @ T(0, 0.12, -0.88 + k * 0.44))
    for sx in (-1, 1):
        for sz in (-1, 1):
            A.box(0.12, 0.06, 0.12, 0x858990, M @ T(sx * 1.62, 0.2, sz * 1.22))
    splat(A, M @ T(1.9, 0, 1.0), 0.55, random.Random(7))


def tracks(A, fr, d0, d1, steps=26):
    """Hai vệt bánh xe song song (vết kéo xe chở xác) dán trên cát."""
    for off in (-0.035, 0.035):
        for i in range(steps):
            a0 = math.radians(d0 + (d1 - d0) * i / steps)
            a1 = math.radians(d0 + (d1 - d0) * (i + 1) / steps)
            p0 = (math.sin(a0) * RX * (fr + off), math.cos(a0) * RZ * (fr + off))
            p1 = (math.sin(a1) * RX * (fr + off), math.cos(a1) * RZ * (fr + off))
            mx, mz = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
            L = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
            ang = math.atan2(p1[0] - p0[0], p1[1] - p0[1])
            A.box(0.2, 0.012, L + 0.05, SAND_DARK, T(mx, 0.034, mz) @ R(ry=ang))


def orc_pit_decor():
    A = Asset('orcPitDecor')
    rng = random.Random(38)

    # 1. Cột vật tổ có xích, trước cổng sắt lô vua (giữ tâm sân trống)
    totem(A, 0.5, 0)
    # 2. (vòng 38b) Bỏ nắp sập lưới sắt theo ý anh: nhìn lạc lõng giữa sân
    # 3. Vết kéo xe trên cát
    tracks(A, 0.72, 25, 70)
    tracks(A, 0.7, -110, -150)
    tracks(A, 0.76, -25, -70)
    # 4. Vệt máu
    for fr, deg, r in ((0.35, -68, 0.6), (0.52, 145, 0.5), (0.3, 112, 0.45), (0.78, -22, 0.4), (0.25, 20, 0.35), (0.45, -120, 0.4)):
        x, z, yaw = at(fr, deg)
        splat(A, T(x, 0, z) @ R(ry=rng.uniform(0, 3)), r, rng)
    # 5. Kiếm cắm nghiêng trên cát cạnh vệt máu
    M = frame(0.55, 140) @ R(rz=0.22, rx=0.12)
    A.box(0.12, 1.0, 0.03, STEEL, M @ T(0, 0.35, 0))
    A.box(0.42, 0.07, 0.08, DARK_IRON, M @ T(0, 0.86, 0))
    A.cyl(0.045, 0.045, 0.32, WOOD, M @ T(0, 1.05, 0), seg=5)
    # 6. Cặp khiên tròn + rìu gãy
    M = frame(0.8, 165)
    shield(A, M @ T(-0.5, 0.06, 0) @ R(rx=0.1))
    shield(A, M @ T(0.55, 0.3, 0.3) @ R(rx=-0.9, rz=0.2), 0.5)
    A.cyl(0.04, 0.04, 1.2, WOOD, M @ T(0.1, 0.06, -0.6) @ R(rz=math.pi / 2, ry=0.4), seg=5)
    A.box(0.3, 0.04, 0.34, STEEL, M @ T(0.62, 0.06, -0.85) @ R(ry=0.4))
    # khiên lẻ úp chéo cạnh đá phải
    shield(A, frame(0.8, 52) @ T(0, 0.18, 0) @ R(rx=0.5, rz=0.2), 0.5)
    # 7. Giá vũ khí dọc tường (né lính canh ±30°/±60° và khe cổng sắt 0°)
    for deg in (-45, -18, 18):
        weapon_rack(A, frame(0.86, deg))
    # 8. Chướng ngại cọc chéo giữa cửa hầm ±120° và lính canh ±150°
    for deg in (-137, 137):
        chevaux(A, frame(0.82, deg))
    # 9. Đống rơm ven tường
    for deg, s in ((-48, 1.0), (-12, 0.8), (46, 1.0), (163, 0.9)):
        hay(A, frame(0.9, deg), s)
    # 10. Đá tảng
    rocks(A, frame(0.7, -126), rng, 3, 0.9)
    rocks(A, frame(0.72, 64), rng, 4, 1.0)
    # 11. Xương & sọ rải rác
    bull_skull(A, frame(0.86, -164) @ R(ry=0.6), 1.0)
    ribcage(A, frame(0.86, -158) @ R(ry=1.2))
    bull_skull(A, frame(0.6, 112) @ R(ry=-0.8), 0.9)
    bone(A, frame(0.85, -52) @ R(ry=0.7), 0.9)
    bone(A, frame(0.86, 40) @ R(ry=-0.4), 0.8)
    bone(A, frame(0.88, 41) @ R(ry=0.9), 0.6)
    skull(A, frame(0.84, 150.5) @ R(ry=0.5, rz=0.3), 1.0)
    # 12. Cột cờ đỏ nhỏ hai bên cổng sắt lô vua
    for sx in (-1, 1):
        x, z = sx * 5.6, 16.4
        A.cyl(0.08, 0.1, 4.2, DARK_WOOD, T(x, 2.1, z), seg=6)
        A.box(1.0, 0.08, 0.08, DARK_WOOD, T(x, 4.1, z))
        A.box(0.9, 1.6, 0.05, RED, T(x, 3.25, z))
        for k in range(3):
            A.box(0.26, 0.35, 0.05, RED, T(x - 0.3 + k * 0.3, 2.3 - (k % 2) * 0.1, z))
        skull(A, T(x, 3.3, z - 0.06) @ R(ry=math.pi) @ S(1, 1, 0.4), 1.2)
    return A
