"""Cây anime chi tiết dựng trên khung cành của TreeGen (github.com/SamG-Coder/ProcThreeTree, MIT).

tools/blender/treegen/*.json do TreeGen sinh: limbs = đường cành (x, y, z, bán kính) cao 10 m,
clusters = tâm và độ toả các chùm lá. Ở đây vẽ lại theo kiểu anime: thân cành ống ít cạnh,
tán là các chùm lá phồng tô màu sáng dần lên ngọn, cây kim thành các tầng váy.
Tên mẫu cGen<Loại>, ví dụ cGenBroad; thế giới dùng cho cây sát camera.
"""
import json, os
from math import sin, cos, pi, atan2, hypot
from random import Random
from lib import Asset, T, R, S, TAU
from mathutils import Vector, noise

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'treegen')
K = 0.2  # 10 m của TreeGen → 2 đơn vị, gần cỡ cây trong thế giới


def load(key):
    return json.load(open(os.path.join(HERE, key + '.json')))


def mix(a, b, t):
    ca = [(a >> s) & 255 for s in (16, 8, 0)]
    cb = [(b >> s) & 255 for s in (16, 8, 0)]
    c = [round(x + (y - x) * t) for x, y in zip(ca, cb)]
    return (c[0] << 16) | (c[1] << 8) | c[2]


def wood(a, data, bark, fat=1.0, max_level=2, marks=None):
    rng = Random(3)
    for limb in data['limbs']:
        lv = limb['level']
        if lv > max_level:
            continue
        pts = [(p[0] * K, p[1] * K, p[2] * K) for p in limb['pts']]
        rad = [max(.006, p[3] * K * fat * (1.25 if lv == 0 else 1.0)) for p in limb['pts']]
        rad[-1] *= .5
        col = bark[min(lv, len(bark) - 1)]
        a.tube(pts, rad, col, rseg=(8, 5, 3)[lv], smooth=lv == 0)
        if marks and lv == 0:
            for i in range(14):
                t = rng.uniform(.05, .8)
                j = t * (len(pts) - 1)
                k0 = int(j)
                p = Vector(pts[k0]).lerp(Vector(pts[min(k0 + 1, len(pts) - 1)]), j - k0)
                r = rad[k0] * 1.03
                ang = rng.uniform(0, TAU)
                a.box(r * .9, .012, .01, marks, T(p.x + cos(ang) * r, p.y, p.z + sin(ang) * r) @ R(ry=-ang + pi / 2))
    # rễ bạnh ở gốc
    base = data['limbs'][0]['pts'][0]
    r0 = base[3] * K * fat * 1.25
    for i in range(5):
        ang = TAU * i / 5 + .3
        a.tube([(base[0] * K + cos(ang) * r0 * .6, .12, base[2] * K + sin(ang) * r0 * .6),
                (base[0] * K + cos(ang) * r0 * 1.9, -.02, base[2] * K + sin(ang) * r0 * 1.9)], [r0 * .45, r0 * .12], bark[0], rseg=4)


def puff(a, rng, c, r, col, sub=1, squash=.9, lumps=.2):
    """Chùm lá phồng: khối cầu méo theo nhiễu, đáy phẳng hơn."""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    seed = Vector((rng.uniform(0, 50), rng.uniform(0, 50), rng.uniform(0, 50)))
    for v in bm.verts:
        n = noise.noise(v.co * 1.6 + seed)
        k = 1 + lumps * n
        y = v.co.y
        v.co = Vector((v.co.x * r[0] * k, (y * squash if y > 0 else y * squash * .6) * r[1] * k, v.co.z * r[2] * k)) + Vector(c)
    a.put(bm, col, smooth=True)


def canopy(a, data, top, mid, low, scale=2.3, sats=3, sub=2, rng_seed=7, hang=None):
    rng = Random(rng_seed)
    cl = data['clusters']
    ys = [c['c'][1] for c in cl]
    y0, y1 = min(ys), max(ys)
    for c in sorted(cl, key=lambda c: c['c'][1]):
        t = (c['c'][1] - y0) / max(1e-3, y1 - y0)
        col = mix(low, mid, min(1, t * 2)) if t < .5 else mix(mid, top, (t - .5) * 2)
        cx, cy, cz = (v * K for v in c['c'])
        sd = [max(.07, v * K * scale) for v in c['sd']]
        rh = (sd[0] + sd[2]) / 2
        puff(a, rng, (cx, cy, cz), (rh, max(sd[1], rh * .7), rh), col, sub=sub)
        for _ in range(sats):
            ang = rng.uniform(0, TAU)
            d = rh * rng.uniform(.6, .9)
            rr = rh * rng.uniform(.42, .6)
            puff(a, rng, (cx + cos(ang) * d, cy + rh * rng.uniform(.05, .45), cz + sin(ang) * d), (rr, rr * .85, rr),
                 mix(col, top, .35), sub=2)
        if hang:
            for _ in range(12):
                ang = rng.uniform(0, TAU)
                d = rh * rng.uniform(.5, 1.0)
                x, z = cx + cos(ang) * d, cz + sin(ang) * d
                L = rng.uniform(.35, .8) * rh * 2.2
                a.tube([(x, cy, z), (x + cos(ang) * .04, cy - L * .5, z + sin(ang) * .04), (x + cos(ang) * .06, cy - L, z + sin(ang) * .06)],
                       [.022, .016, .006], mix(col, hang, .4), rseg=4, smooth=False)


def flowers(a, data, cols, n=140, scale=2.3, seed=5, size=.03):
    """Đốm hoa nhỏ rắc trên mặt tán (hoa anh đào)."""
    rng = Random(seed)
    cl = data['clusters']
    for i in range(n):
        c = rng.choice(cl)
        sd = [max(.07, v * K * scale) for v in c['sd']]
        rh = (sd[0] + sd[2]) / 2
        u, v = rng.uniform(0, TAU), rng.uniform(.15, 1)
        p = Vector((cos(u) * (1 - v * v) ** .5, v, sin(u) * (1 - v * v) ** .5))
        x, y, z = (c['c'][0] * K + p.x * rh * 1.05, c['c'][1] * K + p.y * rh * .8, c['c'][2] * K + p.z * rh * 1.05)
        a.box(size, size * .3, size, rng.choice(cols), T(x, y, z) @ R(ry=rng.uniform(0, TAU), rx=rng.uniform(-.4, .4)))


