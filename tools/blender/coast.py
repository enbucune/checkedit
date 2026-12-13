"""Fishing ports, river crossings and villages. Local axis +Y up, bows face +X."""
from math import sin, cos, pi
from lib import Asset, T, R, S, TAU

WOOD, OAK, RED, IRON = 0x633925, 0xb47946, 0xad3829, 0x314354
BRASS, LIGHT, STONE, LINEN = 0xe4aa46, 0xffdd85, 0x97897d, 0xffedc9


def rail(a, radius, y, height, n, col):
    for i in range(n):
        a.cyl(.012,.014,height,col,R(ry=i*TAU/n)@T(radius,y+height/2),seg=5)
    for level in [.45,1]:
        a.torus(radius,.014,col,T(0,y+height*level)@R(rx=pi/2),seg=n,rseg=5)


def window(a,m,w,h):
    a.box(w+.04,h+.04,.055,WOOD,m,.009)
    a.box(w,h,.018,LIGHT,m@T(0,0,.03),flag='g0.8')
    a.box(.017,h,.025,WOOD,m@T(0,0,.045))
    a.box(w,.015,.025,WOOD,m@T(0,0,.045))
    a.box(w+.08,.029,.115,STONE,m@T(0,-h/2-.02,.02))


def beacon():
    a=Asset('beacon')
    a.cyl(.575,.78,1.08,STONE,T(0,.26),seg=16)
    for k in range(5):
        r=.755-.041*k
        for j in range(16):
            m=R(ry=(j+k*.5)*TAU/16)@T(0,k*.16+.08,r)
            a.box(.39*r,.157,.072,[0xa69885,0x92857a,0x877c74][(j+2*k)%3],m,.007)
    for lo,hi,c in [(.8,1.63,0xfff1ce),(1.63,2.17,RED),(2.17,3.1,0xfff1ce)]:
        a.cyl(.52-hi*.067,.52-lo*.067,hi-lo,c,T(0,(lo+hi)/2),seg=24)
    for y,r,c in [(.8,.61,IRON),(.87,.505,STONE),(3.04,.376,IRON),(3.11,.50,IRON),(3.17,.51,RED),(3.66,.39,IRON)]:
        a.cyl(r,r,.064,c,T(0,y),seg=24)
    for j in range(8):
        window(a,R(ry=j*pi/2)@T(0,1.15+j*.232,.44-j*.0155),.105,.19)
    rail(a,.47,3.2,.245,16,IRON)
    a.cyl(.285,.285,.45,LIGHT,T(0,3.425),seg=12,flag='g1.0')
    for i in range(12):
        a.cyl(.017,.017,.45,IRON,R(ry=i*TAU/12)@T(.286,3.425),seg=6)
    a.lathe([(.425,3.675),(.424,3.72),(.294,3.77),(.17,3.93),(.04,4.01)],RED,seg=24)
    a.sphere(.062,BRASS,T(0,4.016),seg=10,rings=6)
    a.cyl(.002,.018,.236,IRON,T(0,4.15),seg=6)
    return a


def pier():
    a=Asset('pier')
    for z in [-.2,.2]:
        a.box(3,.11,.085,WOOD,T(0,.167,z))
        for x in [-1.35,-.45,.45,1.35]:
            m=T(x,0,z)
            a.cyl(.055,.073,1.05,WOOD,m@T(0,-.07),seg=10)
            a.cyl(.049,.049,.008,OAK,m@T(0,.457),seg=10)
            for y in [.33,.352,.374]:
                a.torus(.062,.011,0xe1bb79,m@T(0,y)@R(rx=pi/2),seg=10,rseg=4)
        for x in [-.9,0,.9]:
            a.tube([(x-.45,.365,z),(x-.225,.317,z),(x,.302,z),(x+.225,.317,z),(x+.45,.365,z)],.009,0xd0a569,rseg=5)
    for i in range(25):
        x=(i-12)*.12
        a.box(.115,.071,.565+.017*cos(i),[0xa36b42,0xaf8053,0xbd8c58,0x976941][i%4],T(x,.25),.004)
        for z in [-.17,.17]:
            a.cyl(.009,.009,.005,IRON,T(x,.286,z),seg=5)
    for r in [.047,.068,.089,.11]:
        a.torus(r,.011,0xe4b679,T(-1.14,.30)@R(rx=pi/2),seg=14,rseg=4)
    for x in [.13,.33]:
        a.cyl(.012,.012,.65,WOOD,T(x,.022,.312),seg=6)
    for i in range(5):
        a.box(.225,.025,.036,OAK,T(.23,.255-.119*i,.315))
    return a


