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
    # Ngọn lửa 3 lá bắt chéo phát sáng __g0.9 (tới đỉnh 2.2 m, không còn hình nón cứng)
    for k in range(3):
        ang = (k / 3) * math.pi
        M = T(0, 1.98, 0) @ R(ry=ang)
        A.box(0.46, 0.56, 0.06, FLAME, M @ R(rz=0.14), bevel=0.02, flag='g0.9')
        A.cyl(0.01, 0.23, 0.42, FLAME, T(0, 2.12, 0) @ R(ry=ang) @ T(0.03, 0, 0), seg=4, flag='g0.9', smooth=False)
        A.box(0.24, 0.36, 0.05, FLAME_CORE, T(0, 1.94, 0) @ R(ry=ang), flag='g0.9')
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
    # Mái chóp 4 mái rõ nét (đỉnh 12.0 m)
    A.cyl(0.05, 2.85, 2.45, ROOF_WOOD, T(0, 11.45, 0) @ R(ry=math.pi / 4), seg=4, smooth=False)
    # Viền diềm gỗ mái
    A.box(4.1, 0.18, 4.1, DARK_WOOD, T(0, 10.22, 0))
    # Chóp cột + cờ đỏ nhỏ phía trên
    A.cyl(0.05, 0.06, 1.1, DARK_WOOD, T(0, 11.85, 0), seg=5)
    A.box(0.95, 0.55, 0.05, RED, T(0.48, 12.05, 0))
    return A


