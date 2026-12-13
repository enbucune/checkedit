"""Đồ vật cận cảnh cho phố làng, sa mạc, rừng, đồng quê (đơn vị thế giới, Y lên, gốc ở mặt đất)."""
from math import sin, cos, pi
from random import Random
from lib import Asset, T, R, S, TAU

WOOD, DARK, STONE, MOSS = 0x7a5232, 0x4a3020, 0x9a948a, 0x5d7a34
THATCH, CLOTH, BONE = 0xc8a050, 0xc84a3a, 0xe8dcc0


def well():
    a = Asset('pWell')
    rng = Random(3)
    for i in range(14):  # thành giếng xếp đá
        for j in range(3):
            ang = TAU * (i + j * .5) / 14
            a.box(.16, .1, .1, rng.choice([STONE, 0x8a8478, 0xa8a296]), R(ry=-ang) @ T(.34, .05 + j * .1, 0), .015)
    a.cyl(.3, .3, .02, 0x2a4a5a, T(0, .22), seg=16)
    for s in (-1, 1):
        a.box(.05, .75, .05, WOOD, T(s * .36, .55, 0), .008)
    a.cyl(.025, .025, .8, DARK, T(0, .8, 0) @ R(rz=pi / 2), seg=8)
    a.tube([(0, .8, 0), (0, .45, 0)], .006, 0xb89a6a, rseg=4)
    a.cyl(.07, .06, .1, WOOD, T(0, .42, 0), seg=10)
    for s in (-1, 1):  # mái nhỏ
        a.box(.9, .025, .34, THATCH, T(0, 1.02, s * .14) @ R(rx=s * .5), .01)
    return a


