# Mẫu Blender lần 1 cho đấu trường kinh đô Orc 石州 (vòng 26, mục 3b docs/ke-hoach-dau-truong.md).
# Tọa độ kiểu three.js (lib.py): x phải, y lên, z ra mặt tiền; gốc (0,0,0) ở chân vật.
# Mét thiết kế (vào thế giới nhân ORC_SCALE = 0.75 qua root.scale).
import math
from mathutils import Vector
from lib import Asset, T, R, S, TAU
from orc_back import royal_back
from orc_pit import orc_pit_decor
from orc_fx import flame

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



# Bảng màu sáng hơn theo ảnh mẫu GPT (vòng 37): đá bazan xám ấm, gờ/chạm nổi màu đá sáng, cột gỗ nâu đỏ.
# Đấu trường nằm nhiều trong bóng râm nên màu gốc tối quá, nhìn thành một khối đen.
ARENA_BRIGHT = {
    0x3b3532: 0x56504b, 0x2d2825: 0x403a36, 0x4b433f: 0x7d746a, 0x5a524b: 0x958a7c, 0x6b625a: 0xa09484,
    0x47413b: 0x5e5751, 0x3e3934: 0x534d47, 0x34302c: 0x48433e, 0x2c2926: 0x3f3a36, 0x2a2623: 0x3d3733,
    0x3b281c: 0x6a3324, 0x5a3f2a: 0x7e4a2e, 0x6b4b32: 0x7a5636,
}