def orc_royal_box():
    """Lô vua (K): nền đá đen khối lởm chởm rộng 22 sâu 10 cao 10 (chừa ô cổng sắt 7×7),
    sàn gỗ + lan can + da thú + 4 cột Ø0.9 + mái vải đỏ rách chóp 24 m + 4 ngà 9 m + ngai đá."""
    A = Asset('orcRoyalBox')
    ROCK_COLS = (0x34302c, 0x3e3934, 0x2c2926, 0x47413b)
    FUR = 0x6b4b32
    BONE = 0xe0d4b8

    # 1. Nền đá đen khối lởm chởm + 2 CÁNH TƯỜNG BAZAN nối kín hoàn toàn vào vòng orcArcadeBay (x: ±16.0, hết khe hở xám!)
    for sx in (-1, 1):
        # Hai trụ đá lớn hai bên cổng sắt (x: ±3.6..±11.0)
        A.box(7.4, 9.8, 9.6, ROCK_COLS[0], T(sx * 7.3, 4.9, -0.4), bevel=0.35)
        # Cánh tường nối rộng ra tận ±16.2 m (kín khít với cung khán đài ±20° ở r = 43 m)
        A.box(6.2, 16.2, 7.6, 0x3b3532, T(sx * 13.4, 8.1, -1.4))
        A.box(6.4, 0.7, 8.2, 0x2d2825, T(sx * 13.4, 0.35, -1.4))
        # Cột gỗ nặng có đai sắt mặt sau cánh nối
        A.cyl(0.45, 0.50, 16.2, DARK_WOOD, T(sx * 15.6, 8.1, -5.2), seg=7)
        for by in (3.0, 7.0, 11.0, 14.8):
            A.cyl(0.49, 0.50, 0.24, IRON, T(sx * 15.6, by, -5.2), seg=7)
        # Trụ ốp góc (vòng 35b): che đường nối sáng giữa tháp lô vua và vòng tường cong khán đài
        A.box(2.6, 16.6, 9.4, 0x2d2825, T(sx * 16.9, 8.3, -2.2), bevel=0.12)
        A.box(3.0, 0.8, 9.8, 0x4b433f, T(sx * 16.9, 0.4, -2.2))
        A.box(3.0, 0.6, 9.8, 0x4b433f, T(sx * 16.9, 16.3, -2.2))
        A.cyl(0.42, 0.48, 16.4, DARK_WOOD, T(sx * 16.9, 8.2, -7.0), seg=7)
        for by in (3.0, 7.0, 11.0, 14.8):
            A.cyl(0.47, 0.49, 0.24, IRON, T(sx * 16.9, by, -7.0), seg=7)
        # Hàng cọc gỗ nhọn trên đỉnh cánh nối
        for pk in range(3):
            px = sx * (11.8 + pk * 1.4)
            A.cyl(0.15, 0.17, 1.4, WOOD, T(px, 16.8, -5.0), seg=5)
            A.cyl(0.015, 0.15, 0.55, 0x735237, T(px, 17.75, -5.0), seg=5)
        # Các khối đá gồ ghề tạo dáng vách đá bazan tự nhiên mặt trước
        for k, (ox, oy, oz, w, h, d) in enumerate([
            (sx * 6.2, 2.2, 4.1, 3.2, 4.4, 1.8),
            (sx * 8.9, 3.6, 3.8, 3.6, 5.2, 2.2),
            (sx * 5.2, 6.4, 3.9, 2.8, 4.2, 1.9),
            (sx * 9.8, 7.2, 3.6, 3.2, 4.6, 2.1),
            (sx * 10.6, 4.8, 0.2, 2.2, 7.4, 4.8),
            (sx * 10.8, 2.0, -3.0, 2.4, 4.0, 4.2),
        ]):
            A.ico(1.0, ROCK_COLS[(k + (1 if sx > 0 else 0)) % len(ROCK_COLS)], T(ox, oy, oz) @ S(w * 0.55, h * 0.55, d * 0.55), sub=1, smooth=False)
    # Khối đá dầm ngang trên cổng sắt (y: 7.0..10.0) và lòng hầm sau cổng
    A.box(7.8, 3.0, 9.6, ROCK_COLS[1], T(0, 8.5, -0.4), bevel=0.25)
    A.box(7.4, 7.2, 7.6, TUNNEL_DARK, T(0, 3.6, -1.5))

    # 1b. MẶT SAU LÔ VUA (vòng 35, ảnh anh-sau-lo-vua.webp): tháp đá bazan 2 tầng vòm liền khối, cột gỗ đai sắt, bậc đá, cờ đỏ
    A.box(22.4, 0.75, 2.2, 0x2d2825, T(0, 0.37, -5.6))
    for arch_x in (-6.6, 0.0, 6.6):
        for arch_y in (3.0, 9.4):
            A.box(2.5, 3.4, 0.7, 0x14100e, T(arch_x, arch_y, -5.35))
            pts = []
            for i in range(9):
                a = math.pi * (i / 8)
                pts.append((arch_x + math.cos(a) * 1.28, arch_y + 1.0 + math.sin(a) * 1.15, -5.55))
            A.tube(pts, 0.24, 0x4b433f, rseg=6, smooth=False, caps=True)
    for col_x in (-10.2, -3.3, 3.3, 10.2):
        A.cyl(0.45, 0.50, 16.6, DARK_WOOD, T(col_x, 8.3, -5.55), seg=7)
        for by in (2.5, 6.2, 9.9, 13.6, 15.8):
            A.cyl(0.49, 0.50, 0.24, IRON, T(col_x, by, -5.55), seg=7)
    A.box(22.6, 0.55, 1.2, 0x4b433f, T(0, 6.0, -5.4))
    A.box(22.6, 0.55, 1.2, 0x4b433f, T(0, 12.2, -5.4))
    # Tường đá/gỗ hậu phía sau ngai (gắn kín rèm sau ngai, không bao giờ lơ lửng!)
    A.box(21.6, 6.6, 1.1, 0x3b3532, T(0, 13.6, -4.65))
    A.box(12.2, 6.4, 0.35, WOOD, T(0, 13.6, -5.15))
    for sx in (-1, 1):
        A.box(1.5, 3.2, 0.10, 0x8a2a22, T(sx * 6.6, 13.6, -5.45))
        A.cyl(0.08, 0.08, 1.8, DARK_WOOD, T(sx * 6.6, 15.2, -5.45) @ R(rz=math.pi / 2), seg=5)
    # Hàng cọc nhọn đỉnh tháp sau lô vua
    for k in range(13):
        px = -9.6 + k * 1.6
        A.cyl(0.14, 0.17, 1.45, WOOD, T(px, 17.2, -5.2), seg=5)
        A.cyl(0.015, 0.15, 0.55, 0x735237, T(px, 18.2, -5.2), seg=5)

    # 2. Sàn giàn gỗ ở cao 10.0 m + lan can gỗ thô + da thú treo mép sàn
    A.box(22.4, 0.75, 10.8, WOOD, T(0, 10.1, 0.1), bevel=0.08)
    # Lan can trước (chừa khoảng giữa nhìn vua rõ)
    for sx in (-1, 1):
        A.box(7.4, 0.22, 0.26, DARK_WOOD, T(sx * 7.2, 11.45, 5.15))
        A.box(7.4, 0.18, 0.22, WOOD, T(sx * 7.2, 10.9, 5.15))
        for k in range(4):
            A.cyl(0.11, 0.12, 1.35, DARK_WOOD, T(sx * (3.8 + k * 2.2), 10.95, 5.15), seg=6)
        # Da thú treo mép sàn
        A.box(2.6, 1.35, 0.09, FUR, T(sx * 6.4, 9.35, 5.35))
        A.box(1.8, 0.95, 0.09, 0x825b3a, T(sx * 8.9, 9.5, 5.38))
    # Lan can giữa thấp hơn để vua ngồi lộ rõ
    A.box(6.6, 0.18, 0.22, DARK_WOOD, T(0, 10.95, 5.15))

    # 3. 4 cột gỗ to Ø0.9 (r = 0.45) đỡ mái + dầm hạ thấp nằm DƯỚI mái (tuyệt đối không xuyên thủng mái đỏ!)
    for px, pz, h_top in ((-9.2, 4.1, 16.4), (9.2, 4.1, 16.4), (-9.2, -3.9, 16.4), (9.2, -3.9, 16.4)):
        A.cyl(0.42, 0.48, h_top - 10.2, DARK_WOOD, T(px, 10.2 + (h_top - 10.2) * 0.5, pz), seg=8)
    # Dầm ngang đỡ mái nằm gọn bên dưới mặt vải
    A.box(19.2, 0.55, 0.62, DARK_WOOD, T(0, 16.3, 4.1))
    A.box(19.2, 0.55, 0.62, DARK_WOOD, T(0, 16.3, -3.9))

    # 4. Mái vải đỏ rách mép võng giữa các cột (không phẳng, không lỗ vuông chọc thủng), diềm buông + rèm hậu gắn tường
    def canopy_fn(u, v):
        x = (u - 0.5) * 24.4
        z = (v - 0.5) * 12.6 + 0.1
        # Đỉnh ở giữa (x=0) cao 23.6 m, dốc hai phía và võng mềm xuống giữa các cột (nằm hoàn toàn trên dầm 16.3 m)
        ridge = 23.8 - abs(u - 0.5) * 12.4
        sag = -0.75 * math.sin(v * math.pi) - 0.45 * math.sin(abs(u - 0.5) * 2.0 * math.pi)
        return (x, ridge + sag, z)
    A.surface(canopy_fn, 16, 10, 0x8a2a22, thick=0.20, smooth=False)
    # Răng cưa vải rách buông dọc mép trước (z = +6.3)
    for k in range(13):
        u = (k + 0.5) / 13
        rx = (u - 0.5) * 23.6
        ry = 23.5 - abs(u - 0.5) * 12.2 - 0.35 * math.sin(abs(u - 0.5) * 2.0 * math.pi)
        drop = 1.2 + (k % 3) * 0.65
        A.box(1.25, drop, 0.14, 0x8a2a22 if k % 2 == 0 else DARK_RED, T(rx, ry - drop * 0.5, 6.22))
        A.cyl(0.01, 0.62, 0.65, DARK_RED, T(rx, ry - drop - 0.30, 6.22) @ R(rx=math.pi), seg=4)
    # Bờ nóc gỗ giữa chóp (y = 23.8 m)
    A.box(1.4, 0.72, 12.8, DARK_WOOD, T(0, 23.65, 0.1))
    # Rèm vải đỏ sẫm GẮN SÁT vào tường đá hậu phía sau ngai (z = -4.02, hết lơ lửng!)
    A.box(11.0, 6.4, 0.16, DARK_RED, T(0, 13.6, -4.02))
    for sx in (-1, 1):
        A.box(0.55, 6.4, 0.22, 0x8a2a22, T(sx * 4.9, 13.6, -3.96))
    # Cờ biểu tượng orc rách giữa ban công rủ xuống trên cổng sắt
    A.box(3.2, 3.6, 0.12, 0x8a2a22, T(0, 8.7, 5.42))
    A.sphere(0.62, SKULL_DARK, T(0, 9.1, 5.52) @ S(1.0, 1.15, 0.22), seg=9, rings=6)
    for tx, th in ((-1.05, 0.9), (0.0, 1.2), (1.05, 0.8)):
        A.box(0.75, th, 0.10, DARK_RED, T(tx, 6.9 - th * 0.5, 5.42))
    for sx in (-1, 1):
        A.box(2.8, 1.65, 0.12, FUR, T(sx * 3.8, 9.25, 5.38))

    # 5. 4 ngà lớn ~9 m cong vào trong kẹp 2 bên lô vua
    for sx in (-1, 1):
        for oz, sc in ((4.2, 1.65), (-0.8, 1.45)):
            segs = 10
            arc = math.radians(65)
            R_c = (5.5 * sc) / math.sin(arc)
            pts = []
            rads = []
            for i in range(segs + 1):
                t = i / segs
                th = arc * t
                pts.append((sx * (10.4 - R_c * (1.0 - math.cos(th))), 10.2 + R_c * math.sin(th), oz))
                rads.append(0.55 * (1.0 - t) ** 0.72 + 0.04)
            A.tube(pts, rads, IVORY, rseg=8, smooth=True, caps=True)

    # 6. Ngai đá có lưng cao + 2 bậc giữa sàn (y = 10.45)
    A.box(4.8, 0.45, 3.8, 0x3b3631, T(0, 10.65, 0.8))
    A.box(3.8, 0.42, 2.8, 0x45403a, T(0, 11.05, 0.6))
    # Bệ ghế + tay vịn + lưng ngai cao gắn xương
    A.box(2.2, 0.85, 1.5, 0x34302c, T(0, 11.65, 0.4))
    A.box(2.4, 3.4, 0.55, 0x2c2926, T(0, 13.0, -0.35))
    for sx in (-1, 1):
        A.box(0.45, 1.35, 1.5, 0x3e3934, T(sx * 1.1, 12.15, 0.4))
        A.cyl(0.06, 0.16, 1.4, BONE, T(sx * 1.05, 14.9, -0.35) @ R(rz=-sx * 0.25), seg=6)
    return A