def spruce(a, data, dark, light, snow=None):
    """Cây kim kiểu anime: thân thẳng, các tầng váy xoè có mép răng cưa theo chùm lá TreeGen."""
    rng = Random(11)
    trunk = data['limbs'][0]['pts']
    top = trunk[-1][1] * K
    a.tube([(p[0] * K, p[1] * K, p[2] * K) for p in trunk], [max(.01, p[3] * K * 1.3) for p in trunk], 0x5a4030, rseg=7)
    cl = sorted(data['clusters'], key=lambda c: c['c'][1])
    # bán kính tầng nội suy theo độ toả chùm lá ở cùng độ cao
    R0 = min(.85, max(.5, max((c['sd'][0] + c['sd'][2]) * K for c in cl) * 1.6))
    tiers = 8
    base = .35
    for i in range(tiers):
        t = i / (tiers - 1)
        y = base + (top - base - .45) * t ** .9
        r = R0 * (1 - t) ** .85 + .12
        h = .34 + .12 * (1 - t)
        col = mix(dark, light, t * .8)
        teeth = 11
        def fn(u, v, y=y, r=r, h=h, ph=rng.uniform(0, 1)):
            ang = u * TAU
            jag = 1 + .3 * abs(sin(ang * teeth / 2 + ph * 6)) ** 2
            rr = r * (1 - v) * jag + .002
            droop = -.28 * r * (1 - v) ** 2
            return (cos(ang) * rr, y + v * h + droop, sin(ang) * rr)
        a.surface(fn, teeth * 4, 4, col, wrap_u=True, smooth=False)
        if snow:
            def sn(u, v, y=y, r=r, h=h):
                ang = u * TAU
                rr = r * .78 * (1 - v) * (1 + .1 * sin(ang * 5)) + .002
                return (cos(ang) * rr, y + .06 + v * h * .9 - .1 * r * (1 - v) ** 2, sin(ang) * rr)
            a.surface(sn, 28, 3, snow, wrap_u=True, smooth=False)
    a.cyl(0, .05, .28, light, T(0, top + .02), seg=6)


def palm(a, data):
    rng = Random(2)
    trunk = data['limbs'][0]['pts']
    pts = [(p[0] * K, p[1] * K, p[2] * K) for p in trunk]
    a.tube(pts, [max(.02, p[3] * K * 1.2) for p in trunk], 0x8a6a48, rseg=7)
    for i in range(1, len(pts) - 1):
        a.torus(trunk[i][3] * K * 1.3, .012, 0x6a5038, T(*pts[i]) @ R(rx=pi / 2), seg=10, rseg=3, smooth=False)
    for limb in data['limbs'][1:]:
        P = [Vector((p[0] * K, p[1] * K, p[2] * K)) for p in limb['pts']]
        d = (P[-1] - P[0]).normalized()
        side = d.cross(Vector((0, 1, 0))).normalized()
        col = rng.choice([0x4f8a34, 0x5a9a3a, 0x468030])
        def fn(u, v, P=P, side=side):
            j = u * (len(P) - 1)
            k = min(int(j), len(P) - 2)
            p = P[k].lerp(P[k + 1], j - k)
            w = .16 * sin(pi * min(1, u * 1.2)) * (1 - u * .4)
            s = (v - .5) * 2
            return tuple(p + side * s * w + Vector((0, -abs(s) * w * .45, 0)))
        a.surface(fn, 8, 4, col, smooth=False)
    for i in range(4):
        ang = TAU * i / 4
        a.sphere(.07, 0x6a4a28, T(pts[-1][0] + cos(ang) * .08, pts[-1][1] - .08, pts[-1][2] + sin(ang) * .08), seg=8, rings=5)


def broad():
    a = Asset('cGenBroad'); d = load('broad')
    wood(a, d, [0x5a4030, 0x634834, 0x6e5038])
    canopy(a, d, 0x8cc04a, 0x5f9438, 0x3d6a28, sats=3)
    return a


def maple():
    a = Asset('cGenMaple'); d = load('maple')
    wood(a, d, [0x4a3428, 0x553c2c, 0x5e4432])
    canopy(a, d, 0xf2a83a, 0xe0682c, 0xa83a26, scale=2.0)
    return a


def blossom():
    a = Asset('cGenBlossom'); d = load('blossom')
    wood(a, d, [0x4a3a3a, 0x55443e, 0x5e4c44])
    canopy(a, d, 0xffe0ea, 0xf5b0c8, 0xdc88a8, scale=2.0)
    flowers(a, d, [0xfff0f4, 0xffc8d8, 0xff9ab8])
    return a


def pine():
    a = Asset('cGenPine'); d = load('pine')
    spruce(a, d, 0x24492e, 0x4a7a46)
    return a


def snow_pine():
    a = Asset('cGenSnowPine'); d = load('snowPine')
    spruce(a, d, 0x2c4a3e, 0x5c7a6a, snow=0xeef4f8)
    return a


def coconut():
    a = Asset('cGenPalm'); d = load('palm')
    palm(a, d)
    return a


def birch():
    a = Asset('cGenBirch'); d = load('birch')
    wood(a, d, [0xe8e4dc, 0xd8d2c8, 0x8a7a68], marks=0x2a2a2a)
    canopy(a, d, 0xd8e870, 0x9cc44a, 0x6a9a38, scale=1.7)
    return a


def willow():
    a = Asset('cGenWillow'); d = load('willow')
    wood(a, d, [0x4e4232, 0x5a4c3a, 0x645440])
    canopy(a, d, 0xb8d870, 0x84b24a, 0x5a8a38, scale=1.6, sats=1, hang=0x9ac458)
    return a


def bush():
    a = Asset('cGenBush'); d = load('bush')
    wood(a, d, [0x5a4632, 0x5a4632, 0x66503a], fat=1.3, max_level=1)
    canopy(a, d, 0x9ccc58, 0x6aa040, 0x3e6e2a, scale=2.1, sats=2)
    return a


def azalea():
    a = Asset('cGenAzalea'); d = load('azalea')
    wood(a, d, [0x5a4632, 0x5a4632, 0x66503a], fat=1.3, max_level=1)
    canopy(a, d, 0x8cc050, 0x5e9a3c, 0x3a6a28, scale=2.2, sats=2)
    flowers(a, d, [0xff7aa8, 0xff9ac0, 0xffffff, 0xe8508a], n=110, scale=2.2, size=.09)
    return a