def arena_palette(A):
    """Đổi màu vật liệu của asset theo ARENA_BRIGHT (giữ nguyên cờ hiệu ứng như __g0.9)."""
    # Mặt không có cờ riêng nhận cờ f0.45: bù sáng phía khuất nắng (src/blendModels.js, src/models.js)
    A.mats = [(ARENA_BRIGHT.get(c, c), f or 'f0.45') for c, f in A.mats]
    return A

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
    # (vòng 38b) Nóc hầm: mạch gạch lát + tường chắn thấp có răng cưa ở mép sau và hai bên, hết mảng đá trơn
    for k in range(1, 5):
        A.box(5.1, 0.04, 0.06, 0x24201d, T(0, 4.21, -0.05 - k * 0.6))
    for k in (-1.3, 0.0, 1.3):
        A.box(0.06, 0.04, 3.0, 0x24201d, T(k, 4.21, -1.55))
    A.box(5.1, 0.55, 0.4, 0x48423d, T(0, 4.47, -2.85))
    for sx in (-1, 1):
        A.box(0.4, 0.55, 2.6, 0x48423d, T(sx * 2.35, 4.47, -1.35))
    for k in range(-2, 3):
        A.box(0.55, 0.4, 0.44, 0x55504a, T(k * 1.15, 4.94, -2.85))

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
    flame(A, 0, 1.72, 0, 1.0)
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
        # Vòng 37: đỉnh cánh nối (mặt 6.2 × 7.6 m ở y = 16.2) có lỗ châu mai quanh mép + lò lửa giữa, không còn mặt phẳng trơn
        for k in range(5):
            mx = sx * 13.4 + (k - 2) * 1.35
            for mz in (-5.0, 2.2):
                A.box(0.8, 0.9, 0.6, 0x4b433f, T(mx, 16.65, mz))
        for k in range(4):
            mz = -3.6 + k * 1.75
            A.box(0.6, 0.9, 0.8, 0x4b433f, T(sx * 10.6, 16.65, mz))
        A.box(5.6, 0.12, 7.0, 0x2d2825, T(sx * 13.4, 16.26, -1.4))
        # lỗ châu mai dọc đỉnh trụ ốp góc (x = ±16.9, đỉnh y = 16.6)
        for k in range(6):
            A.box(1.0, 0.9, 0.7, 0x4b433f, T(sx * 16.9, 17.05, -6.2 + k * 1.6))
        A.cyl(0.7, 0.5, 0.8, DARK_IRON, T(sx * 13.4, 16.6, -1.4), seg=8)
        flame(A, sx * 13.4, 16.95, -1.4, 1.3)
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

    # 1b. MẶT SAU LÔ VUA: tách sang tools/blender/orc_back.py (vòng 37)
    royal_back(A)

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
    # (vòng 38b) Bỏ lan can giữa: thảm đỏ chạy thẳng ra mép ban công
    # Trụ lan can có đầu lâu, da thú vắt qua tay vịn, khiên tròn treo mặt trước
    for sx in (-1, 1):
        for px in (3.4, 10.6):
            A.box(0.5, 1.55, 0.5, 0x5a524b, T(sx * px, 11.25, 5.15))
            A.box(0.62, 0.14, 0.62, 0x6b625a, T(sx * px, 12.05, 5.15))
            A.sphere(0.24, BONE, T(sx * px, 12.35, 5.18) @ S(1, 0.95, 1.05), seg=8, rings=6)
            A.box(0.24, 0.12, 0.2, BONE, T(sx * px, 12.2, 5.3))
            for ex in (-1, 1):
                A.box(0.08, 0.08, 0.05, SKULL_DARK, T(sx * px + ex * 0.08, 12.38, 5.42))
        A.box(1.7, 0.1, 0.9, FUR, T(sx * 7.4, 11.58, 5.15))
        A.box(1.5, 0.8, 0.08, FUR, T(sx * 7.4, 11.15, 5.6))
        A.box(1.3, 0.6, 0.08, 0x4a3220, T(sx * 7.5, 11.2, 4.72))
        A.cyl(0.72, 0.72, 0.1, 0x5e4733, T(sx * 8.9, 10.35, 5.62) @ R(rx=math.pi / 2), seg=10)
        A.cyl(0.78, 0.78, 0.06, 0x6e7178, T(sx * 8.9, 10.35, 5.58) @ R(rx=math.pi / 2), seg=10)
        A.sphere(0.16, 0x858990, T(sx * 8.9, 10.35, 5.7), seg=6, rings=4)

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
    # Bờ nóc gỗ giữa chóp (y = 23.8 m), vươn ra trước mép mái làm giá gắn sọ bò (vòng 38b)
    A.box(1.4, 0.72, 14.2, DARK_WOOD, T(0, 23.65, 0.8))
    A.box(1.0, 3.4, 0.9, DARK_WOOD, T(0, 22.2, 7.4))
    # (vòng 38b) Vách gỗ chạm sau ngai thay rèm đỏ trơn: ván dọc, dải chạm răng cưa, 4 cột đai sắt
    A.box(18.2, 6.0, 0.3, 0x6b4a30, T(0, 13.45, -4.05))
    for k in range(20):
        A.box(0.06, 6.0, 0.05, 0x4a3220, T(-8.55 + k * 0.9, 13.45, -3.88))
    A.box(18.2, 0.5, 0.2, 0x5a524b, T(0, 16.05, -3.85))
    for k in range(24):
        A.cyl(0.0, 0.26, 0.36, 0x8a7f72, T(-8.6 + k * 0.75, 15.95, -3.72) @ R(rx=math.pi), seg=3)
    for px in (-7.8, -3.6, 3.6, 7.8):
        A.cyl(0.32, 0.36, 6.1, DARK_WOOD, T(px, 13.5, -3.75), seg=7)
        for by in (11.4, 13.5, 15.6):
            A.cyl(0.37, 0.38, 0.2, IRON, T(px, by, -3.75), seg=7)
    # Cờ lớn đầu lâu orc có sừng: treo từ xà sau (y 19.4) xuống, phần đầu lâu nằm CAO hơn đỉnh ngai để nhìn rõ từ sân
    A.box(9.0, 3.2, 0.3, 0x6b4a30, T(0, 18.0, -4.05))
    A.box(3.6, 4.6, 0.1, 0xa3261e, T(0, 17.0, -3.4))
    for sx in (-1, 1):
        A.box(0.14, 4.6, 0.12, DARK_RED, T(sx * 1.74, 17.0, -3.38))
    A.cyl(0.08, 0.08, 4.2, DARK_WOOD, T(0, 19.35, -3.4) @ R(rz=math.pi / 2), seg=6)
    for k, th in enumerate((0.8, 1.2, 0.7, 1.1, 0.9)):
        A.box(0.7, th, 0.1, 0xa3261e if k % 2 else DARK_RED, T(-1.44 + k * 0.72, 14.7 - th * 0.5, -3.4))
    A.sphere(0.7, BONE, T(0, 18.0, -3.3) @ S(1.0, 1.0, 0.25), seg=9, rings=6)
    A.box(0.8, 0.5, 0.12, BONE, T(0, 17.3, -3.3))
    for ex in (-1, 1):
        A.box(0.26, 0.24, 0.1, SKULL_DARK, T(ex * 0.27, 17.6, -3.15))
        A.box(0.1, 0.22, 0.1, BONE, T(ex * 0.22, 16.55, -3.28))
        A.tube([(ex * 0.6, 17.95, -3.3), (ex * 1.15, 18.3, -3.28), (ex * 1.3, 18.85, -3.28)], [0.14, 0.09, 0.02], BONE, rseg=5, smooth=False, caps=True)
    # 2 cụm khiên bát giác + rìu chéo trên vách
    for sx in (-1, 1):
        cx = sx * 5.7
        for d in (-1, 1):
            rot = R(rz=d * 0.75)
            A.cyl(0.05, 0.05, 2.6, DARK_WOOD, T(cx, 13.6, -3.7) @ rot, seg=5)
            A.box(0.6, 0.5, 0.06, 0x8c9198, T(cx, 13.6, -3.68) @ rot @ T(0.25, 1.15, 0))
        A.cyl(0.85, 0.85, 0.12, 0x5e4733, T(cx, 13.6, -3.6) @ R(rx=math.pi / 2), seg=8)
        A.cyl(0.9, 0.9, 0.06, 0x5d6066, T(cx, 13.6, -3.63) @ R(rx=math.pi / 2), seg=8)
        A.sphere(0.2, 0x8c9198, T(cx, 13.6, -3.5), seg=6, rings=4)
    # Kèo gỗ chữ A dưới mái + 4 đèn lồng sắt treo
    for zz in (4.1, -3.9):
        for sx in (-1, 1):
            A.tube([(sx * 9.0, 16.4, zz), (0, 22.2, zz)], 0.22, DARK_WOOD, rseg=6, smooth=False, caps=True)
        A.box(9.0, 0.3, 0.3, DARK_WOOD, T(0, 19.4, zz))
    for lx, lz in ((-4.2, 4.1), (4.2, 4.1), (-2.6, -3.9), (2.6, -3.9)):
        A.cyl(0.03, 0.03, 1.4, DARK_IRON, T(lx, 15.4, lz), seg=4)
        A.box(0.5, 0.08, 0.5, DARK_IRON, T(lx, 14.68, lz))
        A.box(0.5, 0.08, 0.5, DARK_IRON, T(lx, 14.0, lz))
        for ox in (-1, 1):
            for oz in (-1, 1):
                A.box(0.05, 0.7, 0.05, DARK_IRON, T(lx + ox * 0.22, 14.34, lz + oz * 0.22))
        A.box(0.3, 0.5, 0.3, 0xffaa3b, T(lx, 14.34, lz), flag='e0.6')
    # (vòng 38b) Thảm đỏ hoàng gia: từ bục ngai chạy ra mép ban công rồi rủ xuống mặt trước, mép rách răng cưa
    A.box(2.5, 0.05, 3.6, 0xa3261e, T(0, 10.5, 3.7))
    for sx in (-1, 1):
        A.box(0.12, 0.06, 3.6, DARK_RED, T(sx * 1.2, 10.51, 3.7))
    A.box(2.5, 0.3, 0.3, 0xa3261e, T(0, 10.4, 5.55))
    A.box(2.5, 3.0, 0.1, 0xa3261e, T(0, 8.85, 5.72))
    for sx in (-1, 1):
        A.box(0.12, 3.0, 0.12, DARK_RED, T(sx * 1.2, 8.85, 5.74))
    for k, th in enumerate((0.7, 1.0, 0.6, 0.9)):
        A.box(0.6, th, 0.1, 0xa3261e, T(-0.93 + k * 0.62, 7.35 - th * 0.5, 5.72))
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

    # 6. (vòng 38b) Bục 3 bậc + ngai đá xương: lưng cao nhọn có ngà và sọ, tay vịn đầu thú, da lông phủ ghế
    #    (giữ cao độ mặt bậc 10.875 / 11.26 và bệ ghế 11.65 để vua orc ngồi đúng chỗ cũ)
    A.box(6.2, 0.3, 4.6, 0x3b3631, T(0, 10.6, 0.8))
    A.box(4.8, 0.45, 3.8, 0x45403a, T(0, 10.65, 0.8))
    A.box(3.8, 0.42, 2.8, 0x4f4943, T(0, 11.05, 0.6))
    for w, y, d, z in ((6.3, 10.76, 4.7, 0.8), (4.9, 10.89, 3.9, 0.8), (3.9, 11.27, 2.9, 0.6)):
        A.box(w, 0.06, d, 0x6b625a, T(0, y, z))
    # thảm đỏ phủ trên các bậc
    A.box(2.5, 0.05, 1.3, 0xa3261e, T(0, 10.92, 2.55))
    A.box(2.5, 0.05, 0.6, 0xa3261e, T(0, 11.3, 1.85))
    A.box(2.5, 0.45, 0.05, 0xa3261e, T(0, 11.07, 2.02))
    A.box(2.5, 0.4, 0.05, 0xa3261e, T(0, 10.7, 3.2))
    # (vòng 38c) Ngai vua chạm trổ: bệ có mặt trước chạm + đinh tán, gối đỏ, lưng cao bậc nhọn viền xương sườn,
    # 2 trụ xương đầu lâu, đôi sừng xòe sang hai bên (chừa đầu lâu trên cờ phía sau), tay vịn đầu lâu sói bằng xương
    STONE, STONE_D, STONE_L = 0x4a4643, 0x3a3633, 0x625b55
    RED_C, GOLD = 0x8a1f1a, 0xb08a3a
    # bệ ghế
    A.box(2.4, 0.85, 1.6, STONE, T(0, 11.65, 0.4))
    A.box(2.5, 0.14, 1.7, STONE_L, T(0, 12.1, 0.4))
    A.box(1.8, 0.55, 0.06, STONE_D, T(0, 11.62, 1.22))
    for k in range(5):
        A.cyl(0.0, 0.1, 0.22, BONE, T(-0.8 + k * 0.4, 11.36, 1.26) @ R(rx=math.pi), seg=4)
    for k in range(6):
        A.sphere(0.045, GOLD, T(-1.0 + k * 0.4, 11.98, 1.26), seg=5, rings=3)
    # đầu lâu nhỏ giữa mặt trước bệ
    A.sphere(0.2, BONE, T(0, 11.72, 1.27) @ S(1, 0.95, 0.6), seg=7, rings=5)
    for ex in (-1, 1):
        A.box(0.07, 0.07, 0.04, SKULL_DARK, T(ex * 0.07, 11.75, 1.38))
    # gối ngồi đỏ viền vàng
    A.box(1.7, 0.2, 1.25, RED_C, T(0, 12.25, 0.5))
    A.box(1.74, 0.05, 1.29, GOLD, T(0, 12.17, 0.5))
    # lưng ngai: thân + bậc nhọn trên đỉnh (thấp hơn đầu lâu cờ)
    A.box(2.6, 3.4, 0.6, STONE, T(0, 13.85, -0.35))
    A.box(2.8, 0.2, 0.7, STONE_L, T(0, 12.2, -0.35))
    A.box(2.0, 0.6, 0.6, STONE, T(0, 15.85, -0.35))
    A.box(2.1, 0.1, 0.7, STONE_L, T(0, 16.2, -0.35))
    # tấm đệm lưng đỏ chần nút + viền vàng
    # gối tựa lưng dày 0,55 m để lưng vua tựa sát (vòng 38d)
    A.box(1.7, 2.5, 0.55, RED_C, T(0, 13.75, 0.2), bevel=0.08)
    A.box(1.82, 2.62, 0.05, GOLD, T(0, 13.75, -0.06))
    for r in range(3):
        for c in range(3):
            A.sphere(0.06, GOLD, T(-0.5 + c * 0.5, 13.0 + r * 0.75, 0.49), seg=5, rings=3)
    # biểu tượng đầu lâu orc có nanh trên lưng (dưới đỉnh)
    A.sphere(0.3, BONE, T(0, 15.55, -0.02) @ S(1.1, 1, 0.5), seg=8, rings=5)
    A.box(0.4, 0.18, 0.2, BONE, T(0, 15.3, 0.0))
    for ex in (-1, 1):
        A.box(0.1, 0.1, 0.06, SKULL_DARK, T(ex * 0.12, 15.6, 0.13))
        A.cyl(0.0, 0.05, 0.22, BONE, T(ex * 0.14, 15.38, 0.08), seg=4)
    # xương sườn uốn viền hai mép lưng ngai
    for sx in (-1, 1):
        for k in range(4):
            yy = 12.7 + k * 0.85
            A.tube([(sx * 1.25, yy, -0.05), (sx * 1.55, yy + 0.25, 0.05), (sx * 1.6, yy + 0.6, -0.05)], [0.08, 0.07, 0.03], BONE, rseg=5, smooth=False, caps=True)
        # trụ xương hai bên lưng + đầu lâu trên đỉnh
        A.cyl(0.13, 0.16, 4.3, BONE, T(sx * 1.4, 14.25, -0.35), seg=6)
        for by in (12.6, 14.0, 15.4):
            A.cyl(0.18, 0.18, 0.14, IRON, T(sx * 1.4, by, -0.35), seg=6)
        A.sphere(0.24, BONE, T(sx * 1.4, 16.55, -0.3) @ S(1, 0.95, 1.05), seg=7, rings=5)
        for ex in (-1, 1):
            A.box(0.07, 0.07, 0.04, SKULL_DARK, T(sx * 1.4 + ex * 0.08, 16.58, -0.08))
        # đôi sừng lớn xòe ngang ra ngoài rồi vểnh lên (không che đầu lâu cờ ở giữa)
        A.tube([(sx * 1.55, 15.9, -0.35), (sx * 2.3, 16.1, -0.3), (sx * 2.75, 16.7, -0.25), (sx * 2.7, 17.5, -0.2)],
               [0.2, 0.15, 0.09, 0.02], BONE, rseg=6, smooth=True, caps=True)
        # tay vịn chạm + đinh tán
        A.box(0.42, 1.2, 1.5, STONE, T(sx * 1.25, 12.25, 0.4))
        A.box(0.5, 0.12, 1.6, STONE_L, T(sx * 1.25, 12.9, 0.45))
        for k in range(3):
            A.sphere(0.045, GOLD, T(sx * 1.47, 12.25, -0.1 + k * 0.5), seg=5, rings=3)
        # đầu lâu sói bằng xương ở đầu tay vịn: sọ + mõm + 2 tai + nanh + mắt lửa
        hx, hy, hz = sx * 1.25, 13.18, 1.05
        A.sphere(0.27, BONE, T(hx, hy, hz) @ S(1, 0.9, 1.0), seg=8, rings=5)
        A.cyl(0.1, 0.17, 0.42, BONE, T(hx, hy - 0.08, hz + 0.32) @ R(rx=math.pi / 2), seg=6)
        A.box(0.22, 0.06, 0.3, SKULL_DARK, T(hx, hy - 0.2, hz + 0.34))
        for ex in (-1, 1):
            A.cyl(0.0, 0.09, 0.26, BONE, T(hx + ex * 0.15, hy + 0.27, hz - 0.05) @ R(rz=-ex * 0.25), seg=4)
            A.cyl(0.0, 0.03, 0.12, 0xf4ecd8, T(hx + ex * 0.08, hy - 0.24, hz + 0.45) @ R(rx=math.pi), seg=4)
            A.box(0.08, 0.06, 0.04, 0xff8a2a, T(hx + ex * 0.11, hy + 0.04, hz + 0.25), flag='e0.6')
    return arena_palette(A)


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

    # (vòng 38d) Chi tiết sọ: gờ giữa trán, u xương giữa 2 gốc sừng, gờ mày, gò má, vết nứt, răng hàm, vòng sắt xỏ mũi + xích
    CRACK = 0x6e6250
    A.box(0.55, 0.35, 3.6, BONE_DARK, T(0, 4.0, 0.1), bevel=0.12)
    for sx in (-1, 1):
        A.sphere(0.42, BONE, T(sx * 0.9, 4.15, -0.4) @ S(1, 0.7, 1), seg=7, rings=5)
        # gờ mày nhô trên hốc mắt
        A.box(1.35, 0.32, 0.55, BONE_DARK, T(sx * 1.45, 2.78, 1.85) @ R(rz=-sx * 0.18), bevel=0.1)
        # gò má + cung gò má chạy về sau
        A.box(0.5, 0.55, 2.2, BONE, T(sx * 1.55, 1.1, 1.0) @ R(ry=sx * 0.12), bevel=0.15)
        A.sphere(0.32, BONE_DARK, T(sx * 1.25, 0.5, 2.3), seg=6, rings=4)
        # răng hàm dưới mép mõm
        for k in range(4):
            A.box(0.22, 0.28, 0.22, 0xf0e6cc, T(sx * 0.95, 0.0, 1.5 + k * 0.42), bevel=0.04)
        # lỗ thái dương tối hai bên đầu
        A.sphere(0.45, SOCKET, T(sx * 2.85, 2.2, -0.3) @ S(0.35, 1.0, 1.2), seg=7, rings=5)
    # vòng sắt xỏ mũi + 3 mắt xích buông
    A.torus(0.42, 0.08, 0x55555a, T(0, 0.1, 3.85) @ R(rx=0.2), seg=12, rseg=5, smooth=False)
    for k in range(3):
        A.torus(0.16, 0.05, 0x4a4a4a, T(0, -0.45 - k * 0.3, 3.9) @ R(ry=(k % 2) * math.pi / 2), seg=8, rseg=4, smooth=False)
    # sừng: đai gân xương dọc sừng + 2 đai sắt có gai + mũi sừng sẫm
    for sx in (-1, 1):
        pts = [(sx * 2.5, 3.35, 0.0), (sx * 4.4, 3.55, 0.2), (sx * 6.0, 4.35, 0.45), (sx * 6.95, 5.75, 0.65), (sx * 6.6, 7.25, 0.75), (sx * 5.6, 8.25, 0.85)]
        rads = [0.68, 0.58, 0.46, 0.34, 0.20, 0.06]
        for i in range(len(pts) - 1):
            for f in (0.33, 0.66):
                p = [pts[i][c] + (pts[i + 1][c] - pts[i][c]) * f for c in range(3)]
                r = rads[i] + (rads[i + 1] - rads[i]) * f
                d = [pts[i + 1][c] - pts[i][c] for c in range(3)]
                rz = math.atan2(-d[0], d[1])
                A.torus(r * 1.02, r * 0.12, BONE_DARK, T(*p) @ R(rz=rz) @ R(rx=math.pi / 2), seg=10, rseg=4, smooth=False)
        for i, col in ((0, 0x4a4a4e), (1, 0x4a4a4e)):
            p = [(pts[i][c] + pts[i + 1][c]) / 2 for c in range(3)]
            r = (rads[i] + rads[i + 1]) / 2
            A.cyl(r * 1.12, r * 1.12, 0.32, col, T(*p) @ R(rz=math.atan2(-(pts[i + 1][0] - pts[i][0]), pts[i + 1][1] - pts[i][1])), seg=8)
            for k in range(4):
                A.cyl(0.0, 0.1, 0.35, 0x6a6a70, T(*p) @ R(rz=math.atan2(-(pts[i + 1][0] - pts[i][0]), pts[i + 1][1] - pts[i][1])) @ R(ry=k * math.pi / 2 + 0.4) @ T(0, 0, r * 1.12 + 0.12) @ R(rx=math.pi / 2), seg=4)
        A.tube([pts[4], pts[5]], [rads[4] * 1.04, rads[5] * 1.1], 0x8a7a5c, rseg=9, smooth=True, caps=True)

    # (vòng 40) Đắp thêm chi tiết mặt vòm sọ, phía sau/trên, dây buộc da, chiến lợi phẩm sừng, sơn đỏ, viền hốc mắt
    # KHÔNG đổi dáng/kích thước/vị trí các khối có sẵn ở trên.
    AX, AY, AZ = 2.99, 2.132, 2.47
    CY, CZ = 2.2, 0.2
    STAIN_A = 0xb8a888
    STAIN_B = 0x9c8c70
    LEATHER = 0x5c3e26
    PAINT_RED = 0x9a2a20
    PAINT_DARK = 0x6e1a14
    IRON_STUD = 0x3b3c42
    IRON_TIP = 0x62646c
    EMBER = 0xff7a22

    def dome_pos_normal(x, z, sink=0.05):
        """Tính điểm (x, y, z) bám mặt ellipsoid vòm sọ, lún vào sink mét và pháp tuyến hướng ra ngoài."""
        q = 1.0 - (x / AX) ** 2 - ((z - CZ) / AZ) ** 2
        if q < 0.0:
            q = 0.0
        y = CY + AY * math.sqrt(q)
        n = Vector((x / (AX * AX), (y - CY) / (AY * AY), (z - CZ) / (AZ * AZ)))
        if n.length > 1e-6:
            n.normalize()
        else:
            n = Vector((0, 1, 0))
        return Vector((x, y, z)) - n * sink, n

    def dome_mat(x, z, sink=0.05, yaw=0.0):
        p, n = dome_pos_normal(x, z, sink=sink)
        rot = Vector((0, 1, 0)).rotation_difference(n).to_matrix().to_4x4()
        return T(p.x, p.y, p.z) @ rot @ R(ry=yaw)

    # 1. Đường khớp sọ răng cưa nổi (ưu tiên đỉnh & phía sau nơi khán giả nhìn rõ)
    # 1a. Khớp dọc giữa trán -> sau chẩm
    for i in range(9):
        z = -1.65 + i * 0.36
        x = (0.09 if i % 2 == 0 else -0.09)
        A.box(0.11, 0.12, 0.42, CRACK, dome_mat(x, z, sink=0.04, yaw=0.35 if i % 2 == 0 else -0.35))
    # 1b. Hai đường khớp ngang răng cưa vắt qua vòm sau-trên
    for z_base, span_x, n_seg in ((-0.55, 2.2, 7), (-1.25, 1.85, 6)):
        for i in range(n_seg):
            t = (i + 0.5) / n_seg
            x = (t - 0.5) * 2.0 * span_x
            z = z_base + (0.09 if i % 2 == 0 else -0.09)
            A.box(0.42, 0.11, 0.11, CRACK, dome_mat(x, z, sink=0.04, yaw=0.28 if i % 2 == 0 else -0.28))

    # Lỗ nhỏ tối trên mặt vòm sọ
    for (lx, lz, lr) in [(-1.35, -0.95, 0.14), (1.28, -0.82, 0.13), (-0.72, -1.48, 0.12), (0.85, 0.95, 0.11)]:
        p, _ = dome_pos_normal(lx, lz, sink=0.06)
        A.ico(lr, SOCKET, T(p.x, p.y, p.z) @ S(1.0, 0.65, 1.0), sub=0, smooth=False)

    # Mảng xương ố sẫm (0xb8a888 / 0x9c8c70) áp sát vòm
    for (sx_p, sz_p, sw, sd, scol, syaw) in [
        (-1.15, -0.35, 0.95, 0.78, STAIN_A, 0.3),
        (1.05, -0.50, 1.10, 0.72, STAIN_B, -0.25),
        (-0.55, -1.35, 0.85, 0.68, STAIN_B, 0.5),
        (0.95, -1.18, 0.78, 0.64, STAIN_A, -0.4),
        (-1.65, 0.55, 0.72, 0.62, STAIN_A, 0.15),
        (1.55, 0.45, 0.82, 0.65, STAIN_B, -0.2),
    ]:
        A.box(sw, 0.10, sd, scol, dome_mat(sx_p, sz_p, sink=0.04, yaw=syaw))

    # Mép sứt mẻ ở vòm sau hai bên
    for (cx_n, cz_n, cyaw) in [(-1.95, -0.75, 0.6), (1.90, -0.88, -0.55)]:
        A.box(0.55, 0.22, 0.28, CRACK, dome_mat(cx_n, cz_n, sink=0.07, yaw=cyaw))

    # 2. Dây da/thừng buộc sọ vào bờ nóc gỗ phía sau (-Z), màu 0x5c3e26
    for sx in (-1, 1):
        # Dây quấn từ gốc sừng vòng qua gò sau sọ kéo về -Z
        p_mid, _ = dome_pos_normal(sx * 1.45, -1.35, sink=0.02)
        p_top, _ = dome_pos_normal(sx * 1.95, -0.45, sink=0.01)
        A.tube([
            (sx * 2.55, 3.65, -0.45),
            (p_top.x, p_top.y + 0.08, p_top.z),
            (p_mid.x, p_mid.y + 0.06, p_mid.z),
            (sx * 1.10, 1.85, -2.55),
            (sx * 0.95, 1.25, -2.95),
        ], 0.11, LEATHER, rseg=5, smooth=False, caps=True)
    # Vòng dây ngang buộc chéo sau đỉnh sọ kéo thẳng về bờ nóc -Z
    p_c0, _ = dome_pos_normal(-0.85, -1.45, sink=0.01)
    p_c1, _ = dome_pos_normal(0.0, -1.55, sink=0.01)
    p_c2, _ = dome_pos_normal(0.85, -1.45, sink=0.01)
    A.tube([
        (p_c0.x, p_c0.y + 0.05, p_c0.z),
        (p_c1.x, p_c1.y + 0.08, p_c1.z - 0.12),
        (p_c2.x, p_c2.y + 0.05, p_c2.z),
    ], 0.12, LEATHER, rseg=5, smooth=False, caps=True)

    # 3. Đinh/gai sắt đóng trên đỉnh trán và 1 hàng ở gờ chẩm phía sau
    for fx in (-1.2, -0.6, 0.0, 0.6, 1.2):
        fz = 1.05 - abs(fx) * 0.18
        M_sp = dome_mat(fx, fz, sink=0.06)
        A.cyl(0.015, 0.10, 0.42, IRON_TIP, M_sp @ T(0, 0.18, 0), seg=4, smooth=False)
        A.box(0.22, 0.10, 0.22, IRON_STUD, M_sp @ T(0, 0.02, 0))
    for i in range(7):
        ox = -1.65 + i * 0.55
        oz = -1.35 + (abs(ox) * 0.12)
        M_sp = dome_mat(ox, oz, sink=0.06)
        A.cyl(0.015, 0.095, 0.38, IRON_TIP, M_sp @ T(0, 0.17, 0), seg=4, smooth=False)
        A.box(0.20, 0.09, 0.20, IRON_STUD, M_sp @ T(0, 0.02, 0))

    # 4. Vẽ chiến orc: 2 dải sơn đỏ 0x9a2a20 + dấu bàn tay đỏ trên trán
    for sx in (-1, 1):
        for k in range(3):
            px = sx * (0.95 + k * 0.16)
            pz = 0.65 + k * 0.42
            A.box(0.28, 0.08, 0.44, PAINT_RED, dome_mat(px, pz, sink=0.03, yaw=sx * 0.18))
    # Dấu bàn tay đỏ ở trán trên (lòng bàn tay + 4 ngón xoè)
    A.box(0.46, 0.08, 0.44, PAINT_RED, dome_mat(0.0, 1.38, sink=0.03, yaw=0.08))
    for fi, (dfx, dfz, fyaw) in enumerate([(-0.20, 1.04, -0.25), (-0.07, 0.98, -0.08), (0.07, 0.99, 0.08), (0.20, 1.06, 0.26)]):
        A.box(0.09, 0.08, 0.28, PAINT_DARK if fi % 2 else PAINT_RED, dome_mat(dfx, dfz, sink=0.03, yaw=fyaw))

    # 5. Chiến lợi phẩm treo trên 2 sừng: chuỗi răng/nanh, sọ nhỏ, lông vũ, mảnh vải đỏ rách
    for sx in (-1, 1):
        # Dây treo răng võng dưới đoạn sừng x = ±3.8..±5.6
        cord_pts = [
            (sx * 3.8, 3.35, 0.15),
            (sx * 4.5, 2.75, 0.28),
            (sx * 5.2, 2.85, 0.35),
            (sx * 5.85, 3.95, 0.42),
        ]
        A.tube(cord_pts, 0.055, LEATHER, rseg=4, smooth=False, caps=True)
        # 4 răng/nanh dọc chuỗi dây
        for idx, (fx, fy, fz) in enumerate([
            (sx * 4.15, 2.95, 0.22),
            (sx * 4.52, 2.65, 0.28),
            (sx * 4.92, 2.68, 0.32),
            (sx * 5.32, 3.05, 0.36),
        ]):
            A.cyl(0.015, 0.075, 0.38 if idx % 2 else 0.30, 0xf0e6cc,
                  T(fx, fy - 0.14, fz) @ R(rx=math.pi, rz=sx * 0.1), seg=4, smooth=False)
        # 1 sọ nhỏ chiến lợi phẩm treo giữa dây
        sk_x, sk_y, sk_z = sx * 4.65, 2.15, 0.28
        A.cyl(0.03, 0.03, 0.58, LEATHER, T(sk_x, sk_y + 0.48, sk_z), seg=4)
        A.ico(0.28, BONE, T(sk_x, sk_y + 0.06, sk_z) @ S(0.95, 1.05, 0.85), sub=0, smooth=False)
        A.box(0.26, 0.20, 0.24, BONE_DARK, T(sk_x, sk_y - 0.15, sk_z))
        for esx in (-1, 1):
            A.box(0.08, 0.08, 0.08, SOCKET, T(sk_x + esx * 0.09, sk_y + 0.07, sk_z + 0.20))
        # 2 lông vũ buông dưới gốc dây trong
        for fi, off_x in enumerate((0.0, 0.18)):
            A.box(0.11, 0.68, 0.04, 0x3b2f28 if fi == 0 else STAIN_B,
                  T(sx * (3.75 + off_x), 2.75 - fi * 0.12, 0.12) @ R(rz=sx * (0.18 - fi * 0.22)))
        # 2 mảnh vải đỏ rách buông từ sừng
        for ci, (cx_t, cy_t, cz_t, ch) in enumerate([
            (sx * 3.45, 2.65, -0.05, 1.45),
            (sx * 5.65, 3.25, 0.38, 1.15),
        ]):
            A.box(0.38, ch, 0.06, PAINT_RED if ci == 0 else PAINT_DARK,
                  T(cx_t, cy_t, cz_t) @ R(rz=sx * 0.06))
            A.cyl(0.015, 0.19, 0.28, PAINT_DARK,
                  T(cx_t, cy_t - ch * 0.5 - 0.13, cz_t) @ R(rx=math.pi), seg=4, smooth=False)

    # 6. Viền xương nhô quanh 2 hốc mắt + đốm lửa nhỏ tự sáng sâu trong hốc (flag='e0.6')
    for sx in (-1, 1):
        A.torus(0.68, 0.14, BONE_DARK, T(sx * 1.48, 2.05, 1.72) @ S(0.95, 1.15, 0.8),
                seg=10, rseg=4, smooth=False)
        A.ico(0.18, EMBER, T(sx * 1.48, 2.02, 1.98), sub=0, flag='e0.6', smooth=False)

    return arena_palette(A)  # bù sáng mặt dưới sọ (vòng 38b)