def orc_bull_skull():
    """Đầu lâu bò sừng khổng lồ trên chóp lô vua: sọ rộng 6 m, sải sừng 14 m, màu xương 0xe0d4b8, hốc 0x1a1410."""
    A = Asset('orcBullSkull')
    BONE = 0xe0d4b8
    BONE_DARK = 0xc4b596
    SOCKET = 0x1a1410

    # Hộp sọ chính (rộng ~6 m, cao ~4 m)
    A.sphere(2.6, BONE, T(0, 2.2, 0.2) @ S(1.15, 0.82, 0.95), seg=12, rings=8)
    # Gò trán nhô ngang nơi sừng mọc ra
    A.box(6.0, 1.35, 1.8, BONE, T(0, 3.35, 0.15), bevel=0.32)
    # Mõm dài hướng +Z (ra sân đấu)
    A.box(2.6, 1.85, 3.2, BONE, T(0, 0.85, 1.65), bevel=0.35)
    A.box(1.9, 1.1, 1.6, BONE_DARK, T(0, 0.45, 3.05), bevel=0.25)
    # Sống mũi
    A.box(0.85, 0.55, 2.4, BONE_DARK, T(0, 1.75, 1.8), bevel=0.12)
    # 2 hốc mắt sâu tối (0x1a1410) + 2 lỗ mũi
    for sx in (-1, 1):
        A.sphere(0.68, SOCKET, T(sx * 1.48, 2.05, 1.72) @ S(0.95, 1.15, 0.55), seg=9, rings=6)
        A.sphere(0.32, SOCKET, T(sx * 0.48, 0.72, 3.72) @ S(0.8, 1.1, 0.5), seg=7, rings=5)

    # 2 sừng khổng lồ cong ra ngoài → lên cao → hơi cụp vào trong (tổng sải ~14 m, x: ±7.0)
    for sx in (-1, 1):
        pts = [
            (sx * 2.5, 3.35, 0.0),
            (sx * 4.4, 3.55, 0.2),
            (sx * 6.0, 4.35, 0.45),
            (sx * 6.95, 5.75, 0.65),
            (sx * 6.6, 7.25, 0.75),
            (sx * 5.6, 8.25, 0.85),
        ]
        rads = [0.68, 0.58, 0.46, 0.34, 0.20, 0.06]
        A.tube(pts, rads, BONE, rseg=9, smooth=True, caps=True)
    return A


def orc_king():
    """Vua orc ngồi trên ngai: thân hình thang vai rộng eo hẹp, giáp vai gai da lông, đuôi tóc đen, rìu lớn."""
    A = Asset('orcKing')
    SKIN = 0x5f7f34
    FUR = 0x5c3e26
    ARMOR = 0x3b2c22
    BONE = 0xe0d4b8
    HAIR = 0x1a1614

    # Chân ngồi bo tròn
    for sx in (-1, 1):
        A.cyl(0.14, 0.16, 0.46, ARMOR, T(sx * 0.25, 0.23, 0.32), seg=7)
        A.cyl(0.15, 0.17, 0.56, FUR, T(sx * 0.25, 0.50, 0.14) @ R(rx=math.pi / 2), seg=7)
    # Thân hình thang vai rộng eo hẹp + váy da + áo choàng da lông
    A.cyl(0.49, 0.29, 0.92, ARMOR, T(0, 0.98, 0.0) @ S(1.18, 1.0, 0.72), seg=8)
    A.cyl(0.36, 0.44, 0.38, FUR, T(0, 0.62, 0.0) @ S(1.1, 1.0, 0.8), seg=8)
    A.box(1.16, 0.26, 0.62, FUR, T(0, 1.38, -0.05), bevel=0.08)
    A.box(1.06, 0.98, 0.15, FUR, T(0, 0.92, -0.32))
    # Giáp vai có gai + tay bo tròn đặt trên tay vịn
    for sx in (-1, 1):
        A.sphere(0.28, DARK_IRON, T(sx * 0.58, 1.34, 0.0) @ S(1.05, 0.82, 0.95), seg=8, rings=6)
        A.cyl(0.015, 0.055, 0.24, IRON, T(sx * 0.72, 1.52, 0.0) @ R(rz=-sx * 0.65), seg=4)
        A.cyl(0.12, 0.11, 0.56, SKIN, T(sx * 0.60, 0.98, 0.12) @ R(rx=-0.35), seg=7)
        A.cyl(0.10, 0.10, 0.44, SKIN, T(sx * 0.60, 0.74, 0.38) @ R(rx=math.pi / 2), seg=7)
    # Đầu tròn hơi cúi + nanh dưới + đuôi tóc đen + vương miện xương
    A.sphere(0.26, SKIN, T(0, 1.66, 0.08) @ S(0.98, 1.06, 0.98), seg=10, rings=7)
    A.cyl(0.06, 0.10, 0.46, HAIR, T(0, 1.72, -0.24) @ R(rx=0.55), seg=6)
    for sx in (-1, 1):
        A.cyl(0.015, 0.036, 0.13, BONE, T(sx * 0.11, 1.54, 0.31) @ R(rx=-0.35), seg=4)
    A.torus(0.25, 0.038, BONE, T(0, 1.84, 0.08) @ R(rx=math.pi / 2), seg=10, rseg=4, smooth=False)
    for k in range(5):
        a = (k / 5) * TAU
        A.cyl(0.012, 0.035, 0.22, BONE, T(math.cos(a) * 0.24, 1.94, 0.08 + math.sin(a) * 0.24), seg=4)
    # Rìu chiến lớn dựng cạnh ngai bên phải
    A.cyl(0.045, 0.05, 2.25, WOOD, T(0.92, 1.12, 0.18) @ R(rz=-0.08), seg=6)
    A.box(0.55, 0.48, 0.08, IRON, T(1.06, 2.02, 0.18) @ R(rz=-0.08))
    return A