def crossing():
    a=Asset('stoneSpan')
    # The scene stretches X to the actual length of each crossing.
    a.box(1,.14,1.04,STONE,T(0,.49))
    for i in range(32):
        a.box(.0306,.025,.94,[0xcbba9b,0xb9af9c,0xc5b8a6][i%3],T((i-15.5)/32,.57))
    for x in [-.45,-.15,.15,.45]:
        a.box(.049,1.15,.94,0x84796d,T(x,-.115))
        a.box(.066,.11,1.04,STONE,T(x,.36))
        a.box(.058,.11,1.01,0x615b54,T(x,.015))
    for side in [-1,1]:
        z=side*.49
        for x in [-.3,0,.3]:
            for i in range(15):
                t=(i+.5)*pi/15
                m=T(x,.072,z)@S(.32,1,1)@R(rz=t-pi/2)@T(0,.395)
                a.box(.082,.104,.1,0xc4ad8d if i%2 else STONE,m,.005)
            a.surface(lambda u,v:(x+.132*cos(u*pi),.072+.39*sin(pi*u)+v*(.47-.39*sin(pi*u)),z),16,1,0x847566)
        for h in [.615,.774,.985]:
            a.box(1,.042,.066,RED if h>.7 else STONE,T(0,h,z))
        for i in range(25):
            x=(i-12)*.0375
            if i%4:
                a.box(.004,.35,.035,RED,T(x,.801,z))
                continue
            a.box(.013,.435,.092,RED,T(x,.825,z))
            a.box(.016,.034,.114,BRASS,T(x,1.039,z))
            if i in [0,24]:
                a.box(.016,.173,.146,LIGHT,T(x,1.14,z),flag='g0.85')
                a.cyl(.007,.142,.105,IRON,T(x,1.277,z)@S(.101,1,1),seg=6)
    return a


def junk():
    a=Asset('coaster')
    def hull(u,v):
        # Elliptical sections narrowing sharply towards the bow.
        w=(.185+.118*sin(pi*u))*(1-u**5)
        return (-.7+1.57*u, -.145+.37*v+.12*u**6+.043*(1-u)**6,w*(.58+.42*v))
    for s in [-1,1]:
        m=S(1,1,s)
        for j,c in enumerate([IRON,WOOD,OAK,WOOD]):
            a.surface(lambda u,v:hull(u,(j+v)*.25),16,1,c,m)
        a.tube([hull(i/16,1) for i in range(17)],.018,BRASS,m,rseg=5)
        a.surface(lambda u,v:(.69-3.08*u,.011,s*(.06+u*(.72+.14*v)+.022*sin(16*u))),15,1,0xe0f4f4)
    a.surface(lambda u,v:(hull(u,1)[0],hull(u,1)[1],(2*v-1)*hull(u,1)[2]),16,1,0xc59660)
    a.surface(lambda u,v:(hull(u,0)[0],hull(u,0)[1],(2*v-1)*hull(u,0)[2]),16,1,IRON)
    a.surface(lambda u,v:(-.7,hull(0,u)[1],(2*v-1)*hull(0,u)[2]),4,1,WOOD)
    a.box(.365,.206,.34,LINEN,T(-.455,.34))
    a.box(.432,.053,.412,RED,T(-.455,.465),.012)
    for s in [-1,1]:
        for x in [-.55,-.373]:
            window(a,T(x,.345,.169*s)@R(ry=pi if s<0 else 0),.082,.07)
    for x,w,h in [(.066,.84,.96),(.505,.475,.56)]:
        y=.51 if x<.2 else .445
        a.cyl(.014,.025,y+h-.086,WOOD,T(x,(y+h+.364)/2),seg=9)
        def sail(u,v):
            return x-.024+.14*sin(pi*u)*sin(pi*v),y+h*v+.037*cos(TAU*u),w*(u-.5)*(1-.25*v)
        a.surface(sail,12,8,0xfff9ed,flag='t')
        for j in range(6):
            a.tube([sail(i/10,j/5) for i in range(11)],.008,OAK,rseg=4)
        for s in [-1,1]:
            a.tube([(x, y+h+.108,0),(x-.23,.233,s*.212)],.005,WOOD,rseg=4)
        a.sphere(.027,BRASS,T(x,y+h+.14),seg=8,rings=5)
    return a


BUILDERS = dict(beacon=beacon, pier=pier, stoneSpan=crossing, coaster=junk)


