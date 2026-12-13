"""Đồ vật bờ biển và vùng núi cao (đơn vị thế giới, Y lên, gốc ở mặt đất)."""
from math import sin, cos, pi
from random import Random
from lib import Asset, T, R, S, TAU

WOOD, DARK, BLEACH = 0x7a5232, 0x4a3020, 0xc8b8a0
STONE, MOSS, ROPE = 0x9a948a, 0x5d7a34, 0xc8b080


def boat():
    """Thuyền gỗ úp ngược trên cát, gác lên hai khúc gỗ."""
    a = Asset('sBoat')
    def hull(u, v):  # u dọc thân 0..1, v quanh mạn 0..1 (úp: đáy hướng lên)
        x = (u - .5) * 1.6
        w = .34 * (1 - abs(2 * u - 1) ** 2.2) + .02
        ang = pi * v
        return (x, .1 + .26 * sin(ang) * (1 - .25 * abs(2 * u - 1)), w * cos(ang))
    a.surface(hull, 16, 8, 0x5a7a8a, thick=.02, flag='t')
    a.box(1.5, .03, .04, 0xe8e0d0, T(0, .1, .0))
    for x in (-.45, .45):
        a.cyl(.05, .05, .8, 0x6a4a30, T(x, .05, 0) @ R(rx=pi / 2), seg=7)
    a.box(.9, .02, .06, WOOD, T(.3, .02, .5) @ R(ry=.4))  # mái chèo
    a.box(.2, .015, .1, WOOD, T(.78, .02, .66) @ R(ry=.4))
    return a


def net_rack():
    """Giàn phơi lưới: hai cọc chữ A, sào ngang, lưới rủ."""
    a = Asset('sNetRack')
    for x in (-.8, .8):
        for s in (-1, 1):
            a.box(.04, 1.1, .04, WOOD, T(x, .52, s * .14) @ R(rx=s * .25))
    a.cyl(.025, .025, 1.8, DARK, T(0, 1.0, 0) @ R(rz=pi / 2), seg=6)
    def net(u, v):
        x = (u - .5) * 1.6
        return (x, 1.0 - v * .75 + .08 * sin(u * 9) * v, .03 * sin(v * 7 + u * 4))
    a.surface(net, 14, 6, 0x6a7a68, thick=.01)
    for i in range(7):  # phao
        a.sphere(.035, 0xe85a2a if i % 2 else 0xf0e0b0, T(-.72 + i * .24, .28 + .05 * sin(i * 2), .02), seg=8, rings=5)
    return a


def hut():
    """Chòi chài trên cọc, mái lá, thang tre."""
    a = Asset('sHut')
    for x in (-.45, .45):
        for z in (-.4, .4):
            a.cyl(.04, .05, .7, DARK, T(x, .35, z), seg=6)
    a.box(1.05, .06, .95, WOOD, T(0, .72), .01)
    a.box(.95, .55, .85, 0xb89a68, T(0, 1.02), .01)
    a.box(.26, .38, .02, 0x3a2a1c, T(.15, .95, .43))
    for s in (-1, 1):
        a.box(1.3, .05, .75, 0xc8a050, T(0, 1.5, s * .3) @ R(rx=s * .62), .02)
    a.box(1.35, .06, .06, DARK, T(0, 1.73))
    for i in range(5):  # thang
        a.box(.3, .025, .03, WOOD, T(.15, .12 + i * .14, .62 + i * .03))
    for s in (-1, 1):
        a.box(.03, .8, .03, WOOD, T(.15 + s * .15, .36, .66) @ R(rx=-.2))
    return a


def drift():
    """Gỗ trôi dạt bạc màu với rễ toè."""
    a = Asset('sDrift')
    rng = Random(4)
    a.tube([(-1.0, .1, 0), (-.2, .14, .08), (.8, .1, -.05)], [.12, .11, .07], BLEACH, rseg=8)
    for i in range(6):
        ang = TAU * i / 6
        a.tube([(-1.0, .1, 0), (-1.25, .12 + .15 * sin(ang), .2 * cos(ang)), (-1.45 + rng.uniform(-.1, .1), .05 + .3 * max(0, sin(ang)), .4 * cos(ang))],
               [.05, .025, .006], 0xb8a890, rseg=5)
    a.tube([(.2, .15, .05), (.45, .35, .25), (.6, .4, .32)], [.03, .015, .005], BLEACH, rseg=5)
    return a