def flower_patch():
    """Khóm hoa dại anime: cúc, cánh bướm, chuông, bông nến; cánh trắng nhận màu instance (t), nhụy vàng, thân lá xanh."""
    a = Asset('cGenFlowers')
    rng = Random(17)
    STEM, LEAF, HEART = 0x4d7a2c, 0x5e9038, 0xffd040
    def stem(x, z, h, lean):
        tip = (x + lean[0], h, z + lean[1])
        a.tube([(x, 0, z), (x + lean[0] * .3, h * .55, z + lean[1] * .3), tip], [.012, .009, .007], STEM, rseg=4, smooth=False)
        for k in range(2):
            ang = rng.uniform(0, TAU)
            y = h * (.18 + .2 * k)
            a.box(.05, .006, .018, LEAF, T(x + cos(ang) * .03, y, z + sin(ang) * .03) @ R(ry=-ang, rz=.5))
        return tip
    def daisy(p, r=.07, n=9):
        a.sphere(1, HEART, T(*p) @ S(r * .35, r * .22, r * .35), seg=8, rings=4)
        for i in range(n):
            ang = TAU * i / n
            a.box(r, .006, r * .32, 0xffffff, T(p[0] + cos(ang) * r * .6, p[1], p[2] + sin(ang) * r * .6) @ R(ry=-ang, rz=-.18), flag='t')
    def cosmos(p, r=.08):
        a.sphere(1, 0xe8b030, T(*p) @ S(r * .25, r * .2, r * .25), seg=6, rings=4)
        for i in range(6):
            ang = TAU * i / 6 + .3
            a.sphere(1, 0xffffff, T(p[0] + cos(ang) * r * .6, p[1] + .005, p[2] + sin(ang) * r * .6) @ R(ry=-ang) @ S(r * .55, .008, r * .32), seg=8, rings=3, flag='t')
    def bell(p, r=.028):
        a.lathe([(.001, .05), (r * .5, .045), (r * .9, .01), (r * 1.1, -.03), (r * .95, -.035)], 0xffffff, T(p[0], p[1] - .02, p[2]), seg=8, flag='t')
    def spike(x, z, h):
        stem(x, z, h * .97, (0, 0))
        for k in range(9):
            y = h * .5 + k * h * .055
            ang = k * 2.4
            rr = .035 * (1 - k / 11)
            a.sphere(1, 0xffffff, T(x + cos(ang) * rr, y, z + sin(ang) * rr) @ S(.022, .016, .022), seg=6, rings=3, flag='t')
    for i in range(4):
        ang, d = rng.uniform(0, TAU), rng.uniform(.02, .16)
        x, z = cos(ang) * d, sin(ang) * d
        tip = stem(x, z, rng.uniform(.2, .3), (rng.uniform(-.04, .04), rng.uniform(-.04, .04)))
        daisy(tip) if i % 2 == 0 else cosmos(tip)
    for i in range(2):
        ang, d = rng.uniform(0, TAU), rng.uniform(.08, .18)
        x, z = cos(ang) * d, sin(ang) * d
        tip = stem(x, z, .22, (.06, 0))
        bell(tip)
    spike(-.12, .1, .36)
    for i in range(6):  # lá gốc xoè
        ang = TAU * i / 6
        a.box(.12, .006, .035, LEAF, T(cos(ang) * .06, .015, sin(ang) * .06) @ R(ry=-ang, rz=.35))
    return a


def grain():
    """Khóm lúa anime: lá cong rủ, ba bông trĩu hạt. Màu sáng để nhận màu instance (chín vàng / còn xanh)."""
    a = Asset('cGenGrain')
    rng = Random(23)
    for i in range(10):
        ang = TAU * i / 10 + rng.uniform(-.2, .2)
        h = rng.uniform(.4, .56)
        out = rng.uniform(.06, .14)
        d = Vector((cos(ang), 0, sin(ang)))
        side = Vector((-d.z, 0, d.x))
        col = rng.choice([0xe8ecd8, 0xd8dcc4, 0xf4f4e4])
        def fn(u, v, d=d, side=side, h=h, out=out):
            p = d * (out * u * u) + Vector((0, h * (u - .35 * u * u * u), 0))
            w = .03 * (1 - u * .85)
            return tuple(p + side * (v - .5) * w * 2)
        a.surface(fn, 4, 1, col, smooth=False)
    for i in range(3):
        ang = TAU * i / 3 + .4
        d = Vector((cos(ang), 0, sin(ang)))
        top = .5 + .04 * i
        pts = [Vector((0, 0, 0)), d * .02 + Vector((0, top * .7, 0)), d * .08 + Vector((0, top, 0)), d * .16 + Vector((0, top - .08, 0))]
        a.tube([tuple(p) for p in pts], [.006, .005, .004, .002], 0xe0e4c8, rseg=3, smooth=False)
        for k in range(6):
            t = .45 + k * .1
            p = pts[2].lerp(pts[3], (t - .45) / .55) if t > .45 else pts[2]
            off = Vector((rng.uniform(-.012, .012), -.006 * k, rng.uniform(-.012, .012)))
            a.box(.014, .026, .014, 0xfff8e0, T(*(p + off)) @ R(rz=rng.uniform(-.5, .5), rx=rng.uniform(-.5, .5)))
    return a


def reeds():
    """Khóm cỏ nến anime: lá dài cong rủ hai tông xanh, bốn bông nến nâu thuôn có kim trắng trên đỉnh."""
    a = Asset('cGenReed')
    rng = Random(61)
    for i in range(16):
        ang = TAU * i / 16 + rng.uniform(-.2, .2)
        h = rng.uniform(.6, .95)
        out = rng.uniform(.12, .3)
        d = Vector((cos(ang), 0, sin(ang)))
        side = Vector((-d.z, 0, d.x))
        col = rng.choice([0x6f9a3c, 0x86b04a, 0x5c8a34, 0x9ab85a])
        def fn(u, v, d=d, side=side, h=h, out=out):
            p = d * (out * u * u) + Vector((0, h * (u - .3 * u * u * u), 0))
            w = .034 * (1 - u * .9)
            return tuple(p + side * (v - .5) * w * 2)
        a.surface(fn, 5, 1, col, smooth=False)
    for i in range(4):
        ang = TAU * i / 4 + .3
        d = Vector((cos(ang), 0, sin(ang)))
        top = .78 + .07 * i
        lean = .03 + .02 * i
        base = d * .03
        pts = [base, base + d * lean * .3 + Vector((0, top * .5, 0)), base + d * lean + Vector((0, top, 0))]
        a.tube([tuple(p) for p in pts], [.008, .007, .006], 0x7a9a44, rseg=4, smooth=False)
        c = pts[2]
        a.lathe([(.001, -.11), (.022, -.1), (.026, -.05), (.024, .02), (.001, .035)], 0x6b4226, M=T(c.x, c.y - .02, c.z), seg=8)
        a.cyl(.004, .002, .07, 0xe8e0c8, T(c.x, c.y + .05, c.z), seg=3)
    return a


def fern():
    """Khóm dương xỉ anime: lá kép cong vòm, lá chét thon nhỏ dần về ngọn, hai đọt non cuộn tròn ở giữa."""
    a = Asset('cGenFern')
    rng = Random(83)
    for i in range(9):
        ang = TAU * i / 9 + rng.uniform(-.15, .15)
        d = Vector((cos(ang), 0, sin(ang)))
        side = Vector((-d.z, 0, d.x))
        L = rng.uniform(.6, .8)
        lift = rng.uniform(.75, .95)
        def spine(t, d=d, L=L, lift=lift):
            return d * (L * t) + Vector((0, lift * (1.6 * t - 1.25 * t * t) + .02, 0))
        pts = [spine(k / 6) for k in range(7)]
        a.tube([tuple(p) for p in pts], [.012, .011, .01, .008, .006, .004, .002], 0x4a7a2c, rseg=3, smooth=False)
        dark, light = rng.choice([(0x3f7a2e, 0x7cb848), (0x4a8634, 0x8cc454), (0x36702a, 0x6aa83e)])
        n = 17
        for k in range(1, n + 1):
            t = k / (n + 1)
            p = spine(t)
            tan = (spine(min(1, t + .02)) - spine(max(0, t - .02))).normalized()
            w = .17 * (1 - t) ** .7 + .03
            col = mix(dark, light, t)
            for sgn in (-1, 1):
                tip = p + side * sgn * w + tan * w * .35 + Vector((0, -.04 * (1 - t), 0))
                b1 = p - tan * .02
                b2 = p + tan * .03
                def leaf(u, v, p=p, tip=tip, b1=b1, b2=b2):
                    base = b1.lerp(b2, v)
                    q = base.lerp(tip, u)
                    q = q + Vector((0, .02 * sin(pi * u), 0))
                    # thon về chóp lá chét
                    mid = p.lerp(tip, u)
                    return tuple(q.lerp(mid, u * u))
                a.surface(leaf, 3, 1, col, smooth=False)
    # đọt non cuộn
    for i in range(2):
        ang = TAU * i / 2 + .7
        d = Vector((cos(ang), 0, sin(ang)))
        pts = [d * .02, d * .05 + Vector((0, .22, 0)), d * .08 + Vector((0, .38, 0))]
        c = d * .08 + Vector((0, .45, 0))
        for k in range(12):
            th = k / 11 * 2.2 * pi
            rr = .07 * (1 - k / 13)
            pts.append(c + d * (rr * sin(th)) + Vector((0, -rr * cos(th), 0)))
        a.tube([tuple(p) for p in pts], [.016 - .0014 * k for k in range(len(pts))], 0x8cc454, rseg=5)
    return a