def orc_king():
    """Vua orc ngồi trên ngai: thân hình thang vai rộng eo hẹp, giáp vai gai da lông, đuôi tóc đen, rìu lớn."""
    A = Asset('orcKing')
    SKIN = 0x5f7f34
    FUR = 0x5c3e26
    ARMOR = 0x3b2c22
    BONE = 0xe0d4b8
    HAIR = 0x1a1614

    # (vòng 38e) Chân ngồi: đùi ngang trên mặt ghế, cẳng chân buông thẳng xuống trước mép ghế, ủng sắt
    for sx in (-1, 1):
        A.cyl(0.15, 0.17, 0.62, FUR, T(sx * 0.3, 0.5, 0.25) @ R(rx=math.pi / 2), seg=7)
        A.sphere(0.16, ARMOR, T(sx * 0.3, 0.5, 0.58), seg=7, rings=5)
        A.cyl(0.14, 0.12, 1.0, ARMOR, T(sx * 0.3, 0.0, 0.62), seg=7)
        A.box(0.3, 0.2, 0.46, DARK_IRON, T(sx * 0.3, -0.5, 0.7), bevel=0.04)
    # Thân hình thang vai rộng eo hẹp + váy da + áo choàng da lông
    A.cyl(0.49, 0.29, 0.92, ARMOR, T(0, 0.98, 0.0) @ S(1.18, 1.0, 0.72), seg=8)
    A.cyl(0.36, 0.44, 0.38, FUR, T(0, 0.62, 0.0) @ S(1.1, 1.0, 0.8), seg=8)
    A.box(1.16, 0.26, 0.62, FUR, T(0, 1.38, -0.05), bevel=0.08)
    A.box(1.06, 0.98, 0.15, FUR, T(0, 0.92, -0.32))
    # Giáp vai có gai + tay bo tròn đặt trên tay vịn
    for sx in (-1, 1):
        A.sphere(0.28, DARK_IRON, T(sx * 0.58, 1.34, 0.0) @ S(1.05, 0.82, 0.95), seg=8, rings=6)
        A.cyl(0.015, 0.055, 0.24, IRON, T(sx * 0.72, 1.52, 0.0) @ R(rz=-sx * 0.65), seg=4)
        # tay buông xuống, hai nắm tay đặt trên đầu gối
        A.tube([(sx * 0.6, 1.3, 0.0), (sx * 0.64, 0.92, 0.26)], [0.12, 0.11], SKIN, rseg=7, smooth=False, caps=True)
        A.tube([(sx * 0.64, 0.92, 0.26), (sx * 0.4, 0.7, 0.56)], [0.11, 0.09], SKIN, rseg=7, smooth=False, caps=True)
        A.sphere(0.11, SKIN, T(sx * 0.38, 0.69, 0.6), seg=7, rings=5)
        A.cyl(0.12, 0.12, 0.18, IRON, T(sx * 0.62, 0.9, 0.24) @ R(rx=0.7), seg=7)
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
    A.cyl(0.045, 0.05, 2.6, WOOD, T(1.6, 0.6, 0.45) @ R(rz=-0.08), seg=6)
    A.box(0.55, 0.48, 0.08, IRON, T(1.74, 1.7, 0.45) @ R(rz=-0.08))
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
    """Nhịp tường ngoài hai tầng, ghép sát nhau tại hai mép chân đế."""
    A = Asset('orcArcadeBay')
    BASALT = 0x3b3532
    BASALT_DARK = 0x2d2825
    BASALT_LIGHT = 0x4b433f
    CARVED = 0x5a524b

    def relief(outline, back, front, color):
        # Tiết diện của ống hướng ra mặt tiền có trục ngang quay về -X.
        A.tube([(0, 0, back), (0, 0, front)], 1, color,
               profile=[(-x, y) for x, y in outline], smooth=False)

    # Giữ mặt trên và mép sau của bậc, gọt mặt đáy và mũi bậc vừa khung.
    A.box(5.4, 0.645, 2.275, BASALT_DARK, T(0, 0.3225, 0.2125))
    A.box(5.2, 0.55, 2.05, BASALT_LIGHT, T(0, 0.85, 0.15))
    for side in (-1, 1):
        x = side * 1.9
        A.box(1.4, 14.5, 1.65, BASALT, T(x, 8.35, -0.15))
        # Dải vữa trên mặt trụ, lọt dưới cột gỗ và gờ chỉ.
        for row in range(1, 16):
            y = 1.1 + row * 0.9
            A.surface(lambda u, v: (x + (u - 0.5) * 1.4, y + v * 0.03, 0.682),
                      1, 1, BASALT_DARK, smooth=False)
    A.box(2.7, 14.3, 0.8, 0x14100e, T(0, 8.2, -0.72))
    A.box(2.6, 3.1, 1.65, BASALT, T(0, 5.85, -0.15))
    A.box(5.3, 0.48, 2.05, BASALT_LIGHT, T(0, 4.55, 0.05))
    A.box(2.6, 5.0, 1.65, BASALT, T(0, 13.1, -0.15))
    A.box(5.3, 0.52, 2.05, BASALT_LIGHT, T(0, 10.85, 0.05))
    A.box(5.3, 0.60, 2.15, BASALT_DARK, T(0, 15.35, 0.08))

    for spring in (3.05, 9.35):
        # Má đá lấp hai góc trên hốc, làm nền tối cho khe giữa các viên nêm.
        def spandrel(u, v):
            angle = math.pi * (1 - u)
            rise = 1.2 * math.sin(angle)
            return (1.24 * math.cos(angle), spring + rise + v * (1.52 - rise), 0.61)
        A.surface(spandrel, 9, 1, BASALT_DARK, smooth=False)
        for i in range(9):
            key = i == 4
            left = math.pi * i / 9 + 0.012
            right = math.pi * (i + 1) / 9 - 0.012
            outer = 1.54 if key else 1.45
            inner = 0.94 if key else 1.04
            points = [(r * math.cos(a), spring + 0.97 * r * math.sin(a))
                      for r, a in ((inner, left), (outer, left), (outer, right), (inner, right))]
            color = BASALT_LIGHT if i % 2 else CARVED
            relief(points, 0.52, 1.15 if key else 0.90, color)

        # Trán bè, hốc mắt xếch và hai nanh ngà trên đá khóa vòm.
        y = spring + 1.18
        relief([(-0.26, y + 0.15), (-0.18, y + 0.25), (0.18, y + 0.25),
                (0.26, y + 0.15), (0.22, y - 0.06), (0.12, y - 0.18),
                (-0.12, y - 0.18), (-0.22, y - 0.06)], 1.13, 1.23, BASALT_LIGHT)
        for side in (-1, 1):
            relief([(side * 0.04, y), (side * 0.20, y + 0.08), (side * 0.15, y - 0.05)],
                   1.225, 1.24, SKULL_DARK)
            A.cyl(0.008, 0.055, 0.16, IVORY, T(side * 0.15, y - 0.1, 1.25)
                  @ R(rz=-side * 0.20), seg=4)

    # Hai cánh cửa đóng trong hốc dưới, đầu mỗi ván được cắt theo cung vòm.
    for i in range(8):
        left = -1.2 + i * 0.3 + 0.014
        right = left + 0.272
        def plank_top(x):
            return 3.05 + 1.20 * math.sqrt(1 - (x / 1.24) ** 2)
        relief([(left, 1.09), (right, 1.09), (right, plank_top(right)),
                (left, plank_top(left))], 0.05, 0.42, WOOD if i % 3 else DARK_WOOD)  # nhô ra trước mặt tường vòng (z≈0) để không bị che
    for side in (-1, 1):
        for y in (1.56, 2.78):
            A.box(1.11, 0.12, 0.10, IRON, T(side * 0.6, y, 0.46))

    # Thu bề ngang cột theo X, giữ nguyên tim cột, độ sâu và mọi cao độ đai.
    for side in (-1, 1):
        x = side * 2.45
        A.cyl(0.42, 0.48, 15.6, DARK_WOOD, T(x, 7.8, 0.62) @ S(0.51, 1, 1), seg=7)
        for y in (2.2, 5.6, 9.0, 12.4, 14.8):
            A.cyl(0.46, 0.47, 0.22, IRON, T(x, y, 0.62) @ S(0.52, 1, 1), seg=7)
            A.ico(0.085, BASALT_LIGHT, T(x, y, 1.06) @ S(1, 1, 0.72))
    for y in (6.4, 12.2):
        A.box(5.2, 0.34, 0.42, DARK_WOOD, T(0, y, 0.72))

    # Diềm răng sói chạy hết nhịp, hai đầu cách mép nửa mạch.
    for y, front in ((6.55, 1.02), (15.60, 1.30)):
        for i in range(9):
            x = (i - 4) * 0.58
            relief([(x - 0.27, y), (x + 0.27, y), (x, y - 0.41)],
                   front - 0.18, front, CARVED if i % 2 == 0 else BASALT_LIGHT)
    for i in range(5):
        x = i - 2
        # Con sơn loe về phía gờ mái, thẳng tim cọc phía trên.
        A.surface(lambda u, v: (x + (u - 0.5) * (0.23 + 0.17 * v),
                                14.57 + 0.53 * v, 0.69 + 0.43 * v),
                  1, 1, BASALT_LIGHT, thick=0.15, smooth=False)
        A.cyl(0.14, 0.17, 1.35, WOOD, T(x, 16.25, 0.72), seg=5)
        A.cyl(0.015, 0.15, 0.55, 0x735237, T(x, 17.20, 0.72), seg=5)
    return arena_palette(A)


