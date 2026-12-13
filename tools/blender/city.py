# Nhà phố cho các thành thị: nhà dân, nhà buôn hai tầng, nhà dài, giếng.
# Kích thước khớp mẫu đơn giản trong models.js (house, shop, longhouse, well) để thay thế khi nhìn gần.
# Mái ngói trắng nhận màu theo instance (cờ t) như phong cách từng nước.
from lib import *

PL = [0xe6d8bd, 0xddd0b4, 0xece2cc]
WOOD = 0x5a3c26; WOOD_D = 0x3a2618; STONE = 0x9a9286
ROOFT = 0xf2f2f2


def win(A, x, y, z, w, h, rot=0.0, shutter=True):
    M = T(x, y, z) @ R(ry=rot)
    A.box(w, h, 0.02, 0x4a3020, M, flag='g1')
    A.box(w + 0.05, 0.035, 0.05, WOOD_D, M @ T(0, -h / 2, 0.015))
    A.box(w + 0.05, 0.03, 0.04, WOOD_D, M @ T(0, h / 2, 0.012))
    for k in range(2):
        A.box(0.014, h, 0.03, WOOD_D, M @ T(-w / 2 + w * (k + 1) / 3, 0, 0.018))
    if shutter:
        for s in (-1, 1):
            A.box(w * 0.42, h * 1.02, 0.018, WOOD, M @ T(s * (w * 0.74), 0, 0.02))


def door(A, x, z, h=0.34, w=0.2, rot=0.0, y0=0.08):
    M = T(x, y0, z) @ R(ry=rot)
    A.box(w, h, 0.02, 0x3a2416, M @ T(0, h / 2, 0))
    A.box(w + 0.06, 0.04, 0.05, WOOD_D, M @ T(0, h + 0.02, 0.01))
    for s in (-1, 1):
        A.box(0.03, h, 0.045, WOOD_D, M @ T(s * (w / 2 + 0.015), h / 2, 0.01))
    A.box(w + 0.1, 0.04, 0.12, STONE, M @ T(0, -0.02, 0.07))


def frame(A, w, d, y0, h):
    # cột gỗ góc và giữa, xà dưới, xà trên
    for sx in (-1, 1):
        for sz in (-1, 1):
            A.box(0.05, h, 0.05, WOOD, T(sx * (w / 2 - 0.01), y0 + h / 2, sz * (d / 2 - 0.01)))
    for sz in (-1, 1):
        A.box(w + 0.02, 0.045, 0.05, WOOD, T(0, y0 + h - 0.02, sz * (d / 2 - 0.005)))
        A.box(w + 0.02, 0.035, 0.04, WOOD_D, T(0, y0 + 0.02, sz * (d / 2 - 0.0)))
    for sx in (-1, 1):
        A.box(0.05, 0.045, d + 0.02, WOOD, T(sx * (w / 2 - 0.005), y0 + h - 0.02, 0))


def house():
    A = Asset('c_house')
    A.box(1.18, 0.09, 0.88, STONE, T(0, 0.045, 0), bevel=0.01)
    A.box(1.08, 0.54, 0.78, PL[0], T(0, 0.35, 0))
    frame(A, 1.1, 0.8, 0.08, 0.54)
    A.box(0.05, 0.54, 0.05, WOOD, T(0.02, 0.35, 0.4))
    door(A, -0.27, 0.395)
    win(A, 0.3, 0.36, 0.395, 0.2, 0.16)
    win(A, 0.25, 0.36, -0.395, 0.2, 0.16, math.pi)
    win(A, -0.25, 0.36, -0.395, 0.2, 0.16, math.pi)
    for s in (-1, 1):
        win(A, s * 0.545, 0.36, 0, 0.18, 0.14, s * math.pi / 2)
    # chum nước, bó củi cạnh cửa
    A.lathe([(0, 0), (0.05, 0), (0.07, 0.06), (0.05, 0.12), (0.035, 0.13), (0, 0.13)], 0x7a4a2a, T(-0.48, 0.09, 0.5), seg=8)
    for i in range(4):
        A.cyl(0.018, 0.018, 0.26, 0x8a6a44, T(0.52, 0.12 + (i % 2) * 0.035, 0.46 - i * 0.035) @ R(rz=math.pi / 2), seg=5)
    r = Roof(0.72, 0.56, 0.6, 0.46, lift=0.06, flare=0.04, y0=0.62)
    roof(A, r, ROOFT, ridge_col=0xd0d0d0, tile=0.012, tile_w=0.17, nv=2, thick=0.035, ends=True, orn=0.12, flag='t')
    return A