def toadstools():
    """Cụm nấm anime: một nấm đỏ chấm trắng lớn, hai nấm con, ba nấm nâu nhỏ, chân có vòng váy và vài lá cỏ."""
    a = Asset('cGenShroom')
    rng = Random(89)
    def shroom(x, z, h, r, cap, dots, lean=0.0, ang=0.0):
        top = Vector((x + cos(ang) * lean, h, z + sin(ang) * lean))
        a.tube([(x, 0, z), (x + cos(ang) * lean * .4, h * .55, z + sin(ang) * lean * .4), tuple(top)],
               [r * .28, r * .24, r * .2], 0xfff4e0, rseg=8)
        a.lathe([(r * .22, -.004), (r * .38, .01), (r * .3, .03), (r * .2, .02)], 0xfff8ea, M=T(top.x, h * .78, top.z), seg=10)
        a.lathe([(r * .2, -.02), (r * 1.0, 0), (r * .98, r * .22), (r * .75, r * .52), (r * .4, r * .68), (.001, r * .72)], cap,
                M=T(top.x, top.y - r * .05, top.z), seg=14)
        a.lathe([(.001, -.02), (r * .95, -.005), (r * .2, -.018)], 0xf0d8c0, M=T(top.x, top.y - r * .05, top.z), seg=14)
        for i in range(dots):
            u = rng.uniform(0, TAU); hy = rng.uniform(.25, .66)
            prof = [(.22, .98), (.52, .75), (.68, .4), (.72, 0)]
            for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
                if y0 <= hy <= y1:
                    rr = r * (r0 + (r1 - r0) * (hy - y0) / (y1 - y0)) * 1.01
                    break
            p = Vector((top.x + cos(u) * rr, top.y - r * .05 + r * hy, top.z + sin(u) * rr))
            a.sphere(r * rng.uniform(.1, .15), 0xfffaf0, T(*p) @ S(1, .5, 1), seg=6, rings=3)
    shroom(0, 0, .3, .15, 0xe8323a, 12, .02, .3)
    shroom(.17, .08, .16, .08, 0xf04a42, 6, .02, 1.0)
    shroom(-.12, .14, .12, .065, 0xe8323a, 5, .03, 2.2)
    for i, (x, z) in enumerate([(-.16, -.1), (-.22, -.02), (.08, -.17)]):
        shroom(x, z, .07 + .02 * i, .04, 0xb07a48, 0, .01, i)
    for i in range(9):
        ang = rng.uniform(0, TAU); d = rng.uniform(.18, .3)
        x, z = cos(ang) * d, sin(ang) * d
        b = ang + rng.uniform(-.6, .6); h = rng.uniform(.1, .2)
        a.surface(lambda u, v, x=x, z=z, b=b, h=h: (x + cos(b) * .05 * u * u + (v - .5) * .022 * (1 - u) * -sin(b), h * u, z + sin(b) * .05 * u * u + (v - .5) * .022 * (1 - u) * cos(b)), 3, 1, rng.choice([0x6a9a3c, 0x82b048]), smooth=False)
    return a


def iris():
    """Khóm diên vĩ anime: lá kiếm xòe quạt, ba bông tím có ba cánh rủ chấm vàng và ba cánh đứng, nụ thon."""
    a = Asset('cGenIris')
    rng = Random(97)
    for i in range(12):
        ang = (i - 5.5) * .16 + rng.uniform(-.05, .05)
        side = 1 if i % 2 else -1
        h = rng.uniform(.36, .58)
        d = Vector((sin(ang), 0, side * .25 * rng.uniform(.4, 1))).normalized()
        sideV = Vector((-d.z, 0, d.x))
        col = rng.choice([0x4f8a3c, 0x5f9c44, 0x6aa84c])
        def blade(u, v, d=d, sv=sideV, h=h):
            p = d * (.16 * u * u) + Vector((0, h * u, 0))
            w = .03 * (1 - u ** 3)
            return tuple(p + sv * (v - .5) * w * 2)
        a.surface(blade, 5, 1, col, smooth=False)
    def flower(x, z, h, s, purple, light):
        a.tube([(x * .3, 0, z * .3), (x, h * .6, z), (x, h, z)], [.01, .009, .008], 0x5a8a3a, rseg=4, smooth=False)
        c = Vector((x, h, z))
        for k in range(3):
            ang = TAU * k / 3
            dv = Vector((cos(ang), 0, sin(ang)))
            sv = Vector((-dv.z, 0, dv.x))
            # cánh rủ
            def fall(u, v, dv=dv, sv=sv):
                p = c + dv * (s * 1.1 * u) + Vector((0, s * (.25 * u - .9 * u * u), 0))
                w = s * .42 * sin(pi * min(1, u * .85 + .1))
                return tuple(p + sv * (v - .5) * w * 2)
            a.surface(fall, 5, 2, purple, smooth=True)
            a.box(s * .14, s * .05, s * .5, 0xffd23a, T(*(c + dv * s * .35 + Vector((0, s * .06, 0)))) @ R(ry=-ang + pi / 2))
            # cánh đứng
            dv2 = Vector((cos(ang + pi / 3), 0, sin(ang + pi / 3)))
            sv2 = Vector((-dv2.z, 0, dv2.x))
            def std(u, v, dv=dv2, sv=sv2):
                p = c + dv * (s * .35 * u) + Vector((0, s * 1.05 * u, 0))
                w = s * .3 * sin(pi * min(1, u * .9 + .1))
                return tuple(p + sv * (v - .5) * w * 2)
            a.surface(std, 4, 2, light, smooth=True)
    flower(.02, 0, .74, .11, 0x7a4ae0, 0xa684f4)
    flower(-.12, .06, .64, .1, 0x6a3cd0, 0x9474ec)
    flower(.14, -.05, .6, .095, 0x8a58e8, 0xb494f8)
    for x, z, h in [(.06, .07, .72), (-.04, -.08, .58)]:
        a.tube([(x * .3, 0, z * .3), (x, h, z)], [.009, .007], 0x5a8a3a, rseg=4, smooth=False)
        a.lathe([(.001, 0), (.018, .04), (.014, .1), (.001, .14)], 0x5c3aa8, M=T(x, h, z), seg=6)
    return a