def orc_spectator_sit():
    """Khán giả orc ngồi (≤ 120 tris), bỏ dáng hộp: thân hình thang + tay chân bo tròn + búi tóc đen."""
    A = Asset('orcSpectatorSit')
    SKIN = 0x6f8f3a
    HAIR = 0x1a1614
    # Đùi ngồi bo tròn + thân hình thang nhuộm màu theo instance
    A.cyl(0.28, 0.30, 0.46, 0xffffff, T(0, 0.23, 0.08) @ S(1.0, 1.0, 0.9), seg=6, flag='t')
    A.cyl(0.32, 0.20, 0.66, 0xffffff, T(0, 0.72, -0.02) @ S(1.08, 1.0, 0.72), seg=6, flag='t')
    # Đầu tròn hơi cúi + búi tóc đen
    A.ico(0.20, SKIN, T(0, 1.22, 0.04), sub=1, smooth=False)
    A.cyl(0.04, 0.07, 0.18, HAIR, T(0, 1.38, -0.10) @ R(rx=0.6), seg=4)
    # 2 tay trụ bo tròn
    for sx in (-1, 1):
        A.cyl(0.075, 0.07, 0.44, SKIN, T(sx * 0.34, 0.76, 0.08) @ R(rx=-0.45), seg=5)
    return A


def orc_spectator_stand():
    """Khán giả orc đứng giơ nắm đấm (≤ 120 tris), bỏ dáng hộp: thân hình thang + tay chân bo tròn."""
    A = Asset('orcSpectatorStand')
    SKIN = 0x6f8f3a
    HAIR = 0x1a1614
    for sx in (-1, 1):
        A.cyl(0.095, 0.085, 0.68, 0xffffff, T(sx * 0.14, 0.34, 0.0), seg=5, flag='t')
    A.cyl(0.33, 0.21, 0.78, 0xffffff, T(0, 1.05, 0.0) @ S(1.08, 1.0, 0.72), seg=6, flag='t')
    A.ico(0.21, SKIN, T(0, 1.66, 0.04), sub=1, smooth=False)
    A.cyl(0.04, 0.07, 0.18, HAIR, T(0, 1.82, -0.10) @ R(rx=0.6), seg=4)
    for sx in (-1, 1):
        A.cyl(0.075, 0.07, 0.62, SKIN, T(sx * 0.35, 1.62, 0.06) @ R(rz=-sx * 0.22), seg=5)
    return A


def orc_warg():
    """Sói khổng lồ warg (≤ 400 tris): cao vai 1.3 m, lông xám 0x6a6a66, gù vai, nanh trắng."""
    A = Asset('orcWarg')
    FUR = 0x6a6a66
    FUR_DARK = 0x484844
    FANG = 0xe8dcc0
    # 4 chân
    for sx in (-0.28, 0.28):
        for sz in (-0.58, 0.56):
            A.box(0.18, 0.72, 0.20, FUR_DARK, T(sx, 0.36, sz))
    # Thân dài + gù vai đặc trưng
    A.box(0.68, 0.62, 1.52, FUR, T(0, 0.90, -0.02), bevel=0.10)
    A.sphere(0.46, FUR_DARK, T(0, 1.08, 0.45) @ S(0.95, 0.85, 1.05), seg=8, rings=6)
    # Đầu sói hướng +Z + mõm + tai nhọn + nanh
    A.box(0.44, 0.40, 0.56, FUR, T(0, 1.02, 0.96), bevel=0.06)
    A.box(0.24, 0.22, 0.42, FUR_DARK, T(0, 0.94, 1.36), bevel=0.04)
    for sx in (-1, 1):
        A.cyl(0.02, 0.08, 0.24, FUR_DARK, T(sx * 0.16, 1.28, 0.86) @ R(rz=-sx * 0.15), seg=4)
        A.cyl(0.01, 0.03, 0.12, FANG, T(sx * 0.08, 0.82, 1.46) @ R(rx=math.pi), seg=4)
    # Đuôi
    A.tube([(0, 0.94, -0.78), (0, 0.78, -1.28), (0, 0.66, -1.52)], [0.10, 0.07, 0.03], FUR_DARK, rseg=5, smooth=False)
    return A


def orc_boar():
    """Lợn lòi (≤ 400 tris): cao vai 1.0 m, nâu 0x5a4030, thân mập, nanh cong trắng."""
    A = Asset('orcBoar')
    HIDE = 0x5a4030
    HIDE_DARK = 0x3e2a1e
    TUSK = 0xe8dcc0
    for sx in (-0.26, 0.26):
        for sz in (-0.42, 0.42):
            A.box(0.18, 0.46, 0.18, HIDE_DARK, T(sx, 0.23, sz))
    A.box(0.76, 0.62, 1.24, HIDE, T(0, 0.68, 0.0), bevel=0.14)
    # Đầu + mõm ngắn + bờm gai lưng
    A.box(0.46, 0.44, 0.46, HIDE_DARK, T(0, 0.66, 0.76), bevel=0.08)
    A.box(0.28, 0.22, 0.24, 0x352218, T(0, 0.58, 1.04), bevel=0.04)
    A.box(0.14, 0.18, 0.96, HIDE_DARK, T(0, 1.02, 0.05))
    # Đôi nanh cong lên hai bên mõm
    for sx in (-1, 1):
        A.tube([(sx * 0.16, 0.54, 0.96), (sx * 0.28, 0.64, 1.06), (sx * 0.24, 0.80, 1.02)],
               [0.045, 0.032, 0.012], TUSK, rseg=5, smooth=False)
    return A


