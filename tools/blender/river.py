"""Đồ ven sông (đơn vị thế giới, Y lên, gốc ở mặt đất; +Z hướng ra nước)."""
from math import sin, cos, pi
from random import Random
from lib import Asset, T, R, S, TAU

WOOD, DARK, BAMBOO = 0x7a5232, 0x4a3020, 0xb8a060
STONE = 0x9a948a


def dock():
    """Bến giặt: bậc đá xuống nước, sàn gỗ chìa ra sông, chậu và quần áo."""
    a = Asset('rDock')
    rng = Random(2)
    for i in range(3):  # bậc đá
        a.box(1.2, .12, .35, rng.choice([STONE, 0x8a8478]), T(0, .06 - i * .1, .2 + i * .32), .02)
    a.box(1.0, .06, 1.4, WOOD, T(0, .02, 1.6), .01)
    for i in range(8):
        a.box(.12, .015, 1.4, 0x8a6240 if i % 2 else 0x6e4a2e, T(-.44 + i * .125, .055, 1.6))
    for x in (-.45, .45):
        for z in (1.0, 2.2):
            a.cyl(.04, .04, .9, DARK, T(x, -.3, z), seg=6)
    a.cyl(.2, .15, .12, 0xa86a3a, T(-.25, .12, 1.4), seg=12)  # chậu
    a.box(.3, .04, .22, 0xe8e0d0, T(-.25, .19, 1.4) @ R(ry=.3), flag='t')
    a.box(.25, .03, .2, 0x6a8ab0, T(.2, .07, 1.9) @ R(ry=-.4), flag='t')
    a.box(.12, .12, .3, 0x8a7a6a, T(.3, .1, 1.2), .02)  # chày đập quần áo
    return a


def wheel():
    """Guồng nước tre: bánh xe nan, gáo múc, trụ đỡ, máng dẫn."""
    a = Asset('rWheel')
    Rw = .9
    for z in (.3, .9):  # trụ đỡ trục hai bên bánh
        a.box(.07, Rw + .35, .07, DARK, T(0, (Rw + .35) / 2 - .2, z))
        a.box(.5, .06, .06, DARK, T(0, -.05, z))
    # máng tre: đầu máng sát mép bánh ở đỉnh, dốc dần vào bờ (-Z)
    head, tail = (-.05, 1.74, .4), (-.05, 1.0, -2.6)
    import math
    dy, dz = tail[1] - head[1], tail[2] - head[2]
    L = math.hypot(dy, dz)
    tilt = math.atan2(-dy, -dz)
    mid = ((head[0] + tail[0]) / 2, (head[1] + tail[1]) / 2, (head[2] + tail[2]) / 2)
    M = T(*mid) @ R(rx=-tilt)
    a.box(.22, .03, L, BAMBOO, M @ T(0, -.06, 0))
    for sx in (-1, 1):
        a.box(.03, .1, L, 0xa89050, M @ T(sx * .11, -.02, 0))
    for z in (-.7, -1.6, -2.45):  # chân chống máng
        y = head[1] + (z - head[2]) * dy / dz
        a.box(.05, y + .4, .05, DARK, T(-.05, (y - .4) / 2, z))
        a.box(.3, .04, .04, DARK, T(-.05, y - .1, z))
    return a


def spill():
    """Nước gáo đổ xuống đầu máng (gốc ở miệng gáo trên đỉnh bánh) — phập phồng."""
    a = Asset('rSpill')
    for i, x in enumerate((-.06, 0, .06)):
        a.box(.05, .16, .03, 0xbfe8ff, T(x, -.08, -.1 - i * .02) @ R(rx=.4), flag='g0.15')
    for i in range(4):
        a.sphere(.025, 0xffffff, T(-.08 + i * .05, -.17, -.16), seg=6, rings=4)
    return a