def orc_awning():
    """Mái vải đỏ rách võng sâu (vòng 39): nâng mặt vải để điểm thấp nhất kể cả diềm rách ≥ 3.2 m
    trên gốc asset (tránh chìm vào đầu khán giả bậc 11–12), nhịp 9.0 m, võng 1.95 m,
    4 cọc gỗ cao hơn mặt vải 1.0 m có cờ đuôi nheo, dây chằng + cọc neo nhỏ, viền vải sẫm, miếng vá."""
    A = Asset('orcAwning')
    CRIMSON = 0x8a2a22
    FADED = 0xa84a3c
    PATCH_TAN = 0x7d3d2e
    TRIM_DARK = 0x561611
    LIFT = 4.10  # nâng toàn bộ vải để đáy diềm rách giữa nhịp đạt ≈ 3.35 m (≥ 3.2 m)

    back_y = 3.58 + LIFT   # 7.68 m
    front_y = 2.58 + LIFT  # 6.68 m
    pole_back_h = back_y + 1.0   # 8.68 m (chạm y = 0, cao hơn vải đúng 1.0 m)
    pole_front_h = front_y + 1.0  # 7.68 m

    # 4 cọc gỗ chống ở 2 đầu + cờ đuôi nheo + dây chằng xuống cọc neo nhỏ trên mặt đất
    for sx in (-1, 1):
        A.cyl(0.14, 0.17, pole_back_h, DARK_WOOD, T(sx * 4.5, pole_back_h * 0.5, -1.7), seg=6)
        A.cyl(0.12, 0.15, pole_front_h, DARK_WOOD, T(sx * 4.5, pole_front_h * 0.5, 1.8), seg=6)
        # Cờ đuôi nheo nhỏ đầu cọc
        A.box(0.65, 0.34, 0.05, CRIMSON, T(sx * 4.5 + sx * 0.34, pole_back_h - 0.25, -1.7))
        A.box(0.58, 0.30, 0.05, FADED, T(sx * 4.5 + sx * 0.30, pole_front_h - 0.25, 1.8))
        # Dây chằng từ đỉnh cọc xuống cọc neo nhỏ cắm đất (y = 0)
        for pz, top_h, az in ((-1.7, pole_back_h - 0.15, -2.5), (1.8, pole_front_h - 0.15, 2.4)):
            ax = sx * 5.65
            A.tube([(sx * 4.5, top_h, pz), (ax, 0.28, az)], 0.035, 0x3b2c22, rseg=4, smooth=False)
            A.cyl(0.05, 0.07, 0.48, WOOD, T(ax, 0.24, az) @ R(rx=0.18 if az > 0 else -0.18), seg=4)
        # Xà dọc đỡ mép vải
        A.tube([(sx * 4.5, back_y - 0.03, -1.75), (sx * 4.5, front_y - 0.03, 1.85)], 0.09, WOOD, rseg=5, smooth=False)

    # Tấm vải võng sâu 1.95 m trên nhịp 9.0 m (21.7% nhịp)
    def awning_fn(u, v):
        x = (u - 0.5) * 10.2
        z = (v - 0.5) * 4.2
        slope_y = back_y * (1.0 - v) + front_y * v
        sag = -1.95 * math.sin(u * math.pi) - 0.25 * math.sin(v * math.pi)
        return (x, slope_y + sag, z)
    A.surface(awning_fn, 14, 7, CRIMSON, thick=0.12, smooth=False)

    # Viền vải sẫm dọc mép trước và mép sau theo đường võng (vòng 39)
    for v_edge, z_edge in ((0.0, -2.10), (1.0, 2.10)):
        trim_pts = [
            ((k / 10 - 0.5) * 10.2,
             (back_y * (1.0 - v_edge) + front_y * v_edge) - 1.95 * math.sin((k / 10) * math.pi),
             z_edge)
            for k in range(11)
        ]
        A.tube(trim_pts, 0.075, TRIM_DARK, rseg=4, smooth=False, caps=True)

    # 2 miếng vá vải màu khác (bạc màu & nâu đỏ) theo đúng độ cao sau khi nâng
    for (ux, uz, pw, pd, pcol) in [(-0.22, -0.15, 1.5, 1.1, FADED), (0.18, 0.12, 1.25, 0.95, PATCH_TAN)]:
        px = ux * 9.8
        pz = uz * 3.8
        py = (back_y * (0.5 - uz) + front_y * (0.5 + uz)) - 1.95 * math.sin((ux + 0.5) * math.pi) - 0.18
        A.box(pw, 0.15, pd, pcol, T(px, py + 0.04, pz))

    # Mép rách răng cưa phía trước (z = +2.08) rủ xuống 0.60–1.08 m (đáy vẫn ≥ 3.3 m trên y = 0)
    for k in range(9):
        if k == 3:
            continue  # tạo khe rách tự nhiên
        u = (k + 0.5) / 9
        tx = (u - 0.5) * 9.8
        ty = front_y - 1.95 * math.sin(u * math.pi)
        drop = 0.60 + (k % 3) * 0.24
        A.box(0.82, drop, 0.08, CRIMSON if k % 2 == 0 else FADED, T(tx, ty - drop * 0.5, 2.08))
        A.cyl(0.01, 0.40, 0.36, DARK_RED, T(tx, ty - drop - 0.17, 2.08) @ R(rx=math.pi), seg=4)
    return A