def shop():
    A = Asset('c_shop')
    A.box(1.22, 0.08, 0.92, STONE, T(0, 0.04, 0), bevel=0.01)
    # tầng dưới mở mặt tiền bán hàng
    A.box(1.12, 0.52, 0.5, 0xd9c4a0, T(0, 0.34, -0.17))
    frame(A, 1.15, 0.85, 0.08, 0.52)
    for x in (-0.19, 0.19):
        A.box(0.05, 0.52, 0.05, WOOD, T(x, 0.34, 0.415))
    A.box(1.05, 0.2, 0.18, 0x7a5636, T(0, 0.18, 0.3))
    rng = random.Random(21)
    for i in range(10):
        c = rng.choice([0xe0802a, 0x6a9a34, 0xd8c040, 0xb83a2a, 0x8a5a9a, 0xe8e0c8])
        A.box(0.08, 0.06, 0.08, c, T(-0.45 + i * 0.1, 0.31, 0.3 + rng.uniform(-0.04, 0.04)))
    A.box(0.9, 0.3, 0.02, 0x4a3020, T(0, 0.42, 0.08), flag='g1')
    # sàn gác + tầng trên
    A.box(1.26, 0.06, 0.96, 0x6a4a30, T(0, 0.63, 0))
    A.box(0.93, 0.48, 0.68, PL[2], T(0, 0.9, 0))
    frame(A, 0.95, 0.7, 0.66, 0.48)
    for x in (-0.22, 0.22):
        win(A, x, 0.92, 0.345, 0.16, 0.16)
        win(A, x, 0.92, -0.345, 0.16, 0.16, math.pi)
    # lan can ban công trước
    A.box(1.0, 0.03, 0.03, WOOD_D, T(0, 0.78, 0.42))
    for k in range(11):
        A.box(0.015, 0.12, 0.015, WOOD_D, T(-0.48 + k * 0.096, 0.72, 0.42))
    # mái hiên vải đỏ, đèn lồng, biển hiệu
    A.surface(lambda u, v: (-0.56 + u * 1.12, 0.6 - 0.1 * v, 0.44 + v * 0.22), 4, 2, 0xc0392b, thick=0.01)
    A.box(0.36, 0.09, 0.02, 0x1a1a40, T(0, 0.7, 0.465))
    A.box(0.3, 0.05, 0.022, 0xd8a838, T(0, 0.7, 0.468))
    for x in (-0.52, 0.52):
        A.sphere(0.05, 0xd8241c, T(x, 0.44, 0.62) @ S(1, 1.25, 1), seg=8, rings=6, flag='g0.35')
    r = Roof(0.64, 0.5, 0.52, 0.4, lift=0.07, flare=0.05, y0=1.14)
    roof(A, r, ROOFT, ridge_col=0xd0d0d0, tile=0.012, tile_w=0.17, nv=2, thick=0.035, ends=True, orn=0.12, flag='t')
    return A


