# Mẫu Blender lần 1 cho đấu trường kinh đô Orc 石州 (vòng 26, mục 3b docs/ke-hoach-dau-truong.md).
# Tọa độ kiểu three.js (lib.py): x phải, y lên, z ra mặt tiền; gốc (0,0,0) ở chân vật.
# Mét thiết kế (vào thế giới nhân ORC_SCALE = 0.75 qua root.scale).
import math
from mathutils import Vector
from lib import Asset, T, R, S, TAU

# Bảng màu theo kế hoạch đấu trường
IVORY = 0xe8dcc0
IRON = 0x4a4a4a
DARK_IRON = 0x2b2b2e
WOOD = 0x5a3f2a
DARK_WOOD = 0x3b281c
ROOF_WOOD = 0x6a3a22
RED = 0xa3261e
DARK_RED = 0x6e1a14
SKULL_DARK = 0x1e1410
TUNNEL_DARK = 0x120e0c
FLAME = 0xff8a2a
FLAME_CORE = 0xffd260


def orc_tusk():
    """Ngà cong vào trong (cung ~70°), cao 5.5 m, gốc Ø0.9 m, 2 đai sắt ở 1/4 và 1/2 chiều cao."""
    A = Asset('orcTusk')
    segs = 14
    arc = math.radians(70)
    # Tổng chiều cao ≈ 5.5 m, ngà mọc từ (0,0,0) uốn cong về +Z (vào trong sân)
    pts = []
    rads = []
    R_curve = 5.5 / math.sin(arc)  # ≈ 5.85 m
    for i in range(segs + 1):
        t = i / segs
        th = arc * t
        x = 0.0
        y = R_curve * math.sin(th)
        z = R_curve * (1.0 - math.cos(th))
        pts.append((x, y, z))
        # Gốc Ø0.9 (r=0.45) thon mượt về đầu nhọn 0.03
        rads.append(0.45 * (1.0 - t) ** 0.72 + 0.025)
    A.tube(pts, rads, IVORY, rseg=10, smooth=True, caps=True)

    # Đế đá/gỗ gắn chân ngà
    A.cyl(0.50, 0.56, 0.35, IRON, T(0, 0.16, 0), seg=10)

    # 2 đai sắt ở 1/4 và 1/2 chiều dài cung
    for t in (0.25, 0.50):
        th = arc * t
        y = R_curve * math.sin(th)
        z = R_curve * (1.0 - math.cos(th))
        rr = 0.45 * (1.0 - t) ** 0.72 + 0.065
        A.cyl(rr, rr * 1.02, 0.24, IRON, T(0, y, z) @ R(rx=th), seg=10)
        # Đinh tán nhỏ quanh đai
        for k in range(6):
            a = (k / 6) * TAU
            bx = math.cos(a) * (rr + 0.02)
            bz = math.sin(a) * (rr + 0.02)
            A.box(0.08, 0.08, 0.08, DARK_IRON, T(0, y, z) @ R(rx=th) @ T(bx, 0, bz))
    return A


def orc_tunnel_gate():
    """Cổng hầm vòm gỗ dày 0.5, mở rộng 4.0 cao 3.6, lòng hầm tối sâu 3.0, 9 song sắt Ø0.12."""
    A = Asset('orcTunnelGate')
    # 2 trụ gỗ nặng hai bên (mép trong ở x = ±2.0, rộng tổng 5.0)
    for sx in (-1, 1):
        A.box(0.62, 3.6, 0.85, DARK_WOOD, T(sx * 2.31, 1.8, 0.1), bevel=0.05)
        A.box(0.80, 0.55, 1.0, 0x3b3631, T(sx * 2.31, 0.27, 0.1))  # chân đá
        # Đai sắt ôm trụ
        for hy in (1.2, 2.5):
            A.box(0.68, 0.14, 0.91, IRON, T(sx * 2.31, hy, 0.1))

    # Dầm cong vòm gỗ phía trên mặt cổng (đỉnh ~4.4 m)
    arch_pts = []
    for i in range(11):
        t = i / 10
        a = math.pi * (1.0 - t)
        arch_pts.append((math.cos(a) * 2.25, 2.7 + math.sin(a) * 1.15, 0.15))
    A.tube(arch_pts, 0.34, WOOD, rseg=8, smooth=False, caps=True)
    # Thanh xà gỗ ngang khóa đỉnh cổng + đầu cọc nhỏ
    A.box(5.6, 0.52, 0.88, DARK_WOOD, T(0, 3.85, 0.1), bevel=0.05)
    for k in range(-2, 3):
        A.box(0.24, 0.45, 0.24, WOOD, T(k * 1.1, 4.25, 0.15))

    # Lòng hầm tối sâu 3.0 m phía sau (-Z)
    A.box(4.0, 3.55, 3.0, TUNNEL_DARK, T(0, 1.78, -1.55))
    # Vách đá viền ngoài hầm (chống nhìn xuyên từ bên cạnh)
    for sx in (-1, 1):
        A.box(0.55, 4.1, 3.0, 0x3b3631, T(sx * 2.28, 2.05, -1.55))
    A.box(5.1, 0.6, 3.0, 0x34302c, T(0, 3.9, -1.55))

    # 9 song sắt dọc Ø0.12 (r = 0.06) + 2 thanh ngang
    for i in range(9):
        bx = -1.76 + i * 0.44
        A.cyl(0.06, 0.06, 3.5, DARK_IRON, T(bx, 1.75, 0.05), seg=6)
    for hy in (0.95, 2.25, 3.25):
        A.box(4.0, 0.12, 0.14, DARK_IRON, T(0, hy, 0.05))
    return A