def cairn():
    """Mô đá xếp chồng trên đèo."""
    a = Asset('sCairn')
    rng = Random(8)
    y = 0
    for i, r in enumerate([.3, .26, .22, .18, .15, .11, .08]):
        h = r * .55
        a.ico(1, rng.choice([STONE, 0x8a8478, 0xaaa496, 0x7a766c]), T(rng.uniform(-.03, .03), y + h / 2, rng.uniform(-.03, .03)) @ R(ry=i * 1.3) @ S(r, h / 2, r * .85), sub=1)
        y += h * .92
    for i in range(5):
        ang = TAU * i / 5
        a.ico(1, 0x8e887c, T(cos(ang) * .4, .05, sin(ang) * .4) @ S(.12, .07, .1), sub=1)
    return a


def flags():
    """Dây cờ phướn ngũ sắc căng giữa hai cột trên đỉnh núi."""
    a = Asset('sFlags')
    for x, h in ((-1.4, 1.5), (1.4, 1.0)):
        a.cyl(.03, .04, h, DARK, T(x, h / 2, 0), seg=6)
        a.ico(.06, STONE, T(x, .04, 0), sub=1)
    cols = [0x3a6ad0, 0xf0f0e8, 0xd03a30, 0x3aa050, 0xf0c030]
    n = 15
    for i in range(n):
        t = (i + .5) / n
        x = -1.4 + 2.8 * t
        y = 1.5 + (1.0 - 1.5) * t - .35 * sin(pi * t)
        a.box(.14, .17, .008, cols[i % 5], T(x, y - .1, 0) @ R(rz=.05 * sin(i)))
    pts = [(-1.4 + 2.8 * k / 12, 1.5 - .5 * k / 12 - .35 * sin(pi * k / 12), 0) for k in range(13)]
    a.tube(pts, .006, ROPE, rseg=4)
    return a


def hermit():
    """Am đá nhỏ của ẩn sĩ trên núi, mái phiến đá, khói bếp từ ống."""
    a = Asset('sHermit')
    rng = Random(12)
    for row in range(5):  # tường đá xếp
        for i in range(10):
            ang = TAU * (i + row * .5) / 10
            a.box(.26, .16, .16, rng.choice([STONE, 0x8a8478, 0xa8a296]), R(ry=-ang) @ T(.55, .08 + row * .15, 0), .02)
    for s in (-1, 1):
        a.box(1.5, .07, .8, 0x5a5a60, T(0, 1.0, s * .3) @ R(rx=s * .55), .02)
    a.box(.3, .45, .05, 0x3a2a1c, T(0, .25, .57))
    a.box(.16, .5, .16, STONE, T(.35, 1.2, -.2), .02)
    a.box(.2, .25, .02, 0xffb040, T(-.3, .45, .56), flag='g0.6')
    for i in range(6):  # đống củi bên hông
        a.cyl(.05, .05, .5, 0x8a6038, T(-.75, .05 + (i // 3) * .09, -.2 + (i % 3) * .1) @ R(rx=pi / 2), seg=6)
    return a


def dead_pine():
    """Cây thông chết khô trên núi, cành gãy chĩa ngang."""
    a = Asset('sDeadPine')
    a.tube([(0, 0, 0), (.04, 1.2, 0), (-.02, 2.4, .03), (.02, 3.0, 0)], [.1, .07, .04, .01], 0x8a7a68, rseg=7)
    for i in range(9):
        y = .9 + i * .22
        ang = i * 2.4
        L = .55 - i * .04
        a.tube([(0, y, 0), (cos(ang) * L, y - .08, sin(ang) * L)], [.025, .006], 0x7a6a58, rseg=4)
    return a


BUILDERS = {'sBoat': boat, 'sNetRack': net_rack, 'sHut': hut, 'sDrift': drift, 'sCairn': cairn,
            'sFlags': flags, 'sHermit': hermit, 'sDeadPine': dead_pine}