def orc_gladiator():
    """Đấu sĩ orc (≤ 900 tris, cao 2.1 m): cởi trần da xanh hình thang, đai chéo, váy da, tóc đuôi ngựa, khiên tròn."""
    A = Asset('orcGladiator')
    SKIN = 0x5f7f34
    LEATHER = 0x5a3a24
    FUR = 0x4b3320
    HAIR = 0x1a1614
    # 2 chân trụ bo tròn đứng tấn rộng + ủng da
    A.cyl(0.14, 0.11, 0.78, SKIN, T(-0.24, 0.39, 0.10) @ R(rx=0.14), seg=7)
    A.cyl(0.14, 0.11, 0.78, SKIN, T(0.24, 0.39, -0.10) @ R(rx=-0.14), seg=7)
    A.cyl(0.13, 0.13, 0.28, LEATHER, T(-0.24, 0.14, 0.14), seg=6)
    A.cyl(0.13, 0.13, 0.28, LEATHER, T(0.24, 0.14, -0.14), seg=6)
    # Váy da chiến binh + thắt lưng da đỏ
    A.cyl(0.29, 0.41, 0.42, FUR, T(0, 0.72, 0.0) @ S(1.08, 1.0, 0.78), seg=8)
    A.cyl(0.31, 0.32, 0.16, 0x8a2a22, T(0, 0.90, 0.0) @ S(1.08, 1.0, 0.78), seg=8)
    # Thân cởi trần hình thang vai rộng eo hẹp (da xanh) + đai chéo da đỏ
    A.cyl(0.44, 0.27, 0.80, SKIN, T(0, 1.24, 0.0) @ S(1.16, 1.0, 0.70), seg=8)
    A.box(0.86, 0.13, 0.56, 0x8a2a22, T(0, 1.26, 0.0) @ R(rz=0.72))
    # Giáp vai trái bằng da lông
    A.sphere(0.24, FUR, T(-0.48, 1.54, 0.0) @ S(1.05, 0.75, 0.92), seg=7, rings=5)
    # Đầu tròn hơi cúi + nanh dưới + búi tóc đuôi ngựa đen dày
    A.sphere(0.25, SKIN, T(0, 1.84, 0.08) @ S(0.96, 1.04, 0.98), seg=9, rings=6)
    A.cyl(0.06, 0.11, 0.58, HAIR, T(0, 1.84, -0.26) @ R(rx=0.68), seg=6)
    A.cyl(0.035, 0.06, 0.34, HAIR, T(0, 1.60, -0.44) @ R(rx=0.35), seg=5)
    for sx in (-1, 1):
        A.cyl(0.015, 0.032, 0.12, IVORY, T(sx * 0.10, 1.72, 0.30) @ R(rx=-0.35), seg=4)
    # Tay trái bo tròn cầm khiên tròn Ø1.2 m gỗ đai sắt
    A.cyl(0.11, 0.10, 0.62, SKIN, T(-0.56, 1.32, 0.16) @ R(rx=-0.55), seg=7)
    A.cyl(0.60, 0.60, 0.10, WOOD, T(-0.74, 1.26, 0.36) @ R(rz=math.pi / 2, ry=0.25), seg=12, smooth=False)
    A.torus(0.59, 0.05, IRON, T(-0.74, 1.26, 0.36) @ R(ry=math.pi / 2 + 0.25), seg=12, rseg=5, smooth=False)
    A.sphere(0.15, DARK_IRON, T(-0.80, 1.26, 0.38), seg=7, rings=5)
    return A


def orc_gladiator_arm():
    """Cánh tay phải bo tròn cầm rìu hai lưỡi to 1.65 m (gốc tại khớp vai để code xoay)."""
    A = Asset('orcGladiatorArm')
    SKIN = 0x5f7f34
    # Cánh tay trụ bo tròn + vòng tay sắt
    A.cyl(0.11, 0.095, 0.66, SKIN, T(0.0, -0.28, 0.10) @ R(rx=-0.35), seg=7)
    A.cyl(0.11, 0.11, 0.18, DARK_IRON, T(0.0, -0.46, 0.18) @ R(rx=-0.35), seg=7)
    # Cán rìu dài 1.65 m + 2 lưỡi rìu chiến cong lớn đối xứng
    A.cyl(0.045, 0.048, 1.65, WOOD, T(0.0, -0.42, 0.46) @ R(rx=0.45), seg=6)
    A.box(0.10, 0.26, 0.26, DARK_IRON, T(0.0, 0.04, 0.72) @ R(rx=0.45))
    for sz in (-1, 1):
        A.box(0.075, 0.56, 0.36, IRON, T(0.0, 0.04 + sz * 0.08, 0.72 + sz * 0.24) @ R(rx=0.45))
        A.box(0.09, 0.46, 0.10, 0xc4cbd4, T(0.0, 0.04 + sz * 0.14, 0.72 + sz * 0.42) @ R(rx=0.45))
    return A


def orc_guard():
    """Lính canh orc (≤ 600 tris, cao 2.1 m): thân hình thang, giáp vai da lông, váy da, tay chân bo tròn, giáo 2.6 m."""
    A = Asset('orcGuard')
    SKIN = 0x5f7f34
    ARMOR = 0x4e3522
    FUR = 0x3b2a1c
    HAIR = 0x1a1614
    for sx in (-0.16, 0.16):
        A.cyl(0.11, 0.095, 0.78, ARMOR, T(sx, 0.39, 0.0), seg=6)
    A.cyl(0.28, 0.38, 0.40, FUR, T(0, 0.70, 0.0) @ S(1.06, 1.0, 0.78), seg=7)
    A.cyl(0.40, 0.27, 0.80, ARMOR, T(0, 1.22, 0.0) @ S(1.12, 1.0, 0.72), seg=8)
    for sx in (-1, 1):
        A.sphere(0.19, FUR, T(sx * 0.44, 1.50, 0.0) @ S(1.0, 0.78, 0.9), seg=6, rings=5)
        A.cyl(0.095, 0.085, 0.56, SKIN, T(sx * 0.45, 1.24, 0.08) @ R(rx=-0.25), seg=6)
    A.sphere(0.24, SKIN, T(0, 1.84, 0.05), seg=8, rings=6)
    A.cyl(0.12, 0.25, 0.20, DARK_IRON, T(0, 1.98, 0.04), seg=8)
    A.cyl(0.045, 0.07, 0.34, HAIR, T(0, 1.82, -0.20) @ R(rx=0.6), seg=5)
    for sx in (-1, 1):
        A.cyl(0.012, 0.028, 0.10, IVORY, T(sx * 0.09, 1.72, 0.25) @ R(rx=-0.35), seg=4)
    # Giáo dài 2.6 m bên phải
    A.cyl(0.032, 0.038, 2.35, WOOD, T(0.52, 1.18, 0.18), seg=6)
    A.cyl(0.008, 0.075, 0.38, 0xb8bec6, T(0.52, 2.48, 0.18), seg=4)
    return A


