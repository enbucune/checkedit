"""Architecture for the seven peoples. Y up, +Z faces the village centre."""
from math import sin, cos, pi
from lib import Asset, T, R, S, TAU

GOLD, OAK, DARK, CREAM = 0xeab659, 0xa36c42, 0x52382c, 0xffefcf
IRON, STONE, JADE, LIGHT = 0x384659, 0x9b9184, 0x277763, 0xffce75


def band(a,y,r,c=GOLD,t=.02,m=None):
    a.torus(r,t,c,(T() if m is None else m)@T(0,y)@R(rx=pi/2),seg=20,rseg=5)


def window(a,m,r=.123,c=LIGHT):
    a.cyl(r,r,.045,c,m@R(rx=pi/2),seg=16,flag='g0.85')
    a.torus(r,.021,DARK,m@T(0,0,.023),seg=16,rseg=5)
    for angle in [0,pi/2]:
        a.box(.018,2*r,.023,GOLD,m@T(0,0,.03)@R(rz=angle))


def door(a,m):
    a.box(.39,.49,.06,DARK,m@T(0,.23),.018)
    for i in range(5):
        a.box(.067,.435,.024,OAK,m@T((i-2)*.07,.226,.041),.005)
    for y in [.104,.38]:
        a.box(.36,.026,.015,IRON,m@T(0,y,.062))
    a.ico(.023,GOLD,m@T(.112,.219,.08))
    a.box(.49,.09,.21,STONE,m@T(0,.015,.06),.016)


def treehouse():
    a=Asset('treehouse')
    a.cyl(.226,.356,2.22,DARK,T(0,.91),seg=12)
    for i in range(6):
        m=R(ry=i*pi/3)
        a.tube([(.19,.46,0),(.39,.145,0),(.62,-.112,.07)],[.119,.093,.025],OAK,m,rseg=6)
        a.tube([(.2,1.49,0),(.46,1.78,0),(.91,1.975,0)],[.081,.056,.036],OAK,m,rseg=6)
    a.cyl(1.063,.951,.139,OAK,T(0,2),seg=20)
    a.cyl(.58,.62,.79,CREAM,T(0,2.458),seg=16)
    door(a,T(0,2.071,.61))
    for i in range(1,16):
        m=R(ry=i*pi/8)
        a.cyl(.018,.022,.307,DARK,m@T(0,2.219,1.01),seg=6)
        if i%2==0:
            window(a,m@T(0,2.484,.603))
    a.tube([(1.01*sin(i*pi/16),2.372,1.01*cos(i*pi/16)) for i in range(2,31)],.024,GOLD,rseg=5)
    # Steps spiral outside the deck at the top to leave the landing accessible.
    rail=[]
    for i in range(18):
        t=(i-17)*.34
        r=.523+.649*min(1,(i/14)**3)
        y=.117+i*.113
        m=R(ry=t)
        a.box(.39,.052,.42,OAK,m@T(0,y,r),.009)
        a.cyl(.016,.019,.284,DARK,m@T(0,y+.142,r+.186),seg=5)
        rail.append(((r+.186)*sin(t),y+.284,(r+.186)*cos(t)))
    a.tube(rail,.023,OAK,rseg=6)
    for y,r,c in [(2.84,1.018,JADE),(3.204,.762,0x46945b),(3.598,.496,0x80b554)]:
        a.lathe([(r,y-.076),(r*.82,y+.085),(r*.41,y+.293),(.066,y+.65)],c,seg=16,smooth=False)
        for i in range(12):
            m=R(ry=i*pi/6)
            a.tube([(r,y-.076,0),(r*.826,y+.085,0),(r*.414,y+.293,0),(.066,y+.65,0)],.013,0xaed776,m,rseg=4)
    a.ico(.113,GOLD,T(0,4.25)@S(1,1.8,1))
    return a


def arch():
    a=Asset('elf_arch')
    for s in [-1,1]:
        pts=[(s*x,y,0) for x,y in [(1.1,-.17),(1.11,.49),(1,1.42),(.83,1.91),(.51,2.29),(0,2.61)]]
        a.tube(pts,[.19,.131,.101,.108,.083,.068],CREAM,rseg=10)
        a.tube([(x,y,.102) for x,y,z in pts],.022,GOLD,rseg=5)
        for i in range(7):
            a.ico(.116,0x448659 if i%2 else 0x93bf64,T(s*(1.04-.072*i),1.53+.116*i,.04)@R(rz=-s*.61)@S(.68,1.79,.64))
        for y in [.106,.29,1.36]:
            band(a,y,.173 if y<1 else .123,m=T(s*(1.1 if y<1 else 1)))
    a.torus(.271,.033,GOLD,T(0,2.617,.071))
    a.ico(.167,0x8ceffe,T(0,2.617,.112)@S(1,1.6,1),flag="g0.46")
    return a


