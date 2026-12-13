"""Đầm lầy và đồng tuyết (đơn vị thế giới, Y lên, gốc ở mặt đất); kích thước khớp hình tạm trong src/wetlands.js."""
from math import sin, cos, pi
from random import Random
from lib import Asset, T, R, S, TAU

WOOD, DARK, ROT = 0x6a4a30, 0x3a2a1c, 0x4a3a2a
MOSS, SNOW, ICE = 0x5a7a34, 0xf2f6fa, 0xbfe0f0


def stilt_hut():
    """Chòi tranh trên cọc giữa đầm: sàn tre, vách phên, mái tranh dày, thang, lưới."""
    a = Asset('wStiltHut')
    for x in (-.55, .55):
        for z in (-.6, .6):
            a.cyl(.04, .05, 1.3, DARK, T(x, .25, z), seg=6)
    a.box(1.4, .06, 1.5, WOOD, T(0, .9), .01)
    a.box(1.1, .6, 1.1, 0xa88a58, T(0, 1.24), .01)
    a.box(.3, .42, .02, 0x2a1a10, T(.2, 1.15, .56))
    a.box(.22, .16, .02, 0xffb040, T(-.3, 1.3, .56), flag='g0.7')
    for s in (-1, 1):
        a.box(1.5, .1, .95, 0x9a8048, T(0, 1.85, s * .38) @ R(rx=s * .7), .04)
    a.box(1.55, .08, .08, DARK, T(0, 2.22))
    for i in range(5):
        a.box(.34, .025, .03, WOOD, T(.2, .12 + i * .16, .9 + i * .03))
    for s in (-1, 1):
        a.box(.03, .9, .03, WOOD, T(.2 + s * .17, .42, .95) @ R(rx=-.15))
    a.cyl(.12, .1, .12, 0x8a6a40, T(-.5, 1.0, .65), seg=8)
    return a


def bridge():
    """Cầu ván ọp ẹp qua lạch: ván lệch, cọc nghiêng, tay vịn dây."""
    a = Asset('wBridge')
    rng = Random(6)
    for i in range(11):
        z = -1.1 + i * .22
        a.box(.85 + rng.uniform(-.08, .08), .04, .18, rng.choice([0x7a5a38, 0x6a4a30, 0x8a6a44]), T(rng.uniform(-.04, .04), .3 + rng.uniform(-.02, .02), z) @ R(ry=rng.uniform(-.08, .08)), .005)
    for z in (-1.1, 0, 1.1):
        for x in (-.42, .42):
            a.cyl(.035, .04, 1.05, DARK, T(x, .25, z) @ R(rz=rng.uniform(-.08, .08)), seg=6)
    for x in (-.42, .42):
        pts = [(x, .76 - .1 * sin(pi * (k / 8)), -1.1 + 2.2 * k / 8) for k in range(9)]
        a.tube(pts, .012, 0xc8b080, rseg=4)
    return a


def snowman():
    """Người tuyết: ba khối, mũi cà rốt, khăn đỏ, tay cành khô, mũ nồi."""
    a = Asset('wSnowman')
    for y, r in [(.3, .32), (.72, .23), (1.03, .16)]:
        a.sphere(r, SNOW, T(0, y), seg=14, rings=10)
    a.cyl(.0, .035, .18, 0xf08a30, T(0, 1.04, .22) @ R(rx=pi / 2), seg=6)
    for x in (-.06, .06):
        a.sphere(.02, 0x1a1a1a, T(x, 1.09, .14), seg=6, rings=4)
    a.torus(.17, .04, 0xc83a30, T(0, .9, 0) @ R(rx=pi / 2), seg=16, rseg=5, flag='t')
    a.box(.08, .25, .03, 0xc83a30, T(.12, .78, .16) @ R(rz=.2), flag='t')
    for s in (-1, 1):
        a.tube([(s * .2, .75, 0), (s * .45, .9, 0), (s * .6, 1.05, .05)], [.02, .012, .005], 0x5a3a24, rseg=4)
    a.cyl(.12, .14, .1, 0x3a3a50, T(0, 1.2), seg=12)
    return a


def sled():
    """Xe trượt gỗ bỏ lại, phủ ít tuyết."""
    a = Asset('wSled')
    for x in (-.2, .2):
        pts = [(x, .02, -.7), (x, .02, .55), (x, .1, .7), (x, .22, .7)]
        a.tube(pts, .02, 0x5a4a3a, rseg=5)
        for z in (-.5, 0, .45):
            a.box(.03, .14, .03, WOOD, T(x, .1, z))
    for i in range(7):
        a.box(.5, .03, .14, 0x8a6a44, T(0, .18, -.55 + i * .17), .005)
    a.sphere(1, SNOW, T(-.05, .2, -.1) @ S(.22, .05, .35), seg=10, rings=5)
    a.box(.3, .2, .25, 0x6a5a3a, T(.05, .3, .3), .02)
    return a