def cabbage():
    """Bắp cải anime: lõi tròn chặt, lá ngoài xoè cong mép, gân sáng."""
    a = Asset('cGenVeg')
    rng = Random(29)
    puff(a, rng, (0, .07, 0), (.11, .07, .11), 0x9cd068, sub=2, lumps=.08)
    for layer, (n, r, tilt, col) in enumerate([(5, .1, .5, 0x88c058), (7, .14, .95, 0x6aa040)]):
        for i in range(n):
            ang = TAU * i / n + layer * .4
            def fn(u, v, ang=ang, r=r, tilt=tilt):
                rad = r * (.2 + u)
                lift = .02 + .2 * u * (1 - tilt * .5) - .07 * u * u * tilt
                spread = (v - .5) * (.12 + .1 * u) * sin(pi * min(1, u * 1.1 + .1))
                x = cos(ang) * rad - sin(ang) * spread
                z = sin(ang) * rad + cos(ang) * spread
                return (x, lift + .02 * abs(v - .5), z)
            a.surface(fn, 4, 4, col, smooth=True)
    return a


def bamboo():
    """Khóm tre anime: thân cong nhẹ có đốt sáng, cành nhỏ ở nửa trên, chùm lá mảnh hình mũi mác rủ xuống."""
    a = Asset('cGenBamboo')
    rng = Random(41)
    for i in range(9):
        ang = TAU * i / 9 + rng.uniform(-.3, .3)
        r0 = rng.uniform(.03, .2)
        x0, z0 = cos(ang) * r0, sin(ang) * r0
        h = rng.uniform(1.5, 2.3)
        lean = rng.uniform(.1, .35)
        pts = [Vector((x0 + cos(ang) * lean * (k / 6) ** 2, h * k / 6, z0 + sin(ang) * lean * (k / 6) ** 2)) for k in range(7)]
        col = rng.choice([0x8ab048, 0x7aa040, 0x9cbc58])
        a.tube([tuple(p) for p in pts], [.032, .03, .028, .025, .02, .014, .006], col, rseg=6)
        for k in range(1, 6):  # đốt tre
            a.torus(.03 - k * .003, .006, mix(col, 0xe8f0c0, .4), T(*pts[k]) @ R(rx=pi / 2), seg=8, rseg=3, smooth=False)
        for k in range(3, 7):
            p = pts[k]
            for j in range(3):
                b = rng.uniform(0, TAU)
                L = rng.uniform(.18, .3)
                tip = p + Vector((cos(b) * L, rng.uniform(-.02, .08), sin(b) * L))
                a.tube([tuple(p), tuple(p.lerp(tip, .5) + Vector((0, .03, 0))), tuple(tip)], [.006, .004, .002], col, rseg=3, smooth=False)
                for m in range(4):  # lá mũi mác rủ
                    c = Vector(p).lerp(tip, .45 + m * .18)
                    la = b + rng.uniform(-1.2, 1.2)
                    d = Vector((cos(la), 0, sin(la)))
                    side = Vector((-d.z, 0, d.x))
                    lc = rng.choice([0x6aa840, 0x7cb848, 0x5a9838])
                    def fn(u, v, c=c, d=d, side=side):
                        q = c + d * (.16 * u) + Vector((0, -.07 * u * u, 0))
                        w = .025 * sin(pi * min(1, u * 1.15 + .05))
                        return tuple(q + side * (v - .5) * w * 2)
                    a.surface(fn, 3, 1, lc, smooth=False)
    return a


def cypress():
    """Cây bách anime: thân thẳng, tán thuôn như ngọn lửa ghép từ các chùm phồng xoắn lên, ngọn nhọn."""
    a = Asset('cGenCypress')
    rng = Random(43)
    a.cyl(.035, .06, .5, 0x5a4030, T(0, .25), seg=7)
    H = 2.1
    n = 26
    for k in range(n):
        t = k / (n - 1)
        y = .38 + t * (H - .5)
        rad = .2 * sin(pi * (.1 + .9 * t) ** .75) * (1 - t * .45) + .04
        ang = k * 2.4
        off = rad * .5
        col = mix(0x1e4428, 0x4e8040, t * .85)
        r = rad * (.95 if k % 2 else .8)
        puff(a, rng, (cos(ang) * off, y, sin(ang) * off), (r, r * 1.4, r), col, sub=2, lumps=.15)
    # lõi thuôn liền mạch để tán không thủng
    a.lathe([(.001, .36), (.09, .5), (.12, .9), (.1, 1.4), (.05, 1.85), (.001, H + .05)], 0x24482c, seg=10)
    return a


def mossy_rock(name='cGenRock', moss=True, snow=False):
    """Tảng đá anime: khối gãy góc cạnh, mặt trên phẳng, mũ rêu xanh, vài khóm cỏ và đá con bên chân.
    Thân đá màu sáng nhận màu instance (đá xám / đá đỏ sa mạc)."""
    import bmesh
    a = Asset(name)
    rng = Random(47)
    def chunk(c, r, col, seed):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
        sd = Vector((seed, seed * 1.7, seed * 2.3))
        for v in bm.verts:
            k = 1 + .22 * noise.noise(v.co * 1.3 + sd)
            y = v.co.y
            yy = min(y, .55) if y > 0 else y * .7  # mặt trên phẳng
            v.co = Vector((v.co.x * r[0] * k, yy * r[1] * k, v.co.z * r[2] * k)) + Vector(c)
        a.put(bm, col)
    chunk((0, .16, 0), (.46, .42, .4), 0xd8d4cc, 3)
    chunk((.33, .09, .16), (.24, .22, .22), 0xc8c4bc, 7)
    chunk((-.26, .06, -.2), (.2, .16, .2), 0xe0dcd4, 11)
    if snow:  # đá núi tuyết: mũ tuyết dày tràn mép, gờ tuyết bám khe, tuyết đọng quanh chân, cỏ khô
        puff(a, rng, (-.02, .47, 0), (.44, .16, .38), 0xf6faff, sub=3, lumps=.18)
        puff(a, rng, (.33, .29, .16), (.21, .1, .19), 0xeef4fc, sub=2, lumps=.18)
        puff(a, rng, (-.26, .19, -.2), (.17, .08, .17), 0xf2f7ff, sub=2, lumps=.18)
        for i in range(5):
            ang = rng.uniform(0, TAU); d = rng.uniform(.45, .62)
            puff(a, rng, (cos(ang) * d, .0, sin(ang) * d), (.17, .07, .14), 0xe8f0fa, sub=2, lumps=.15)
        for i in range(6):
            ang = rng.uniform(0, TAU); d = rng.uniform(.5, .7)
            x, z = cos(ang) * d, sin(ang) * d
            for j in range(3):
                b = ang + rng.uniform(-.8, .8); h = rng.uniform(.08, .15)
                a.surface(lambda u, v, x=x, z=z, b=b, h=h: (x + cos(b) * .04 * u * u + (v - .5) * .02 * (1 - u) * -sin(b), h * u, z + sin(b) * .04 * u * u + (v - .5) * .02 * (1 - u) * cos(b)), 3, 1, rng.choice([0xc8b078, 0xb89c68]), smooth=False)
        return a
    if not moss:  # đá sa mạc: không rêu cỏ, thêm sỏi vụn quanh chân
        for i in range(8):
            ang = rng.uniform(0, TAU); d = rng.uniform(.45, .65)
            a.ico(rng.uniform(.03, .06), 0xd0ccc4, T(cos(ang) * d, .02, sin(ang) * d), sub=0)
        return a
    puff(a, rng, (-.04, .4, 0), (.34, .06, .3), 0x5d8a34, sub=2, lumps=.25)  # rêu
    puff(a, rng, (.33, .24, .16), (.15, .04, .14), 0x6a9a3c, sub=1, lumps=.25)
    for i in range(10):  # khóm cỏ chân đá
        ang = rng.uniform(0, TAU)
        d = rng.uniform(.42, .6)
        x, z = cos(ang) * d, sin(ang) * d
        for j in range(3):
            b = ang + rng.uniform(-.8, .8)
            h = rng.uniform(.1, .2)
            a.surface(lambda u, v, x=x, z=z, b=b, h=h: (x + cos(b) * .04 * u * u + (v - .5) * .02 * (1 - u) * -sin(b), h * u, z + sin(b) * .04 * u * u + (v - .5) * .02 * (1 - u) * cos(b)), 3, 1, rng.choice([0x7aa040, 0x8cb84a]), smooth=False)
    return a