def orc_crane():
    """Cần cẩu gỗ khu rèn tây nam (≤ 800 tris, cao ~13 m): khung chữ A, tay đòn nghiêng, ròng rọc, gầu quặng."""
    A = Asset('orcCrane')
    # Bệ gỗ + đá kê
    A.box(5.0, 0.9, 4.4, 0x3b3631, T(0, 0.45, 0))
    A.box(4.6, 0.32, 4.0, WOOD, T(0, 1.0, 0))
    # 2 chân chữ A dựng đứng nghiêng vào đỉnh
    for sx in (-1, 1):
        A.tube([(sx * 1.8, 1.1, -1.2), (sx * 0.45, 9.6, 0.0)], [0.22, 0.18], DARK_WOOD, rseg=6, smooth=False)
        A.tube([(sx * 1.8, 1.1, 1.2), (sx * 0.45, 9.6, 0.0)], [0.22, 0.18], DARK_WOOD, rseg=6, smooth=False)
    # Xà ngang & chéo giằng
    A.box(2.6, 0.28, 0.28, WOOD, T(0, 5.2, 0))
    # Cần nâng vươn chéo ra +Z (tới đỉnh 13 m)
    A.tube([(0, 2.2, -0.4), (0, 13.0, 6.8)], [0.24, 0.16], WOOD, rseg=6, smooth=False)
    A.tube([(0, 9.6, 0.0), (0, 13.0, 6.8)], [0.06, 0.06], DARK_IRON, rseg=4, smooth=False)
    # Dây treo + gầu sắt đựng quặng
    A.cyl(0.04, 0.04, 6.2, DARK_IRON, T(0, 9.8, 6.8), seg=4)
    A.cyl(0.95, 0.72, 1.25, IRON, T(0, 6.4, 6.8), seg=8)
    A.sphere(0.62, 0x2f2b28, T(0, 7.05, 6.8) @ S(1.0, 0.55, 1.0), seg=7, rings=5)
    # Đối trọng đá phía sau
    A.box(2.2, 1.4, 1.8, 0x4a4540, T(0, 1.85, -1.5))
    return A


def orc_arcade_bay():
    """Vòm đá bazan mặt ngoài khán đài (vòng 34): rộng 5.0 m, cao 15.6 m, 2 tầng cửa vòm (2.4 × 3.2 m),
    cột gỗ nặng có đai sắt hai bên, bậc đá chân tường, hàng cọc gỗ nhọn trên đỉnh."""
    A = Asset('orcArcadeBay')
    BASALT = 0x3b3532
    BASALT_DARK = 0x2d2825
    BASALT_LIGHT = 0x4b433f
    CLOTH_DARK = 0x14100e

    # 1. Chân bậc đá bazan dày
    A.box(5.4, 0.65, 2.35, BASALT_DARK, T(0, 0.32, 0.25))
    A.box(5.2, 0.55, 2.05, BASALT_LIGHT, T(0, 0.85, 0.15))

    # 2. Tường chính chia 2 tầng hốc cửa vòm (lòng vòm rộng 2.4 m, cao 3.2 m)
    # Hai trụ đá hai bên khe vòm (x: ±1.2..±2.6)
    for sx in (-1, 1):
        A.box(1.4, 14.5, 1.65, BASALT, T(sx * 1.9, 8.35, -0.15))
    # Lòng hốc tối phía sau để không nhìn xuyên vào bên trong
    A.box(2.7, 14.3, 0.8, CLOTH_DARK, T(0, 8.2, -0.72))
    # Các dải tường ngang giữa và trên 2 tầng vòm:
    # - Tầng 1 vòm: y = 1.1..4.3 (cao 3.2 m, rộng 2.4 m)
    # - Dải đá ngăn tầng: y = 4.3..7.4
    # - Tầng 2 vòm: y = 7.4..10.6 (cao 3.2 m, rộng 2.4 m)
    # - Tầng đỉnh: y = 10.6..15.6
    A.box(2.6, 3.1, 1.65, BASALT, T(0, 5.85, -0.15))
    A.box(5.3, 0.48, 2.05, BASALT_LIGHT, T(0, 4.55, 0.05))
    A.box(2.6, 5.0, 1.65, BASALT, T(0, 13.1, -0.15))
    A.box(5.3, 0.52, 2.05, BASALT_LIGHT, T(0, 10.85, 0.05))
    A.box(5.3, 0.60, 2.15, BASALT_DARK, T(0, 15.35, 0.08))

    # Gờ vòm cong đá ở cả 2 tầng cửa (y = 3.1 và y = 9.4)
    for arch_y in (3.05, 9.35):
        pts = []
        for i in range(9):
            a = math.pi * (i / 8)
            pts.append((math.cos(a) * 1.24, arch_y + math.sin(a) * 1.20, 0.62))
        A.tube(pts, 0.24, BASALT_LIGHT, rseg=6, smooth=False, caps=True)

    # 3. Hai cột gỗ nặng có đai sắt hai bên ô vòm + xà ngang
    for sx in (-1, 1):
        A.cyl(0.42, 0.48, 15.6, DARK_WOOD, T(sx * 2.45, 7.8, 0.62), seg=7)
        for by in (2.2, 5.6, 9.0, 12.4, 14.8):
            A.cyl(0.46, 0.47, 0.22, IRON, T(sx * 2.45, by, 0.62), seg=7)
    for hy in (6.4, 12.2):
        A.box(5.2, 0.34, 0.42, DARK_WOOD, T(0, hy, 0.72))

    # 4. Hàng cọc gỗ nhọn trên đỉnh tường mặt ngoài
    for k in range(5):
        px = -2.0 + k * 1.0
        A.cyl(0.14, 0.17, 1.35, WOOD, T(px, 16.25, 0.72), seg=5)
        A.cyl(0.015, 0.15, 0.55, 0x735237, T(px, 17.20, 0.72), seg=5)
    return A