def orc_iron_gate():
    """Cổng song sắt lớn dưới lô vua: rộng 7.0 m, cao 7.0 m, song Ø0.2 cách 0.5, 2 xích chéo treo từ trên xuống."""
    A = Asset('orcIronGate')
    # Khung sắt nặng 7.0 × 7.0 m
    for sx in (-1, 1):
        A.box(0.48, 7.0, 0.55, DARK_IRON, T(sx * 3.5, 3.5, 0), bevel=0.04)
    A.box(7.48, 0.52, 0.58, DARK_IRON, T(0, 6.9, 0), bevel=0.04)
    A.box(7.48, 0.36, 0.52, IRON, T(0, 0.18, 0))

    # Song sắt dọc Ø0.2 (r=0.10) cách nhau 0.5 m
    n_bars = 13
    for i in range(n_bars):
        bx = -3.0 + i * 0.5
        A.cyl(0.10, 0.10, 6.65, DARK_IRON, T(bx, 3.45, 0), seg=6)
        # Mũi nhọn sắt ở chân song (cổng thả xuống)
        A.cyl(0.02, 0.11, 0.32, IRON, T(bx, 0.38, 0), seg=5)
    # 4 thanh giằng ngang
    for hy in (1.4, 3.0, 4.6, 6.0):
        A.box(6.9, 0.18, 0.24, IRON, T(0, hy, 0))

    # 2 xích sắt chéo treo từ góc trên xuống mép giữa
    for sx in (-1, 1):
        chain_pts = []
        for k in range(11):
            t = k / 10
            cx = sx * (3.2 - t * 2.5)
            cy = 6.5 - t * 3.2 - math.sin(t * math.pi) * 0.45
            cz = 0.28 + math.sin(t * math.pi) * 0.12
            chain_pts.append((cx, cy, cz))
        A.tube(chain_pts, 0.11, IRON, rseg=6, smooth=False)
    return A


def orc_brazier():
    """Giá đuốc 3 chân gỗ + chậu sắt + ngọn lửa phát sáng (__g0.9), cao 2.2 m."""
    A = Asset('orcBrazier')
    # 3 chân gỗ choãi ra
    for i in range(3):
        a = (i / 3) * TAU
        p0 = (math.cos(a) * 0.52, 0.0, math.sin(a) * 0.52)
        p1 = (math.cos(a) * 0.16, 1.48, math.sin(a) * 0.16)
        A.tube([p0, p1], [0.07, 0.055], WOOD, rseg=6, smooth=False)
    # Vòng gỗ giằng giữa 3 chân
    A.torus(0.32, 0.045, DARK_WOOD, T(0, 0.72, 0) @ R(rx=math.pi / 2), seg=12, rseg=5, smooth=False)
    # Chậu sắt tối trên đỉnh
    A.cyl(0.46, 0.26, 0.42, DARK_IRON, T(0, 1.56, 0), seg=10)
    A.torus(0.46, 0.045, IRON, T(0, 1.76, 0) @ R(rx=math.pi / 2), seg=12, rseg=5, smooth=False)
    # Ngọn lửa phát sáng __g0.9 (tới đỉnh 2.2 m)
    A.cyl(0.03, 0.34, 0.52, FLAME, T(0, 1.98, 0), seg=8, flag='g0.9', smooth=True)
    A.cyl(0.02, 0.18, 0.36, FLAME_CORE, T(0, 1.95, 0), seg=6, flag='g0.9', smooth=True)
    return A