def saguaro():
    """Xương rồng anime: thân múi tròn, hai tay cong lên, gai trắng li ti, bông hoa đỏ trên ngọn."""
    a = Asset('cGenCactus')
    rng = Random(53)
    G = 0x5d9a4a
    def ribbed(pts, r):
        a.tube(pts, r, G, rseg=10, profile=[(cos(t) * (1 + .1 * cos(t * 8)), sin(t) * (1 + .1 * cos(t * 8))) for t in [TAU * k / 16 for k in range(16)]])
    ribbed([(0, 0, 0), (0, .5, 0), (0, .95, 0), (0, 1.15, 0)], [.13, .13, .12, .06])
    for s, y0, h in [(1, .38, .38), (-1, .55, .3)]:
        ribbed([(0, y0, 0), (s * .2, y0, 0), (s * .26, y0 + .08, 0), (s * .26, y0 + h, 0), (s * .26, y0 + h + .08, 0)], [.07, .075, .075, .07, .03])
    for i in range(60):  # gai
        t = rng.uniform(.05, 1.05)
        ang = rng.uniform(0, TAU)
        r = .13 if t < .95 else .08
        a.box(.008, .008, .03, 0xf4f0e0, T(cos(ang) * r, t, sin(ang) * r) @ R(ry=-ang + pi / 2))
    for i in range(5):  # hoa trên ngọn
        ang = TAU * i / 5
        a.sphere(1, 0xff5a6a, T(cos(ang) * .03, 1.17, sin(ang) * .03) @ S(.035, .015, .035), seg=6, rings=3)
    a.sphere(.02, 0xffd040, T(0, 1.19, 0), seg=6, rings=3)
    return a


def fruit_tree(name, leaves, fruit, seed, blossom=None):
    """Cây ăn trái anime trong vườn: thân ngắn chia ba cành, tán tròn ghép chùm phồng, quả bóng tròn
    nằm trên mặt tán và lủng lẳng dưới tán, có cuống và lá nhỏ."""
    a = Asset(name)
    rng = Random(seed)
    bark = 0x6a4a34
    a.tube([(0, 0, 0), (.02, .5, 0), (0, .95, .02)], [.14, .11, .09], bark, rseg=7)
    heads = []
    for i in range(3):
        ang = TAU * i / 3 + .5
        d = Vector((cos(ang), 0, sin(ang)))
        tip = d * .55 + Vector((0, 1.65, 0))
        a.tube([(0, .9, 0), tuple(d * .2 + Vector((0, 1.2, 0))), tuple(tip)], [.06, .045, .03], bark, rseg=5)
        heads.append(tip)
    puffs = [(Vector((0, 2.15, 0)), .62)] + [(h + Vector((0, .1, 0)), .55) for h in heads]
    for i in range(5):
        ang = TAU * i / 5 + .2
        puffs.append((Vector((cos(ang) * .62, 1.75 + rng.uniform(-.08, .12), sin(ang) * .62)), .42))
    for i in range(3):
        ang = TAU * i / 3 + 1.1
        puffs.append((Vector((cos(ang) * .3, 2.45, sin(ang) * .3)), .36))
    lo, mid, hi = leaves
    for c, r in puffs:
        t = min(1, max(0, (c.y - 1.6) / 1.0))
        col = mix(lo, mid, t * 2) if t < .5 else mix(mid, hi, (t - .5) * 2)
        puff(a, rng, tuple(c), (r, r * .82, r), col, sub=2, lumps=.16)
    # quả trên mặt tán
    for i in range(56):
        c, r = rng.choice(puffs[1:9])
        u = rng.uniform(0, TAU); v = rng.uniform(-.5, .6)
        p = c + Vector((cos(u) * (1 - v * v) ** .5 * r * 1.12, v * r * .9, sin(u) * (1 - v * v) ** .5 * r * 1.12))
        fr = rng.uniform(.06, .075)
        a.sphere(fr, fruit, T(*p), seg=8, rings=5)
        a.cyl(.006, .008, .05, 0x5a3a24, T(p.x, p.y + fr + .015, p.z), seg=3, smooth=False)
        if i % 3 == 0:
            a.box(.05, .006, .025, 0x4f8a34, T(p.x + .03, p.y + fr + .02, p.z) @ R(rz=-.5), )
    # quả lủng lẳng dưới tán
    for i in range(10):
        ang = rng.uniform(0, TAU); d = rng.uniform(.35, .8)
        x, z = cos(ang) * d, sin(ang) * d
        y = rng.uniform(1.25, 1.42)
        a.cyl(.005, .005, .12, 0x5a3a24, T(x, y + .1, z), seg=3, smooth=False)
        a.sphere(.065, fruit, T(x, y, z), seg=8, rings=5)
    if blossom:
        for i in range(60):
            c, r = rng.choice(puffs)
            u = rng.uniform(0, TAU); v = rng.uniform(0, .9)
            p = c + Vector((cos(u) * (1 - v * v) ** .5 * r, v * r * .82, sin(u) * (1 - v * v) ** .5 * r))
            a.box(.04, .012, .04, blossom, T(*p) @ R(ry=rng.uniform(0, TAU)))
    return a