def shroom():
    a=Asset('mushroom_house')
    a.lathe([(.65,-.17),(.56,.11),(.443,.715),(.627,1.12)],CREAM,seg=20)
    a.lathe([(.466,.905),(1.247,1.044)],0xe8cba9,seg=28)
    for i in range(32):
        a.tube([(.45,.88,0),(1.216,1.028,0)],.019,0xbd8e69,R(ry=i*pi/16),rseg=4)
    def cap(u,v):
        angle=u*TAU
        e=v*1.569
        return (1.25*cos(e)*sin(angle),1.045+1.06*sin(e),1.25*cos(e)*cos(angle))
    a.surface(cap,32,12,0xfff8ef,flag='t',wrap_u=True)
    for j,n in enumerate([14,10,6,1]):
        for i in range(n):
            u=(i+j*.42)/n
            v=[.134,.379,.643,.999][j]
            m=T(*cap(u,v))@R(ry=u*TAU)@R(rx=-v*1.569)
            a.sphere(.111+.035*cos(i*4),CREAM,m@S(1,1,.34),seg=9,rings=5)
    door(a,T(0,.044,.519))
    for i in range(1,8):
        window(a,R(ry=i*pi/4)@T(0,.622,.477),.106)
    return a


def dome(shell=False):
    a=Asset('shell_dome' if shell else 'sand_dome')
    y=.53 if shell else .71
    if shell:
        a.cyl(1.19,1.64,1.14,0x807d82,T(0,-.252),seg=16)
        band(a,.304,1.17,CREAM,.062)
    a.cyl(.856,.951,y+.15,0xffdbac if not shell else 0xb9dbdc,T(0,(y-.15)*.5),seg=24)
    for h in [y-.086,y]:
        band(a,h,.891,JADE if not shell else GOLD,.035)
    def roof(u,v):
        phi=u*TAU
        r=(.891+.047*cos(phi*12))*cos(v*1.569)
        return r*sin(phi),y+.82*sin(v*1.569),r*cos(phi)
    a.surface(roof,48,10,0xffffff,flag='t',wrap_u=True)
    for i in range(12):
        m=R(ry=i*pi/6)
        a.tube([roof(i/12,j/10) for j in range(11)],.019,CREAM if shell else GOLD,rseg=5)
        if i:
            window(a,m@T(0,y-.255,.903),.095,0x83efff if shell else LIGHT)
    if shell:
        a.sphere(.165,0xfffaee,T(0,1.474),flag='g0.45')
        a.sphere(.298,0x1d4059,T(0,.55,.881)@S(1,1.24,.315))
        for j in range(13):
            a.ico(.05,CREAM,T(.302*cos(pi*j/12),.545+.357*sin(pi*j/12),.94))
    else:
        door(a,T(0,.067,.923))
        a.cyl(.014,.078,.35,GOLD,T(0,1.657),seg=8)
        a.sphere(.068,GOLD,T(0,1.735),seg=10,rings=6)
    return a


BUILDERS=dict(treehouse=treehouse,elf_arch=arch,mushroom_house=shroom,shell_dome=lambda:dome(True),sand_dome=dome)


def hut():
    a=Asset('hide_hut')
    for i in range(12):
        m=R(ry=i*pi/6)
        def panel(u,v):
            theta=(u-.5)*pi/6
            r=1.217-.903*v-.07*sin(pi*v)*sin(pi*u)
            return r*sin(theta),1.41*v-.105,r*cos(theta)
        if i:
            a.surface(panel,5,5,0xfff4e1 if i%2 else 0xe9d5b9,m,flag='t')
            for y in [.183,.738]:
                a.surface(lambda u,v:panel(u,y+.042*v),5,1,0x903c26,m@S(1.01,1,1.01))
        a.tube([panel(0,0),panel(0,1),(.01,1.665,.129)],.032,DARK,m,rseg=6)
    a.cyl(.33,.376,.142,DARK,T(0,1.269),seg=12)
    for h in [1.218,1.32]:
        band(a,h,.355,0xc49354)
    a.cyl(1.063,1.125,.14,DARK,T(0,.016))
    a.box(.52,.83,.062,0x241d18,T(0,.459,.676))
    for s in [-1,1]:
        a.tube([(s*.329,-.12,1.122),(s*.258,.791,.72),(s*.044,1.03,.455)],[.053,.045,.028],CREAM,rseg=7)
        for y in [.35,.43,.51]:
            a.box(.133,.042,.066,OAK,T(s*.289,y,1.146-.476*y))
    return a


