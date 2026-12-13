"""Articulated stag and the weathered remains of a long-tailed dragon. +X forward."""
from math import sin, cos, pi
from lib import Asset, T, R, S, TAU

BONE, SHADE, IVORY, CAVITY = 0xe4cba3, 0xb5946e, 0xffefd2, 0x362921
FUR, DEEP, PALE, BLACK = 0xfff8ef, 0xa57459, 0xffe6bf, 0x2e211e


def oval(a, p, radii, c, m=None, flag='', seg=12):
    a.sphere(1,c,(T() if m is None else m)@T(*p)@S(*radii),seg=seg,rings=8,flag=flag)


def fossil():
    a=Asset('skeleton')
    # Individual vertebrae, paired transverse processes and a curved tapering tail.
    spine=[]
    for j in range(32):
        x=3.42-.342*j+.00385*j*j
        y=.18+1.19*max(0,1-((j-8)/11.3)**2)+.052*cos(.8*j)
        z=.12*sin(j*.63)+max(0,j-14)*.079*sin((j-14)*.287)
        spine.append((x,y,z))
    for j,(x,y,z) in enumerate(spine):
        r=.188 if j<14 else .18-.008*(j-14)
        m=T(x,y,z)
        if j:
            a.tube([spine[j-1],spine[j]],r*.684,SHADE,rseg=7)
        oval(a,(0,0,0),(r*1.016,r*.86,r),BONE,m,seg=9)
        a.tube([(0,.18*r,0),(-.041,r*1.35,0),(-.122,r*2.26,0)],[.51*r,.335*r,.058*r],BONE,m,rseg=6)
        for s in [-1,1]:
            a.tube([(0,0,0),(.01,.032,s*r*1.51)],[.44*r,.193*r],IVORY,m,rseg=5)
            if 4<=j<=13:
                w=.72+.34*sin(pi*(j-4)/9)
                pts=[]
                for k in range(11):
                    t=k/10
                    pts.append((x-.23*t+.071*sin(t*pi),y*(1-t**1.8)-.092*t,z+s*(.119+w*sin(t*2.55))))
                a.tube(pts,[.089-.052*k/10 for k in range(11)],BONE if j%3 else 0xd4b68b,rseg=7)
    # Splayed limbs and folded wing fingers.
    for s in [-1,1]:
        def limb(pts,width):
            pts=[(x,y,z*s) for x,y,z in pts]
            for i,(start,end) in enumerate(zip(pts,pts[1:])):
                r=width*(1-.16*i)
                mid=tuple((x+y)/2 for x,y in zip(start,end))
                a.tube([start,mid,end],[r*.94,r*.62,r],BONE,rseg=8)
                oval(a,start,(r*1.14,r*1.12,r*1.2),SHADE,seg=9)
        limb([(1.72,1.13,.25),(2.19,.37,1.16),(2.98,.135,1.34)],.124)
        limb([(-.42,.95,.22),(-.96,.48,1.19),(-1.71,.126,1.37),(-1.37,.069,1.62)],.146)
        limb([(1.27,1.25,.32),(.68,.57,1.52),(1.41,.147,2.45)],.139)
        for j in range(4):
            limb([(1.41,.147,2.45),(.29+.19*j,.141,2.06+.35*j),(-1.125+.33*j,.096,1.91+.509*j),
                  (-2.65+.691*j,.022,1.75+.71*j)],.063)
            limb([(2.98,.135,1.34),(3.21,.119,1.12+.137*j),(3.46,.048,1.04+.18*j)],.058)
    # Skull, layered brow ridges, nasal openings, teeth and growth rings on horns.
    oval(a,(3.81,.671,0),(.674,.493,.562),BONE,seg=22)
    oval(a,(4.43,.544,0),(.71,.259,.388),BONE,seg=20)
    oval(a,(4.93,.523,0),(.302,.21,.326),0xd0b08b)
    for s in [-1,1]:
        m=T(4.09,.764,s*.481)@R(ry=s*.31)
        oval(a,(0,0,0),(.225,.196,.056),CAVITY,m)
        a.torus(.209,.041,IVORY,m@S(1.18,.997,1),seg=18,rseg=6)
        a.tube([(4.41,.766,s*.403),(4.12,1.01,s*.517),(3.76,1.062,s*.48),(3.37,1.23,s*.711)],
               [.069,.117,.106,.013],BONE,rseg=9)
        a.tube([(3.54,.593,s*.325),(3.849,.37,s*.538),(4.33,.447,s*.369)],[.141,.101,.076],IVORY,rseg=8)
        oval(a,(4.999,.606,s*.256),(.126,.059,.057),CAVITY)
        a.tube([(3.679,.41,s*.337),(3.971,.154,s*.341),(4.51,.083,s*.245),(5.04,.104,s*.17),(5.166,.121,0)],
               [.134,.117,.081,.072,.058],BONE,rseg=9)
        for i in range(10):
            h=.239 if i in (1,8) else .102+.043*cos(i*3)
            x=4.113+i*.107
            a.cyl(.042,.003,h,IVORY,T(x,.39-h/2,s*(.327-.008*i))@R(rz=-.146),seg=7)
            a.cyl(.003,.029,.107,IVORY,T(x+.043,.172,s*(.293-.011*i)),seg=6)
        def horn(t):
            return (3.613-.945*t,1.007+.75*t+.118*sin(t*TAU),s*(.295+.637*t-.15*sin(t*TAU)))
        a.tube([horn(i/16) for i in range(17)],[.177*(1-i/16)+.003 for i in range(17)],SHADE,rseg=10)
        for i in range(10):
            t=.043+i*.066
            a.tube([horn(t),horn(t+.021)],.191*(1-t),BONE,rseg=10)
    return a


