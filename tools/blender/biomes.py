"""Wetlands, reefs and flowering uplands. Local Y up, swimming animals face +X."""
from math import sin, cos, pi
from lib import Asset, T, R, S, TAU

IVORY, BARK, LEAF, GOLD = 0xfff8df, 0x574037, 0x45834d, 0xffbf3e


def pad(a, m):
    def fan(u,v):
        t=.21+u*5.87
        r=(.006+.337*v)*(1+.033*sin(7*t))
        return r*cos(t), .013+.022*v*v+.011*sin(t*5)*v, r*sin(t)
    a.surface(fan,24,3,0x388b52,m)
    for j in range(10):
        a.tube([fan(j/10,k/3) for k in range(4)],[.006,.004,.003,.001],0x8aba5f,m,rseg=3,caps=False)


def lilypad():
    a=Asset('lilypad')
    pad(a,T())
    return a


def lotus():
    a=Asset('lotus')
    pad(a,T(.217,0,.093)@R(ry=.35))
    a.tube([(0,-.078,0),(.017,.111,0),(0,.218,0)],[.017,.012,.014],LEAF,rseg=6)
    for n,length,h,width,col,flag in [(9,.21,.081,.068,0xffffff,'t'),(7,.147,.147,.055,0xfff7fa,'t'),(5,.081,.135,.043,0xffe1e6,'')]:
        def petal(u,v):
            w=(2*v-1)*(.024+sin(pi*u)**.79)
            return (.012+length*u,.209+h*u*u+.055*sin(pi*u)+.026*w*w,width*w)
        for i in range(n):
            a.surface(petal,5,2,col,R(ry=i*TAU/n+n),flag=flag)
    a.cyl(.046,.028,.065,GOLD,T(0,.26),seg=10)
    for i in range(10):
        a.ico(.012,0xffdf62,R(ry=i*TAU/10)@T(.04,.298),flag='g0.18')
    return a


def toadstool():
    a=Asset('bigshroom')
    a.tube([(0,-.25,0),(.04,.21,0),(.17,1.18,.042),(.09,2.04,0),(.05,2.64,0)],
           [.48,.339,.221,.171,.249],0xefe4cc,rseg=12)
    a.lathe([(.38,1.811),(.26,1.923),(.176,2.115)],IVORY,T(.1),seg=14)
    a.lathe([(.18,2.344),(.75,2.413),(1.34,2.532)],0xffdcac,T(.05),seg=24,flag='g0.22')
    for i in range(24):
        a.tube([(.2,2.333,0),(.72,2.39,0),(1.331,2.523,0)],[.023,.039,.017],0xc78e61,T(.05)@R(ry=TAU*i/24),rseg=3)
    def cap(u,v):
        t=u*TAU
        r=1.364*cos(1.569*v)*(1+.032*cos(t*5))
        return .05+r*sin(t),2.53+.919*sin(1.569*v),r*cos(t)
    a.surface(cap,24,8,0xffffff,flag='t',wrap_u=True)
    for j,n in enumerate([12,7,3]):
        for i in range(n):
            u=(i+.1*j)/n
            v=.173+j*.286+.052*sin(i*3.9)
            a.ico(.112+.047*cos(i*2),IVORY,T(*cap(u,v))@R(ry=u*TAU)@R(rx=-v*1.57)@S(1,1,.47),flag='g0.38')
    return a


def tree(flowering):
    a=Asset('sakura' if flowering else 'deadtree')
    a.tube([(0,-.23,0),(.03,.29,0),(.13,.67,0),(-.11,1.31,0),(.12,1.89,0)],
           [.232,.148,.11,.07,.026],BARK,rseg=8)
    for j in range(6):
        m=R(ry=j*2.4)
        a.tube([(.07,.29,0),(.24,.103,0),(.51,-.072,.045)],[.092,.064,.016],0x44302a,m,rseg=5)
        y=.72+.139*j
        r=.77-.068*j
        a.tube([(0,y-.14,0),(.22,y+.093,.04),(r*.79,y+.32,.086),(r,y+.64,0)],[.081,.058,.035,.009],BARK,m,rseg=6)
        a.tube([(r*.79,y+.32,.086),(r+.17,y+.471,.15),(r+.23,y+.49,.21)],[.034,.021,.004],BARK,m,rseg=4)
        if flowering:
            for k in range(6):
                n=m@T(r,y+.64,0)@R(ry=k*2.4)@T(.247,.052*k)
                a.ico(.355-.021*k,[0xd46992,0xf099b5,0xffb9d0,0xffd4e2,0xffd0df,0xffebf0][k],n@S(1,.73,1))
            for k in range(7):
                a.ico(.058,0xffdcec,m@T(r+.38*cos(k),y+.64+.055*sin(k*2),.36*sin(k)))
        else:
            for k in range(3):
                x=r*.79+k*.052
                a.tube([(x,y+.32+k*.027,.086),(x-.03,y+.16,.111),(x+.01,y-.19+.131*cos(j+k),.106)],
                       [.034,.028,.003],0x789153 if k%2 else 0x52653b,m,rseg=4)
    return a