def cottage():
    a=Asset('stone_house')
    a.box(1.48,.97,1.14,0x645e59,T(0,.315),.047)
    for j in range(5):
        for i in range(6):
            x=(i-2.5)*.247
            if abs(x)<.22 and j<4:
                continue
            a.box(.24,.139,.084,STONE if (i+j)%3 else 0x817773,T(x,.088+.145*j,.577),.009)
    a.lathe([(.96,.706),(.965,.779),(.881,.976),(.682,1.161),(.354,1.267),(.001,1.311)],0x476449,S(1,1,.85),seg=24)
    for i in range(16):
        a.ico(.172,0x63834b if i%2 else 0x819743,R(ry=i*pi/8)@T(0,.85,.808)@S(1.3,.56,.9))
    a.box(.226,.73,.242,STONE,T(.441,1.217,-.167),.014)
    a.box(.285,.09,.281,IRON,T(.441,1.574,-.167),.008)
    door(a,T(0,.092,.605))
    for s in [-1,1]:
        window(a,T(s*.468,.42,.624),.136)
    return a


def cart():
    a=Asset('minecart')
    for i in range(9):
        a.box(.135,.059,.667,DARK,T(.298*(i-4),.026),.01)
    for s in [-1,1]:
        a.box(2.6,.057,.042,IRON,T(0,.071,s*.227))
        for x in [-.229,.229]:
            m=T(x,.207,s*.227)
            a.cyl(.111,.111,.067,IRON,m@R(rx=pi/2),seg=12)
            a.cyl(.039,.039,.091,GOLD,m@R(rx=pi/2),seg=8)
        for i in range(3):
            a.box(.706,.096,.043,OAK,T(0,.348+i*.101,s*.206),.007)
            a.box(.041,.096,.395,OAK,T(s*.326,.348+i*.101),.006)
        for x in [-.272,.272]:
            a.box(.056,.361,.039,IRON,T(x,.444,s*.235))
            for y in [.339,.558]:
                a.ico(.019,GOLD,T(x,y,s*.263))
    a.box(.702,.062,.416,DARK,T(0,.266))
    for i in range(15):
        a.ico(.102,[0x5fcde9,0xe0a94d,0x65748d][i%3],T((i%5-2)*.122,.593+.033*sin(i),(i//5-1)*.13)@S(1,1.27,1),flag='g0.24')
    return a


def monolith():
    a=Asset('menhir')
    a.box(.787,2.815,.722,0x696c73,T(0,1.173),.094)
    for y,w,h in [(.036,1.092,.37),(.301,.92,.172),(2.257,.868,.162),(2.481,.985,.238)]:
        a.box(w,h,w,STONE,T(0,y),.039)
    for s in [-1,1]:
        for i in range(4):
            m=T(0,0,s*.372)
            y=.698+.38*i
            a.tube([(-.16,y,0),(0,y+.154,0),(.16,y,0),(0,y-.154,0),(-.16,y,0)],.022,0x6ce8ff,m,rseg=5,flag='g0.58')
            a.box(.054,.054,.028,GOLD,m@T(0,y)@R(rz=pi/4))
        a.box(.034,1.791,.029,GOLD,T(s*.303,1.303,.364))
    return a


def lintel():
    a=Asset('lintel')
    # Unit span along X, origin at the middle of the underside.
    a.box(1,.434,.778,0x686873,T(0,.217),.031)
    for y in [.081,.36]:
        a.box(1.005,.037,.809,STONE,T(0,y))
    for i in range(15):
        a.box(.024,.124,.802,0xb6a282,T((i-7)*.063,.22)@S(.21,1,1)@R(rz=pi/4)@S(5,1,1))
    return a


BUILDERS.update(hide_hut=hut,stone_house=cottage,minecart=cart,menhir=monolith,lintel=lintel)