def agave():
    """Cây thùa anime: hoa thị lá dày nhọn xanh lam có sọc mép vàng nhạt, gai nâu ở ngọn."""
    a = Asset('cGenAgave')
    rng = Random(113)
    rings = [(5, .26, .45, 0x6cb8a4), (7, .36, .8, 0x7cc4ae), (9, .44, 1.1, 0x8acfb6)]
    for layer, (n, length, tilt, col) in enumerate(rings):
        for i in range(n):
            ang = TAU * i / n + layer * .45 + rng.uniform(-.08, .08)
            dv = Vector((cos(ang), 0, sin(ang)))
            sv = Vector((-dv.z, 0, dv.x))
            L = length * rng.uniform(.9, 1.1)
            def axis(u, dv=dv, L=L, tilt=tilt):
                rise = L * sin(pi / 2 * u) * (1 - tilt * .45) - .05 * tilt * u * u
                return dv * (L * u * (.25 + tilt * .5)) + Vector((0, rise + .02, 0))
            def width(u):
                return .07 * (1 - u) ** .8 + .003
            def leaf(u, v, sv=sv, axis=axis):
                bulge = .016 * (1 - abs(v - .5) * 2) * (1 - u)
                return tuple(axis(u) + sv * (v - .5) * width(u) * 1.7 + Vector((0, bulge, 0)))
            a.surface(leaf, 6, 2, col, smooth=True)
            for side in (-1, 1):  # sọc mép vàng nhạt
                def rim(u, v, sv=sv, axis=axis, side=side):
                    w = width(u)
                    return tuple(axis(u) + sv * side * (w * .85 + v * w * .25) + Vector((0, .004, 0)))
                a.surface(rim, 6, 1, 0xf0e2a0, smooth=True)
            a.lathe([(.001, 0), (.005, .006), (.001, .028)], 0x8a5a34, M=T(*axis(1.0)), seg=4)
    return a

def nurse_log():
    """Khúc gỗ mục anime: thân đổ vỏ nâu có rãnh, mặt cắt vòng năm, đệm rêu phồng trên lưng,
    nấm kệ cam bám sườn, nấm nhỏ, dương xỉ con và một cây non mọc lên từ gỗ."""
    a = Asset('cGenLog')
    rng = Random(131)
    L, RAD = 1.5, .17
    pts = [(-L / 2 + L * k / 6, RAD + .01 + .015 * sin(k * 1.3), .02 * sin(k * 2.1)) for k in range(7)]
    a.tube(pts, [RAD, RAD * 1.02, RAD * .98, RAD * 1.0, RAD * .97, RAD * .99, RAD * .95], 0x7a5236, rseg=10, smooth=True)
    for i in range(10):  # rãnh vỏ dọc thân
        ang = TAU * i / 10 + rng.uniform(-.1, .1)
        y, z = RAD + .01 + sin(ang) * RAD * 1.02, cos(ang) * RAD * 1.02
        a.tube([(-L / 2 + .1, y, z), (L / 2 - .1, y + rng.uniform(-.02, .02), z)], [.012, .012], 0x5a3a26, rseg=4, smooth=False)
    for sx in (-1, 1):  # mặt cắt vòng năm
        x = sx * (L / 2 + .005)
        for k, (r, col) in enumerate([(RAD * .98, 0x5a3a26), (RAD * .86, 0xe0b880), (RAD * .62, 0xc89a62), (RAD * .36, 0xe0b880), (RAD * .14, 0xb08050)]):
            a.cyl(r, r, .012 + k * .002, col, T(x + sx * k * .002, RAD + .01, 0) @ R(rz=pi / 2), seg=12, smooth=True)
    for i in range(6):  # đệm rêu trên lưng
        x = -L / 2 + .18 + i * .22 + rng.uniform(-.04, .04)
        puff(a, rng, (x, 2 * RAD + .02, rng.uniform(-.04, .04)), (.15, .06, .13), rng.choice([0x5f9a34, 0x76b03e, 0x8cc24a]), sub=2, lumps=.3)
    for i in range(5):  # nấm kệ cam bám sườn
        x = -L / 2 + .2 + i * .27
        side = 1 if i % 2 else -1
        for k in range(2):
            a.lathe([(.001, 0), (.095 - k * .025, .005), (.085 - k * .025, .022), (.001, .028)], 0xf09a3a if k == 0 else 0xf8c060,
                    M=T(x + k * .05, RAD * 1.1 - k * .08, side * (RAD * .92)), seg=8)
    for x, z in [(.35, .12), (.42, .16), (-.3, -.14)]:  # nấm nhỏ mũ đỏ chân trắng
        a.tube([(x, 2 * RAD, z), (x, 2 * RAD + .07, z)], [.012, .01], 0xf4eee0, rseg=5, smooth=False)
        a.lathe([(.001, 0), (.04, .005), (.032, .03), (.001, .04)], 0xe84a3a, M=T(x, 2 * RAD + .065, z), seg=8)
    for x in (-.5, .1):  # dương xỉ con
        for j in range(5):
            ang = TAU * j / 5 + rng.uniform(-.2, .2)
            d = Vector((cos(ang), 0, sin(ang)))
            sv = Vector((-d.z, 0, d.x))
            base = Vector((x, 2 * RAD + .03, 0))
            def frond(u, v, d=d, sv=sv, base=base):
                p = base + d * (.2 * u) + Vector((0, .16 * u - .14 * u * u, 0))
                return tuple(p + sv * (v - .5) * .07 * sin(pi * min(1, u * .9 + .1)))
            a.surface(frond, 5, 1, 0x4f9a3c, smooth=True)
    # cây non mọc từ gỗ
    a.tube([(-.15, 2 * RAD, .02), (-.13, 2 * RAD + .25, .03), (-.12, 2 * RAD + .45, .02)], [.016, .012, .008], 0x7a5a38, rseg=5, smooth=False)
    for dx, dy, dz in [(0, .48, 0), (.06, .42, .04), (-.06, .4, -.03), (.02, .36, -.06)]:
        puff(a, rng, (-.12 + dx, 2 * RAD + dy, .02 + dz), (.07, .05, .07), rng.choice([0x8cd050, 0x76b840]), sub=2, lumps=.3)
    return a