def flow():
    """Dòng nước trong máng và thác nhỏ ở cuối máng đổ xuống ruộng."""
    a = Asset('rFlow')
    import math
    head, tail = (-.05, 1.74, .4), (-.05, 1.0, -2.6)
    dy, dz = tail[1] - head[1], tail[2] - head[2]
    L = math.hypot(dy, dz)
    tilt = math.atan2(-dy, -dz)
    mid = ((head[0] + tail[0]) / 2, (head[1] + tail[1]) / 2, (head[2] + tail[2]) / 2)
    a.box(.17, .015, L - .1, 0x7cc8f0, T(*mid) @ R(rx=-tilt) @ T(0, -.03, 0), flag='g0.1')
    for i in range(3):
        a.box(.12 - i * .02, .55, .02, 0xbfe8ff, T(-.05, .72 - i * .02, -2.68 - i * .03) @ R(rx=.12), flag='g0.15')
    return a


def foam():
    """Bọt trắng nơi gáo quẫy nước (gốc ở mặt nước dưới đáy bánh) — xoay chậm."""
    a = Asset('rFoam')
    rng = Random(31)
    for i in range(14):
        ang = TAU * i / 14
        r = rng.uniform(.25, .6)
        a.sphere(1, 0xffffff, T(cos(ang) * r, .01, sin(ang) * r * .6) @ S(rng.uniform(.06, .14), .02, rng.uniform(.05, .1)), seg=8, rings=4)
    return a


def paddy():
    """Ruộng mạ nhỏ ngập nước nhận nước từ máng: bờ đất, mạ xanh theo hàng, rãnh dẫn."""
    a = Asset('rPaddy')
    a.box(1.8, .03, 1.8, 0x6aa8c0, T(0, .05, 0), flag='g0.05')
    for s in (-1, 1):
        a.box(2.0, .14, .14, 0x7a6040, T(0, .06, s * .95), .03)
        a.box(.14, .14, 2.0, 0x7a6040, T(s * .95, .06, 0), .03)
    for i in range(6):
        for j in range(6):
            x, z = -.7 + i * .28, -.7 + j * .28
            for k in range(3):
                a.box(.012, .16, .012, 0x7ac040 if k % 2 else 0x5aa030, T(x + (k - 1) * .02, .13, z) @ R(rz=(k - 1) * .25))
    a.box(.2, .02, .2, 0xd8f0ff, T(0, .08, .8), flag='g0.2')  # bọt chỗ nước rơi
    return a


def wheel_rim():
    """Bánh guồng quay: gốc ở tâm trục (trục dọc Z)."""
    a = Asset('rWheelRim')
    Rw = .9
    M = T()
    for z in (-.12, .12):
        a.torus(Rw, .025, BAMBOO, M @ T(0, 0, z) @ R(rx=0), seg=28, rseg=5)
    for i in range(12):
        ang = TAU * i / 12
        a.box(.025, Rw * 2, .025, BAMBOO, M @ R(rz=ang))
        a.box(.22, .14, .3, 0x9a8a50, M @ R(rz=ang) @ T(0, Rw, 0))
        a.cyl(.04, .03, .16, 0x8aa070, M @ R(rz=ang) @ T(.1, Rw + .05, .14) @ R(rz=pi / 2), seg=6)
    a.cyl(.06, .06, .5, DARK, M @ R(rx=pi / 2), seg=8)
    return a


def sampan():
    """Thuyền nan có mui tre, buộc dây vào cọc."""
    a = Asset('rSampan')
    def hull(u, v):
        x = (u - .5) * 2.2
        w = .45 * (1 - abs(2 * u - 1) ** 2.4) + .03
        ang = pi * v
        return (x, .22 - .22 * sin(ang) + .12 * abs(2 * u - 1) ** 3, w * cos(ang))
    a.surface(hull, 18, 8, 0x5a4030, thick=.03)
    def roof(u, v):
        x = (u - .5) * .9
        ang = pi * v
        return (x + .1, .3 + .32 * sin(ang), .4 * cos(ang))
    a.surface(roof, 6, 8, 0xb8a060, thick=.02, flag='t')
    a.cyl(.015, .015, 1.6, DARK, T(.9, .5, 0) @ R(rz=.6), seg=5)  # sào
    a.cyl(.04, .05, 1.1, DARK, T(-1.35, .2, .35), seg=6)  # cọc buộc
    a.tube([(-1.1, .25, 0), (-1.25, .3, .2), (-1.35, .55, .35)], .008, 0xc8b080, rseg=4)
    return a