def orc_banner():
    """Cờ đỏ 1.2 × 2.6 m (0xa3261e), mép dưới rách răng cưa, hình đầu lâu sẫm, thanh treo ngang."""
    A = Asset('orcBanner')
    # Thanh treo ngang gỗ + dây/cọc giữ ngắn
    A.cyl(0.05, 0.05, 1.5, DARK_WOOD, T(0, 2.52, 0) @ R(rz=math.pi / 2), seg=6)
    for sx in (-1, 1):
        A.sphere(0.075, IRON, T(sx * 0.75, 2.52, 0), seg=8, rings=6)
    # Thân cờ đỏ 1.2 × 1.95 m (phần liền trên)
    A.box(1.2, 1.92, 0.04, RED, T(0, 1.54, 0))
    # Mép viền tối hai bên
    for sx in (-1, 1):
        A.box(0.08, 1.92, 0.05, DARK_RED, T(sx * 0.56, 1.54, 0))
    # 4 răng cưa rách phía dưới (đạt tổng dài 2.6 m: từ y = 0.0 tới 2.6)
    for idx, (tx, th) in enumerate([(-0.42, 0.62), (-0.14, 0.42), (0.14, 0.58), (0.42, 0.36)]):
        A.box(0.24, th, 0.04, RED, T(tx, 0.58 - th * 0.5, 0))
        A.cyl(0.01, 0.13, 0.22, DARK_RED, T(tx, 0.58 - th - 0.10, 0) @ R(rx=math.pi), seg=4)
    # Hình đầu lâu sẫm màu giữa lá cờ
    A.sphere(0.24, SKULL_DARK, T(0, 1.62, 0.03) @ S(1.0, 1.15, 0.25), seg=10, rings=7)
    A.box(0.22, 0.22, 0.05, SKULL_DARK, T(0, 1.38, 0.03))
    # 2 hốc mắt đỏ rực nhỏ
    for sx in (-1, 1):
        A.box(0.08, 0.07, 0.06, RED, T(sx * 0.09, 1.64, 0.045))
    return A


def orc_watchtower():
    """Tháp canh gỗ orc: cao 12 m, chân 3 × 3 m, 4 chân chéo giằng, sàn có lan can, mái chóp gỗ, cờ."""
    A = Asset('orcWatchtower')
    # 4 cột chân nghiêng nhẹ từ 3×3 m (y=0) lên 2.5×2.5 m (y=8.2)
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for cx, cz in corners:
        A.tube([(cx * 1.48, 0, cz * 1.48), (cx * 1.24, 8.2, cz * 1.24)], [0.18, 0.15], DARK_WOOD, rseg=6, smooth=False)
        A.box(0.55, 0.35, 0.55, 0x3b3631, T(cx * 1.48, 0.17, cz * 1.48))  # đá kê chân

    # Giằng chéo X ở 2 tầng dưới
    for y0, y1 in ((0.6, 4.1), (4.2, 7.6)):
        t0, t1 = y0 / 8.2, y1 / 8.2
        r0 = 1.48 - 0.24 * t0
        r1 = 1.48 - 0.24 * t1
        for i in range(4):
            a = corners[i]
            b = corners[(i + 1) % 4]
            A.tube([(a[0] * r0, y0, a[1] * r0), (b[0] * r1, y1, b[1] * r1)], 0.08, WOOD, rseg=5, smooth=False)
            A.tube([(b[0] * r0, y0, b[1] * r0), (a[0] * r1, y1, a[1] * r1)], 0.08, WOOD, rseg=5, smooth=False)

    # Sàn gỗ trên cao (y = 8.0, 3.2 × 3.2 m) + lan can cao 1.1 m
    A.box(3.2, 0.32, 3.2, WOOD, T(0, 8.05, 0), bevel=0.04)
    for sx in (-1, 1):
        A.box(3.2, 0.16, 0.16, DARK_WOOD, T(0, 9.15, sx * 1.52))
        A.box(0.16, 0.16, 3.2, DARK_WOOD, T(sx * 1.52, 9.15, 0))
        A.box(3.2, 0.14, 0.14, WOOD, T(0, 8.65, sx * 1.52))
        A.box(0.14, 0.14, 3.2, WOOD, T(sx * 1.52, 8.65, 0))
    # 4 cột đỡ mái (y = 8.1..10.6)
    for cx, cz in corners:
        A.cyl(0.11, 0.12, 2.5, DARK_WOOD, T(cx * 1.24, 9.35, cz * 1.24), seg=6)
    # Mái chóp gỗ (đỉnh 12.0 m)
    A.cyl(0.08, 2.65, 1.85, ROOF_WOOD, T(0, 11.15, 0) @ R(ry=math.pi / 4), seg=4, smooth=False)
    # Chóp cột + cờ đỏ nhỏ phía trên
    A.cyl(0.05, 0.06, 1.1, DARK_WOOD, T(0, 11.55, 0), seg=5)
    A.box(0.95, 0.55, 0.05, RED, T(0.48, 11.72, 0))
    return A


BUILDERS = {
    'orcTusk': orc_tusk,
    'orcTunnelGate': orc_tunnel_gate,
    'orcIronGate': orc_iron_gate,
    'orcBrazier': orc_brazier,
    'orcBanner': orc_banner,
    'orcWatchtower': orc_watchtower,
}
