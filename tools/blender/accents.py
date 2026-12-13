"""Local details, in world units (Y up)."""
from math import sin, cos, pi
from random import Random
from lib import Asset, T, R, S, TAU

GOLD = 0xeab44d
WOOD = 0x703c29


def lantern():
    a = Asset('silkLamp')
    a.lathe([(.049,-.065),(.049,.054),(.038,.075),(.03,.08),(.024,.11),
             (.017,.86),(.03,.87),(.002,.911)], WOOD, seg=8)
    a.box(.267,.026,.032,WOOD,T(.094,.827),.004)
    a.tube([(0,.711,0),(.038,.778,0),(.114,.824,0)],.011,WOOD,rseg=6)
    for y,r in [(.08,.037),(.11,.026),(.785,.021),(.858,.023)]:
        a.cyl(r,r,.012,GOLD,T(0,y),seg=8)
    a.cyl(.004,.004,.04,WOOD,T(.18,.799),seg=6)
    m = T(.18,.71)
    a.sphere(1,0xfc3321,m@S(.086,.075,.086),seg=24,rings=12,flag='g0.55')
    for i in range(12):
        pts = [(.087*cos(t*.39),.076*sin(t*.39),0) for t in range(-3,4)]
        a.tube(pts,.0022,0xa52618,m@R(ry=i*pi/6),rseg=4)
    for y in [.642,.778]:
        a.cyl(.041,.041,.013,GOLD,T(.18,y),seg=12)
    for i in range(7):
        a.cyl(.003,.005,.058+.006*cos(i*2),GOLD,m@R(ry=i*TAU/7)@T(.008,-.102),seg=4)
    return a


def fence():
    a = Asset('ropeFence')
    for j,x in enumerate([-.45,0,.45]):
        h = [.325,.30,.34][j]
        a.box(.055,h+.09,.058,WOOD,T(x,(h-.09)/2),.005)
        a.box(.043,.003,.046,0xc89761,T(x,h))
        for y in [.12,.24]:
            for s in [-1,1]:
                a.box(.009,.103,.008,0xd5ae6e,T(x,y,.069)@R(rz=s*.69))
                a.box(.008,.009,.108,0xbe8c4c,T(x,y+s*.022,.017))
    for y in [.12,.24]:
        a.box(1,.046,.036,0x98613b,T(0,y,.044),.004)
        for i in range(4):
            a.box(.108,.003,.002,0x693626,T(-.32+i*.214,y+.009*cos(i*3),.062)@R(rz=.046))
    return a


def hay():
    a = Asset('sheaves')
    rng = Random(17)
    a.cyl(.31,.37,.48,0xb68232,T(0,.17),seg=14)
    for j in range(4):
        y = j*.158
        r = [.41,.393,.394,.22][j]
        top = [.331,.306,.181,.022][j]
        a.cyl(top,r,.183,0xc09238,T(0,y+.0915),seg=16)
        for i in range(28):
            m = R(ry=TAU*(i+j*.5)/28)
            a.tube([(r,y-rng.uniform(0,.047),0),(top,y+.18,.018)],
                   [.025,.015],rng.choice([0xf5cd6a,0xd9a443,0xe3b75a]),m,rseg=4)
    a.cyl(.016,.022,.18,WOOD,T(0,.672),seg=7)
    for y in [.105,.257]:
        a.torus(.368,.012,0x87512c,T(0,y)@R(rx=pi/2),seg=20,rseg=5)
    return a


BUILDERS = {'silkLamp':lantern, 'ropeFence':fence, 'sheaves':hay}


def leaf(a, m, length, width, rise, bend, color):
    # Fold down both edges, keeping a bright midrib.
    def blade(u,v):
        w = width*(.03 + sin(pi*u)**.75)
        return length*u, rise*u+bend*4*u*(1-u)-abs(2*v-1)*w*.43, (2*v-1)*w
    a.surface(blade,4,2,color,m,smooth=False)


def fern():
    a = Asset('fern')
    for i in range(7):
        m = R(ry=i*2.4)
        length = .34-i*.032
        h = .1+i*.041
        def stem(t):
            return (length*t,h*t+.43*t*(1-t),0)
        a.tube([stem(t/6) for t in range(7)],[.008,.007,.006,.005,.004,.003,.001],0x94bd52,m,rseg=4)
        for j in range(1,6):
            for s in [-1,1]:
                t = (j+s*.1)/6
                l = .112*(1-.66*t)
                a.surface(lambda u,v:(u*l,.021*sin(pi*u),(.035*sin(pi*u)+.001)*(v-.5)),
                          3,1,[0x357649,0x529943,0x79b94b][j//2],m@T(*stem(t))@R(ry=s*(1.35-.68*t)))
    return a


def fungi():
    a = Asset('toadstools')
    for x,z,h in [(0,0,1),(.109,.044,.66),(-.064,.09,.43)]:
        m = T(x,0,z)@R(rz=-x*2)@S(h)
        a.lathe([(.028,-.06),(.023,.05),(.014,.121),(.073,.134)],0xf2deb1,m,seg=9)
        a.lathe([(.073,.134),(.064,.165),(.036,.189),(.001,.195)],0xd64b2f,m,seg=12)
        for i in range(7):
            a.ico(.009,0xffedb7,m@R(ry=TAU*i/7)@T(.047,.18)@S(1,.62,1))
    return a


def agave():
    a = Asset('agave')
    for i in range(17):
        t = i/17
        leaf(a,R(ry=i*2.4),.32*(1-t),.062,.094+.36*t,.055,
             [0x377965,0x619c7a,0x88b98c,0xb8cd89][i//5])
    for i in range(3):
        a.ico(.075,0xc68851,R(ry=i*2.2)@T(.21,.012)@S(1,.77,1.25))
    return a


def rush():
    a = Asset('bulrush')
    for i in range(10):
        leaf(a,R(ry=i*2.4),.087+.12*sin(i)**2,.022,.44+.15*cos(i),.13,
             [0x53834b,0x9eaf4b,0x799843][i%3])
    for i in range(3):
        m = R(ry=i*2.1)@T(.048)@R(rz=-.055*i)
        h = .52+.093*i
        a.cyl(.006,.009,h+.09,0x739438,m@T(0,h/2-.045),seg=5)
        a.lathe([(.007,0),(.023,.014),(.023,.131),(.006,.15)],0x8f4426,m@T(0,h),seg=7)
        a.cyl(.003,.006,.066,0xe7bc6b,m@T(0,h+.18),seg=5)
    return a


def alpine():
    a = Asset('snowRock')
    for x,z,r in [(0,0,.19),(.18,.08,.096),(-.116,.14,.07)]:
        m = T(x,.024,z)@R(ry=x*7)@S(r,r*.83,r*.88)
        a.ico(1,0x6e7788,m)
        a.ico(.945,0xeff6ff,m@T(0,.44)@S(1,.66,1),sub=2)
    return a


BUILDERS.update(fern=fern,toadstools=fungi,agave=agave,bulrush=rush,snowRock=alpine)