def snag():
    """Cây chết đứng trong đầm, thân bạc, rễ chân nhện nhô khỏi nước, rêu treo."""
    a = Asset('wSnag')
    rng = Random(13)
    a.tube([(0, 0, 0), (.05, 1.2, 0), (-.03, 2.0, .04), (.02, 2.4, 0)], [.14, .1, .05, .01], 0x7a6e60, rseg=7)
    for i in range(6):
        ang = TAU * i / 6
        a.tube([(0, .25, 0), (cos(ang) * .3, .15, sin(ang) * .3), (cos(ang) * .5, -.08, sin(ang) * .5)], [.05, .03, .02], 0x6a5e50, rseg=5)
    for i in range(5):
        y = 1.2 + i * .25
        ang = i * 2.5
        L = .5 - i * .06
        tip = (cos(ang) * L, y + .15, sin(ang) * L)
        a.tube([(0, y, 0), tip], [.03, .006], 0x7a6e60, rseg=4)
        a.box(.04, .35, .04, 0x7a8a5a, T(tip[0] * .8, y - .15, tip[2] * .8) @ R(ry=ang))
    return a


def glow_shroom():
    """Cụm nấm phát sáng xanh ngọc về đêm."""
    a = Asset('wGlowShroom')
    for x, z, h, r in [(0, 0, .35, .12), (.15, .08, .22, .08), (-.12, .1, .18, .07), (.05, -.14, .14, .06)]:
        a.cyl(.02, .025, h, 0xe8e0d0, T(x, h / 2, z), seg=6)
        a.sphere(1, 0x58e0c8, T(x, h, z) @ S(r, r * .55, r), seg=10, rings=6, flag='g0.9')
    return a


def stump():
    """Gốc cây mục phủ rêu, nấm kệ."""
    a = Asset('wStump')
    a.cyl(.32, .4, .55, 0x5a4230, T(0, .27), seg=10)
    a.cyl(.3, .3, .02, 0x8a6a48, T(0, .56), seg=10)
    for i in range(5):
        ang = TAU * i / 5
        a.tube([(cos(ang) * .3, .15, sin(ang) * .3), (cos(ang) * .55, .0, sin(ang) * .55)], [.08, .03], 0x4a3626, rseg=5)
    a.sphere(1, MOSS, T(-.1, .58, .05) @ S(.25, .06, .2), seg=10, rings=5)
    for y in (.25, .38):
        a.cyl(.12, .14, .02, 0xd8a050, T(.3, y, .1), seg=10)
    return a


def frog_pad():
    """Lá súng to có con ếch ngồi."""
    a = Asset('wFrogPad')
    a.cyl(.4, .4, .02, 0x4a8a3a, T(.1, .01, 0), seg=16)
    a.sphere(1, 0x6aa848, T(.1, .08, 0) @ S(.1, .06, .08), seg=10, rings=6)
    a.sphere(1, 0x6aa848, T(.18, .13, 0) @ S(.06, .05, .06), seg=8, rings=6)
    for s in (-1, 1):
        a.sphere(.025, 0xf0e070, T(.2, .17, s * .03), seg=6, rings=4)
        a.sphere(1, 0x5a9838, T(.05, .05, s * .07) @ S(.06, .025, .04), seg=6, rings=4)
    a.sphere(1, 0xf8c0d0, T(-.15, .06, .15) @ S(.07, .05, .07), seg=8, rings=5)
    return a


def dead_camp():
    """Lửa trại bỏ hoang phủ tuyết: đá quây, củi cháy đen, nồi lăn lóc."""
    a = Asset('wDeadCamp')
    for i in range(9):
        ang = TAU * i / 9
        a.ico(1, 0x7a766c, T(cos(ang) * .38, .06, sin(ang) * .38) @ S(.1, .08, .09), sub=1)
        a.sphere(1, SNOW, T(cos(ang) * .38, .13, sin(ang) * .38) @ S(.08, .025, .07), seg=6, rings=4)
    for i in range(4):
        a.cyl(.035, .035, .5, 0x2a2420, T(0, .08, 0) @ R(ry=i * .8) @ R(rz=1.3), seg=6)
    a.lathe([(.001, 0), (.12, .02), (.14, .12), (.12, .2), (.001, .2)], 0x3a3a3a, T(.5, .1, .2) @ R(rz=1.4), seg=10)
    a.sphere(1, SNOW, T(0, .12, 0) @ S(.2, .04, .2), seg=10, rings=5)
    return a


BUILDERS = {'wStiltHut': stilt_hut, 'wBridge': bridge, 'wSnowman': snowman, 'wSled': sled, 'wSnag': snag,
            'wGlowShroom': glow_shroom, 'wStump': stump, 'wFrogPad': frog_pad, 'wDeadCamp': dead_camp}