def crystal():
    a=Asset('crystal')
    for i in range(9):
        m=R(ry=i*2.4)@T(.314 if i else 0)@R(rz=-(.32+.274*cos(i)) if i else 0)
        h=2.17 if not i else .51+.103*i
        r=.233 if not i else .112+.043*sin(i)
        a.lathe([(r,-.17),(r,.07),(r*.94,h*.68),(r*.81,h*.823),(.002,h)],0xffffff,m,seg=6,smooth=False,flag='t')
        a.lathe([(r*.821,h*.823),(r*.755,h*.845)],0xc5efff,m,seg=6,flag='g0.4')
        a.ico(.23,0x5b526e,m@T(0,.01)@S(1,.72,1))
    return a


def coral():
    a=Asset('reefcoral')
    a.ico(.335,0xffefe8,T(0,.049)@S(1,.63,1),flag='t')
    for i in range(5):
        h=.47+.091*(i%4)
        m=R(ry=i*2.4)
        a.tube([(.078,-.18,0),(.24,.19,.01),(.32,.38,0),(.359,h,.044)],
               [.083,.061,.046,.029],0xffffff,m,rseg=5,flag='t')
        for s in [-1,1]:
            a.tube([(.24,.19,.01),(.441,.32,s*.13),(.53,h*.84,s*.15)],
                   [.048,.032,.023],0xffedda,m,rseg=4,flag='t')
            a.ico(.035,IVORY,m@T(.53,h*.84,s*.15),flag='g0.24')
        a.ico(.047,IVORY,m@T(.359,h,.044),flag='g0.24')
    return a


BUILDERS=dict(lilypad=lilypad,lotus=lotus,bigshroom=toadstool,sakura=lambda:tree(True),
              deadtree=lambda:tree(False),crystal=crystal,reefcoral=coral)


def fish():
    a=Asset('fish')
    a.sphere(1,0xffffff,S(.193,.102,.056),seg=16,rings=9,flag='t')
    for side in [-1,1]:
        a.sphere(1,0x222331,T(.132,.022,side*.04)@S(.018,.018,.009),seg=8,rings=5)
        a.ico(.005,IVORY,T(.139,.029,side*.047))
        a.ico(1,0xffdaa6,T(.023,-.039,side*.071)@R(ry=side*.55)@S(.065,.012,.028))
    for x in [-.079,.063]:
        def stripe(u,v):
            px=x+.024*(2*v-1)+.009*sin(TAU*u)
            r=(1-(px/.193)**2)**.5
            return px,.104*r*cos(TAU*u),.058*r*sin(TAU*u)
        a.surface(stripe,16,3,IVORY,wrap_u=True)
    for side in [-1,1]:
        a.surface(lambda u,v:(-.153-.159*u+.051*u*v,side*(.011+.087*u)*(1-.99*v),.006*sin(pi*v)),4,3,0xffdfbc,flag='t')
    a.surface(lambda u,v:(-.124+.16*u,.093+.066*sin(pi*u)*v-.028*(1-u),.004*v),6,1,GOLD)
    return a


def turtle():
    a=Asset('turtle')
    a.sphere(1,0x7b9e4d,T(0,.061)@S(.27,.098,.211),seg=16,rings=8)
    a.sphere(1,0x52452c,T(0,.094)@S(.284,.142,.228),seg=16,rings=8)
    for i in range(10):
        angle=i*TAU/10
        a.ico(1,[0x936639,0xb58945,0x837439][i%3],
              T(.183*cos(angle),.175,.143*sin(angle))@R(ry=-angle)@R(rz=-.52)@S(.102,.035,.061))
    for x in [-.11,0,.11]:
        a.cyl(.068,.071,.022,0xb5974b,T(x,.24-x*x*1.6)@R(rz=-x*2)@S(.98,1,1.4),seg=6,smooth=False)
    a.sphere(1,0x93ae63,T(.282,.091)@S(.137,.079,.074),seg=12,rings=7)
    for s in [-1,1]:
        a.ico(.016,0x191d18,T(.366,.117,s*.058))
        a.sphere(1,0x72964f,T(.092,.04,s*.249)@R(ry=s*1.08)@S(.176,.022,.065),seg=10,rings=6)
        a.sphere(1,0x7e9953,T(-.206,.043,s*.162)@R(ry=s*.52)@S(.111,.024,.057),seg=10,rings=6)
    return a


def spring():
    a=Asset('hotrock')
    for i in range(18):
        m=R(ry=i*pi/9)@T(1.696,.057)
        h=.264+.083*cos(i*3.4)
        a.ico(1,[0x635d59,0x8d8277,0x74726a][i%3],m@S(.309,h,.392),sub=2)
        a.ico(1,0xc9b799,m@T(-.105,h*.73)@S(.22,.074,.291))
        a.ico(1,0x59564f,m@T(.248,.057,.267)@S(.132,.102,.19))
    return a


BUILDERS.update(fish=fish,turtle=turtle,hotrock=spring)