def longhouse():
    A = Asset('c_longhouse')
    A.box(2.28, 0.09, 0.83, STONE, T(0, 0.045, 0), bevel=0.01)
    A.box(2.18, 0.48, 0.73, 0xe0d0b0, T(0, 0.32, 0))
    frame(A, 2.2, 0.75, 0.08, 0.48)
    for x in (-0.55, 0.0, 0.55):
        for z in (0.375, -0.375):
            A.box(0.05, 0.48, 0.05, WOOD, T(x, 0.32, z))
    for x in (-0.8, -0.3, 0.3, 0.8):
        win(A, x, 0.33, 0.37, 0.16, 0.14, shutter=False)
        win(A, x, 0.33, -0.37, 0.16, 0.14, math.pi, shutter=False)
    door(A, 0.0, 0.37, h=0.3, w=0.18)
    door(A, 1.1, 0, h=0.3, w=0.18, rot=math.pi / 2)
    # ống khói đá
    A.box(0.16, 0.66, 0.16, 0x8d847a, T(0.7, 0.85, -0.12), bevel=0.01)
    A.box(0.2, 0.04, 0.2, 0x7a7268, T(0.7, 1.19, -0.12))
    r = Roof(1.24, 0.5, 1.12, 0.44, lift=0.05, flare=0.04, y0=0.55)
    roof(A, r, ROOFT, ridge_col=0xd0d0d0, tile=0.012, tile_w=0.18, nv=2, thick=0.035, ends=True, orn=0.12, flag='t')
    # củi xếp dưới hiên
    for i in range(10):
        A.cyl(0.02, 0.02, 0.3, 0x8a6a44, T(-0.9 + (i % 5) * 0.045, 0.12 + (i // 5) * 0.04, -0.47) @ R(rz=math.pi / 2) @ R(rx=math.pi / 2), seg=5)
    return A


def well():
    A = Asset('c_well')
    A.cyl(0.22, 0.24, 0.22, 0x8d847a, T(0, 0.11, 0), seg=14)
    for r_ in range(3):
        A.torus(0.235, 0.018, 0x7a7268, T(0, 0.04 + r_ * 0.075, 0) @ R(rx=math.pi / 2), seg=16, rseg=4)
    A.cyl(0.17, 0.17, 0.02, 0x2a6078, T(0, 0.2, 0), seg=14, flag='g0.0')
    for x in (-0.21, 0.21):
        A.box(0.04, 0.55, 0.04, 0x5a4028, T(x, 0.3, 0))
    A.cyl(0.025, 0.025, 0.46, 0x6a4a30, T(0, 0.48, 0) @ R(rz=math.pi / 2), seg=6)
    A.cyl(0.004, 0.004, 0.2, 0x8a7a5a, T(0, 0.37, 0), seg=4)
    A.lathe([(0, 0), (0.04, 0), (0.05, 0.07), (0, 0.07)], 0x6a4a30, T(0, 0.24, 0), seg=8)
    A.box(0.56, 0.02, 0.2, 0x7a3a28, T(0, 0.62, 0.075) @ R(rx=0.55))
    A.box(0.56, 0.02, 0.2, 0x7a3a28, T(0, 0.62, -0.075) @ R(rx=-0.55))
    return A


BUILDERS = {'c_house': house, 'c_shop': shop, 'c_longhouse': longhouse, 'c_well': well}
FINISH = {k: dict(weather=dict(amount=0.15, scale=2.0, grime=0.6, grime_h=0.25)) for k in BUILDERS}


def garden():
    # cây vườn: thân cong, ba bốn chùm tán (màu tán theo instance: xanh, hồng đào, đỏ phong)
    A = Asset('c_garden')
    rng = random.Random(31)
    pts = [(0, 0, 0), (0.02, 0.2, 0.01), (-0.03, 0.38, 0.02), (0.0, 0.52, 0.0)]
    A.tube(pts, [0.065, 0.055, 0.045, 0.035], 0x5a4030, rseg=6)
    for a, L in ((0.3, 0.22), (2.4, 0.2), (4.3, 0.18)):
        A.tube([(0, 0.42, 0), (math.cos(a) * L, 0.56, math.sin(a) * L)], 0.022, 0x5a4030, rseg=5)
    for (x, y, z, r) in ((0, 0.7, 0, 0.3), (0.2, 0.6, 0.08, 0.2), (-0.18, 0.62, -0.1, 0.21), (0.04, 0.86, -0.04, 0.19), (-0.08, 0.58, 0.18, 0.17)):
        A.ico(r, 0xf4f4f4, T(x, y, z) @ S(1, 0.82, 1), sub=1, flag='t')
    return A


def lamp():
    A = Asset('c_lamp')
    A.box(0.12, 0.05, 0.12, STONE, T(0, 0.025, 0), bevel=0.01)
    A.cyl(0.018, 0.024, 0.55, 0x3a2a1c, T(0, 0.3, 0), seg=6)
    A.box(0.13, 0.02, 0.13, 0x3a2a1c, T(0, 0.53, 0))
    A.box(0.1, 0.13, 0.1, 0xffb040, T(0, 0.6, 0), flag='g1')
    for sx in (-1, 1):
        for sz in (-1, 1):
            A.box(0.012, 0.14, 0.012, 0x3a2a1c, T(sx * 0.05, 0.6, sz * 0.05))
    A.cyl(0.0, 0.1, 0.07, 0x3a2a1c, T(0, 0.7, 0), seg=4)
    A.sphere(0.015, 0x3a2a1c, T(0, 0.745, 0), seg=6, rings=4)
    return A


def cart():
    A = Asset('c_cart')
    A.box(0.62, 0.04, 0.36, 0x8a6840, T(0, 0.2, 0), bevel=0.005)
    for z in (-0.18, 0.18):
        A.box(0.62, 0.1, 0.02, 0x7a5a36, T(0, 0.27, z))
    A.box(0.02, 0.1, 0.36, 0x7a5a36, T(-0.3, 0.27, 0))
    for z in (-0.21, 0.21):
        A.torus(0.13, 0.018, 0x5a3c26, T(0.02, 0.13, z), seg=14, rseg=4)
        for k in range(6):
            A.box(0.012, 0.24, 0.012, 0x5a3c26, T(0.02, 0.13, z) @ R(rz=k * math.pi / 6))
    A.cyl(0.012, 0.012, 0.48, 0x5a3c26, T(0.02, 0.13, 0) @ R(rx=math.pi / 2), seg=5)
    for z in (-0.12, 0.12):
        A.box(0.5, 0.025, 0.025, 0x6a4a30, T(0.54, 0.16, z) @ R(rz=-0.25))
    # hàng chở: bao tải, bó rơm
    for i in range(3):
        A.sphere(0.08, 0xc8b48a, T(-0.15 + i * 0.13, 0.29, -0.06) @ S(1.1, 0.75, 0.9), seg=8, rings=5)
    A.cyl(0.07, 0.07, 0.24, 0xd8b04e, T(0.02, 0.3, 0.09) @ R(rx=math.pi / 2), seg=8)
    return A


def crates():
    A = Asset('c_crates')
    rng = random.Random(41)
    for (x, z, y) in ((0, 0, 0), (0.2, 0.03, 0), (0.08, 0.02, 0.16)):
        A.box(0.17, 0.16, 0.17, 0x9a7a4c, T(x, y + 0.08, z) @ R(ry=rng.uniform(-0.3, 0.3)), bevel=0.006)
    for (x, z) in ((-0.2, 0.08), (-0.18, -0.14)):
        A.lathe([(0, 0), (0.07, 0), (0.085, 0.1), (0.07, 0.2), (0, 0.2)], 0x7a5230, T(x, 0, z), seg=10)
        for y in (0.04, 0.16):
            A.torus(0.078, 0.007, 0x3a3a3a, T(x, y, z) @ R(rx=math.pi / 2), seg=12, rseg=3)
    A.lathe([(0, 0), (0.06, 0), (0.08, 0.07), (0.06, 0.14), (0.04, 0.16), (0, 0.16)], 0x8a4a2a, T(0.05, 0, -0.2), seg=10)
    return A


BUILDERS.update({'c_garden': garden, 'c_lamp': lamp, 'c_cart': cart, 'c_crates': crates})
FINISH.update({k: dict(weather=dict(amount=0.1, scale=2.0, grime=0.4, grime_h=0.2)) for k in ('c_lamp', 'c_cart', 'c_crates')})
FINISH['c_garden'] = dict(ao_strength=0.6, sharp_deg=180)


def adobe():
    # nhà đất nện sa mạc: tường nhuộm theo instance (sắc cát từng thành), xà gỗ chìa, mái bằng có gờ
    A = Asset('c_adobe')
    W = 0xf2f2f2
    A.box(1.0, 0.7, 0.9, W, T(0, 0.35, 0), bevel=0.03, flag='t')
    A.box(1.06, 0.09, 0.96, 0xe6e6e6, T(0, 0.74, 0), bevel=0.015, flag='t')
    for x in (-0.5, 0.5):
        A.box(0.04, 0.06, 0.96, 0xe6e6e6, T(x, 0.81, 0), flag='t')
    for z in (-0.46, 0.46):
        A.box(1.04, 0.06, 0.04, 0xe6e6e6, T(0, 0.81, z), flag='t')
    for k in range(6):
        x = -0.4 + k * 0.16
        A.cyl(0.022, 0.022, 0.12, 0x6a4a30, T(x, 0.64, 0.48) @ R(rx=math.pi / 2), seg=5)
    A.box(0.45, 0.35, 0.45, W, T(0.2, 0.95, -0.18), bevel=0.02, flag='t')
    A.box(0.12, 0.14, 0.02, 0x3a2416, T(0.2, 0.95, 0.05), flag='g1')
    # cửa vòm, cửa sổ nhỏ
    A.box(0.2, 0.34, 0.03, 0x4a2c18, T(-0.22, 0.17, 0.455))
    A.cyl(0.1, 0.1, 0.03, 0x4a2c18, T(-0.22, 0.34, 0.455) @ R(rx=math.pi / 2), seg=10)
    for x in (0.18, 0.36):
        A.box(0.1, 0.12, 0.03, 0x3a2416, T(x, 0.45, 0.455), flag='g1')
    A.box(0.03, 0.12, 0.1, 0x3a2416, T(0.505, 0.45, 0), flag='g1')
    # mái che vải trên cửa, cột gỗ
    A.surface(lambda u, v: (-0.4 + u * 0.36, 0.5 - 0.08 * v, 0.46 + v * 0.26), 3, 2, 0xc8502a, thick=0.008)
    for x in (-0.4, -0.04):
        A.box(0.025, 0.42, 0.025, 0x6a4a30, T(x, 0.21, 0.72))
    # bậc thang đất lên mái bên hông
    for i in range(5):
        A.box(0.16, 0.14 * (i + 1), 0.14, 0xe0e0e0, T(-0.6, 0.07 * (i + 1), -0.35 + i * 0.14), flag='t')
    # chum nước, bó cỏ khô
    A.lathe([(0, 0), (0.05, 0), (0.08, 0.08), (0.05, 0.16), (0.035, 0.17), (0, 0.17)], 0xb06a3a, T(0.36, 0, 0.6), seg=8)
    return A


BUILDERS['c_adobe'] = adobe
FINISH['c_adobe'] = dict(weather=dict(amount=0.0, scale=2.0, grime=0.8, grime_h=0.3))