def shelf_stump():
    """Gốc cây anime có nấm kệ: rễ bạnh xòe, vỏ rãnh dọc, mặt cắt vòng năm hơi lõm, nấm kệ tầng tầng
    kem - cam vòng quanh sườn, rêu một bên, chồi non và nấm nhỏ dưới chân."""
    a = Asset('cGenStump')
    rng = Random(151)
    H, RB, RT = .46, .22, .18
    a.lathe([(.001, 0), (RB * 1.12, 0), (RB, .08), (RT * 1.04, H * .6), (RT, H), (.001, H)], 0x7a5236, seg=12)
    for i in range(7):  # rễ bạnh
        ang = TAU * i / 7 + rng.uniform(-.15, .15)
        d = Vector((cos(ang), 0, sin(ang)))
        a.tube([tuple(d * RB * .7 + Vector((0, .16, 0))), tuple(d * (RB + .12) + Vector((0, .05, 0))), tuple(d * (RB + .26) + Vector((0, -.01, 0)))],
               [.085, .065, .03], 0x6a4630, rseg=7, smooth=True)
    for i in range(12):  # rãnh vỏ
        ang = TAU * i / 12
        d = Vector((cos(ang), 0, sin(ang)))
        a.tube([tuple(d * RB * 1.02 + Vector((0, .07, 0))), tuple(d * RT * 1.03 + Vector((0, H - .07, 0)))], [.012, .01], 0x553622, rseg=4, smooth=False)
    for k, (r, col) in enumerate([(RT * .97, 0x553622), (RT * .85, 0xe6c088), (RT * .62, 0xcfa068), (RT * .4, 0xe6c088), (RT * .16, 0xb08050)]):
        a.cyl(r, r, .01, col, T(0, H + .004 + k * .003, 0), seg=14, smooth=True)
    for i in range(7):  # nấm kệ tầng
        ang = 1.2 + i * .55
        y = .1 + i * .05
        r_at = RB + (RT - RB) * (y / H)
        d = Vector((cos(ang), 0, sin(ang)))
        size = .11 - i * .008
        a.lathe([(.001, 0), (size, .005), (size * .92, .028), (.001, .034)], 0xf2d6a0 if i % 2 else 0xf09a3a,
                M=T(*(d * (r_at + size * .35) + Vector((0, y, 0)))), seg=10)
    puff(a, rng, (-.15, .28, -.13), (.1, .13, .1), 0x6aa03a, sub=2, lumps=.3)
    puff(a, rng, (-.19, .12, -.1), (.1, .08, .1), 0x7cb444, sub=2, lumps=.3)  # rêu một bên
    puff(a, rng, (-.1, H + .02, -.06), (.07, .03, .06), 0x7cb444, sub=1, lumps=.3)
    for x, z in [(.3, .12), (.34, .05)]:  # nấm nhỏ dưới chân
        a.tube([(x, 0, z), (x, .06, z)], [.012, .01], 0xf4eee0, rseg=5, smooth=False)
        a.lathe([(.001, 0), (.035, .005), (.028, .026), (.001, .034)], 0xc86a3a, M=T(x, .055, z), seg=8)
    # chồi non
    a.tube([(.05, H, .06), (.07, H + .18, .08)], [.01, .006], 0x6a8a3a, rseg=4, smooth=False)
    for k in range(3):
        ang = k * 2.1
        def leaf(u, v, ang=ang):
            d = Vector((cos(ang), 0, sin(ang)))
            sv = Vector((-d.z, 0, d.x))
            p = Vector((.07, H + .17, .08)) + d * (.09 * u) + Vector((0, .03 * u, 0))
            return tuple(p + sv * (v - .5) * .06 * sin(pi * min(1, u * .9 + .1)))
        a.surface(leaf, 4, 1, 0x8cd050, smooth=True)
    return a


def pebbles():
    """Cụm sỏi cuội anime: 5 viên tròn nhẵn dẹt xếp chụm, màu xám kem chênh nhau, một vệt rêu, vài cọng cỏ."""
    a = Asset('cGenPebbles')
    rng = Random(163)
    for i, (x, z, r, h) in enumerate([(0, 0, .13, .07), (.16, .05, .09, .05), (-.12, .09, .08, .045), (.05, -.14, .07, .04), (-.1, -.1, .055, .035)]):
        col = [0xe2ddd2, 0xcfc8bc, 0xd8d2c8, 0xbfb8ac, 0xe8e4da][i]
        a.ico(1, col, T(x, h * .55, z) @ R(ry=rng.uniform(0, TAU)) @ S(r, h, r * rng.uniform(.75, .95)), sub=2)
    puff(a, rng, (-.02, .102, .01), (.07, .022, .05), 0x76b03e, sub=1, lumps=.3)
    for i in range(4):
        ang = rng.uniform(0, TAU); d = rng.uniform(.18, .24)
        x, z = cos(ang) * d, sin(ang) * d
        for j in range(3):
            b = ang + rng.uniform(-.8, .8); h = rng.uniform(.06, .12)
            a.surface(lambda u, v, x=x, z=z, b=b, h=h: (x + cos(b) * .03 * u * u + (v - .5) * .015 * (1 - u) * -sin(b), h * u, z + sin(b) * .03 * u * u + (v - .5) * .015 * (1 - u) * cos(b)), 3, 1, rng.choice([0x7aa040, 0x8cb84a]), smooth=False)
    return a


def grass_tuft():
    """Bụi cỏ anime gần camera: lá cong mảnh hai tông xanh, gốc đậm ngọn sáng, vài cọng bông cỏ."""
    a = Asset('cGenGrass')
    rng = Random(173)
    for i in range(18):
        ang = i * 2.39996 + rng.uniform(-.2, .2)
        r0 = rng.uniform(.01, .09)
        h = rng.uniform(.2, .34)
        lean = rng.uniform(.1, .26)
        w = rng.uniform(.022, .032)
        bx, bz = cos(ang) * r0, sin(ang) * r0
        dx, dz = cos(ang), sin(ang)
        col = rng.choice([0x6fa03a, 0x82b444, 0x96c452, 0x5e9234])
        def blade(u, v, bx=bx, bz=bz, dx=dx, dz=dz, h=h, lean=lean, w=w):
            off = lean * u * u
            half = (v - .5) * w * (1 - u) ** .8
            return (bx + dx * off - dz * half, h * u - .03 * u * u * u, bz + dz * off + dx * half)
        a.surface(blade, 4, 1, col, smooth=True)
    for i in range(2):  # cọng bông cỏ
        ang = rng.uniform(0, TAU); d = Vector((cos(ang), 0, sin(ang)))
        top = d * .06 + Vector((0, rng.uniform(.33, .4), 0))
        a.tube([(0, 0, 0), tuple(d * .03 + Vector((0, top.y * .6, 0))), tuple(top)], [.005, .004, .003], 0x8aa84a, rseg=3, smooth=False)
        for k in range(4):
            a.ico(1, 0xe8dca8, T(*(top + Vector((0, -k * .018, 0)) + d * (k * .006))) @ S(.007, .012, .007), sub=1)
    return a


BUILDERS = {'cGenBroad': broad, 'cGenMaple': maple, 'cGenBlossom': blossom, 'cGenPine': pine, 'cGenSnowPine': snow_pine,
            'cGenPalm': coconut, 'cGenBirch': birch, 'cGenWillow': willow,
            'cGenBush': bush, 'cGenAzalea': azalea, 'cGenFlowers': flower_patch,
            'cGenGrain': grain, 'cGenVeg': cabbage,
            'cGenBamboo': bamboo, 'cGenCypress': cypress,
            'cGenRock': mossy_rock, 'cGenRockBare': lambda: mossy_rock('cGenRockBare', False), 'cGenRockSnow': lambda: mossy_rock('cGenRockSnow', False, True), 'cGenCactus': saguaro, 'cGenReed': reeds,
            'cGenFern': fern, 'cGenShroom': toadstools, 'cGenIris': iris, 'cGenAgave': agave, 'cGenLog': nurse_log, 'cGenStump': shelf_stump, 'cGenPebbles': pebbles, 'cGenGrass': grass_tuft,
            'cGenApple': lambda: fruit_tree('cGenApple', (0x3f7a30, 0x5f9c3c, 0x8cc450), 0xe8382e, 71),
            'cGenOrange': lambda: fruit_tree('cGenOrange', (0x24603a, 0x357a44, 0x5a9e50), 0xff9426, 73),
            'cGenPeach': lambda: fruit_tree('cGenPeach', (0x4f8a3a, 0x72a848, 0x9cc860), 0xffa0a8, 79)}


# tán lá mềm (không cạnh sắc), thân cành giữ cạnh
FINISH = {k: {'sharp_deg': 75} for k in BUILDERS}
