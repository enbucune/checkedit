"""Forest floor, old trees and highland stream banks. Local Y is up."""
from math import sin, cos, pi
from random import Random
from lib import Asset, T, R, S, TAU

BARK, DARK, CUT = 0x795038, 0x49342b, 0xd8a36a


def buttresses(a, m, count):
    for i in range(count):
        a.tube([(.11,.48,0),(.2,.22,.04),(.36,.065,.02),(.58,-.09,.09)],
               [.096,.115,.066,.017],BARK if i%2 else DARK,m@R(ry=i*TAU/count),rseg=6)


def elder():
    a=Asset('elderOak')
    rng=Random(100)
    buttresses(a,T(),8)
    a.tube([(0,-.31,0),(0,.23,0),(-.07,.73,.05),(.08,1.22,.02),(-.06,1.64,0),(.03,2.17,.04)],
           [.32,.24,.196,.14,.097,.039],BARK,rseg=10)
    for i in range(6):
        m=R(ry=i*2.4)
        y=.59+.153*i
        a.tube([(0,y,0),(.29,y+.34,0),(.64,y+.52,.03),(.8,y+.85,0)],
               [.116,.091,.066,.027],DARK,m,rseg=7)
        a.tube([(.43,y+.42,0),(.55,y+.6,-.26),(.56,y+.79,-.33)],[.048,.037,.013],BARK,m,rseg=5)
        for j in range(4):
            col=[0x365e36,0x4a7839,0x68983e,0x8eb64d][j]
            a.ico(.47-j*.057,col,m@T(.72+rng.uniform(-.15,.15),y+.77+j*.105,rng.uniform(-.23,.23))@S(1,.78,1.04),sub=2 if j==0 else 1)
        if i%2==0:
            a.tube([(.64,y+.54,.03),(.64,y+.27,0),(.55,y+.16,0),(.45,y+.21,.02),(.31,y+.35,0)],.012,0x517536,m,rseg=4)
    for i in range(8):
        a.ico(.58-.022*i,0x54863d if i<4 else 0x92b951,R(ry=i*2.4)@T(.32,1.97+.066*i)@S(1,.74,1),sub=2)
    return a


def stump():
    a=Asset('shelfStump')
    buttresses(a,S(.69),6)
    a.cyl(.167,.206,.59,BARK,T(0,.135),seg=12,smooth=False)
    for i in range(12):
        a.cyl(.021,.038,.45+.044*sin(7*i),DARK,R(ry=i*pi/6)@T(.174,.19)@R(rz=.079),seg=5)
    for i,r in enumerate([.15,.124,.109,.073,.058,.019]):
        a.cyl(r,r,.006,CUT if i%2==0 else 0x995934,T(0,.431+.003*i),seg=12)
    for i in range(5):
        m=R(ry=i*.79)@T(.179,.126+i*.046)
        a.ico(1,0xffce87,m@S(.111,.018,.081),sub=2)
        a.ico(1,0xbf5d2f,m@T(0,.014)@S(.099,.023,.073))
    return a


def bank(frozen):
    a=Asset('frostBank' if frozen else 'mossBank')
    for i,(x,z,r,h) in enumerate([(0,0,.66,.82),(-.55,.11,.37,.61),(.42,.28,.32,.48),(.24,-.39,.29,.55)]):
        m=T(x,0,z)@R(ry=i*1.9)@S(r,h,r*.81)
        a.ico(1,0x576374 if frozen else 0x565556,m,sub=2)
        a.ico(.94,0xf4fbff if frozen else 0x63813d,m@T(0,.51)@S(1,.61,1),sub=2)
        for k in range(4):
            n=m@R(ry=k*1.57)@T(.67,.73)
            if frozen:
                a.cyl(.096,.006,.36+.17*cos(i+k),0xbdddeb,n@T(.077,-.184),seg=5)
            else:
                a.ico(.245,0x91ac48 if k%2 else 0x3e6539,n@S(1,.49,1.37))
    return a


def iris():
    a=Asset('wildIris')
    for i in range(11):
        def blade(u,v):
            return .15*u*u,.38*u+.048*sin(i)*u,(v-.5)*(.003+.042*sin(pi*u))
        a.surface(blade,5,1,0x527f38 if i%2 else 0x79a453,R(ry=i*2.4))
    for i in range(3):
        h=.41+.089*i
        m=R(ry=i*2.4)@T(.087)
        a.cyl(.006,.009,h+.083,0x558535,m@T(0,(h-.083)*.5),seg=5)
        a.ico(.028,0xffbd41,m@T(0,h))
        for j in range(6):
            def petal(u,v):
                return (.109 if j%2 else .052)*u,.047*sin(pi*u)+(-.032 if j%2 else .081)*u,(v-.5)*(.002+.064*sin(pi*u))
            a.surface(petal,5,1,0x8f6bde if j%2 else 0xd6b6fe,m@T(0,h)@R(ry=j*pi/3))
    return a


def log():
    a=Asset('nurseLog')
    m=T(0,.124)@R(rz=pi/2)
    a.cyl(.151,.176,1.47,DARK,m,seg=10,smooth=False)
    for i in range(9):
        a.cyl(.024,.035,1.39+.1*cos(i),BARK,m@R(ry=i*TAU/9)@T(.152),seg=5)
    for s in [-1,1]:
        for i,r in enumerate([.139,.12,.102,.066,.054]):
            a.cyl(r,r,.004,CUT if i%2==0 else BARK,m@T(0,s*(.736+i*.003)),seg=12)
    for i in range(7):
        a.ico(.135,0x537d34 if i%2 else 0x85a341,T(-.51+.16*i,.276,.036*sin(i))@S(1,.44,.83))
    a.tube([(-.27,.2,0),(-.38,.36,.07),(-.42,.471,.131)],[.074,.052,.027],DARK,rseg=6)
    return a


BUILDERS=dict(elderOak=elder,shelfStump=stump,mossBank=lambda:bank(False),
              frostBank=lambda:bank(True),wildIris=iris,nurseLog=log)
