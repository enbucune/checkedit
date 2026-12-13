"""Karst formations and the sunken sanctuary. Local +Y up, +Z toward entrance."""
from math import cos, sin, pi
from random import Random
from lib import Asset, T, R, S, TAU

SLATE, ASH, JADE = 0x293849, 0x78888b, 0x276260
GOLD, BRONZE, LIGHT = 0xf2be57, 0xa26732, 0xffe7a6


def gem(a, m, color=0xffffff, flag='g0.9'):
    a.lathe([(.39,-.17),(.53,.05),(.47,.69),(.33,.8),(.01,1)],color,m,seg=6,smooth=False,flag=flag)


def entrance():
    a=Asset('karstGate')
    rng=Random(201)
    for layer in range(3):
        for i in range(15):
            t=pi*i/14
            radius=3.01+.41*layer+rng.uniform(-.19,.19)
            m=T(radius*cos(t),radius*sin(t),-.97*layer)@R(rz=t)
            a.ico(1,rng.choice([0x524f4b,0x716c60,0x837f70,0x655d50]),
                  m@R(ry=rng.random())@S(.81+.24*layer,1.05,1.32),sub=2)
            if layer==0:
                a.ico(.55,0x918b79,m@T(.08,0,.79)@S(.73,1.04,.52))
    a.surface(lambda u,v:(2.78*cos(pi*u),-.35+3.15*v*sin(pi*u),-.16),32,1,0x05060a)
    a.ico(1,0x55504b,T(0,1,-3.3)@S(4.6,3.75,2.22),sub=2)
    for i in range(17):
        x=(i-8)*.23
        a.cyl(.16,.008,rng.uniform(.43,.96),0x998e76,T(x,2.29-.14*x*x,.35),seg=6)
    for side in [-1,1]:
        for i in range(9):
            a.ico(.36+rng.random()*.42,0x72685a,T(side*rng.uniform(2.1,3.5),-.3,rng.uniform(.4,1.56))@S(1,2.6,1.1))
        m=T(side*2.12,0,1.23)
        a.cyl(.21,.38,1.74,SLATE,m@T(0,-.47),seg=8)
        for h in [.34,.46,1.02]:
            a.cyl(.26,.25,.084,BRONZE,m@T(0,h),seg=8)
        a.cyl(.167,.193,.61,JADE,m@T(0,.74),seg=8)
        gem(a,m@T(0,1.05)@S(.36,.58,.36),LIGHT,'g1')
        for j in range(3):
            a.torus(.224,.015,GOLD,m@T(0,1.13+j*.096)@R(rx=pi/2),seg=12,rseg=5)
    return a


def calcite():
    a=Asset('flowstone')
    for i in range(5):
        m=R(ry=i*2.4)@T(.24 if i else 0)@S(.47,.32+.10*i,.47) if i else S(.83,1,.83)
        a.lathe([(.54,-.17),(.49,.05),(.35,.17),(.28,.29),(.18,.58),(.12,.71),(.018,1)],
                [0xf8eccf,0xccc0ac,0xe7dcc4][i%3],m,seg=7,smooth=False)
    return a


def cluster():
    a=Asset('prismBed')
    for i in range(9):
        m=R(ry=2.4*i)@T(.32 if i else 0)@R(rz=-.21-.095*i if i else 0)
        h=1.8 if not i else .91+.39*sin(i*2)
        gem(a,m@S(.54,h,.54),[0xffffff,0xb7d4f7,0xd3fff6][i%3])
        a.ico(.41,SLATE,m@T(0,-.11)@S(1,1.31,1))
    return a


def lantern():
    a=Asset('votive')
    for r,y,h,c in [(.81,-.37,1.32,SLATE),(.72,.36,.17,BRONZE),(.58,.54,.19,JADE),
                    (.37,1.52,1.84,SLATE),(.46,2.4,.14,GOLD),(.71,2.55,.18,JADE),(.63,3.59,.12,GOLD)]:
        a.cyl(r*.94,r,h,c,T(0,y),seg=8,smooth=False)
    for i in range(8):
        m=R(ry=i*pi/4)
        a.box(.054,1.65,.041,BRONZE,m@T(0,1.52,.337))
        a.cyl(.044,.058,.98,BRONZE,m@T(.539,3.09),seg=6)
        a.tube([(.39,3.88,0),(.62,3.78,0),(.88,3.84,0)],.047,GOLD,m,rseg=5)
    gem(a,T(0,2.76)@S(.71,.77,.71))
    a.lathe([(.85,3.67),(.855,3.74),(.43,3.81),(.165,4.11),(.01,4.22)],JADE,seg=8,smooth=False)
    a.sphere(.12,GOLD,T(0,4.19),seg=10,rings=6)
    return a


def shrine():
    a=Asset('lotusSanctum')
    for i in range(5):
        r=4.04-.32*i
        y=.34*i
        a.cyl(r-.085,r,.36,SLATE if i%2==0 else JADE,T(0,y+.16),seg=24,smooth=False)
        a.cyl(r,r,.055,BRONZE,T(0,y+.295),seg=24)
        for j in range(24):
            m=R(ry=(j+.5)*TAU/24)
            a.box(.134,.134,.035,GOLD,m@T(0,y+.139,r*.975)@R(rz=pi/4))
    a.cyl(4,4.34,2.6,SLATE,T(0,-1.29),seg=24)
    a.lathe([(1.68,1.69),(1.61,1.88),(1.06,2.05),(1.51,2.36)],GOLD,seg=24)
    for layer in range(3):
        def petal(u,v):
            w=(2*v-1)*sin(pi*u)**.76
            return .51*w,2.03+(.43+.51*layer)*u+.115*w*w+.29*u**4,.37+u*(2.03-.48*layer)-.115*w*w
        for i in range(12):
            m=R(ry=(i+.5*layer)*pi/6)
            a.surface(petal,8,4,[BRONZE,GOLD,0xffdb84][layer],m,thick=.035)
            a.tube([petal(j/8,.5) for j in range(9)],.018,LIGHT,m,rseg=4)
    gem(a,T(0,2.81)@S(1.71,2.96,1.71))
    for r,c in [(2.33,GOLD),(2.16,JADE),(1.85,GOLD)]:
        a.torus(r,.067,c,T(0,4.45,-.98),seg=64,rseg=8)
    for i in range(24):
        m=T(0,4.45,-.98)@R(rz=i*pi/12)
        a.box(.204,.204,.135,GOLD,m@T(0,2.17)@R(rz=pi/4),.022)
        a.ico(.092,0xffffff,m@T(0,2.17,.092),flag='g0.9')
        a.cyl(.009,.131,.68 if i%3==0 else .31,BRONZE,m@T(0,2.48),seg=5)
    for side in [-1,1]:
        a.tube([(side*1.58,1.68,-1),(side*1.88,2.49,-1),(side*2.09,3.53,-1)],.124,BRONZE,rseg=8)
    return a


BUILDERS=dict(karstGate=entrance,flowstone=calcite,prismBed=cluster,votive=lantern,lotusSanctum=shrine)