def orc_awning():
    """Mái vải đỏ rách võng sâu (vòng 35): nhịp 9.0 m, võng 1.95 m (21.7% nhịp — đúng 18–25%),
    4 cọc gỗ cao hơn mặt vải 1.0 m có cờ đuôi nheo, dây chằng, 2 tông đỏ vải bạc màu, răng cưa rách."""
    A = Asset('orcAwning')
    CRIMSON = 0x8a2a22
    FADED = 0xa84a3c

    # 4 cọc gỗ chống ở 2 đầu (cao hơn mặt vải 1.0 m: sau 4.6 m, trước 3.6 m) + cờ đuôi nheo đầu cọc
    for sx in (-1, 1):
        A.cyl(0.14, 0.17, 4.6, DARK_WOOD, T(sx * 4.5, 2.3, -1.7), seg=6)
        A.cyl(0.12, 0.15, 3.6, DARK_WOOD, T(sx * 4.5, 1.8, 1.8), seg=6)
        # Cờ đuôi nheo nhỏ đầu cọc
        A.box(0.65, 0.34, 0.05, CRIMSON, T(sx * 4.5 + sx * 0.34, 4.35, -1.7))
        A.box(0.58, 0.30, 0.05, FADED, T(sx * 4.5 + sx * 0.30, 3.35, 1.8))
        # Dây chằng từ đỉnh cọc xuống chân mép
        A.tube([(sx * 4.5, 4.45, -1.7), (sx * 5.6, 0.2, -2.5)], 0.035, 0x3b2c22, rseg=4, smooth=False)
        A.tube([(sx * 4.5, 3.45, 1.8), (sx * 5.5, 0.2, 2.4)], 0.035, 0x3b2c22, rseg=4, smooth=False)
        # Xà dọc đỡ mép vải
        A.tube([(sx * 4.5, 3.55, -1.75), (sx * 4.5, 2.55, 1.85)], 0.09, WOOD, rseg=5, smooth=False)

    # Tấm vải võng sâu 1.95 m trên nhịp 9.0 m (21.7% nhịp)
    def awning_fn(u, v):
        x = (u - 0.5) * 10.2
        z = (v - 0.5) * 4.2
        slope_y = 3.58 * (1.0 - v) + 2.58 * v
        sag = -1.95 * math.sin(u * math.pi) - 0.25 * math.sin(v * math.pi)
        return (x, slope_y + sag, z)
    A.surface(awning_fn, 14, 7, CRIMSON, thick=0.12, smooth=False)

    # Vải vá 2 tông đỏ bạc màu + khe rách nhỏ tự nhiên ở 2 cạnh trước/sau
    for k, (ux, uz) in enumerate([(-0.22, -0.15), (0.18, 0.12)]):
        px = ux * 9.8
        pz = uz * 3.8
        py = (3.58 * (0.5 - uz) + 2.58 * (0.5 + uz)) - 1.95 * math.sin((ux + 0.5) * math.pi) - 0.18
        A.box(1.5, 0.15, 1.1, FADED, T(px, py + 0.04, pz))

    # Mép rách răng cưa phía trước (z = +2.05) rủ xuống 0.6–1.05 m
    for k in range(9):
        if k == 3:
            continue  # tạo khe rách tự nhiên
        u = (k + 0.5) / 9
        tx = (u - 0.5) * 9.8
        ty = 2.58 - 1.95 * math.sin(u * math.pi)
        drop = 0.60 + (k % 3) * 0.24
        A.box(0.82, drop, 0.08, CRIMSON if k % 2 == 0 else FADED, T(tx, ty - drop * 0.5, 2.08))
        A.cyl(0.01, 0.40, 0.36, DARK_RED, T(tx, ty - drop - 0.17, 2.08) @ R(rx=math.pi), seg=4)
    return A