def orc_main_gate():
    """Cổng nam bằng đá bazan, với vòm gỗ bọc đá và hai tượng cầm giáo."""
    A = Asset('orcMainGate')
    BASALT = 0x3b3532
    BASALT_DARK = 0x2d2825
    BASALT_LIGHT = 0x4b433f
    CARVED = 0x5a524b
    BONE = 0xe0d4b8
    CRIMSON = 0x8a2a22

    def slab(outline, back, front, color):
        # Đùn đa giác theo chiều sâu, dùng cho đá nêm và các mảng chạm phẳng.
        A.tube([(0, 0, back), (0, 0, front)], 1, color,
               profile=[(-x, y) for x, y in outline], smooth=False)

    def inlay(points, z, color):
        # Chỉ tạc mặt nhìn thấy của hốc tối trên bia, tiết kiệm các mặt bị đá che.
        face = A.bm.faces.new([A.bm.verts.new((x, y, z)) for x, y in points])
        face.normal_update()
        if face.normal.z < 0:
            face.normal_flip()
        face.material_index = A.mi(color)

    def skull(x, y, z, scale, color):
        # Xương hàm hẹp, thái dương vát và sống mũi tách hai hốc mắt.
        def outline(points):
            return [(x + dx * scale, y + dy * scale) for dx, dy in points]
        brow = [
            (-0.49, 0.26), (-0.32, 0.51), (0.32, 0.51), (0.49, 0.26),
            (0.43, -0.12), (0.26, -0.20), (0.21, -0.45), (-0.21, -0.45),
            (-0.26, -0.20), (-0.43, -0.12)]
        slab(outline(brow), z - 0.09 * scale, z + 0.12 * scale, color)
        surface_z = z + 0.124 * scale
        for side in (-1, 1):
            inlay(outline([(side * 0.06, 0.06), (side * 0.37, 0.18),
                           (side * 0.30, -0.07), (side * 0.13, -0.09)]), surface_z, SKULL_DARK)
            A.cyl(0, 0.085 * scale, 0.32 * scale, IVORY,
                  T(x + side * 0.27 * scale, y - 0.21 * scale, z + 0.13 * scale)
                  @ R(rz=-side * 0.22), seg=4, smooth=False)
        inlay(outline([(0, -0.08), (0.08, -0.22), (-0.08, -0.22)]), surface_z, SKULL_DARK)

    # Ba bậc giữ dấu chân cũ; hai vai giữ nguyên cao độ, lòng giữa nối lên sàn hầm.
    A.box(10.8, 0.32, 2.4, BASALT_DARK, T(0, 0.16, 3.3))
    for width, depth, z, top, middle, color in (
            (9.6, 1.8, 2.5, 0.60, 0.41, BASALT),
            (8.6, 1.2, 1.8, 0.845, 0.50, BASALT_LIGHT)):
        half_lane = 2.40
        shoulder = width * 0.5 - half_lane
        A.box(2 * half_lane, middle, depth, color, T(0, middle / 2, z))
        for side in (-1, 1):
            A.box(shoulder, top, depth, color,
                  T(side * (half_lane + shoulder / 2), top / 2, z))

    # Bệ giật hai cấp, đai xuyên thân trụ, mũ cột vươn trên cặp con sơn.
    for sx in (-1, 1):
        x = sx * 4.4
        A.box(2.2, 9.2, 4.2, BASALT, T(x, 4.6, 0), bevel=0.14)
        A.box(2.95, 0.56, 4.92, BASALT_DARK, T(x, 0.28, 0), bevel=0.08)
        A.box(2.64, 0.45, 4.62, BASALT_LIGHT, T(x, 0.76, 0), bevel=0.07)
        A.box(2.4, 15.6, 3.6, BASALT, T(sx * 6.4, 7.8, -1.6))
        A.cyl(0.36, 0.40, 15.8, DARK_WOOD, T(sx * 7.2, 7.9, 0.2), seg=6)
        for i in range(8):
            A.box(2.21, 0.045, 4.21, BASALT_DARK, T(x, 1.22 + i * 0.92, 0))
        for y in (2.4, 5.2, 8.0):
            A.box(2.38, 0.26, 4.38, IRON, T(x, y, 0))
        A.box(2.95, 0.38, 4.85, BASALT_LIGHT, T(x, 8.91, 0), bevel=0.07)
        for offset in (-0.80, 0.80):
            A.box(0.40, 0.76, 0.53, CARVED, T(x + offset, 8.48, 2.19) @ R(rx=0.38))
        # Bia vật tổ viền đỏ, dưới mỗi sọ là vết đục hình mũi giáo.
        A.box(1.54, 5.44, 0.22, DARK_RED, T(x, 4.87, 2.20), bevel=0.08)
        slab([(x-0.62, 7.42), (x+0.62, 7.42), (x+0.62, 2.72),
              (x, 2.27), (x-0.62, 2.72)], 2.28, 2.39, BASALT_DARK)
        for y in (3.43, 4.99, 6.55):
            skull(x, y, 2.43, 1.05, CARVED)
            slab([(x-0.36, y-0.50), (x, y-0.65), (x+0.36, y-0.50),
                  (x, y-0.86)], 2.37, 2.43, BASALT_LIGHT)
        A.cyl(0.52, 0.34, 0.65, DARK_IRON, T(x, 9.52, 1.4), seg=8)
        flame(A, x, 9.8, 1.4, 1.0)

    # 3. Lòng hầm đá có sàn, tường hai bên (sâu 5.6 m) + 2 đuốc tường hầm + cửa song sắt kéo lên một nửa
    A.box(6.6, 0.5, 6.2, BASALT_LIGHT, T(0, 0.25, -1.8))
    A.box(7.2, 0.8, 6.4, BASALT_DARK, T(0, 7.8, -1.8))
    for sx in (-1, 1):
        A.box(0.8, 7.6, 6.0, BASALT_DARK, T(sx * 3.1, 3.8, -1.8))
        # Đuốc gắn tường bên trong hầm
        A.box(0.18, 0.45, 0.18, DARK_WOOD, T(sx * 2.55, 3.6, -0.4))
        flame(A, sx * 2.55, 3.85, -0.4, 0.5)
    # Cửa song sắt KÉO HẲN LÊN (vòng 36: cổng là lối vào thật, đáy song sắt ở y = 5.6 m, orc 2.7 m đi lọt)
    A.box(6.4, 0.36, 0.36, DARK_IRON, T(0, 5.75, 0.65))
    for k in range(11):
        bx = -2.75 + k * 0.55
        A.cyl(0.085, 0.085, 1.8, DARK_IRON, T(bx, 6.65, 0.65), seg=6)
        A.cyl(0.015, 0.10, 0.28, IRON, T(bx, 5.64, 0.65) @ R(rx=math.pi), seg=4)
    A.box(6.2, 0.16, 0.20, IRON, T(0, 6.9, 0.65))

    # Vòm gỗ tán đinh; mười ba viên nêm xòe theo cung elip phía ngoài.
    arch_pts = []
    for i in range(13):
        a = math.pi * i / 12
        x, y = 3.4 * math.cos(a), 6.2 + 2.1 * math.sin(a)
        arch_pts.append((x, y, 1.9))
        A.ico(0.14, IRON, T(x, y, 2.33) @ S(1, 1, 0.70))
        a0, a1 = math.pi * i / 13 + 0.009, math.pi * (i + 1) / 13 - 0.009
        key = i == 6
        outer_y = 3.25 if key else 3.00
        slab([(rx * math.cos(t), 6.2 + ry * math.sin(t))
              for rx, ry, t in ((3.52, 2.33, a0), (4.06, outer_y, a0),
                                (4.06, outer_y, a1), (3.52, 2.33, a1))],
             1.57, 2.58 if key else 2.26, CARVED if i % 2 == 0 else BASALT_LIGHT)
    A.tube(arch_pts, 0.46, DARK_WOOD, rseg=7, smooth=False)
    A.box(11.6, 0.9, 4.6, DARK_WOOD, T(0, 9.2, 0))

    # Sọ bò ôm đá khóa: xương trán bè, mõm dài chúc xuống, sừng cong ngược.
    slab([(-0.94, 9.17), (-0.66, 9.45), (0.66, 9.45), (0.94, 9.17),
          (0.80, 8.62), (0.40, 8.38), (0.24, 7.71), (-0.24, 7.71),
          (-0.40, 8.38), (-0.80, 8.62)], 2.46, 2.88, BONE)
    A.ico(1, IVORY, T(0, 8.97, 2.83) @ S(0.76, 0.47, 0.36))
    A.ico(1, BONE, T(0, 8.28, 2.99) @ S(0.40, 0.79, 0.39))
    for side in (-1, 1):
        slab([(side * 0.37, 8.82), (side * 0.81, 9.00), (side * 0.70, 8.63),
              (side * 0.48, 8.52)], 2.87, 3.00, SKULL_DARK)
        A.ico(0.16, SKULL_DARK, T(side * 0.14, 7.98, 3.23) @ S(0.55, 1.2, 0.52))
        A.tube([(side * 0.65, 9.14, 2.73), (side * 1.24, 9.03, 2.96),
                (side * 1.83, 9.28, 3.16), (side * 2.13, 9.76, 3.32),
                (side * 2.00, 10.18, 3.39)], [0.28, 0.25, 0.18, 0.10, 0.015],
               IVORY, rseg=7, smooth=False)

    # Năm hốc mù chung sáu cột nhỏ; nền từng hốc khép theo đúng cung đá.
    A.box(10.6, 6.1, 2.4, BASALT, T(0, 12.45, -0.6))
    A.box(11.2, 0.5, 2.8, BASALT_LIGHT, T(0, 9.75, -0.4))
    A.box(10.7, 0.25, 2.72, BASALT_LIGHT, T(0, 11.18, -0.34))
    for i in range(5):
        x = (i - 2) * 2.04
        angles = [math.pi * j / 7 for j in range(8)]
        slab([(x-0.91, 11.28), (x+0.91, 11.28)] +
             [(x + 0.91 * math.cos(t), 13.50 + 1.02 * math.sin(t)) for t in angles],
             0.58, 0.65, TUNNEL_DARK)
        for j in range(7):
            a0, a1 = angles[j] + 0.012, angles[j+1] - 0.012
            slab([(x + rx * math.cos(t), 13.50 + ry * math.sin(t))
                  for rx, ry, t in ((0.84, 0.94, a0), (1.01, 1.21, a0),
                                    (1.01, 1.21, a1), (0.84, 0.94, a1))],
                 0.61, 0.99 if j == 3 else 0.92, CARVED if j % 2 else BASALT_LIGHT)
    for i in range(6):
        x = (i - 2.5) * 2.04
        A.cyl(0.13, 0.19, 2.08, BASALT_LIGHT, T(x, 12.37, 0.78), seg=6, smooth=False)
        for y in (11.38, 13.45):
            A.box(0.43, 0.22, 0.50, CARVED, T(x, y, 0.74))

    # Diềm sọ dưới lỗ châu mai, đỉnh đá có khoảng trống thật giữa các răng.
    A.box(11.24, 0.72, 2.83, BASALT_DARK, T(0, 15.18, -0.40))
    for i in range(-5, 6):
        skull(i * 0.98, 15.16, 1.04, 0.60, CARVED)
    for i in range(-5, 6):
        x = i * 1.4
        A.box(0.88, 0.94, 1.62, BASALT_LIGHT, T(x, 15.97, -0.55), bevel=0.085)
    for i in range(-3, 4):
        x = i * 1.5
        A.cyl(0.15, 0.17, 1.3, WOOD, T(x, 16.55, -0.4), seg=5)
        A.cyl(0.015, 0.15, 0.50, WOOD, T(x, 17.45, -0.4), seg=5)
    # Cờ lớn có nếp vải, vạt rách liên tục và huy hiệu xương màu ngà.
    fringe = (0.55, 0.95, 0.38, 1.16, 0.44, 0.82, 0.46)
    def standard(u, v):
        i = round(u * 6)
        bottom = 10.65 - fringe[i]
        return ((u - 0.5) * 2.22, bottom + v * (15.0 - bottom),
                1.13 + 0.08 * math.cos(u * 4 * math.pi) + 0.08 * (1 - v))
    A.surface(standard, 6, 3, CRIMSON, thick=0.06, smooth=False)
    A.tube([(-1.27, 15.00, 1.15), (1.27, 15.00, 1.15)], 0.075, IRON, rseg=6)
    skull(0, 13.47, 1.25, 1.10, BONE)
    slab([(-0.48, 12.77), (0, 12.46), (0.48, 12.77), (0, 12.08)],
         1.18, 1.28, BONE)

    # 5. (vòng 37) Bỏ mái vải đỏ che ngang cổng: theo ảnh mẫu, để lộ diềm đầu lâu và hàng vòm mù.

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

    for side in (-1, 1):
        # Khiên tròn ốp cánh tường, có vành sắt, chỏm lồi và dấu nanh sơn đỏ.
        shield_x = side * 6.56
        shield_y = 8.42
        pose = T(shield_x, shield_y, 0.36) @ R(rx=math.pi / 2)
        A.cyl(0.95, 0.91, 0.34, IRON, pose, seg=14, smooth=False)
        A.cyl(0.81, 0.81, 0.10, DARK_WOOD, T(shield_x, shield_y, 0.54)
              @ R(rx=math.pi / 2), seg=14, smooth=False)
        for sign in (-1, 1):
            inlay([(shield_x + sign * dx, shield_y + dy) for dx, dy in
                   ((0.22, 0.62), (0.52, 0.46), (0.39, -0.18), (0.13, -0.57))],
                  0.595, RED)
        A.ico(0.34, IRON, T(shield_x, shield_y, 0.59) @ S(1, 1, 0.65))
        # Xích võng giữa đầu chốt trên mũ trụ và chốt trên vành khiên.
        start = Vector((side * 5.37, 8.85, 2.46))
        end = Vector((shield_x, 9.19, 0.53))
        def chain_point(t):
            return start.lerp(end, t) + Vector((0, -2.6 * t * (1 - t), 0))
        for anchor in (start, end):
            A.ico(0.16, IRON, T(*anchor))
        for i in range(9):
            left, right = chain_point(i / 9), chain_point((i + 1) / 9)
            along = (right - left).normalized()
            across = along.cross(Vector((0, 1, 0))).normalized()
            if i % 2:
                across = along.cross(across)
            center = (left + right) / 2
            ring = [center + along * (0.09 + (right - left).length / 2) * math.cos(j * TAU / 8)
                    + across * 0.11 * math.sin(j * TAU / 8) for j in range(8)]
            A.tube(ring, 0.038, IRON, rseg=3, closed=True, smooth=False)

        # Tượng gác tạc bằng bazan, chân đứng so le trên bệ cao 1,20 m.
        base_x = side * 8.70
        def statue_pose(x, y, z):
            return T(base_x + side * x, 1.20 + y, 2.02 + z)
        A.box(3.80, 0.88, 2.80, BASALT_DARK, T(base_x, 0.44, 2.02))
        A.box(3.58, 0.32, 2.61, BASALT_LIGHT, T(base_x, 1.04, 2.02))
        for leg in (-1, 1):
            stride = leg * 0.17
            A.box(0.64, 0.35, 1.02, BASALT_LIGHT, statue_pose(leg * 0.52, 0.18, stride + 0.15))
            A.cyl(0.30, 0.25, 1.84, BASALT, statue_pose(leg * 0.52, 1.12, stride), seg=6, smooth=False)
            A.ico(0.49, CARVED, statue_pose(leg * 0.52, 1.52, stride + 0.17) @ S(0.83, 1, 0.67))
        A.cyl(0.71, 0.95, 1.12, BASALT_DARK, statue_pose(0, 2.28, 0) @ S(1, 1, 0.78),
              seg=8, smooth=False)
        A.cyl(1.13, 0.68, 1.94, BASALT_LIGHT, statue_pose(0, 3.76, 0) @ S(1, 1, 0.70),
              seg=8, smooth=False)
        A.cyl(0.77, 0.79, 0.23, CARVED, statue_pose(0, 2.87, 0) @ S(1, 1, 0.77), seg=8)
        A.ico(0.68, CARVED, statue_pose(0, 4.89, 0) @ S(1, 0.82, 0.84))
        for arm in (-1, 1):
            A.ico(0.65, BASALT_DARK, statue_pose(arm * 1.00, 4.62, 0) @ S(1.06, 0.76, 0.97))
            hand_x = arm * (1.45 if arm == 1 else 0.73)
            hand_y = 3.73 if arm == 1 else 3.12
            A.tube([(arm * 1.07, 4.47, 0.01), (arm * 1.29, 3.61, 0.06),
                    (hand_x, hand_y, 0.66)], [0.32, 0.28, 0.23], BASALT_LIGHT,
                   statue_pose(0, 0, 0) @ S(side, 1, 1), rseg=6, smooth=False)
            A.ico(0.32, CARVED, statue_pose(hand_x, hand_y, 0.65))
        # Hàm bạnh, gờ mày thấp, tai nhọn vểnh ra ngoài.
        A.ico(0.76, BASALT_LIGHT, statue_pose(0, 5.76, 0.07) @ S(1, 1.03, 0.83))
        A.ico(0.56, CARVED, statue_pose(0, 5.40, 0.35) @ S(1.08, 0.75, 0.91))
        A.ico(0.24, BASALT_LIGHT, statue_pose(0, 5.79, 0.64))
        for sign in (-1, 1):
            A.ico(0.27, SKULL_DARK, statue_pose(sign * 0.26, 5.89, 0.55) @ S(1, 0.39, 0.49))
            A.ico(0.35, CARVED, statue_pose(sign * 0.30, 6.04, 0.52)
                  @ R(rz=side * sign * 0.21) @ S(1, 0.44, 0.56))
            A.cyl(0, 0.13, 0.43, CARVED, statue_pose(sign * 0.36, 5.55, 0.73)
                  @ R(rz=-side * sign * 0.20), seg=5, smooth=False)
            A.cyl(0, 0.24, 0.66, BASALT_LIGHT, statue_pose(sign * 0.71, 5.99, 0.01)
                  @ R(rz=-side * sign * 0.91), seg=5, smooth=False)
        # Mũi giáo hình lá, tay ngoài khép quanh cán giáo chạm xuống bệ.
        A.cyl(0.085, 0.105, 5.95, BASALT_DARK, statue_pose(1.45, 2.975, 0.69), seg=6)
        A.lathe([(0.09, 0), (0.28, 0.37), (0.015, 1.24)], CARVED,
                statue_pose(1.45, 5.84, 0.69) @ S(1, 1, 0.60), seg=4, smooth=False)
    return arena_palette(A)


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
    'orcPitDecor': lambda: arena_palette(orc_pit_decor()),  # vòng 38: đồ trang trí lòng sân (tools/blender/orc_pit.py)
}