def trap():
    """Lờ tre đặt cá ở chỗ nước nông, cắm cọc giữ."""
    a = Asset('rTrap')
    a.lathe([(.001, 0), (.16, .05), (.2, .3), (.17, .55), (.08, .7), (.001, .72)], BAMBOO, T(0, -.15, 0) @ R(rz=pi / 2.4), seg=10)
    for i in range(10):
        ang = TAU * i / 10
        a.box(.012, .62, .012, 0x8a7040, T(0, -.15, 0) @ R(rz=pi / 2.4) @ T(cos(ang) * .19, .34, sin(ang) * .19))
    for x in (-.3, .35):
        a.cyl(.02, .02, .8, DARK, T(x, .2, .05), seg=5)
    return a


def camp():
    """Lửa trại ven sông: đá quây, củi cháy (phát sáng), khúc gỗ ngồi, nồi treo."""
    a = Asset('rCamp')
    for i in range(9):
        ang = TAU * i / 9
        a.ico(1, STONE, T(cos(ang) * .32, .05, sin(ang) * .32) @ S(.09, .07, .08), sub=1)
    for i in range(4):
        ang = TAU * i / 4 + .3
        a.cyl(.035, .035, .45, 0x5a3a24, T(0, .12, 0) @ R(ry=ang) @ R(rz=1.1), seg=6)
    for s in (-1, 1):  # chạc treo nồi
        a.box(.03, .7, .03, DARK, T(s * .4, .33, 0) @ R(rz=-s * .15))
    a.box(.9, .025, .025, DARK, T(0, .66, 0))
    a.lathe([(.001, 0), (.12, .02), (.14, .12), (.12, .2), (.001, .2)], 0x2a2a2a, T(0, .32, 0), seg=10)
    for ang in (.4, 2.6):
        a.cyl(.12, .12, .9, 0x6a4a30, T(cos(ang) * .9, .12, sin(ang) * .9) @ R(ry=-ang) @ R(rx=pi / 2), seg=8)
    return a


def lotus_lamp():
    """Đèn hoa đăng hình sen thả trôi, nến sáng."""
    a = Asset('rLamp')
    for ring_, (n, r, tilt, c) in enumerate([(8, .14, .9, 0xf6b0c8), (6, .09, .5, 0xf8d0e0)]):
        for i in range(n):
            ang = TAU * (i + ring_ * .5) / n
            a.sphere(1, c, R(ry=ang) @ T(r, .05 + ring_ * .03, 0) @ R(rz=tilt) @ S(.09, .025, .05), seg=8, rings=4, flag='t')
    a.cyl(.12, .14, .04, 0x5a8a4a, T(0, .01, 0), seg=10)
    a.cyl(.025, .025, .06, 0xf8f0e0, T(0, .1, 0), seg=8)
    a.sphere(.025, 0xffc860, T(0, .15, 0), seg=8, rings=5, flag='g1')
    return a


def flame():
    """Ngọn lửa trại tách riêng để phập phồng; gốc ở đáy lửa."""
    a = Asset('rFlame')
    a.ico(1, 0xff9a30, T(0, .2, 0) @ S(.14, .22, .14), sub=1, flag='g1')
    a.ico(1, 0xffe070, T(0, .16, 0) @ S(.07, .14, .07), sub=1, flag='g1')
    for i in range(3):
        ang = TAU * i / 3
        a.ico(1, 0xff6a20, T(cos(ang) * .07, .3, sin(ang) * .07) @ S(.05, .12, .05), sub=1, flag='g1')
    return a


BUILDERS = {'rSpill': spill, 'rFlow': flow, 'rFoam': foam, 'rPaddy': paddy, 'rWheelRim': wheel_rim, 'rFlame': flame, 'rDock': dock, 'rWheel': wheel, 'rSampan': sampan, 'rTrap': trap, 'rCamp': camp, 'rLamp': lotus_lamp}