def mill():
    a=Asset('mill')
    a.cyl(.42,.692,2.32,LINEN,T(0,1.04),seg=20)
    for j in range(3):
        for i in range(16):
            m=R(ry=(i+j*.5)*pi/8)@T(0,.029+.105*j,.677-.012*j)
            a.box(.254,.10,.055,STONE if i%3 else 0x807268,m,.006)
    for y in [.3,1.08,1.99,2.19]:
        r=.697-.117*y
        a.cyl(r+.018,r+.019,.047,WOOD,T(0,y),seg=20)
    for i in range(10):
        m=R(ry=i*TAU/10)
        a.tube([(0,.32,.65),(0,2.2,.427)],.024,WOOD,m,rseg=5)
        if i not in [0,9]:
            window(a,m@R(ry=pi/10)@T(0,1.45,.501),.125,.21)
    for j in range(5):
        r=.598-j*.105
        a.cyl(r-.137 if j<4 else .022,r,.151,RED if j%2 else 0x8c3526,T(0,2.27+j*.118),seg=20)
    a.sphere(.055,BRASS,T(0,2.9),seg=10,rings=6)
    a.cyl(.078,.079,.39,WOOD,T(0,2.05,.553)@R(rx=pi/2))
    a.box(.302,.594,.086,WOOD,T(0,.321,.651),.014)
    for i in range(5):
        a.box(.046,.513,.021,OAK,T((i-2)*.05,.32,.697))
    for y in [.15,.49]:
        a.box(.25,.031,.016,IRON,T(0,y,.712))
    for i in range(2):
        a.box(.412,.102,.16,STONE,T(0,.024-i*.06,.74+i*.14),.012)
    return a


def rotor():
    a=Asset('rotor')
    for i in range(4):
        m=R(rz=i*pi/2)
        a.box(.052,1.512,.051,WOOD,m@T(0,.765),.005)
        a.box(.025,1.098,.028,OAK,m@T(.322,.93))
        for j in range(8):
            a.box(.37,.021,.032,OAK,m@T(.152,.405+j*.152,.018))
        a.surface(lambda u,v:(.022+.29*u,.405+v*1.064,.012-.038*sin(pi*u)*sin(7*pi*v)**2),
                  4,28,LINEN,m)
        a.tube([(0,.18,.035),(.325,.402,.035)],.008,WOOD,m,rseg=4)
    a.cyl(.101,.12,.164,IRON,T(0,0,.015)@R(rx=pi/2))
    a.sphere(.069,BRASS,T(0,0,.093),seg=10,rings=6)
    return a


def camp():
    a=Asset('nomad')
    for i in range(12):
        m=R(ry=i*pi/6)
        def cloth(u,v):
            angle=(u-.5)*pi/6
            r=.7*(1-v)+.029*v-.058*sin(pi*v)*sin(pi*u)
            return r*sin(angle),.764*v-.026,r*cos(angle)
        if i:
            a.surface(cloth,5,6,0xfdfaf3 if i%2 else 0xe2cdb1,m,flag='t')
            for j,c in [(.124,RED),(.185,BRASS),(.714,RED)]:
                a.surface(lambda u,v:cloth(u,j+.032*v),5,1,c,m@S(1.009,1,1.009))
        a.tube([cloth(0,0),cloth(0,1)],.009,WOOD,m,rseg=5)
        a.cyl(.012,.017,.135,WOOD,m@T(0,.016,.733),seg=5)
        a.tube([(0,.081,.614),(0,.069,.733)],.006,OAK,m,rseg=4)
    a.cyl(.015,.024,1.015,WOOD,T(0,.454),seg=8)
    a.sphere(.038,BRASS,T(0,.964),seg=8,rings=5)
    a.cyl(.629,.629,.028,0x713c26,T(0,.035),seg=12)
    a.box(.26,.019,.45,RED,T(0,.058,.478))
    for z in [.32,.37,.624,.671]:
        a.box(.26,.005,.012,BRASS,T(0,.07,z))
    return a


def greens():
    a=Asset('greens')
    a.box(4,.099,.345,0x805736,T(0,.007),.036)
    for i in range(13):
        m=T((i-6)*.3,.042,.036*cos(i*pi))@R(ry=i*2.4)
        for j in range(7):
            h=.12+.015*j+.027*sin(i)
            a.surface(lambda u,v:((v-.5)*(.003+.108*sin(pi*u)),u*h+.042*sin(pi*u),u*(.163-j*.018)),
                      4,1,0xe0e5b4 if j<4 else 0xfff9d5,m@R(ry=j*2.4),flag='t')
        a.ico(.067,0xfffccf,m@T(0,.148)@S(1,1.35,1),flag='t')
    return a


BUILDERS.update(mill=mill,rotor=rotor,nomad=camp,greens=greens)