def body():
    a=Asset('stagBody')
    oval(a,(0,.372,0),(.253,.121,.103),FUR,flag='t',seg=22)
    oval(a,(-.158,.372,0),(.123,.138,.109),FUR,flag='t',seg=16)
    oval(a,(.151,.374,0),(.112,.143,.093),FUR,flag='t',seg=16)
    oval(a,(.014,.308,0),(.183,.069,.088),PALE)
    oval(a,(0,0,0),(.069,.025,.035),PALE,T(-.285,.405,0)@R(rz=-.32))
    for side in [-1,1]:
        for j in range(2):
            for i in range(7):
                x=-.205+.048*i+.009*j
                y=.39+.032*j+.008*sin(i*3)
                z=max(.103*max(0,1-(x/.253)**2-((y-.372)/.121)**2)**.5,
                      .109*max(0,1-((x+.158)/.123)**2-((y-.372)/.138)**2)**.5)
                a.ico(.012,IVORY,T(x,y,side*(z-.001))@S(1.37,.79,.52))
    return a


def head():
    # Pivot at the shoulder, allowing the muzzle to drop independently of the body.
    a=Asset('stagHead')
    a.tube([(0,0,0),(.051,.092,0),(.102,.206,0),(.14,.253,0)],
           [.093,.071,.053,.061],FUR,rseg=14,flag='t')
    a.tube([(.072,-.017,0),(.105,.092,0),(.148,.206,0)],[.032,.029,.012],PALE,rseg=8)
    oval(a,(.158,.257,0),(.099,.078,.064),FUR,flag='t',seg=18)
    a.tube([(.177,.253,0),(.242,.23,0),(.287,.213,0)],[.056,.043,.03],FUR,rseg=12,flag='t')
    oval(a,(.282,.211,0),(.023,.019,.033),BLACK)
    oval(a,(.238,.197,0),(.045,.013,.029),PALE)
    for s in [-1,1]:
        oval(a,(.19,.268,s*.056),(.017,.016,.011),BLACK)
        a.ico(.0045,0xffffff,T(.196,.274,s*.065))
        m=T(.111,.294,s*.039)@R(rx=s*.816,rz=.44)
        oval(a,(0,.051,0),(.026,.067,.029),FUR,m,flag='t')
        oval(a,(.019,.054,0),(.011,.051,.019),0xd09080,m)
        a.tube([(.126,.305,s*.025),(.113,.354,s*.056),(.07,.414,s*.108),(.019,.476,s*.133),(-.028,.55,s*.15)],
               [.017,.015,.012,.008,.001],0xb18152,rseg=8)
        for x,y,z in [(.113,.354,.056),(.07,.414,.108),(.019,.476,.133)]:
            a.tube([(x,y,s*z),(x+.038,y+.028,s*(z+.034)),(x+.068,y+.094,s*(z+.039))],
                   [.011,.008,.001],0xf1d398,rseg=6,flag='g0.21')
    return a


def segment(upper):
    a=Asset('stagUpper' if upper else 'stagShin')
    r=.051 if upper else .019
    a.tube([(0,0,0),(0,-.057,0),(0,-.135,0),(0,-.18,0)],
           [r,r*.91,.021 if upper else .012,.019 if upper else .014],FUR if upper else DEEP,rseg=9,flag='t' if upper else '')
    oval(a,(0,-.18,0),(.021,.023,.019) if upper else (.015,.015,.015),DEEP)
    return a


def hoof():
    a=Asset('stagHoof')
    for s in [-1,1]:
        oval(a,(.011,.018,s*.009),(.028,.018,.011),BLACK,seg=9)
    return a


BUILDERS=dict(skeleton=fossil,stagBody=body,stagHead=head,stagUpper=lambda:segment(True),
              stagShin=lambda:segment(False),stagHoof=hoof)