def orc_main_gate():
    """Cổng chính nam 180° (vòng 35, mục 1): 2 trụ đá đen rộng 2.2 m cao 9.2 m đai sắt,
    vòm gỗ nặng, 2 ngà lớn dài 7 m, 2 lò lửa trên trụ (__g0.9), mái vải đỏ rách, đầu lâu bò nhỏ,
    lòng hầm có tường đá + đuốc + cửa song sắt kéo lên một nửa, 3 bậc đá trước cổng."""
    A = Asset('orcMainGate')
    BASALT = 0x3b3532
    BASALT_DARK = 0x2a2623
    BASALT_LIGHT = 0x4b433f
    BONE = 0xe0d4b8
    CRIMSON = 0x8a2a22

    # 1. 3 bậc đá rộng trước cổng (+Z hướng ra đại lộ)
    A.box(10.8, 0.32, 2.4, BASALT_DARK, T(0, 0.16, 3.3))
    A.box(9.6, 0.60, 1.8, BASALT, T(0, 0.30, 2.5))
    A.box(8.6, 0.85, 1.2, BASALT_LIGHT, T(0, 0.42, 1.8))

    # 2. Hai trụ đá đen lớn (rộng 2.2 m, cao 9.2 m) có đai sắt + cánh tường nối kín sang vòng cong khán đài (tổng rộng 13.4 m)
    for sx in (-1, 1):
        A.box(2.2, 9.2, 4.2, BASALT, T(sx * 4.4, 4.6, 0.0), bevel=0.14)
        A.box(2.6, 0.9, 4.6, BASALT_DARK, T(sx * 4.4, 0.45, 0.0))
        # Cánh tường đá bazan nối kín sang trái/phải không còn khe hở dọc
        A.box(2.4, 15.6, 3.6, BASALT, T(sx * 6.4, 7.8, -1.6))
        A.cyl(0.36, 0.40, 15.8, DARK_WOOD, T(sx * 7.2, 7.9, 0.2), seg=6)
        # Đai sắt quanh trụ cổng chính
        for by in (2.4, 5.2, 8.0):
            A.box(2.38, 0.26, 4.38, IRON, T(sx * 4.4, by, 0.0))
        # Cờ đỏ rách dọc 2 bên trụ
        A.box(1.35, 3.4, 0.10, CRIMSON, T(sx * 4.4, 5.4, 2.22))
        A.box(0.55, 0.65, 0.12, SKULL_DARK, T(sx * 4.4, 5.6, 2.28))
        # Lò lửa / đuốc trên đỉnh trụ cổng (__g0.9)
        A.cyl(0.52, 0.34, 0.65, DARK_IRON, T(sx * 4.4, 9.52, 1.4), seg=8)
        A.cyl(0.02, 0.42, 0.95, FLAME, T(sx * 4.4, 10.25, 1.4), seg=6, flag='g0.9', smooth=False)
        A.cyl(0.02, 0.24, 0.58, FLAME_CORE, T(sx * 4.4, 10.05, 1.4), seg=5, flag='g0.9', smooth=False)

    # 3. Lòng hầm đá có sàn, tường hai bên (sâu 5.6 m) + 2 đuốc tường hầm + cửa song sắt kéo lên một nửa
    A.box(6.6, 0.5, 6.2, BASALT_LIGHT, T(0, 0.25, -1.8))
    A.box(7.2, 0.8, 6.4, BASALT_DARK, T(0, 7.8, -1.8))
    for sx in (-1, 1):
        A.box(0.8, 7.6, 6.0, BASALT_DARK, T(sx * 3.1, 3.8, -1.8))
        # Đuốc gắn tường bên trong hầm
        A.box(0.18, 0.45, 0.18, DARK_WOOD, T(sx * 2.55, 3.6, -0.4))
        A.cyl(0.02, 0.18, 0.45, FLAME, T(sx * 2.55, 4.05, -0.4), seg=5, flag='g0.9', smooth=False)
    # Cửa song sắt kéo lên một nửa (đáy ở y = 3.4 m để thấy ánh sáng sân phía sau!)
    A.box(6.4, 0.36, 0.36, DARK_IRON, T(0, 3.55, 0.65))
    for k in range(11):
        bx = -2.75 + k * 0.55
        A.cyl(0.085, 0.085, 4.0, DARK_IRON, T(bx, 5.55, 0.65), seg=6)
        A.cyl(0.015, 0.10, 0.28, IRON, T(bx, 3.30, 0.65) @ R(rx=math.pi), seg=4)
    for hy in (4.8, 6.2):
        A.box(6.2, 0.16, 0.20, IRON, T(0, hy, 0.65))

    # 4. Vòm gỗ nặng phía trên + đầu lâu bò nhỏ treo giữa vòm
    arch_pts = []
    for i in range(11):
        a = math.pi * (i / 10)
        arch_pts.append((math.cos(a) * 3.4, 6.2 + math.sin(a) * 2.1, 1.9))
    A.tube(arch_pts, 0.46, DARK_WOOD, rseg=7, smooth=False, caps=True)
    A.box(11.6, 0.9, 4.6, DARK_WOOD, T(0, 9.2, 0.0))
    # Đầu lâu bò nhỏ giữa vòm
    A.sphere(0.85, BONE, T(0, 8.6, 2.35) @ S(1.05, 0.85, 0.65), seg=9, rings=6)
    for sx in (-1, 1):
        A.tube([(sx * 0.65, 8.95, 2.35), (sx * 1.45, 9.35, 2.45), (sx * 1.75, 10.05, 2.55)],
               [0.20, 0.13, 0.04], BONE, rseg=6, smooth=True, caps=True)

    # 4b. Tầng tường trên cổng (vòng 35b): lấp mảng tường trơn từ đỉnh vòm tới đỉnh khán đài 15.6 m
    A.box(10.6, 6.4, 2.4, BASALT, T(0, 12.6, -0.6))
    A.box(11.2, 0.5, 2.8, BASALT_LIGHT, T(0, 9.75, -0.4))
    A.box(11.2, 0.6, 2.8, BASALT_DARK, T(0, 15.6, -0.4))
    for sx in (-1, 1):
        # 2 ô vòm tầng trên như orcArcadeBay (lòng tối + gờ vòm đá)
        A.box(2.2, 2.6, 0.3, 0x14100e, T(sx * 3.2, 12.4, 0.62))
        pts = [(sx * 3.2 + math.cos(math.pi * i / 8) * 1.15, 13.7 + math.sin(math.pi * i / 8) * 1.1, 0.72) for i in range(9)]
        A.tube(pts, 0.2, BASALT_LIGHT, rseg=6, smooth=False, caps=True)
        A.cyl(0.36, 0.40, 6.6, DARK_WOOD, T(sx * 5.3, 12.6, 0.75), seg=6)
    # Cờ lớn giữa: vải đỏ thẫm + biểu tượng đầu lâu orc
    A.box(2.2, 4.4, 0.12, CRIMSON, T(0, 12.8, 0.9))
    A.box(0.9, 0.9, 0.14, SKULL_DARK, T(0, 13.4, 0.97))
    for k in range(3):
        A.box(0.55, 0.6 + (k % 2) * 0.3, 0.12, CRIMSON, T(-0.7 + k * 0.7, 10.4 - (k % 2) * 0.15, 0.9))
    # Hàng cọc nhọn trên đỉnh tầng cổng
    for k in range(7):
        px = -4.5 + k * 1.5
        A.cyl(0.15, 0.17, 1.3, WOOD, T(px, 16.55, -0.4), seg=5)
        A.cyl(0.015, 0.15, 0.5, 0x735237, T(px, 17.45, -0.4), seg=5)

    # 5. Mái vải đỏ rách võng che trên cổng
    def gate_canopy(u, v):
        x = (u - 0.5) * 12.2
        z = (v - 0.5) * 5.2 + 0.4
        return (x, 11.4 - abs(u - 0.5) * 2.2 - 0.65 * math.sin(u * math.pi) - 0.35 * v, z)
    A.surface(gate_canopy, 10, 6, CRIMSON, thick=0.18, smooth=False)
    for k in range(7):
        u = (k + 0.5) / 7
        tx = (u - 0.5) * 11.2
        ty = 11.0 - abs(u - 0.5) * 2.0 - 0.65 * math.sin(u * math.pi)
        A.box(1.05, 0.7 + (k % 2) * 0.35, 0.12, CRIMSON if k % 2 == 0 else DARK_RED, T(tx, ty - 0.4, 2.95))

    # 6. 2 ngà lớn dài 7.0 m cong ra hai bên kẹp cổng chính
    for sx in (-1, 1):
        arc = math.radians(68)
        R_c = 7.0 / math.sin(arc)
        pts = []
        rads = []
        for i in range(13):
            t = i / 12
            th = arc * t
            pts.append((sx * (4.6 + R_c * (1.0 - math.cos(th)) * 0.52), 0.3 + R_c * math.sin(th), 2.3 + t * 1.4))
            rads.append(0.56 * (1.0 - t) ** 0.72 + 0.04)
        A.tube(pts, rads, IVORY, rseg=9, smooth=True, caps=True)
        A.cyl(0.60, 0.66, 0.45, IRON, T(sx * 4.6, 0.25, 2.3), seg=8)
    return A


BUILDERS = {
    'orcTusk': orc_tusk,
    'orcTunnelGate': orc_tunnel_gate,
    'orcIronGate': orc_iron_gate,
    'orcBrazier': orc_brazier,
    'orcBanner': orc_banner,
    'orcWatchtower': orc_watchtower,
    'orcRoyalBox': orc_royal_box,
    'orcBullSkull': orc_bull_skull,
    'orcKing': orc_king,
    'orcSpectatorSit': orc_spectator_sit,
    'orcSpectatorStand': orc_spectator_stand,
    'orcWarg': orc_warg,
    'orcBoar': orc_boar,
    'orcGladiator': orc_gladiator,
    'orcGladiatorArm': orc_gladiator_arm,
    'orcGuard': orc_guard,
    'orcCrane': orc_crane,
    'orcArcadeBay': orc_arcade_bay,
    'orcAwning': orc_awning,
    'orcMainGate': orc_main_gate,
}