def stall():
    a = Asset('pStall')
    rng = Random(5)
    for x in (-.5, .5):
        for z in (-.3, .3):
            a.box(.04, .9 if z < 0 else 1.1, .04, WOOD, T(x, (.9 if z < 0 else 1.1) / 2, z))
    a.box(1.1, .05, .5, WOOD, T(0, .5, 0), .01)
    a.box(1.1, .45, .03, DARK, T(0, .25, .25))
    for i in range(6):  # mái vải sọc
        a.box(.2, .015, .75, CLOTH if i % 2 else 0xf0e6d0, T(-.5 + i * .2, 1.0, 0) @ R(rx=-.26), flag='t' if i % 2 else '')
    for i in range(9):  # hàng hoá
        x, z = -.42 + (i % 5) * .21, -.1 + (i // 5) * .18
        a.ico(.06, rng.choice([0xe0a030, 0xc03030, 0x80b040, 0xf0d060]), T(x, .58, z), sub=1)
    a.cyl(.12, .1, .14, 0xa86a3a, T(.25, .6, .1), seg=10)
    return a


def barrow():
    a = Asset('pBarrow')
    a.box(.5, .04, .34, WOOD, T(0, .28, 0), .006)
    for z in (-.17, .17):
        a.box(.5, .14, .02, WOOD, T(0, .35, z) @ R(rx=(.15 if z > 0 else -.15)))
    a.box(.02, .14, .34, WOOD, T(.25, .35, 0))
    a.torus(.12, .02, DARK, T(.32, .12, 0), seg=14, rseg=4)
    for z in (-.12, .12):
        a.box(.7, .03, .03, DARK, T(-.15, .3, z) @ R(rz=.25))
        a.box(.03, .25, .03, DARK, T(-.05, .14, z))
    for i in range(5):
        a.cyl(.035, .035, .4, 0x9a7040, T(.02, .34 + (i % 2) * .05, -.1 + i * .05) @ R(rz=pi / 2), seg=6)
    return a


def jars():
    a = Asset('pJars')
    for x, z, s, c in [(0, 0, 1, 0x8a4a2a), (.3, .1, .75, 0x6a3a22), (-.15, .28, .6, 0x9a5a30), (.12, -.28, .55, 0x7a4426)]:
        a.lathe([(.001, 0), (.15 * s, .02), (.2 * s, .18 * s), (.17 * s, .34 * s), (.1 * s, .42 * s), (.11 * s, .46 * s), (.001, .46 * s)], c, T(x, 0, z), seg=14)
    a.cyl(.12, .12, .02, DARK, T(0, .47), seg=12)
    return a


def woodpile():
    a = Asset('pWoodpile')
    rng = Random(9)
    for row in range(4):
        for i in range(6 - row):
            a.cyl(.06, .06, .7 + rng.uniform(-.06, .06), rng.choice([0x8a6038, 0x9a7048, 0x7a5030]),
                  T(-.3 + i * .12 + row * .06, .06 + row * .105, 0) @ R(rx=pi / 2), seg=7)
    a.box(.08, .1, .08, 0x6a4a30, T(.55, .05, .1))
    a.box(.02, .3, .02, DARK, T(.55, .2, .1) @ R(rz=.3))
    return a


def dead_tree():
    a = Asset('pDeadTree')
    rng = Random(21)
    a.tube([(0, 0, 0), (.05, .9, 0), (-.04, 1.8, .05), (.08, 2.5, 0)], [.13, .09, .06, .02], 0x6e5a48, rseg=7)
    for i in range(7):
        y = .7 + i * .25
        ang = i * 2.3
        L = .9 - i * .08
        a.tube([(0, y, 0), (cos(ang) * L * .5, y + .2, sin(ang) * L * .5), (cos(ang + .3) * L, y + .5 + rng.uniform(0, .2), sin(ang + .3) * L)],
               [.05, .03, .008], 0x7a6654, rseg=5)
    for s in range(3):
        a.tube([(0, .05, 0), (cos(s * 2.1) * .35, -.02, sin(s * 2.1) * .35)], [.08, .02], 0x5e4c3c, rseg=5)
    return a


def saguaro():
    a = Asset('pSaguaro')
    G = 0x4e8a3e
    a.tube([(0, 0, 0), (0, 1.0, 0), (0, 2.0, 0), (0, 2.25, 0)], [.17, .17, .16, .04], G, rseg=10)
    for s, y0, h in [(1, .8, .7), (-1, 1.1, .55)]:
        a.tube([(0, y0, 0), (s * .3, y0 + .02, 0), (s * .4, y0 + .2, 0), (s * .4, y0 + h, 0), (s * .4, y0 + h + .12, 0)], [.11, .11, .1, .1, .02], G, rseg=8)
    for i in range(10):  # gân dọc sáng
        ang = TAU * i / 10
        a.box(.012, 2.1, .012, 0x76b45a, T(cos(ang) * .165, 1.05, sin(ang) * .165))
    a.ico(.05, 0xf06aa0, T(0, 2.25, 0), flag='t')
    return a


def ox_skull():
    a = Asset('pSkull')
    a.sphere(1, BONE, T(0, .12, 0) @ S(.16, .11, .13), seg=12, rings=8)
    a.sphere(1, BONE, T(.18, .08, 0) @ S(.14, .07, .08), seg=10, rings=6)
    for s in (-1, 1):
        a.tube([(0, .18, s * .1), (-.02, .26, s * .3), (.08, .38, s * .42)], [.04, .025, .006], 0xd8cca8, rseg=6)
        a.sphere(.03, 0x2a2018, T(.08, .14, s * .07), seg=8, rings=6)
    for i in range(5):
        a.tube([(-.2 - i * .12, .02, -.1), (-.24 - i * .12, .1, .05), (-.2 - i * .12, .03, .18)], .014, BONE, rseg=4)
    return a


def big_log():
    a = Asset('pLog')
    a.tube([(-1.2, .2, 0), (0, .24, .05), (1.2, .2, -.05)], [.22, .21, .18], 0x6a4a30, rseg=10)
    a.cyl(.21, .21, .02, 0xc8a070, T(1.21, .2, -.05) @ R(rz=pi / 2), seg=12)
    for x in (-.8, -.2, .5, .9):  # rêu và nấm kệ
        a.sphere(1, MOSS, T(x, .4, 0) @ S(.2, .06, .16), seg=10, rings=6)
    for x in (-.5, .3):
        a.cyl(.09, .1, .02, 0xd8a050, T(x, .28, .21) @ R(rx=pi / 2), seg=10)
    a.tube([(-1.1, .25, 0), (-1.5, .7, .1), (-1.6, 1.0, -.1)], [.06, .03, .01], 0x5a3e28, rseg=5)
    return a


def shrine():
    a = Asset('pShrine')
    a.box(.6, .25, .5, STONE, T(0, .125), .02)
    a.box(.45, .5, .36, 0xb84030, T(0, .5), .01)
    a.box(.2, .25, .02, 0x2a1a14, T(0, .45, .18))
    for s in (-1, 1):
        a.box(.7, .03, .35, 0x3a5a6a, T(0, .82, s * .14) @ R(rx=s * .55), .01)
    a.box(.72, .05, .05, 0x3a5a6a, T(0, .92))
    for s in (-1, 1):
        a.cyl(.02, .03, .12, 0x3a5a6a, T(s * .36, .98) @ R(rz=-s * .5), seg=6)
    a.cyl(.07, .06, .08, 0xb89a50, T(0, .29, .25), seg=10)
    for i in range(3):
        a.cyl(.004, .004, .12, 0x8a2a1a, T(-.02 + i * .02, .38, .25), seg=4)
        a.sphere(.008, 0xff8040, T(-.02 + i * .02, .44, .25), seg=6, rings=4, flag='g0.8')
    return a


def scarecrow():
    a = Asset('pScarecrow')
    a.box(.05, 1.5, .05, WOOD, T(0, .75))
    a.box(.9, .05, .05, WOOD, T(0, 1.15))
    a.box(.4, .5, .2, 0x5a6a8a, T(0, 1.0), .03, flag='t')
    for s in (-1, 1):
        a.box(.35, .14, .16, 0x5a6a8a, T(s * .28, 1.15, 0), .02, flag='t')
    a.sphere(.13, 0xd8c890, T(0, 1.42), seg=10, rings=8)
    a.cyl(.02, .3, .16, THATCH, T(0, 1.6), seg=12)
    for i in range(8):
        a.box(.01, .12, .01, THATCH, T(.18 * cos(i), 1.08, .18 * sin(i)) @ R(rz=.4))
    return a


def milestone():
    a = Asset('pMilestone')
    a.box(.26, .7, .14, 0xa8a090, T(0, .35), .03)
    a.cyl(.13, .13, .14, 0xa8a090, T(0, .7) @ R(rx=pi / 2), seg=14)
    for i in range(3):
        a.box(.12, .015, .005, 0x4a4238, T(0, .45 + i * .08, .072))
    a.sphere(1, MOSS, T(-.06, .02, 0) @ S(.25, .05, .18), seg=10, rings=6)
    return a


def teahouse():
    a = Asset('pTeahouse')
    for x in (-.8, .8):
        for z in (-.6, .6):
            a.cyl(.04, .05, 1.2, WOOD, T(x, .6, z), seg=6)
    for s in (-1, 1):
        a.box(1.9, .06, .9, THATCH, T(0, 1.35, s * .38) @ R(rx=s * .45), .03)
    a.box(1.95, .08, .08, DARK, T(0, 1.55))
    a.box(1.0, .05, .4, WOOD, T(0, .5), .01)
    for x in (-.35, .35):
        a.box(.06, .5, .06, DARK, T(x, .25))
    for s in (-1, 1):
        a.box(1.0, .04, .2, WOOD, T(0, .3, s * .45))
    for i in range(3):
        a.cyl(.04, .03, .06, 0xe0d8c8, T(-.2 + i * .2, .56, 0), seg=8)
    a.lathe([(.001, 0), (.09, .02), (.1, .1), (.05, .16), (.001, .17)], 0x5a4030, T(.3, .53, .05), seg=10)
    a.box(.3, .35, .02, 0xd04030, T(.6, 1.0, .65), flag='t')
    return a


BUILDERS = {'pWell': well, 'pStall': stall, 'pBarrow': barrow, 'pJars': jars, 'pWoodpile': woodpile,
            'pDeadTree': dead_tree, 'pSaguaro': saguaro, 'pSkull': ox_skull, 'pLog': big_log,
            'pShrine': shrine, 'pScarecrow': scarecrow, 'pMilestone': milestone, 'pTeahouse': teahouse}
